import React from "react";
import { Image as ImageIcon, Loader2, Save, Upload, Video } from "lucide-react";

type LoginVideoPanelProps = {
  loginVideoUrl?: string | null;
  isUploading: boolean;
  isSubmitting: boolean;
  getFullUrl: (url: string | undefined | null) => string;
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSave: () => void;
};

export function LoginVideoPanel({
  loginVideoUrl,
  isUploading,
  isSubmitting,
  getFullUrl,
  onUpload,
  onSave,
}: LoginVideoPanelProps) {
  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <h2 className="text-white font-black tracking-widest uppercase text-base italic">
          Video de Fondo (Login)
        </h2>
        <button
          onClick={onSave}
          disabled={isSubmitting}
          className="bg-boston-gold text-black px-8 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-boston-gold/20 flex items-center gap-2"
        >
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Guardar Cambios
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <div className="space-y-6">
          <p className="text-white/40 text-xs leading-relaxed">
            Este video se reproduce en bucle en la pantalla de inicio de la App. Da la primera impresión a los socios antes de entrar.
          </p>

          <label
            className={`w-full border-2 border-dashed border-white/10 rounded-3xl py-20 flex flex-col items-center justify-center cursor-pointer hover:bg-white/5 transition-all relative overflow-hidden ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}
          >
            <input type="file" accept="video/mp4" className="hidden" onChange={onUpload} />
            {isUploading ? (
              <Loader2 className="w-10 h-10 text-boston-gold animate-spin" />
            ) : loginVideoUrl ? (
              <div className="flex flex-col items-center gap-4">
                <Video className="w-12 h-12 text-green-500" />
                <span className="text-[10px] font-black text-white/60 uppercase">¡Video Cargado!</span>
                <span className="text-[8px] text-white/20 uppercase tracking-widest">Click para cambiar</span>
              </div>
            ) : (
              <>
                <Upload className="w-10 h-10 text-white/5 mb-4" />
                <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">Subir Video MP4</span>
              </>
            )}
          </label>
          <p className="text-center text-[9px] text-white/20 font-black uppercase tracking-[0.2em]">
            Recomendado: 1080x1920 (Vertical) • Máx 20MB
          </p>
        </div>

        <div className="bg-black rounded-[2rem] border border-white/5 overflow-hidden aspect-[9/16] relative shadow-2xl">
          {loginVideoUrl ? (
            <video
              src={getFullUrl(loginVideoUrl)}
              className="w-full h-full object-cover"
              autoPlay
              loop
              muted
              playsInline
            />
          ) : (
            <div className="flex items-center justify-center h-full opacity-10">
              <ImageIcon className="w-12 h-12" />
            </div>
          )}
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <span className="text-[10px] font-black text-white/20 uppercase tracking-[0.5em] border border-white/10 px-6 py-2 rounded-full">
              PREVIEW LOGIN
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
