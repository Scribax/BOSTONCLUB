"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Copy, Check } from "lucide-react";
import { formatWithDots } from "@/lib/numberFormatting";
import LocalQRCode from "@/components/LocalQRCode";

interface GeneratedQrModalProps {
  activeToken: any;
  copied: boolean;
  onCopy: () => void;
  onClose: () => void;
}

export function GeneratedQrModal({ activeToken, copied, onCopy, onClose }: GeneratedQrModalProps) {
  return (
    <AnimatePresence>
      {Boolean(activeToken?.token) && (
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 50 }}
          className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-6 overflow-y-auto"
        >
          <div className="w-full max-w-sm flex flex-col items-center">
            <div className="bg-white p-8 rounded-[3rem] shadow-[0_0_80px_rgba(255,255,255,0.1)] relative group">
              <LocalQRCode
                value={activeToken.token}
                size={256}
                darkColor="#000000"
                lightColor="#FFFFFF"
                alt="Generated Promo QR"
                className="w-64 h-64 rounded-xl"
              />
              <div className="absolute -top-4 -right-4 bg-black text-boston-gold font-black px-4 py-2 rounded-full border-2 border-boston-gold shadow-xl rotate-12 scale-110">
                {formatWithDots(activeToken.points)} PTS
              </div>
            </div>

            <div className="mt-10 w-full text-center space-y-6">
              <div>
                <h4 className="text-white font-black text-xl uppercase tracking-tighter italic">
                  {activeToken.type === "SINGLE_USE" ? "Código Relámpago Listo" : "Código de Mesa Listo"}
                </h4>
                <p className="text-white/40 text-[10px] font-bold uppercase tracking-[0.2em] mt-1 space-x-2">
                  {activeToken.type === "SINGLE_USE" ? (
                    <span className="text-boston-red-glow">
                      ● Expira en {activeToken.expiresAt ? new Date(activeToken.expiresAt).toLocaleTimeString() : "N/A"}
                    </span>
                  ) : (
                    <span className="text-green-500">● Código Permanente</span>
                  )}
                </p>
              </div>

              <div className="p-4 bg-white/5 rounded-2xl border border-white/10 flex items-center justify-between gap-4">
                <code className="text-[10px] text-white/40 break-all">{activeToken.token}</code>
                <button onClick={onCopy} className="shrink-0 p-2 hover:bg-white/10 rounded-lg">
                  {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              <button
                onClick={onClose}
                className="w-full py-4 bg-white/5 border border-white/10 text-white font-bold uppercase text-[10px] tracking-[0.3em] rounded-2xl hover:bg-white/10 transition-all"
              >
                Cerrar y Generar Otro
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
