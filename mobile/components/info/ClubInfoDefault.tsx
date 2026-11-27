import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ChevronRight,
  Crown,
  QrCode,
  History,
  TrendingUp,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ClubInfoProps } from './types';

const HERO_IMG = require('../../assets/images/club-info-hero.jpg');
const STREAK_3D_IMG = require('../../assets/images/vip-streak-3d.jpg');
const MISSION_CHECKIN_IMG = require('../../assets/images/mission-checkin.jpg');
const MISSION_BAR_IMG = require('../../assets/images/mission-bar.jpg');
const MISSION_FRIENDS_IMG = require('../../assets/images/mission-friends.jpg');
const MISSION_PROMOS_IMG = require('../../assets/images/mission-promos.jpg');

type MissionRowProps = {
  image: any;
  accentColor: string;
  title: string;
  subtitle: string;
  badge?: string;
  onPress: () => void;
};

const MissionRow = ({ image, accentColor, title, subtitle, badge, onPress }: MissionRowProps) => (
  <TouchableOpacity
    activeOpacity={0.85}
    onPress={onPress}
    style={{
      backgroundColor: '#0C0C10',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',
      borderRadius: 20,
      overflow: 'hidden',
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 82,
    }}
  >
    <View style={{ width: 82, height: 82, position: 'relative' }}>
      <Image source={image} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" />
      <LinearGradient
        colors={['transparent', '#0C0C10']}
        start={{ x: 0.4, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </View>

    <View style={{ flex: 1, paddingVertical: 14, paddingLeft: 6, paddingRight: 10 }}>
      <Text className="text-white text-[15px] font-bold tracking-tight">{title}</Text>
      <Text className="text-white/50 text-xs mt-0.5 leading-4">{subtitle}</Text>
    </View>

    {badge ? (
      <View
        style={{
          backgroundColor: 'rgba(245, 196, 81, 0.12)',
          borderWidth: 1,
          borderColor: 'rgba(245, 196, 81, 0.3)',
          paddingHorizontal: 10,
          paddingVertical: 5,
          borderRadius: 10,
          marginRight: 8,
        }}
      >
        <Text style={{ color: accentColor }} className="text-[11px] font-black tracking-wide">
          {badge}
        </Text>
      </View>
    ) : null}

    <View style={{ paddingRight: 14 }}>
      <ChevronRight size={16} color="rgba(255,255,255,0.3)" />
    </View>
  </TouchableOpacity>
);

export default function ClubInfoDefault(props: ClubInfoProps) {
  const router = useRouter();
  const { user, settings, theme, isEnabled, pointsRate, referralPoints, streak, multiplier, progressWidth } = props;

  const gold = theme?.secondary || '#F5C451';
  const goldDark = theme?.secondaryDark || '#A17419';
  const checkinPts = settings?.checkinPoints ?? 100;

  const streakStages = [
    { label: '1–3 visitas', mult: '×1.0', active: streak >= 0 },
    { label: '4–6 visitas', mult: '×1.5', active: streak >= 4 },
    { label: '7+ visitas', mult: '×2.0', active: streak >= 7 },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#050507' }} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 44 }}
      >
        {/* Editorial Hero Banner with bespoke dark marble bar visual */}
        <View style={{ height: 265, position: 'relative', overflow: 'hidden' }}>
          <Image
            source={HERO_IMG}
            style={{ position: 'absolute', width: '100%', height: '100%', opacity: 0.9 }}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
          <LinearGradient
            colors={['rgba(5,5,7,0.55)', 'rgba(5,5,7,0.35)', 'rgba(5,5,7,0.88)', '#050507']}
            locations={[0, 0.35, 0.78, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 14, justifyContent: 'space-between', paddingBottom: 26 }}>
            <View className="flex-row items-center justify-between">
              <TouchableOpacity
                onPress={() => router.back()}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 14,
                  backgroundColor: 'rgba(10,10,14,0.72)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.14)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ArrowLeft color="#FFF" size={20} />
              </TouchableOpacity>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: 'rgba(10,10,14,0.72)',
                  borderWidth: 1,
                  borderColor: 'rgba(245, 196, 81, 0.4)',
                  borderRadius: 999,
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                }}
              >
                <Crown size={13} color={gold} />
                <Text style={{ color: gold }} className="text-[11px] font-black tracking-widest uppercase ml-1.5">
                  {user?.membershipLevel || 'BRONCE'}
                </Text>
              </View>
            </View>

            <View>
              <Text style={{ color: gold }} className="text-[10px] font-black uppercase tracking-[0.28em] mb-1.5">
                GUÍA DEL SOCIO VIP
              </Text>
              <Text className="text-white text-4xl font-black italic uppercase tracking-tighter leading-[38px]">
                Sumá puntos{"\n"}más rápido
              </Text>
              <Text className="text-white/70 text-xs font-medium mt-2 max-w-[280px] leading-5">
                Cada visita, consumo en barra e invitado acelera tu ascenso al Penthouse.
              </Text>
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          {/* Bento 2-Column Stats */}
          <View className="flex-row gap-3 mb-4">
            {/* Card 1: Conversion */}
            <View
              style={{
                flex: 1,
                borderRadius: 22,
                padding: 18,
                backgroundColor: '#0C0C10',
                borderWidth: 1,
                borderColor: 'rgba(245, 196, 81, 0.25)',
                justifyContent: 'space-between',
              }}
            >
              <Text className="text-white/45 text-[9px] font-black uppercase tracking-[0.2em]">
                CONSUMO EN BARRA
              </Text>
              <View className="my-2">
                <Text className="text-white text-2xl font-black italic tracking-tight">
                  $1 = <Text style={{ color: gold }}>{pointsRate} PTS</Text>
                </Text>
              </View>
              <Text className="text-white/50 text-[11px] leading-4">
                Acreditación directa al presentar tu QR
              </Text>
            </View>

            {/* Card 2: 3D Streak Emblem + Multiplier */}
            <View
              style={{
                flex: 1,
                borderRadius: 22,
                padding: 18,
                backgroundColor: '#0C0C10',
                borderWidth: 1,
                borderColor: 'rgba(255, 59, 48, 0.28)',
                justifyContent: 'space-between',
              }}
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-white/45 text-[9px] font-black uppercase tracking-[0.2em]">
                  RACHA ACTIVA
                </Text>
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.12)',
                  }}
                >
                  <Image source={STREAK_3D_IMG} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" />
                </View>
              </View>
              <View className="my-1">
                <Text className="text-white text-2xl font-black italic tracking-tight">
                  ×{multiplier}{' '}
                  <Text className="text-white/45 text-xs not-italic font-bold">
                    ({streak} {streak === 1 ? 'visita' : 'visitas'})
                  </Text>
                </Text>
              </View>
              <Text className="text-white/50 text-[11px] leading-4">
                Bonus por asistencia consecutiva
              </Text>
            </View>
          </View>

          {/* Multiplier Stepper */}
          <View
            style={{
              borderRadius: 22,
              padding: 18,
              backgroundColor: '#0C0C10',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.08)',
              marginBottom: 24,
            }}
          >
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center">
                <TrendingUp size={14} color={gold} />
                <Text className="text-white text-xs font-black uppercase tracking-wider ml-2">
                  Escala de Multiplicador
                </Text>
              </View>
              <Text className="text-white/45 text-[10px] font-bold">Máximo ×2.0</Text>
            </View>

            <View className="h-2 bg-white/5 rounded-full overflow-hidden mb-4">
              <LinearGradient
                colors={['#FF3B30', gold]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={{ width: progressWidth as any, height: '100%', borderRadius: 999 }}
              />
            </View>

            <View className="flex-row gap-2">
              {streakStages.map((stage) => (
                <View
                  key={stage.label}
                  style={{
                    flex: 1,
                    borderRadius: 14,
                    paddingVertical: 10,
                    paddingHorizontal: 8,
                    alignItems: 'center',
                    backgroundColor: stage.active ? 'rgba(255, 59, 48, 0.12)' : 'rgba(255,255,255,0.025)',
                    borderWidth: 1,
                    borderColor: stage.active ? 'rgba(255, 59, 48, 0.35)' : 'rgba(255,255,255,0.06)',
                  }}
                >
                  <Text
                    style={{ color: stage.active ? '#FF6961' : 'rgba(255,255,255,0.45)' }}
                    className="text-sm font-black italic"
                  >
                    {stage.mult}
                  </Text>
                  <Text className="text-white/50 text-[9px] font-bold uppercase mt-0.5">{stage.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Missions List */}
          <View className="mb-7">
            <View className="flex-row items-center justify-between mb-3.5 px-1">
              <Text className="text-white/55 text-[10px] font-black uppercase tracking-[0.2em]">
                Formas de sumar hoy
              </Text>
              <TouchableOpacity onPress={() => router.push('/history')} className="flex-row items-center">
                <History size={12} color={gold} />
                <Text style={{ color: gold }} className="text-[10px] font-black uppercase tracking-widest ml-1">
                  Historial
                </Text>
              </TouchableOpacity>
            </View>

            <View className="gap-y-3">
              <MissionRow
                image={MISSION_CHECKIN_IMG}
                accentColor={gold}
                title="Check-in al llegar"
                subtitle="Escaneá el QR de ingreso en la puerta del club"
                badge={`+${checkinPts} PTS`}
                onPress={() => router.push('/(tabs)/scanner')}
              />

              <MissionRow
                image={MISSION_BAR_IMG}
                accentColor={gold}
                title="Pagá y escaneá en barra"
                subtitle="Pedí tu QR en caja o mostrá tu carnet digital"
                badge={`×${multiplier}`}
                onPress={() => router.push('/(tabs)/scanner')}
              />

              {isEnabled('enable_referrals') && (
                <MissionRow
                  image={MISSION_FRIENDS_IMG}
                  accentColor={gold}
                  title="Invitá a tus amigos"
                  subtitle="Compartí tu código y ganá cuando verifiquen su cuenta"
                  badge={`+${referralPoints} PTS`}
                  onPress={() => router.push('/(tabs)/profile')}
                />
              )}

              <MissionRow
                image={MISSION_PROMOS_IMG}
                accentColor={gold}
                title="Promos y Happy Hour"
                subtitle="Aprovechá días con puntos dobles y beneficios VIP"
                onPress={() => router.push('/(tabs)/rewards')}
              />
            </View>
          </View>

          {/* Bottom CTA */}
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/scanner')}
            activeOpacity={0.9}
            style={{
              height: 56,
              borderRadius: 18,
              overflow: 'hidden',
              shadowColor: gold,
              shadowOpacity: 0.3,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            <LinearGradient
              colors={[gold, goldDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
            >
              <QrCode size={18} color="#050505" />
              <Text className="text-black text-sm font-black uppercase italic tracking-widest ml-2">
                Ir a escanear QR
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
