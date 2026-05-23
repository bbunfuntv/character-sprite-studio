"use client";

import { useRef } from "react";
import { usePartsStore } from "@/stores/partsStore";
import type { Part } from "@/types/character";

interface Props {
  part: Part;
}

export default function PartUploadSlot({ part }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { setPartImage, selectPart, clearPart, selectedId } = usePartsStore();
  const isSelected = selectedId === part.id;

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    setPartImage(part.id, url);
  };

  return (
    <div
      className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
        isSelected ? "bg-violet-900/40 border border-violet-500" : "hover:bg-gray-800 border border-transparent"
      }`}
      onClick={() => selectPart(isSelected ? null : part.id)}
    >
      {/* Thumbnail */}
      <div
        className="w-10 h-10 rounded border border-gray-700 flex items-center justify-center shrink-0 overflow-hidden bg-gray-900"
        onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
        onDragOver={(e) => e.preventDefault()}
        onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
      >
        {part.imageUrl ? (
          <img src={part.imageUrl} alt={part.name} className="w-full h-full object-contain" />
        ) : (
          <span className="text-gray-600 text-lg">+</span>
        )}
      </div>

      {/* Label + status */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white">{part.name}</p>
        <p className="text-xs text-gray-500 truncate">
          {part.imageUrl ? "업로드됨" : "이미지 없음"}
        </p>
      </div>

      {/* Clear button */}
      {part.imageUrl && (
        <button
          className="text-gray-600 hover:text-red-400 text-xs px-1"
          onClick={(e) => { e.stopPropagation(); clearPart(part.id); }}
        >
          ✕
        </button>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
      />
    </div>
  );
}
