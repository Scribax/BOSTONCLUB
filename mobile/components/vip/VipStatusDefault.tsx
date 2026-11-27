import React from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl, StyleSheet, Image } from 'react-native';
import { X, Crown, Star, ArrowRight, Shield, Zap, RefreshCcw, Lock } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { VipStatusProps } from './types';
import { VipRoadmapGta } from './VipRoadmapGta';

export default function VipStatusDefault(props: VipStatusProps) {
  const { isVisible, onClose, user, settings, benefits, loading, redeemingId, handleRedeem, fetchBenefits, theme, nextTier } = props;

  return (
    <Modal visible={isVisible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-black/80 justify-end">
        <View
          style={{
            borderColor: 'rgba(255, 46, 147, 0.45)',
          }}
          className="w-full bg-[#07040F] rounded-t-[40px] border-t-2 h-[92%] overflow-hidden"
        >
          {/* Full-bleed GTA VI / Vice City Background across the ENTIRE modal */}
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
              opacity: 0.9,
            }}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(12, 5, 24, 0.35)', 'rgba(10, 5, 20, 0.58)', 'rgba(5, 3, 12, 0.88)']}
            style={StyleSheet.absoluteFill}
          />

          <View className="w-full items-center pt-3 pb-2 absolute top-0 z-[100]">
            <View style={{ backgroundColor: 'rgba(255, 46, 147, 0.6)' }} className="w-12 h-1 rounded-full" />
          </View>

          <View className="h-[205px] relative">
            <LinearGradient 
              colors={['rgba(255, 46, 147, 0.35)', 'rgba(34, 211, 238, 0.12)', 'transparent']} 
              style={StyleSheet.absoluteFill} 
            />
            
            <View className="p-8 flex-1 justify-end">
              <TouchableOpacity
                onPress={onClose}
                style={{ borderColor: 'rgba(255, 46, 147, 0.4)' }}
                className="absolute top-8 right-6 w-9 h-9 rounded-full bg-black/50 border items-center justify-center z-50"
              >
                <X size={18} color="white" />
              </TouchableOpacity>
              
              <View className="flex-row items-center mb-2">
                <View
                  style={{ backgroundColor: 'rgba(34, 211, 238, 0.2)', borderColor: 'rgba(34, 211, 238, 0.5)' }}
                  className="px-2.5 py-0.5 rounded-full border mr-2"
                >
                   <Text style={{ color: '#22D3EE' }} className="text-[8px] font-black uppercase tracking-widest">Estatus Actual</Text>
                </View>
                <Crown size={13} color="#FF2E93" />
              </View>

              <Text
                style={{
                  textShadowColor: 'rgba(255, 46, 147, 0.6)',
                  textShadowOffset: { width: 0, height: 2 },
                  textShadowRadius: 12,
                }}
                className="text-white text-5xl font-black italic uppercase tracking-tighter leading-[52px]"
              >
                {user?.membershipLevel || 'BRONCE'}
              </Text>
              
              <View className="flex-row items-center mt-3">
                <Star size={14} color="#F5C451" fill="#F5C451" />
                <Text className="text-white font-bold ml-1.5 text-sm">
                  {user?.points.toLocaleString()} <Text style={{ color: '#22D3EE' }} className="text-[10px] font-black">PUNTOS TOTALES</Text>
                </Text>
              </View>
            </View>
          </View>

          <ScrollView 
            showsVerticalScrollIndicator={false} 
            contentContainerStyle={{ padding: 24, paddingBottom: 60 }} 
            refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchBenefits} tintColor={theme.secondary} />}
          >
            <View className="mb-8">
              <VipRoadmapGta user={user} settings={settings} benefits={benefits} transparentBg />
            </View>

            <View className="mb-6">
              <View className="flex-row items-center mb-5 justify-between">
                <View className="flex-row items-center">
                  <Zap size={16} color={theme.secondary} fill={theme.secondary} />
                  <Text className="text-white text-[13px] font-black uppercase italic ml-2.5">Tus Beneficios Activos</Text>
                </View>
                <Text className="text-white/30 text-[9px] font-bold">{benefits.filter(b => !b.isLocked).length} DISPONIBLES</Text>
              </View>

              {loading && benefits.length === 0 ? (
                <ActivityIndicator color={theme.secondary} className="mt-5" />
              ) : benefits.filter(b => !b.isLocked).length === 0 ? (
                <View className="p-10 bg-white/5 rounded-[32px] items-center border border-white/5">
                  <Lock size={24} color="rgba(255,255,255,0.1)" />
                  <Text className="text-white/20 text-[11px] font-bold uppercase text-center mt-3">Aún no tienes beneficios en este nivel</Text>
                </View>
              ) : (
                <View className="gap-y-4">
                  {benefits.filter(b => !b.isLocked).map((benefit: any) => (
                    <View key={benefit.id} className="bg-[#111] rounded-[28px] overflow-hidden border border-white/5">
                      <LinearGradient colors={[`${theme.secondary}14`, 'transparent']} style={{ padding: 20 }}>
                        <View className="flex-row justify-between items-start">
                          <View className="flex-1 mr-4">
                            <Text className="text-white font-black text-lg uppercase italic mb-1">{benefit.title}</Text>
                            <Text className="text-white/40 text-[10px] font-semibold leading-3.5">{benefit.description || 'Disfruta de este beneficio exclusivo por ser socio Boston.'}</Text>
                          </View>
                           <View style={{ backgroundColor: `${theme.secondary}1A` }} className="w-11 h-11 rounded-2xl items-center justify-center">
                            <Shield size={20} color={theme.secondary} />
                          </View>
                        </View>
                        <View className="h-[1px] bg-white/5 my-4 border-dashed rounded" />
                        <View className="flex-row items-center justify-between">
                          <View className="flex-row items-center">
                            <RefreshCcw size={10} color="rgba(255,255,255,0.3)" />
                            <Text className="text-white/30 text-[9px] font-black uppercase ml-1.5 tracking-wider">
                              {benefit.redemptionPolicy === 'ONCE_TOTAL' ? 'Un solo uso' : benefit.redemptionPolicy === 'ONCE_PER_NIGHT' ? '1 vez por noche' : 'Uso ilimitado'}
                            </Text>
                          </View>
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => handleRedeem(benefit)}
                            disabled={redeemingId === benefit.id}
                            style={{ backgroundColor: theme.secondary }}
                            className="rounded-xl px-4 py-2.5 flex-row items-center"
                          >
                            {redeemingId === benefit.id ? <ActivityIndicator size="small" color="black" /> : (
                              <>
                                <Text className="text-black font-black text-[11px] uppercase mr-1.5">Canjear</Text>
                                <ArrowRight size={12} color="black" />
                              </>
                            )}
                          </TouchableOpacity>
                        </View>
                      </LinearGradient>
                    </View>
                  ))}
                </View>
              )}
            </View>

          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
