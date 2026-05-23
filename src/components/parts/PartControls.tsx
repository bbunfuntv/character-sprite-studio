"use client";

import { usePartsStore } from "@/stores/partsStore";

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-400 w-16 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-violet-500"
      />
      <span className="text-xs text-gray-300 w-10 text-right tabular-nums">{value}</span>
    </div>
  );
}

export default function PartControls() {
  const { parts, selectedId, setPartTransform, setPartZIndex } = usePartsStore();
  const part = parts.find((p) => p.id === selectedId);

  if (!part) {
    return (
      <p className="text-xs text-gray-600 italic">파츠를 선택하면 조정 가능합니다.</p>
    );
  }

  const update = (patch: Parameters<typeof setPartTransform>[1]) =>
    setPartTransform(part.id, patch);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-violet-400 font-semibold uppercase tracking-widest">
        {part.name}
      </p>
      <SliderRow label="X" value={part.x} min={-200} max={200} onChange={(v) => update({ x: v })} />
      <SliderRow label="Y" value={part.y} min={-200} max={200} onChange={(v) => update({ y: v })} />
      <SliderRow label="회전 Rot" value={part.rotation} min={-180} max={180} onChange={(v) => update({ rotation: v })} />
      <SliderRow label="크기 Scale" value={part.scale} min={0.1} max={3} step={0.05} onChange={(v) => update({ scale: v })} />
      <SliderRow
        label="레이어 Z"
        value={part.zIndex}
        min={1}
        max={10}
        onChange={(v) => setPartZIndex(part.id, v)}
      />
    </div>
  );
}
