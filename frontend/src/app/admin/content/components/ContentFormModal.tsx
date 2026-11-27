import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  Image as ImageIcon,
  Loader2,
  PlayCircle,
  Plus,
  QrCode,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Ticket,
  Upload,
  Video,
  X,
  Zap,
} from "lucide-react";
import { ContentFormState, ContentItem, ContentTab } from "../types";

type ContentFormModalProps = {
  open: boolean;
  activeTab: ContentTab;
  editingItem: ContentItem | null;
  form: ContentFormState;
  eventsForLinking: ContentItem[];
  isSubmitting: boolean;
  isUploading: boolean;
  onClose: () => void;
  onChange: <K extends keyof ContentFormState>(field: K, value: ContentFormState[K]) => void;
  onUploadFile: (e: React.ChangeEvent<HTMLInputElement>, isSecondary?: boolean) => void;
  onSave: () => void;
};

export function ContentFormModal({
  open,
  activeTab,
  editingItem,
  form,
  eventsForLinking,
  isSubmitting,
  isUploading,
  onClose,
  onChange,
  onUploadFile,
  onSave,
}: ContentFormModalProps) {
  const activePrimaryUrl = form.mediaType === "IMAGE" ? form.imageUrl : form.videoUrl;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/95 backdrop-blur-md"
            onClick={onClose}
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="glass-panel w-full max-w-5xl p-10 rounded-[3rem] border border-white/10 relative z-10 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center mb-10">
              <div>
                <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter">
                  {editingItem ? 'Editar Contenido' : `Nuevo ${activeTab}`}
                </h2>
                <p className="text-boston-gold text-[10px] font-black uppercase tracking-widest mt-1">
                  Configuración Editorial
                </p>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full transition-all">
                <X className="w-6 h-6 text-white/40" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
              {/* Left Column: Basic Info */}
              <div className="space-y-6">
                <div>
                  <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 block">
                    Título
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => onChange('title', e.target.value)}
                    placeholder="Ej: ¡NOCHE DE BURGERS!"
                    className="w-full bg-black/50 text-white border border-white/10 rounded-2xl py-4 px-6 focus:border-boston-gold transition-all outline-none text-sm font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 block">
                    Descripción Corta
                  </label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => onChange('description', e.target.value)}
                    placeholder="Ej: Disfruta un 2x1 toda la noche"
                    className="w-full bg-black/50 text-white border border-white/10 rounded-2xl py-4 px-6 focus:border-boston-gold transition-all outline-none text-sm"
                  />
                </div>
                {activeTab === 'EVENTO' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 block">
                        Fecha
                      </label>
                      <input
                        type="datetime-local"
                        value={form.eventDate}
                        onChange={(e) => onChange('eventDate', e.target.value)}
                        className="w-full bg-black/50 text-white border border-white/10 rounded-2xl py-4 px-6 focus:border-boston-gold transition-all outline-none text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 block">
                        Lugar
                      </label>
                      <input
                        type="text"
                        value={form.location}
                        onChange={(e) => onChange('location', e.target.value)}
                        className="w-full bg-black/50 text-white border border-white/10 rounded-2xl py-4 px-6 focus:border-boston-gold transition-all outline-none text-sm"
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 block">
                    Tipo de Multimedia
                  </label>
                  <div className="flex gap-4">
                    <button
                      onClick={() => onChange('mediaType', 'IMAGE')}
                      className={`flex-1 py-4 rounded-2xl border flex items-center justify-center gap-3 font-black text-[10px] uppercase tracking-widest transition-all ${form.mediaType === "IMAGE" ? 'bg-boston-gold text-black border-boston-gold' : 'bg-white/5 text-white/40 border-white/10'}`}
                    >
                      <ImageIcon className="w-4 h-4" /> Imagen
                    </button>
                    <button
                      onClick={() => onChange('mediaType', 'VIDEO')}
                      className={`flex-1 py-4 rounded-2xl border flex items-center justify-center gap-3 font-black text-[10px] uppercase tracking-widest transition-all ${form.mediaType === "VIDEO" ? 'bg-boston-red text-white border-boston-red' : 'bg-white/5 text-white/40 border-white/10'}`}
                    >
                      <Video className="w-4 h-4" /> Video
                    </button>
                  </div>
                </div>
                <div className="space-y-4">
                  <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 block">
                    Multimedia Principal
                  </label>
                  <div className="relative group">
                    <label
                      className={`w-full border-2 border-dashed border-white/10 rounded-3xl py-12 flex flex-col items-center justify-center cursor-pointer hover:bg-white/5 transition-all relative overflow-hidden ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}
                    >
                      <input
                        type="file"
                        accept={form.mediaType === 'IMAGE' ? "image/*" : "video/mp4"}
                        className="hidden"
                        onChange={(e) => onUploadFile(e, false)}
                      />
                      {isUploading ? (
                        <Loader2 className="w-10 h-10 text-boston-gold animate-spin" />
                      ) : activePrimaryUrl ? (
                        <div className="flex flex-col items-center gap-2">
                          <Check className="w-8 h-8 text-green-500" />
                          <span className="text-[8px] text-white/30 truncate max-w-[200px]">{activePrimaryUrl}</span>
                        </div>
                      ) : (
                        <>
                          <Upload className="w-8 h-8 text-white/10 mb-2" />
                          <span className="text-[10px] font-black text-white/40 uppercase">Subir Archivo</span>
                        </>
                      )}
                    </label>
                    {activePrimaryUrl && (
                      <button
                        onClick={() => onChange(form.mediaType === 'IMAGE' ? 'imageUrl' : 'videoUrl', '')}
                        className="absolute top-2 right-2 p-2 bg-red-500/20 text-red-500 rounded-full hover:bg-red-500 hover:text-white transition-all z-20"
                        title="Eliminar Multimedia"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
                    <p className="text-[9px] text-white/40 font-black uppercase tracking-widest mb-2 flex items-center gap-2">
                      <Sparkles className="w-3 h-3 text-boston-gold" /> Tamaños Recomendados
                    </p>
                    <ul className="space-y-1">
                      <li className="text-[8px] text-white/20 uppercase font-bold">• Banners Hero: 1080x1920 (Vertical)</li>
                      <li className="text-[8px] text-white/20 uppercase font-bold">• Promos/Eventos: 1080x1350 (Vertical 4:5)</li>
                      <li className="text-[8px] text-white/20 uppercase font-bold">• Videos: MP4 • Máx 20MB</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Middle Column: Detailed Content */}
              <div className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em]">
                      Multimedia Secundaria (Interior)
                    </label>
                    <div className="flex bg-black/40 p-1 rounded-xl border border-white/5">
                      <button
                        onClick={() => onChange('secondaryMediaType', 'IMAGE')}
                        className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase transition-all ${form.secondaryMediaType === 'IMAGE' ? 'bg-white text-black' : 'text-white/40'}`}
                      >
                        Imagen
                      </button>
                      <button
                        onClick={() => onChange('secondaryMediaType', 'VIDEO')}
                        className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase transition-all ${form.secondaryMediaType === 'VIDEO' ? 'bg-white text-black' : 'text-white/40'}`}
                      >
                        Video
                      </button>
                    </div>
                  </div>
                  <div className="relative group">
                    <label
                      className={`w-full border-2 border-dashed border-white/10 rounded-3xl py-8 flex flex-col items-center justify-center cursor-pointer hover:bg-white/5 transition-all relative overflow-hidden ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}
                    >
                      <input
                        type="file"
                        accept={form.secondaryMediaType === 'IMAGE' ? "image/*" : "video/mp4"}
                        className="hidden"
                        onChange={(e) => onUploadFile(e, true)}
                      />
                      {isUploading ? (
                        <Loader2 className="w-8 h-8 text-boston-gold animate-spin" />
                      ) : form.secondaryImageUrl ? (
                        <div className="flex flex-col items-center gap-2">
                          <Check className="w-6 h-6 text-boston-gold" />
                          <span className="text-[7px] text-white/30 truncate max-w-[200px]">{form.secondaryImageUrl}</span>
                        </div>
                      ) : (
                        <>
                          {form.secondaryMediaType === 'IMAGE' ? (
                            <ImageIcon className="w-6 h-6 text-white/5 mb-2" />
                          ) : (
                            <PlayCircle className="w-6 h-6 text-white/5 mb-2" />
                          )}
                          <span className="text-[9px] font-black text-white/20 uppercase">
                            Subir {form.secondaryMediaType === 'IMAGE' ? 'Imagen' : 'Video'}
                          </span>
                        </>
                      )}
                    </label>
                    {form.secondaryImageUrl && (
                      <button
                        onClick={() => onChange('secondaryImageUrl', '')}
                        className="absolute top-2 right-2 p-1.5 bg-red-500/10 text-red-500/50 rounded-full hover:bg-red-500 hover:text-white transition-all z-20"
                        title="Eliminar Multimedia"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 block">
                    Contenido Detallado (Página Interior)
                  </label>
                  <textarea
                    value={form.content}
                    onChange={(e) => onChange('content', e.target.value)}
                    placeholder="Explica los detalles de la promo o evento..."
                    className="w-full bg-black/50 text-white border border-white/10 rounded-2xl py-4 px-6 focus:border-boston-gold transition-all outline-none text-sm min-h-[250px] resize-none leading-relaxed"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 block">
                      Texto del Botón
                    </label>
                    <input
                      type="text"
                      value={form.buttonText}
                      onChange={(e) => onChange('buttonText', e.target.value)}
                      className="w-full bg-black/50 text-white border border-white/10 rounded-2xl py-4 px-6 focus:border-boston-gold transition-all outline-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-white/40 uppercase font-black tracking-[0.2em] mb-3 block">
                      Link Externo (Opcional)
                    </label>
                    <input
                      type="text"
                      value={form.externalLink}
                      onChange={(e) => onChange('externalLink', e.target.value)}
                      placeholder="https://..."
                      className="w-full bg-black/50 text-white border border-white/10 rounded-2xl py-4 px-6 focus:border-boston-gold transition-all outline-none text-sm"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                  <div className="flex items-center gap-3">
                    <Ticket className="w-5 h-5 text-boston-gold" />
                    <div>
                      <p className="text-white font-black text-[10px] uppercase tracking-widest">Restricción +18</p>
                      <p className="text-[8px] text-white/30 uppercase">¿Solo adultos?</p>
                    </div>
                  </div>
                  <button
                    onClick={() => onChange('isAdultOnly', !form.isAdultOnly)}
                    className={`w-12 h-6 rounded-full relative transition-all ${form.isAdultOnly ? 'bg-boston-red' : 'bg-white/10'}`}
                  >
                    <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${form.isAdultOnly ? 'right-1' : 'left-1'}`} />
                  </button>
                </div>
              </div>

              {/* Right Column: Redemption Logic */}
              <div className="space-y-6">
                <div
                  className={`p-6 rounded-[2rem] border transition-all ${form.isRedeemable ? 'bg-boston-gold/5 border-boston-gold/20 shadow-lg shadow-boston-gold/5' : 'bg-white/5 border-white/5 opacity-40'}`}
                >
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <QrCode className={`w-6 h-6 ${form.isRedeemable ? 'text-boston-gold' : 'text-white/20'}`} />
                      <div>
                        <h3 className="text-white font-black text-[11px] uppercase tracking-widest italic">
                          Sistema de Canje
                        </h3>
                        <p className="text-[8px] text-white/30 uppercase font-bold">Activar código QR único</p>
                      </div>
                    </div>
                    <button
                      onClick={() => onChange('isRedeemable', !form.isRedeemable)}
                      className={`w-14 h-7 rounded-full relative transition-all ${form.isRedeemable ? 'bg-boston-gold' : 'bg-white/10'}`}
                    >
                      <div className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${form.isRedeemable ? 'right-1' : 'left-1'}`} />
                    </button>
                  </div>

                  {form.isRedeemable && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                      <div>
                        <label className="text-[9px] text-white/40 uppercase font-black tracking-widest mb-3 block">
                          Política de Redención
                        </label>
                        <div className="grid grid-cols-1 gap-2">
                          {[
                            { id: 'ONCE_TOTAL', label: 'Una sola vez', icon: ShieldCheck },
                            { id: 'ONCE_PER_NIGHT', label: 'Una vez por noche', icon: RefreshCcw },
                            { id: 'UNLIMITED', label: 'Ilimitado', icon: Zap },
                          ].map((policy) => (
                            <button
                              key={policy.id}
                              onClick={() => onChange('redemptionPolicy', policy.id)}
                              className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${form.redemptionPolicy === policy.id ? 'bg-white text-black border-white' : 'bg-black/20 text-white/40 border-white/5 hover:border-white/20'}`}
                            >
                              <policy.icon className="w-4 h-4" />
                              <span className="text-[9px] font-black uppercase tracking-widest">{policy.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="text-[9px] text-white/40 uppercase font-black tracking-widest mb-3 block">
                          Tipo de Beneficio
                        </label>
                        <select
                          value={form.benefitType}
                          onChange={(e) => onChange('benefitType', e.target.value)}
                          className="w-full bg-black/50 text-white border border-white/10 rounded-xl py-3 px-4 focus:border-boston-gold outline-none text-[10px] font-black uppercase tracking-widest"
                        >
                          <option value="TWO_FOR_ONE">2x1 (Double)</option>
                          <option value="PERCENTAGE">% de Descuento</option>
                          <option value="FIXED">Monto Fijo ($)</option>
                          <option value="FREE">Gratis / Consumición</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[9px] text-white/40 uppercase font-black tracking-widest mb-3 block">
                          Valor del Beneficio
                        </label>
                        <input
                          type="text"
                          value={form.benefitValue}
                          onChange={(e) => onChange('benefitValue', e.target.value)}
                          placeholder="Ej: 2x1 en Gin, 20%, Fernet Gratis..."
                          className="w-full bg-black/50 text-white border border-white/10 rounded-xl py-3 px-4 focus:border-boston-gold outline-none text-[10px] font-bold uppercase"
                        />
                      </div>
                    </motion.div>
                  )}
                </div>

                <div className="mt-4 p-6 bg-white/5 rounded-[2rem] border border-white/5">
                  <label className="text-[9px] text-white/40 uppercase font-black tracking-widest mb-4 block">
                    Vincular con Evento (Opcional)
                  </label>
                  <div className="relative">
                    <select
                      value={form.linkedEventId}
                      onChange={(e) => onChange('linkedEventId', e.target.value)}
                      className="w-full bg-black/50 text-white border border-white/10 rounded-xl py-4 px-5 focus:border-boston-gold outline-none text-[10px] font-black uppercase tracking-widest appearance-none transition-all cursor-pointer"
                    >
                      <option value="">Ninguno</option>
                      {eventsForLinking.map((ev) => (
                        <option key={ev.id} value={ev.id}>{ev.title}</option>
                      ))}
                    </select>
                    <div className="absolute inset-y-0 right-5 flex items-center pointer-events-none text-white/20">
                      <Plus className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                <button
                  onClick={onSave}
                  disabled={isSubmitting || isUploading}
                  className="w-full bg-boston-gold text-black py-6 rounded-[2rem] font-black uppercase text-[11px] tracking-[0.2em] shadow-xl shadow-boston-gold/20 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 mt-4"
                >
                  {isSubmitting ? "Guardando..." : editingItem ? 'Guardar Cambios' : 'Crear Publicación'}
                </button>

                <p className="text-[8px] text-white/20 font-medium text-center uppercase tracking-widest leading-relaxed px-4">
                  Al activar el canje, los usuarios verán un botón para generar un código QR único que el staff deberá escanear.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
