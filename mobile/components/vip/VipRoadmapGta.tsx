import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, Image, Animated, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Crown, Check, Lock, Sparkles, MapPin } from 'lucide-react-native';
import { getVipMedalImage } from './VipMedals';

interface VipRoadmapGtaProps {
  user: any;
  settings: any;
  benefits?: any[];
  transparentBg?: boolean;
}

type TierConfig = {
  key: string;
  name: string;
  subtitle: string;
  threshold: number;
  color: string;
  glow: string;
  settingsField: string;
};

const normalizeLevel = (level?: string) => {
  if (!level) return 'BRONCE';
  const upper = level.toUpperCase().trim();
  if (upper === 'BRONZE') return 'BRONCE';
  if (upper === 'GOLD') return 'ORO';
  if (upper === 'PLATINUM') return 'PLATINO';
  if (upper === 'DIAMOND') return 'DIAMANTE';
  if (upper === 'SUPER VIP' || upper === 'SUPER_VIP') return 'SÚPER VIP';
  return upper;
};

const parseBenefitsText = (raw?: string): string[] => {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split('\n')
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
};

export function VipRoadmapGta({ user, settings, benefits = [], transparentBg = false }: VipRoadmapGtaProps) {
  const points = Number(user?.points ?? 0);
  const currentLevel = normalizeLevel(user?.membershipLevel);

  const tiersAsc: TierConfig[] = useMemo(
    () => [
      {
        key: 'BRONCE',
        name: 'BRONCE',
        subtitle: 'Inicio en la noche',
        threshold: 0,
        color: '#CD7F32',
        glow: 'rgba(205, 127, 50, 0.35)',
        settingsField: 'bronceBenefits',
      },
      {
        key: 'ORO',
        name: 'ORO',
        subtitle: 'Mesa & Barra Priority',
        threshold: Number(settings?.goldThreshold ?? 5000),
        color: '#F5C451',
        glow: 'rgba(245, 196, 81, 0.45)',
        settingsField: 'goldBenefits',
      },
      {
        key: 'PLATINO',
        name: 'PLATINO',
        subtitle: 'Acceso Anticipado',
        threshold: Number(settings?.platinumThreshold ?? 20000),
        color: '#E5E4E2',
        glow: 'rgba(229, 228, 226, 0.4)',
        settingsField: 'platinumBenefits',
      },
      {
        key: 'DIAMANTE',
        name: 'DIAMANTE',
        subtitle: 'Vice Cyan Lounge',
        threshold: Number(settings?.diamondThreshold ?? 50000),
        color: '#22D3EE',
        glow: 'rgba(34, 211, 238, 0.45)',
        settingsField: 'diamondBenefits',
      },
      {
        key: 'SÚPER VIP',
        name: 'SÚPER VIP',
        subtitle: 'Penthouse All-Access',
        threshold: Number(settings?.superVipThreshold ?? 100000),
        color: '#FF2E93',
        glow: 'rgba(255, 46, 147, 0.5)',
        settingsField: 'superVipBenefits',
      },
    ],
    [settings]
  );

  const currentTierIdx = useMemo(() => {
    const byName = tiersAsc.findIndex((t) => t.name === currentLevel);
    if (byName !== -1) return byName;
    let idx = 0;
    for (let i = 0; i < tiersAsc.length; i++) {
      if (points >= tiersAsc[i].threshold) idx = i;
    }
    return idx;
  }, [tiersAsc, currentLevel, points]);

  const nextTier = currentTierIdx < tiersAsc.length - 1 ? tiersAsc[currentTierIdx + 1] : null;
  const currentTier = tiersAsc[currentTierIdx];

  // Segment-based progress (each tier step is 25% of the road) for crisp visual movement
  const overallProgress = useMemo(() => {
    if (!nextTier) return 1;
    const segmentSpan = nextTier.threshold - currentTier.threshold;
    const segmentProgress =
      segmentSpan > 0
        ? Math.max(0, Math.min(1, (points - currentTier.threshold) / segmentSpan))
        : 1;
    return Math.min(1, (currentTierIdx + segmentProgress) / (tiersAsc.length - 1));
  }, [points, currentTier, nextTier, currentTierIdx, tiersAsc.length]);

  const segmentRatio = useMemo(() => {
    if (!nextTier) return 1;
    const span = nextTier.threshold - currentTier.threshold;
    if (span <= 0) return 1;
    return Math.max(0, Math.min(1, (points - currentTier.threshold) / span));
  }, [points, currentTier, nextTier]);

  const barAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(barAnim, {
      toValue: segmentRatio,
      friction: 9,
      tension: 50,
      useNativeDriver: true,
    }).start();
  }, [segmentRatio]);

  // Display top-down: SÚPER VIP (Penthouse) at top -> BRONCE (Street) at bottom
  const tiersDesc = useMemo(() => [...tiersAsc].reverse(), [tiersAsc]);

  const pointsRemaining = nextTier ? Math.max(0, nextTier.threshold - points) : 0;

  return (
    <View
      style={{
        borderRadius: 32,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: 'rgba(255, 46, 147, 0.35)',
        backgroundColor: transparentBg ? 'rgba(9, 5, 20, 0.58)' : '#07040F',
      }}
    >
      {/* AI-Generated GTA VI / Vice City Background (skipped when parent modal already renders it full-bleed) */}
      {!transparentBg && (
        <>
          <Image
            source={require('../../assets/images/vip-map-gta6.jpg')}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: '100%',
              height: '100%',
              opacity: 0.88,
            }}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(7,4,15,0.42)', 'rgba(14,7,28,0.25)', 'rgba(7,4,15,0.72)']}
            style={StyleSheet.absoluteFill}
          />
        </>
      )}

      <View style={{ padding: 20 }}>
        {/* GTA VI HUD Header */}
        <View className="flex-row items-center justify-between mb-3">
          <View
            style={{
              backgroundColor: 'rgba(255, 46, 147, 0.16)',
              borderColor: 'rgba(255, 46, 147, 0.45)',
            }}
            className="px-3 py-1 rounded-full border flex-row items-center"
          >
            <Sparkles size={11} color="#FF2E93" />
            <Text style={{ color: '#FF70B8' }} className="text-[9px] font-black uppercase tracking-[0.2em] ml-1.5">
              VICE VIP ROADMAP
            </Text>
          </View>
          <Text style={{ color: '#22D3EE' }} className="text-[10px] font-black uppercase tracking-widest">
            {Math.round(overallProgress * 100)}% COMPLETADO
          </Text>
        </View>

        <Text className="text-white text-2xl font-black italic uppercase tracking-tighter">
          Ruta al Penthouse
        </Text>
        <Text className="text-white/60 text-[11px] font-semibold mt-0.5 mb-4">
          {nextTier
            ? `Te faltan ${pointsRemaining.toLocaleString()} PTS para desbloquear ${nextTier.name}`
            : '¡Alcanzaste la cima! Todos los rangos desbloqueados.'}
        </Text>

        {/* Next-Level HUD Progress Bar (Native Driver scaleX) */}
        <View
          style={{
            backgroundColor: 'rgba(0,0,0,0.55)',
            borderColor: 'rgba(255,255,255,0.12)',
          }}
          className="rounded-2xl p-3.5 border mb-6"
        >
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-white/70 text-[10px] font-black uppercase tracking-wider">
              {currentTier.name} • {points.toLocaleString()} PTS
            </Text>
            <Text style={{ color: nextTier ? nextTier.color : '#FF2E93' }} className="text-[10px] font-black uppercase tracking-wider">
              {nextTier ? `META ${nextTier.name}: ${nextTier.threshold.toLocaleString()}` : 'MÁXIMO'}
            </Text>
          </View>

          <View
            style={{
              height: 10,
              borderRadius: 999,
              backgroundColor: 'rgba(255,255,255,0.08)',
              overflow: 'hidden',
            }}
          >
            <Animated.View
              style={{
                width: '100%',
                height: '100%',
                borderRadius: 999,
                transformOrigin: 'left',
                transform: [{ scaleX: barAnim }],
              }}
            >
              <LinearGradient
                colors={['#22D3EE', '#FF2E93', '#F5C451']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ flex: 1 }}
              />
            </Animated.View>
          </View>
        </View>

        {/* Vertical GTA Avenue Progression */}
        <View style={{ position: 'relative' }}>
          {/* Vertical Track Line behind nodes */}
          <View
            style={{
              position: 'absolute',
              left: 17,
              top: 24,
              bottom: 24,
              width: 4,
              borderRadius: 2,
              backgroundColor: 'rgba(255,255,255,0.1)',
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                height: `${Math.max(10, Math.round(overallProgress * 100))}%`,
                backgroundColor: '#22D3EE',
              }}
            />
          </View>

          <View className="gap-y-3.5">
            {tiersDesc.map((tier) => {
              const tierIdx = tiersAsc.findIndex((t) => t.name === tier.name);
              const isCurrent = tierIdx === currentTierIdx;
              const isUnlocked = points >= tier.threshold || tierIdx <= currentTierIdx;
              const missing = Math.max(0, tier.threshold - points);

              const dynamicBenefits = benefits
                .filter((b) => normalizeLevel(b.level) === tier.name)
                .map((b) => b.title);
              const settingsBenefits = parseBenefitsText(settings?.[tier.settingsField]);
              const perks = Array.from(new Set([...dynamicBenefits, ...settingsBenefits])).slice(0, 3);

              return (
                <View key={tier.key} className="flex-row items-stretch">
                  {/* Left Milestone Marker */}
                  <View className="w-9 items-center pt-4 z-10">
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: isCurrent
                          ? tier.color
                          : isUnlocked
                            ? '#0D1B2A'
                            : '#12101A',
                        borderWidth: 2,
                        borderColor: isUnlocked ? tier.color : 'rgba(255,255,255,0.18)',
                        alignItems: 'center',
                        justifyContent: 'center',
                        shadowColor: tier.color,
                        shadowOpacity: isCurrent ? 0.9 : 0,
                        shadowRadius: 10,
                        elevation: isCurrent ? 8 : 0,
                      }}
                    >
                      {isCurrent ? (
                        <MapPin size={14} color="#050505" strokeWidth={3} />
                      ) : isUnlocked ? (
                        <Check size={14} color={tier.color} strokeWidth={3} />
                      ) : (
                        <Lock size={12} color="rgba(255,255,255,0.35)" />
                      )}
                    </View>
                  </View>

                  {/* Tier Card */}
                  <View
                    style={{
                      flex: 1,
                      marginLeft: 10,
                      borderRadius: 22,
                      padding: 14,
                      backgroundColor: isCurrent
                        ? 'rgba(20, 12, 36, 0.92)'
                        : isUnlocked
                          ? 'rgba(14, 12, 24, 0.78)'
                          : 'rgba(10, 9, 16, 0.65)',
                      borderWidth: isCurrent ? 1.5 : 1,
                      borderColor: isCurrent
                        ? tier.color
                        : isUnlocked
                          ? `${tier.color}55`
                          : 'rgba(255,255,255,0.08)',
                    }}
                  >
                    <View className="flex-row items-center justify-between mb-1.5">
                      <View className="flex-row items-center">
                        <Image
                          source={getVipMedalImage(tier.name)}
                          style={{ width: 24, height: 24, borderRadius: 12, opacity: isUnlocked ? 1 : 0.4 }}
                          resizeMode="cover"
                        />
                        <Text
                          style={{ color: isUnlocked ? tier.color : 'rgba(255,255,255,0.55)' }}
                          className="font-black text-base italic uppercase tracking-tighter ml-2"
                        >
                          {tier.name}
                        </Text>
                      </View>

                      {isCurrent ? (
                        <View
                          style={{ backgroundColor: tier.color }}
                          className="px-2.5 py-0.5 rounded-full"
                        >
                          <Text className="text-black font-black text-[8px] uppercase tracking-widest">
                            ESTÁS AQUÍ
                          </Text>
                        </View>
                      ) : isUnlocked ? (
                        <Text style={{ color: '#22D3EE' }} className="font-black text-[9px] uppercase tracking-widest">
                          DESBLOQUEADO
                        </Text>
                      ) : (
                        <Text className="text-white/60 font-black text-[9px] uppercase tracking-wider">
                          Faltan {missing.toLocaleString()} PTS
                        </Text>
                      )}
                    </View>

                    <Text className="text-white/40 text-[9px] font-bold uppercase tracking-widest mb-2">
                      {tier.subtitle} • {tier.threshold === 0 ? 'INICIAL' : `${tier.threshold.toLocaleString()} PTS`}
                    </Text>

                    {perks.length > 0 && (
                      <View className="gap-y-1 pt-2 border-t border-white/10">
                        {perks.map((perk, idx) => (
                          <View key={idx} className="flex-row items-center">
                            <View
                              style={{ backgroundColor: isUnlocked ? tier.color : 'rgba(255,255,255,0.25)' }}
                              className="w-1.5 h-1.5 rounded-full mr-2"
                            />
                            <Text
                              numberOfLines={1}
                              className={`text-[11px] flex-1 ${isUnlocked ? 'text-white/85 font-semibold' : 'text-white/40'}`}
                            >
                              {perk}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}
