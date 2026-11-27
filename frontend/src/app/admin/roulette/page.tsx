"use client";

import { useState, useEffect, useMemo } from "react";
import { Dices, Plus, Save, Trash2, CheckCircle2, AlertCircle, Sparkles, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";

type RoulettePrize = {
  id: string;
  label: string;
  type: "POINTS" | "REWARD" | "NONE";
  pointsValue: number;
  rewardTitle: string | null;
  weight: number;
  isActive: boolean;
  order: number;
};

export default function AdminRoulettePage() {
  const [prizes, setPrizes] = useState<RoulettePrize[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [cooldownDays, setCooldownDays] = useState(7);
  const [totalSpins, setTotalSpins] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const [newPrize, setNewPrize] = useState({
    label: "",
    type: "POINTS" as "POINTS" | "REWARD" | "NONE",
    pointsValue: 50,
    rewardTitle: "",
    weight: 10,
  });

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/admin/roulette");
      setPrizes(data.prizes || []);
      setEnabled(Boolean(data.enabled));
      setCooldownDays(Number(data.cooldownDays || 7));
      setTotalSpins(Number(data.totalSpins || 0));
    } catch (err: any) {
      showToast(err?.message || "Error al cargar la ruleta", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalActiveWeight = useMemo(
    () => prizes.filter((p) => p.isActive).reduce((acc, p) => acc + Math.max(0, p.weight), 0),
    [prizes]
  );

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await apiFetch("/admin/roulette/settings", {
        method: "PATCH",
        body: JSON.stringify({ enabled, cooldownDays }),
      });
      showToast("Configuración de Ruleta guardada");
    } catch (err: any) {
      showToast(err?.message || "Error al guardar configuración", "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdatePrize = async (prize: RoulettePrize) => {
    setSavingId(prize.id);
    try {
      const updated = await apiFetch(`/admin/roulette/prizes/${prize.id}`, {
        method: "PATCH",
        body: JSON.stringify(prize),
      });
      setPrizes((prev) => prev.map((p) => (p.id === prize.id ? updated : p)));
      showToast(`"${updated.label}" actualizado`);
    } catch (err: any) {
      showToast(err?.message || "Error al actualizar premio", "error");
    } finally {
      setSavingId(null);
    }
  };

  const handleCreatePrize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrize.label.trim()) return;
    try {
      const created = await apiFetch("/admin/roulette/prizes", {
        method: "POST",
        body: JSON.stringify(newPrize),
      });
      setPrizes((prev) => [...prev, created]);
      setNewPrize({ label: "", type: "POINTS", pointsValue: 50, rewardTitle: "", weight: 10 });
      showToast("Nuevo gajo agregado");
    } catch (err: any) {
      showToast(err?.message || "Error al crear premio", "error");
    }
  };

  const handleDeletePrize = async (id: string) => {
    if (!confirm("¿Eliminar este gajo de la ruleta?")) return;
    try {
      await apiFetch(`/admin/roulette/prizes/${id}`, { method: "DELETE" });
      setPrizes((prev) => prev.filter((p) => p.id !== id));
      showToast("Gajo eliminado");
    } catch (err: any) {
      showToast(err?.message || "Error al eliminar", "error");
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <div className="flex items-center gap-2 text-boston-gold text-xs font-black uppercase tracking-widest mb-1">
            <Dices className="w-4 h-4" /> Gamificación & Probabilidades
          </div>
          <h1 className="text-3xl font-black italic uppercase tracking-tighter text-white">Ruleta Boston 3D</h1>
          <p className="text-white/50 text-sm mt-1">
            Controlá los 8 gajos, premios y el peso de probabilidad de cada resultado.
          </p>
        </div>

        <div className="flex items-center gap-4 bg-white/5 border border-white/10 rounded-2xl px-5 py-3">
          <Sparkles className="w-5 h-5 text-boston-gold" />
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Tiradas Totales</p>
            <p className="text-xl font-black text-white">{totalSpins.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl border shadow-2xl ${
            toast.type === "success"
              ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-200"
              : "bg-red-950/90 border-red-500/40 text-red-200"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="text-sm font-bold">{toast.text}</span>
        </div>
      )}

      {/* Global Settings */}
      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-5 h-5 accent-amber-400 rounded"
            />
            <div>
              <span className="text-sm font-black uppercase tracking-wider text-white block">Ruleta Activa</span>
              <span className="text-xs text-white/40">Visible en la pantalla de inicio del socio</span>
            </div>
          </label>

          <div className="flex items-center gap-3 bg-black/40 border border-white/10 rounded-2xl px-4 py-2.5">
            <Clock className="w-4 h-4 text-boston-gold" />
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-white/40 block">Frecuencia (Días)</span>
              <input
                type="number"
                min={1}
                max={365}
                value={cooldownDays}
                onChange={(e) => setCooldownDays(Math.max(1, Number(e.target.value) || 1))}
                className="bg-transparent text-white font-black text-base w-20 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <button
          onClick={handleSaveSettings}
          disabled={savingSettings}
          className="px-6 py-3 rounded-xl bg-boston-gold text-black font-black uppercase text-xs tracking-widest hover:brightness-110 transition flex items-center gap-2 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {savingSettings ? "Guardando..." : "Guardar Reglas"}
        </button>
      </div>

      {/* Prizes List */}
      {loading ? (
        <div className="py-16 text-center text-white/40 text-sm uppercase tracking-widest font-bold">Cargando ruleta...</div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-black uppercase tracking-widest text-white/70">
              Premios y Probabilidades (los primeros 8 activos aparecen en la ruleta)
            </h2>
            <span className="text-xs font-bold text-boston-gold">Peso Total Activo: {totalActiveWeight}</span>
          </div>

          <div className="grid gap-4">
            {prizes.map((prize, idx) => {
              const chance =
                prize.isActive && totalActiveWeight > 0
                  ? ((Math.max(0, prize.weight) / totalActiveWeight) * 100).toFixed(1)
                  : "0.0";

              return (
                <div
                  key={prize.id}
                  className={`rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center ${
                    prize.isActive ? "bg-[#0d0d12] border-white/10" : "bg-black/40 border-white/5 opacity-60"
                  }`}
                >
                  <div className="md:col-span-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">
                      Gajo #{idx + 1} • Texto en Ruleta
                    </label>
                    <input
                      type="text"
                      value={prize.label}
                      onChange={(e) =>
                        setPrizes((prev) => prev.map((p) => (p.id === prize.id ? { ...p, label: e.target.value } : p)))
                      }
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-sm font-bold text-white"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">Tipo</label>
                    <select
                      value={prize.type}
                      onChange={(e) =>
                        setPrizes((prev) =>
                          prev.map((p) => (p.id === prize.id ? { ...p, type: e.target.value as any } : p))
                        )
                      }
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-sm font-bold text-white"
                    >
                      <option value="POINTS">Puntos</option>
                      <option value="REWARD">Cupón QR</option>
                      <option value="NONE">Sin premio</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    {prize.type === "POINTS" ? (
                      <>
                        <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">
                          Puntos a sumar
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={prize.pointsValue}
                          onChange={(e) =>
                            setPrizes((prev) =>
                              prev.map((p) => (p.id === prize.id ? { ...p, pointsValue: Number(e.target.value) || 0 } : p))
                            )
                          }
                          className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-sm font-bold text-white"
                        />
                      </>
                    ) : prize.type === "REWARD" ? (
                      <>
                        <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">
                          Título del Cupón QR
                        </label>
                        <input
                          type="text"
                          value={prize.rewardTitle || ""}
                          placeholder="Ej: Shot Gratis en Barra"
                          onChange={(e) =>
                            setPrizes((prev) =>
                              prev.map((p) => (p.id === prize.id ? { ...p, rewardTitle: e.target.value } : p))
                            )
                          }
                          className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-sm font-bold text-white"
                        />
                      </>
                    ) : (
                      <span className="text-xs text-white/30 italic">No otorga puntos ni QR</span>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">
                      Peso ({chance}%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={prize.weight}
                      onChange={(e) =>
                        setPrizes((prev) =>
                          prev.map((p) => (p.id === prize.id ? { ...p, weight: Math.max(0, Number(e.target.value) || 0) } : p))
                        )
                      }
                      className="w-full bg-black/50 border border-boston-gold/30 rounded-xl px-3 py-2 text-sm font-black text-boston-gold"
                    />
                  </div>

                  <div className="md:col-span-2 flex items-center justify-end gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-white/60 cursor-pointer mr-1">
                      <input
                        type="checkbox"
                        checked={prize.isActive}
                        onChange={(e) =>
                          setPrizes((prev) =>
                            prev.map((p) => (p.id === prize.id ? { ...p, isActive: e.target.checked } : p))
                          )
                        }
                        className="accent-amber-400"
                      />
                      Activo
                    </label>

                    <button
                      onClick={() => handleUpdatePrize(prize)}
                      disabled={savingId === prize.id}
                      className="p-2.5 rounded-xl bg-white/10 hover:bg-boston-gold hover:text-black text-white transition"
                      title="Guardar cambios"
                    >
                      <Save className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeletePrize(prize.id)}
                      className="p-2.5 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white transition"
                      title="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add New Prize */}
          <form
            onSubmit={handleCreatePrize}
            className="mt-6 bg-white/[0.02] border border-dashed border-white/15 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
          >
            <div className="md:col-span-3">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">Nuevo Gajo</label>
              <input
                type="text"
                placeholder="Ej: +150 PTS"
                value={newPrize.label}
                onChange={(e) => setNewPrize({ ...newPrize, label: e.target.value })}
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">Tipo</label>
              <select
                value={newPrize.type}
                onChange={(e) => setNewPrize({ ...newPrize, type: e.target.value as any })}
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
              >
                <option value="POINTS">Puntos</option>
                <option value="REWARD">Cupón QR</option>
                <option value="NONE">Sin premio</option>
              </select>
            </div>

            <div className="md:col-span-3">
              {newPrize.type === "POINTS" ? (
                <>
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">Puntos</label>
                  <input
                    type="number"
                    min={0}
                    value={newPrize.pointsValue}
                    onChange={(e) => setNewPrize({ ...newPrize, pointsValue: Number(e.target.value) || 0 })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </>
              ) : newPrize.type === "REWARD" ? (
                <>
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">Título QR</label>
                  <input
                    type="text"
                    placeholder="Ej: Trago Gratis"
                    value={newPrize.rewardTitle}
                    onChange={(e) => setNewPrize({ ...newPrize, rewardTitle: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </>
              ) : null}
            </div>

            <div className="md:col-span-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block mb-1">Peso</label>
              <input
                type="number"
                min={0}
                value={newPrize.weight}
                onChange={(e) => setNewPrize({ ...newPrize, weight: Number(e.target.value) || 0 })}
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-white text-black font-black uppercase text-xs tracking-wider hover:bg-boston-gold transition flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Agregar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
