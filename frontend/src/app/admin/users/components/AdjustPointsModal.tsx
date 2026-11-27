"use client";

import { motion, AnimatePresence } from "framer-motion";
import { AdminUser } from "../types";

interface AdjustPointsModalProps {
  selectedUser: AdminUser | null;
  onClose: () => void;
  pointMode: "increment" | "set";
  setPointMode: (mode: "increment" | "set") => void;
  pointsDelta: string;
  setPointsDelta: (val: string) => void;
  pointReason: string;
  setPointReason: (val: string) => void;
  isAdjusting: boolean;
  onConfirm: () => void;
}

export function AdjustPointsModal({
  selectedUser,
  onClose,
  pointMode,
  setPointMode,
  pointsDelta,
  setPointsDelta,
  pointReason,
  setPointReason,
  isAdjusting,
  onConfirm,
}: AdjustPointsModalProps) {
  return (
    <AnimatePresence>
      {selectedUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative w-full max-w-md bg-[#0c0c0c] border border-white/10 p-8 rounded-[2.5rem] shadow-2xl"
          >
            <h3 className="text-xl font-black text-white uppercase tracking-widest mb-2">Ajustar Puntos</h3>
            <p className="text-white/50 text-xs mb-6 uppercase tracking-widest font-bold">
              Usuario: <span className="text-boston-gold">{selectedUser.firstName} {selectedUser.lastName}</span>
            </p>

            <div className="flex bg-black p-1 rounded-xl mb-6 border border-white/5">
              <button
                onClick={() => setPointMode("increment")}
                className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${pointMode === "increment" ? "bg-boston-gold text-black shadow-lg shadow-boston-gold/20" : "text-white/40 hover:text-white"}`}
              >
                Sumar / Restar
              </button>
              <button
                onClick={() => setPointMode("set")}
                className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${pointMode === "set" ? "bg-boston-gold text-black shadow-lg shadow-boston-gold/20" : "text-white/40 hover:text-white"}`}
              >
                Establecer Fijo
              </button>
            </div>

            <div className="space-y-6">
              {pointMode === "increment" && (
                <div className="p-4 bg-white/5 rounded-2xl border border-white/5 space-y-4">
                  <p className="text-[10px] text-boston-gold font-black uppercase tracking-widest text-center">Calculadora $1 = 1 Punto</p>
                  <div>
                    <label className="text-[9px] text-white/30 uppercase font-black tracking-widest mb-2 block">Importe de la Cuenta ($)</label>
                    <input
                      type="number"
                      placeholder="Ingresa el gasto total..."
                      onChange={(e) => setPointsDelta(e.target.value)}
                      className="w-full bg-black/60 text-white border border-white/5 rounded-xl py-3 px-4 text-lg font-bold focus:border-boston-gold transition-all outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-[10px] text-white/40 uppercase font-black tracking-widest mb-3 block">
                  {pointMode === "set" ? "Nuevo saldo de puntos" : "Puntos finales a procesar"}
                </label>
                <input
                  type="number"
                  value={pointsDelta}
                  onChange={(e) => setPointsDelta(e.target.value)}
                  placeholder={pointMode === "set" ? selectedUser.points.toString() : "0"}
                  className="w-full bg-black text-white border border-white/10 rounded-2xl py-4 px-6 text-2xl font-black focus:border-boston-gold transition-all outline-none shadow-lg shadow-black"
                />
              </div>

              <div>
                <label className="text-[10px] text-white/40 uppercase font-black tracking-widest mb-3 block">Motivo (Opcional)</label>
                <input
                  type="text"
                  value={pointReason}
                  onChange={(e) => setPointReason(e.target.value)}
                  placeholder="Ej: Promo redes sociales"
                  className="w-full bg-black text-white border border-white/10 rounded-2xl py-4 px-6 text-sm focus:border-boston-gold transition-all outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 mt-8">
                <button
                  onClick={onClose}
                  className="py-4 rounded-2xl bg-white/5 text-white/50 font-bold uppercase tracking-widest text-xs hover:bg-white/10 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={onConfirm}
                  disabled={isAdjusting || !pointsDelta || pointsDelta === "0" || pointsDelta === "-"}
                  className="py-4 rounded-2xl bg-boston-gold text-black font-black uppercase tracking-widest text-xs hover:brightness-110 transition-all disabled:opacity-50"
                >
                  {isAdjusting ? "Procesando..." : "Confirmar"}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
