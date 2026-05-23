import { create } from "zustand";

export interface FrameItem {
  id: string;
  imageUrl: string; // "" = empty slot (placeholder)
}

interface FrameStore {
  frames: FrameItem[];
  currentFrame: number;
  fps: number;
  isPlaying: boolean;
  loop: boolean;
  transparent: boolean;

  addEmptyFrame: () => void;
  addFrames: (urls: string[]) => void;
  setFrameImage: (id: string, url: string) => void;
  removeFrame: (id: string) => void;
  moveFrame: (id: string, dir: "up" | "down") => void;
  setFps: (fps: number) => void;
  setPlaying: (v: boolean) => void;
  setCurrentFrame: (i: number) => void;
  advanceFrame: () => void;
  toggleLoop: () => void;
  toggleTransparent: () => void;
  clearFrames: () => void;
}

let _counter = 0;
const uid = () => `fr${++_counter}_${Math.random().toString(36).slice(2, 6)}`;

export const useFrameStore = create<FrameStore>((set) => ({
  frames: [],
  currentFrame: 0,
  fps: 8,
  isPlaying: false,
  loop: true,
  transparent: false,

  addEmptyFrame: () =>
    set((s) => ({ frames: [...s.frames, { id: uid(), imageUrl: "" }] })),

  addFrames: (urls) =>
    set((s) => ({
      frames: [...s.frames, ...urls.map((url) => ({ id: uid(), imageUrl: url }))],
    })),

  setFrameImage: (id, url) =>
    set((s) => ({
      frames: s.frames.map((f) => (f.id === id ? { ...f, imageUrl: url } : f)),
    })),

  removeFrame: (id) =>
    set((s) => {
      const frames = s.frames.filter((f) => f.id !== id);
      return { frames, currentFrame: Math.min(s.currentFrame, Math.max(0, frames.length - 1)) };
    }),

  moveFrame: (id, dir) =>
    set((s) => {
      const idx = s.frames.findIndex((f) => f.id === id);
      if (idx === -1) return s;
      const target = dir === "up" ? idx - 1 : idx + 1;
      if (target < 0 || target >= s.frames.length) return s;
      const frames = [...s.frames];
      [frames[idx], frames[target]] = [frames[target], frames[idx]];
      return { frames };
    }),

  setFps: (fps) => set({ fps }),
  setPlaying: (isPlaying) => set({ isPlaying }),
  setCurrentFrame: (currentFrame) => set({ currentFrame }),
  toggleLoop: () => set((s) => ({ loop: !s.loop })),
  toggleTransparent: () => set((s) => ({ transparent: !s.transparent })),

  // skip empty frames during auto-advance
  advanceFrame: () =>
    set((s) => {
      if (s.frames.length === 0) return s;
      const filled = s.frames.filter((f) => f.imageUrl);
      if (filled.length === 0) return s;

      // find next filled frame after currentFrame
      for (let i = 1; i <= s.frames.length; i++) {
        const next = (s.currentFrame + i) % s.frames.length;
        if (s.frames[next].imageUrl) {
          if (next <= s.currentFrame && !s.loop) return { isPlaying: false };
          return { currentFrame: next };
        }
      }
      return s;
    }),

  clearFrames: () => set({ frames: [], currentFrame: 0, isPlaying: false }),
}));
