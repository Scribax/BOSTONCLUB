import { Request, Response } from "express";
import crypto from "crypto";
import { prisma } from "../utils/prisma";
import { redis } from "../utils/redis";
import { awardPointsToUser } from "../services/user.service";
import { sendPointsCreditedPush } from "../services/push.service";

const TOKEN_TTL_SECONDS = 60;
const REDIS_PREFIX = "member_qr:";
const CONSUME_TOKEN_LUA = `
  local val = redis.call('GET', KEYS[1])
  if val then
    redis.call('DEL', KEYS[1])
  end
  return val
`;

export const generateMemberToken = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;
    const token = crypto.randomBytes(4).toString('hex').toUpperCase();
    const expiresAt = Date.now() + TOKEN_TTL_SECONDS * 1000;
    await redis.set(`${REDIS_PREFIX}${token}`, userId, 'EX', TOKEN_TTL_SECONDS);
    res.json({ token, expiresAt });
  } catch (error) {
    res.status(500).json({ message: "Error al generar token" });
  }
};

export const verifyMemberToken = async (req: Request, res: Response) => {
  try {
    const rawToken = req.params.token;
    const token = typeof rawToken === "string" ? rawToken.trim().toUpperCase() : "";
    if (!token) return res.status(400).json({ message: "Token inválido" });

    const userId = await redis.get(`${REDIS_PREFIX}${token}`);

    if (!userId) {
      return res.status(404).json({ message: "Token inválido o expirado" });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        membershipLevel: true,
        points: true,
        avatarId: true
      }
    });

    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Error al verificar token" });
  }
};

export const creditPointsByToken = async (req: Request, res: Response) => {
  try {
    const rawToken = req.body?.token;
    const rawPoints = req.body?.points;
    const token = typeof rawToken === "string" ? rawToken.trim().toUpperCase() : "";
    const parsedPoints = Number(rawPoints);

    if (!token || !Number.isInteger(parsedPoints) || parsedPoints <= 0 || parsedPoints > 1000000) {
      return res.status(400).json({ message: "Token válido y cantidad de puntos entera positiva requerida." });
    }

    // Atomically read and delete token to prevent concurrent double-credit
    const userId = (await redis.eval(CONSUME_TOKEN_LUA, 1, `${REDIS_PREFIX}${token}`)) as string | null;
    if (!userId) {
      return res.status(404).json({ message: "Token inválido o expirado" });
    }

    const result = await prisma.$transaction(async (tx) => {
      return awardPointsToUser(tx, userId, parsedPoints, "CARNET_DIGITAL", "Escaneo de Carnet Digital en Caja");
    });

    // Push no bloqueante al usuario
    if (result.updatedUser.expoPushToken) {
      sendPointsCreditedPush(result.updatedUser.expoPushToken, result.updatedUser.firstName, result.finalPoints).catch(console.error);
    }

    res.json({ 
      message: `¡Éxito! Se acreditaron ${result.finalPoints} puntos`,
      userName: result.updatedUser.firstName,
      newPoints: result.updatedUser.points
    });
  } catch (error) {
    res.status(500).json({ message: "Error al procesar la acreditación" });
  }
};
