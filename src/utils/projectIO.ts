import { useSheetStore } from "@/stores/sheetStore";
import { usePartsStore, DIRECTIONS, type Direction } from "@/stores/partsStore";
import { useMotionStore } from "@/stores/motionStore";
import type { ViewDirection } from "@/types/character";

interface SlotData   { direction: string; label: string; imageData: string | null; }
interface PartData   { id: string; name: string; imageData: string | null; x: number; y: number; rotation: number; scale: number; pivot: { x: number; y: number }; zIndex: number; }
interface MotionData { selectedMotion: string | null; speed: number; intensity: number; }

interface ProjectFile {
  version: string;
  sheetTitle: string;
  slots: SlotData[];
  // v2: direction-based parts
  directions?: Partial<Record<Direction, PartData[]>>;
  // v1 fallback (single parts array → treated as "front")
  parts?: PartData[];
  motion: MotionData;
}

async function toBase64(url: string): Promise<string | null> {
  if (!url) return null;
  try {
    const blob = await fetch(url).then((r) => r.blob());
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  } catch { return null; }
}

async function serializeParts(parts: ReturnType<typeof usePartsStore.getState>["parts"]): Promise<PartData[]> {
  return Promise.all(
    parts.map(async (p) => ({
      id:        p.id,
      name:      p.name,
      imageData: p.imageUrl ? await toBase64(p.imageUrl) : null,
      x:         p.x,
      y:         p.y,
      rotation:  p.rotation,
      scale:     p.scale,
      pivot:     p.pivot,
      zIndex:    p.zIndex,
    }))
  );
}

export async function saveProject(): Promise<void> {
  const { slots, sheetTitle }            = useSheetStore.getState();
  const { directions }                   = usePartsStore.getState();
  const { selectedMotion, speed, intensity } = useMotionStore.getState();

  const serializedDirections: Partial<Record<Direction, PartData[]>> = {};
  for (const d of DIRECTIONS) {
    serializedDirections[d] = await serializeParts(directions[d]);
  }

  const file: ProjectFile = {
    version: "2.0",
    sheetTitle,
    slots: await Promise.all(
      slots.map(async (s) => ({
        direction: s.direction,
        label:     s.label,
        imageData: s.imageUrl ? await toBase64(s.imageUrl) : null,
      }))
    ),
    directions: serializedDirections,
    motion: { selectedMotion, speed, intensity },
  };

  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url;
  a.download = `${sheetTitle.replace(/\s+/g, "_") || "project"}.sdstudio.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function applyPartsData(ps: ReturnType<typeof usePartsStore.getState>, dir: Direction, partList: PartData[]) {
  partList.forEach((p) => {
    const store = usePartsStore.getState();
    // Temporarily switch to target direction to apply changes
    const prev = store.currentDirection;
    if (prev !== dir) store.setDirection(dir);
    if (p.imageData) ps.setPartImage(p.id, p.imageData);
    ps.setPartTransform(p.id, { x: p.x, y: p.y, rotation: p.rotation, scale: p.scale });
    ps.setPartZIndex(p.id, p.zIndex);
    if (prev !== dir) store.setDirection(prev);
  });
}

export function loadProject(file: File): void {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data: ProjectFile = JSON.parse(e.target?.result as string);
      const ss = useSheetStore.getState();
      const ps = usePartsStore.getState();
      const ms = useMotionStore.getState();

      // Sheet
      ss.setSheetTitle(data.sheetTitle ?? "Character Sheet");
      data.slots?.forEach((s) => {
        ss.setSlotLabel(s.direction as ViewDirection, s.label);
        if (s.imageData) ss.setSlotImage(s.direction as ViewDirection, s.imageData);
      });

      // Parts — v2 format (directions) or v1 fallback (parts → front)
      if (data.directions) {
        for (const d of DIRECTIONS) {
          const partList = data.directions[d];
          if (partList) applyPartsData(ps, d, partList);
        }
      } else if (data.parts) {
        applyPartsData(ps, "front", data.parts);
      }

      // Motion
      if (data.motion) {
        ms.selectMotion(data.motion.selectedMotion ?? null);
        ms.setSpeed(data.motion.speed ?? 1);
        ms.setIntensity(data.motion.intensity ?? 1);
      }
    } catch {
      alert("프로젝트 파일을 읽을 수 없습니다.");
    }
  };
  reader.readAsText(file);
}
