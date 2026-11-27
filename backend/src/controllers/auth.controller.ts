import { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { sendVerificationEmail, sendPasswordResetEmail } from "../services/email.service";
import { calculateMembershipLevel, awardPointsToUser, deleteUserAccount, normalizeLevel } from "../services/user.service";
import { prisma } from "../utils/prisma";

// Define a custom Request type that includes the user from JWT
interface AuthRequest extends Request {
  user?: {
    id: string;
    role: string;
  };
}

// Helper to generate 6-digit code
const generateSixDigitCode = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Helper to generate a unique referral code like "BST-K3X9"
const generateReferralCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'BST-';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { dni, firstName, lastName, password, whatsapp, birthDate, referralCode: incomingReferralCode } = req.body;
    const email = typeof req.body.email === "string" ? req.body.email.toLowerCase().trim() : "";

    if (!firstName || typeof firstName !== "string" || !lastName || typeof lastName !== "string") {
      res.status(400).json({ message: "Nombre y apellido son obligatorios." });
      return;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ message: "Ingresa un email válido." });
      return;
    }

    if (typeof password !== "string" || password.length < 6) {
      res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres." });
      return;
    }

    const sanitizedWhatsapp = typeof whatsapp === "string" ? whatsapp.replace(/\D/g, "") : "";
    if (!sanitizedWhatsapp) {
      res.status(400).json({ message: "El WhatsApp es obligatorio para el registro." });
      return;
    }

    if (!birthDate) {
      res.status(400).json({ message: "La fecha de nacimiento es obligatoria." });
      return;
    }

    const parsedBirthDate = new Date(birthDate);
    if (isNaN(parsedBirthDate.getTime())) {
      res.status(400).json({ message: "Fecha de nacimiento inválida." });
      return;
    }

    // Sanitize DNI (ensure only numbers)
    const sanitizedDni = dni !== undefined && dni !== null ? dni.toString().replace(/\D/g, '') : '';

    if (!sanitizedDni || sanitizedDni.length > 8) {
      res.status(400).json({ message: "DNI inválido. Debe contener solo números (máximo 8)." });
      return;
    }

    const matchingUsers = await prisma.user.findMany({
      where: { OR: [{ dni: sanitizedDni }, { email }, { whatsapp: sanitizedWhatsapp }] }
    });

    const verifiedMatch = matchingUsers.find((u) => u.isEmailVerified);
    if (verifiedMatch) {
      if (verifiedMatch.whatsapp === sanitizedWhatsapp) {
        res.status(400).json({ message: "Este número de WhatsApp ya está registrado y verificado." });
      } else if (verifiedMatch.dni === sanitizedDni) {
        res.status(400).json({ message: "Este DNI ya está registrado y verificado." });
      } else {
        res.status(400).json({ message: "Este email ya está registrado y verificado." });
      }
      return;
    }

    // Only allow re-using an unverified record when it belongs to the exact same email AND dni (no cross-user takeover via phone/DNI)
    let existingUser: (typeof matchingUsers)[number] | null = null;
    if (matchingUsers.length > 0) {
      const sameAccount = matchingUsers.length === 1 && matchingUsers[0].email === email && matchingUsers[0].dni === sanitizedDni;
      if (!sameAccount) {
        res.status(400).json({
          message: "Ya existe una cuenta pendiente con alguno de estos datos. Iniciá sesión con tu email para verificarla."
        });
        return;
      }
      existingUser = matchingUsers[0];
    }
    
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    
    // Generate verification code
    const verificationCode = generateSixDigitCode();
    const verificationCodeExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // Generate unique referral code for this new user (reuse existing if updating own unverified record)
    let referralCode: string | null = existingUser?.referralCode || null;
    let attempts = 0;
    while (!referralCode && attempts < 10) {
      const candidate = generateReferralCode();
      const exists = await prisma.user.findUnique({ where: { referralCode: candidate } });
      if (!exists) referralCode = candidate;
      attempts++;
    }

    // Handle incoming referral code (flexible: with or without dash)
    let referredById: string | undefined = undefined;
    if (typeof incomingReferralCode === "string" && incomingReferralCode.trim()) {
      let normalized = incomingReferralCode.trim().toUpperCase().replace(/-/g, '');
      if (normalized.startsWith('BST') && normalized.length === 7) {
        normalized = `BST-${normalized.substring(3)}`;
      }
      
      const referrer = await prisma.user.findUnique({ 
        where: { referralCode: normalized } 
      });
      if (referrer) {
        referredById = referrer.id;
      } else {
        res.status(400).json({ message: "Código de referido inválido." });
        return;
      }
    }

    const userData = {
      dni: sanitizedDni,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email,
      passwordHash,
      whatsapp: sanitizedWhatsapp,
      birthDate: parsedBirthDate,
      verificationCode,
      verificationCodeExpires,
      isEmailVerified: false,
      referralCode,
      referredById
    };

    const user = existingUser 
      ? await prisma.user.update({ where: { id: existingUser.id }, data: userData })
      : await prisma.user.create({ data: userData });

    // Referral logic moved to verifyEmail for security

    // Send email in background
    sendVerificationEmail(user.email, verificationCode).catch(console.error);

    const payload = { id: user.id, role: user.role };
    const token = jwt.sign(payload, process.env.JWT_SECRET as string, { expiresIn: '7d' });
    
    const settings = await prisma.clubSettings.findUnique({ where: { id: "singleton" } });

    res.status(201).json({ 
      token, 
      user: { 
        id: user.id, 
        email: user.email, 
        role: user.role, 
        firstName: user.firstName,
        isEmailVerified: user.isEmailVerified,
        referralRewardReferrer: settings?.referralRewardReferrer || 500,
        referralRewardReferee: settings?.referralRewardReferee || 200
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const verifyEmail = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { code } = req.body;
    if (!req.user) {
      res.status(401).json({ message: "No autorizado" });
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });

    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }

    if (user.isEmailVerified) {
      res.status(400).json({ message: "Email ya verificado" });
      return;
    }

    if (typeof code !== "string" || !/^\d{6}$/.test(code.trim())) {
      res.status(400).json({ message: "Código inválido o expirado" });
      return;
    }

    if (
      !user.verificationCode ||
      !user.verificationCodeExpires ||
      user.verificationCode !== code.trim() ||
      user.verificationCodeExpires < new Date()
    ) {
      res.status(400).json({ message: "Código inválido o expirado" });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        isEmailVerified: true,
        verificationCode: null,
        verificationCodeExpires: null
      }
    });

    // Reward both users if referred, NOW that email is verified
    if (user.referredById) {
      const settings = await prisma.clubSettings.findUnique({ where: { id: "singleton" } });
      const referrerReward = settings?.referralRewardReferrer || 500;
      const refereeReward = settings?.referralRewardReferee || 200;

      await prisma.$transaction(async (tx) => {
        // Check if referral was already paid (prevent double paying if somehow verifyEmail runs twice before updating isEmailVerified)
        const alreadyPaid = await tx.pointHistory.findFirst({
          where: { userId: user.id, source: 'REFERIDO' }
        });
        
        if (!alreadyPaid) {
          // Check how many referrals this referrer already has to prevent farming
          const referralCount = await tx.pointHistory.count({
            where: { userId: user.referredById!, source: 'REFERIDO', description: { contains: 'verificó su cuenta' } }
          });

          if (referralCount < 10) { // Limit to 10 rewarded referrals per person
            await awardPointsToUser(tx, user.referredById!, referrerReward, 'REFERIDO', `Amigo ${user.firstName} verificó su cuenta con tu código`);
          }

          // Bonus for the new user (they always get it, even if referrer is at limit)
          await awardPointsToUser(tx, user.id, refereeReward, 'REFERIDO', 'Bono por unirte con código de amigo');
        }
      });
    }

    res.json({ message: "Email verificado correctamente" });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

export const resendVerificationCode = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ message: "No autorizado" });
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });

    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }

    if (user.isEmailVerified) {
      res.status(400).json({ message: "El email ya está verificado" });
      return;
    }

    // Anti-Spam: Check if a code was sent recently (60s cooldown).
    // verificationCodeExpires = createdAt + 24h, so if it expires more than (24h - 60s) from now,
    // the code was sent less than 60 seconds ago.
    if (user.verificationCodeExpires) {
      const secondsUntilExpiry = (user.verificationCodeExpires.getTime() - Date.now()) / 1000;
      const secondsSinceCreation = 24 * 60 * 60 - secondsUntilExpiry;
      if (secondsSinceCreation < 60) {
        res.status(429).json({ message: `Espera ${Math.round(60 - secondsSinceCreation)} segundos para reenviar.` });
        return;
      }
    }

    const verificationCode = generateSixDigitCode();
    const verificationCodeExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: { verificationCode, verificationCodeExpires }
    });

    sendVerificationEmail(user.email, verificationCode).catch(console.error);
    res.json({ message: "Nuevo código enviado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
   try {
    const { password } = req.body;
    const email = typeof req.body.email === "string" ? req.body.email.toLowerCase().trim() : "";
    if (!email || typeof password !== "string" || !password) {
      res.status(400).json({ message: "Email y contraseña requeridos" });
      return;
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      res.status(400).json({ message: "Credenciales inválidas" });
      return;
    }
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(400).json({ message: "Credenciales inválidas" });
      return;
    }

    if (user.isBlocked) {
      res.status(403).json({ message: "ACCOUNT_BLOCKED" });
      return;
    }

    // Check verification if strict mode is on
    if (!user.isEmailVerified) {
      const payload = { id: user.id, role: user.role };
      const pendingToken = jwt.sign(payload, process.env.JWT_SECRET as string, { expiresIn: '15m' });
      
      res.status(401).json({ 
        message: "Por favor verifica tu email para ingresar", 
        isEmailVerified: false,
        userId: user.id,
        token: pendingToken
      });
      return;
    }

    const payload = { id: user.id, role: user.role };
    const token = jwt.sign(payload, process.env.JWT_SECRET as string, { expiresIn: '7d' });
    
    const settings = await prisma.clubSettings.findUnique({ where: { id: "singleton" } });

    res.json({ 
      token, 
      user: { 
        id: user.id, 
        email: user.email, 
        role: user.role, 
        firstName: user.firstName, 
        points: user.points, 
        membershipLevel: normalizeLevel(user.membershipLevel), 
        isEmailVerified: user.isEmailVerified,
        referralCode: user.referralCode,
        referralRewardReferrer: settings?.referralRewardReferrer || 500,
        referralRewardReferee: settings?.referralRewardReferee || 200
      }
    });
   } catch (error) {
     console.error(error);
     res.status(500).json({ message: "Server Error" });
   }
};

export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.toLowerCase().trim() : "";
    if (!email) {
      res.status(400).json({ message: "Email requerido" });
      return;
    }
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      // Don't reveal if user exists for security, but we'll show success
      res.json({ message: "Si el correo está registrado, recibirás un código" });
      return;
    }

    const resetCode = generateSixDigitCode();
    const resetCodeExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.user.update({
      where: { id: user.id },
      data: { resetCode, resetCodeExpires }
    });

    sendPasswordResetEmail(user.email, resetCode).catch(console.error);
    res.json({ message: "Código enviado" });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code, newPassword } = req.body;
    const email = typeof req.body.email === "string" ? req.body.email.toLowerCase().trim() : "";

    if (!email || typeof code !== "string" || !/^\d{6}$/.test(code.trim())) {
      res.status(400).json({ message: "Código inválido o expirado" });
      return;
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (
      !user ||
      !user.resetCode ||
      !user.resetCodeExpires ||
      user.resetCode !== code.trim() ||
      user.resetCodeExpires < new Date()
    ) {
      res.status(400).json({ message: "Código inválido o expirado" });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetCode: null,
        resetCodeExpires: null
      }
    });

    res.json({ message: "Contraseña actualizada correctamente" });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ message: "No autorizado" });
      return;
    }
    let user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { 
        id: true, dni: true, firstName: true, lastName: true, 
        email: true, whatsapp: true, birthDate: true, points: true, membershipLevel: true, 
        role: true, isEmailVerified: true, avatarId: true,
        streak: true, lastStreakDate: true,
        referralCode: true, referredById: true
      }
    });

    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }

    if (!user.isEmailVerified) {
       res.status(401).json({ message: "Email no verificado", isEmailVerified: false });
       return;
    }

    // Auto-generate referral code for existing users if missing
    if (!user.referralCode) {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let newCode: string | null = null;
      let attempts = 0;
      while (!newCode && attempts < 10) {
        let candidate = 'BST-';
        for (let i = 0; i < 4; i++) candidate += chars[Math.floor(Math.random() * chars.length)];
        const exists = await prisma.user.findUnique({ where: { referralCode: candidate } });
        if (!exists) newCode = candidate;
        attempts++;
      }
      
      if (newCode) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { referralCode: newCode },
          select: { 
            id: true, dni: true, firstName: true, lastName: true, 
            email: true, whatsapp: true, birthDate: true, points: true, membershipLevel: true, 
            role: true, isEmailVerified: true, avatarId: true,
            streak: true, lastStreakDate: true,
            referralCode: true, referredById: true
          }
        });
      }
    }

    const settings = await prisma.clubSettings.findUnique({ where: { id: "singleton" } });
    if (settings) {
      const correctLevel = calculateMembershipLevel(user.points, settings);

      if (user.membershipLevel !== correctLevel) {
        const updatedUser = await prisma.user.update({
          where: { id: user.id },
          data: { membershipLevel: correctLevel },
          select: { 
            id: true, dni: true, firstName: true, lastName: true, 
            email: true, whatsapp: true, birthDate: true, points: true, membershipLevel: true, 
            role: true, isEmailVerified: true, avatarId: true,
            streak: true, lastStreakDate: true,
            referralCode: true, referredById: true
          }
        });
        res.json({
          ...updatedUser,
          referralRewardReferrer: settings?.referralRewardReferrer || 500,
          referralRewardReferee: settings?.referralRewardReferee || 200
        });
        return;
      }
    }

    res.json({
      ...user,
      membershipLevel: normalizeLevel(user.membershipLevel),
      referralRewardReferrer: settings?.referralRewardReferrer || 500,
      referralRewardReferee: settings?.referralRewardReferee || 200
    });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

export const updateMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ message: "No autorizado" });
      return;
    }
    const { whatsapp, email: newEmail } = req.body;
    const sanitizedWhatsapp = typeof whatsapp === "string" ? whatsapp.trim() : undefined;
    
    if (whatsapp !== undefined && (!sanitizedWhatsapp || !/^\d+$/.test(sanitizedWhatsapp))) {
       res.status(400).json({ message: "El WhatsApp debe contener solo números." });
       return;
    }

    const current = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!current) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }

    const updateData: any = {};

    // Security: If WhatsApp changes, check for uniqueness
    if (sanitizedWhatsapp && sanitizedWhatsapp !== current.whatsapp) {
      const existingWh = await prisma.user.findFirst({ 
        where: { whatsapp: sanitizedWhatsapp, id: { not: current.id } } 
      });
      if (existingWh) {
        res.status(400).json({ message: "Este número de WhatsApp ya está registrado por otro usuario." });
        return;
      }
      updateData.whatsapp = sanitizedWhatsapp;
    }

    // Security: If email changes, force re-verification
    if (typeof newEmail === "string" && newEmail.toLowerCase().trim() !== current.email.toLowerCase().trim()) {
      const emailLower = newEmail.toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
        res.status(400).json({ message: "Ingresa un correo electrónico válido." });
        return;
      }
      
      // Check if email already exists
      const existing = await prisma.user.findFirst({ where: { email: emailLower, id: { not: current.id } } });
      if (existing) {
        res.status(400).json({ message: "Este correo electrónico ya está en uso." });
        return;
      }

      const verificationCode = generateSixDigitCode();
      const verificationCodeExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

      updateData.email = emailLower;
      updateData.isEmailVerified = false;
      updateData.verificationCode = verificationCode;
      updateData.verificationCodeExpires = verificationCodeExpires;

      // Send new code in background
      sendVerificationEmail(emailLower, verificationCode).catch(console.error);
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: updateData,
      select: { id: true, firstName: true, lastName: true, whatsapp: true, email: true, isEmailVerified: true, avatarId: true }
    });

    const settings = await prisma.clubSettings.findUnique({ where: { id: "singleton" } });

    res.json({
      ...user,
      referralRewardReferrer: settings?.referralRewardReferrer || 500,
      referralRewardReferee: settings?.referralRewardReferee || 200
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al actualizar perfil" });
  }
};

export const updateAvatar = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ message: "No autorizado" });
      return;
    }
    const { avatarId } = req.body;
    
    if (!avatarId) {
      res.status(400).json({ message: "ID de avatar requerido" });
      return;
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarId },
      select: { id: true, avatarId: true }
    });

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al actualizar avatar" });
  }
};

export const deleteMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ message: "No autorizado" });
      return;
    }
    const userId = req.user.id;
    await prisma.$transaction((tx) => deleteUserAccount(tx, userId));
    console.log(`[DeleteMe] User ${userId} deleted their own account`);
    res.json({ message: "Cuenta eliminada correctamente." });
  } catch (error) {
    console.error("[DeleteMe Error]", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const updatePushToken = async (req: any, res: Response): Promise<void> => {
  try {
    const rawToken = req.body?.token;
    const token = typeof rawToken === "string" && rawToken.trim().length > 0 ? rawToken.trim() : null;

    await prisma.$transaction(async (tx) => {
      if (token) {
        // Ensure a physical device token belongs only to the currently signed-in account
        await tx.user.updateMany({
          where: { expoPushToken: token, id: { not: req.user.id } },
          data: { expoPushToken: null }
        });
      }
      await tx.user.update({
        where: { id: req.user.id },
        data: { expoPushToken: token }
      });
    });

    res.json({ message: token ? "Push token updated" : "Push token cleared" });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};
