import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  Image,
  Animated,
  Easing,
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { X, Sparkles, QrCode, Clock, Dices } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import api from '../../lib/api';

const WHEEL_3D_IMG = require('../../assets/images/roulette-wheel-3d.png');
const POINTER_3D_IMG = require('../../assets/images/roulette-pointer-3d.png');

export type RoulettePrizeItem = {
  id: string;
  label: string;
  type: 'POINTS' | 'REWARD' | 'NONE';
  pointsValue: number;
  rewardTitle?: string | null;
};

interface BostonRouletteModalProps {
  visible: boolean;
  onClose: () => void;
  onSpinSuccess?: (result: { newPoints: number | null; qrToken: string | null }) => void;
  onOpenQr?: (token: string, title: string) => void;
}

const formatCooldown = (isoDate: string | null) => {
  if (!isoDate) return '';
  const diffMs = new Date(isoDate).getTime() - Date.now();
  if (diffMs <= 0) return 'Disponible ahora';
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  if (days > 0) return `Disponible en ${days}d ${hours}h`;
  const mins = Math.floor((diffMs / (1000 * 60)) % 60);
  return `Disponible en ${hours}h ${mins}m`;
};

export function BostonRouletteModal({
  visible,
  onClose,
  onSpinSuccess,
  onOpenQr,
}: BostonRouletteModalProps) {
  const { width } = useWindowDimensions();
  const wheelSize = Math.min(width - 48, 330);

  const [loading, setLoading] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [canSpin, setCanSpin] = useState(false);
  const [nextSpinAt, setNextSpinAt] = useState<string | null>(null);
  const [prizes, setPrizes] = useState<RoulettePrizeItem[]>([]);
  const [result, setResult] = useState<{
    prize: RoulettePrizeItem;
    qrToken: string | null;
    newPoints: number | null;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const rotateAnim = useRef(new Animated.Value(0)).current;
  const pointerBounce = useRef(new Animated.Value(0)).current;
  const currentAngleRef = useRef(0);

  const loadStatus = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get('/roulette/status');
      setPrizes(res.data?.prizes || []);
      setCanSpin(Boolean(res.data?.canSpin));
      setNextSpinAt(res.data?.nextSpinAt || null);
    } catch {
      setErrorMsg('No se pudo cargar la Ruleta Boston');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      setResult(null);
      loadStatus();
    }
  }, [visible]);

  const handleSpin = async () => {
    if (spinning || !canSpin) return;
    setSpinning(true);
    setResult(null);
    setErrorMsg(null);

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const res = await api.post('/roulette/spin');
      const { prize, prizeIndex, newPoints, qrToken, nextSpinAt: nextAt } = res.data;

      const count = Math.max(1, prizes.length);
      const sliceDeg = 360 / count;
      const targetMod = (360 - prizeIndex * sliceDeg) % 360;
      const currentMod = ((currentAngleRef.current % 360) + 360) % 360;
      const delta = (targetMod - currentMod + 360) % 360;
      const jitter = (Math.random() - 0.5) * 12;
      const finalAngle = currentAngleRef.current + 6 * 360 + delta + jitter;

      Animated.sequence([
        Animated.timing(pointerBounce, {
          toValue: -12,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(pointerBounce, {
          toValue: 0,
          friction: 5,
          useNativeDriver: true,
        }),
      ]).start();

      Animated.timing(rotateAnim, {
        toValue: finalAngle,
        duration: 4600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        currentAngleRef.current = finalAngle;
        setSpinning(false);
        setCanSpin(false);
        setNextSpinAt(nextAt || null);
        setResult({ prize, qrToken, newPoints });
        if (prize.type !== 'NONE') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        onSpinSuccess?.({ newPoints, qrToken });
      });
    } catch (err: any) {
      setSpinning(false);
      setErrorMsg(err?.response?.data?.message || 'No pudiste girar la ruleta');
    }
  };

  const spinInterpolation = rotateAnim.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  });

  const pointerRotate = pointerBounce.interpolate({
    inputRange: [-15, 0],
    outputRange: ['-14deg', '0deg'],
  });

  // Pad/limit to 8 wedges to match the 3D Blender wheel
  const displayPrizes = prizes.slice(0, 8);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(4,4,7,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 410,
            backgroundColor: '#0A0A0E',
            borderRadius: 34,
            borderWidth: 1.5,
            borderColor: 'rgba(245, 196, 81, 0.32)',
            overflow: 'hidden',
            paddingBottom: 24,
          }}
        >
          <LinearGradient
            colors={['rgba(245, 196, 81, 0.14)', 'rgba(120, 12, 24, 0.10)', 'transparent']}
            style={StyleSheet.absoluteFill}
          />

          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 20, paddingBottom: 10 }}>
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Dices size={13} color="#F5C451" />
                <Text style={{ color: '#F5C451', fontSize: 10, fontWeight: '900', letterSpacing: 2.5, textTransform: 'uppercase' }}>
                  Boston Club
                </Text>
              </View>
              <Text style={{ color: '#FFF', fontSize: 26, fontWeight: '900', fontStyle: 'italic', textTransform: 'uppercase', letterSpacing: -0.8 }}>
                Ruleta VIP
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => !spinning && onClose()}
              disabled={spinning}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: 'rgba(255,255,255,0.06)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.12)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={18} color="#FFF" />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={{ height: wheelSize + 90, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator size="large" color="#F5C451" />
              <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 10, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase', marginTop: 12 }}>
                Preparando Ruleta 3D...
              </Text>
            </View>
          ) : (
            <View style={{ alignItems: 'center', paddingHorizontal: 16 }}>
              {/* 3D Pointer at 12 o'clock */}
              <Animated.View
                style={{
                  zIndex: 30,
                  marginBottom: -22,
                  transform: [{ rotate: pointerRotate }],
                }}
              >
                <Image
                  source={POINTER_3D_IMG}
                  style={{ width: 46, height: 46 }}
                  resizeMode="contain"
                />
              </Animated.View>

              {/* 3D Blender Wheel + Dynamic Labels */}
              <View style={{ width: wheelSize, height: wheelSize, alignItems: 'center', justifyContent: 'center' }}>
                <Animated.View
                  style={{
                    width: wheelSize,
                    height: wheelSize,
                    transform: [{ rotate: spinInterpolation }],
                  }}
                >
                  <Image
                    source={WHEEL_3D_IMG}
                    style={{ width: wheelSize, height: wheelSize }}
                    resizeMode="contain"
                  />

                  {/* Dynamic radial labels aligned to the 8 wedges */}
                  {displayPrizes.map((prize, idx) => {
                    const deg = idx * (360 / Math.max(1, displayPrizes.length));
                    const rad = (deg * Math.PI) / 180;
                    const labelRadius = wheelSize * 0.295;
                    const cx = wheelSize / 2 + labelRadius * Math.sin(rad);
                    const cy = wheelSize / 2 - labelRadius * Math.cos(rad);

                    return (
                      <View
                        key={prize.id}
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          left: cx - 38,
                          top: cy - 14,
                          width: 76,
                          height: 28,
                          alignItems: 'center',
                          justifyContent: 'center',
                          transform: [{ rotate: `${deg}deg` }],
                        }}
                      >
                        <Text
                          numberOfLines={2}
                          style={{
                            color: '#FFFFFF',
                            fontSize: 9.5,
                            fontWeight: '900',
                            textAlign: 'center',
                            textTransform: 'uppercase',
                            letterSpacing: 0.3,
                            textShadowColor: 'rgba(0,0,0,0.9)',
                            textShadowOffset: { width: 0, height: 1 },
                            textShadowRadius: 3,
                            lineHeight: 11,
                          }}
                        >
                          {prize.label}
                        </Text>
                      </View>
                    );
                  })}
                </Animated.View>
              </View>

              {/* Result / Error / Action */}
              {errorMsg && (
                <Text style={{ color: '#FF6B6B', fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 12 }}>
                  {errorMsg}
                </Text>
              )}

              {result ? (
                <View
                  style={{
                    width: '100%',
                    marginTop: 18,
                    backgroundColor: 'rgba(245, 196, 81, 0.1)',
                    borderWidth: 1,
                    borderColor: 'rgba(245, 196, 81, 0.35)',
                    borderRadius: 20,
                    padding: 16,
                    alignItems: 'center',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Sparkles size={14} color="#F5C451" />
                    <Text style={{ color: '#F5C451', fontSize: 10, fontWeight: '900', letterSpacing: 2, textTransform: 'uppercase' }}>
                      {result.prize.type === 'NONE' ? '¡Casi!' : '¡Felicitaciones!'}
                    </Text>
                  </View>
                  <Text style={{ color: '#FFF', fontSize: 20, fontWeight: '900', fontStyle: 'italic', textTransform: 'uppercase', textAlign: 'center' }}>
                    {result.prize.label}
                  </Text>
                  {result.prize.type === 'POINTS' && (
                    <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '700', marginTop: 4 }}>
                      Sumaste +{result.prize.pointsValue} puntos a tu cuenta
                    </Text>
                  )}

                  {result.qrToken && onOpenQr ? (
                    <TouchableOpacity
                      onPress={() => {
                        onClose();
                        onOpenQr(result.qrToken!, result.prize.rewardTitle || result.prize.label);
                      }}
                      style={{
                        marginTop: 12,
                        backgroundColor: '#F5C451',
                        paddingHorizontal: 20,
                        paddingVertical: 11,
                        borderRadius: 14,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <QrCode size={16} color="#050505" />
                      <Text style={{ color: '#050505', fontWeight: '900', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1 }}>
                        Ver QR de Canje
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : (
                <TouchableOpacity
                  onPress={handleSpin}
                  disabled={!canSpin || spinning}
                  activeOpacity={0.9}
                  style={{
                    width: '100%',
                    height: 54,
                    marginTop: 18,
                    borderRadius: 18,
                    overflow: 'hidden',
                    opacity: !canSpin && !spinning ? 0.65 : 1,
                  }}
                >
                  <LinearGradient
                    colors={canSpin ? ['#F5C451', '#A17419'] : ['#1E1E24', '#141418']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                  >
                    {!canSpin && !spinning ? <Clock size={16} color="rgba(255,255,255,0.6)" /> : null}
                    <Text
                      style={{
                        color: canSpin ? '#050505' : 'rgba(255,255,255,0.65)',
                        fontSize: 13,
                        fontWeight: '900',
                        textTransform: 'uppercase',
                        letterSpacing: 1.8,
                      }}
                    >
                      {spinning
                        ? 'Girando...'
                        : canSpin
                          ? 'Girar Ruleta'
                          : formatCooldown(nextSpinAt)}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
