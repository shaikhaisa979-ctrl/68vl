import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eraser,
  PenTool,
  Play,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { ArabicLetterItem } from '../utils/arabicAlphabet';
import type { WritingStroke } from '../types/curriculum';
import {
  drawGuideLetterOnCanvas,
  evaluateLetterDrawing,
  GUIDE_CANVAS_HEIGHT,
  GUIDE_CANVAS_WIDTH,
  type WritingCheckResult,
} from '../utils/handwritingCheck';
import { playGentleRetry, playSuccessChime, playTapChime, speakArabic } from '../utils/soundFx';

interface LetterWritingStudioProps {
  item: ArabicLetterItem;
  isWritten: boolean;
  onCompleteWriting: (letter: string) => Promise<void>;
  onSaveWritingClip?: (clip: {
    letter: string;
    status: 'correct' | 'incorrect' | 'incomplete';
    accuracy: number;
    durationMs: number;
    strokes: WritingStroke[];
  }) => Promise<void>;
}

const CRAYON_COLORS = [
  { id: 'sky', hex: '#2563EB', label: 'أزرق' },
  { id: 'emerald', hex: '#059669', label: 'أخضر' },
  { id: 'amber', hex: '#D97706', label: 'ذهبي' },
  { id: 'purple', hex: '#7C3AED', label: 'بنفسجي' },
];

export function LetterWritingStudio({
  item,
  isWritten,
  onCompleteWriting,
  onSaveWritingClip,
}: LetterWritingStudioProps) {
  const guideCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const strokesRef = useRef<WritingStroke[]>([]);
  const activeStrokeRef = useRef<WritingStroke | null>(null);
  const lastSampledRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const [crayonColor, setCrayonColor] = useState(CRAYON_COLORS[0].hex);
  const [animatingDemo, setAnimatingDemo] = useState(false);
  const [demoStepIdx, setDemoStepIdx] = useState(0);
  const [checkResult, setCheckResult] = useState<WritingCheckResult | null>(null);
  const [saving, setSaving] = useState(false);

  const renderGuideCanvas = (letter: string) => {
    const guideCanvas = guideCanvasRef.current;
    if (!guideCanvas) return;
    const ctx = guideCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, guideCanvas.width, guideCanvas.height);
    drawGuideLetterOnCanvas(ctx, letter, guideCanvas.width, guideCanvas.height, {
      fillStyle: 'rgba(129, 140, 248, 0.34)',
      strokeStyle: 'rgba(99, 102, 241, 0.25)',
      strokeWidth: 2,
    });
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokesRef.current = [];
    activeStrokeRef.current = null;
    startTimeRef.current = null;
    lastSampledRef.current = null;
    setCheckResult(null);
  };

  useEffect(() => {
    clearCanvas();
    renderGuideCanvas(item.letter);

    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) renderGuideCanvas(item.letter);
      });
    }

    setAnimatingDemo(true);
    setDemoStepIdx(0);
    const timer = setTimeout(() => setAnimatingDemo(false), 2600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [item.letter]);

  useEffect(() => {
    if (!animatingDemo) return;
    const count = Math.max(1, item.strokeGuidePaths.length);
    const interval = setInterval(() => {
      setDemoStepIdx((prev) => (prev + 1) % count);
    }, 900);
    return () => clearInterval(interval);
  }, [animatingDemo, item.strokeGuidePaths.length]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCoords(e);
    lastPointRef.current = pt;
    setCheckResult(null);

    const now = performance.now();
    if (startTimeRef.current === null) {
      startTimeRef.current = now;
    }
    const relT = Math.round(now - startTimeRef.current);
    const rx = Math.round(pt.x);
    const ry = Math.round(pt.y);
    const newStroke: WritingStroke = {
      color: crayonColor,
      width: 20,
      points: [{ x: rx, y: ry, t: relT }],
    };
    activeStrokeRef.current = newStroke;
    strokesRef.current.push(newStroke);
    lastSampledRef.current = { x: rx, y: ry, t: relT };

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = crayonColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCoords(e);
    const prev = lastPointRef.current ?? pt;

    ctx.strokeStyle = crayonColor;
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPointRef.current = pt;

    if (activeStrokeRef.current && startTimeRef.current !== null) {
      const rx = Math.round(pt.x);
      const ry = Math.round(pt.y);
      const relT = Math.round(performance.now() - startTimeRef.current);
      const prevSampled = lastSampledRef.current;
      const dist = prevSampled
        ? Math.hypot(rx - prevSampled.x, ry - prevSampled.y)
        : 999;
      if (
        activeStrokeRef.current.points.length < 250 &&
        (dist >= 4 || !prevSampled || relT - prevSampled.t >= 30)
      ) {
        activeStrokeRef.current.points.push({ x: rx, y: ry, t: relT });
        lastSampledRef.current = { x: rx, y: ry, t: relT };
      }
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
    activeStrokeRef.current = null;
  };

  const handleCheckWriting = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const result = evaluateLetterDrawing(canvas, item.letter);
    setCheckResult(result);

    const recordedStrokes = strokesRef.current.filter((s) => s.points.length > 0);
    if (
      onSaveWritingClip &&
      result.status !== 'empty' &&
      recordedStrokes.length > 0
    ) {
      const lastStroke = recordedStrokes[recordedStrokes.length - 1];
      const lastPoint = lastStroke.points[lastStroke.points.length - 1];
      const durationMs = Math.max(400, lastPoint?.t ?? 1200);
      void onSaveWritingClip({
        letter: item.letter,
        status: result.status,
        accuracy: result.accuracy,
        durationMs,
        strokes: recordedStrokes,
      });
    }

    if (!result.isCorrect) {
      playGentleRetry();
      if (result.status === 'incorrect') {
        speakArabic('حاول تتبع الحرف بدقة أكثر');
      } else if (result.status === 'incomplete') {
        speakArabic('أكمل كتابة الحرف');
      }
      return;
    }

    setSaving(true);
    try {
      await onCompleteWriting(item.letter);
      playSuccessChime();
      speakArabic(`أحسنت! كتابة صحيحة لحرف ${item.name}`);
    } finally {
      setSaving(false);
    }
  };

  const handleReplayDemo = () => {
    playTapChime();
    setDemoStepIdx(0);
    setAnimatingDemo(true);
    speakArabic(
      item.writingSteps[0]
        ? `كتابة حرف ${item.name}: ${item.writingSteps[0]}`
        : `تتبع حرف ${item.name}`
    );
    setTimeout(() => setAnimatingDemo(false), 2600);
  };

  return (
    <div className="bg-white rounded-[28px] border border-indigo-100 shadow-sm p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              تعلّم كتابة حرف {item.name}
            </h3>
            <p className="text-xs text-slate-500">
              تتبّع الحرف الظاهر على السطر ثم اضغط «تحقّق من كتابتي»
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playTapChime();
              speakArabic(`حرف ${item.name}، ${item.word}`);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>نطق الحرف</span>
          </button>
          <button
            type="button"
            onClick={handleReplayDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>شاهد الطريقة</span>
          </button>
        </div>
      </div>

      {/* Interactive Handwriting Canvas + Animated Guide */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
        <div
          className={`md:col-span-7 relative rounded-3xl border-2 border-dashed bg-[#FAFCFF] overflow-hidden select-none h-[250px] sm:h-[280px] transition-colors ${
            checkResult?.status === 'correct'
              ? 'border-emerald-400 bg-emerald-50/20'
              : checkResult?.status === 'incorrect'
                ? 'border-rose-400 bg-rose-50/20'
                : checkResult?.status === 'incomplete'
                  ? 'border-amber-400 bg-amber-50/20'
                  : 'border-indigo-200'
          }`}
        >
          {/* Lined Paper Guides */}
          <div className="absolute inset-0 pointer-events-none flex flex-col justify-between py-8 px-4">
            <div className="border-b border-sky-200/70" />
            <div className="border-b border-dashed border-indigo-300/80" />
            <div className="border-b-2 border-emerald-400/70" />
            <div className="border-b border-sky-200/70" />
          </div>

          {/* Pixel-Aligned Guide Glyph Canvas */}
          <canvas
            ref={guideCanvasRef}
            width={GUIDE_CANVAS_WIDTH}
            height={GUIDE_CANVAS_HEIGHT}
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {/* Animated Stroke Guide SVG */}
          <svg
            viewBox="0 0 240 240"
            className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-300 ${
              animatingDemo ? 'opacity-100' : 'opacity-20'
            }`}
            aria-hidden="true"
          >
            {item.strokeGuidePaths.map((d, idx) => {
              const activeStroke = animatingDemo && idx === demoStepIdx;
              return (
                <path
                  key={`${item.letter}-stroke-${idx}`}
                  d={d}
                  fill="none"
                  stroke={activeStroke ? '#F59E0B' : '#818CF8'}
                  strokeWidth={activeStroke ? 9 : 4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={activeStroke ? '10 6' : '6 6'}
                />
              );
            })}
          </svg>

          {/* Drawing Canvas */}
          <canvas
            ref={canvasRef}
            width={GUIDE_CANVAS_WIDTH}
            height={GUIDE_CANVAS_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative z-10 w-full h-full touch-none cursor-crosshair"
          />

          {/* Instant Result Stamp inside Canvas Corner */}
          {checkResult && checkResult.status !== 'empty' && (
            <div
              className={`absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold shadow-sm border ${
                checkResult.status === 'correct'
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : checkResult.status === 'incorrect'
                    ? 'bg-rose-600 text-white border-rose-700'
                    : 'bg-amber-500 text-slate-950 border-amber-600'
              }`}
            >
              {checkResult.status === 'correct' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : checkResult.status === 'incorrect' ? (
                <XCircle className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              <span className="tabular-nums">
                {checkResult.status === 'correct'
                  ? `كتابة صحيحة · ${checkResult.accuracy}%`
                  : checkResult.status === 'incorrect'
                    ? `كتابة غير صحيحة · ${checkResult.accuracy}%`
                    : `غير مكتملة · ${checkResult.accuracy}%`}
              </span>
            </div>
          )}
        </div>

        {/* Step-by-Step Writing Instructions & Crayon Picker */}
        <div className="md:col-span-5 flex flex-col justify-between gap-4 bg-[#F6F8FF] rounded-3xl p-4 sm:p-5 border border-indigo-100/80">
          <div className="space-y-3">
            <p className="font-display text-sm font-extrabold text-indigo-950">
              خطوات كتابة حرف ({item.letter}):
            </p>
            <ol className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {item.writingSteps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-3 pt-3 border-t border-indigo-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600">لون القلم:</span>
              <div className="flex items-center gap-2">
                {CRAYON_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => {
                      playTapChime();
                      setCrayonColor(c.hex);
                    }}
                    className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                      crayonColor === c.hex
                        ? 'border-slate-900 scale-110'
                        : 'border-white'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  clearCanvas();
                }}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eraser className="w-4 h-4" />
                <span>مسح</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={handleCheckWriting}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-display text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>{saving ? 'جاري التحقق والحفظ...' : 'تحقّق من كتابتي'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Evaluation Feedback Card */}
      {checkResult && (
        <div
          role="status"
          className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
            checkResult.status === 'correct'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : checkResult.status === 'incorrect'
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                checkResult.status === 'correct'
                  ? 'bg-emerald-600 text-white'
                  : checkResult.status === 'incorrect'
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-500 text-slate-950'
              }`}
            >
              {checkResult.status === 'correct' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : checkResult.status === 'incorrect' ? (
                <XCircle className="w-5 h-5" />
              ) : (
                <AlertCircle className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="font-display text-sm sm:text-base font-extrabold">
                {checkResult.status === 'correct'
                  ? `صحيح! كتابة ممتازة لحرف (${item.letter})`
                  : checkResult.status === 'incorrect'
                    ? `غير صحيح — حاول كتابة حرف (${item.letter}) فوق الشكل الظاهر`
                    : checkResult.status === 'incomplete'
                      ? `غير مكتمل — أكمل تتبّع حرف (${item.letter})`
                      : 'لم تكتب شيئاً بعد'}
                {checkResult.status !== 'empty' && (
                  <span className="mr-2 text-xs font-bold opacity-80 tabular-nums">
                    (الدقة: {checkResult.accuracy}%)
                  </span>
                )}
              </p>
              <p className="text-xs mt-0.5 opacity-90">{checkResult.message}</p>
            </div>
          </div>

          {!checkResult.isCorrect && checkResult.status !== 'empty' && (
            <button
              type="button"
              onClick={() => {
                playTapChime();
                clearCanvas();
              }}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-current/20 text-xs font-extrabold cursor-pointer shrink-0"
            >
              امسح وحاول مجدداً
            </button>
          )}
        </div>
      )}

      {!checkResult && isWritten && (
        <div className="p-3.5 rounded-2xl border bg-emerald-50 border-emerald-200 text-emerald-900 text-xs sm:text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            أحسنت! سبق أن أتقنت كتابة حرف ({item.letter}) وحصدت نجمته، ويمكنك التدرب مجدداً متى شئت.
          </span>
        </div>
      )}
    </div>
  );
}
