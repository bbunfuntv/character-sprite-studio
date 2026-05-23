"use client";

import { useRef } from "react";
import { useFrameStore } from "@/stores/frameStore";

export default function FramePanel() {
  const bulkInputRef = useRef<HTMLInputElement>(null);

  const frames          = useFrameStore((s) => s.frames);
  const currentFrame    = useFrameStore((s) => s.currentFrame);
  const fps             = useFrameStore((s) => s.fps);
  const isPlaying       = useFrameStore((s) => s.isPlaying);
  const loop            = useFrameStore((s) => s.loop);
  const transparent     = useFrameStore((s) => s.transparent);

  const addEmptyFrame   = useFrameStore((s) => s.addEmptyFrame);
  const addFrames       = useFrameStore((s) => s.addFrames);
  const setFrameImage   = useFrameStore((s) => s.setFrameImage);
  const removeFrame     = useFrameStore((s) => s.removeFrame);
  const moveFrame       = useFrameStore((s) => s.moveFrame);
  const setFps          = useFrameStore((s) => s.setFps);
  const setPlaying      = useFrameStore((s) => s.setPlaying);
  const setCurrentFrame = useFrameStore((s) => s.setCurrentFrame);
  const toggleLoop      = useFrameStore((s) => s.toggleLoop);
  const toggleTransparent = useFrameStore((s) => s.toggleTransparent);
  const clearFrames     = useFrameStore((s) => s.clearFrames);

  // bulk upload: sort by filename then add
  const handleBulk = (files: FileList | null) => {
    if (!files) return;
    const sorted = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const urls = sorted.map((f) => URL.createObjectURL(f));
    if (urls.length > 0) addFrames(urls);
  };

  const filledCount = frames.filter((f) => f.imageUrl).length;

  return (
    <div className="flex flex-col gap-4 h-full overflow-hidden">

      {/* ── Frame count header ────────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-gray-500 uppercase tracking-widest">
            프레임 Frames
            {frames.length > 0 && (
              <span className="ml-1.5 text-gray-600 normal-case">
                ({filledCount}/{frames.length})
              </span>
            )}
          </p>
          <div className="flex items-center gap-1">
            {frames.length > 0 && (
              <button
                onClick={() => {
                  if (frames.length > 0) removeFrame(frames[frames.length - 1].id);
                }}
                title="마지막 슬롯 제거"
                className="w-6 h-6 flex items-center justify-center rounded bg-gray-800 hover:bg-red-900/60 text-gray-400 hover:text-red-300 text-sm font-bold transition-colors"
              >
                −
              </button>
            )}
            <button
              onClick={addEmptyFrame}
              title="슬롯 추가"
              className="w-6 h-6 flex items-center justify-center rounded bg-gray-800 hover:bg-violet-800/60 text-gray-400 hover:text-violet-300 text-sm font-bold transition-colors"
            >
              +
            </button>
          </div>
        </div>

        {/* bulk upload strip */}
        <button
          onClick={() => bulkInputRef.current?.click()}
          className="w-full py-1.5 rounded-md text-xs text-gray-400 hover:text-white bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-gray-600 transition-colors"
        >
          여러 장 추가 Bulk Add
        </button>
        <input
          ref={bulkInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleBulk(e.target.files)}
        />
      </div>

      {/* ── Playback controls ─────────────────────────────────────────────── */}
      {frames.length > 0 && (
        <div>
          <p className="text-xs text-gray-500 uppercase tracking-widest mb-2">재생 Playback</p>
          <div className="flex flex-col gap-2.5">
            <div className="flex gap-1">
              <button
                onClick={() => { setPlaying(false); setCurrentFrame(Math.max(0, currentFrame - 1)); }}
                className="flex-1 py-1.5 rounded bg-gray-800 hover:bg-gray-700 text-white text-sm"
              >◀</button>
              <button
                onClick={() => setPlaying(!isPlaying)}
                className={`flex-[2] py-1.5 rounded text-sm font-medium transition-colors ${
                  isPlaying
                    ? "bg-red-700 hover:bg-red-600 text-white"
                    : "bg-violet-600 hover:bg-violet-500 text-white"
                }`}
              >
                {isPlaying ? "■ 정지" : "▶ 재생"}
              </button>
              <button
                onClick={() => { setPlaying(false); setCurrentFrame(Math.min(frames.length - 1, currentFrame + 1)); }}
                className="flex-1 py-1.5 rounded bg-gray-800 hover:bg-gray-700 text-white text-sm"
              >▶</button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400 w-7">FPS</span>
              <input
                type="range" min={1} max={30} value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="flex-1 accent-violet-500"
              />
              <span className="text-xs text-white w-5 text-right">{fps}</span>
            </div>

            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={loop} onChange={toggleLoop} className="accent-violet-500" />
                <span className="text-xs text-gray-300">반복 Loop</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={transparent} onChange={toggleTransparent} className="accent-violet-500" />
                <span className="text-xs text-gray-300">투명 배경 BG</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ── Frame slot list ───────────────────────────────────────────────── */}
      {frames.length > 0 && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-gray-500 uppercase tracking-widest">목록 List</p>
            <button
              onClick={clearFrames}
              className="text-xs text-gray-500 hover:text-red-400 transition-colors"
            >
              전체 삭제 Clear
            </button>
          </div>

          <div className="flex flex-col gap-1 overflow-y-auto flex-1 pr-0.5">
            {frames.map((frame, idx) => (
              <FrameSlot
                key={frame.id}
                frame={frame}
                idx={idx}
                isActive={idx === currentFrame}
                isFirst={idx === 0}
                isLast={idx === frames.length - 1}
                onSelect={() => { setPlaying(false); setCurrentFrame(idx); }}
                onMove={(dir) => moveFrame(frame.id, dir)}
                onRemove={() => removeFrame(frame.id)}
                onSetImage={(url) => setFrameImage(frame.id, url)}
              />
            ))}

            {/* inline add button at bottom of list */}
            <button
              onClick={addEmptyFrame}
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-dashed border-gray-700 hover:border-violet-600 text-gray-600 hover:text-violet-400 text-xs transition-colors mt-0.5"
            >
              <span className="text-base leading-none">+</span> 슬롯 추가 Add
            </button>
          </div>
        </div>
      )}

      {/* ── Empty state ───────────────────────────────────────────────────── */}
      {frames.length === 0 && (
        <div className="flex flex-col items-center gap-3 mt-4">
          <p className="text-xs text-gray-600 text-center leading-relaxed">
            + 버튼으로 슬롯을 추가하거나<br />
            여러 장을 한 번에 업로드하세요
          </p>
          <button
            onClick={addEmptyFrame}
            className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white text-sm border border-gray-700 transition-colors"
          >
            + 첫 번째 슬롯 추가
            <span className="block text-[10px] font-normal opacity-60 mt-0.5">Add First Slot</span>
          </button>
        </div>
      )}
    </div>
  );
}

// ── Individual frame slot ─────────────────────────────────────────────────────
interface SlotProps {
  frame:    { id: string; imageUrl: string };
  idx:      number;
  isActive: boolean;
  isFirst:  boolean;
  isLast:   boolean;
  onSelect:   () => void;
  onMove:     (dir: "up" | "down") => void;
  onRemove:   () => void;
  onSetImage: (url: string) => void;
}

function FrameSlot({ frame, idx, isActive, isFirst, isLast, onSelect, onMove, onRemove, onSetImage }: SlotProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (files: FileList | null) => {
    const file = files?.[0];
    if (file && file.type.startsWith("image/")) {
      onSetImage(URL.createObjectURL(file));
    }
  };

  return (
    <div
      className={`flex items-center gap-2 p-1.5 rounded-lg transition-colors ${
        isActive
          ? "bg-violet-900/40 border border-violet-700/50"
          : "bg-gray-900 border border-transparent hover:bg-gray-800"
      }`}
    >
      {/* thumbnail / empty slot */}
      <div
        onClick={() => frame.imageUrl ? onSelect() : inputRef.current?.click()}
        className={`w-10 h-10 rounded overflow-hidden flex-shrink-0 flex items-center justify-center cursor-pointer transition-colors ${
          frame.imageUrl
            ? "bg-gray-800"
            : "bg-gray-800/60 border border-dashed border-gray-600 hover:border-violet-500"
        }`}
        title={frame.imageUrl ? "클릭하여 선택" : "클릭하여 이미지 업로드"}
      >
        {frame.imageUrl ? (
          <img
            src={frame.imageUrl}
            alt={`frame ${idx + 1}`}
            className="w-full h-full object-contain"
          />
        ) : (
          <span className="text-gray-600 text-lg leading-none">+</span>
        )}
      </div>

      {/* index */}
      <span
        onClick={() => frame.imageUrl && onSelect()}
        className={`text-xs w-5 flex-shrink-0 text-center cursor-pointer select-none ${
          frame.imageUrl ? "text-gray-400" : "text-gray-600"
        }`}
      >
        {String(idx + 1).padStart(2, "0")}
      </span>

      {/* replace button (only when image exists) */}
      {frame.imageUrl && (
        <button
          onClick={() => inputRef.current?.click()}
          className="text-[10px] text-gray-600 hover:text-gray-300 transition-colors flex-shrink-0"
          title="이미지 교체 Replace"
        >
          교체
        </button>
      )}

      {/* hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files)}
      />

      {/* move + delete */}
      <div className="ml-auto flex items-center gap-0.5 flex-shrink-0">
        <button
          onClick={() => onMove("up")}
          disabled={isFirst}
          className="w-5 h-5 flex items-center justify-center text-gray-600 hover:text-white disabled:opacity-20 text-[10px] transition-colors"
        >▲</button>
        <button
          onClick={() => onMove("down")}
          disabled={isLast}
          className="w-5 h-5 flex items-center justify-center text-gray-600 hover:text-white disabled:opacity-20 text-[10px] transition-colors"
        >▼</button>
        <button
          onClick={onRemove}
          className="w-5 h-5 flex items-center justify-center text-gray-600 hover:text-red-400 text-[10px] ml-0.5 transition-colors"
        >✕</button>
      </div>
    </div>
  );
}
