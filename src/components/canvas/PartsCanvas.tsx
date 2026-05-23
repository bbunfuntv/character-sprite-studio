"use client";

import gsap from "gsap";
import { useEffect, useRef, useCallback, useImperativeHandle, forwardRef, useState } from "react";
import { usePartsStore } from "@/stores/partsStore";
import { useMotionStore } from "@/stores/motionStore";
import { buildTimeline } from "@/motion/presets";
import {
  registerGifExport,   unregisterGifExport,
  registerSheetExport, unregisterSheetExport,
  type GifOptions, type SpriteSheetOptions, type OnProgress,
} from "@/export/gifExportBridge";

const W = 400;
const H = 480;
const CX = W / 2;
const CY = H / 2;

const GLOBAL_TARGET_H = H * 0.35; // tallest part → 35% of canvas height

interface BasePos { x: number; y: number; rotation: number; sx: number; sy: number; }

export interface PartsCanvasHandle {
  centerAll: () => void;
}

interface Props { interactive?: boolean; }

// Load texture from any URL including data URLs
function loadTexture(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      const { Texture } = await import("pixi.js");
      resolve(Texture.from(img));
    };
    img.onerror = reject;
    img.src = url;
  });
}

// Corner handle size
const HANDLE_R = 6;

const PartsCanvas = forwardRef<PartsCanvasHandle, Props>(function PartsCanvas({ interactive = false }, ref) {
  const outerRef    = useRef<HTMLDivElement>(null);
  const mountRef    = useRef<HTMLDivElement>(null);
  const zoomLvRef   = useRef(1);
  const [zoom, setZoom] = useState(1);
  const appRef      = useRef<any>(null);
  const spritesRef  = useRef<Map<string, any>>(new Map());
  const baseRef     = useRef<Map<string, BasePos>>(new Map());
  const texCache    = useRef<Map<string, any>>(new Map());
  const tlRef       = useRef<gsap.core.Timeline | null>(null);
  const pendingRef  = useRef(false);
  const selIdRef    = useRef<string | null>(null);
  const selGfxRef   = useRef<any>(null);
  const globalNormRef = useRef(1);
  const dragRef     = useRef<{ id: string; ox: number; oy: number } | null>(null);
  const scaleRef    = useRef<{ id: string; sx0: number; sy0: number; dist0: number; pvX: number; pvY: number } | null>(null);
  const drawSelRef  = useRef<(() => void) | null>(null);

  const { parts } = usePartsStore();

  // ── Center all parts on canvas ────────────────────────────────────────────────
  useImperativeHandle(ref, () => ({
    centerAll() {
      if (spritesRef.current.size === 0) return;

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [, s] of spritesRef.current) {
        const b = s.getBounds();
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.width);
        maxY = Math.max(maxY, b.y + b.height);
      }

      const dx = CX - (minX + maxX) / 2;
      const dy = CY - (minY + maxY) / 2;

      const { setPartTransform, parts: storeParts } = usePartsStore.getState();
      const realIds = new Set(storeParts.filter((p) => p.imageUrl).map((p) => p.id));
      for (const [id, s] of spritesRef.current) {
        s.x += dx;
        s.y += dy;
        // only persist real parts (phantoms auto-follow their source sprite)
        if (realIds.has(id)) {
          setPartTransform(id, { x: Math.round(s.x - CX), y: Math.round(s.y - CY) });
        }
      }

      // update base positions so reset-to-base is correct after centering
      for (const [id, base] of baseRef.current) {
        base.x += dx;
        base.y += dy;
      }

      drawSelRef.current?.();
    },
  }));

  // ── Draw selection overlay ────────────────────────────────────────────────────
  const drawSel = useCallback(() => {
    const gfx = selGfxRef.current;
    if (!gfx) return;
    gfx.clear();
    const id = selIdRef.current;
    if (!id) return;
    const s = spritesRef.current.get(id);
    if (!s) return;

    const b = s.getBounds();
    const x = b.x; const y = b.y; const w = b.width; const h = b.height;

    // bounding box
    gfx.setStrokeStyle({ width: 1, color: 0x7c3aed, alpha: 0.9 });
    gfx.rect(x, y, w, h);
    gfx.stroke();

    // corner handles: TL, TR, BL, BR
    const corners = [
      { cx: x,     cy: y },
      { cx: x + w, cy: y },
      { cx: x,     cy: y + h },
      { cx: x + w, cy: y + h }, // BR = scale handle
    ];
    corners.forEach(({ cx, cy }, i) => {
      gfx.setFillStyle({ color: i === 3 ? 0xf97316 : 0xffffff, alpha: 1 });
      gfx.setStrokeStyle({ width: 1.5, color: 0x7c3aed, alpha: 1 });
      gfx.circle(cx, cy, HANDLE_R);
      gfx.fill();
      gfx.stroke();
    });
  }, []);

  // keep drawSelRef in sync without recreating pixi handlers
  useEffect(() => { drawSelRef.current = drawSel; }, [drawSel]);

  // ── Reset to base ─────────────────────────────────────────────────────────────
  const resetToBase = useCallback(() => {
    if (tlRef.current) { tlRef.current.kill(); tlRef.current = null; }
    for (const [id, base] of baseRef.current) {
      const s = spritesRef.current.get(id);
      if (!s) continue;
      gsap.killTweensOf(s); gsap.killTweensOf(s.scale);
      s.x = base.x; s.y = base.y; s.rotation = base.rotation;
      s.scale.set(base.sx, base.sy);
    }
  }, []);

  // ── Apply motion ──────────────────────────────────────────────────────────────
  const applyMotion = useCallback(() => {
    resetToBase();
    const { selectedMotion, isPlaying, speed, intensity } = useMotionStore.getState();
    if (!selectedMotion || !isPlaying || spritesRef.current.size === 0) return;
    const tl = buildTimeline(selectedMotion, spritesRef.current, intensity);
    tl.timeScale(speed);

    // Side-view walk/run: swap leg stage-order dynamically so the forward-swinging
    // leg always renders on top — works for both phantom and two-real-leg cases.
    if (selectedMotion === "walk" || selectedMotion === "run") {
      const { currentDirection } = usePartsStore.getState();
      if (currentDirection === "left" || currentDirection === "right") {
        const legL = spritesRef.current.get("legL");
        const legR = spritesRef.current.get("legR");
        const app  = appRef.current;
        if (legL && legR && app) {
          const facingRight = currentDirection === "right";
          tl.eventCallback("onUpdate", () => {
            // For right-facing: more positive rotation = more forward = on top.
            // For left-facing:  more negative rotation = more forward = on top.
            const legLFront = facingRight
              ? legL.rotation >= legR.rotation
              : legL.rotation <= legR.rotation;
            const children = app.stage.children as unknown as any[];
            const iL = children.indexOf(legL);
            const iR = children.indexOf(legR);
            if (legLFront && iL < iR) {
              app.stage.setChildIndex(legL, iR);
            } else if (!legLFront && iR < iL) {
              app.stage.setChildIndex(legR, iL);
            }
          });
        }
      }
    }

    tlRef.current = tl;
  }, [resetToBase]);

  // ── Render parts ──────────────────────────────────────────────────────────────
  const renderParts = useCallback(async (partList: typeof parts) => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    const app = appRef.current;
    if (!app) { pendingRef.current = false; return; }

    resetToBase();
    app.stage.removeChildren();
    spritesRef.current.clear(); baseRef.current.clear();

    const { Sprite, Graphics } = await import("pixi.js");

    const sorted = [...partList].filter((p) => p.imageUrl).sort((a, b) => a.zIndex - b.zIndex);
    if (sorted.length === 0) { pendingRef.current = false; return; }

    // Phase 1 — load all textures (supports data URLs via new Image())
    const loaded: { part: (typeof sorted)[0]; tex: any }[] = [];
    for (const part of sorted) {
      let tex = texCache.current.get(part.imageUrl);
      if (!tex) {
        try {
          tex = await loadTexture(part.imageUrl);
          texCache.current.set(part.imageUrl, tex);
        } catch { continue; }
      }
      loaded.push({ part, tex });
    }
    if (loaded.length === 0) { pendingRef.current = false; return; }

    // Phase 2 — global scale so all parts keep proportions relative to tallest
    const maxTexH = Math.max(...loaded.map(({ tex }) => tex.height), 1);
    const globalNorm = Math.min(1, GLOBAL_TARGET_H / maxTexH);
    globalNormRef.current = globalNorm;

    // Phase 3 — create sprites
    for (const { part, tex } of loaded) {
      const s = new Sprite(tex);
      s.anchor.set(part.pivot.x, part.pivot.y);
      s.x = CX + part.x; s.y = CY + part.y;
      s.rotation = (part.rotation * Math.PI) / 180;
      s.scale.set(globalNorm * part.scale);

      if (interactive) {
        s.eventMode = "static";
        s.cursor = "grab";
        s.on("pointerdown", (e: any) => {
          e.stopPropagation();
          selIdRef.current = part.id;
          drawSelRef.current?.();
          dragRef.current = { id: part.id, ox: e.global.x - s.x, oy: e.global.y - s.y };
          scaleRef.current = null;
          s.cursor = "grabbing";
        });
      }

      app.stage.addChild(s);
      spritesRef.current.set(part.id, s);
      baseRef.current.set(part.id, { x: s.x, y: s.y, rotation: s.rotation, sx: s.scale.x, sy: s.scale.y });
    }

    // Phase 3.5 — Phantom back-limbs for side-view
    // When left/right direction has only ONE of each arm/leg pair uploaded,
    // auto-generate the missing "back limb" from the same texture.
    //
    // Legs: alpha=1, inserted just BEFORE the real leg in stage child order.
    //   → Painter's algorithm: front leg renders on top, naturally covers overlap.
    //   → Parts of the back leg extending beyond the front leg are fully visible.
    // Arms: alpha=0.5 + slightly smaller, inserted before body (dimmed = depth cue).
    const { currentDirection } = usePartsStore.getState();
    if (currentDirection === "left" || currentDirection === "right") {
      // xSign: +1 for right-facing (forward = +x), -1 for left-facing
      const xSign = currentDirection === "right" ? 1 : -1;
      const limbPairs: [string, string][] = [["armL", "armR"], ["legL", "legR"]];
      for (const [idA, idB] of limbPairs) {
        const sA = spritesRef.current.get(idA);
        const sB = spritesRef.current.get(idB);
        if (!!sA === !!sB) continue; // both present or both absent — skip

        const sourceId  = sA ? idA : idB;
        const phantomId = sA ? idB : idA;
        const src = spritesRef.current.get(sourceId)!;
        const isLeg = idA.startsWith("leg");

        const ph = new Sprite(src.texture);
        ph.anchor.set(src.anchor.x, src.anchor.y);
        ph.rotation = src.rotation;

        if (isLeg) {
          // Same height as front leg, shifted backward (opposite of facing dir)
          ph.x = src.x - xSign * 12;
          ph.y = src.y;
          ph.scale.set(src.scale.x * 0.92, src.scale.y * 0.92);
          ph.alpha = 1.0;
          // Insert AT the real leg's current child index → pushes real leg one slot up
          // Result: phantom (back) renders before real leg (front)
          const idx = app.stage.children.indexOf(src as any);
          app.stage.addChildAt(ph, Math.max(0, idx));
        } else {
          // Arm: same height as front arm, shifted backward + dimmed
          ph.x = src.x - xSign * 9;
          ph.y = src.y;
          ph.scale.set(src.scale.x * 0.88, src.scale.y * 0.88);
          ph.alpha = 0.55;
          const bodySprite = spritesRef.current.get("body");
          if (bodySprite) {
            const idx = app.stage.children.indexOf(bodySprite as any);
            app.stage.addChildAt(ph, Math.max(0, idx));
          } else {
            app.stage.addChildAt(ph, 0);
          }
        }

        spritesRef.current.set(phantomId, ph);
        baseRef.current.set(phantomId, { x: ph.x, y: ph.y, rotation: ph.rotation, sx: ph.scale.x, sy: ph.scale.y });
      }
    }

    // Selection overlay — always on top
    if (interactive) {
      const gfx = new Graphics();
      gfx.eventMode = "static";
      gfx.zIndex = 9999;
      selGfxRef.current = gfx;
      app.stage.addChild(gfx);

      // Scale handle (BR corner) pointerdown
      gfx.on("pointerdown", (e: any) => {
        const id = selIdRef.current;
        if (!id) return;
        const s = spritesRef.current.get(id);
        if (!s) return;
        const b = s.getBounds();
        const brX = b.x + b.width;
        const brY = b.y + b.height;
        const dx = e.global.x - brX;
        const dy = e.global.y - brY;
        if (Math.sqrt(dx * dx + dy * dy) <= HANDLE_R * 2) {
          e.stopPropagation();
          const pvX = s.x - (b.width  * (1 - s.anchor.x));
          const pvY = s.y - (b.height * (1 - s.anchor.y));
          const dist0 = Math.sqrt((e.global.x - pvX) ** 2 + (e.global.y - pvY) ** 2);
          scaleRef.current = { id, sx0: s.scale.x, sy0: s.scale.y, dist0, pvX, pvY };
          dragRef.current = null;
        }
      });
    }

    pendingRef.current = false;

    if (!interactive) applyMotion();
  }, [resetToBase, applyMotion, interactive]);

  // ── Stage-level pointer events for drag / scale ───────────────────────────────
  const setupStageEvents = useCallback((app: any) => {
    app.stage.eventMode = "static";
    app.stage.hitArea = { contains: () => true };

    app.stage.on("pointermove", (e: any) => {
      if (dragRef.current) {
        const { id, ox, oy } = dragRef.current;
        const s = spritesRef.current.get(id);
        if (!s) return;
        s.x = e.global.x - ox;
        s.y = e.global.y - oy;
        drawSelRef.current?.();
      } else if (scaleRef.current) {
        const { id, sx0, sy0, dist0, pvX, pvY } = scaleRef.current;
        const s = spritesRef.current.get(id);
        if (!s) return;
        const dist = Math.sqrt((e.global.x - pvX) ** 2 + (e.global.y - pvY) ** 2);
        const ratio = dist / dist0;
        s.scale.set(sx0 * ratio, sy0 * ratio);
        drawSelRef.current?.();
      }
    });

    app.stage.on("pointerup", () => {
      if (dragRef.current) {
        const { id } = dragRef.current;
        const s = spritesRef.current.get(id);
        if (s) {
          s.cursor = "grab";
          usePartsStore.getState().setPartTransform(id, {
            x: Math.round(s.x - CX),
            y: Math.round(s.y - CY),
          });
        }
        dragRef.current = null;
      } else if (scaleRef.current) {
        const { id } = scaleRef.current;
        const s = spritesRef.current.get(id);
        if (s) {
          usePartsStore.getState().setPartTransform(id, {
            scale: s.scale.x / globalNormRef.current,
          });
        }
        scaleRef.current = null;
      }
    });

    // Deselect on empty stage click
    app.stage.on("pointerdown", () => {
      if (!dragRef.current && !scaleRef.current) {
        selIdRef.current = null;
        drawSelRef.current?.();
      }
    });
  }, []);

  // ── Shared frame-capture helper ───────────────────────────────────────────────
  const captureFrames = useCallback(async (
    fps: number,
    onEachFrame: (ctx: CanvasRenderingContext2D, index: number, total: number) => void,
    onProgress: OnProgress
  ) => {
    const app = appRef.current;
    const tl  = tlRef.current;
    if (!app) throw new Error("Canvas not initialized");
    if (!tl)  throw new Error("Play a motion first");
    const cycleDuration = tl.duration();
    if (cycleDuration <= 0) throw new Error("Motion has zero duration");

    const frameCount = Math.max(1, Math.ceil(cycleDuration * fps));
    const temp = document.createElement("canvas");
    temp.width = W; temp.height = H;
    const ctx  = temp.getContext("2d")!;

    const wasPaused = tl.paused();
    const savedTime = tl.time();
    tl.pause();

    for (let i = 0; i < frameCount; i++) {
      tl.seek((i / frameCount) * cycleDuration);
      try { app.renderer.render(app.stage); } catch { /* ignore */ }
      onEachFrame(ctx, i, frameCount);
      onProgress(i + 1, frameCount);
      await new Promise<void>((r) => setTimeout(r, 0));
    }

    tl.seek(savedTime);
    if (!wasPaused) tl.play();

    return { frameCount, temp };
  }, []);

  // ── GIF export ────────────────────────────────────────────────────────────────
  const doExportGif = useCallback(async (options: GifOptions, onProgress: OnProgress) => {
    const { fps, quality, loop, transparent } = options;
    const GIFEncoder = (await import("gif-encoder-2")).default;

    const enc = new GIFEncoder(W, H);
    enc.setRepeat(loop ? 0 : -1);
    enc.setDelay(Math.round(1000 / fps));
    enc.setQuality(quality);
    enc.start();

    await captureFrames(fps, (ctx) => {
      ctx.clearRect(0, 0, W, H);
      if (!transparent) { ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, 0, W, H); }
      ctx.drawImage(appRef.current!.canvas as HTMLCanvasElement, 0, 0);
      enc.addFrame(ctx);
    }, onProgress);

    enc.finish();
    const blob = new Blob([enc.out.getData()], { type: "image/gif" });
    download(blob, "animation.gif");
  }, [captureFrames]);

  // ── Sprite Sheet export ───────────────────────────────────────────────────────
  const doExportSheet = useCallback(async (options: SpriteSheetOptions, onProgress: OnProgress) => {
    const { fps, columns } = options;

    const cycleDuration = tlRef.current?.duration() ?? 0;
    if (cycleDuration <= 0) throw new Error("Play a motion first");
    const frameCount = Math.max(1, Math.ceil(cycleDuration * fps));

    const cols = Math.min(columns, frameCount);
    const rows = Math.ceil(frameCount / cols);
    const sheet = document.createElement("canvas");
    sheet.width = W * cols; sheet.height = H * rows;
    const sCtx = sheet.getContext("2d")!;
    sCtx.fillStyle = "#1a1a2e";
    sCtx.fillRect(0, 0, sheet.width, sheet.height);

    await captureFrames(fps, (ctx, i) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(appRef.current!.canvas as HTMLCanvasElement, 0, 0);
      sCtx.drawImage(ctx.canvas, (i % cols) * W, Math.floor(i / cols) * H);
    }, onProgress);

    sheet.toBlob((blob) => { if (blob) download(blob, "sprite_sheet.png"); });
  }, [captureFrames]);

  // ── Wheel zoom ────────────────────────────────────────────────────────────────
  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomLvRef.current = Math.max(0.25, Math.min(4, zoomLvRef.current * factor));
      setZoom(zoomLvRef.current);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ── Init ──────────────────────────────────────────────────────────────────────
  useEffect(() => {
    let destroyed = false;
    (async () => {
      const { Application } = await import("pixi.js");
      const app = new Application();
      await app.init({ width: W, height: H, backgroundAlpha: 0, antialias: true, preserveDrawingBuffer: true });
      if (destroyed) { app.destroy(true); return; }
      if (mountRef.current) { mountRef.current.innerHTML = ""; mountRef.current.appendChild(app.canvas); }
      appRef.current = app;
      if (interactive) setupStageEvents(app);
    })();
    registerGifExport(doExportGif);
    registerSheetExport(doExportSheet);
    return () => {
      destroyed = true;
      unregisterGifExport(); unregisterSheetExport();
      tlRef.current?.kill();
      appRef.current?.destroy(true); appRef.current = null;
      texCache.current.clear();
    };
  }, [doExportGif, doExportSheet, interactive, setupStageEvents]);

  useEffect(() => {
    const t = setTimeout(() => renderParts(parts), 50);
    return () => clearTimeout(t);
  }, [parts, renderParts]);

  const { selectedMotion, isPlaying, speed, intensity } = useMotionStore();
  useEffect(() => {
    if (!interactive) applyMotion();
  }, [selectedMotion, isPlaying, speed, intensity, applyMotion, interactive]);

  return (
    <div
      ref={outerRef}
      className="rounded-xl overflow-hidden border border-gray-700 relative"
      style={{ width: W, height: H, background: "#1a1a2e", zoom }}
    >
      <div ref={mountRef} style={{ width: W, height: H }} />
      <div className="absolute bottom-2 right-2 text-xs text-gray-500 bg-gray-900/70 px-1.5 py-0.5 rounded pointer-events-none select-none">
        {Math.round(zoom * 100)}%
      </div>
    </div>
  );
});

export default PartsCanvas;

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a   = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
