"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import { useFrameStore } from "@/stores/frameStore";

const W = 400;
const H = 400;

function loadImage(
  url: string,
  cache: Map<string, HTMLImageElement>
): Promise<HTMLImageElement> {
  const cached = cache.get(url);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { cache.set(url, img); resolve(img); };
    img.onerror = reject;
    img.src = url;
  });
}

export default function FrameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const outerRef  = useRef<HTMLDivElement>(null);
  const imgCache  = useRef<Map<string, HTMLImageElement>>(new Map());
  const zoomLvRef = useRef(1);
  const [zoom, setZoom]               = useState(1);
  const [exporting, setExporting]     = useState(false);
  const [exportPct, setExportPct]     = useState(0);

  const frames      = useFrameStore((s) => s.frames);
  const currentFrame = useFrameStore((s) => s.currentFrame);
  const fps         = useFrameStore((s) => s.fps);
  const isPlaying   = useFrameStore((s) => s.isPlaying);
  const transparent = useFrameStore((s) => s.transparent);
  const setPlaying  = useFrameStore((s) => s.setPlaying);

  // ── draw helper ───────────────────────────────────────────────────────────────
  const paintImg = useCallback((ctx: CanvasRenderingContext2D, img: HTMLImageElement) => {
    ctx.clearRect(0, 0, W, H);
    if (!transparent) { ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, 0, W, H); }
    const scale = Math.min(W / img.width, H / img.height);
    const dw = img.width * scale, dh = img.height * scale;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }, [transparent]);

  // ── draw current frame ────────────────────────────────────────────────────────
  const drawFrame = useCallback((index: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);

    const frame = frames[index];
    if (!frame || !frame.imageUrl) return;

    const cached = imgCache.current.get(frame.imageUrl);
    if (cached) { paintImg(ctx, cached); return; }

    const img = new Image();
    img.onload = () => {
      imgCache.current.set(frame.imageUrl, img);
      // only paint if this frame is still current
      if (useFrameStore.getState().currentFrame === index) paintImg(ctx, img);
    };
    img.src = frame.imageUrl;
  }, [frames, paintImg]);

  // ── playback interval ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isPlaying || frames.length === 0) return;
    const id = setInterval(() => useFrameStore.getState().advanceFrame(), 1000 / fps);
    return () => clearInterval(id);
  }, [isPlaying, fps, frames.length]);

  // ── redraw on frame / transparency change ─────────────────────────────────────
  useEffect(() => { drawFrame(currentFrame); }, [currentFrame, frames, drawFrame]);

  // ── scroll zoom ───────────────────────────────────────────────────────────────
  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const f = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomLvRef.current = Math.max(0.25, Math.min(4, zoomLvRef.current * f));
      setZoom(zoomLvRef.current);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ── GIF export ────────────────────────────────────────────────────────────────
  const exportGif = async () => {
    if (frames.length === 0) return;
    setExporting(true);
    setExportPct(0);
    const wasPlaying = useFrameStore.getState().isPlaying;
    setPlaying(false);

    try {
      const GIFEncoder = (await import("gif-encoder-2")).default;
      const enc = new GIFEncoder(W, H);
      enc.setRepeat(0);
      enc.setDelay(Math.round(1000 / fps));
      enc.setQuality(10);
      if (transparent) enc.setTransparent(0x000000);
      enc.start();

      const temp = document.createElement("canvas");
      temp.width = W; temp.height = H;
      const ctx = temp.getContext("2d")!;

      const filledFrames = frames.filter((f) => f.imageUrl);
      for (let i = 0; i < filledFrames.length; i++) {
        const img = await loadImage(filledFrames[i].imageUrl, imgCache.current);
        ctx.clearRect(0, 0, W, H);
        if (!transparent) { ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, 0, W, H); }
        const scale = Math.min(W / img.width, H / img.height);
        const dw = img.width * scale, dh = img.height * scale;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        enc.addFrame(ctx);
        setExportPct(Math.round(((i + 1) / filledFrames.length) * 100));
        await new Promise<void>((r) => setTimeout(r, 0));
      }

      enc.finish();
      const blob = new Blob([enc.out.getData()], { type: "image/gif" });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href = url; a.download = "animation.gif"; a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
      if (wasPlaying) setPlaying(true);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-xs text-gray-500 uppercase tracking-widest">
        {frames.length > 0 ? `Frame ${currentFrame + 1} / ${frames.length}` : "No frames"}
      </p>

      <div
        ref={outerRef}
        style={{ width: W, height: H, zoom }}
        className="rounded-xl border border-gray-700 bg-[#1a1a2e] relative overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          style={{ imageRendering: "pixelated", display: "block" }}
        />
        <div className="absolute bottom-2 right-2 text-xs text-gray-500 bg-gray-900/70 px-1.5 py-0.5 rounded pointer-events-none select-none">
          {Math.round(zoom * 100)}%
        </div>
      </div>

      <button
        onClick={exportGif}
        disabled={frames.length === 0 || exporting}
        className="px-6 py-2.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white rounded-lg text-sm font-medium transition-colors"
      >
        {exporting ? `GIF 생성 중... ${exportPct}%` : "GIF 다운로드"}
      </button>
    </div>
  );
}
