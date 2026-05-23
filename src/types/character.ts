export type ViewDirection = "front" | "back" | "left" | "right" | "top";

export interface SheetSlot {
  direction: ViewDirection;
  label: string;
  imageUrl: string | null;
}

export interface Part {
  id: string;
  name: string;
  imageUrl: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  pivot: { x: number; y: number };
  zIndex: number;
}

export interface MotionFrame {
  partId: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
}

export interface Motion {
  name: string;
  frames: MotionFrame[][];
  fps: number;
  loop: boolean;
}

export interface Character {
  id: string;
  name: string;
  parts: Part[];
  motions: Motion[];
}
