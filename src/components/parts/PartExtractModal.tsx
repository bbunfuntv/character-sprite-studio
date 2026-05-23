"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { usePartsStore } from "@/stores/partsStore";

const PART_LIST = [
  { id: "head",  name: "머리",   color: "#a78bfa" },
  { id: "body",  name: "몸통",   color: "#60a5fa" },
  { id: "armL",  name: "팔 L",   color: "#4ade80" },
  { id: "armR",  name: "팔 R",   color: "#34d399" },
  { id: "legL",  name: "다리 L", color: "#f87171" },
  { id: "legR",  name: "다리 R", color: "#ef4444" },
];

const DISP_W = 480;
const DISP_H = 520;
const CLOSE_RADIUS = 12; // canvas px — clicking within this snaps to close polygon

type Point = { x: number; y: number }; // always in IMAGE coords

type RectBox = { type: "rect"; x: number; y: number; w: number; h: number; partId: string };
type PolyBox = { type: "poly"; points: Point[]; partId: string };
type Box = RectBox | PolyBox;

type DrawMode = "rect" | "poly";
interface Props { onClose: () => void; }

export default function PartExtractModal({ onClose }: Props) {
  const { setPartImage } = usePartsStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef   = useRef<HTMLInputElement>(null);
  const imgRef    = useRef<HTMLImageElement | null>(null);

  const [imgDataUrl,    setImgDataUrl]    = useState<string | null>(null);
  const [scale,         setScale]         = useState(1);
  const [offset,        setOffset]        = useState({ x: 0, y: 0 });
  const [boxes,         setBoxes]         = useState<Box[]>([]);
  const [selectedPart,  setSelectedPart]  = useState("head");
  const [isDragging,    setIsDragging]    = useState(false);
  const [drawMode,      setDrawMode]      = useState<DrawMode>("rect");

  // Rect drawing state
  const [rectStart, setRectStart] = useState<Point | null>(null); // canvas coords
  const [tempRect,  setTempRect]  = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Polygon drawing state (points in IMAGE coords)
  const [polyPoints,   setPolyPoints]   = useState<Point[]>([]);
  const [cursorCanvas, setCursorCanvas] = useState<Point | null>(null); // canvas coords

  // Background removal state
  const [bgColor,     setBgColor]     = useState<{ r: number; g: number; b: number } | null>(null);
  const [bgTolerance, setBgTolerance] = useState(40);
  const [sampling,    setSampling]    = useState(false);

  // ── Image load ──────────────────────────────────────────────────────────────
  const loadImage = useCallback((dataUrl: string) => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const s = Math.min(DISP_W / img.width, DISP_H / img.height);
      setScale(s);
      setOffset({ x: (DISP_W - img.width * s) / 2, y: (DISP_H - img.height * s) / 2 });
      setImgDataUrl(dataUrl);
      setBoxes([]); setPolyPoints([]);
    };
    img.src = dataUrl;
  }, []);

  const readFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => loadImage(e.target?.result as string);
    reader.readAsDataURL(file);
  }, [loadImage]);

  // ── Coord helpers ────────────────────────────────────────────────────────────
  const toImg   = (cx: number, cy: number) => ({ x: (cx - offset.x) / scale, y: (cy - offset.y) / scale });
  const toCvs   = (ix: number, iy: number) => ({ x: ix * scale + offset.x,   y: iy * scale + offset.y   });
  const cvsDist = (a: Point, b: Point)     => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

  const eventCvs = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  // ── Canvas redraw ────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    const img    = imgRef.current;
    if (!canvas || !img || !imgDataUrl) return;

    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, DISP_W, DISP_H);
    ctx.drawImage(img, offset.x, offset.y, img.width * scale, img.height * scale);

    // Draw committed boxes
    for (const box of boxes) {
      const part = PART_LIST.find((p) => p.id === box.partId)!;
      ctx.strokeStyle = part.color;
      ctx.lineWidth   = 2;
      ctx.setLineDash([]);

      if (box.type === "rect") {
        const { x: cx, y: cy } = toCvs(box.x, box.y);
        const cw = box.w * scale, ch = box.h * scale;
        ctx.strokeRect(cx, cy, cw, ch);
        ctx.fillStyle = part.color + "cc";
        ctx.fillRect(cx, cy, Math.min(cw, 56), 18);
        ctx.fillStyle = "#000"; ctx.font = "bold 11px sans-serif";
        ctx.fillText(part.name, cx + 4, cy + 13);
      } else {
        const pts = box.points.map((p) => toCvs(p.x, p.y));
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = part.color + "33";
        ctx.fill();
        // label at centroid
        const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
        const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
        ctx.fillStyle = part.color + "cc";
        ctx.fillRect(cx - 28, cy - 9, 56, 18);
        ctx.fillStyle = "#000"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(part.name, cx, cy + 4);
        ctx.textAlign = "left";
      }
    }

    // Temp rect (during rect drag)
    if (tempRect) {
      const part = PART_LIST.find((p) => p.id === selectedPart)!;
      ctx.strokeStyle = part.color; ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(tempRect.x, tempRect.y, tempRect.w, tempRect.h);
      ctx.setLineDash([]);
    }

    // In-progress polygon
    if (polyPoints.length > 0) {
      const part = PART_LIST.find((p) => p.id === selectedPart)!;
      const pts  = polyPoints.map((p) => toCvs(p.x, p.y));

      ctx.strokeStyle = part.color; ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      // Preview line to cursor
      if (cursorCanvas) ctx.lineTo(cursorCanvas.x, cursorCanvas.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Anchor dots
      for (let i = 0; i < pts.length; i++) {
        const isFirst = i === 0;
        const nearFirst = cursorCanvas && isFirst && cvsDist(cursorCanvas, pts[0]) < CLOSE_RADIUS;
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, nearFirst ? 8 : 4, 0, Math.PI * 2);
        ctx.fillStyle = nearFirst ? "#fff" : part.color;
        ctx.fill();
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgDataUrl, boxes, tempRect, polyPoints, cursorCanvas, scale, offset, selectedPart]);

  // ── Reset poly on mode change ────────────────────────────────────────────────
  useEffect(() => { setPolyPoints([]); setTempRect(null); setRectStart(null); }, [drawMode]);

  // ── Keyboard: Escape cancels, Enter closes polygon ───────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setPolyPoints([]); setRectStart(null); setTempRect(null); }
      if (e.key === "Enter" && polyPoints.length >= 3) commitPolygon(polyPoints);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polyPoints]);

  // ── Commit helpers ───────────────────────────────────────────────────────────
  const commitRect = (cBox: { x: number; y: number; w: number; h: number }) => {
    const box: RectBox = {
      type: "rect",
      x: (cBox.x - offset.x) / scale, y: (cBox.y - offset.y) / scale,
      w: cBox.w / scale,               h: cBox.h / scale,
      partId: selectedPart,
    };
    finalizeBox(box);
  };

  const commitPolygon = (pts: Point[]) => {
    if (pts.length < 3) return;
    const box: PolyBox = { type: "poly", points: [...pts], partId: selectedPart };
    finalizeBox(box);
    setPolyPoints([]);
  };

  const finalizeBox = (box: Box) => {
    setBoxes((prev) => [...prev.filter((b) => b.partId !== box.partId), box]);
    const drawnIds = new Set([...boxes.map((b) => b.partId), box.partId]);
    const next = PART_LIST.find((p) => !drawnIds.has(p.id));
    if (next) setSelectedPart(next.id);
  };

  // ── Canvas mouse events ──────────────────────────────────────────────────────
  const onMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!imgDataUrl || drawMode !== "rect") return;
    setRectStart(eventCvs(e));
  };

  const onMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = eventCvs(e);
    setCursorCanvas({ x, y });
    if (drawMode === "rect" && rectStart) {
      setTempRect({
        x: Math.min(rectStart.x, x), y: Math.min(rectStart.y, y),
        w: Math.abs(x - rectStart.x), h: Math.abs(y - rectStart.y),
      });
    }
  };

  const onMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (drawMode !== "rect" || !rectStart) return;
    const { x, y } = eventCvs(e);
    const cBox = {
      x: Math.min(rectStart.x, x), y: Math.min(rectStart.y, y),
      w: Math.abs(x - rectStart.x), h: Math.abs(y - rectStart.y),
    };
    if (cBox.w > 8 && cBox.h > 8) commitRect(cBox);
    setRectStart(null); setTempRect(null);
  };

  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    // Eyedropper mode: sample background color on click
    if (sampling && canvasRef.current) {
      const { x, y } = eventCvs(e);
      const ctx = canvasRef.current.getContext("2d")!;
      const px = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
      setBgColor({ r: px[0], g: px[1], b: px[2] });
      setSampling(false);
      return;
    }
    if (!imgDataUrl || drawMode !== "poly") return;
    const cvs = eventCvs(e);

    // Close polygon if clicking near first point
    if (polyPoints.length >= 3) {
      const firstCvs = toCvs(polyPoints[0].x, polyPoints[0].y);
      if (cvsDist(cvs, firstCvs) < CLOSE_RADIUS) {
        commitPolygon(polyPoints);
        return;
      }
    }
    setPolyPoints((prev) => [...prev, toImg(cvs.x, cvs.y)]);
  };

  const onMouseLeave = () => { setCursorCanvas(null); setRectStart(null); setTempRect(null); };

  // ── Extraction ───────────────────────────────────────────────────────────────
  // Other-part polygons are subtracted (destination-out) from each extraction,
  // so e.g. arm areas drawn first are automatically punched out of the body crop.
  const extractAndApply = () => {
    const img = imgRef.current;
    if (!img || boxes.length === 0) return;

    for (const box of boxes) {
      const cvs = document.createElement("canvas");
      const ctx = cvs.getContext("2d")!;

      if (box.type === "rect") {
        cvs.width  = Math.round(Math.max(1, box.w));
        cvs.height = Math.round(Math.max(1, box.h));
        // Draw the rect region
        ctx.drawImage(img, Math.round(box.x), Math.round(box.y), cvs.width, cvs.height, 0, 0, cvs.width, cvs.height);
        // Punch out other parts
        ctx.globalCompositeOperation = "destination-out";
        for (const other of boxes) {
          if (other.partId === box.partId) continue;
          const ox = box.x, oy = box.y;
          if (other.type === "poly") {
            ctx.beginPath();
            ctx.moveTo(other.points[0].x - ox, other.points[0].y - oy);
            for (let i = 1; i < other.points.length; i++)
              ctx.lineTo(other.points[i].x - ox, other.points[i].y - oy);
            ctx.closePath(); ctx.fill();
          } else {
            ctx.fillRect(other.x - ox, other.y - oy, other.w, other.h);
          }
        }
      } else {
        const xs = box.points.map((p) => p.x), ys = box.points.map((p) => p.y);
        const minX = Math.floor(Math.min(...xs)), minY = Math.floor(Math.min(...ys));
        const maxX = Math.ceil(Math.max(...xs)),  maxY = Math.ceil(Math.max(...ys));
        const w = maxX - minX, h = maxY - minY;
        cvs.width = Math.max(1, w); cvs.height = Math.max(1, h);

        // Step 1: draw inside polygon clip
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(box.points[0].x - minX, box.points[0].y - minY);
        for (let i = 1; i < box.points.length; i++)
          ctx.lineTo(box.points[i].x - minX, box.points[i].y - minY);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, minX, minY, w, h, 0, 0, w, h);
        ctx.restore(); // clip removed

        // Step 2: punch out other parts' areas
        ctx.globalCompositeOperation = "destination-out";
        for (const other of boxes) {
          if (other.partId === box.partId) continue;
          if (other.type === "poly") {
            ctx.beginPath();
            ctx.moveTo(other.points[0].x - minX, other.points[0].y - minY);
            for (let i = 1; i < other.points.length; i++)
              ctx.lineTo(other.points[i].x - minX, other.points[i].y - minY);
            ctx.closePath(); ctx.fill();
          } else {
            ctx.fillRect(other.x - minX, other.y - minY, other.w, other.h);
          }
        }
      }

      // Background color removal
      if (bgColor) {
        const idata = ctx.getImageData(0, 0, cvs.width, cvs.height);
        const d = idata.data;
        const { r: br, g: bg, b: bb } = bgColor;
        const tol = bgTolerance;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue;
          const dr = d[i] - br, dg = d[i + 1] - bg, db = d[i + 2] - bb;
          if (Math.sqrt(dr * dr + dg * dg + db * db) < tol) d[i + 3] = 0;
        }
        ctx.putImageData(idata, 0, 0);
      }

      setPartImage(box.partId, cvs.toDataURL("image/png"));
    }
    onClose();
  };

  const partColor = PART_LIST.find((p) => p.id === selectedPart)?.color ?? "#fff";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-[820px] max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 shrink-0">
          <div>
            <h2 className="text-white font-semibold text-sm">✂️ 파츠 영역 추출</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {drawMode === "rect" ? "드래그로 사각형 선택" : "클릭으로 점 추가 → 첫 점 클릭 / Enter로 닫기 · Esc로 취소"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Mode toggle */}
            <div className="flex gap-1 bg-gray-800 rounded-lg p-1">
              <button
                onClick={() => setDrawMode("rect")}
                title="사각형 선택"
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${drawMode === "rect" ? "bg-gray-600 text-white" : "text-gray-400 hover:text-white"}`}
              >
                ▭ 사각형
              </button>
              <button
                onClick={() => setDrawMode("poly")}
                title="폴리곤 선택"
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${drawMode === "poly" ? "bg-gray-600 text-white" : "text-gray-400 hover:text-white"}`}
              >
                ✏️ 패스
              </button>
            </div>
            <button onClick={onClose} className="text-gray-500 hover:text-white w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-800 transition-colors">✕</button>
          </div>
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Canvas */}
          <div className="flex-1 flex items-center justify-center p-4 bg-gray-950">
            {!imgDataUrl ? (
              <div
                onClick={() => fileRef.current?.click()}
                onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) readFile(f); }}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                style={{ width: DISP_W, height: DISP_H }}
                className={`rounded-xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center transition-colors ${isDragging ? "border-violet-500 bg-violet-950/20" : "border-gray-700 hover:border-gray-600"}`}
              >
                <p className="text-4xl mb-3">🖼️</p>
                <p className="text-sm text-gray-400">캐릭터 이미지 드롭 또는 클릭</p>
                <p className="text-xs text-gray-600 mt-1">파츠로 나눌 전신 캐릭터 이미지</p>
              </div>
            ) : (
              <div className="relative">
                <canvas
                  ref={canvasRef}
                  width={DISP_W}
                  height={DISP_H}
                  onMouseDown={onMouseDown}
                  onMouseMove={onMouseMove}
                  onMouseUp={onMouseUp}
                  onClick={onClick}
                  onMouseLeave={onMouseLeave}
                  className="rounded-xl"
                  style={{
                    background: "repeating-conic-gradient(#1e1e2e 0% 25%, #16161e 0% 50%) 0 0 / 16px 16px",
                    cursor: sampling ? "crosshair" : drawMode === "poly" ? "crosshair" : "crosshair",
                    outline: sampling ? "2px solid #f59e0b" : undefined,
                  }}
                />
                {/* Mode indicator badge */}
                <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/60 rounded-full px-2.5 py-1">
                  <span className="w-2 h-2 rounded-full" style={{ background: partColor }} />
                  <span className="text-xs text-white font-medium">
                    {PART_LIST.find((p) => p.id === selectedPart)?.name}
                  </span>
                  <span className="text-xs text-gray-400 ml-1">{drawMode === "rect" ? "▭" : "✏️"}</span>
                </div>
                {/* Polygon in-progress hint */}
                {drawMode === "poly" && polyPoints.length > 0 && (
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/70 rounded-full px-3 py-1 text-xs text-gray-300">
                    {polyPoints.length}개 점 · {polyPoints.length >= 3 ? "첫 점 클릭 또는 Enter로 완료" : `최소 ${3 - polyPoints.length}개 더 필요`}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right panel */}
          <div className="w-52 border-l border-gray-800 p-4 flex flex-col gap-5 overflow-y-auto shrink-0">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-2">파츠 선택</p>
              <div className="flex flex-col gap-0.5">
                {PART_LIST.map((p) => {
                  const drawn  = boxes.some((b) => b.partId === p.id);
                  const active = selectedPart === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => { setSelectedPart(p.id); setPolyPoints([]); }}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${active ? "bg-gray-700 text-white ring-1 ring-gray-500" : "text-gray-400 hover:bg-gray-800 hover:text-white"}`}
                    >
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: p.color }} />
                      <span className="flex-1">{p.name}</span>
                      {drawn && <span className="text-green-400">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {boxes.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-gray-500 uppercase tracking-widest">완료 목록</p>
                  <button onClick={() => setBoxes([])} className="text-xs text-red-400 hover:text-red-300 transition-colors">전체삭제</button>
                </div>
                <div className="flex flex-col gap-1">
                  {boxes.map((box, i) => {
                    const part = PART_LIST.find((p) => p.id === box.partId)!;
                    return (
                      <div key={i} className="flex items-center gap-2 text-xs text-gray-300 bg-gray-800 rounded-lg px-2.5 py-1.5">
                        <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: part.color }} />
                        <span className="flex-1">{part.name}</span>
                        <span className="text-gray-600 text-[10px]">{box.type === "poly" ? "✏️" : "▭"}</span>
                        <button onClick={() => setBoxes((prev) => prev.filter((_, j) => j !== i))} className="text-gray-500 hover:text-red-400 transition-colors">×</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Background removal */}
            {imgDataUrl && (
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-widest mb-2">배경 제거</p>
                <div className="flex items-center gap-2 mb-2">
                  <button
                    onClick={() => setSampling((s) => !s)}
                    title="배경색 스포이드 — 클릭 후 이미지의 배경 영역을 클릭"
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                      sampling
                        ? "bg-amber-600 border-amber-500 text-white"
                        : "bg-gray-800 border-gray-700 text-gray-300 hover:text-white"
                    }`}
                  >
                    💉 스포이드
                  </button>
                  {bgColor ? (
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-5 h-5 rounded border border-gray-600 shrink-0"
                        style={{ background: `rgb(${bgColor.r},${bgColor.g},${bgColor.b})` }}
                      />
                      <button
                        onClick={() => setBgColor(null)}
                        className="text-gray-500 hover:text-red-400 text-xs transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-gray-600">미설정</span>
                  )}
                </div>
                {bgColor && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-gray-500">허용 범위</span>
                      <span className="text-xs text-gray-400">{bgTolerance}</span>
                    </div>
                    <input
                      type="range" min={10} max={120} value={bgTolerance}
                      onChange={(e) => setBgTolerance(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                    <p className="text-[10px] text-gray-600 mt-1">값이 클수록 더 넓은 범위 제거</p>
                  </div>
                )}
                {sampling && (
                  <p className="text-xs text-amber-400 mt-1">이미지에서 배경 영역 클릭</p>
                )}
              </div>
            )}

            {imgDataUrl && (
              <button onClick={() => fileRef.current?.click()} className="text-xs text-gray-600 hover:text-gray-400 transition-colors mt-auto">
                🔄 이미지 교체
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-800 flex items-center gap-3 shrink-0">
          <p className="text-xs text-gray-500 flex-1">
            {!imgDataUrl
              ? "이미지를 먼저 업로드하세요"
              : boxes.length === 0
              ? drawMode === "rect" ? "드래그로 파츠 영역을 선택하세요" : "클릭으로 점을 찍어 패스를 그리세요"
              : `${boxes.length}개 파츠 지정 · 겹치는 파츠는 자동으로 제외됩니다 — 팔 먼저 그리고 몸통을 넉넉히 선택하세요`}
          </p>
          <button
            onClick={extractAndApply}
            disabled={boxes.length === 0}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors bg-emerald-600 hover:bg-emerald-500 disabled:bg-gray-800 disabled:text-gray-600 text-white"
          >
            Parts에 적용 →
          </button>
        </div>
      </div>

      <input ref={fileRef} type="file" accept="image/*" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ""; }} />
    </div>
  );
}
