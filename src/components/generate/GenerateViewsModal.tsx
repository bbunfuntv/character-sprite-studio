"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import type { ViewDirection } from "@/types/character";
import { useSheetStore } from "@/stores/sheetStore";

const LS_KEY = "replicateApiKey";

// Zero123++ outputs 6 views at approximate azimuths in a 3-col × 2-row grid
const VIEW_META = [
  { label: "A", azimuth: "30°",  autoDir: null     as ViewDirection | null },
  { label: "B", azimuth: "90°",  autoDir: "right"  as ViewDirection | null },
  { label: "C", azimuth: "150°", autoDir: null     as ViewDirection | null },
  { label: "D", azimuth: "210°", autoDir: "back"   as ViewDirection | null },
  { label: "E", azimuth: "270°", autoDir: "left"   as ViewDirection | null },
  { label: "F", azimuth: "330°", autoDir: null     as ViewDirection | null },
];

type Assignment = ViewDirection | "none";

const DIR_OPTIONS: { value: Assignment; label: string }[] = [
  { value: "none",  label: "—" },
  { value: "front", label: "Front" },
  { value: "back",  label: "Back" },
  { value: "left",  label: "Left" },
  { value: "right", label: "Right" },
  { value: "top",   label: "Top" },
];

const DEFAULT_ASSIGNMENTS: Assignment[] = VIEW_META.map((v) => v.autoDir ?? "none");

type GenState = "idle" | "ready" | "generating" | "done" | "error";

interface Props {
  onClose: () => void;
}

export default function GenerateViewsModal({ onClose }: Props) {
  const { setSlotImage } = useSheetStore();

  const [apiKey, setApiKey] = useState<string>(() => {
    if (typeof window !== "undefined") return localStorage.getItem(LS_KEY) ?? "";
    return "";
  });
  const [showKey, setShowKey] = useState(false);
  const [inputImage, setInputImage] = useState<string | null>(null);
  const [genState, setGenState] = useState<GenState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [views, setViews] = useState<string[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>(DEFAULT_ASSIGNMENTS);
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (apiKey) localStorage.setItem(LS_KEY, apiKey);
  }, [apiKey]);

  const readFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      setInputImage(e.target?.result as string);
      setGenState("ready");
      setViews([]);
      setAssignments(DEFAULT_ASSIGNMENTS);
    };
    reader.readAsDataURL(file);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith("image/")) readFile(file);
  }, [readFile]);

  const splitGrid = (gridDataUrl: string): Promise<string[]> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const cols = 3, rows = 2;
        const cw = img.width / cols;
        const ch = img.height / rows;
        const result: string[] = [];
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cvs = document.createElement("canvas");
            cvs.width = cw; cvs.height = ch;
            cvs.getContext("2d")!.drawImage(img, c * cw, r * ch, cw, ch, 0, 0, cw, ch);
            result.push(cvs.toDataURL("image/png"));
          }
        }
        resolve(result);
      };
      img.src = gridDataUrl;
    });

  const handleGenerate = async () => {
    if (!inputImage || !apiKey) return;
    setGenState("generating");
    setError(null);
    try {
      const res = await fetch("/api/replicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl: inputImage, apiKey }),
      });
      const data = await res.json() as { gridDataUrl?: string; error?: string };
      if (!res.ok || !data.gridDataUrl) throw new Error(data.error ?? "Generation failed");
      const splitViews = await splitGrid(data.gridDataUrl);
      setViews(splitViews);
      setGenState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
      setGenState("error");
    }
  };

  const setAssignment = (i: number, val: Assignment) =>
    setAssignments((prev) => { const n = [...prev]; n[i] = val; return n; });

  const handleApply = () => {
    if (inputImage) setSlotImage("front", inputImage);
    views.forEach((view, i) => {
      const dir = assignments[i];
      if (dir !== "none") setSlotImage(dir as ViewDirection, view);
    });
    onClose();
  };

  const canGenerate = !!inputImage && !!apiKey && genState !== "generating";
  const appliedCount = assignments.filter((a) => a !== "none").length + (inputImage ? 1 : 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-[680px] max-h-[90vh] overflow-y-auto flex flex-col shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 shrink-0">
          <div>
            <h2 className="text-white font-semibold text-sm">AI 5방향 뷰 생성</h2>
            <p className="text-xs text-gray-500 mt-0.5">Zero123++ · 이미지 1장 → 여러 방향 자동 생성</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-800">
            ✕
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5">

          {/* API Key */}
          <div>
            <label className="text-xs text-gray-400 mb-1.5 block uppercase tracking-widest">Replicate API Key</label>
            <div className="flex gap-2">
              <input
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="r8_xxxxxxxxxxxxxxxx"
                className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-violet-500 font-mono"
              />
              <button
                onClick={() => setShowKey((v) => !v)}
                className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-xs text-gray-400 hover:text-white transition-colors"
              >
                {showKey ? "숨기기" : "표시"}
              </button>
            </div>
            <p className="text-xs text-gray-600 mt-1">
              <a href="https://replicate.com/account/api-tokens" target="_blank" rel="noreferrer" className="underline hover:text-gray-400">replicate.com</a>
              {" "}에서 발급 · 로컬 브라우저에만 저장됨
            </p>
          </div>

          {/* Drop Zone */}
          <div>
            <label className="text-xs text-gray-400 mb-1.5 block uppercase tracking-widest">원본 캐릭터 이미지</label>
            <div
              onClick={() => fileRef.current?.click()}
              onDrop={onDrop}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              className={`rounded-xl border-2 border-dashed cursor-pointer transition-all flex items-center gap-4 p-4 ${
                isDragging
                  ? "border-violet-500 bg-violet-950/30"
                  : "border-gray-700 hover:border-gray-600 hover:bg-gray-800/30"
              }`}
            >
              {inputImage ? (
                <>
                  <img src={inputImage} alt="input" className="w-16 h-16 object-contain rounded-lg bg-gray-800" />
                  <div>
                    <p className="text-sm text-white font-medium">이미지 준비됨 → Front로 지정</p>
                    <p className="text-xs text-gray-500 mt-0.5">클릭하면 교체</p>
                  </div>
                </>
              ) : (
                <div className="flex-1 text-center py-6">
                  <p className="text-2xl mb-2">🖼️</p>
                  <p className="text-sm text-gray-400">드래그 & 드롭 또는 클릭하여 업로드</p>
                  <p className="text-xs text-gray-600 mt-1">PNG · JPG · WEBP</p>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ""; }} />
          </div>

          {/* Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={!canGenerate}
            className={`w-full py-3 rounded-xl text-sm font-semibold transition-colors ${
              canGenerate
                ? "bg-violet-600 hover:bg-violet-500 text-white"
                : "bg-gray-800 text-gray-600 cursor-not-allowed"
            }`}
          >
            {genState === "generating"
              ? "⏳ 생성 중... (30~90초 소요)"
              : "✨ 5방향 뷰 생성하기"}
          </button>

          {!apiKey && genState !== "generating" && (
            <p className="text-xs text-amber-400/80 bg-amber-950/30 rounded-lg px-3 py-2">
              API 키를 입력해야 생성할 수 있습니다.
            </p>
          )}

          {genState === "generating" && (
            <div className="flex items-center gap-3 text-xs text-gray-400 bg-gray-800/50 rounded-lg px-4 py-3">
              <span className="animate-spin text-violet-400">⟳</span>
              <span>Zero123++로 다방향 뷰 생성 중 — Replicate 서버 처리 시간이 필요합니다...</span>
            </div>
          )}

          {(genState === "error") && (
            <div className="text-xs text-red-300 bg-red-950/50 border border-red-900 rounded-lg px-4 py-3">
              <p className="font-medium mb-1">오류 발생</p>
              <p className="text-red-400">{error}</p>
            </div>
          )}

          {/* Generated Views Grid */}
          {genState === "done" && views.length === 6 && (
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-widest mb-3">생성된 뷰 — 방향을 지정하세요</p>
              <div className="grid grid-cols-3 gap-3">
                {views.map((view, i) => (
                  <div key={i} className="bg-gray-800 rounded-xl p-2.5 flex flex-col gap-2">
                    <div className="relative">
                      <img src={view} alt={`view ${i}`} className="w-full aspect-square object-contain rounded-lg bg-gray-900" />
                      <span className="absolute top-1 left-1 bg-black/60 text-white text-xs px-1.5 py-0.5 rounded font-mono">
                        {VIEW_META[i].label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 text-center">≈ {VIEW_META[i].azimuth}</p>
                    <select
                      value={assignments[i]}
                      onChange={(e) => setAssignment(i, e.target.value as Assignment)}
                      className="w-full bg-gray-700 border border-gray-600 text-xs text-white rounded-lg px-2 py-1.5 focus:outline-none focus:border-violet-500"
                    >
                      {DIR_OPTIONS.map((d) => (
                        <option key={d.value} value={d.value}>{d.label}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="mt-4 bg-gray-800/40 border border-gray-700 rounded-xl p-4">
                <p className="text-xs text-gray-400 mb-2 uppercase tracking-widest">적용 요약</p>
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs bg-violet-900/50 text-violet-300 rounded-full px-2.5 py-1">Front: 원본</span>
                  {assignments.map((a, i) => a !== "none" && (
                    <span key={i} className="text-xs bg-gray-700 text-gray-300 rounded-full px-2.5 py-1">
                      {a.charAt(0).toUpperCase() + a.slice(1)}: View {VIEW_META[i].label}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-gray-600 mt-2">총 {appliedCount}개 슬롯에 이미지가 지정됩니다</p>
              </div>

              <button
                onClick={handleApply}
                className="w-full mt-3 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
              >
                시트에 적용하기 →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
