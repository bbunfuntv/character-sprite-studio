"use client";

import { useState } from "react";
import { callGifExport, callSheetExport, type GifOptions } from "@/export/gifExportBridge";
import { useMotionStore } from "@/stores/motionStore";

const FPS_OPTIONS  = [8, 12, 15, 24] as const;
const QUALITY_OPTS = [
  { label: "빠름 Fast",    value: 15 },
  { label: "균형 Balanced", value: 8  },
  { label: "최고 Best",    value: 2  },
];
const COL_OPTIONS  = [4, 6, 8, 10] as const;

type ExportMode = "gif" | "sheet";

export default function GifExportPanel() {
  const { selectedMotion, isPlaying } = useMotionStore();

  const [fps,         setFps]         = useState<number>(12);
  const [quality,     setQuality]     = useState<number>(8);
  const [loop,        setLoop]        = useState(true);
  const [transparent, setTransparent] = useState(false);
  const [columns,     setColumns]     = useState<number>(6);
  const [mode,        setMode]        = useState<ExportMode>("gif");
  const [exporting,   setExporting]   = useState(false);
  const [progress,    setProgress]    = useState({ current: 0, total: 0 });
  const [error,       setError]       = useState<string | null>(null);

  const canExport = !!selectedMotion && isPlaying;

  const handleExport = async () => {
    if (!canExport) return;
    setExporting(true); setError(null); setProgress({ current: 0, total: 0 });
    try {
      if (mode === "gif") {
        const opts: GifOptions = { fps, quality, loop, transparent };
        await callGifExport(opts, (cur, tot) => setProgress({ current: cur, total: tot }));
      } else {
        await callSheetExport({ fps, columns }, (cur, tot) => setProgress({ current: cur, total: tot }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally { setExporting(false); }
  };

  const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="flex flex-col gap-4 pt-4 border-t border-gray-800">
      <p className="text-xs text-gray-500 uppercase tracking-widest">내보내기 Export</p>

      {/* Mode toggle */}
      <div className="flex gap-1 bg-gray-900 rounded-lg p-1">
        {(["gif", "sheet"] as ExportMode[]).map((m) => (
          <button key={m} onClick={() => setMode(m)}
            className={`flex-1 py-1 rounded-md text-xs font-medium transition-colors ${
              mode === m ? "bg-violet-700 text-white" : "text-gray-400 hover:text-white"
            }`}>
            {m === "gif" ? "GIF" : "스프라이트 시트 Sprite"}
          </button>
        ))}
      </div>

      {/* FPS */}
      <div>
        <p className="text-xs text-gray-400 mb-2">FPS</p>
        <div className="flex gap-2">
          {FPS_OPTIONS.map((f) => (
            <button key={f} onClick={() => setFps(f)}
              className={`flex-1 py-1 rounded text-xs font-medium transition-colors ${
                fps === f ? "bg-violet-700 text-white" : "bg-gray-800 text-gray-400 hover:text-white"
              }`}>{f}</button>
          ))}
        </div>
      </div>

      {/* GIF-only options */}
      {mode === "gif" && (
        <>
          <div>
            <p className="text-xs text-gray-400 mb-2">품질 Quality</p>
            <div className="flex gap-2">
              {QUALITY_OPTS.map((q) => (
                <button key={q.value} onClick={() => setQuality(q.value)}
                  className={`flex-1 py-1 rounded text-xs font-medium transition-colors ${
                    quality === q.value ? "bg-violet-700 text-white" : "bg-gray-800 text-gray-400 hover:text-white"
                  }`}>{q.label}</button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {([
              { label: "반복 Loop",          state: loop,        set: setLoop        },
              { label: "투명 배경 BG", state: transparent, set: setTransparent },
            ] as const).map(({ label, state, set }) => (
              <label key={label} className="flex items-center gap-2 cursor-pointer">
                <div onClick={() => (set as (v: boolean) => void)(!state)}
                  className={`w-8 h-4 rounded-full relative transition-colors ${state ? "bg-violet-600" : "bg-gray-700"}`}>
                  <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform ${state ? "left-4" : "left-0.5"}`} />
                </div>
                <span className="text-xs text-gray-300">{label}</span>
              </label>
            ))}
          </div>
        </>
      )}

      {/* Sheet-only options */}
      {mode === "sheet" && (
        <div>
          <p className="text-xs text-gray-400 mb-2">열 수 Columns</p>
          <div className="flex gap-2">
            {COL_OPTIONS.map((c) => (
              <button key={c} onClick={() => setColumns(c)}
                className={`flex-1 py-1 rounded text-xs font-medium transition-colors ${
                  columns === c ? "bg-violet-700 text-white" : "bg-gray-800 text-gray-400 hover:text-white"
                }`}>{c}</button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-400 bg-red-950 rounded p-2">{error}</p>}

      {exporting && (
        <div>
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>인코딩 중...</span><span>{pct}%</span>
          </div>
          <div className="w-full bg-gray-800 rounded-full h-1.5">
            <div className="bg-violet-500 h-1.5 rounded-full transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-gray-600 mt-1">{progress.current} / {progress.total} frames</p>
        </div>
      )}

      {!canExport ? (
        <p className="text-xs text-gray-600 italic">
          {!selectedMotion ? "모션을 선택 후 재생하세요." : "▶ 재생(Play) 버튼을 눌러주세요."}
        </p>
      ) : (
        <button onClick={handleExport} disabled={exporting}
          className="w-full py-2.5 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:bg-gray-700 disabled:text-gray-500 text-white transition-colors">
          {exporting ? "생성 중..." : mode === "gif" ? "GIF 내보내기 Export" : "시트 내보내기 Export"}
        </button>
      )}
    </div>
  );
}
