export type ContentTab = 'BANNER' | 'EVENTO' | 'PROMO' | 'POPUP' | 'GLOBAL';

export type ContentType = 'BANNER' | 'EVENTO' | 'PROMO' | 'POPUP' | 'EVENT';

export type MediaType = 'IMAGE' | 'VIDEO';

export type ContentItem = {
  id: string;
  title: string;
  description: string;
  details?: string;
  location?: string;
  eventDate?: string;
  imageUrl?: string | null;
  videoUrl?: string | null;
  mediaType: MediaType;
  order: number;
  isActive: boolean;
  type: ContentType;
  benefits?: string;
  buttonText?: string;
  externalLink?: string;
  isAdultOnly: boolean;
  content?: string;
  gallery?: string;
  isRedeemable: boolean;
  redemptionPolicy: string;
  benefitType: string | null;
  benefitValue: string | null;
  secondaryImageUrl?: string;
  secondaryMediaType?: MediaType;
  linkedEventId?: string;
};

export type ContentFormState = {
  title: string;
  description: string;
  details: string;
  location: string;
  eventDate: string;
  benefits: string;
  mediaType: MediaType;
  imageUrl: string;
  videoUrl: string;
  buttonText: string;
  externalLink: string;
  isAdultOnly: boolean;
  content: string;
  gallery: string[];
  secondaryImageUrl: string;
  secondaryMediaType: MediaType;
  linkedEventId: string;
  isRedeemable: boolean;
  redemptionPolicy: string;
  benefitType: string;
  benefitValue: string;
};

export const createInitialFormState = (tab: ContentTab): ContentFormState => ({
  title: "",
  description: "",
  details: "",
  location: "Boston Club",
  eventDate: "",
  benefits: "",
  mediaType: "IMAGE",
  imageUrl: "",
  videoUrl: "",
  buttonText: tab === 'BANNER' ? 'VER MÁS' : 'RESERVAR MESA',
  externalLink: "",
  isAdultOnly: false,
  content: "",
  gallery: [],
  secondaryImageUrl: "",
  secondaryMediaType: "IMAGE",
  linkedEventId: "",
  isRedeemable: false,
  redemptionPolicy: "ONCE_TOTAL",
  benefitType: "TWO_FOR_ONE",
  benefitValue: "",
});
