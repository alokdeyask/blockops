import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  Map as MapIcon,
  RotateCcw,
  RotateCw,
  X,
  Zap,
} from 'lucide-react';
import {
  HUD_ELEMENT_IDS,
  HUD_ELEMENT_META,
  HudElementId,
  HudLayout,
  cloneDefaultHudLayout,
} from '../shared/hudLayout';

interface HudEditorModalProps {
  open: boolean;
  layout: HudLayout;
  onSave: (layout: HudLayout) => void;
  onCancel: () => void;
}

const ELEMENT_SIZE: Record<HudElementId, { w: number; h: number; round?: boolean }> = {
  primaryFire: { w: 72, h: 72, round: true },
  leftFire: { w: 46, h: 46, round: true },
  ads: { w: 48, h: 48, round: true },
  jump: { w: 44, h: 44, round: true },
  crouch: { w: 42, h: 42, round: true },
  reload: { w: 40, h: 40, round: true },
  dash: { w: 40, h: 40, round: true },
  dock: { w: 204, h: 46, round: false },
  minimap: { w: 84, h: 84, round: true },
};

function renderPreviewIcon(id: HudElementId) {
  switch (id) {
    case 'primaryFire':
    case 'leftFire':
      return <span className="text-[11px] font-black tracking-wider">{id === 'primaryFire' ? 'FIRE' : 'L-FIRE'}</span>;
    case 'ads':
      return <Crosshair className="h-5 w-5" />;
    case 'jump':
      return <ArrowUp className="h-5 w-5" />;
    case 'crouch':
      return <span className="text-[9px] font-black">CRCH</span>;
    case 'reload':
      return <RotateCw className="h-4 w-4" />;
    case 'dash':
      return <Zap className="h-4 w-4" />;
    case 'minimap':
      return (
        <div className="flex flex-col items-center gap-0.5">
          <MapIcon className="h-5 w-5" />
          <span className="text-[9px] font-bold">MAP</span>
        </div>
      );
    case 'dock':
      return <span className="text-[10px] font-black tracking-wider">HP • ARMOR • GUNS</span>;
  }
}

export const HudEditorModal: React.FC<HudEditorModalProps> = ({
  open,
  layout,
  onSave,
  onCancel,
}) => {
  const [draft, setDraft] = useState<HudLayout>(() => {
    const copy = {} as HudLayout;
    for (const id of HUD_ELEMENT_IDS) copy[id] = { ...layout[id] };
    return copy;
  });
  const [selectedId, setSelectedId] = useState<HudElementId>('primaryFire');
  const dragRef = useRef<{
    id: HudElementId;
    pointerId: number;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  if (!open) return null;

  const selected = draft[selectedId];

  const updateSelected = (patch: Partial<HudLayout[HudElementId]>) => {
    setDraft((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        ...patch,
      },
    }));
  };

  return (
    <div
      className="fixed inset-0 z-[70] overflow-hidden bg-slate-950/88 backdrop-blur-sm select-none touch-none"
      style={{
        backgroundImage:
          'linear-gradient(rgba(56,189,248,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.08) 1px, transparent 1px)',
        backgroundSize: '36px 36px',
      }}
    >
      {/* Floating Compact Top Toolbar */}
      <div className="pointer-events-auto fixed left-1/2 top-2 z-20 flex max-w-[96vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-cyan-400/40 bg-slate-900/95 px-3 py-1.5 text-xs text-slate-100 shadow-2xl">
        <span className="rounded-lg bg-cyan-500/20 px-2 py-0.5 text-[11px] font-black text-cyan-200">
          {HUD_ELEMENT_META[selectedId].shortLabel}
        </span>

        {/* Scale */}
        <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
          <span>Size</span>
          <input
            type="range"
            min={0.6}
            max={1.5}
            step={0.05}
            value={selected.scale}
            onChange={(e) => updateSelected({ scale: Number(e.target.value) })}
            className="w-16 accent-cyan-400"
          />
          <span className="w-7 text-right font-mono text-[10px] text-cyan-200">
            {selected.scale.toFixed(2)}
          </span>
        </label>

        {/* Opacity */}
        <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
          <span>Alpha</span>
          <input
            type="range"
            min={0.2}
            max={1.0}
            step={0.05}
            value={selected.opacity}
            onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
            className="w-16 accent-cyan-400"
          />
          <span className="w-7 text-right font-mono text-[10px] text-cyan-200">
            {Math.round(selected.opacity * 100)}%
          </span>
        </label>

        {/* Hide/Show */}
        <button
          type="button"
          onClick={() => updateSelected({ visible: !selected.visible })}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
            selected.visible
              ? 'border-slate-600 bg-slate-800 text-slate-200'
              : 'border-amber-400/60 bg-amber-500/20 text-amber-200'
          }`}
        >
          {selected.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {selected.visible ? 'Shown' : 'Hidden'}
        </button>

        <div className="h-4 w-px bg-slate-700" />

        <button
          type="button"
          onClick={() => setDraft(cloneDefaultHudLayout())}
          className="flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-300 hover:bg-slate-700"
        >
          <X className="h-3.5 w-3.5" />
          Cancel
        </button>

        <button
          type="button"
          onClick={() => onSave(draft)}
          className="flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1 text-[11px] font-black text-slate-950 hover:bg-cyan-400"
        >
          <Check className="h-3.5 w-3.5" />
          Save
        </button>
      </div>

      {/* Left-half floating joystick reference indicator */}
      <div
        className="pointer-events-none fixed flex items-center justify-center border border-dashed border-cyan-300/25 bg-cyan-500/5 text-[10px] font-bold tracking-wider text-cyan-200/50"
        style={{ left: 8, top: 96, width: '44%', bottom: 12, borderRadius: 16 }}
      >
        FLOATING JOYSTICK ZONE
      </div>

      {/* Draggable HUD Elements */}
      {HUD_ELEMENT_IDS.map((id) => {
        const cfg = draft[id];
        const size = ELEMENT_SIZE[id];
        const isSel = id === selectedId;
        return (
          <div
            key={id}
            onPointerDown={(e) => {
              e.stopPropagation();
              setSelectedId(id);
              dragRef.current = {
                id,
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                origXPct: cfg.xPct,
                origYPct: cfg.yPct,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = dragRef.current;
              if (!d || d.id !== id || d.pointerId !== e.pointerId) return;
              e.stopPropagation();
              const vw = Math.max(1, window.innerWidth);
              const vh = Math.max(1, window.innerHeight);
              const nextX = Math.max(4, Math.min(96, d.origXPct + ((e.clientX - d.startX) / vw) * 100));
              const nextY = Math.max(12, Math.min(95, d.origYPct + ((e.clientY - d.startY) / vh) * 100));
              setDraft((prev) => ({
                ...prev,
                [id]: { ...prev[id], xPct: nextX, yPct: nextY },
              }));
            }}
            onPointerUp={(e) => {
              if (dragRef.current?.pointerId === e.pointerId) {
                dragRef.current = null;
              }
            }}
            onPointerCancel={(e) => {
              if (dragRef.current?.pointerId === e.pointerId) {
                dragRef.current = null;
              }
            }}
            style={{
              left: `${cfg.xPct}%`,
              top: `${cfg.yPct}%`,
              width: size.w,
              height: size.h,
              opacity: cfg.visible ? cfg.opacity : 0.25,
              transform: `translate(-50%, -50%) scale(${cfg.scale})`,
              touchAction: 'none',
            }}
            className={`fixed flex cursor-grab items-center justify-center border-2 text-slate-100 shadow-lg active:cursor-grabbing ${
              size.round ? 'rounded-full' : 'rounded-xl'
            } ${
              isSel
                ? 'z-10 border-cyan-400 bg-cyan-500/30 shadow-[0_0_20px_rgba(34,211,238,0.45)]'
                : 'z-0 border-white/45 bg-slate-800/75'
            }`}
          >
            {renderPreviewIcon(id)}
          </div>
        );
      })}
    </div>
  );
};
