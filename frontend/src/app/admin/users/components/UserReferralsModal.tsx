"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { AdminUser } from "../types";

interface UserReferralsModalProps {
  referralUser: AdminUser | null;
  onClose: () => void;
  loading: boolean;
  data: any[];
}

export function UserReferralsModal({ referralUser, onClose, loading, data }: UserReferralsModalProps) {
  return (
    <AnimatePresence>
      {referralUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/90 backdrop-blur-md"
          />
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 30 }}
            className="relative w-full max-w-xl bg-[#0c0c0c] border border-white/10 rounded-[3rem] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
          >
            <div className="p-10 pb-6 border-b border-white/5">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-2xl font-black text-white uppercase tracking-tighter italic mb-1">Socios Referidos</h3>
                  <p className="text-white/40 text-[10px] font-black uppercase tracking-[0.2em]">
                    Invitados por: <span className="text-boston-gold">{referralUser.firstName} {referralUser.lastName}</span>
                  </p>
                </div>
                <button onClick={onClose} className="p-2 bg-white/5 rounded-full hover:bg-white/10 transition-all">
                  <X className="w-5 h-5 text-white/50" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-10 space-y-4 scrollbar-hide">
              {loading ? (
                <div className="py-20 flex flex-col items-center justify-center gap-4">
                  <div className="w-8 h-8 border-2 border-boston-gold border-t-transparent rounded-full animate-spin" />
                  <p className="text-[10px] text-white/20 font-black uppercase tracking-[0.3em]">Cargando referidos...</p>
                </div>
              ) : data.length > 0 ? (
                data.map((ref) => (
                  <div key={ref.id} className="bg-white/[0.03] border border-white/5 p-5 rounded-2xl flex justify-between items-center group hover:bg-white/[0.05] transition-all">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-boston-gold/10 flex items-center justify-center text-boston-gold font-black text-xs">
                        {ref.firstName[0]}{ref.lastName[0]}
                      </div>
                      <div>
                        <p className="text-white text-sm font-black uppercase italic tracking-tight">{ref.firstName} {ref.lastName}</p>
                        <p className="text-white/30 text-[10px] font-bold mt-0.5">{ref.email}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-white/20 text-[9px] font-black uppercase tracking-widest">Se unió el</p>
                      <p className="text-white/40 text-[10px] font-bold">{new Date(ref.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-white/20 uppercase font-black tracking-widest text-[10px] py-20">
                  No hay referidos registrados para este usuario
                </p>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
