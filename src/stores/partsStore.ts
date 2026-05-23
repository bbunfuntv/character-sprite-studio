import { create } from "zustand";
import type { Part } from "@/types/character";

export type Direction = "front" | "left" | "right" | "back";

export const DIRECTIONS: Direction[] = ["front", "left", "right", "back"];
export const DIRECTION_LABELS: Record<Direction, string> = {
  front: "정면 Front",
  left:  "좌 L",
  right: "우 R",
  back:  "후면 Back",
};

const makeDefaultParts = (): Part[] => [
  { id: "head",  name: "머리 Head", imageUrl: "", x:   0, y: -90, rotation: 0, scale: 1, pivot: { x: 0.5, y: 1.0 }, zIndex: 5 },
  { id: "body",  name: "몸통 Body", imageUrl: "", x:   0, y:   0, rotation: 0, scale: 1, pivot: { x: 0.5, y: 0.5 }, zIndex: 3 },
  { id: "armL",  name: "팔 L",   imageUrl: "", x: -58, y: -15, rotation: 0, scale: 1, pivot: { x: 0.5, y: 0.1 }, zIndex: 2 },
  { id: "armR",  name: "팔 R",   imageUrl: "", x:  58, y: -15, rotation: 0, scale: 1, pivot: { x: 0.5, y: 0.1 }, zIndex: 4 },
  { id: "legL",  name: "다리 L", imageUrl: "", x: -22, y:  80, rotation: 0, scale: 1, pivot: { x: 0.5, y: 0.0 }, zIndex: 1 },
  { id: "legR",  name: "다리 R", imageUrl: "", x:  22, y:  80, rotation: 0, scale: 1, pivot: { x: 0.5, y: 0.0 }, zIndex: 1 },
];

type DirectionsMap = Record<Direction, Part[]>;

interface PartsStore {
  currentDirection: Direction;
  directions: DirectionsMap;
  parts: Part[];          // always mirrors directions[currentDirection]
  selectedId: string | null;

  setDirection: (d: Direction) => void;
  setPartImage: (id: string, imageUrl: string) => void;
  setPartTransform: (id: string, patch: Partial<Pick<Part, "x" | "y" | "rotation" | "scale">>) => void;
  setPartZIndex: (id: string, zIndex: number) => void;
  selectPart: (id: string | null) => void;
  clearPart: (id: string) => void;
  // for projectIO
  setDirectionParts: (d: Direction, parts: Part[]) => void;
}

const initialDirections: DirectionsMap = {
  front: makeDefaultParts(),
  left:  makeDefaultParts(),
  right: makeDefaultParts(),
  back:  makeDefaultParts(),
};

export const usePartsStore = create<PartsStore>((set) => ({
  currentDirection: "front",
  directions: initialDirections,
  parts: initialDirections.front,
  selectedId: null,

  setDirection: (d) =>
    set((s) => ({ currentDirection: d, parts: s.directions[d], selectedId: null })),

  setPartImage: (id, imageUrl) =>
    set((s) => {
      const updated = s.directions[s.currentDirection].map((p) =>
        p.id === id ? { ...p, imageUrl } : p
      );
      return {
        parts: updated,
        directions: { ...s.directions, [s.currentDirection]: updated },
      };
    }),

  setPartTransform: (id, patch) =>
    set((s) => {
      const updated = s.directions[s.currentDirection].map((p) =>
        p.id === id ? { ...p, ...patch } : p
      );
      return {
        parts: updated,
        directions: { ...s.directions, [s.currentDirection]: updated },
      };
    }),

  setPartZIndex: (id, zIndex) =>
    set((s) => {
      const updated = s.directions[s.currentDirection].map((p) =>
        p.id === id ? { ...p, zIndex } : p
      );
      return {
        parts: updated,
        directions: { ...s.directions, [s.currentDirection]: updated },
      };
    }),

  selectPart: (id) => set({ selectedId: id }),

  clearPart: (id) =>
    set((s) => {
      const updated = s.directions[s.currentDirection].map((p) =>
        p.id === id ? { ...p, imageUrl: "" } : p
      );
      return {
        parts: updated,
        directions: { ...s.directions, [s.currentDirection]: updated },
      };
    }),

  setDirectionParts: (d, parts) =>
    set((s) => {
      const updated = { ...s.directions, [d]: parts };
      return {
        directions: updated,
        ...(s.currentDirection === d ? { parts } : {}),
      };
    }),
}));
