import { Request, Response } from "express";
import { prisma } from "../utils/prisma";
import { LEVEL_ORDER, calculateMembershipLevel, normalizeLevel } from "../services/user.service";

async function getUserLevel(userId: string): Promise<string> {
  const [user, settings] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { points: true, membershipLevel: true } }),
    prisma.clubSettings.findUnique({ where: { id: "singleton" } })
  ]);
  if (!user) return "BRONCE";
  if (!settings) return normalizeLevel(user.membershipLevel);
  return calculateMembershipLevel(user.points, settings);
}

// Admin: Get all benefits
export const getAllVipBenefits = async (req: Request, res: Response) => {
  try {
    const benefits = await prisma.vipBenefit.findMany({
      orderBy: { createdAt: "desc" }
    });
    res.json(benefits);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching vip benefits" });
  }
};

// User: Get all benefits + lock status (including higher levels for incentive)
export const getMyVipBenefits = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.userId || (req as any).user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const now = new Date();
    const sixteenHoursAgo = new Date(now.getTime() - 16 * 60 * 60 * 1000);

    const [userLevel, benefits, userRedemptions] = await Promise.all([
      getUserLevel(userId),
      prisma.vipBenefit.findMany({
        where: { isActive: true },
        orderBy: { level: "asc" }
      }),
      prisma.redemption.findMany({
        where: {
          userId,
          vipBenefitId: { not: null },
          OR: [
            { status: "COMPLETED" },
            { status: "PENDING", expiresAt: { gt: now } }
          ]
        },
        select: { vipBenefitId: true, createdAt: true }
      })
    ]);

    const userLevelIdx = LEVEL_ORDER.indexOf(userLevel);

    const usedTotalIds = new Set<string>();
    const usedTonightIds = new Set<string>();
    for (const r of userRedemptions) {
      if (!r.vipBenefitId) continue;
      usedTotalIds.add(r.vipBenefitId);
      if (r.createdAt >= sixteenHoursAgo) {
        usedTonightIds.add(r.vipBenefitId);
      }
    }

    const finalBenefits = benefits.map((benefit) => {
      const benefitLevelIdx = LEVEL_ORDER.indexOf(normalizeLevel(benefit.level));
      let isLocked = false;
      let lockReason: string | null = null;

      // 1. Check Level Lock
      if (benefitLevelIdx > userLevelIdx) {
        isLocked = true;
        lockReason = `Desbloquea en nivel ${benefit.level}`;
      } 
      // 2. Check Usage Lock (only if level is reached)
      else if (benefit.redemptionPolicy === "ONCE_TOTAL" && usedTotalIds.has(benefit.id)) {
        isLocked = true;
        lockReason = "Ya canjeaste este beneficio";
      } else if (benefit.redemptionPolicy === "ONCE_PER_NIGHT" && usedTonightIds.has(benefit.id)) {
        isLocked = true;
        lockReason = "Ya usado · Vuelve más tarde";
      }

      return { ...benefit, isLocked, lockReason };
    });

    // Sort: Unlocked first, then by level
    const sortedBenefits = finalBenefits.sort((a, b) => {
      const aLvl = LEVEL_ORDER.indexOf(normalizeLevel(a.level));
      const bLvl = LEVEL_ORDER.indexOf(normalizeLevel(b.level));
      
      const aIsLevelLocked = aLvl > userLevelIdx;
      const bIsLevelLocked = bLvl > userLevelIdx;

      if (!aIsLevelLocked && bIsLevelLocked) return -1;
      if (aIsLevelLocked && !bIsLevelLocked) return 1;
      
      return aLvl - bLvl;
    });

    res.json(sortedBenefits);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching your benefits" });
  }
};

// Admin: Create
export const createVipBenefit = async (req: Request, res: Response) => {
  try {
    const { level, title, description, redemptionPolicy, isActive } = req.body;
    const newBenefit = await prisma.vipBenefit.create({
      data: {
        level,
        title,
        description: description || "",
        redemptionPolicy: redemptionPolicy || "ONCE_PER_NIGHT",
        isActive: isActive !== undefined ? isActive : true
      }
    });
    res.status(201).json(newBenefit);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error creating benefit" });
  }
};

// Admin: Update
export const updateVipBenefit = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { level, title, description, redemptionPolicy, isActive } = req.body;
    const updated = await prisma.vipBenefit.update({
      where: { id },
      data: { level, title, description, redemptionPolicy, isActive }
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error updating benefit" });
  }
};

// Admin: Delete
export const deleteVipBenefit = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    await prisma.vipBenefit.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error deleting benefit" });
  }
};
