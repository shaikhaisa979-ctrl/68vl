import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eraser,
  Lock,
  PaintBucket,
  Paintbrush,
  Rainbow,
  Sparkles,
  Sticker,
  Undo2,
  Unlock,
  Volume2,
} from 'lucide-react';
import type { ArabicLetterItem } from '../utils/arabicAlphabet';
import {
  playGentleRetry,
  playSuccessChime,
  playTapChime,
  speakArabic,
} from '../utils/soundFx';

interface LetterColoringStudioProps {
  item: ArabicLetterItem;
  isColored: boolean;
  onCompleteColoring: (letter: string) => Promise<void>;
}

type ColoringTool = 'fill' | 'brush' | 'rainbow' | 'sticker' | 'eraser';

const CANVAS_W = 560;
const CANVAS_H = 360;

const COLOR_SWATCHES = [
  { id: 'red', hex: '#EF4444', label: 'أحمر' },
  { id: 'orange', hex: '#F97316', label: 'برتقالي' },
  { id: 'yellow', hex: '#FACC15', label: 'أصفر' },
  { id: 'green', hex: '#22C55E', label: 'أخضر' },
  { id: 'teal', hex: '#14B8A6', label: 'فيروزي' },
  { id: 'sky', hex: '#0EA5E9', label: 'سماوي' },
  { id: 'blue', hex: '#2563EB', label: 'أزرق' },
  { id: 'purple', hex: '#9333EA', label: 'بنفسجي' },
  { id: 'pink', hex: '#EC4899', label: 'وردي' },
  { id: 'brown', hex: '#92400E', label: 'بني' },
];

const BRUSH_SIZES = [
  { id: 'sm', size: 16, label: 'صغير' },
  { id: 'md', size: 30, label: 'وسط' },
  { id: 'lg', size: 48, label: 'كبير' },
] as const;

const STICKER_OPTIONS = ['⭐', '🌸', '🦋', '💖', '🌈', '👑'];

function createOffscreenCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function LetterColoringStudio({
  item,
  isColored,
  onCompleteColoring,
}: LetterColoringStudioProps) {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const outlineCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const savedPaintByLetterRef = useRef<Map<string, ImageData>>(new Map());
  const undoStackRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const rainbowHueRef = useRef(0);

  const [selectedColor, setSelectedColor] = useState(COLOR_SWATCHES[0].hex);
  const [tool, setTool] = useState<ColoringTool>('brush');
  const [brushSize, setBrushSize] = useState<number>(BRUSH_SIZES[1].size);
  const [selectedSticker, setSelectedSticker] = useState<string>(STICKER_OPTIONS[0]);
  const [keepInsideLetter, setKeepInsideLetter] = useState(true);
  const [canUndo, setCanUndo] = useState(false);
  const [fillPercent, setFillPercent] = useState(0);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'hint';
    text: string;
  } | null>(null);

  const ensureBuffers = () => {
    if (!paintCanvasRef.current) {
      paintCanvasRef.current = createOffscreenCanvas(CANVAS_W, CANVAS_H);
    }
    if (!maskCanvasRef.current) {
      maskCanvasRef.current = createOffscreenCanvas(CANVAS_W, CANVAS_H);
    }
    if (!outlineCanvasRef.current) {
      outlineCanvasRef.current = createOffscreenCanvas(CANVAS_W, CANVAS_H);
    }
    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = createOffscreenCanvas(CANVAS_W, CANVAS_H);
    }
  };

  const measureGlyphInkBounds = (
    ctx: CanvasRenderingContext2D,
    text: string,
    fontSpec: string
  ) => {
    const probeX = CANVAS_W / 2;
    const probeY = CANVAS_H / 2;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.save();
    ctx.font = fontSpec;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillStyle = '#000000';
    ctx.fillText(text, probeX, probeY);
    ctx.restore();

    const data = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
    let minX = CANVAS_W;
    let minY = CANVAS_H;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < CANVAS_H; y += 1) {
      const rowOffset = y * CANVAS_W * 4;
      for (let x = 0; x < CANVAS_W; x += 1) {
        if (data[rowOffset + x * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    if (maxY < minY) {
      return null;
    }

    return {
      probeX,
      probeY,
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    };
  };

  const buildLetterStencils = (letter: string) => {
    ensureBuffers();
    const mask = maskCanvasRef.current!;
    const outline = outlineCanvasRef.current!;
    const scratch = scratchCanvasRef.current!;
    const mCtx = mask.getContext('2d')!;
    const oCtx = outline.getContext('2d')!;
    const sCtx = scratch.getContext('2d')!;

    type GlyphSpec = {
      text: string;
      fontSpec: string;
      x: number;
      y: number;
      maskWidth: number;
      outerWidth: number;
    };

    const specs: GlyphSpec[] = [];

    if (letter === 'أ') {
      // Render Alif stem ('ا') and Hamza ('ء') as two clearly separated shapes with a crisp space between them
      const alifFontSpec = '800 190px Cairo, Tajawal, sans-serif';
      const hamzaFontSpec = '800 160px Cairo, Tajawal, sans-serif';
      const alifMaskW = 26;
      const alifOuterW = 36;
      const hamzaMaskW = 20;
      const hamzaOuterW = 28;
      const alifPad = alifOuterW / 2;
      const hamzaPad = hamzaOuterW / 2;

      const alifBounds = measureGlyphInkBounds(sCtx, 'ا', alifFontSpec);
      const hamzaBounds = measureGlyphInkBounds(sCtx, 'ء', hamzaFontSpec);

      if (alifBounds && hamzaBounds) {
        const baseWithoutGap =
          hamzaPad + hamzaBounds.height + hamzaPad + alifPad + alifBounds.height + alifPad;
        const visibleGap = Math.max(22, Math.min(30, CANVAS_H - 32 - baseWithoutGap));
        const rawInkGap = visibleGap + hamzaPad + alifPad;
        const totalVisualHeight = baseWithoutGap + visibleGap;
        const topVisualY = Math.max(14, Math.round((CANVAS_H - totalVisualHeight) / 2));

        const hamzaInkTopY = topVisualY + hamzaPad;
        const hamzaY = hamzaInkTopY - (hamzaBounds.minY - hamzaBounds.probeY);
        const hamzaX =
          CANVAS_W / 2 - ((hamzaBounds.minX + hamzaBounds.maxX) / 2 - hamzaBounds.probeX);

        const alifInkTopY = hamzaInkTopY + hamzaBounds.height + rawInkGap;
        const alifY = alifInkTopY - (alifBounds.minY - alifBounds.probeY);
        const alifX =
          CANVAS_W / 2 - ((alifBounds.minX + alifBounds.maxX) / 2 - alifBounds.probeX);

        specs.push(
          {
            text: 'ء',
            fontSpec: hamzaFontSpec,
            x: hamzaX,
            y: hamzaY,
            maskWidth: hamzaMaskW,
            outerWidth: hamzaOuterW,
          },
          {
            text: 'ا',
            fontSpec: alifFontSpec,
            x: alifX,
            y: alifY,
            maskWidth: alifMaskW,
            outerWidth: alifOuterW,
          }
        );
      } else {
        specs.push(
          {
            text: 'ء',
            fontSpec: hamzaFontSpec,
            x: CANVAS_W / 2,
            y: 78,
            maskWidth: hamzaMaskW,
            outerWidth: hamzaOuterW,
          },
          {
            text: 'ا',
            fontSpec: alifFontSpec,
            x: CANVAS_W / 2,
            y: 235,
            maskWidth: alifMaskW,
            outerWidth: alifOuterW,
          }
        );
      }
    } else {
      specs.push({
        text: letter,
        fontSpec: '800 220px Cairo, Tajawal, sans-serif',
        x: CANVAS_W / 2,
        y: CANVAS_H / 2 + 10,
        maskWidth: 28,
        outerWidth: 38,
      });
    }

    // 1. Wide, plump bubble-letter interior mask so kids can easily color & flood-fill inside
    mCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    for (const spec of specs) {
      mCtx.save();
      mCtx.font = spec.fontSpec;
      mCtx.textAlign = 'center';
      mCtx.textBaseline = 'middle';
      mCtx.direction = 'rtl';
      mCtx.lineJoin = 'round';
      mCtx.miterLimit = 2;
      mCtx.fillStyle = '#000000';
      mCtx.strokeStyle = '#000000';
      mCtx.lineWidth = spec.maskWidth;
      mCtx.fillText(spec.text, spec.x, spec.y);
      mCtx.strokeText(spec.text, spec.x, spec.y);
      mCtx.restore();
    }

    // 2. Crisp outer contour ring around the plump bubble letter (transparent inside)
    oCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    for (const spec of specs) {
      oCtx.save();
      oCtx.font = spec.fontSpec;
      oCtx.textAlign = 'center';
      oCtx.textBaseline = 'middle';
      oCtx.direction = 'rtl';
      oCtx.lineJoin = 'round';
      oCtx.miterLimit = 2;
      oCtx.lineWidth = spec.outerWidth;
      oCtx.strokeStyle = '#1E293B';
      oCtx.strokeText(spec.text, spec.x, spec.y);
      oCtx.restore();
    }

    for (const spec of specs) {
      oCtx.save();
      oCtx.globalCompositeOperation = 'destination-out';
      oCtx.font = spec.fontSpec;
      oCtx.textAlign = 'center';
      oCtx.textBaseline = 'middle';
      oCtx.direction = 'rtl';
      oCtx.lineJoin = 'round';
      oCtx.miterLimit = 2;
      oCtx.fillStyle = '#000000';
      oCtx.strokeStyle = '#000000';
      oCtx.lineWidth = spec.maskWidth;
      oCtx.fillText(spec.text, spec.x, spec.y);
      oCtx.strokeText(spec.text, spec.x, spec.y);
      oCtx.restore();
    }
  };

  const computeLetterCoverage = (): number => {
    const mask = maskCanvasRef.current;
    const paint = paintCanvasRef.current;
    if (!mask || !paint) return 0;
    const mData = mask.getContext('2d')!.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
    const pData = paint.getContext('2d')!.getImageData(0, 0, CANVAS_W, CANVAS_H).data;

    let maskCount = 0;
    let paintedCount = 0;
    for (let i = 3; i < mData.length; i += 16) {
      if (mData[i] > 40) {
        maskCount += 1;
        if (pData[i] > 20) {
          paintedCount += 1;
        }
      }
    }
    if (maskCount === 0) return 0;
    return Math.min(100, Math.round((paintedCount / maskCount) * 100));
  };

  const compositeDisplay = (insideOnly = keepInsideLetter) => {
    const display = displayCanvasRef.current;
    const paint = paintCanvasRef.current;
    const mask = maskCanvasRef.current;
    const outline = outlineCanvasRef.current;
    const scratch = scratchCanvasRef.current;
    if (!display || !paint || !mask || !outline || !scratch) return;

    const dCtx = display.getContext('2d')!;
    const sCtx = scratch.getContext('2d')!;

    // 1. Bright white coloring book page
    dCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    dCtx.fillStyle = '#FFFFFF';
    dCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle soft dot paper guide
    dCtx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    for (let x = 28; x < CANVAS_W; x += 36) {
      for (let y = 28; y < CANVAS_H; y += 36) {
        dCtx.beginPath();
        dCtx.arc(x, y, 1.5, 0, Math.PI * 2);
        dCtx.fill();
      }
    }

    // 2. Soft pastel silhouette inside the letter so the hollow area is clearly visible
    sCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    sCtx.drawImage(mask, 0, 0);
    sCtx.save();
    sCtx.globalCompositeOperation = 'source-in';
    sCtx.fillStyle = 'rgba(224, 231, 255, 0.65)';
    sCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    sCtx.restore();
    dCtx.drawImage(scratch, 0, 0);

    // 3. Paint strokes (clipped inside letter when keepInsideLetter is active)
    if (insideOnly) {
      sCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      sCtx.drawImage(paint, 0, 0);
      sCtx.save();
      sCtx.globalCompositeOperation = 'destination-in';
      sCtx.drawImage(mask, 0, 0);
      sCtx.restore();
      dCtx.drawImage(scratch, 0, 0);
    } else {
      dCtx.drawImage(paint, 0, 0);
    }

    // 4. Crisp outer contour outline on top
    dCtx.drawImage(outline, 0, 0);
  };

  const pushUndoSnapshot = () => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    const snap = paint.getContext('2d')!.getImageData(0, 0, CANVAS_W, CANVAS_H);
    undoStackRef.current = [...undoStackRef.current.slice(-14), snap];
    setCanUndo(true);
  };

  useEffect(() => {
    ensureBuffers();
    buildLetterStencils(item.letter);

    const pCtx = paintCanvasRef.current!.getContext('2d')!;
    const saved = savedPaintByLetterRef.current.get(item.letter);
    if (saved) {
      pCtx.putImageData(saved, 0, 0);
    } else {
      pCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    }
    undoStackRef.current = [];
    setCanUndo(false);
    setFeedback(null);
    compositeDisplay(keepInsideLetter);
    setFillPercent(computeLetterCoverage());

    let cancelled = false;
    const refreshFonts = async () => {
      try {
        await document.fonts?.load('800 220px Cairo');
        await document.fonts?.ready;
      } catch {
        // ignore font loading failures
      }
      if (cancelled) return;
      buildLetterStencils(item.letter);
      compositeDisplay(keepInsideLetter);
      setFillPercent(computeLetterCoverage());
    };
    void refreshFonts();

    return () => {
      cancelled = true;
    };
  }, [item.letter]);

  useEffect(() => {
    compositeDisplay(keepInsideLetter);
  }, [keepInsideLetter]);

  const persistCurrentLetterInSession = () => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    const snap = paint.getContext('2d')!.getImageData(0, 0, CANVAS_W, CANVAS_H);
    savedPaintByLetterRef.current.set(item.letter, snap);
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(CANVAS_W - 1, ((e.clientX - rect.left) * CANVAS_W) / rect.width)),
      y: Math.max(0, Math.min(CANVAS_H - 1, ((e.clientY - rect.top) * CANVAS_H) / rect.height)),
    };
  };

  const runFloodFillAt = (rawX: number, rawY: number) => {
    const paint = paintCanvasRef.current;
    const mask = maskCanvasRef.current;
    const outline = outlineCanvasRef.current;
    if (!paint || !mask || !outline) return false;

    const pCtx = paint.getContext('2d')!;
    const paintImg = pCtx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    const pData = paintImg.data;
    const mData = mask.getContext('2d')!.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
    const oData = outline.getContext('2d')!.getImageData(0, 0, CANVAS_W, CANVAS_H).data;

    let sx = Math.round(rawX);
    let sy = Math.round(rawY);

    // When locked inside letter, snap slightly if child tapped near the border
    if (keepInsideLetter && mData[(sy * CANVAS_W + sx) * 4 + 3] <= 30) {
      let found = false;
      for (let r = 2; r <= 18 && !found; r += 2) {
        for (let dy = -r; dy <= r && !found; dy += 2) {
          for (let dx = -r; dx <= r && !found; dx += 2) {
            const nx = sx + dx;
            const ny = sy + dy;
            if (nx >= 0 && nx < CANVAS_W && ny >= 0 && ny < CANVAS_H) {
              if (mData[(ny * CANVAS_W + nx) * 4 + 3] > 30) {
                sx = nx;
                sy = ny;
                found = true;
              }
            }
          }
        }
      }
      if (!found) return false;
    }

    const startIdx = (sy * CANVAS_W + sx) * 4;
    if (!keepInsideLetter && oData[startIdx + 3] > 140) {
      return false;
    }

    const [fillR, fillG, fillB] = hexToRgb(selectedColor);
    const tr = pData[startIdx];
    const tg = pData[startIdx + 1];
    const tb = pData[startIdx + 2];
    const ta = pData[startIdx + 3];

    if (
      ta > 235 &&
      Math.abs(tr - fillR) < 12 &&
      Math.abs(tg - fillG) < 12 &&
      Math.abs(tb - fillB) < 12
    ) {
      return false;
    }

    const total = CANVAS_W * CANVAS_H;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const startPixel = sy * CANVAS_W + sx;
    queue[tail++] = startPixel;
    visited[startPixel] = 1;

    const matchesTarget = (pIdx: number): boolean => {
      const i = pIdx * 4;
      if (keepInsideLetter) {
        if (mData[i + 3] <= 20) return false;
      } else {
        if (oData[i + 3] > 130) return false;
      }
      const dr = Math.abs(pData[i] - tr);
      const dg = Math.abs(pData[i + 1] - tg);
      const db = Math.abs(pData[i + 2] - tb);
      const da = Math.abs(pData[i + 3] - ta);
      return dr + dg + db + da <= 110;
    };

    while (head < tail) {
      const p = queue[head++];
      const i = p * 4;
      pData[i] = fillR;
      pData[i + 1] = fillG;
      pData[i + 2] = fillB;
      pData[i + 3] = 255;

      const x = p % CANVAS_W;
      const y = (p - x) / CANVAS_W;

      if (x > 0) {
        const left = p - 1;
        if (!visited[left] && matchesTarget(left)) {
          visited[left] = 1;
          queue[tail++] = left;
        }
      }
      if (x + 1 < CANVAS_W) {
        const right = p + 1;
        if (!visited[right] && matchesTarget(right)) {
          visited[right] = 1;
          queue[tail++] = right;
        }
      }
      if (y > 0) {
        const up = p - CANVAS_W;
        if (!visited[up] && matchesTarget(up)) {
          visited[up] = 1;
          queue[tail++] = up;
        }
      }
      if (y + 1 < CANVAS_H) {
        const down = p + CANVAS_W;
        if (!visited[down] && matchesTarget(down)) {
          visited[down] = 1;
          queue[tail++] = down;
        }
      }
    }

    pCtx.putImageData(paintImg, 0, 0);
    return true;
  };

  const paintStrokeDot = (x: number, y: number) => {
    const pCtx = paintCanvasRef.current?.getContext('2d');
    if (!pCtx) return;

    if (tool === 'sticker') {
      pCtx.save();
      pCtx.font = `${Math.max(26, brushSize + 10)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      pCtx.textAlign = 'center';
      pCtx.textBaseline = 'middle';
      pCtx.fillText(selectedSticker, x, y);
      pCtx.restore();
      return;
    }

    pCtx.save();
    if (tool === 'eraser') {
      pCtx.globalCompositeOperation = 'destination-out';
      pCtx.fillStyle = '#000000';
    } else if (tool === 'rainbow') {
      rainbowHueRef.current = (rainbowHueRef.current + 9) % 360;
      pCtx.fillStyle = `hsl(${rainbowHueRef.current}, 90%, 55%)`;
    } else {
      pCtx.fillStyle = selectedColor;
    }
    pCtx.beginPath();
    pCtx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    pCtx.fill();
    pCtx.restore();
  };

  const paintStrokeLine = (x1: number, y1: number, x2: number, y2: number) => {
    const pCtx = paintCanvasRef.current?.getContext('2d');
    if (!pCtx) return;

    pCtx.save();
    if (tool === 'eraser') {
      pCtx.globalCompositeOperation = 'destination-out';
      pCtx.strokeStyle = '#000000';
    } else if (tool === 'rainbow') {
      rainbowHueRef.current = (rainbowHueRef.current + 6) % 360;
      pCtx.strokeStyle = `hsl(${rainbowHueRef.current}, 90%, 55%)`;
    } else {
      pCtx.strokeStyle = selectedColor;
    }
    pCtx.lineWidth = brushSize;
    pCtx.lineCap = 'round';
    pCtx.lineJoin = 'round';
    pCtx.beginPath();
    pCtx.moveTo(x1, y1);
    pCtx.lineTo(x2, y2);
    pCtx.stroke();
    pCtx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    setFeedback(null);
    const pt = getCoords(e);
    lastPointRef.current = pt;

    if (tool === 'fill') {
      pushUndoSnapshot();
      const filled = runFloodFillAt(pt.x, pt.y);
      if (filled) {
        playTapChime();
        compositeDisplay();
        persistCurrentLetterInSession();
        setFillPercent(computeLetterCoverage());
      } else {
        undoStackRef.current.pop();
        setCanUndo(undoStackRef.current.length > 0);
        playGentleRetry();
      }
      isDrawingRef.current = false;
      return;
    }

    pushUndoSnapshot();

    if (tool === 'sticker') {
      playTapChime();
      paintStrokeDot(pt.x, pt.y);
      compositeDisplay();
      persistCurrentLetterInSession();
      setFillPercent(computeLetterCoverage());
      isDrawingRef.current = false;
      return;
    }

    isDrawingRef.current = true;
    paintStrokeDot(pt.x, pt.y);
    compositeDisplay();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || tool === 'sticker' || tool === 'fill') return;
    const pt = getCoords(e);
    const prev = lastPointRef.current ?? pt;
    paintStrokeLine(prev.x, prev.y, pt.x, pt.y);
    lastPointRef.current = pt;
    compositeDisplay();
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    persistCurrentLetterInSession();
    setFillPercent(computeLetterCoverage());
  };

  const handleUndo = () => {
    const snap = undoStackRef.current.pop();
    if (!snap || !paintCanvasRef.current) return;
    playTapChime();
    paintCanvasRef.current.getContext('2d')!.putImageData(snap, 0, 0);
    setCanUndo(undoStackRef.current.length > 0);
    compositeDisplay();
    persistCurrentLetterInSession();
    setFillPercent(computeLetterCoverage());
  };

  const handleQuickFill = () => {
    const paint = paintCanvasRef.current;
    const mask = maskCanvasRef.current;
    const scratch = scratchCanvasRef.current;
    if (!paint || !mask || !scratch) return;
    playTapChime();
    pushUndoSnapshot();

    const sCtx = scratch.getContext('2d')!;
    sCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    sCtx.save();
    if (tool === 'rainbow') {
      const grad = sCtx.createLinearGradient(80, 60, CANVAS_W - 80, CANVAS_H - 60);
      grad.addColorStop(0, '#EF4444');
      grad.addColorStop(0.25, '#FACC15');
      grad.addColorStop(0.5, '#22C55E');
      grad.addColorStop(0.75, '#0EA5E9');
      grad.addColorStop(1, '#A855F7');
      sCtx.fillStyle = grad;
    } else {
      sCtx.fillStyle = selectedColor;
    }
    sCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    sCtx.globalCompositeOperation = 'destination-in';
    sCtx.drawImage(mask, 0, 0);
    sCtx.restore();

    const pCtx = paint.getContext('2d')!;
    pCtx.save();
    pCtx.globalCompositeOperation = 'source-over';
    pCtx.drawImage(scratch, 0, 0);
    pCtx.restore();

    compositeDisplay();
    persistCurrentLetterInSession();
    setFillPercent(computeLetterCoverage());
    setFeedback(null);
  };

  const handleClear = () => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    playTapChime();
    pushUndoSnapshot();
    paint.getContext('2d')!.clearRect(0, 0, CANVAS_W, CANVAS_H);
    compositeDisplay();
    persistCurrentLetterInSession();
    setFillPercent(0);
    setFeedback(null);
  };

  const handleDownloadArtwork = () => {
    const display = displayCanvasRef.current;
    if (!display) return;
    playTapChime();
    const url = display.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `تلوين-حرف-${item.name}.png`;
    a.click();
  };

  const handleFinishColoring = async () => {
    const coverage = computeLetterCoverage();
    setFillPercent(coverage);
    if (coverage < 10) {
      playGentleRetry();
      speakArabic(`لوّن حرف ${item.name} بألوانك الجميلة أولاً`);
      setFeedback({
        kind: 'hint',
        text: `لوّن حرف (${item.letter}) بالفرشاة أو دلو التعبئة أولاً قبل الحفظ!`,
      });
      return;
    }

    setSaving(true);
    try {
      await onCompleteColoring(item.letter);
      playSuccessChime();
      speakArabic(`رائع! تلوين جميل لحرف ${item.name}`);
      setFeedback({
        kind: 'success',
        text: isColored
          ? `لوحة رائعة لحرف (${item.letter})! يمكنك حفظ الصورة أو تلوين حرف جديد.`
          : `أحسنت! أتممت تلوين حرف (${item.letter}) وحصلت على نجمة جديدة!`,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-[28px] border border-indigo-100 shadow-sm p-5 sm:p-6 space-y-5">
      {/* Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-pink-100 text-pink-700 flex items-center justify-center shrink-0">
            <Paintbrush className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              استوديو تلوين حرف {item.name} ({item.letter})
            </h3>
            <p className="text-xs text-slate-500">
              اختر اللون واضغط داخل الحرف أو مرّر الفرشاة للتلوين — {item.wordWithHarakat}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playTapChime();
              speakArabic(`حرف ${item.name}، ${item.word}`);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Volume2 className="w-4 h-4" />
            <span>نطق الحرف</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapChime();
              setKeepInsideLetter((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer whitespace-nowrap transition-colors ${
              keepInsideLetter
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            {keepInsideLetter ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
            <span>{keepInsideLetter ? 'تلوين داخل الحرف' : 'تلوين حر'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Stage + Tool Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Coloring Canvas Stage */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="relative rounded-3xl border-2 border-indigo-200/80 bg-white overflow-hidden shadow-xs aspect-[14/9]">
            <canvas
              ref={displayCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-full block touch-none cursor-crosshair select-none"
            />
          </div>

          {/* Progress bar + quick canvas utilities */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5 flex-1 min-w-[160px]">
              <span className="text-xs font-bold text-slate-600 whitespace-nowrap">
                تغطية التلوين:
              </span>
              <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-pink-500 via-amber-400 to-emerald-500 transition-all duration-200"
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
              <span className="text-xs font-extrabold text-indigo-700 tabular-nums">
                {fillPercent}%
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!canUndo}
                onClick={handleUndo}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>تراجع</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>مسح</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadArtwork}
                className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>حفظ الصورة</span>
              </button>
            </div>
          </div>
        </div>

        {/* Colors & Brush Control Deck */}
        <div className="lg:col-span-5 bg-[#F6F8FF] rounded-3xl border border-indigo-100/80 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* Tool Selector */}
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-slate-700">أداة التلوين:</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setTool('fill');
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                    tool === 'fill'
                      ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50'
                  }`}
                >
                  <PaintBucket className="w-3.5 h-3.5" />
                  <span>دلو التعبئة</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setTool('brush');
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                    tool === 'brush'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  <span>فرشاة</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setTool('rainbow');
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                    tool === 'rainbow'
                      ? 'bg-gradient-to-l from-pink-500 to-amber-500 text-white border-transparent shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-pink-50'
                  }`}
                >
                  <Rainbow className="w-3.5 h-3.5" />
                  <span>قوس قزح</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setTool('sticker');
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                    tool === 'sticker'
                      ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                  }`}
                >
                  <Sticker className="w-3.5 h-3.5" />
                  <span>ملصقات</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setTool('eraser');
                  }}
                  className={`col-span-2 sm:col-span-1 lg:col-span-2 py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                    tool === 'eraser'
                      ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>ممحاة</span>
                </button>
              </div>
            </div>

            {/* Color Palette OR Sticker Picker */}
            {tool === 'sticker' ? (
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-slate-700">
                  اختر ملصقاً ثم اضغط على الحرف:
                </p>
                <div className="grid grid-cols-6 gap-2">
                  {STICKER_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        playTapChime();
                        setSelectedSticker(emoji);
                      }}
                      className={`h-11 rounded-xl border-2 text-2xl flex items-center justify-center cursor-pointer transition-transform ${
                        selectedSticker === emoji
                          ? 'bg-amber-100 border-amber-500 scale-105'
                          : 'bg-white border-slate-200 hover:border-amber-300'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-slate-700">اختر اللون:</p>
                  <button
                    type="button"
                    onClick={handleQuickFill}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-extrabold cursor-pointer"
                  >
                    <PaintBucket className="w-3 h-3" />
                    <span>تعبئة الحرف كاملاً</span>
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {COLOR_SWATCHES.map((swatch) => {
                    const active =
                      selectedColor === swatch.hex &&
                      (tool === 'brush' || tool === 'fill');
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        aria-label={swatch.label}
                        title={swatch.label}
                        onClick={() => {
                          playTapChime();
                          setSelectedColor(swatch.hex);
                          if (tool === 'eraser') {
                            setTool('brush');
                          }
                        }}
                        className={`h-10 rounded-xl border-2 transition-transform cursor-pointer ${
                          active
                            ? 'border-slate-900 scale-105 ring-2 ring-indigo-300'
                            : 'border-white hover:scale-105 shadow-2xs'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Brush Size Picker */}
            {tool !== 'fill' && (
              <div className="space-y-1.5">
                <p className="text-xs font-extrabold text-slate-700">حجم الفرشاة:</p>
                <div className="grid grid-cols-3 gap-2">
                  {BRUSH_SIZES.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        playTapChime();
                        setBrushSize(b.size);
                      }}
                      className={`py-2 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                        brushSize === b.size
                          ? 'bg-indigo-100 border-indigo-400 text-indigo-950'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="rounded-full bg-current shrink-0"
                        style={{
                          width: Math.max(6, Math.round(b.size / 3)),
                          height: Math.max(6, Math.round(b.size / 3)),
                        }}
                      />
                      <span>{b.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Complete & Earn Star Button */}
          <button
            type="button"
            disabled={saving}
            onClick={handleFinishColoring}
            className="w-full py-3.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-200" />
            <span>
              {saving
                ? 'جاري الحفظ...'
                : isColored
                  ? 'أحسنت! تم تلوين الحرف'
                  : 'أتممت التلوين! (+١ نجمة)'}
            </span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`p-4 rounded-2xl border flex items-center gap-3 text-xs sm:text-sm font-bold ${
            feedback.kind === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <CheckCircle2
            className={`w-5 h-5 shrink-0 ${
              feedback.kind === 'success' ? 'text-emerald-600' : 'text-amber-600'
            }`}
          />
          <span>{feedback.text}</span>
        </div>
      )}

      {!feedback && isColored && (
        <div className="p-3.5 rounded-2xl border bg-emerald-50 border-emerald-200 text-emerald-900 text-xs sm:text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            أحسنت! سبق أن أتممت تلوين حرف ({item.letter}) وحصدت نجمته، ويمكنك تلوينه بألوان جديدة متى شئت.
          </span>
        </div>
      )}
    </div>
  );
}
