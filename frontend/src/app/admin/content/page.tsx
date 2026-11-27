"use client";

import { useState, useEffect } from "react";
import {
  Layout,
  Calendar,
  Tag,
  Plus,
  Loader2,
  Sparkles,
  Eye,
  LogIn,
} from "lucide-react";
import { apiFetch, API_URL, getAuthToken } from "@/lib/api";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  ContentFormState,
  ContentItem,
  ContentTab,
  createInitialFormState,
} from "./types";
import { SortableContentItem } from "./components/SortableContentItem";
import { MobilePreview } from "./components/MobilePreview";
import { LoginVideoPanel } from "./components/LoginVideoPanel";
import { ContentFormModal } from "./components/ContentFormModal";

const TABS: { id: ContentTab; label: string; icon: typeof Layout }[] = [
  { id: 'BANNER', label: 'Banners Hero', icon: Layout },
  { id: 'EVENTO', label: 'Agenda VIP', icon: Calendar },
  { id: 'PROMO', label: 'Promos Cards', icon: Tag },
  { id: 'POPUP', label: 'Splash Popups', icon: Sparkles },
  { id: 'GLOBAL', label: 'Fondo Login', icon: LogIn },
];

export default function AppContentManager() {
  const [activeTab, setActiveTab] = useState<ContentTab>('BANNER');
  const [items, setItems] = useState<ContentItem[]>([]);
  const [globalSettings, setGlobalSettings] = useState<{ loginVideoUrl?: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [form, setForm] = useState<ContentFormState>(() => createInitialFormState('BANNER'));

  useEffect(() => {
    fetchContent();
    fetchGlobalSettings();
  }, []);

  const fetchContent = async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/events");
      const normalized = data.map((item: any) => ({
        ...item,
        type: item.type === 'EVENT' ? 'EVENTO' : item.type,
      }));
      setItems(normalized);
    } catch (err) {
      console.error("Error fetching content", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchGlobalSettings = async () => {
    try {
      const data = await apiFetch("/settings");
      setGlobalSettings(data);
    } catch (err) {
      console.error("Error fetching settings", err);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const filteredItems = items
    .filter((item) => {
      const matchesTab = item.type === activeTab;
      return showInactive ? matchesTab : matchesTab && item.isActive;
    })
    .sort((a, b) => {
      if (activeTab === 'EVENTO') {
        return new Date(a.eventDate || '').getTime() - new Date(b.eventDate || '').getTime();
      }
      return a.order - b.order;
    });

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = filteredItems.findIndex((item) => item.id === active.id);
    const newIndex = filteredItems.findIndex((item) => item.id === over.id);
    const newFilteredItems = arrayMove(filteredItems, oldIndex, newIndex);

    setItems(
      items.map((item) => {
        const foundIndex = newFilteredItems.findIndex((ni) => ni.id === item.id);
        return foundIndex !== -1 ? { ...item, order: foundIndex } : item;
      })
    );

    try {
      const orders = newFilteredItems.map((item, index) => ({ id: item.id, order: index }));
      await apiFetch("/events/reorder", {
        method: "PATCH",
        body: JSON.stringify({ orders }),
      });
    } catch (err) {
      console.error("Error reordering", err);
      fetchContent();
    }
  };

  const handleFormChange = <K extends keyof ContentFormState>(
    field: K,
    value: ContentFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    isGlobal: boolean = false,
    isSecondary: boolean = false
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    const isGlobalUpload = isGlobal && activeTab === 'GLOBAL';
    formData.append(isGlobalUpload ? "video" : "file", file);

    try {
      const token = getAuthToken();
      const endpoint = isGlobalUpload
        ? `${API_URL}/settings/upload-video`
        : `${API_URL}/media/upload`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!response.ok) throw new Error("Upload failed");
      const data = await response.json();

      if (isGlobalUpload) {
        setGlobalSettings((prev) => ({ ...prev, loginVideoUrl: data.url }));
        alert("¡Video de Login cargado!");
      } else if (isSecondary) {
        handleFormChange('secondaryImageUrl', data.url);
      } else if (form.mediaType === "IMAGE") {
        handleFormChange('imageUrl', data.url);
      } else {
        handleFormChange('videoUrl', data.url);
      }
    } catch {
      alert("Error al subir archivo");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveGlobal = async () => {
    setIsSubmitting(true);
    try {
      await apiFetch("/settings", {
        method: "POST",
        body: JSON.stringify(globalSettings),
      });
      alert("¡Video de Login guardado con éxito!");
    } catch {
      alert("Error al guardar");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.description.trim()) {
      return alert("Título y descripción son obligatorios");
    }

    setIsSubmitting(true);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      details: form.details,
      location: form.location,
      eventDate: form.eventDate ? new Date(form.eventDate).toISOString() : null,
      benefits: form.benefits,
      mediaType: form.mediaType,
      imageUrl: form.mediaType === "IMAGE" ? form.imageUrl || null : null,
      videoUrl: form.mediaType === "VIDEO" ? form.videoUrl || null : null,
      type: activeTab,
      buttonText: form.buttonText,
      externalLink: form.externalLink,
      isAdultOnly: form.isAdultOnly,
      content: form.content,
      gallery: JSON.stringify(form.gallery),
      isActive: true,
      order: editingItem ? editingItem.order : items.filter((i) => i.type === activeTab).length,
      isRedeemable: form.isRedeemable,
      redemptionPolicy: form.redemptionPolicy,
      benefitType: form.isRedeemable ? form.benefitType : null,
      benefitValue: form.isRedeemable ? form.benefitValue : null,
      secondaryImageUrl: form.secondaryImageUrl || null,
      secondaryMediaType: form.secondaryMediaType,
      linkedEventId: form.linkedEventId || null,
    };

    try {
      if (editingItem) {
        await apiFetch(`/events/${editingItem.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/events", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setShowModal(false);
      resetForm();
      fetchContent();
    } catch {
      alert("Error al guardar contenido");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Seguro que deseas eliminar este elemento?")) return;
    try {
      await apiFetch(`/events/${id}`, { method: "DELETE" });
      fetchContent();
    } catch {
      alert("Error al eliminar");
    }
  };

  const handleNotify = async (id: string) => {
    if (!confirm("¿Enviar notificación push a todos los usuarios?")) return;
    try {
      await apiFetch(`/events/${id}/notify`, { method: "POST" });
      alert("¡Notificación enviada!");
    } catch {
      alert("Error al enviar notificación");
    }
  };

  const resetForm = () => {
    setEditingItem(null);
    setForm(createInitialFormState(activeTab));
  };

  const openEdit = (item: ContentItem) => {
    let parsedGallery: string[] = [];
    try {
      parsedGallery = item.gallery ? JSON.parse(item.gallery) : [];
    } catch {
      parsedGallery = [];
    }

    setEditingItem(item);
    setForm({
      title: item.title,
      description: item.description,
      details: item.details || "",
      location: item.location || "Boston Club",
      eventDate: item.eventDate ? new Date(item.eventDate).toISOString().slice(0, 16) : "",
      benefits: item.benefits || "",
      mediaType: item.mediaType,
      imageUrl: item.imageUrl || "",
      videoUrl: item.videoUrl || "",
      buttonText: item.buttonText || "RESERVAR MESA",
      externalLink: item.externalLink || "",
      isAdultOnly: item.isAdultOnly,
      content: item.content || "",
      gallery: parsedGallery,
      isRedeemable: item.isRedeemable,
      redemptionPolicy: item.redemptionPolicy || "ONCE_TOTAL",
      benefitType: item.benefitType || "TWO_FOR_ONE",
      benefitValue: item.benefitValue || "",
      secondaryImageUrl: item.secondaryImageUrl || "",
      secondaryMediaType: item.secondaryMediaType || "IMAGE",
      linkedEventId: item.linkedEventId || "",
    });
    setShowModal(true);
  };

  const getFullUrl = (url: string | undefined | null) => {
    if (!url) return "";
    if (url.startsWith('http')) return url;
    return `${API_URL.replace('/api', '')}${url}`;
  };

  const sectionHeading =
    activeTab === 'BANNER'
      ? 'Banners Superiores'
      : activeTab === 'EVENTO'
        ? 'Próximos Eventos'
        : activeTab === 'POPUP'
          ? 'Popups de Inicio'
          : 'Tarjetas de Promoción';

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      <div className="flex-1 space-y-8">
        <header>
          <h1 className="text-3xl font-black text-white tracking-widest uppercase italic">Gestión de App</h1>
          <p className="text-white/40 text-sm mt-2 font-bold uppercase tracking-wider">Control Editorial y Visual</p>
        </header>

        <div className="flex bg-white/5 p-1.5 rounded-2xl border border-white/5 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-3 py-3 px-6 rounded-xl font-black text-[9px] min-w-fit uppercase tracking-widest transition-all ${activeTab === tab.id ? 'bg-boston-gold text-black shadow-lg shadow-boston-gold/20' : 'text-white/40 hover:text-white'}`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="glass-panel p-8 rounded-[2.5rem] border border-white/5 min-h-[600px]">
          {activeTab === 'GLOBAL' ? (
            <LoginVideoPanel
              loginVideoUrl={globalSettings?.loginVideoUrl}
              isUploading={isUploading}
              isSubmitting={isSubmitting}
              getFullUrl={getFullUrl}
              onUpload={(e) => handleFileUpload(e, true)}
              onSave={handleSaveGlobal}
            />
          ) : (
            <>
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-white font-black tracking-widest uppercase text-base italic">
                  {sectionHeading}
                </h2>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setShowInactive(!showInactive)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${showInactive ? 'bg-white/10 text-white' : 'bg-transparent text-white/30 border border-white/10 hover:text-white'}`}
                  >
                    <Eye className={`w-4 h-4 ${showInactive ? '' : 'opacity-50'}`} />
                    {showInactive ? "Ocultar Ocultos" : "Ver Desactivados"}
                  </button>
                  <button
                    onClick={() => { resetForm(); setShowModal(true); }}
                    className="bg-boston-red text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest hover:brightness-110 transition-all shadow-lg shadow-boston-red/20"
                  >
                    <Plus className="w-4 h-4 inline mr-2" /> Nuevo {activeTab}
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="flex flex-col items-center justify-center py-32 opacity-20">
                  <Loader2 className="w-12 h-12 animate-spin mb-4" />
                  <span className="font-black uppercase text-[10px] tracking-[0.3em]">Cargando Contenido...</span>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="py-32 text-center border-2 border-dashed border-white/5 rounded-[2rem]">
                  <Sparkles className="w-12 h-12 text-white/5 mx-auto mb-4" />
                  <p className="text-white/20 uppercase font-black text-[10px] tracking-widest">
                    No hay {activeTab} configurados
                  </p>
                </div>
              ) : (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext
                    items={filteredItems.map((i) => i.id)}
                    strategy={verticalListSortingStrategy}
                    disabled={activeTab === 'EVENTO'}
                  >
                    <div className="space-y-4">
                      {filteredItems.map((item) => (
                        <SortableContentItem
                          key={item.id}
                          item={item}
                          activeTab={activeTab}
                          getFullUrl={getFullUrl}
                          openEdit={openEdit}
                          handleDelete={handleDelete}
                          handleNotify={handleNotify}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </>
          )}
        </div>
      </div>

      <MobilePreview
        activeTab={activeTab}
        items={items}
        loginVideoUrl={globalSettings?.loginVideoUrl}
        getFullUrl={getFullUrl}
      />

      <ContentFormModal
        open={showModal}
        activeTab={activeTab}
        editingItem={editingItem}
        form={form}
        eventsForLinking={items.filter((i) => i.type === 'EVENT' || i.type === 'EVENTO')}
        isSubmitting={isSubmitting}
        isUploading={isUploading}
        onClose={() => setShowModal(false)}
        onChange={handleFormChange}
        onUploadFile={(e, isSecondary) => handleFileUpload(e, false, isSecondary)}
        onSave={handleSave}
      />
    </div>
  );
}
