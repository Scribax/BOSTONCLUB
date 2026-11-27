import { Request, Response } from "express";
import crypto from "crypto";
import { prisma } from "../utils/prisma";
import { calculateMembershipLevel } from "../services/user.service";

const DEFAULT_ROULETTE_PRIZES = [
  { label: "+50 PTS", type: "POINTS", pointsValue: 50, rewardTitle: null, weight: 35, order: 0 },
  { label: "SHOT GRATIS", type: "REWARD", pointsValue: 0, rewardTitle: "Shot Gratis (Ruleta Boston)", weight: 12, order: 1 },
  { label: "+100 PTS", type: "POINTS", pointsValue: 100, rewardTitle: null, weight: 22, order: 2 },
  { label: "SEGUÍ PARTICIPANDO", type: "NONE", pointsValue: 0, rewardTitle: null, weight: 18, order: 3 },
  { label: "2x1 EN BARRA", type: "REWARD", pointsValue: 0, rewardTitle: "2x1 en Barra (Ruleta Boston)", weight: 8, order: 4 },
  { label: "+250 PTS", type: "POINTS", pointsValue: 250, rewardTitle: null, weight: 10, order: 5 },
  { label: "TRAGO VIP", type: "REWARD", pointsValue: 0, rewardTitle: "Trago VIP Gratis (Ruleta Boston)", weight: 4, order: 6 },
  { label: "+500 PTS", type: "POINTS", pointsValue: 500, rewardTitle: null, weight: 3, order: 7 },
];

async function ensureDefaultPrizes() {
  const count = await prisma.roulettePrize.count();
  if (count === 0) {
    await prisma.roulettePrize.createMany({
      data: DEFAULT_ROULETTE_PRIZES,
    });
  }
}

export const getRouletteStatus = async (req: any, res: Response): Promise<void> => {
  try {
    const userId = req.user.id;
    await ensureDefaultPrizes();

    const [settings, prizes, lastSpin] = await Promise.all([
      prisma.clubSettings.findUnique({ where: { id: "singleton" } }),
      prisma.roulettePrize.findMany({
        where: { isActive: true },
        orderBy: { order: "asc" },
        take: 8,
        select: {
          id: true,
          label: true,
          type: true,
          pointsValue: true,
          rewardTitle: true,
          order: true,
        },
      }),
      prisma.rouletteSpin.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const enabled = settings?.rouletteEnabled ?? true;
    const cooldownDays = Math.max(1, settings?.rouletteCooldownDays ?? 7);

    let canSpin = enabled && prizes.length > 0;
    let nextSpinAt: Date | null = null;

    if (lastSpin) {
      const unlockAt = new Date(lastSpin.createdAt.getTime() + cooldownDays * 24 * 60 * 60 * 1000);
      if (unlockAt > new Date()) {
        canSpin = false;
        nextSpinAt = unlockAt;
      }
    }

    res.json({
      enabled,
      cooldownDays,
      canSpin,
      nextSpinAt,
      prizes,
    });
  } catch (error) {
    console.error("[GetRouletteStatus Error]", error);
    res.status(500).json({ message: "Error al obtener estado de la ruleta" });
  }
};

export const spinRoulette = async (req: any, res: Response): Promise<void> => {
  try {
    const userId = req.user.id;
    await ensureDefaultPrizes();

    const result = await prisma.$transaction(async (tx) => {
      const settings = await tx.clubSettings.findUnique({ where: { id: "singleton" } });
      const enabled = settings?.rouletteEnabled ?? true;
      if (!enabled) {
        throw new Error("ROULETTE_DISABLED");
      }

      const cooldownDays = Math.max(1, settings?.rouletteCooldownDays ?? 7);
      const lastSpin = await tx.rouletteSpin.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });

      if (lastSpin) {
        const unlockAt = new Date(lastSpin.createdAt.getTime() + cooldownDays * 24 * 60 * 60 * 1000);
        if (unlockAt > new Date()) {
          throw new Error(`COOLDOWN:${unlockAt.toISOString()}`);
        }
      }

      const prizes = await tx.roulettePrize.findMany({
        where: { isActive: true },
        orderBy: { order: "asc" },
        take: 8,
      });

      if (prizes.length === 0) {
        throw new Error("NO_PRIZES");
      }

      const eligible = prizes.filter((p) => p.weight > 0);
      const pool = eligible.length > 0 ? eligible : prizes;
      const totalWeight = pool.reduce((sum, p) => sum + Math.max(1, p.weight), 0);

      let roll = crypto.randomInt(0, totalWeight);
      let selected = pool[0];
      for (const prize of pool) {
        const w = Math.max(1, prize.weight);
        if (roll < w) {
          selected = prize;
          break;
        }
        roll -= w;
      }

      const prizeIndex = prizes.findIndex((p) => p.id === selected.id);
      let newPoints: number | null = null;
      let qrToken: string | null = null;
      let redemptionId: string | null = null;

      if (selected.type === "POINTS" && selected.pointsValue > 0) {
        const updatedUser = await tx.user.update({
          where: { id: userId },
          data: { points: { increment: selected.pointsValue } },
        });
        newPoints = updatedUser.points;

        if (settings) {
          const newLevel = calculateMembershipLevel(updatedUser.points, settings);
          if (newLevel !== updatedUser.membershipLevel) {
            await tx.user.update({
              where: { id: userId },
              data: { membershipLevel: newLevel },
            });
          }
        }

        await tx.pointHistory.create({
          data: {
            userId,
            pointsGained: selected.pointsValue,
            source: "RULETA_BOSTON",
            description: `Premio Ruleta Boston: ${selected.label}`,
          },
        });
      } else if (selected.type === "REWARD") {
        qrToken = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
        const redemption = await tx.redemption.create({
          data: {
            userId,
            customTitle: selected.rewardTitle || selected.label,
            qrToken,
            expiresAt,
            status: "PENDING",
          },
        });
        redemptionId = redemption.id;
      }

      const spin = await tx.rouletteSpin.create({
        data: {
          userId,
          prizeId: selected.id,
          prizeLabel: selected.label,
          pointsAwarded: selected.type === "POINTS" ? selected.pointsValue : 0,
          redemptionId,
        },
      });

      const nextSpinAt = new Date(spin.createdAt.getTime() + cooldownDays * 24 * 60 * 60 * 1000);

      return {
        prize: {
          id: selected.id,
          label: selected.label,
          type: selected.type,
          pointsValue: selected.pointsValue,
          rewardTitle: selected.rewardTitle,
        },
        prizeIndex,
        newPoints,
        qrToken,
        nextSpinAt,
      };
    });

    res.json(result);
  } catch (error: any) {
    if (error?.message === "ROULETTE_DISABLED") {
      res.status(400).json({ message: "La Ruleta Boston está desactivada temporalmente." });
      return;
    }
    if (error?.message?.startsWith("COOLDOWN:")) {
      res.status(400).json({
        message: "Ya usaste tu tirada disponible. Volvé cuando se cumpla el tiempo de espera.",
        nextSpinAt: error.message.replace("COOLDOWN:", ""),
      });
      return;
    }
    if (error?.message === "NO_PRIZES") {
      res.status(400).json({ message: "No hay premios configurados en la ruleta." });
      return;
    }
    console.error("[SpinRoulette Error]", error);
    res.status(500).json({ message: "Error al girar la ruleta" });
  }
};

// --- ADMIN ENDPOINTS ---

export const adminGetRoulette = async (_req: Request, res: Response): Promise<void> => {
  try {
    await ensureDefaultPrizes();
    const [settings, prizes, totalSpins] = await Promise.all([
      prisma.clubSettings.findUnique({ where: { id: "singleton" } }),
      prisma.roulettePrize.findMany({ orderBy: { order: "asc" } }),
      prisma.rouletteSpin.count(),
    ]);

    res.json({
      enabled: settings?.rouletteEnabled ?? true,
      cooldownDays: settings?.rouletteCooldownDays ?? 7,
      totalSpins,
      prizes,
    });
  } catch (error) {
    console.error("[AdminGetRoulette Error]", error);
    res.status(500).json({ message: "Error al cargar configuración de ruleta" });
  }
};

export const adminUpdateRouletteSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    const { enabled, cooldownDays } = req.body;
    const data: any = {};
    if (typeof enabled === "boolean") data.rouletteEnabled = enabled;
    if (cooldownDays !== undefined) {
      const parsed = parseInt(String(cooldownDays), 10);
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 365) {
        data.rouletteCooldownDays = parsed;
      }
    }

    const updated = await prisma.clubSettings.upsert({
      where: { id: "singleton" },
      update: data,
      create: { id: "singleton", ...data },
    });

    res.json({
      enabled: updated.rouletteEnabled,
      cooldownDays: updated.rouletteCooldownDays,
    });
  } catch (error) {
    console.error("[AdminUpdateRouletteSettings Error]", error);
    res.status(500).json({ message: "Error al actualizar configuración" });
  }
};

export const adminCreateRoulettePrize = async (req: Request, res: Response): Promise<void> => {
  try {
    const { label, type, pointsValue, rewardTitle, weight, isActive, order } = req.body;
    if (!label || typeof label !== "string" || !label.trim()) {
      res.status(400).json({ message: "El nombre del premio es obligatorio" });
      return;
    }

    const count = await prisma.roulettePrize.count();
    const prize = await prisma.roulettePrize.create({
      data: {
        label: label.trim().toUpperCase(),
        type: ["POINTS", "REWARD", "NONE"].includes(type) ? type : "POINTS",
        pointsValue: Math.max(0, parseInt(String(pointsValue ?? 0), 10) || 0),
        rewardTitle: rewardTitle?.trim() || null,
        weight: Math.max(0, parseInt(String(weight ?? 10), 10) || 0),
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        order: order !== undefined ? Number(order) : count,
      },
    });

    res.status(201).json(prize);
  } catch (error) {
    console.error("[AdminCreateRoulettePrize Error]", error);
    res.status(500).json({ message: "Error al crear premio de ruleta" });
  }
};

export const adminUpdateRoulettePrize = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { label, type, pointsValue, rewardTitle, weight, isActive, order } = req.body;

    const data: any = {};
    if (typeof label === "string" && label.trim()) data.label = label.trim().toUpperCase();
    if (["POINTS", "REWARD", "NONE"].includes(type)) data.type = type;
    if (pointsValue !== undefined) data.pointsValue = Math.max(0, parseInt(String(pointsValue), 10) || 0);
    if (rewardTitle !== undefined) data.rewardTitle = rewardTitle ? String(rewardTitle).trim() : null;
    if (weight !== undefined) data.weight = Math.max(0, parseInt(String(weight), 10) || 0);
    if (typeof isActive === "boolean") data.isActive = isActive;
    if (order !== undefined) data.order = Number(order);

    const updated = await prisma.roulettePrize.update({
      where: { id },
      data,
    });

    res.json(updated);
  } catch (error) {
    console.error("[AdminUpdateRoulettePrize Error]", error);
    res.status(500).json({ message: "Error al actualizar premio de ruleta" });
  }
};

export const adminDeleteRoulettePrize = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    await prisma.rouletteSpin.deleteMany({ where: { prizeId: id } });
    await prisma.roulettePrize.delete({ where: { id } });
    res.json({ message: "Premio eliminado" });
  } catch (error) {
    console.error("[AdminDeleteRoulettePrize Error]", error);
    res.status(500).json({ message: "Error al eliminar premio de ruleta" });
  }
};
