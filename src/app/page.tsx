"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";

import UploadSlot from "@/components/upload/UploadSlot";
import SheetCanvas, { SheetCanvasHandle } from "@/components/canvas/SheetCanvas";
import PartUploadSlot from "@/components/parts/PartUploadSlot";
import PartControls from "@/components/parts/PartControls";
import MotionPanel from "@/components/motion/MotionPanel";
import GifExportPanel from "@/components/export/GifExportPanel";
import ProjectIO from "@/components/header/ProjectIO";
import GenerateViewsModal from "@/components/generate/GenerateViewsModal";
import PartExtractModal from "@/components/parts/PartExtractModal";
import FramePanel from "@/components/frame/FramePanel";
import FrameCanvas from "@/components/frame/FrameCanvas";
import PromptGeneratorPanel from "@/components/prompt/PromptGeneratorPanel";
import ResizablePanels from "@/components/ui/ResizablePanels";

import { useSheetStore } from "@/stores/sheetStore";
import { usePartsStore, DIRECTIONS, DIRECTION_LABELS, type Direction } from "@/stores/partsStore";
import type { Part } from "@/types/character";

// ─── Mirror utilities ─────────────────────────────────────────────────────────
const MIRROR_ID: Record<string, string> = {
  armL: "armR", armR: "armL",
  legL: "legR", legR: "legL",
  head: "head",  body: "body",
};

function flipImageH(url: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.translate(img.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0);
      resolve(c.toDataURL("image/png"));
    };
    img.src = url;
  });
}

async function buildMirroredParts(sourceParts: Part[], targetParts: Part[]): Promise<Part[]> {
  return Promise.all(
    targetParts.map(async (tp) => {
      const sp = sourceParts.find((p) => MIRROR_ID[p.id] === tp.id);
      if (!sp || !sp.imageUrl) return { ...tp, imageUrl: "" };
      const flippedUrl = await flipImageH(sp.imageUrl);
      return {
        ...tp,
        imageUrl: flippedUrl,
        x:        -sp.x,
        y:         sp.y,
        rotation: -sp.rotation,
        scale:     sp.scale,
        zIndex:    sp.zIndex,
        pivot: { x: 1 - sp.pivot.x, y: sp.pivot.y },
      };
    })
  );
}

import type { PartsCanvasHandle } from "@/components/canvas/PartsCanvas";

const PartsCanvas = dynamic(() => import("@/components/canvas/PartsCanvas"), {
  ssr: false,
  loading: () => (
    <div className="w-[400px] h-[480px] rounded-xl border border-gray-700 bg-gray-950 flex items-center justify-center">
      <span className="text-gray-600 text-sm">Canvas 로딩 중...</span>
    </div>
  ),
});

type Tab = "sheet" | "parts" | "motion" | "frame" | "prompt";

const TAB_LABELS: Record<Tab, string> = {
  sheet:  "시트 Sheet",
  parts:  "파츠 Parts",
  motion: "모션 Motion",
  frame:  "프레임 Frame",
  prompt: "AI 프롬프트",
};

const TAB_DESC: Record<Tab, string> = {
  sheet:  "PHASE 1 — 캐릭터 시트 Character Sheet",
  parts:  "PHASE 2 — 파츠 조립 Parts Assembly",
  motion: "PHASE 3 — 모션 미리보기 Motion Preview",
  frame:  "PHASE 4 — 프레임 애니메이션 Frame Animation",
  prompt: "PHASE 5 — 액션 프롬프트 생성기 Prompt Generator",
};

export default function Home() {
  const [tab, setTab] = useState<Tab>("sheet");

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <header className="border-b border-gray-800 px-6 py-3 flex items-center gap-6">
        <div className="text-violet-400 font-bold text-base tracking-tight">SD Pixel Studio</div>
        <nav className="flex gap-1">
          {(["sheet", "parts", "motion", "frame", "prompt"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                tab === t
                  ? "bg-violet-700 text-white"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
              }`}
            >
              {TAB_LABELS[t]}
            </button>
          ))}
        </nav>
        <span className="text-gray-600 text-xs">{TAB_DESC[tab]}</span>
        <ProjectIO />
      </header>

      {tab === "sheet"  && <SheetView />}
      {tab === "parts"  && <PartsView />}
      {tab === "motion" && <MotionView />}
      {tab === "frame"  && <FrameView />}
      {tab === "prompt" && <PromptGeneratorPanel />}
    </main>
  );
}

// ─── Sheet View ───────────────────────────────────────────────────────────────
function SheetView() {
  const canvasRef = useRef<SheetCanvasHandle>(null);
  const { slots, sheetTitle, setSheetTitle } = useSheetStore();
  const [editingTitle, setEditingTitle] = useState(false);
  const [showGenerate, setShowGenerate] = useState(false);

  return (
    <>
      {showGenerate && <GenerateViewsModal onClose={() => setShowGenerate(false)} />}
      <ResizablePanels
        defaultWidth={288}
        sidebarClassName="p-5 flex flex-col gap-6 overflow-y-auto"
        mainClassName="flex items-center justify-center p-8 overflow-auto bg-gray-950"
        sidebarContent={
          <>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-3">시트 제목 Sheet Title</p>
              {editingTitle ? (
                <input
                  autoFocus type="text" value={sheetTitle}
                  onChange={(e) => setSheetTitle(e.target.value)}
                  onBlur={() => setEditingTitle(false)}
                  onKeyDown={(e) => e.key === "Enter" && setEditingTitle(false)}
                  className="w-full bg-gray-800 border border-violet-500 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
                />
              ) : (
                <button
                  onClick={() => setEditingTitle(true)}
                  className="w-full text-left bg-gray-900 hover:bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white transition-colors"
                >
                  {sheetTitle}
                </button>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-gray-500 uppercase tracking-widest">방향 뷰 Direction</p>
                <button
                  onClick={() => setShowGenerate(true)}
                  className="text-xs px-2.5 py-1 rounded-md bg-violet-900/50 hover:bg-violet-800/60 text-violet-300 hover:text-violet-200 border border-violet-800/50 transition-colors"
                  title="AI로 5방향 뷰 자동 생성"
                >
                  ✨ AI 생성 Generate
                </button>
              </div>
              <div className="flex flex-wrap gap-3 justify-center">
                {slots.map((slot) => <UploadSlot key={slot.direction} slot={slot} />)}
              </div>
            </div>

            <div className="mt-auto pt-4 border-t border-gray-800">
              <p className="text-xs text-gray-600 mb-2">
                {slots.filter((s) => s.imageUrl).length} / {slots.length} 뷰 업로드됨 views
              </p>
              <button
                onClick={() => canvasRef.current?.exportPng()}
                className="w-full bg-violet-600 hover:bg-violet-500 text-white rounded-lg py-2.5 text-sm font-medium transition-colors"
              >
                PNG 내보내기 Export
              </button>
            </div>
          </>
        }
        mainContent={
          <div className="flex flex-col items-center gap-4">
            <p className="text-xs text-gray-600 uppercase tracking-widest">미리보기 Preview</p>
            <SheetCanvas ref={canvasRef} />
          </div>
        }
      />
    </>
  );
}

// ─── Direction Tab Bar ────────────────────────────────────────────────────────
function DirectionTabs({ onMirror, mirroring }: { onMirror?: () => void; mirroring?: boolean }) {
  const { currentDirection, setDirection } = usePartsStore();
  const mirrorTarget: Direction | null =
    currentDirection === "left" ? "right" : currentDirection === "right" ? "left" : null;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-1 p-1 bg-gray-900 rounded-lg border border-gray-800">
        {DIRECTIONS.map((d) => (
          <button
            key={d}
            onClick={() => setDirection(d)}
            className={`flex-1 py-1 rounded-md text-xs font-medium transition-colors ${
              currentDirection === d
                ? "bg-violet-700 text-white"
                : "text-gray-400 hover:text-white hover:bg-gray-800"
            }`}
          >
            {DIRECTION_LABELS[d]}
          </button>
        ))}
      </div>
      {onMirror && mirrorTarget && (
        <button
          onClick={onMirror}
          disabled={mirroring}
          className="w-full py-1.5 rounded-md text-xs font-medium bg-indigo-900/50 hover:bg-indigo-800/60 text-indigo-300 hover:text-indigo-100 border border-indigo-800/50 disabled:opacity-50 transition-colors"
        >
          {mirroring
            ? "반전 복사 중..."
            : `↔ ${DIRECTION_LABELS[currentDirection]} → ${DIRECTION_LABELS[mirrorTarget]} 반전 복사`}
        </button>
      )}
    </div>
  );
}

// ─── Parts View ───────────────────────────────────────────────────────────────
function PartsView() {
  const { parts, currentDirection, directions, setDirectionParts, setDirection } = usePartsStore();
  const [showExtract, setShowExtract] = useState(false);
  const [mirroring, setMirroring]     = useState(false);
  const canvasRef = useRef<PartsCanvasHandle>(null);

  const handleMirror = async () => {
    const target: Direction = currentDirection === "left" ? "right" : "left";
    setMirroring(true);
    try {
      const mirrored = await buildMirroredParts(directions[currentDirection], directions[target]);
      setDirectionParts(target, mirrored);
      setDirection(target);
    } finally {
      setMirroring(false);
    }
  };

  return (
    <>
      {showExtract && <PartExtractModal onClose={() => setShowExtract(false)} />}
      <ResizablePanels
        defaultWidth={256}
        sidebarClassName="p-4 flex flex-col gap-4 overflow-y-auto"
        mainClassName="flex items-center justify-center p-8 overflow-auto bg-gray-950"
        sidebarContent={
          <>
            <DirectionTabs onMirror={handleMirror} mirroring={mirroring} />

            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-gray-500 uppercase tracking-widest">파츠 Parts</p>
                <button
                  onClick={() => setShowExtract(true)}
                  className="text-xs px-2.5 py-1 rounded-md bg-violet-900/50 hover:bg-violet-800/60 text-violet-300 hover:text-violet-200 border border-violet-800/50 transition-colors"
                >
                  ✂️ 추출 Extract
                </button>
              </div>
              <div className="flex flex-col gap-1">
                {parts.map((part) => <PartUploadSlot key={part.id} part={part} />)}
              </div>
            </div>

            <div className="border-t border-gray-800 pt-4">
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-3">변형 Transform</p>
              <PartControls />
            </div>

            <div className="mt-auto pt-4 border-t border-gray-800 flex flex-col gap-2">
              <p className="text-xs text-gray-600">
                {parts.filter((p) => p.imageUrl).length} / {parts.length} 파츠 업로드됨 parts
              </p>
              <button
                onClick={() => canvasRef.current?.centerAll()}
                className="w-full py-2 rounded-lg text-sm font-medium bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-700 transition-colors"
              >
                전체 중앙 정렬 Center All
              </button>
            </div>
          </>
        }
        mainContent={<PartsCanvas ref={canvasRef} interactive />}
      />
    </>
  );
}

// ─── Motion View ──────────────────────────────────────────────────────────────
function MotionView() {
  return (
    <ResizablePanels
      defaultWidth={256}
      sidebarClassName="p-5 overflow-y-auto flex flex-col gap-0"
      mainClassName="flex items-center justify-center p-8 overflow-auto bg-gray-950"
      sidebarContent={
        <>
          <MotionPanel />
          <GifExportPanel />
        </>
      }
      mainContent={
        <div className="flex flex-col items-center gap-4">
          <DirectionTabs />
          <p className="text-xs text-gray-600 uppercase tracking-widest">애니메이션 미리보기 Preview</p>
          <PartsCanvas />
        </div>
      }
    />
  );
}

// ─── Frame View ───────────────────────────────────────────────────────────────
function FrameView() {
  return (
    <ResizablePanels
      defaultWidth={256}
      sidebarClassName="p-4 flex flex-col overflow-hidden h-full"
      mainClassName="flex items-center justify-center p-8 overflow-auto bg-gray-950"
      sidebarContent={<FramePanel />}
      mainContent={
        <div className="flex flex-col items-center gap-4">
          <p className="text-xs text-gray-600 uppercase tracking-widest">프레임 미리보기 Preview</p>
          <FrameCanvas />
        </div>
      }
    />
  );
}
