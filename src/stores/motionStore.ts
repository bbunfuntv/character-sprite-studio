import { create } from "zustand";

interface MotionStore {
  selectedMotion: string | null;
  isPlaying: boolean;
  speed: number;
  intensity: number; // 0.25 ~ 2.0, motion amplitude multiplier
  selectMotion: (id: string | null) => void;
  setPlaying: (v: boolean) => void;
  setSpeed: (v: number) => void;
  setIntensity: (v: number) => void;
}

export const useMotionStore = create<MotionStore>((set) => ({
  selectedMotion: null,
  isPlaying: false,
  speed: 1,
  intensity: 1,
  selectMotion: (id) => set({ selectedMotion: id, isPlaying: false }),
  setPlaying: (v) => set({ isPlaying: v }),
  setSpeed: (v) => set({ speed: v }),
  setIntensity: (v) => set({ intensity: v }),
}));
