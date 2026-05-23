"use client";

import { useRef, useEffect, useImperativeHandle, forwardRef } from "react";
import { useSheetStore } from "@/stores/sheetStore";

const SLOT_SIZE = 160;
const PADDING = 24;
const LABEL_HEIGHT = 28;
const TITLE_HEIGHT = 48;
const COLS = 3;

export interface SheetCanvasHandle {
  exportPng: () => void;
}

const SheetCanvas = forwardRef<SheetCanvasHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { slots, sheetTitle } = useSheetStore();

  const ROWS = Math.ceil(slots.length / COLS);
  const canvasWidth = COLS * (SLOT_SIZE + PADDING) + PADDING;
  const canvasHeight = TITLE_HEIGHT + ROWS * (SLOT_SIZE + LABEL_HEIGHT + PADDING) + PADDING;

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    ctx.fillStyle = "#f0f0f0";
    ctx.font = "bold 20px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(sheetTitle, canvasWidth / 2, TITLE_HEIGHT - 12);

    slots.forEach((slot, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const x = PADDING + col * (SLOT_SIZE + PADDING);
      const y = TITLE_HEIGHT + PADDING + row * (SLOT_SIZE + LABEL_HEIGHT + PADDING);

      ctx.strokeStyle = "#3a3a5c";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, SLOT_SIZE, SLOT_SIZE);

      if (slot.imageUrl) {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(SLOT_SIZE / img.width, SLOT_SIZE / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          const drawX = x + (SLOT_SIZE - drawW) / 2;
          const drawY = y + (SLOT_SIZE - drawH) / 2;
          ctx.drawImage(img, drawX, drawY, drawW, drawH);
        };
        img.src = slot.imageUrl;
      } else {
        ctx.fillStyle = "#2a2a3e";
        ctx.fillRect(x, y, SLOT_SIZE, SLOT_SIZE);
      }

      ctx.fillStyle = "#a0a0c0";
      ctx.font = "13px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(slot.label, x + SLOT_SIZE / 2, y + SLOT_SIZE + 18);
    });
  };

  useEffect(() => {
    draw();
  }, [slots, sheetTitle]);

  useImperativeHandle(ref, () => ({
    exportPng: () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      // Re-draw synchronously with loaded images
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#1a1a2e";
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      ctx.fillStyle = "#f0f0f0";
      ctx.font = "bold 20px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(sheetTitle, canvasWidth / 2, TITLE_HEIGHT - 12);

      const drawPromises = slots.map((slot, i) => {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const x = PADDING + col * (SLOT_SIZE + PADDING);
        const y = TITLE_HEIGHT + PADDING + row * (SLOT_SIZE + LABEL_HEIGHT + PADDING);

        ctx.strokeStyle = "#3a3a5c";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, SLOT_SIZE, SLOT_SIZE);

        ctx.fillStyle = "#a0a0c0";
        ctx.font = "13px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(slot.label, x + SLOT_SIZE / 2, y + SLOT_SIZE + 18);

        if (!slot.imageUrl) {
          ctx.fillStyle = "#2a2a3e";
          ctx.fillRect(x, y, SLOT_SIZE, SLOT_SIZE);
          return Promise.resolve();
        }

        return new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            const scale = Math.min(SLOT_SIZE / img.width, SLOT_SIZE / img.height);
            const drawW = img.width * scale;
            const drawH = img.height * scale;
            const drawX = x + (SLOT_SIZE - drawW) / 2;
            const drawY = y + (SLOT_SIZE - drawH) / 2;
            ctx.drawImage(img, drawX, drawY, drawW, drawH);
            resolve();
          };
          img.src = slot.imageUrl!;
        });
      });

      Promise.all(drawPromises).then(() => {
        canvas.toBlob((blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${sheetTitle.replace(/\s+/g, "_")}_sheet.png`;
          a.click();
          URL.revokeObjectURL(url);
        });
      });
    },
  }));

  return (
    <canvas
      ref={canvasRef}
      width={canvasWidth}
      height={canvasHeight}
      className="rounded-lg border border-gray-700"
      style={{ maxWidth: "100%", imageRendering: "pixelated" }}
    />
  );
});

SheetCanvas.displayName = "SheetCanvas";
export default SheetCanvas;
