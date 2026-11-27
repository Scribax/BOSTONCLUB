import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, Alert, ActivityIndicator, TextInput, Modal, Share, ScrollView, Image, Animated, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { LogOut, User, ShieldCheck, Mail, Edit2, X, Phone, Check, Users, Share2, Flame, Fingerprint, Crown, ChevronRight, RefreshCcw, Ticket } from 'lucide-react-native';
import api, { logout } from '../../lib/api';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as Haptics from 'expo-haptics';
import Constants from 'expo-constants';
import { VipStatusModal } from '../../components/VipStatusModal';
import QRCode from 'react-native-qrcode-svg';
import { QrCode as QrIcon } from 'lucide-react-native';
import { ProfileProps } from './types';
import { useTheme } from '../../contexts/ThemeContext';

const AVATARS = [
  { id: 'default', name: 'Original', icon: null },
  { id: 'A1', name: 'Avatar 1' },
  { id: 'A2', name: 'Avatar 2' },
  { id: 'A3', name: 'Avatar 3' },
  { id: 'A4', name: 'Avatar 4' },
  { id: 'A5', name: 'Avatar 5' },
  { id: 'A6', name: 'Avatar 6' },
];

export default function ProfileDefault({ 
  user, setUser, settings, customAvatars, 
  isBiometricSupported, biometricsEnabled, setBiometricsEnabled, 
  theme, isEnabled 
}: ProfileProps) {
  const { isHappyHour } = useTheme();
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [newWhatsapp, setNewWhatsapp] = useState(user.whatsapp || '');
  const [saving, setSaving] = useState(false);
  
  const [showBenefitsModal, setShowBenefitsModal] = useState(false);
  const [avatarModalVisible, setAvatarModalVisible] = useState(false);
  const [updatingAvatar, setUpdatingAvatar] = useState(false);
  
  const [showMemberQr, setShowMemberQr] = useState(false);
  const [memberToken, setMemberToken] = useState<string | null>(null);
  const [tokenExpiry, setTokenExpiry] = useState<number | null>(null);

  const [redemptionHistory, setRedemptionHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const progressAnim = useRef(new Animated.Value(1)).current;

  const handleOpenBenefits = () => setShowBenefitsModal(true);

  const handleRedeemBenefit = (token: string, reward: string) => {
    router.push({ pathname: '/reward-qr', params: { token, reward } });
  };

  const handleSavePhone = async () => {
    if (!newWhatsapp || newWhatsapp.trim() === '') {
      Alert.alert('Error', 'El número no puede estar vacío');
      return;
    }
    setSaving(true);
    try {
      const response = await api.patch('/auth/me', { whatsapp: newWhatsapp });
      setUser(response.data);
      setEditModalVisible(false);
      Alert.alert('Éxito', 'Número actualizado correctamente');
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBiometrics = async () => {
    const newVal = !biometricsEnabled;
    if (newVal) {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Confirma tu identidad para activar el acceso biométrico',
        fallbackLabel: 'Usar contraseña'
      });
      if (!result.success) return;
      setBiometricsEnabled(true);
      await SecureStore.setItemAsync('biometrics_enabled', 'true');
    } else {
      Alert.alert(
        'Desactivar Biometría',
        '¿Querés desactivar el bloqueo biométrico? Tu sesión quedará sin protección adicional.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Desactivar', style: 'destructive',
            onPress: async () => {
              setBiometricsEnabled(false);
              await SecureStore.setItemAsync('biometrics_enabled', 'false');
            }
          }
        ]
      );
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Cerrar Sesión', '¿Estás seguro que deseas salir del club?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, Salir', style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/login');
          }
        }
      ]
    );
  };

  const handleShareReferral = async () => {
    try {
      await Share.share({
        message: `¡Sumate al Boston Club conmigo! Usá mi código ${user.referralCode} al registrarte y ganamos puntos los dos (${user.referralRewardReferrer || 500} para mí y ${user.referralRewardReferee || 200} para vos). Descargá la app acá: https://mybostonclub.com`,
      });
    } catch (error) {
      console.error(error);
    }
  };

  const handleSelectAvatar = async (avatarId: string) => {
    setUpdatingAvatar(true);
    try {
      await api.patch('/auth/avatar', { avatarId });
      setUser({ ...user, avatarId });
      setAvatarModalVisible(false);
    } catch (err: any) {
      Alert.alert('Error', 'No se pudo actualizar el avatar');
    } finally {
      setUpdatingAvatar(false);
    }
  };

  const fetchRedemptionHistory = async () => {
    if (loadingHistory) return;
    setLoadingHistory(true);
    try {
      const res = await api.get('/redemptions/my-history');
      setRedemptionHistory(res.data);
    } catch (err) {
      console.error('Error fetching redemption history', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const fetchMemberToken = async () => {
    try {
      const res = await api.get('/member-qr/token');
      setMemberToken(res.data.token);
      setTokenExpiry(res.data.expiresAt);
      
      progressAnim.setValue(1);
      Animated.timing(progressAnim, {
        toValue: 0, duration: 15000, useNativeDriver: true,
      }).start();
    } catch (err) {
      console.error("Error fetching member token", err);
    }
  };

  useEffect(() => {
    let interval: any;
    if (showMemberQr) {
      fetchMemberToken();
      interval = setInterval(fetchMemberToken, 15000);
    }
    return () => {
      clearInterval(interval);
      progressAnim.setValue(1);
    };
  }, [showMemberQr]);

  const getAvatarSource = (id: string) => {
    switch (id) {
      case 'A1': return require('../../assets/images/avatars/A1.png');
      case 'A2': return require('../../assets/images/avatars/A2.png');
      case 'A3': return require('../../assets/images/avatars/A3.png');
      case 'A4': return require('../../assets/images/avatars/A4.png');
      case 'A5': return require('../../assets/images/avatars/A5.png');
      case 'A6': return require('../../assets/images/avatars/A6.png');
      default: return null;
    }
  };

  const getLevelInfo = () => {
    switch (user?.membershipLevel) {
      case 'ORO': return { color: '#D4AF37', label: 'Socio Oro', aura: 'bg-[#D4AF37]' };
      case 'PLATINO': return { color: '#E5E4E2', label: 'Socio Platino', aura: 'bg-white' };
      case 'DIAMANTE': return { color: '#00F5FF', label: 'Socio Diamante', aura: 'bg-cyan-400' };
      case 'SÚPER VIP': return { color: '#FF3B30', label: 'Socio Súper VIP', aura: 'bg-[#FF3B30]' };
      default: return { color: '#CC6633', label: 'Socio Bronce', aura: 'bg-[#CC6633]' };
    }
  };

  const level = getLevelInfo();

  return (
    <View className="flex-1 bg-[#050505]">
      <StatusBar style="light" />
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* Header Section */}
        <View className="relative min-h-[420px] pb-12 items-center justify-center pt-12">
          {/* Animated Background Aura */}
          <View className={`absolute top-0 right-0 w-96 h-96 rounded-full opacity-20 blur-[120px] ${level.aura}`} />
          <View className="absolute top-20 left-10 w-40 h-40 bg-boston-red rounded-full opacity-10 blur-[80px]" />

          <LinearGradient
            colors={['transparent', '#050505']}
            style={[StyleSheet.absoluteFill, { zIndex: 0 }]}
          />

          <View className="z-10 items-center">
            {/* Avatar with Ring */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => setAvatarModalVisible(true)}
              className="relative"
            >
              <View className="w-32 h-32 rounded-full items-center justify-center border-2 border-white/10 p-1.5 shadow-2xl">
                <View className={`w-full h-full rounded-full items-center justify-center bg-[#111] border border-white/5 overflow-hidden`}>
                  {user.avatarId && user.avatarId !== 'default' ? (
                    <Image
                      source={user.avatarId.startsWith('http') ? { uri: user.avatarId } : getAvatarSource(user.avatarId)}
                      className="w-full h-full"
                      resizeMode="cover"
                    />
                  ) : (
                    <User size={60} color={level.color} />
                  )}
                </View>
                <View className="absolute top-0 right-0 bg-boston-gold w-8 h-8 rounded-full items-center justify-center border-2 border-black">
                  <Edit2 size={14} color="black" />
                </View>
              </View>
              <View className={`absolute -bottom-2 -right-2 w-10 h-10 rounded-2xl items-center justify-center border border-white/10 shadow-lg ${level.aura}`}>
                <ShieldCheck size={20} color={user.membershipLevel === 'PLATINO' || user.membershipLevel === 'DIAMANTE' ? 'black' : 'white'} />
              </View>
            </TouchableOpacity>

            <View className="mt-6 items-center">
              <Text className="text-white text-3xl font-black italic uppercase tracking-tighter shadow-lg">
                {user.firstName} <Text className="text-boston-gold">{user.lastName}</Text>
              </Text>
              {/* Tappable Level Badge */}
              <TouchableOpacity activeOpacity={0.8} onPress={handleOpenBenefits} style={{ marginTop: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, marginRight: 8, backgroundColor: level.color }} />
                  <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 3 }}>{level.label}</Text>
                  <Crown size={12} color={level.color} style={{ marginLeft: 8 }} />
                  <ChevronRight size={12} color="rgba(255,255,255,0.3)" style={{ marginLeft: 4 }} />
                </View>
                <Text style={{ color: 'rgba(255,255,255,0.2)', fontSize: 8, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 2, textAlign: 'center', marginTop: 4 }}>Toca para ver tus beneficios</Text>
              </TouchableOpacity>

              {/* Digital Membership Card Button */}
              <TouchableOpacity 
                onPress={() => setShowMemberQr(true)}
                activeOpacity={0.8}
                style={{ borderColor: `${theme.secondary}4D`, backgroundColor: `${theme.secondary}1A` }}
                className="mt-8 px-10 py-4 rounded-[2rem] flex-row items-center shadow-lg"
              >
                <QrIcon size={20} color={theme.secondary} className="mr-3" />
                <Text style={{ color: theme.secondary }} className="font-black uppercase text-[10px] tracking-widest">Mi Carnet Digital</Text>
              </TouchableOpacity>
            </View>

            {/* Main Stats Bar */}
            <View className="flex-row items-center mt-10 bg-white/[0.03] border border-white/5 rounded-[2rem] p-5 w-[90%] shadow-2xl">
              <View className="flex-1 items-center border-r border-white/5">
                <Text className="text-boston-gold text-xl font-black italic">{user.points || 0}</Text>
                <Text className="text-white/40 text-[8px] font-black uppercase tracking-widest mt-1">Puntos Totales</Text>
                {isHappyHour && <Text className="text-boston-gold font-black text-[7px] uppercase mt-1">x2 ACTIVO</Text>}
              </View>
              <View className="flex-1 items-center border-r border-white/5">
                <View className="flex-row items-center">
                  <Flame size={16} color="#FF4D4D" className="mr-1" />
                  <Text className="text-[#FF4D4D] text-xl font-black italic">{user.streak || 0}</Text>
                </View>
                <Text className="text-white/40 text-[8px] font-black uppercase tracking-widest mt-1">Semanas Racha</Text>
              </View>
              <View className="flex-1 items-center">
                <Text className="text-white text-xl font-black italic">#{user.id.slice(-4).toUpperCase()}</Text>
                <Text className="text-white/40 text-[8px] font-black uppercase tracking-widest mt-1">ID Socio</Text>
              </View>
            </View>

          </View>
        </View>

        {/* Content Section */}
        <View className="px-6 -mt-6 pb-36">

          {/* Referral Premium Card */}
          {isEnabled('enable_referrals') && (
            <View className="relative mb-8 overflow-hidden rounded-[2.5rem] border border-boston-gold/30 shadow-2xl shadow-boston-gold/10">
              <LinearGradient
                colors={['#D4AF37', '#8A6D3B']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.08 }}
              />
              <View className="p-8">
                <View className="flex-row items-center justify-between mb-4">
                  <View className="flex-row items-center">
                    <View className="bg-boston-gold/20 p-2.5 rounded-2xl mr-4">
                      <Users size={24} color="#D4AF37" />
                    </View>
                    <View>
                      <Text className="text-boston-gold font-black text-xs uppercase tracking-[0.2em]">Invitá Amigos</Text>
                      <Text className="text-white/40 text-[9px] font-bold uppercase mt-0.5">Ganá puntos por cada referido</Text>
                    </View>
                  </View>
                </View>

                <View className="bg-black/40 rounded-[1.5rem] p-5 border border-white/5 flex-row items-center justify-between shadow-inner">
                  <View>
                    <Text className="text-white/30 text-[8px] font-black uppercase tracking-widest mb-1">Tu Código Único</Text>
                    <Text className="text-white text-2xl font-black tracking-[0.3em]">{user.referralCode}</Text>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleShareReferral}
                    style={{ backgroundColor: theme.secondary }}
                className="h-12 w-12 rounded-2xl items-center justify-center shadow-lg"
                  >
                    <Share2 size={20} color="black" />
                  </TouchableOpacity>
                </View>

                <View className="mt-5 flex-row items-center">
                  <View className="h-[4px] w-[4px] rounded-full bg-boston-gold mr-3" />
                  <Text className="text-white/60 text-[9px] font-bold uppercase leading-4 flex-1">
                    Tú recibís <Text className="text-boston-gold">{user.referralRewardReferrer || 500} pts</Text> y tu amigo <Text className="text-boston-gold">{user.referralRewardReferee || 200} pts</Text>
                  </Text>
                </View>
              </View>
            </View>
          )}
          {/* Settings Groups */}
          <Text className="text-white/30 text-[9px] font-black uppercase tracking-[0.4em] mb-4 ml-4">Información Personal</Text>

          <View className="bg-white/[0.02] border border-white/5 rounded-[2.5rem] overflow-hidden mb-8">
            <View className="p-6 flex-row items-center border-b border-white/5 opacity-50">
              <View className="w-10 h-10 bg-white/5 rounded-2xl items-center justify-center mr-4">
                <User size={18} color="rgba(255,255,255,0.6)" />
              </View>
              <View className="flex-1">
                <Text className="text-white/30 text-[8px] font-black uppercase tracking-widest mb-1">Nombre y Apellido (Protegido)</Text>
                <Text className="text-white text-sm font-medium">{user.firstName} {user.lastName}</Text>
              </View>
            </View>

            <View className="p-6 flex-row items-center border-b border-white/5">
              <View className="w-10 h-10 bg-white/5 rounded-2xl items-center justify-center mr-4">
                <Mail size={18} color="rgba(255,255,255,0.6)" />
              </View>
              <View className="flex-1">
                <Text className="text-white/30 text-[8px] font-black uppercase tracking-widest mb-1">Email</Text>
                <Text className="text-white text-sm font-medium" numberOfLines={1}>{user.email}</Text>
              </View>
            </View>

            <View className="p-6 flex-row items-center border-b border-white/5">
              <View className="w-10 h-10 bg-white/5 rounded-2xl items-center justify-center mr-4">
                <ShieldCheck size={18} color="rgba(255,255,255,0.6)" />
              </View>
              <View className="flex-1">
                <Text className="text-white/30 text-[8px] font-black uppercase tracking-widest mb-1">DNI / Identidad</Text>
                <Text className="text-white text-sm font-medium">{user.dni || 'No registrado'}</Text>
              </View>
            </View>

            <View className="p-6 flex-row items-center">
              <View className="w-10 h-10 bg-white/5 rounded-2xl items-center justify-center mr-4">
                <Phone size={18} color="rgba(255,255,255,0.6)" />
              </View>
              <View className="flex-1">
                <Text className="text-white/30 text-[8px] font-black uppercase tracking-widest mb-1">WhatsApp</Text>
                <Text className="text-white text-sm font-medium">{user.whatsapp || 'No registrado'}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setEditModalVisible(true)}
                className="bg-white/5 p-3 rounded-xl border border-white/10"
              >
                <Edit2 size={14} color="white" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Security Group */}
          <Text className="text-white/30 text-[9px] font-black uppercase tracking-[0.4em] mb-4 ml-4">Seguridad</Text>
          <View className="bg-white/[0.02] border border-white/5 rounded-[2.5rem] overflow-hidden">
            {isBiometricSupported && (
              <View className="p-6 flex-row items-center">
                <View className="w-10 h-10 bg-white/5 rounded-2xl items-center justify-center mr-4">
                  <Fingerprint size={18} color={biometricsEnabled ? "#D4AF37" : "rgba(255,255,255,0.6)"} />
                </View>
                <View className="flex-1">
                  <Text className="text-white/30 text-[8px] font-black uppercase tracking-widest mb-1">Acceso VIP Extra</Text>
                  <Text className="text-white text-sm font-medium">Bloqueo Biométrico</Text>
                </View>
                <TouchableOpacity
                  onPress={handleToggleBiometrics}
                  className={`w-12 h-6 rounded-full items-center flex-row px-1 ${biometricsEnabled ? 'bg-boston-gold' : 'bg-white/10'}`}
                >
                  <View className={`w-4 h-4 rounded-full ${biometricsEnabled ? 'bg-black ml-auto' : 'bg-white/40'}`} />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Redemption History */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              if (!showHistory) fetchRedemptionHistory();
              setShowHistory(!showHistory);
            }}
            className="mt-8 bg-white/[0.02] border border-white/5 rounded-[2.5rem] p-6 flex-row items-center justify-between"
          >
            <View className="flex-row items-center">
              <View className="w-10 h-10 bg-boston-gold/10 rounded-2xl items-center justify-center mr-4 border border-boston-gold/20">
                <Ticket size={18} color="#D4AF37" />
              </View>
              <View>
                <Text className="text-white/30 text-[8px] font-black uppercase tracking-widest mb-0.5">Historial</Text>
                <Text className="text-white text-sm font-bold">Mis Canjes</Text>
              </View>
            </View>
            <ChevronRight size={16} color="rgba(255,255,255,0.3)" style={{ transform: [{ rotate: showHistory ? '90deg' : '0deg' }] }} />
          </TouchableOpacity>

          {showHistory && (
            <View className="mt-2 bg-white/[0.02] border border-white/5 rounded-[2.5rem] overflow-hidden">
              {loadingHistory ? (
                <View className="py-10 items-center">
                  <ActivityIndicator color="#D4AF37" />
                </View>
              ) : redemptionHistory.length === 0 ? (
                <View className="py-10 items-center">
                  <Ticket size={28} color="rgba(255,255,255,0.1)" />
                  <Text className="text-white/20 text-[10px] font-black uppercase tracking-widest mt-3">Sin canjes registrados</Text>
                </View>
              ) : (
                redemptionHistory.map((item, index) => (
                  <View
                    key={item.id}
                    className={`px-6 py-5 flex-row items-center justify-between ${index < redemptionHistory.length - 1 ? 'border-b border-white/5' : ''}`}
                  >
                    <View className="flex-row items-center flex-1 mr-3">
                      <View className={`w-8 h-8 rounded-xl items-center justify-center mr-3 ${
                        item.status === 'COMPLETED' ? 'bg-green-500/10' : 'bg-white/5'
                      }`}>
                        <Ticket size={14} color={item.status === 'COMPLETED' ? '#22c55e' : 'rgba(255,255,255,0.3)'} />
                      </View>
                      <View className="flex-1">
                        <Text className="text-white text-xs font-bold" numberOfLines={1}>{item.title}</Text>
                        <Text className="text-white/30 text-[9px] font-bold uppercase tracking-wider mt-0.5">
                          {new Date(item.createdAt).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </Text>
                      </View>
                    </View>
                    <View className="items-end">
                      {item.pointsCost ? (
                        <Text className="text-[#ff4d4d] text-xs font-black">-{item.pointsCost} pts</Text>
                      ) : null}
                      <View className={`mt-1 px-2 py-0.5 rounded-full ${
                        item.status === 'COMPLETED' ? 'bg-green-500/10' : 'bg-white/5'
                      }`}>
                        <Text className={`text-[8px] font-black uppercase tracking-wider ${
                          item.status === 'COMPLETED' ? 'text-green-400' : 'text-white/30'
                        }`}>{item.status === 'COMPLETED' ? 'Canjeado' : 'Cancelado'}</Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* Logout */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleLogout}
            className="mt-12 bg-[#ff4d4d]/10 border border-[#ff4d4d]/20 rounded-[2rem] py-6 items-center flex-row justify-center shadow-xl shadow-red-950/20"
          >
            <LogOut size={18} color="#ff4d4d" className="mr-4" />
            <Text className="text-[#ff4d4d] font-black text-[10px] uppercase tracking-[0.3em]">Finalizar Sesión</Text>
          </TouchableOpacity>

          <Text className="text-white/15 text-[8px] font-bold uppercase tracking-[0.3em] text-center mt-6">
            v{Constants.expoConfig?.version || '1.0.0'} · Boston Club
          </Text>
        </View>
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={editModalVisible} transparent animationType="fade">
        <View className="flex-1 bg-black/90 justify-center p-6">
          <View className="w-full bg-[#0a0a0a] border border-white/10 rounded-[3.5rem] p-8 relative overflow-hidden shadow-2xl">
            <View className="absolute top-0 right-0 w-48 h-48 bg-boston-gold rounded-full opacity-10 blur-[80px]" />

            <View className="flex-row justify-between items-start mb-10">
              <View>
                <Text className="text-2xl font-black text-white italic uppercase tracking-tighter">Editar Perfil</Text>
                <Text className="text-[10px] text-white/40 font-black uppercase tracking-[0.2em] mt-1">Tus datos de contacto</Text>
              </View>
              <TouchableOpacity onPress={() => setEditModalVisible(false)} className="p-3 bg-white/5 rounded-full border border-white/10">
                <X size={20} color="white" />
              </TouchableOpacity>
            </View>

            <View className="flex-col gap-6">
              <View>
                <Text className="text-[10px] font-bold text-white/30 uppercase mb-3 ml-2 tracking-widest">WhatsApp</Text>
                <TextInput
                  value={newWhatsapp}
                  onChangeText={(t) => setNewWhatsapp(t.replace(/\D/g, ''))}
                  keyboardType="numeric"
                  placeholder="11 2233 4455"
                  placeholderTextColor="rgba(255,255,255,0.2)"
                  className="w-full bg-white/[0.03] text-white border border-white/10 rounded-2xl py-5 px-6 text-lg font-black tracking-[0.1em]"
                />
              </View>

              <TouchableOpacity
                onPress={handleSavePhone}
                disabled={saving}
                style={{ opacity: saving ? 0.5 : 1, backgroundColor: theme.secondary }}
                className="w-full rounded-2xl py-5 items-center shadow-xl"
              >
                {saving ? (
                  <ActivityIndicator color="black" />
                ) : (
                  <Text className="text-black font-black uppercase text-xs tracking-[0.3em]">Confirmar Cambios</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={avatarModalVisible} transparent animationType="slide">
        <View className="flex-1 bg-black/80 justify-end">
          <View 
            className="bg-[#0a0a0a] border-t border-white/10 rounded-t-[3rem] p-8"
            style={{ maxHeight: '85%' }}
          >
            <View className="flex-row justify-between items-center mb-6">
              <View>
                <Text className="text-2xl font-black text-white italic uppercase tracking-tighter">Elige tu Avatar</Text>
                <Text className="text-[10px] text-white/40 font-black uppercase tracking-[0.2em] mt-1">Personaliza tu identidad Boston</Text>
              </View>
              <TouchableOpacity 
                onPress={() => setAvatarModalVisible(false)} 
                className="p-3 bg-white/5 rounded-full border border-white/10"
              >
                <X size={20} color="white" />
              </TouchableOpacity>
            </View>

            <ScrollView 
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ 
                flexDirection: 'row', 
                flexWrap: 'wrap', 
                justifyContent: 'space-between',
                paddingBottom: 40 
              }}
            >
              {[...AVATARS, ...customAvatars.map(a => ({ id: a.url, name: a.name || 'Personalizado' }))].map((avatar) => (
                <TouchableOpacity
                  key={avatar.id}
                  onPress={() => handleSelectAvatar(avatar.id)}
                  disabled={updatingAvatar}
                  className={`w-[47%] mb-6 rounded-3xl overflow-hidden border-2 ${user.avatarId === avatar.id ? 'border-boston-gold' : 'border-white/5'} bg-[#111] p-2`}
                >
                  <View className="aspect-square w-full rounded-2xl bg-black/40 items-center justify-center overflow-hidden mb-2">
                    {avatar.id === 'default' ? (
                      <User size={40} color={level.color} />
                    ) : (
                      <Image 
                        source={avatar.id.startsWith('http') ? { uri: avatar.id } : getAvatarSource(avatar.id)} 
                        className="w-full h-full" 
                        resizeMode="cover" 
                      />
                    )}
                  </View>
                  <Text className={`text-center font-bold text-[10px] uppercase tracking-widest ${user.avatarId === avatar.id ? 'text-boston-gold' : 'text-white/40'}`}>
                    {avatar.name}
                  </Text>
                  {user.avatarId === avatar.id && (
                    <View className="absolute top-2 right-2 bg-boston-gold rounded-full p-1">
                      <Check size={10} color="black" />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>

            {updatingAvatar && (
              <View className="absolute inset-0 bg-black/50 items-center justify-center rounded-t-[3rem]">
                <ActivityIndicator color="#D4AF37" size="large" />
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Membership QR Modal */}
      <Modal visible={showMemberQr} transparent animationType="fade">
        <View className="flex-1 bg-black/95 justify-center items-center p-6">
          <View className="w-full bg-[#0a0a0a] border border-boston-gold/30 rounded-[3.5rem] p-10 items-center relative overflow-hidden">
            <View className="absolute -top-24 -right-24 w-64 h-64 bg-boston-gold rounded-full opacity-10 blur-[100px]" />
            
            <TouchableOpacity 
              onPress={() => setShowMemberQr(false)} 
              className="absolute top-8 right-8 p-3 bg-white/5 rounded-full border border-white/10"
            >
              <X size={20} color="white" />
            </TouchableOpacity>

            <View className="items-center mb-10">
               <Text className="text-2xl font-black text-white italic uppercase tracking-tighter">Mi Carnet Digital</Text>
               <Text className="text-[10px] text-boston-gold font-black uppercase tracking-[0.2em] mt-2">Socio {user.membershipLevel}</Text>
            </View>

            <View className="bg-white p-6 rounded-[2.5rem] shadow-2xl shadow-white/10 relative overflow-hidden">
              {memberToken ? (
                <>
                  <QRCode
                    value={memberToken}
                    size={200}
                    color="black"
                    backgroundColor="white"
                  />
                  {/* Barra de progreso animada (scaleX for useNativeDriver: true) */}
                  <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 6, backgroundColor: '#f0f0f0' }}>
                    <Animated.View 
                      style={{ 
                        height: '100%', 
                        backgroundColor: '#D4AF37',
                        width: '100%',
                        transformOrigin: 'left',
                        transform: [{ scaleX: progressAnim }],
                      }} 
                    />
                  </View>
                </>
              ) : (
                <View style={{ width: 200, height: 200 }} className="items-center justify-center">
                  <ActivityIndicator color="#000" />
                </View>
              )}
            </View>

            <View className="mt-10 items-center">
               <Text className="text-white/40 text-[10px] font-black uppercase tracking-widest text-center leading-5">
                 Enseñá este código en caja para{"\n"}sumar tus puntos al instante
               </Text>
               <View className="mt-8 flex-row items-center bg-white/5 px-5 py-3 rounded-2xl border border-white/10">
                 <RefreshCcw size={14} color="#D4AF37" className="mr-3" />
                 <Text className="text-white/60 text-[9px] font-bold uppercase tracking-[0.2em]">Se actualiza cada 15s</Text>
               </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* VIP Status & Benefits Unified Modal */}
      <VipStatusModal
        isVisible={showBenefitsModal}
        onClose={() => setShowBenefitsModal(false)}
        user={user}
        settings={settings}
        onRedeemSuccess={handleRedeemBenefit}
      />
    </View>
  );
}
