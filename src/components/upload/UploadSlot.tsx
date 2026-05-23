"use client";

import { useRef } from "react";
import type { SheetSlot, ViewDirection } from "@/types/character";
import { useSheetStore } from "@/stores/sheetStore";

interface Props {
  slot: SheetSlot;
}

export default function UploadSlot({ slot }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { setSlotImage, setSlotLabel, clearSlot } = useSheetStore();

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    setSlotImage(slot.direction as ViewDirection, url);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="flex flex-col gap-1">
      <div
        className="w-36 h-36 border-2 border-dashed border-gray-600 rounded-lg flex items-center justify-center cursor-pointer relative overflow-hidden hover:border-violet-400 transition-colors"
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => !slot.imageUrl && fileInputRef.current?.click()}
      >
        {slot.imageUrl ? (
          <>
            <img
              src={slot.imageUrl}
              alt={slot.label}
              className="w-full h-full object-contain"
            />
            <button
              className="absolute top-1 right-1 bg-black/60 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center hover:bg-red-600 transition-colors"
              onClick={(e) => {
                e.stopPropagation();
                clearSlot(slot.direction as ViewDirection);
              }}
            >
              x
            </button>
          </>
        ) : (
          <span className="text-gray-500 text-xs text-center px-2">
            드롭 또는 클릭<br />Drop or Click
          </span>
        )}
      </div>

      <input
        type="text"
        value={slot.label}
        onChange={(e) => setSlotLabel(slot.direction as ViewDirection, e.target.value)}
        className="w-36 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-center text-white focus:outline-none focus:border-violet-400"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleChange}
      />
    </div>
  );
}
