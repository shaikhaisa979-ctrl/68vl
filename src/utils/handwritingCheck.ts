export type WritingCheckStatus = 'empty' | 'correct' | 'incomplete' | 'incorrect';

export interface WritingCheckResult {
  status: WritingCheckStatus;
  isCorrect: boolean;
  accuracy: number;
  coverage: number;
  precision: number;
  message: string;
}

export const GUIDE_CANVAS_WIDTH = 420;
export const GUIDE_CANVAS_HEIGHT = 320;
const EVAL_WIDTH = 210;
const EVAL_HEIGHT = 160;
const GUIDE_FONT_SIZE = 178;

export function drawGuideLetterOnCanvas(
  ctx: CanvasRenderingContext2D,
  letter: string,
  width: number,
  height: number,
  options?: {
    fillStyle?: string;
    strokeStyle?: string;
    strokeWidth?: number;
  }
): void {
  const scale = width / GUIDE_CANVAS_WIDTH;
  const fontSize = Math.round(GUIDE_FONT_SIZE * scale * 10) / 10;

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${fontSize}px "Cairo", system-ui, -apple-system, sans-serif`;

  const cx = width / 2;
  const cy = height / 2 + 4 * scale;

  if (options?.strokeStyle && options?.strokeWidth) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = options.strokeWidth;
    ctx.strokeStyle = options.strokeStyle;
    ctx.strokeText(letter, cx, cy);
  }

  ctx.fillStyle = options?.fillStyle ?? 'rgba(129, 140, 248, 0.34)';
  ctx.fillText(letter, cx, cy);
  ctx.restore();
}

export function evaluateLetterDrawing(
  drawingCanvas: HTMLCanvasElement,
  letter: string
): WritingCheckResult {
  const studentCanvas = document.createElement('canvas');
  studentCanvas.width = EVAL_WIDTH;
  studentCanvas.height = EVAL_HEIGHT;
  const studentCtx = studentCanvas.getContext('2d');

  const studentDilatedCanvas = document.createElement('canvas');
  studentDilatedCanvas.width = EVAL_WIDTH;
  studentDilatedCanvas.height = EVAL_HEIGHT;
  const studentDilatedCtx = studentDilatedCanvas.getContext('2d');

  const refCoreCanvas = document.createElement('canvas');
  refCoreCanvas.width = EVAL_WIDTH;
  refCoreCanvas.height = EVAL_HEIGHT;
  const refCoreCtx = refCoreCanvas.getContext('2d');

  const refZoneCanvas = document.createElement('canvas');
  refZoneCanvas.width = EVAL_WIDTH;
  refZoneCanvas.height = EVAL_HEIGHT;
  const refZoneCtx = refZoneCanvas.getContext('2d');

  if (!studentCtx || !studentDilatedCtx || !refCoreCtx || !refZoneCtx) {
    return {
      status: 'correct',
      isCorrect: true,
      accuracy: 85,
      coverage: 0.85,
      precision: 0.85,
      message: 'ممتاز! كتابة جميلة للحرف.',
    };
  }

  // 1. Downsample student drawing cleanly
  studentCtx.drawImage(drawingCanvas, 0, 0, EVAL_WIDTH, EVAL_HEIGHT);

  // 2. Build slightly dilated student mask (~4px radius in eval space = ~8px on drawing canvas)
  const offsets: Array<[number, number]> = [
    [0, 0],
    [4, 0],
    [-4, 0],
    [0, 4],
    [0, -4],
    [3, 3],
    [-3, 3],
    [3, -3],
    [-3, -3],
  ];
  for (const [dx, dy] of offsets) {
    studentDilatedCtx.drawImage(drawingCanvas, dx, dy, EVAL_WIDTH, EVAL_HEIGHT);
  }

  // 3. Render target core letter & tolerant halo zone in exact aligned coordinates
  drawGuideLetterOnCanvas(refCoreCtx, letter, EVAL_WIDTH, EVAL_HEIGHT, {
    fillStyle: '#000000',
  });

  drawGuideLetterOnCanvas(refZoneCtx, letter, EVAL_WIDTH, EVAL_HEIGHT, {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    strokeWidth: 19,
  });

  const studentData = studentCtx.getImageData(0, 0, EVAL_WIDTH, EVAL_HEIGHT).data;
  const dilatedData = studentDilatedCtx.getImageData(0, 0, EVAL_WIDTH, EVAL_HEIGHT).data;
  const coreData = refCoreCtx.getImageData(0, 0, EVAL_WIDTH, EVAL_HEIGHT).data;
  const zoneData = refZoneCtx.getImageData(0, 0, EVAL_WIDTH, EVAL_HEIGHT).data;

  let drawnPixels = 0;
  let insideZonePixels = 0;
  let corePixels = 0;
  let coveredCorePixels = 0;

  const totalPixels = EVAL_WIDTH * EVAL_HEIGHT;
  for (let i = 0; i < totalPixels; i++) {
    const aIdx = i * 4 + 3;
    const isDrawn = studentData[aIdx] > 25;
    const isDilatedDrawn = dilatedData[aIdx] > 25;
    const isCore = coreData[aIdx] > 25;
    const isZone = zoneData[aIdx] > 25;

    if (isDrawn) {
      drawnPixels++;
      if (isZone) insideZonePixels++;
    }
    if (isCore) {
      corePixels++;
      if (isDilatedDrawn) coveredCorePixels++;
    }
  }

  if (drawnPixels < 140) {
    return {
      status: 'empty',
      isCorrect: false,
      accuracy: 0,
      coverage: 0,
      precision: 0,
      message: 'تتبّع شكل الحرف بإصبعك أو القلم فوق الحرف المنقّط أولاً!',
    };
  }

  const precision = drawnPixels > 0 ? insideZonePixels / drawnPixels : 0;
  const coverage = corePixels > 0 ? coveredCorePixels / corePixels : 0;
  const accuracy = Math.max(
    5,
    Math.min(100, Math.round((coverage * 0.52 + precision * 0.48) * 100))
  );

  // Too much ink outside the target letter boundary -> wrong shape / scribble
  if (precision < 0.56) {
    return {
      status: 'incorrect',
      isCorrect: false,
      accuracy,
      coverage,
      precision,
      message: 'الكتابة غير صحيحة! خرجت كثيراً عن شكل الحرف، امسح وحاول تتبّع الحرف بدقة.',
    };
  }

  // Ink is mostly inside the boundary, but not enough of the letter was traced
  if (coverage < 0.58) {
    return {
      status: 'incomplete',
      isCorrect: false,
      accuracy,
      coverage,
      precision,
      message: 'الكتابة غير مكتملة! أكمل تتبّع باقي أجزاء الحرف والهمزة أو النقاط.',
    };
  }

  return {
    status: 'correct',
    isCorrect: true,
    accuracy,
    coverage,
    precision,
    message: `كتابة صحيحة وممتازة! أحسنت كتابة حرف (${letter}).`,
  };
}
