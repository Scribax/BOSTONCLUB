import { Image as ImageIcon, Smartphone } from "lucide-react";
import { ContentItem, ContentTab } from "../types";

type MobilePreviewProps = {
  activeTab: ContentTab;
  items: ContentItem[];
  loginVideoUrl?: string | null;
  getFullUrl: (url: string | undefined | null) => string;
};

export function MobilePreview({
  activeTab,
  items,
  loginVideoUrl,
  getFullUrl,
}: MobilePreviewProps) {
  const firstBanner = items.find((i) => i.type === 'BANNER');

  return (
    <div className="w-full lg:w-96 space-y-6">
      <div className="glass-panel p-8 rounded-[2.5rem] border border-white/5 shadow-2xl sticky top-8">
        <h3 className="text-white font-black tracking-widest uppercase text-[10px] italic mb-6 flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-boston-gold" /> Vista Previa App
        </h3>

        <div className="aspect-[9/19] w-full bg-[#050505] rounded-[3rem] border-[8px] border-[#1a1a1a] overflow-hidden relative shadow-2xl">
          <div className="absolute top-0 w-full h-full">
            {activeTab === 'GLOBAL' ? (
              <div className="w-full h-full relative">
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
                  <div className="w-full h-full bg-zinc-900" />
                )}
                <div className="absolute inset-0 bg-black/20 flex flex-col items-center justify-center p-8">
                  <div className="w-16 h-16 bg-white/10 rounded-2xl mb-4" />
                  <div className="h-6 w-32 bg-white/20 rounded-full mb-2" />
                  <div className="h-4 w-40 bg-white/5 rounded-full" />
                  <div className="mt-auto w-full h-12 bg-boston-red rounded-xl" />
                </div>
              </div>
            ) : (
              <>
                <div
                  className={`w-full ${activeTab === 'BANNER' ? 'h-[60%] border-2 border-boston-gold/50' : 'h-[60%] bg-zinc-900'} flex items-center justify-center relative`}
                >
                  {firstBanner?.imageUrl ? (
                    <img
                      src={getFullUrl(firstBanner.imageUrl)}
                      alt={firstBanner.title}
                      className="w-full h-full object-cover opacity-60"
                    />
                  ) : (
                    <div className="items-center flex flex-col gap-2 opacity-10">
                      <ImageIcon className="w-10 h-10" />
                      <span className="text-[6px] font-black uppercase tracking-widest">Main Hero</span>
                    </div>
                  )}
                  <div className="absolute bottom-8 left-4">
                    <div className="bg-white px-2 py-0.5 rounded-sm mb-1 self-start">
                      <span className="text-black font-black text-[7px] uppercase italic">¡HOLA!</span>
                    </div>
                    <div className="h-3 w-24 bg-white/20 rounded-full mb-1" />
                  </div>
                </div>

                <div className="p-4 bg-[#050505]">
                  <div className="h-14 w-full bg-boston-red/5 border border-white/5 rounded-[1.5rem] mb-4" />

                  <div className={`flex gap-2 p-2 rounded-xl mb-4 ${activeTab === 'EVENTO' ? 'border border-boston-gold/50' : ''}`}>
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-10 flex-1 bg-white/5 rounded-lg" />
                    ))}
                  </div>

                  <div className={`p-2 rounded-xl ${activeTab === 'PROMO' ? 'border border-boston-gold/50' : ''}`}>
                    <div className="h-2 w-16 bg-white/10 rounded mb-2" />
                    <div className="flex gap-2">
                      <div className="h-20 w-[80%] bg-[#0c0c0c] border border-white/5 rounded-2xl p-2 flex-row flex">
                        <div className="flex-1 justify-center flex flex-col gap-1">
                          <div className="h-3 w-8 bg-white/20 rounded" />
                          <div className="h-2 w-12 bg-white/5 rounded" />
                        </div>
                        <div className="w-12 h-full bg-white/5 rounded-lg" />
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
