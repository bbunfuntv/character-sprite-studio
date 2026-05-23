import { create } from "zustand";
import type { SheetSlot, ViewDirection } from "@/types/character";

const DEFAULT_SLOTS: SheetSlot[] = [
  { direction: "front", label: "정면 Front", imageUrl: null },
  { direction: "back",  label: "후면 Back",  imageUrl: null },
  { direction: "left",  label: "좌 Left",    imageUrl: null },
  { direction: "right", label: "우 Right",   imageUrl: null },
  { direction: "top",   label: "상단 Top",   imageUrl: null },
];

interface SheetStore {
  slots: SheetSlot[];
  sheetTitle: string;
  setSlotImage: (direction: ViewDirection, imageUrl: string) => void;
  setSlotLabel: (direction: ViewDirection, label: string) => void;
  setSheetTitle: (title: string) => void;
  clearSlot: (direction: ViewDirection) => void;
}

export const useSheetStore = create<SheetStore>((set) => ({
  slots: DEFAULT_SLOTS,
  sheetTitle: "Character Sheet",

  setSlotImage: (direction, imageUrl) =>
    set((state) => ({
      slots: state.slots.map((s) =>
        s.direction === direction ? { ...s, imageUrl } : s
      ),
    })),

  setSlotLabel: (direction, label) =>
    set((state) => ({
      slots: state.slots.map((s) =>
        s.direction === direction ? { ...s, label } : s
      ),
    })),

  setSheetTitle: (title) => set({ sheetTitle: title }),

  clearSlot: (direction) =>
    set((state) => ({
      slots: state.slots.map((s) =>
        s.direction === direction ? { ...s, imageUrl: null } : s
      ),
    })),
}));
