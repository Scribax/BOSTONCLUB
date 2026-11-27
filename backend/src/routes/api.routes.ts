import { Router } from "express";
import { authenticate, requireAdmin, requireStaff } from "../middlewares/auth";
import { redemptionRateLimit, promoClaimRateLimit } from "../middlewares/rateLimit";
import { addPoints, getMyPointsHistory, getLeaderboard } from "../controllers/points.controller";
import { getAllRewards, createReward, deleteReward, updateReward, reorderRewards } from "../controllers/rewards.controller";
import { generateRedemptionQR, confirmRedemption, getRedemptionStatus, cancelRedemption, getScannerHistory, getActiveRedemption, getMyRedemptionHistory } from "../controllers/redemptions.controller";
import { getAllEvents, createEvent, deleteEvent, notifyEvent, updateEvent, reorderEvents } from "../controllers/events.controller";
import { getAllUsers, adjustPoints, toggleBlockUser, deleteUser, toggleVipRewardStatus, getUserHistory, getUserReferrals } from "../controllers/users.controller";
import { getAdminStats, exportAudits, sendCustomPush } from "../controllers/admin.controller";
import { generatePromoToken, claimPromoToken } from "../controllers/promo.controller";
import { getSettings, updateSettings, uploadVideo, upload, updateMpCredentials, getMpCredentialsStatus } from "../controllers/settings.controller";
import { handleMediaUpload, uploadMedia } from "../controllers/media.controller";
import { getAllVipBenefits, getMyVipBenefits, createVipBenefit, updateVipBenefit, deleteVipBenefit } from "../controllers/vip-benefits.controller";
import { getAllAvatars, createAvatar, deleteAvatar } from "../controllers/avatars.controller";
import { generateMemberToken, creditPointsByToken, verifyMemberToken } from "../controllers/member-qr.controller";
import { getAllFlags, createFlag, updateFlag, deleteFlag, getPublicFlags } from "../controllers/feature-flag.controller";
import { getRouletteStatus, spinRoulette, adminGetRoulette, adminUpdateRouletteSettings, adminCreateRoulettePrize, adminUpdateRoulettePrize, adminDeleteRoulettePrize } from "../controllers/roulette.controller";

const router = Router();


// Media Upload
router.post("/media/upload", authenticate, requireAdmin, uploadMedia.single("file"), handleMediaUpload);


// Points
router.get("/points/history", authenticate, getMyPointsHistory);
router.get("/points/leaderboard", authenticate, getLeaderboard);
router.post("/points/add", authenticate, requireAdmin, addPoints);


// Rewards
router.get("/rewards", getAllRewards);
router.post("/rewards", authenticate, requireAdmin, createReward);
router.patch("/rewards/reorder", authenticate, requireAdmin, reorderRewards);
router.patch("/rewards/:id", authenticate, requireAdmin, updateReward);
router.delete("/rewards/:id", authenticate, requireAdmin, deleteReward);

// Redemptions
router.post("/redemptions/generate", authenticate, redemptionRateLimit, generateRedemptionQR);
router.post("/redemptions/confirm", authenticate, requireStaff, confirmRedemption);
router.post("/redemptions/cancel", authenticate, cancelRedemption);
router.get("/redemptions/active", authenticate, getActiveRedemption);
router.get("/redemptions/status/:qrToken", authenticate, getRedemptionStatus);
router.get("/redemptions/history", authenticate, requireStaff, getScannerHistory);
router.get("/redemptions/my-history", authenticate, getMyRedemptionHistory);

// Events
router.get("/events", getAllEvents);
router.post("/events", authenticate, requireAdmin, createEvent);
router.patch("/events/reorder", authenticate, requireAdmin, reorderEvents);
router.patch("/events/:id", authenticate, requireAdmin, updateEvent);
router.post("/events/:id/notify", authenticate, requireAdmin, notifyEvent);
router.delete("/events/:id", authenticate, requireAdmin, deleteEvent);

// Users (Admin Only)
router.get("/users", authenticate, requireAdmin, getAllUsers);
router.patch("/users/:id/points", authenticate, requireAdmin, adjustPoints);
router.patch("/users/:id/block", authenticate, requireAdmin, toggleBlockUser);
router.patch("/users/:id/reward-status", authenticate, requireAdmin, toggleVipRewardStatus);
router.get("/users/:id/history", authenticate, requireAdmin, getUserHistory);
router.get("/users/:id/referrals", authenticate, requireAdmin, getUserReferrals);
router.delete("/users/:id", authenticate, requireAdmin, deleteUser);


// Admin Stats
router.get("/admin/stats", authenticate, requireAdmin, getAdminStats);
router.get("/admin/export", authenticate, requireAdmin, exportAudits);
router.post("/admin/push", authenticate, requireAdmin, sendCustomPush);

// Promo Tokens
router.post("/promo/generate", authenticate, requireAdmin, generatePromoToken);
router.post("/promo/claim", authenticate, promoClaimRateLimit, claimPromoToken);

// VIP Settings
router.get("/settings", getSettings);
router.post("/settings", authenticate, requireAdmin, updateSettings);
router.post("/settings/upload-video", authenticate, requireAdmin, upload.single("video"), uploadVideo);
router.get("/settings/mp-credentials", authenticate, requireAdmin, getMpCredentialsStatus);
router.post("/settings/mp-credentials", authenticate, requireAdmin, updateMpCredentials);

// VIP Benefits
router.get("/vip-benefits", authenticate, requireAdmin, getAllVipBenefits);
router.get("/vip-benefits/me", authenticate, getMyVipBenefits);
router.post("/vip-benefits", authenticate, requireAdmin, createVipBenefit);
router.patch("/vip-benefits/:id", authenticate, requireAdmin, updateVipBenefit);
router.delete("/vip-benefits/:id", authenticate, requireAdmin, deleteVipBenefit);

// Dynamic Avatars
router.get("/avatars", getAllAvatars);
router.post("/avatars", authenticate, requireAdmin, createAvatar);
router.delete("/avatars/:id", authenticate, requireAdmin, deleteAvatar);

// Member QR System
router.get("/member-qr/token", authenticate, generateMemberToken);
router.get("/member-qr/verify/:token", authenticate, requireStaff, verifyMemberToken);
router.post("/member-qr/credit", authenticate, requireStaff, creditPointsByToken);

// Feature Flags
router.get("/flags/public", getPublicFlags);
router.get("/flags", authenticate, requireAdmin, getAllFlags);
router.post("/flags", authenticate, requireAdmin, createFlag);
router.patch("/flags/:id", authenticate, requireAdmin, updateFlag);
router.delete("/flags/:id", authenticate, requireAdmin, deleteFlag);

// Ruleta Boston
router.get("/roulette/status", authenticate, getRouletteStatus);
router.post("/roulette/spin", authenticate, spinRoulette);
router.get("/admin/roulette", authenticate, requireAdmin, adminGetRoulette);
router.patch("/admin/roulette/settings", authenticate, requireAdmin, adminUpdateRouletteSettings);
router.post("/admin/roulette/prizes", authenticate, requireAdmin, adminCreateRoulettePrize);
router.patch("/admin/roulette/prizes/:id", authenticate, requireAdmin, adminUpdateRoulettePrize);
router.delete("/admin/roulette/prizes/:id", authenticate, requireAdmin, adminDeleteRoulettePrize);

export default router;
