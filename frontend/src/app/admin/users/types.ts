export type AdminUser = {
  id: string;
  dni: string;
  firstName: string;
  lastName: string;
  email: string;
  whatsapp: string;
  points: number;
  role: string;
  isBlocked: boolean;
  membershipLevel: string;
  vipRewardSentAt: string | null;
  birthDate: string | null;
  referralCode: string | null;
  _count: {
    referrals: number;
  };
};

export type HistoryItem = {
  id: string;
  pointsGained: number;
  description: string;
  source: string;
  createdAt: string;
};

export type RedemptionItem = {
  id: string;
  status: string;
  createdAt: string;
  reward?: { name: string };
  event?: { title: string };
  customTitle?: string;
};

export const calculateAge = (birthDateString: string | null) => {
  if (!birthDateString) return null;
  const today = new Date();
  const birthDate = new Date(birthDateString);
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
};
