"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Ticket, CheckSquare, Clock, Star } from "lucide-react";
import { AdminUser, HistoryItem, RedemptionItem } from "../types";

interface UserHistoryModalProps {
  historyUser: AdminUser | null;
  onClose: () => void;
  loading: boolean;
  data: { history: HistoryItem[]; redemptions: RedemptionItem[] } | null;
}

export function UserHistoryModal({ historyUser, onClose, loading, data }: UserHistoryModalProps) {
  return (
    <AnimatePresence>
      {historyUser && (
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
            className="relative w-full max-w-2xl bg-[#0c0c0c] border border-white/10 rounded-[3rem] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="p-10 pb-6">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-2xl font-black text-white uppercase tracking-tighter italic mb-1">Actividad del Socio</h3>
                  <p className="text-white/40 text-[10px] font-black uppercase tracking-[0.2em]">
                    Socio: <span className="text-boston-gold">{historyUser.firstName} {historyUser.lastName}</span> • {historyUser.dni}
                  </p>
                </div>
                <button onClick={onClose} className="p-2 bg-white/5 rounded-full hover:bg-white/10 transition-all">
                  <X className="w-5 h-5 text-white/50" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="bg-white/[0.02] border border-white/5 p-5 rounded-3xl">
                  <p className="text-[9px] text-white/20 font-black uppercase tracking-widest mb-1">Saldo Actual</p>
                  <p className="text-2xl font-black text-boston-gold italic tracking-tighter">{historyUser.points} PTS</p>
                </div>
                <div className="bg-white/[0.02] border border-white/5 p-5 rounded-3xl">
                  <p className="text-[9px] text-white/20 font-black uppercase tracking-widest mb-1">Categoría</p>
                  <p className="text-2xl font-black text-white italic tracking-tighter uppercase">{historyUser.membershipLevel}</p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-10 pb-10 space-y-8 scrollbar-hide">
              {loading ? (
                <div className="py-20 flex flex-col items-center justify-center gap-4">
                  <div className="w-8 h-8 border-2 border-boston-gold border-t-transparent rounded-full animate-spin" />
                  <p className="text-[10px] text-white/20 font-black uppercase tracking-[0.3em]">Consultando historial...</p>
                </div>
              ) : (
                <>
                  <div>
                    <h4 className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em] mb-4 flex items-center gap-2">
                      <Ticket className="w-3 h-3 text-boston-red-glow" /> Canjes de Beneficios
                    </h4>
                    <div className="space-y-3">
                      {data?.redemptions && data.redemptions.length > 0 ? (
                        data.redemptions.map((r) => (
                          <div key={r.id} className="bg-white/[0.03] border border-white/5 p-4 rounded-2xl flex justify-between items-center group hover:bg-white/[0.05] transition-all">
                            <div className="flex items-center gap-4">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${r.status === "COMPLETED" ? "bg-green-500/10 text-green-500" : "bg-white/5 text-white/20"}`}>
                                <CheckSquare className="w-5 h-5" />
                              </div>
                              <div>
                                <p className="text-white text-xs font-black uppercase italic tracking-tight">
                                  {r.reward?.name || r.event?.title || r.customTitle || "Canje Desconocido"}
                                </p>
                                <p className="text-white/20 text-[9px] font-black uppercase tracking-widest mt-1">
                                  Estado: <span className={r.status === "COMPLETED" ? "text-green-500/50" : "text-white/40"}>{r.status}</span>
                                </p>
                              </div>
                            </div>
                            <p className="text-white/20 text-[9px] font-black uppercase">{new Date(r.createdAt).toLocaleDateString()}</p>
                          </div>
                        ))
                      ) : (
                        <p className="text-[9px] text-white/10 uppercase font-black tracking-widest text-center py-4">No hay canjes registrados</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em] mb-4 flex items-center gap-2">
                      <Clock className="w-3 h-3 text-boston-gold" /> Movimientos de Puntos
                    </h4>
                    <div className="space-y-3">
                      {data?.history && data.history.length > 0 ? (
                        data.history.map((h) => (
                          <div key={h.id} className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl flex justify-between items-center group hover:bg-white/[0.04] transition-all">
                            <div className="flex items-center gap-4">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${h.pointsGained > 0 ? "bg-green-500/10 text-green-500" : "bg-boston-red/10 text-boston-red-glow"}`}>
                                <Star className="w-5 h-5" />
                              </div>
                              <div>
                                <p className="text-white text-xs font-black uppercase italic tracking-tight">{h.description}</p>
                                <p className="text-white/20 text-[9px] font-black uppercase tracking-widest mt-1">Origen: {h.source}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className={`text-xs font-black tracking-tighter ${h.pointsGained > 0 ? "text-green-500" : "text-boston-red-glow"}`}>
                                {h.pointsGained > 0 ? "+" : ""}{h.pointsGained} PTS
                              </p>
                              <p className="text-white/20 text-[8px] uppercase mt-1">{new Date(h.createdAt).toLocaleDateString()}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-[9px] text-white/10 uppercase font-black tracking-widest text-center py-4">Sin movimientos de puntos</p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
