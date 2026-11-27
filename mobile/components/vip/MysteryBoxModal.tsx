import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, Image, Animated, StyleSheet } from 'react-native';
import { X, Sparkles } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

const BOX_CLOSED_IMG = require('../../assets/images/mystery-box-closed.jpg');
const BOX_OPEN_IMG = require('../../assets/images/mystery-box-open.jpg');

interface MysteryBoxModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  rewardText?: string;
}

export function MysteryBoxModal({
  visible,
  onClose,
  title = 'Cofre VIP Boston',
  subtitle = 'Tocá el cofre para abrir tu sorpresa',
  rewardText = 'Puntos de regalo acreditados en tu cuenta',
}: MysteryBoxModalProps) {
  const [opened, setOpened] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setOpened(false);
      scaleAnim.setValue(1);
      glowAnim.setValue(0);
    }
  }, [visible]);

  const handleOpen = () => {
    if (opened) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setOpened(true);
    scaleAnim.setValue(0.86);
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.timing(glowAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(4,4,7,0.92)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 370,
            backgroundColor: '#0A0A0E',
            borderRadius: 34,
            borderWidth: 1.5,
            borderColor: 'rgba(245, 196, 81, 0.35)',
            padding: 26,
            alignItems: 'center',
            overflow: 'hidden',
          }}
        >
          <LinearGradient
            colors={['rgba(245, 196, 81, 0.16)', 'rgba(255, 59, 48, 0.08)', 'transparent']}
            style={StyleSheet.absoluteFill}
          />

          <TouchableOpacity
            onPress={onClose}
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
            }}
          >
            <X size={18} color="#FFF" />
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
            <Sparkles size={13} color="#F5C451" />
            <Text style={{ color: '#F5C451', fontSize: 10, fontWeight: '900', letterSpacing: 2.5, textTransform: 'uppercase' }}>
              Boston Club
            </Text>
          </View>
          <Text style={{ color: '#FFF', fontSize: 24, fontWeight: '900', fontStyle: 'italic', textTransform: 'uppercase', marginTop: 4, textAlign: 'center' }}>
            {title}
          </Text>

          <TouchableOpacity activeOpacity={0.9} onPress={handleOpen} style={{ marginVertical: 20 }}>
            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <Image
                source={opened ? BOX_OPEN_IMG : BOX_CLOSED_IMG}
                style={{ width: 220, height: 220, borderRadius: 28 }}
                resizeMode="cover"
              />
            </Animated.View>
          </TouchableOpacity>

          <Text style={{ color: opened ? '#F5C451' : 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '800', textAlign: 'center', lineHeight: 19 }}>
            {opened ? rewardText : subtitle}
          </Text>

          <TouchableOpacity
            onPress={opened ? onClose : handleOpen}
            activeOpacity={0.9}
            style={{
              width: '100%',
              height: 50,
              borderRadius: 16,
              overflow: 'hidden',
              marginTop: 22,
            }}
          >
            <LinearGradient
              colors={['#F5C451', '#A17419']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: '#050505', fontSize: 12, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1.8 }}>
                {opened ? 'Continuar' : 'Abrir Cofre VIP'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
