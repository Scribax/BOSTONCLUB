export const VIP_MEDAL_IMAGES: Record<string, any> = {
  BRONCE: require('../../assets/images/medal-bronce.png'),
  ORO: require('../../assets/images/medal-oro.png'),
  PLATINO: require('../../assets/images/medal-platino.png'),
  DIAMANTE: require('../../assets/images/medal-diamante.png'),
  'SÚPER VIP': require('../../assets/images/medal-supervip.png'),
};

export function getVipMedalImage(level?: string) {
  if (!level) return VIP_MEDAL_IMAGES.BRONCE;
  const upper = level.toUpperCase().trim();
  if (upper === 'BRONZE' || upper === 'BRONCE') return VIP_MEDAL_IMAGES.BRONCE;
  if (upper === 'GOLD' || upper === 'ORO') return VIP_MEDAL_IMAGES.ORO;
  if (upper === 'PLATINUM' || upper === 'PLATINO') return VIP_MEDAL_IMAGES.PLATINO;
  if (upper === 'DIAMOND' || upper === 'DIAMANTE') return VIP_MEDAL_IMAGES.DIAMANTE;
  if (upper === 'SUPER VIP' || upper === 'SUPER_VIP' || upper === 'SÚPER VIP') {
    return VIP_MEDAL_IMAGES['SÚPER VIP'];
  }
  return VIP_MEDAL_IMAGES.BRONCE;
}
