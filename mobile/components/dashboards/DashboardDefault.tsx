import React, { useEffect, useState, useRef } from 'react';
import { useAnimatedCounter } from '../../hooks/useAnimatedCounter';
import { View, Text, ScrollView, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, Modal, Animated, useWindowDimensions, Alert, StyleSheet } from 'react-native';
import { Image } from 'expo-image';

const HERO_FALLBACK_IMG = require('../../assets/images/hero-club-default.jpg');
const VIP_CREST_IMG = require('../../assets/images/boston-vip-crest.jpg');
const ROULETTE_THUMB_IMG = require('../../assets/images/roulette-wheel-3d.png');
const MYSTERY_BOX_THUMB_IMG = require('../../assets/images/mystery-box-closed.jpg');
import { Crown, Star, Flame, Ticket, ArrowRight, User as UserIcon, MapPin, CreditCard, Gift, QrCode, History, X, Calendar, TrendingUp, Zap, WifiOff, Dices } from 'lucide-react-native';
import { BostonRouletteModal } from '../roulette/BostonRouletteModal';
import { MysteryBoxModal } from '../vip/MysteryBoxModal';
import { getVipMedalImage } from '../vip/VipMedals';
import api, { logout } from '../../lib/api';
import { StatusBar } from 'expo-status-bar';
import { VideoPlayer } from '../../components/VideoPlayer';
import { FadeInView } from '../../components/FadeInView';
import { LinearGradient } from 'expo-linear-gradient';
import { VipStatusModal } from '../VipStatusModal';
import { useTheme } from '../../contexts/ThemeContext';
import HappyHourExplosion from '../../components/HappyHourExplosion';
import { DashboardProps } from './types';

// FIX PERF #4: Array estático fuera del componente → no se recrea en cada render
const PROGRESS_TEXTURE_BARS = [...Array(20)].map((_, i) => i);

let hasShownGlobalPopup = false;

type UserData = {
  id: string;
  firstName: string;
  lastName: string;
  points: number;
  membershipLevel: string;
  streak?: number;
  lastStreakDate?: string;
  referralCode?: string;
};

type BannerEvent = {
  id: string;
  title: string;
  description: string;
  benefits?: string;
  imageUrl?: string;
  videoUrl?: string;
  mediaType: 'IMAGE' | 'VIDEO';
};

// Componente helper para animaciones optimizadas removido de acá y movido a components/FadeInView.tsx

const StreakBadge = React.memo(({ streak }: { streak: number }) => {
  if (streak <= 0) return null;

  const multiplier = streak >= 7 ? 'x2.0' : (streak >= 4 ? 'x1.5' : '');

  return (
    <FadeInView
      className="flex-row items-center bg-[#FF3B30]/10 border border-[#FF3B30]/30 rounded-full px-3 py-1 self-start mt-2"
    >
      <Flame size={12} color="#FF3B30" fill="#FF3B30" />
      <Text className="text-[#FF3B30] font-black text-[9px] uppercase tracking-tighter ml-1.5">
        Racha {streak} {streak === 1 ? 'visita' : 'visitas'} {multiplier ? `• ${multiplier}` : ''}
      </Text>
    </FadeInView>
  );
});

const AnimatedPointsText = React.memo(({ points }: { points: number }) => {
  const animatedPts = useAnimatedCounter(points);
  return (
    <Text className="text-white font-black text-xl italic tracking-tighter leading-none">
      {animatedPts.toLocaleString()}
    </Text>
  );
});

const SOURCE_LABELS: Record<string, string> = {
  COMPRA_POSNET: 'Compra en caja',
  DAILY_CHECKIN: 'Check-in diario',
  CARNET_DIGITAL: 'Carnet digital',
  BIRTHDAY: 'Regalo de cumpleaños',
  REFERIDO: 'Referido',
  REFERRAL: 'Referido',
  PROMO: 'Promo especial',
  PROMO_TOKEN: 'Promo especial',
  CANJE_PROMO: 'Promo canjeada',
  CANJE_VIP: 'Beneficio VIP',
  ADMIN: 'Ajuste / Canje',
};

export default function DashboardDefault({
  user, banners, promoBanners, activeRedemption, settings, nextTier, isBirthday, recentHistory,
  loading, setLoading, errorStatus, refreshing, onRefresh, loadProfile,
  router, isScreenFocused, currentPopup, showPopupModal, setShowPopupModal,
  resolveImageUrl, showGuide, setShowGuide, showBenefits, setShowBenefits,
  fetchVipBenefits, vipBenefits, vipBenefitsLoading, redeemingVipId, handleRedeemVipBenefit
}: DashboardProps) {
  const { theme, isHappyHour } = useTheme();
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const CAROUSEL_WIDTH = SCREEN_WIDTH - 48; // SCREEN_WIDTH minus px-6 (24px * 2)
  const [currentBannerIdx, setCurrentBannerIdx] = useState(0);
  const [currentPromoIdx, setCurrentPromoIdx] = useState(0);
  const [showRoulette, setShowRoulette] = useState(false);
  const [showMysteryBox, setShowMysteryBox] = useState(false);
  const currentBannerIdxRef = useRef(0);
  const currentPromoIdxRef = useRef(0);
  currentBannerIdxRef.current = currentBannerIdx;
  currentPromoIdxRef.current = currentPromoIdx;

  // FIX: New Architecture requiere que estas referencias sean estables (no recreadas en cada render)
  const onViewableItemsChangedRef = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      const idx = viewableItems[0].index ?? 0;
      currentBannerIdxRef.current = idx;
      setCurrentBannerIdx(idx);
    }
  });

  const onPromoViewableItemsChangedRef = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      const idx = viewableItems[0].index ?? 0;
      currentPromoIdxRef.current = idx;
      setCurrentPromoIdx(idx);
    }
  });

  const viewabilityConfigRef = useRef({ itemVisiblePercentThreshold: 50 });
  const bannerListRef = useRef<FlatList>(null);
  const promoListRef = useRef<FlatList>(null);

  // Auto-scroll effects (sin recrear el intervalo en cada cambio de slide)
  useEffect(() => {
    if (isScreenFocused && banners.length > 1) {
      const interval = setInterval(() => {
        const nextIdx = (currentBannerIdxRef.current + 1) % banners.length;
        try {
          bannerListRef.current?.scrollToIndex({ index: nextIdx, animated: true });
        } catch {
          // Ignorar silenciosamente si el layout aún no cargó
        }
      }, 6000);
      return () => clearInterval(interval);
    }
  }, [banners.length, isScreenFocused]);

  useEffect(() => {
    if (isScreenFocused && promoBanners.length > 1) {
      const interval = setInterval(() => {
        const nextIdx = (currentPromoIdxRef.current + 1) % promoBanners.length;
        try {
          promoListRef.current?.scrollToIndex({ index: nextIdx, animated: true });
        } catch {
          // Ignorar silenciosamente
        }
      }, 6000);
      return () => clearInterval(interval);
    }
  }, [promoBanners.length, isScreenFocused]);

  if (loading || (!user && !errorStatus)) {
    return (
      <View className="flex-1 bg-[#050505] items-center justify-center">
        <ActivityIndicator size="large" color="#D4AF37" />
        <Text className="text-white/50 uppercase font-black tracking-widest text-[10px] mt-4">Boston Club</Text>
      </View>
    );
  }

  if (errorStatus === 'connection') {
    return (
      <View className="flex-1 bg-[#050505] items-center justify-center px-10">
        <View className="w-20 h-20 bg-white/5 rounded-3xl items-center justify-center border border-white/10 mb-6">
          <WifiOff size={32} color="#F5C451" />
        </View>
        <Text className="text-white text-xl font-black italic uppercase tracking-tighter text-center mb-2">Error de conexión</Text>
        <Text className="text-white/40 text-[10px] font-bold text-center mb-10 leading-4 uppercase tracking-widest">
          No pudimos conectar con los servidores de Boston. Revisa tus datos móviles o WiFi.
        </Text>

        <TouchableOpacity
          onPress={() => {
            setLoading(true);
            loadProfile();
          }}
          className="bg-boston-gold py-4 px-10 rounded-2xl shadow-lg shadow-boston-gold/20"
        >
          <Text className="text-black font-black uppercase text-xs tracking-widest">Reintentar Conexión</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={async () => {
            await logout();
            router.replace('/login');
          }}
          className="mt-6"
        >
          <Text className="text-white/20 font-bold uppercase text-[9px] tracking-widest underline">Cambiar de cuenta</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!user) return null; // Safety check

  const pts = user.points;

  const getAuraColor = () => {
    switch (user.membershipLevel) {
      case 'ORO': return 'bg-[#D4AF37]';
      case 'PLATINO': return 'bg-white';
      case 'DIAMANTE': return 'bg-cyan-400';
      case 'SÚPER VIP': return 'bg-[#FF3B30]';
      default: return 'bg-[#CC6633]';
    }
  };

  const banner = banners[currentBannerIdx];

  return (
    <View className="flex-1 bg-[#050505] relative">
      <StatusBar style="light" />

      {/* Background Aura */}
      <View style={{ backgroundColor: theme.primary }} className={`absolute top-0 right-0 w-80 h-80 rounded-full opacity-10 blur-[100px]`} />

      <ScrollView
        className="flex-1 bg-[#050505]"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#D4AF37" />}
      >
        {/* Header & Hero Carousel Section */}
        <View className="relative">
          {/* Top Bar Overlay */}
          <View className="absolute top-0 w-full z-50 flex-row justify-between items-center px-6 pt-16">
            <View className="bg-black/30 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10">
              <Text className="text-white font-black text-[10px] tracking-widest uppercase italic">Boston Club</Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push('/profile')}
              className="w-11 h-11 rounded-full bg-black/40 border border-white/10 items-center justify-center shadow-2xl backdrop-blur-md"
            >
              <UserIcon size={18} color="white" />
            </TouchableOpacity>
          </View>

          {/* Happy Hour Banner pill — dentro del scroll, estático */}
          {isHappyHour && (
            <FadeInView delay={300} style={{ position: 'absolute', top: 120, width: '100%', zIndex: 40, alignItems: 'center' }}>
              <View style={{ backgroundColor: theme.secondary, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, shadowColor: theme.secondary, shadowOffset: {width: 0, height: 0}, shadowOpacity: 0.8, shadowRadius: 15, borderWidth: 1, borderColor: '#FFF' }}>
                <Text style={{ color: 'black', fontWeight: '900', fontSize: 11, textTransform: 'uppercase', letterSpacing: 2 }}>¡HAPPY HOUR ACTIVO! Puntos x2</Text>
              </View>
            </FadeInView>
          )}

          {/* Hero Carousel */}
          <View style={{ height: SCREEN_HEIGHT * 0.62 }}>
            <FlatList
              ref={bannerListRef}
              data={banners.length > 0 ? banners : [{ id: 'empty', title: 'BOSTON CLUB', description: 'Tu noche exclusiva empieza acá', mediaType: 'IMAGE' } as any]}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              removeClippedSubviews
              initialNumToRender={2}
              maxToRenderPerBatch={2}
              windowSize={3}
              onViewableItemsChanged={onViewableItemsChangedRef.current}
              viewabilityConfig={viewabilityConfigRef.current}
              getItemLayout={(data, index) => ({
                length: SCREEN_WIDTH,
                offset: SCREEN_WIDTH * index,
                index,
              })}
              renderItem={({ item, index }: { item: any; index: number }) => (
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => item.id !== 'empty' && router.push({
                    pathname: '/banner/[id]',
                    params: { id: item.id, initialData: JSON.stringify(item) }
                  })}
                  style={{ width: SCREEN_WIDTH, height: '100%' }}
                  className="relative bg-[#0c0c0c]"
                >
                  {item.mediaType === 'VIDEO' && item.videoUrl ? (
                    isScreenFocused ? (
                      <VideoPlayer
                        uri={resolveImageUrl(item.videoUrl) || ''}
                        style={{ width: '100%', height: '100%' }}
                        paused={index !== currentBannerIdx}
                      />
                    ) : (
                      <Image
                        source={item.imageUrl ? { uri: resolveImageUrl(item.imageUrl) || '' } : HERO_FALLBACK_IMG}
                        style={{ width: '100%', height: '100%', opacity: 0.85 }}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    )
                  ) : (
                    <Image
                      source={item.imageUrl ? { uri: resolveImageUrl(item.imageUrl) || '' } : HERO_FALLBACK_IMG}
                      style={{ width: '100%', height: '100%', opacity: 0.88 }}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  )}

                  {/* Real LinearGradient Scrim */}
                  <LinearGradient
                    colors={['rgba(5,5,5,0.55)', 'rgba(5,5,5,0.1)', 'rgba(5,5,5,0.88)', '#050505']}
                    locations={[0, 0.35, 0.78, 1]}
                    style={StyleSheet.absoluteFill}
                  />

                  {/* Banner Content Overlay */}
                  <View className="absolute bottom-14 left-0 right-0 px-8">
                    <FadeInView delay={300}>
                      <View className="bg-white px-4 py-1.5 rounded-sm self-start mb-3 shadow-2xl">
                        <Text className="text-black font-black text-xs uppercase italic tracking-tighter">
                          ¡HOLA, {user.firstName.toUpperCase()}!
                        </Text>
                      </View>
                      <Text className="text-white text-5xl font-black uppercase italic tracking-tighter leading-[44px] mb-2">
                        {item.title}
                      </Text>
                      <Text className="text-white/75 text-xs font-bold uppercase tracking-widest">
                        {item.description}
                      </Text>
                      {item.id !== 'empty' && (
                        <View className="bg-boston-gold/20 self-start px-3 py-1.5 rounded-full mt-4 border border-boston-gold/40">
                          <Text className="text-boston-gold font-black text-[8px] tracking-widest uppercase">Toca para ver más</Text>
                        </View>
                      )}
                    </FadeInView>
                  </View>
                </TouchableOpacity>
              )}
            />

            {/* Pagination Dots */}
            <View className="absolute bottom-6 w-full flex-row justify-center gap-2">
              {banners.map((_, idx) => (
                <View key={idx} className={`h-1 rounded-full transition-all ${idx === currentBannerIdx ? 'w-8 bg-white' : 'w-2 bg-white/20'}`} />
              ))}
            </View>
          </View>
        </View>

        {/* Luxury Birthday Mystery Box Card (Birthday only + Admin preview) */}
        {(isBirthday || (user as any).role === 'ADMIN') && (
          <FadeInView delay={450} className="px-6 mt-4 mb-1 z-[60]">
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => setShowMysteryBox(true)}
              style={{
                borderRadius: 26,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: 'rgba(245, 196, 81, 0.42)',
                backgroundColor: '#0A0908',
              }}
            >
              <LinearGradient
                colors={['rgba(245, 196, 81, 0.14)', 'rgba(20, 15, 8, 0.9)', '#0A0908']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ padding: 14, flexDirection: 'row', alignItems: 'center' }}
              >
                <Image
                  source={MYSTERY_BOX_THUMB_IMG}
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 16,
                    marginRight: 14,
                    borderWidth: 1,
                    borderColor: 'rgba(245, 196, 81, 0.3)',
                  }}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={{ color: '#F5C451', fontSize: 9, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 2 }}>
                    {isBirthday ? 'Regalo de Cumpleaños' : 'Vista previa Cumpleaños'}
                  </Text>
                  <Text style={{ color: '#FFF', fontSize: 16, fontWeight: '900', fontStyle: 'italic', textTransform: 'uppercase', letterSpacing: -0.3, marginTop: 2 }} numberOfLines={1}>
                    ¡Feliz Día, {user.firstName}!
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 10, fontWeight: '600', marginTop: 1 }}>
                    Tenés un Cofre VIP esperando
                  </Text>
                </View>
                <View style={{ backgroundColor: '#F5C451', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 }}>
                  <Text style={{ color: '#050505', fontWeight: '900', fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>
                    Abrir
                  </Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </FadeInView>
        )}

        {/* Active Ticket Banner - New Dynamic Component */}
        {activeRedemption && (
          <FadeInView className="px-6 mt-4 mb-2 z-[60]">
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => router.push({
                pathname: '/reward-qr',
                params: { token: activeRedemption.qrToken, reward: activeRedemption.title }
              })}
              className="bg-boston-gold rounded-[2rem] p-5 flex-row items-center shadow-2xl shadow-boston-gold/20"
            >
              <View className="w-12 h-12 rounded-2xl bg-black items-center justify-center mr-4">
                <QrCode size={24} color="#D4AF37" />
              </View>
              <View className="flex-1">
                <Text className="text-black font-black text-[9px] uppercase tracking-[0.2em] mb-1">Tienes un canje listo</Text>
                <Text className="text-black font-black text-xl italic uppercase tracking-tighter" numberOfLines={1}>
                  {activeRedemption.title}
                </Text>
              </View>
              <View className="w-10 h-10 rounded-full bg-black/10 items-center justify-center">
                <ArrowRight size={20} color="black" />
              </View>
            </TouchableOpacity>
          </FadeInView>
        )}

        {/* Floating Tier Card - New Skeuomorphic Style */}
        <FadeInView delay={500} className="px-6 mt-4">
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => { setShowBenefits(true); fetchVipBenefits(); }}
            style={{
              shadowColor: theme.primary,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.45,
              shadowRadius: 12,
              elevation: 8,
              zIndex: 50,
              borderWidth: 1,
              borderColor: `${theme.primary}66`,
              backgroundColor: theme.surface,
              borderRadius: 40,
              padding: 24
            }}
          >
            {/* Header Section */}
            <View className="flex-row justify-between items-center mb-6">
              <View className="flex-row items-center flex-1 mr-3">
                {/* 3D Metallic VIP Crest */}
                <View
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 28,
                    overflow: 'hidden',
                    borderWidth: 1.5,
                    borderColor: '#D4AF37',
                    backgroundColor: '#050505',
                    marginRight: 12,
                    shadowColor: '#D4AF37',
                    shadowOpacity: 0.45,
                    shadowRadius: 10,
                    elevation: 8,
                  }}
                >
                  <Image source={getVipMedalImage(user.membershipLevel)} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" />
                </View>

                <View style={{ flex: 1 }}>
                  <Text className="text-white/40 font-black text-[10px] uppercase tracking-widest mb-1 italic">NIVEL</Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    className="text-white text-2xl font-black uppercase italic tracking-tighter leading-none"
                  >
                    {user.membershipLevel.toUpperCase()}
                  </Text>
                  <TouchableOpacity onPress={() => router.push('/club-info')} activeOpacity={0.7}>
                    <StreakBadge streak={user.streak || 0} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Points Pill */}
              <View style={{ backgroundColor: theme.surface, borderColor: `${theme.primary}4D`, borderWidth: 1 }} className="rounded-2xl p-2 flex-row items-center px-4 shadow-lg">
                <View style={{ backgroundColor: theme.primary }} className="w-8 h-8 rounded-full items-center justify-center mr-3">
                  <Star size={14} color="white" fill="white" />
                </View>
                <View>
                  <AnimatedPointsText points={user.points} />
                  <Text style={{ color: theme.primary }} className="font-black text-[8px] uppercase tracking-widest mt-0.5">PUNTOS</Text>
                </View>
                <ArrowRight size={12} color="white" className="ml-3 opacity-30" />
              </View>
            </View>

            {/* New 3D Progress Bar */}
            <View className="relative mb-6">
              <View className="h-4 bg-black rounded-full w-full border border-white/5 overflow-hidden">
                {/* Track Background Texture */}
                <View className="absolute inset-0 opacity-20 flex-row">
                  {PROGRESS_TEXTURE_BARS.map((i) => (
                    <View key={i} className="w-1 h-full bg-white/20 mr-4 -rotate-45" />
                  ))}
                </View>

                {/* Progress Fill with Gloss */}
                <View
                  style={{ width: `${nextTier?.currentProgress ?? 100}%` }}
                  className="absolute top-0 left-0 h-full"
                >
                  <LinearGradient
                    colors={[theme.primaryGlow, theme.primary, theme.primaryDark]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={{ flex: 1, borderRadius: 10 }}
                  />
                  {/* Gloss Overlay */}
                  <View className="absolute top-0 left-0 right-0 h-[40%] bg-white/20 rounded-full mx-1 mt-0.5" />
                </View>
              </View>

              {/* Glowing Orb Progress Thumb */}
              <View
                style={{
                  left: `${Math.min(94, Math.max(0, (nextTier?.currentProgress ?? 100) - 2))}%`,
                  backgroundColor: theme.primary,
                  shadowColor: theme.primary,
                  shadowOpacity: 0.9,
                  shadowRadius: 8,
                  elevation: 6,
                }}
                className="absolute top-[-3px] w-5 h-5 rounded-full border-2 border-[#FFF] items-center justify-center"
              >
                <View className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
              </View>
            </View>

            {/* Countdown al siguiente nivel */}
            {nextTier && (
              <View className="flex-row items-center justify-between mb-4 px-1">
                <View className="flex-row items-center">
                  <TrendingUp size={11} color={theme.secondary} />
                  <Text className="text-white/60 text-[9px] font-black uppercase tracking-widest ml-1.5">
                    Te faltan <Text style={{ color: theme.secondary }}>{(nextTier.pointsNeeded - (user?.points ?? 0)).toLocaleString()} pts</Text> para {nextTier.name}
                  </Text>
                </View>
                <Text className="text-white/50 text-[9px] font-black uppercase">{Math.round(nextTier.currentProgress)}%</Text>
              </View>
            )}

            {/* Milestones */}
            <View className="flex-row justify-between px-2">
              <View className="items-center">
                <Star size={10} color={user.points >= (settings?.goldThreshold || 500) ? '#D4AF37' : 'rgba(255,255,255,0.28)'} fill={user.points >= (settings?.goldThreshold || 500) ? '#D4AF37' : 'transparent'} className="mb-1.5" />
                <Text className={`text-[10px] font-black uppercase italic ${user.points >= (settings?.goldThreshold || 500) ? 'text-white' : 'text-white/45'}`}>ORO</Text>
              </View>
              <View className="items-center">
                <Star size={10} color={user.points >= (settings?.platinumThreshold || 1500) ? '#D4AF37' : 'rgba(255,255,255,0.28)'} fill={user.points >= (settings?.platinumThreshold || 1500) ? '#D4AF37' : 'transparent'} className="mb-1.5" />
                <Text className={`text-[10px] font-black uppercase italic ${user.points >= (settings?.platinumThreshold || 1500) ? 'text-white' : 'text-white/45'}`}>PLATINO</Text>
              </View>
              <View className="items-center">
                <Star size={10} color={user.points >= (settings?.diamondThreshold || 5000) ? '#D4AF37' : 'rgba(255,255,255,0.28)'} fill={user.points >= (settings?.diamondThreshold || 5000) ? '#D4AF37' : 'transparent'} className="mb-1.5" />
                <Text className={`text-[10px] font-black uppercase italic ${user.points >= (settings?.diamondThreshold || 5000) ? 'text-white' : 'text-white/45'}`}>DIAMANTE</Text>
              </View>
            </View>
          </TouchableOpacity>
        </FadeInView>

        {/* Premium Guide Banner */}
        <FadeInView delay={600} className="px-6 mt-8">
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => router.push('/club-info')}
            style={{ minHeight: 80, borderRadius: 24, overflow: 'hidden' }}
            className="relative"
          >
            <LinearGradient
              colors={['#D4AF37', '#8A6D3B']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1 }}
            >
              <View className="bg-black/90 rounded-[23px] m-[1px] p-5 flex-row items-center justify-between">
                <View className="flex-row items-center flex-1">
                  <View className="w-12 h-12 rounded-2xl bg-boston-gold/10 items-center justify-center border border-boston-gold/20 mr-4">
                    <Zap size={24} color="#D4AF37" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-white font-black uppercase text-[11px] tracking-widest italic">¿Cómo sumar más puntos?</Text>
                    <Text className="text-boston-gold font-bold text-[8px] uppercase tracking-tighter mt-0.5">Domina el Club Boston y gana premios</Text>
                  </View>
                </View>
                <View className="bg-boston-gold px-4 py-2 rounded-xl">
                  <ArrowRight size={14} color="black" />
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </FadeInView>

        {/* Ruleta Boston 3D Banner */}
        <FadeInView delay={650} className="px-6 mt-4">
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setShowRoulette(true)}
            style={{
              minHeight: 78,
              borderRadius: 24,
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: 'rgba(255, 59, 48, 0.35)',
              backgroundColor: '#0D090D',
            }}
          >
            <LinearGradient
              colors={['rgba(255, 59, 48, 0.14)', 'rgba(245, 196, 81, 0.08)', 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ flex: 1, paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Image source={ROULETTE_THUMB_IMG} style={{ width: 48, height: 48, marginRight: 14 }} contentFit="contain" cachePolicy="memory-disk" />
                <View style={{ flex: 1 }}>
                  <Text className="text-white font-black uppercase text-[11px] tracking-widest italic">
                    Ruleta Boston VIP
                  </Text>
                  <Text className="text-[#F5C451] font-bold text-[9px] uppercase tracking-wider mt-0.5">
                    Probá tu suerte y ganá puntos o tragos
                  </Text>
                </View>
              </View>
              <View style={{ backgroundColor: '#FF3B30', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 }}>
                <Text className="text-white font-black text-[10px] uppercase tracking-wider">Girar</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </FadeInView>

        {/* New Premium Action Grid */}
        <View className="px-6 mt-12">
          <View className="flex-row items-center justify-center mb-8">
            <View className="h-[1px] w-8 bg-white/10" />
            <Star size={8} color="#FF3B30" fill="#FF3B30" className="mx-3" />
            <Text className="text-white font-black uppercase tracking-[0.3em] text-[10px]">Menú Boston VIP</Text>
            <Star size={8} color="#FF3B30" fill="#FF3B30" className="mx-3" />
            <View className="h-[1px] w-8 bg-white/10" />
          </View>

          <View className="flex-row justify-between">
            {/* Rewards Card */}
            <TouchableOpacity
              onPress={() => router.push('/rewards')}
              activeOpacity={0.8}
              className="w-[31%] aspect-[0.7] border border-white/5 rounded-[2.5rem] p-4 items-center justify-between shadow-2xl shadow-black"
              style={{ backgroundColor: theme.surface }}
            >
              <View style={{ borderColor: `${theme.primary}4D`, borderWidth: 1 }} className="w-12 h-12 rounded-2xl items-center justify-center bg-white/5">
                <Gift size={24} color={theme.primary} />
              </View>
              <View className="items-center">
                <Text className="text-white font-black uppercase text-[10px] tracking-wider mb-1">Premios</Text>
                <Text className="text-white/30 font-bold uppercase text-[7px] text-center">Canjea tus puntos</Text>
              </View>
              <View className="w-8 h-8 rounded-full bg-boston-red items-center justify-center">
                <ArrowRight size={14} color="white" />
              </View>
            </TouchableOpacity>

            {/* Agenda Card */}
            <TouchableOpacity
              onPress={() => router.push('/events')}
              activeOpacity={0.8}
              className="w-[31%] aspect-[0.7] bg-[#0c0c0c] border border-white/5 rounded-[2.5rem] p-4 items-center justify-between shadow-2xl shadow-black"
            >
              <View className="w-12 h-12 rounded-2xl border border-[#FF3B30]/30 items-center justify-center bg-white/5 relative">
                <Calendar size={24} color="#FF3B30" />
                <View className="absolute top-1 right-1">
                  <Star size={8} color="#FF3B30" fill="#FF3B30" />
                </View>
              </View>
              <View className="items-center">
                <Text className="text-white font-black uppercase text-[10px] tracking-wider mb-1">Agenda</Text>
                <Text className="text-white/30 font-bold uppercase text-[7px] text-center">Eventos y promos</Text>
              </View>
              <View className="w-8 h-8 rounded-full bg-boston-red items-center justify-center">
                <ArrowRight size={14} color="white" />
              </View>
            </TouchableOpacity>

            {/* Activity Card */}
            <TouchableOpacity
              onPress={() => router.push('/history')}
              activeOpacity={0.8}
              className="w-[31%] aspect-[0.7] bg-[#0c0c0c] border border-white/5 rounded-[2.5rem] p-4 items-center justify-between shadow-2xl shadow-black"
            >
              <View className="w-12 h-12 rounded-2xl border border-[#FF3B30]/30 items-center justify-center bg-white/5">
                <TrendingUp size={24} color="#FF3B30" />
              </View>
              <View className="items-center">
                <Text className="text-white font-black uppercase text-[10px] tracking-wider mb-1">Actividad</Text>
                <Text className="text-white/30 font-bold uppercase text-[7px] text-center">Tus movimientos</Text>
              </View>
              <View className="w-8 h-8 rounded-full bg-boston-red items-center justify-center">
                <ArrowRight size={14} color="white" />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Últimos movimientos de puntos */}
        {recentHistory && recentHistory.length > 0 && (
          <FadeInView delay={500} className="px-6 mt-10">
            <View className="flex-row justify-between items-center mb-4">
              <View>
                <Text className="text-white/20 font-black text-[8px] uppercase tracking-[0.4em] mb-1">Tu actividad reciente</Text>
                <Text className="text-white text-xl font-black uppercase italic tracking-tighter">Últimos Movimientos</Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/history')}
                className="flex-row items-center bg-white/5 px-4 py-2 rounded-full border border-white/10"
              >
                <Text style={{ color: theme.secondary }} className="font-black text-[9px] uppercase tracking-widest mr-2">Ver todo</Text>
                <ArrowRight size={10} color={theme.secondary} />
              </TouchableOpacity>
            </View>
            <View className="gap-y-3">
              {recentHistory.map((item: any) => (
                <View key={item.id} className="flex-row items-center bg-white/[0.03] border border-white/5 rounded-2xl px-4 py-3">
                  <View style={{ backgroundColor: `${theme.secondary}1A` }} className="w-10 h-10 rounded-xl items-center justify-center mr-3">
                    <TrendingUp size={16} color={theme.secondary} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-white font-bold text-[11px]" numberOfLines={1}>
                      {SOURCE_LABELS[item.source] || item.source}
                    </Text>
                    <Text className="text-white/30 text-[9px] font-medium mt-0.5">
                      {new Date(item.createdAt).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                  <Text style={{ color: theme.secondary }} className="font-black text-sm">+{item.pointsGained}</Text>
                </View>
              ))}
            </View>
          </FadeInView>
        )}

        {/* Promos Destacadas Section - Bottom Placement */}
        {promoBanners.length > 0 && (
          <View className="mt-12 mb-8">
            <View className="px-6 flex-row justify-between items-end mb-6">
              <View>
                <Text className="text-white/20 font-black text-[8px] uppercase tracking-[0.4em] mb-1">Especiales de hoy</Text>
                <Text className="text-white text-2xl font-black uppercase italic tracking-tighter">Promos Destacadas</Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push('/events')}
                className="flex-row items-center bg-white/5 px-4 py-2 rounded-full border border-white/10"
              >
                <Text className="text-boston-red font-black text-[9px] uppercase tracking-widest mr-2">Ver Todas</Text>
                <ArrowRight size={10} color="#FF3B30" />
              </TouchableOpacity>
            </View>

            <View style={{ height: 180 }}>
              <FlatList
                ref={promoListRef}
                data={promoBanners}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 24, gap: 16 }}
                snapToInterval={SCREEN_WIDTH * 0.85 + 16}
                decelerationRate="fast"
                removeClippedSubviews
                windowSize={3}
                onViewableItemsChanged={onPromoViewableItemsChangedRef.current}
                viewabilityConfig={viewabilityConfigRef.current}
                getItemLayout={(data, index) => ({
                  length: SCREEN_WIDTH * 0.85 + 16,
                  offset: (SCREEN_WIDTH * 0.85 + 16) * index,
                  index,
                })}
                renderItem={({ item }: { item: any }) => (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => item.id !== 'empty' && router.push({
                      pathname: '/banner/[id]',
                      params: { id: item.id, initialData: JSON.stringify(item) }
                    })}
                    style={{ width: SCREEN_WIDTH * 0.85, height: 160 }}
                    className="relative bg-[#0c0c0c] rounded-[2.5rem] border border-white/5 overflow-hidden shadow-2xl"
                  >
                    <View className="flex-1 relative">
                      {/* Image Content (Absolute background on the right) */}
                      <View className="absolute top-0 right-0 w-[60%] h-full">
                        <Image
                          source={item.imageUrl ? { uri: resolveImageUrl(item.imageUrl) || '' } : HERO_FALLBACK_IMG}
                          className="w-full h-full"
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                        {/* Gradient to blend image with text area */}
                        <LinearGradient
                          colors={['#0c0c0c', 'rgba(12,12,12,0.7)', 'transparent']}
                          start={{ x: 0, y: 0.5 }}
                          end={{ x: 0.7, y: 0.5 }}
                          style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: '100%' }}
                        />
                      </View>

                      {/* Text Content (Foreground) */}
                      <View className="flex-1 p-6 justify-center z-10">
                        <Text
                          className="text-white text-4xl font-black uppercase italic tracking-tighter leading-[34px] mb-1"
                          numberOfLines={2}
                        >
                          {item.title}
                        </Text>
                        <Text className="text-white/80 font-black uppercase text-[10px] tracking-widest mb-4">
                          {item.description}
                        </Text>
                        <View className="bg-white/10 self-start px-2 py-1 rounded-md">
                          <Text className="text-white/40 font-bold uppercase text-[7px] tracking-widest">
                            {item.condition || 'Válido hoy'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                )}
              />
            </View>

            {/* Pagination Dots - Redesigned */}
            <View className="flex-row justify-center gap-2 mt-4">
              {promoBanners.map((_, idx) => (
                <View
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${idx === currentPromoIdx ? 'w-8 bg-boston-red' : 'w-2 bg-white/10'}`}
                />
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Guide Modal Modal */}
      <Modal visible={showGuide} transparent animationType="slide">
        <View className="flex-1 bg-black/80 justify-center p-6">
          <View className="w-full bg-[#0d0d0d] border border-white/10 rounded-[40px] p-8 overflow-hidden">
            <View className="absolute top-0 right-0 w-32 h-32 bg-boston-red rounded-full opacity-10 blur-[60px]" />
            <View className="flex-row justify-between items-start mb-8 z-10">
              <View className="flex-1 pr-4">
                <Text className="text-2xl font-black text-white italic uppercase tracking-tighter" numberOfLines={1}>Guía Boston</Text>
                <Text className="text-[9px] text-[#D4AF37] font-black uppercase tracking-[0.3em] mt-1" numberOfLines={1}>Cómo sumar y subir</Text>
              </View>
              <TouchableOpacity onPress={() => setShowGuide(false)} className="p-2 bg-white/5 rounded-full">
                <X size={20} color="white" />
              </TouchableOpacity>
            </View>

            <View className="flex-col gap-6">
              <View>
                <Text className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mb-3">Regla de Oro</Text>
                <View className="p-5 rounded-3xl bg-white/5 border border-white/5 flex-row items-center gap-4">
                  <Flame size={32} color="#ff4d4d" />
                  <View className="flex-1">
                    <Text className="text-xl font-black text-white italic" numberOfLines={1}>$1 = 1 PUNTO</Text>
                    <Text className="text-[9px] text-white/40 font-bold mt-1 uppercase leading-tight">Cada peso gastado es un punto para tu cuenta.</Text>
                  </View>
                </View>
              </View>

              <View>
                <Text className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mb-4">Paso a paso</Text>
                <View className="flex-col gap-4">
                  <View className="flex-row items-start gap-3">
                    <Text className="text-[#D4AF37] font-black italic text-xs mt-0.5">01</Text>
                    <Text className="text-[10px] text-white/70 font-medium leading-relaxed uppercase flex-1">Disfruta tu cena o bebida favorita en Boston.</Text>
                  </View>
                  <View className="flex-row items-start gap-3">
                    <Text className="text-[#D4AF37] font-black italic text-xs mt-0.5">02</Text>
                    <Text className="text-[10px] text-white/70 font-medium leading-relaxed uppercase flex-1">Al pagar, solicita tu código QR al staff o POSNET.</Text>
                  </View>
                  <View className="flex-row items-start gap-3">
                    <Text className="text-[#D4AF37] font-black italic text-xs mt-0.5">03</Text>
                    <Text className="text-[10px] text-white/70 font-medium leading-relaxed uppercase flex-1">Usa tu escáner para sumar puntos o pagar.</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Mystery Box 3D Modal (Birthday only + Admin preview) */}
      {showMysteryBox && (
        <MysteryBoxModal
          visible={showMysteryBox}
          onClose={() => setShowMysteryBox(false)}
          title="Regalo de Cumpleaños"
          subtitle="Tocá el cofre para abrir tu sorpresa VIP"
          birthdayPoints={settings?.birthdayPoints ?? 500}
          firstName={user.firstName}
        />
      )}

      {/* Ruleta Boston 3D Modal */}
      {showRoulette && (
        <BostonRouletteModal
          visible={showRoulette}
          onClose={() => setShowRoulette(false)}
          onSpinSuccess={() => loadProfile()}
          onOpenQr={(token, title) =>
            router.push({ pathname: '/reward-qr', params: { token, reward: title } })
          }
        />
      )}

      {/* VIP Status & Benefits Unified Modal — lazy mount */}
      {showBenefits && (
        <VipStatusModal
          isVisible={showBenefits}
          onClose={() => setShowBenefits(false)}
          user={user}
          settings={settings}
          onRedeemSuccess={handleRedeemVipBenefit}
        />
      )}

      {/* Splash Popup Modal — lazy mount */}
      {showPopupModal && <Modal visible={showPopupModal} transparent animationType="fade">
        <View className="flex-1 bg-black/90 justify-center items-center p-6">
          <View className="w-full max-w-md bg-[#0a0a0a] rounded-[3rem] border-2 border-white/10 overflow-hidden relative shadow-2xl">
            {/* Close Button */}
            <TouchableOpacity
              onPress={() => setShowPopupModal(false)}
              className="absolute top-4 right-4 z-50 p-3 bg-black/50 backdrop-blur-md rounded-full border border-white/20"
            >
              <X size={24} color="white" />
            </TouchableOpacity>

            {currentPopup?.mediaType === 'VIDEO' ? (
              <View className="w-full h-[500px]">
                <VideoPlayer uri={resolveImageUrl(currentPopup.videoUrl) || ''} paused={!isScreenFocused} />
              </View>
            ) : (
              <Image
                source={{ uri: resolveImageUrl(currentPopup?.imageUrl) || '' }}
                className="w-full h-[500px]"
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            )}

            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.9)']}
              style={{ position: 'absolute', bottom: 0, width: '100%', padding: 32, alignItems: 'center' }}
            >
              <Text className="text-2xl font-black text-white italic text-center uppercase tracking-tighter mb-2 shadow-black drop-shadow-md">
                {currentPopup?.title}
              </Text>
              <Text className="text-white/80 text-center font-bold text-xs mb-6 px-4">
                {currentPopup?.description}
              </Text>

              <TouchableOpacity
                onPress={() => {
                  setShowPopupModal(false);
                  if (currentPopup?.id) {
                    router.push({
                      pathname: '/banner/[id]',
                      params: { id: currentPopup.id, initialData: JSON.stringify(currentPopup) }
                    });
                  }
                }}
                className="w-full bg-boston-gold py-4 rounded-2xl shadow-[0_0_20px_rgba(212,175,55,0.3)]"
              >
                <Text className="text-black text-center font-black uppercase tracking-widest text-sm">
                  {currentPopup?.benefits || 'VER MÁS'}
                </Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        </View>
      </Modal>}

    </View>
  );
}
