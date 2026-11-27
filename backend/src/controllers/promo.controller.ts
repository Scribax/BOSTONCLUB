import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { awardPointsToUser } from "../services/user.service";
import { prisma } from "../utils/prisma";

// Admin generates a token
export const generatePromoToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const { points, type, expiresMinutes } = req.body;
    const parsedPoints = Number(points);
    if (!Number.isInteger(parsedPoints) || parsedPoints <= 0) {
      res.status(400).json({ message: "Los puntos deben ser un entero positivo." });
      return;
    }
    if (type !== "SINGLE_USE" && type !== "DAILY_CHECKIN") {
      res.status(400).json({ message: "Tipo de promo inválido." });
      return;
    }
    
    const token = uuidv4();
    let expiresAt = null;
    
    if (expiresMinutes) {
      const mins = Number(expiresMinutes);
      if (!Number.isFinite(mins) || mins <= 0) {
        res.status(400).json({ message: "expiresMinutes inválido." });
        return;
      }
      expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + mins);
    }

    const promo = await prisma.promoToken.create({
      data: {
        token,
        points: parsedPoints,
        type, // "SINGLE_USE" or "DAILY_CHECKIN"
        expiresAt
      }
    });

    res.json(promo);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};

// User claims a token
export const claimPromoToken = async (req: any, res: Response): Promise<void> => {
  try {
    const userId = req.user.id;
    const rawToken = req.body?.token;
    const token = typeof rawToken === "string" ? rawToken.trim() : "";

    if (!token) {
      res.status(400).json({ message: "Código requerido" });
      return;
    }

    const promo = await prisma.promoToken.findUnique({
      where: { token }
    });

    if (!promo) {
      res.status(404).json({ message: "Código no válido o inexistente" });
      return;
    }

    // Validation: Expiration
    if (promo.expiresAt && promo.expiresAt < new Date()) {
      res.status(400).json({ message: "El código ha expirado" });
      return;
    }

    // Validation: Single Use
    if (promo.type === "SINGLE_USE" && promo.isUsed) {
      res.status(400).json({ message: "Este código ya ha sido reclamado" });
      return;
    }

    // Grant points with ATOMIC transaction
    const awarded = await prisma.$transaction(async (tx) => {
      if (promo.type === "SINGLE_USE") {
        // Atomic conditional update prevents concurrent double-claim
        const claimed = await tx.promoToken.updateMany({
          where: { id: promo.id, isUsed: false },
          data: { isUsed: true }
        });
        if (claimed.count === 0) {
          throw new Error("Este código ya fue reclamado por otra persona.");
        }
      } else if (promo.type === "DAILY_CHECKIN") {
        // Check 24h cooldown inside transaction to prevent concurrent race condition
        const lastCheckin = await tx.pointHistory.findFirst({
          where: {
            userId,
            source: "DAILY_CHECKIN",
            createdAt: {
              gte: new Date(Date.now() - 24 * 60 * 60 * 1000)
            }
          }
        });
        if (lastCheckin) {
          throw new Error("Ya reclamaste tus puntos de mesa hoy. ¡Vuelve mañana!");
        }
      }

      // Award points using the centralized service (handles streak, level upgrade, history)
      const source = promo.type === "DAILY_CHECKIN" ? "DAILY_CHECKIN" : "PROMO";
      const desc = promo.type === "DAILY_CHECKIN"
        ? "Check-in diario en mesa"
        : `Regalo de puntos: ${promo.points}`;

      const result = await awardPointsToUser(tx, userId, promo.points, source, desc);

      if (promo.type === "DAILY_CHECKIN") {
        await tx.visit.create({
          data: { userId, pointsEarned: result.finalPoints }
        });
      }

      return result;
    });

    res.json({ message: `¡Felicidades! Ganaste ${awarded.finalPoints} puntos`, pointsGained: awarded.finalPoints });

  } catch (error: any) {
    console.error(error);
    res.status(400).json({ message: error.message || "Error al reclamar los puntos" });
  }
};

