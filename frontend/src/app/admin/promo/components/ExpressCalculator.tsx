"use client";

import { motion } from "framer-motion";
import { RotateCcw, ArrowRight } from "lucide-react";
import { formatWithDots, parseSmartNumber } from "@/lib/numberFormatting";

interface ExpressCalculatorProps {
  spentAmount: number | "";
  setSpentAmount: (val: number | "") => void;
  rewardPercentage: number;
  setRewardPercentage: (val: number) => void;
  calculatedPoints: number;
  onApply: () => void;
}

export function ExpressCalculator({
  spentAmount,
  setSpentAmount,
  rewardPercentage,
  setRewardPercentage,
  calculatedPoints,
  onApply,
}: ExpressCalculatorProps) {
  return (
    <motion.div
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="mb-8 glass-panel p-6 rounded-[2.5rem] border border-boston-gold/20 bg-gradient-to-br from-[#0a0a0a] to-[#111]"
    >
      <div className="flex flex-col md:flex-row items-center gap-8">
        <div className="flex items-center gap-4 shrink-0">
          <div className="w-14 h-14 bg-boston-gold/10 rounded-2xl flex items-center justify-center border border-boston-gold/20 shadow-[0_0_20px_rgba(204,166,80,0.1)]">
            <RotateCcw className="w-7 h-7 text-boston-gold" />
          </div>
          <div>
            <h2 className="text-lg font-black uppercase italic tracking-tighter">Calculadora Express</h2>
            <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest leading-none">Genera puntos por consumo</p>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
          <div className="space-y-1.5">
            <label className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] ml-1">Total Gastado ($)</label>
            <input
              type="text"
              value={spentAmount === "" ? "" : formatWithDots(spentAmount)}
              onChange={(e) => setSpentAmount(e.target.value === "" ? "" : parseSmartNumber(e.target.value))}
              placeholder="Ej: 150k"
              className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm font-bold focus:border-boston-gold/50 outline-none transition-colors"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] ml-1">% a Premiar</label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="1"
                max="50"
                value={rewardPercentage}
                onChange={(e) => setRewardPercentage(Number(e.target.value))}
                className="flex-1 accent-boston-gold"
              />
              <span className="text-sm font-black text-boston-gold w-10 text-right">{rewardPercentage}%</span>
            </div>
          </div>
          <div className="flex items-end gap-3">
            <div className="flex-1 bg-white/5 border border-white/5 rounded-xl py-3 px-4 flex justify-between items-center">
              <span className="text-[9px] font-black text-white/20 uppercase">Total:</span>
              <span className="text-sm font-black text-green-500">{calculatedPoints} PTS</span>
            </div>
            <button
              onClick={onApply}
              disabled={!spentAmount}
              className="p-3.5 bg-boston-gold text-black rounded-xl hover:bg-yellow-600 transition-all disabled:opacity-30 active:scale-90"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
