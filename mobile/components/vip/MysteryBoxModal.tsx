import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, Image, Animated, StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { X, Sparkles, Gift } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

const BOX_CLOSED_IMG = require('../../assets/images/mystery-box-closed.jpg');
const BOX_OPEN_IMG = require('../../assets/images/mystery-box-open.jpg');
const BOX_OPEN_VIDEO = require('../../assets/videos/mystery-box-open.mp4');

interface MysteryBoxModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  birthdayPoints?: number;
  firstName?: string;
}

export function MysteryBoxModal({
  visible,
  onClose,
  title = 'Regalo de Cumpleaños',
  subtitle = 'Tocá el cofre para abrir tu sorpresa VIP',
  birthdayPoints = 500,
  firstName = 'Socio',
}: MysteryBoxModalProps) {
  const [phase, setPhase] = useState<'closed' | 'opening' | 'opened'>('closed');
  const revealAnim = useRef(new Animated.Value(0)).current;
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const player = useVideoPlayer(BOX_OPEN_VIDEO, (p) => {
    p.loop = false;
  });

  const triggerOpened = () => {
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    setPhase((prev) => {
      if (prev === 'opened') return prev;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      revealAnim.setValue(0);
      Animated.spring(revealAnim, {
        toValue: 1,
        friction: 6,
        tension: 55,
        useNativeDriver: true,
      }).start();
      return 'opened';
    });
  };

  useEffect(() => {
    const sub = player.addListener('playToEnd', () => {
      triggerOpened();
    });
    return () => sub.remove();
  }, [player]);

  useEffect(() => {
    if (visible) {
      setPhase('closed');
      revealAnim.setValue(0);
      try {
        player.pause();
        player.currentTime = 0;
      } catch {}
    } else if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, [visible, player]);

  const handleOpen = () => {
    if (phase !== 'closed') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    setPhase('opening');
    try {
      player.currentTime = 0;
      player.play();
    } catch {
      triggerOpened();
    }
    // Safety fallback in case playToEnd is delayed
    fallbackTimerRef.current = setTimeout(() => {
      triggerOpened();
    }, 6500);
  };

  const revealScale = revealAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1],
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(4,4,7,0.94)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 380,
            backgroundColor: '#050507',
            borderRadius: 34,
            borderWidth: 1.5,
            borderColor: 'rgba(245, 196, 81, 0.35)',
            padding: 24,
            alignItems: 'center',
            overflow: 'hidden',
          }}
        >
          <LinearGradient
            colors={['rgba(245, 196, 81, 0.14)', 'rgba(255, 59, 48, 0.06)', 'transparent']}
            style={StyleSheet.absoluteFill}
          />

          <TouchableOpacity
            onPress={onClose}
            disabled={phase === 'opening'}
            style={{
              position: 'absolute',
              top: 18,
              right: 18,
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: 'rgba(255,255,255,0.06)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 20,
              opacity: phase === 'opening' ? 0.3 : 1,
            }}
          >
            <X size={18} color="#FFF" />
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <Sparkles size={13} color="#F5C451" />
            <Text style={{ color: '#F5C451', fontSize: 10, fontWeight: '900', letterSpacing: 2.5, textTransform: 'uppercase' }}>
              Boston Club VIP
            </Text>
          </View>
          <Text style={{ color: '#FFF', fontSize: 24, fontWeight: '900', fontStyle: 'italic', textTransform: 'uppercase', marginTop: 4, textAlign: 'center' }}>
            {title}
          </Text>

          {/* Visual Stage: Closed Image -> Flow Opening Video -> Open Image + Reward Reveal */}
          <TouchableOpacity
            activeOpacity={0.95}
            onPress={handleOpen}
            disabled={phase !== 'closed'}
            style={{
              width: 240,
              height: 240,
              borderRadius: 28,
              overflow: 'hidden',
              marginVertical: 18,
              backgroundColor: '#050507',
            }}
          >
            {phase === 'opening' ? (
              <VideoView
                player={player}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
                nativeControls={false}
              />
            ) : (
              <Image
                source={phase === 'opened' ? BOX_OPEN_IMG : BOX_CLOSED_IMG}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            )}
          </TouchableOpacity>

          {phase === 'opened' ? (
            <Animated.View
              style={{
                width: '100%',
                backgroundColor: 'rgba(245, 196, 81, 0.12)',
                borderWidth: 1,
                borderColor: 'rgba(245, 196, 81, 0.45)',
                borderRadius: 22,
                padding: 16,
                alignItems: 'center',
                opacity: revealAnim,
                transform: [{ scale: revealScale }],
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Gift size={15} color="#F5C451" />
                <Text style={{ color: '#F5C451', fontSize: 10, fontWeight: '900', letterSpacing: 2, textTransform: 'uppercase' }}>
                  ¡Feliz Cumpleaños, {firstName}!
                </Text>
              </View>
              <Text style={{ color: '#FFF', fontSize: 26, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5 }}>
                +{birthdayPoints.toLocaleString()} PTS
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.68)', fontSize: 11, fontWeight: '600', textAlign: 'center', marginTop: 4 }}>
                Tus puntos de cumpleaños ya fueron acreditados en tu cuenta.
              </Text>
            </Animated.View>
          ) : (
            <Text style={{ color: 'rgba(255,255,255,0.68)', fontSize: 12, fontWeight: '700', textAlign: 'center', lineHeight: 18 }}>
              {phase === 'opening' ? 'Abriendo tu cofre VIP...' : subtitle}
            </Text>
          )}

          <TouchableOpacity
            onPress={phase === 'opened' ? onClose : handleOpen}
            disabled={phase === 'opening'}
            activeOpacity={0.9}
            style={{
              width: '100%',
              height: 52,
              borderRadius: 16,
              overflow: 'hidden',
              marginTop: 18,
              opacity: phase === 'opening' ? 0.5 : 1,
            }}
          >
            <LinearGradient
              colors={['#F5C451', '#A17419']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: '#050505', fontSize: 12, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1.8 }}>
                {phase === 'opened'
                  ? '¡Genial, gracias!'
                  : phase === 'opening'
                    ? 'Abriendo...'
                    : 'Abrir Cofre VIP'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
