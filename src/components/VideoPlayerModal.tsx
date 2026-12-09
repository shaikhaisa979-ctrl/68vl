import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Pause, Play, Sparkles, Volume2, X } from 'lucide-react';
import type { VideoItem } from '../types/curriculum';
import { speakArabic } from '../utils/soundFx';
import { parseSafeVideoSource } from '../utils/videoLinks';

interface VideoPlayerModalProps {
  video: VideoItem;
  alreadyWatched: boolean;
  onClose: () => void;
  onCompleteWatch: (videoId: string) => Promise<{ starsEarned: number; alreadyWatched: boolean }>;
}

export function VideoPlayerModal({
  video,
  alreadyWatched,
  onClose,
  onCompleteWatch,
}: VideoPlayerModalProps) {
  const source = useMemo(() => parseSafeVideoSource(video.videoUrl), [video.videoUrl]);
  const isExternalEmbed =
    source.kind === 'youtube' || source.kind === 'vimeo' || source.kind === 'gdrive';

  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [completed, setCompleted] = useState(alreadyWatched);
  const [awardNotice, setAwardNotice] = useState<string | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);

  const totalSec = isExternalEmbed ? 8 : Math.max(8, video.durationSeconds || 12);

  const scenes =
    video.scenes && video.scenes.length > 0
      ? video.scenes
      : [
          {
            caption: video.title,
            highlightLetter: video.targetLetter,
            highlightWord: video.description,
            durationSec: totalSec,
          },
        ];

  let acc = 0;
  let activeScene = scenes[scenes.length - 1];
  let activeSceneIndex = scenes.length - 1;
  for (let i = 0; i < scenes.length; i += 1) {
    acc += scenes[i].durationSec;
    if (elapsedSec < acc) {
      activeScene = scenes[i];
      activeSceneIndex = i;
      break;
    }
  }

  useEffect(() => {
    if (!isPlaying || elapsedSec >= totalSec) return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => Math.min(totalSec, prev + 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying, elapsedSec, totalSec]);

  useEffect(() => {
    if (source.kind === 'story' && isPlaying && activeScene) {
      speakArabic(activeScene.caption);
    }
  }, [source.kind, activeSceneIndex, isPlaying]);

  const claimStarCompletion = async () => {
    if (awardNotice) return;
    const res = await onCompleteWatch(video.id);
    setCompleted(true);
    if (res.starsEarned > 0) {
      setAwardNotice(`أحسنت! تمت مشاهدة المقطع وحصدت +${res.starsEarned} نجمة!`);
    } else {
      setAwardNotice('أحسنت! لقد أتممت مشاهدة هذا المقطع مسبقاً.');
    }
  };

  useEffect(() => {
    if (source.kind === 'story' && elapsedSec >= totalSec && !awardNotice) {
      setIsPlaying(false);
      claimStarCompletion();
    }
  }, [source.kind, elapsedSec, totalSec, awardNotice]);

  const progressPct = Math.min(100, Math.round((elapsedSec / totalSec) * 100));

  return (
    <div
      className="fixed inset-0 z-50 bg-indigo-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
    >
      <div className="bg-white w-full max-w-3xl rounded-[28px] border border-indigo-100 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-l from-[#5E8FF7] to-[#7C6CF6] text-white flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-indigo-100">
              {video.category} · {video.targetLetter} · بدون موسيقى
            </p>
            <h3 className="font-display text-xl font-extrabold">{video.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الفيديو"
            className="w-10 h-10 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Stage */}
        <div className="relative bg-slate-950 aspect-video overflow-hidden">
          {isExternalEmbed && source.embedUrl ? (
            <iframe
              src={source.embedUrl}
              title={video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          ) : source.kind === 'mp4' && source.embedUrl ? (
            <video
              src={source.embedUrl}
              controls
              autoPlay
              onEnded={() => {
                setElapsedSec(totalSec);
                claimStarCompletion();
              }}
              className="w-full h-full object-contain"
            />
          ) : (
            <>
              {!thumbFailed ? (
                <img
                  src={video.thumbnailUrl}
                  alt={video.title}
                  referrerPolicy="no-referrer"
                  onError={() => setThumbFailed(true)}
                  className={`w-full h-full object-cover transition-transform duration-1000 ${
                    isPlaying ? 'scale-105' : 'scale-100'
                  }`}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-indigo-700 to-sky-700" />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15 flex flex-col justify-between p-6">
                <div className="flex items-center justify-between">
                  {activeScene.highlightLetter && (
                    <div className="w-20 h-20 rounded-2xl bg-amber-400 text-slate-950 font-display text-4xl font-extrabold flex items-center justify-center shadow-lg">
                      {activeScene.highlightLetter}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => speakArabic(activeScene.caption)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/95 text-slate-900 text-xs font-bold hover:bg-white cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 text-indigo-600" />
                    <span>إعادة الصوت</span>
                  </button>
                </div>

                <div className="space-y-2 text-right">
                  {activeScene.highlightWord && (
                    <p className="font-display text-xl sm:text-2xl font-extrabold text-amber-300">
                      {activeScene.highlightWord}
                    </p>
                  )}
                  <p className="text-white text-base sm:text-lg font-medium leading-relaxed max-w-2xl">
                    {activeScene.caption}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Playback Controls & Star Completion */}
        <div className="p-5 sm:p-6 bg-[#F7F9FF] space-y-4">
          {source.kind === 'story' ? (
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  if (elapsedSec >= totalSec) {
                    setElapsedSec(0);
                    setIsPlaying(true);
                  } else {
                    setIsPlaying((p) => !p);
                  }
                }}
                className="w-11 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shrink-0 cursor-pointer"
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              </button>

              <div className="flex-1 space-y-1">
                <div className="h-3 bg-indigo-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                  <span>تقدم المشاهدة: {progressPct}%</span>
                  <span>مكافأة الإتمام: +{video.starReward} نجمة</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-600">
                بعد إتمام مشاهدة المقطع اضغط على الزر للحصول على النجمة التشجيعية:
              </p>
              <button
                type="button"
                disabled={elapsedSec < totalSec && !completed}
                onClick={claimStarCompletion}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 disabled:bg-slate-200 disabled:text-slate-500 text-slate-950 font-display text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {completed
                    ? 'تم احتساب النجمة'
                    : elapsedSec < totalSec
                      ? `انتظر ${totalSec - elapsedSec} ثوانٍ...`
                      : `أتممت المشاهدة (+${video.starReward} نجمة)`}
                </span>
              </button>
            </div>
          )}

          {(awardNotice || completed) && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {awardNotice ? (
                  <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
                <span>{awardNotice || 'تم احتساب نجمة المشاهدة لهذا المقطع.'}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer shrink-0"
              >
                متابعة
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
