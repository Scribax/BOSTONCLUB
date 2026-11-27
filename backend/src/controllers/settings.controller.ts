import { Request, Response } from "express";
import multer from "multer";
import path from "path";
import os from "os";
import fs from "fs";
import { uploadToR2 } from "../services/storage.service";
import { prisma } from "../utils/prisma";

// Explicit public projection — never expose mpAccessToken / mpPublicKey in public settings
const PUBLIC_SETTINGS_SELECT = {
  id: true,
  vipThreshold: true,
  checkinPoints: true,
  isEventDay: true,
  eventCheckinPoints: true,
  goldThreshold: true,
  platinumThreshold: true,
  diamondThreshold: true,
  superVipThreshold: true,
  vipMessageTemplate: true,
  referralRewardReferrer: true,
  referralRewardReferee: true,
  birthdayPoints: true,
  rewardListText: true,
  bronceBenefits: true,
  goldBenefits: true,
  platinumBenefits: true,
  diamondBenefits: true,
  superVipBenefits: true,
  loginVideoUrl: true,
  pointsPerPeso: true,
  updatedAt: true,
} as const;

// Multer disk storage to avoid holding 100MB videos in Node RAM
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, os.tmpdir()),
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const safeExt = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, "");
    cb(null, `video-${uniqueSuffix}${safeExt}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("Only video files are allowed"));
    }
  },
});

export const getSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    let settings = await prisma.clubSettings.findUnique({
      where: { id: "singleton" },
      select: PUBLIC_SETTINGS_SELECT,
    });

    if (!settings) {
      settings = await prisma.clubSettings.create({
        data: {
          id: "singleton",
          vipThreshold: 1000,
          goldThreshold: 500000,
          platinumThreshold: 1500000,
          diamondThreshold: 5000000,
          superVipThreshold: 10000000,
          vipMessageTemplate: "¡Felicidades {name}! 🎉 Has llegado a los {points} puntos en Boston Club. ¡Eres un socio VIP! Canjea tus puntos por premios exclusivos.",
          rewardListText: "- 30% Off en Bebidas\n- Ingreso Free a Eventos\n- Regalo Sorpresa",
          bronceBenefits: "- Beneficios base de socio\n- Acceso a promociones",
          goldBenefits: "- 10% Off en toda la carta\n- Mesa reservada los findes",
          platinumBenefits: "- 20% Off en toda la carta\n- Acceso anticipado a eventos",
          diamondBenefits: "- 30% Off en toda la carta\n- Zona VIP sin cargo\n- Regalo de cumpleaños",
          superVipBenefits: "- 50% Off en toda la carta\n- Todo incluido en eventos seleccionados\n- Concierge privado",
          loginVideoUrl: null,
          referralRewardReferrer: 500,
          referralRewardReferee: 200
        },
        select: PUBLIC_SETTINGS_SELECT,
      });
    }

    res.json(settings);
  } catch (error) {
    console.error("[GetSettings Error]", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const updateSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    const { 
      vipThreshold, 
      vipMessageTemplate, 
      rewardListText,
      goldThreshold,
      platinumThreshold,
      diamondThreshold,
      superVipThreshold,
      bronceBenefits,
      goldBenefits,
      platinumBenefits,
      diamondBenefits,
      superVipBenefits,
      checkinPoints,
      referralRewardReferrer,
      referralRewardReferee,
      pointsPerPeso,
      isEventDay,
      eventCheckinPoints,
      loginVideoUrl,
      birthdayPoints
    } = req.body;

    // Validate pointsPerPeso if provided
    let parsedRate: number | undefined;
    if (pointsPerPeso !== undefined) {
      parsedRate = parseFloat(pointsPerPeso);
      if (isNaN(parsedRate) || parsedRate <= 0) {
        res.status(400).json({ message: "La tasa de puntos por peso debe ser un número positivo mayor a 0." });
        return;
      }
    }

    // Build update object dynamically (only include fields that are not undefined)
    const toFiniteInt = (val: unknown, field: string): number => {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0) {
        throw new Error(`El campo ${field} debe ser un número válido no negativo.`);
      }
      return Math.round(n);
    };

    const data: any = {};
    if (vipThreshold !== undefined) data.vipThreshold = toFiniteInt(vipThreshold, "vipThreshold");
    if (vipMessageTemplate !== undefined) data.vipMessageTemplate = vipMessageTemplate;
    if (rewardListText !== undefined) data.rewardListText = rewardListText;
    if (goldThreshold !== undefined) data.goldThreshold = toFiniteInt(goldThreshold, "goldThreshold");
    if (platinumThreshold !== undefined) data.platinumThreshold = toFiniteInt(platinumThreshold, "platinumThreshold");
    if (diamondThreshold !== undefined) data.diamondThreshold = toFiniteInt(diamondThreshold, "diamondThreshold");
    if (superVipThreshold !== undefined) data.superVipThreshold = toFiniteInt(superVipThreshold, "superVipThreshold");
    if (bronceBenefits !== undefined) data.bronceBenefits = bronceBenefits;
    if (goldBenefits !== undefined) data.goldBenefits = goldBenefits;
    if (platinumBenefits !== undefined) data.platinumBenefits = platinumBenefits;
    if (diamondBenefits !== undefined) data.diamondBenefits = diamondBenefits;
    if (superVipBenefits !== undefined) data.superVipBenefits = superVipBenefits;
    if (checkinPoints !== undefined) data.checkinPoints = toFiniteInt(checkinPoints, "checkinPoints");
    if (isEventDay !== undefined) data.isEventDay = Boolean(isEventDay);
    if (eventCheckinPoints !== undefined) data.eventCheckinPoints = toFiniteInt(eventCheckinPoints, "eventCheckinPoints");
    if (loginVideoUrl !== undefined) data.loginVideoUrl = loginVideoUrl;
    if (referralRewardReferrer !== undefined) data.referralRewardReferrer = toFiniteInt(referralRewardReferrer, "referralRewardReferrer");
    if (referralRewardReferee !== undefined) data.referralRewardReferee = toFiniteInt(referralRewardReferee, "referralRewardReferee");
    if (parsedRate !== undefined) data.pointsPerPeso = parsedRate;
    if (birthdayPoints !== undefined) data.birthdayPoints = toFiniteInt(birthdayPoints, "birthdayPoints");

    const settings = await prisma.clubSettings.upsert({
      where: { id: "singleton" },
      update: data,
      create: {
        id: "singleton",
        ...data,
        // Ensure required fields have defaults if creating for the first time
        vipThreshold: data.vipThreshold ?? 1000,
        pointsPerPeso: data.pointsPerPeso ?? 1.0
      },
      select: PUBLIC_SETTINGS_SELECT,
    });

    res.json(settings);
  } catch (error: any) {
    if (error?.message?.startsWith("El campo ")) {
      res.status(400).json({ message: error.message });
      return;
    }
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const updateMpCredentials = async (req: any, res: Response): Promise<void> => {
  try {
    const { mpAccessToken, mpPublicKey } = req.body;

    if (!mpAccessToken || typeof mpAccessToken !== "string" || mpAccessToken.trim().length < 20) {
      res.status(400).json({ message: "El Access Token de MercadoPago no es válido." });
      return;
    }

    const data: any = { mpAccessToken: mpAccessToken.trim() };
    if (mpPublicKey && typeof mpPublicKey === "string" && mpPublicKey.trim().length > 10) {
      data.mpPublicKey = mpPublicKey.trim();
    }

    await prisma.clubSettings.upsert({
      where: { id: "singleton" },
      update: data,
      create: { id: "singleton", ...data }
    });

    const token = data.mpAccessToken as string;
    const masked = token.substring(0, 8) + "..." + token.substring(token.length - 6);

    console.log(`[Settings] MP credentials updated by admin ${req.user?.id}`);
    res.json({ message: "Credenciales de MercadoPago actualizadas correctamente.", maskedToken: masked });
  } catch (error) {
    console.error("[UpdateMpCredentials Error]", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const getMpCredentialsStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const settings = await prisma.clubSettings.findUnique({ where: { id: "singleton" } });
    const token = settings?.mpAccessToken;
    if (!token) {
      res.json({ configured: false, source: "env", maskedToken: null });
      return;
    }
    const masked = token.substring(0, 8) + "..." + token.substring(token.length - 6);
    res.json({ configured: true, source: "database", maskedToken: masked });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

export const uploadVideo = async (req: Request, res: Response): Promise<void> => {
  const tempPath = req.file?.path;
  try {
    if (!req.file || !tempPath) {
      res.status(400).json({ message: "No video file provided" });
      return;
    }

    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const safeExt = path.extname(req.file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, "");
    const filename = "login-bg-" + uniqueSuffix + safeExt;

    // Stream file from temp disk to R2
    const videoUrl = await uploadToR2(
      fs.createReadStream(tempPath),
      filename,
      req.file.mimetype,
      "videos",
      req.file.size
    );
    
    // Auto-update settings with the new video URL
    await prisma.clubSettings.upsert({
      where: { id: "singleton" },
      update: { loginVideoUrl: videoUrl },
      create: { 
        id: "singleton",
        loginVideoUrl: videoUrl
      }
    });

    res.json({ 
      message: "Video uploaded successfully", 
      url: videoUrl 
    });
  } catch (error) {
    console.error("Error uploading video:", error);
    res.status(500).json({ message: "Upload failed" });
  } finally {
    if (tempPath) {
      fs.promises.unlink(tempPath).catch(() => {});
    }
  }
};
