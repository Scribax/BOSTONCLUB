import { Bell, Check, Eye, GripVertical, Image as ImageIcon, QrCode, Trash2 } from "lucide-react";
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ContentItem, ContentTab } from "../types";

type SortableContentItemProps = {
  item: ContentItem;
  activeTab: ContentTab;
  getFullUrl: (url: string | undefined | null) => string;
  openEdit: (item: ContentItem) => void;
  handleDelete: (id: string) => void;
  handleNotify: (id: string) => void;
};

export function SortableContentItem({
  item,
  activeTab,
  getFullUrl,
  openEdit,
  handleDelete,
  handleNotify,
}: SortableContentItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-white/[0.02] border border-white/5 p-4 rounded-3xl flex items-center gap-5 group hover:bg-white/5 transition-all ${!item.isActive ? 'opacity-60 border-red-500/10' : ''}`}
    >
      {activeTab !== 'EVENTO' && (
        <div
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing p-1 text-white/10 hover:text-white/40 transition-colors"
        >
          <GripVertical className="w-4 h-4" />
        </div>
      )}

      <div className="w-24 h-24 bg-black rounded-2xl overflow-hidden border border-white/10 flex items-center justify-center">
        {item.imageUrl ? (
          <img
            src={getFullUrl(item.imageUrl)}
            alt={item.title}
            className={`w-full h-full object-cover ${!item.isActive ? 'grayscale' : 'opacity-60'}`}
          />
        ) : (
          <ImageIcon className="w-6 h-6 text-white/10" />
        )}
      </div>

      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <h3 className={`font-black text-sm uppercase italic tracking-tighter ${!item.isActive ? 'text-white/40' : 'text-white'}`}>
            {item.title}
          </h3>
          {item.isActive ? (
            <Check className="w-3 h-3 text-green-500" />
          ) : (
            <span className="text-[7px] bg-red-500/20 text-red-500 px-1.5 py-0.5 rounded-full font-black uppercase tracking-tighter">
              DESACTIVADO
            </span>
          )}
          {item.isRedeemable && (
            <QrCode className={`w-3 h-3 ${!item.isActive ? 'text-boston-gold/30' : 'text-boston-gold'}`} />
          )}
        </div>
        <p className="text-white/30 text-[9px] font-bold uppercase tracking-widest line-clamp-1">
          {item.description}
        </p>
        <div className="flex items-center gap-3 mt-3">
          {activeTab === 'EVENTO' && (
            <span className="bg-white/5 px-2 py-1 rounded text-[8px] text-white/50 font-black uppercase">
              {item.eventDate ? new Date(item.eventDate).toLocaleDateString() : 'Sin Fecha'}
            </span>
          )}
          <span className={`text-[8px] font-black px-2 py-1 rounded uppercase ${item.mediaType === 'VIDEO' ? 'bg-boston-red text-white' : 'bg-white/10 text-white/40'}`}>
            {item.mediaType}
          </span>
          {item.isRedeemable && (
            <span className="bg-boston-gold/10 text-boston-gold px-2 py-1 rounded text-[8px] font-black uppercase">
              REDEEMABLE
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => handleNotify(item.id)}
          className="w-9 h-9 bg-white/5 rounded-xl flex items-center justify-center text-white/30 hover:text-boston-gold transition-all"
          title="Enviar notificación"
        >
          <Bell className="w-4 h-4" />
        </button>
        <button
          onClick={() => openEdit(item)}
          className="w-9 h-9 bg-white/5 rounded-xl flex items-center justify-center text-white/30 hover:text-white transition-all"
          title="Editar"
        >
          <Eye className="w-4 h-4" />
        </button>
        <button
          onClick={() => handleDelete(item.id)}
          className="w-9 h-9 bg-boston-red/5 rounded-xl flex items-center justify-center text-boston-red/40 hover:text-boston-red transition-all"
          title="Eliminar"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
