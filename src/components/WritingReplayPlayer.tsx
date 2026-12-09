import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw } from 'lucide-react';
import type { WritingClipEntry } from '../types/curriculum';
import {
  drawGuideLetterOnCanvas,
  GUIDE_CANVAS_HEIGHT,
  GUIDE_CANVAS_WIDTH,
} from '../utils/handwritingCheck';

interface WritingReplayPlayerProps {
  clip: WritingClipEntry;
}

export function WritingReplayPlayer({ clip }: WritingReplayPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [progressMs, setProgressMs] = useState(clip.durationMs);
  const [exportingVideo, setExportingVideo] = useState(false);

  const totalDuration = Math.max(400, clip.durationMs);

  const renderAtTime = (currentMs: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // 1. Clean paper background
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FAFCFF';
    ctx.fillRect(0, 0, w, h);

    // 2. Lined notebook guides
    const lineYs = [0.22 * h, 0.43 * h, 0.65 * h, 0.84 * h];
    lineYs.forEach((y, idx) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(w - 16, y);
      if (idx === 1) {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.6)';
        ctx.lineWidth = 1.5;
      } else if (idx === 2) {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.8)';
        ctx.lineWidth = 1.5;
      }
      ctx.stroke();
      ctx.restore();
    });

    // 3. Guide letter silhouette underneath
    drawGuideLetterOnCanvas(ctx, clip.letter, w, h, {
      fillStyle: 'rgba(129, 140, 248, 0.25)',
      strokeStyle: 'rgba(99, 102, 241, 0.2)',
      strokeWidth: 2,
    });

    // 4. Student strokes up to currentMs
    let penTip: { x: number; y: number; color: string } | null = null;

    for (const stroke of clip.strokes) {
      if (stroke.points.length === 0) continue;
      const visiblePoints = stroke.points.filter((p) => p.t <= currentMs);
      if (visiblePoints.length === 0) continue;

      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (visiblePoints.length === 1) {
        ctx.beginPath();
        ctx.arc(visiblePoints[0].x, visiblePoints[0].y, stroke.width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(visiblePoints[0].x, visiblePoints[0].y);
        for (let i = 1; i < visiblePoints.length; i++) {
          ctx.lineTo(visiblePoints[i].x, visiblePoints[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();

      const lastVisible = visiblePoints[visiblePoints.length - 1];
      penTip = { x: lastVisible.x, y: lastVisible.y, color: stroke.color };
    }

    // 5. Glowing active pen tip during playback
    if (penTip && currentMs < totalDuration) {
      ctx.save();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.beginPath();
      ctx.arc(penTip.x, penTip.y, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(penTip.x, penTip.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    setPlaying(false);
    setProgressMs(totalDuration);
    renderAtTime(totalDuration);
  }, [clip.id, totalDuration]);

  useEffect(() => {
    renderAtTime(progressMs);
  }, [progressMs, clip]);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const delta = (now - lastFrameRef.current) * speed;
      lastFrameRef.current = now;

      setProgressMs((prev) => {
        const next = prev + delta;
        if (next >= totalDuration) {
          setPlaying(false);
          return totalDuration;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
    };
  }, [playing, speed, totalDuration]);

  const handlePlayToggle = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (progressMs >= totalDuration) {
      setProgressMs(0);
    }
    setPlaying(true);
  };

  const handleReplayFromStart = () => {
    setProgressMs(0);
    setPlaying(true);
  };

  const handleDownloadReplay = async () => {
    const canvas = canvasRef.current;
    if (!canvas || exportingVideo) return;

    const captureFn = (canvas as HTMLCanvasElement & {
      captureStream?: (fps?: number) => MediaStream;
    }).captureStream;

    if (typeof MediaRecorder === 'undefined' || !captureFn) {
      renderAtTime(totalDuration);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `كتابة-حرف-${clip.letter}.png`;
      a.click();
      return;
    }

    setExportingVideo(true);
    setPlaying(false);
    try {
      const stream = captureFn.call(canvas, 30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });

      recorder.start();
      const exportDuration = Math.min(4500, Math.max(1000, totalDuration));
      const start = performance.now();
      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          const ratio = Math.min(1, (now - start) / exportDuration);
          renderAtTime(ratio * totalDuration);
          if (ratio < 1) {
            requestAnimationFrame(step);
          } else {
            setTimeout(resolve, 250);
          }
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      await done;
      stream.getTracks().forEach((t) => t.stop());

      if (chunks.length > 0) {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `كتابة-حرف-${clip.letter}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
    } finally {
      setExportingVideo(false);
      setProgressMs(totalDuration);
      renderAtTime(totalDuration);
    }
  };

  const progressPct = Math.round((progressMs / totalDuration) * 100);

  return (
    <div className="space-y-2.5">
      <div className="relative rounded-2xl border border-indigo-200 bg-[#FAFCFF] overflow-hidden aspect-[4/3]">
        <canvas
          ref={canvasRef}
          width={GUIDE_CANVAS_WIDTH}
          height={GUIDE_CANVAS_HEIGHT}
          className="w-full h-full block"
        />
        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-lg bg-slate-900/75 text-white text-[10px] font-bold tabular-nums">
          {(progressMs / 1000).toFixed(1)}ث / {(totalDuration / 1000).toFixed(1)}ث
        </span>
      </div>

      {/* Video Player Controls */}
      <div className="bg-stone-50 border border-stone-200/80 rounded-2xl p-2.5 space-y-2">
        <input
          type="range"
          min={0}
          max={totalDuration}
          value={Math.round(progressMs)}
          onChange={(e) => {
            setPlaying(false);
            setProgressMs(Number(e.target.value));
          }}
          aria-label="شريط وقت مقطع الكتابة"
          className="w-full accent-indigo-600 cursor-pointer"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePlayToggle}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
            >
              {playing ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>إيقاف</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>{progressPct >= 100 ? 'تشغيل الفيديو' : 'متابعة'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReplayFromStart}
              title="إعادة من البداية"
              aria-label="إعادة من البداية"
              className="p-1.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {([0.5, 1, 2] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`px-2 py-1 rounded-lg text-[11px] font-extrabold tabular-nums cursor-pointer ${
                  speed === s
                    ? 'bg-indigo-100 text-indigo-900 border border-indigo-300'
                    : 'bg-white text-stone-600 border border-stone-200'
                }`}
              >
                {s}x
              </button>
            ))}

            <button
              type="button"
              disabled={exportingVideo}
              onClick={() => void handleDownloadReplay()}
              title="تنزيل مقطع الفيديو"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-[11px] font-bold cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3 h-3" />
              <span>{exportingVideo ? 'جاري...' : 'حفظ'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
