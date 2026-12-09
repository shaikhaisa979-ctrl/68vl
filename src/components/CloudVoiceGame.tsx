import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Mic,
  RefreshCw,
  RotateCcw,
  Send,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import { ARABIC_ALPHABET, type ArabicLetterItem } from '../utils/arabicAlphabet';
import type { GameConfig } from '../types/curriculum';
import {
  describeMicrophoneError,
  readAudioFileAsDataUrl,
  startVoiceRecordingSession,
  type ActiveRecorderSession,
} from '../utils/audioRecorder';
import {
  playGentleRetry,
  playSuccessChime,
  playTapChime,
  speakArabic,
  stopAllSpeech,
} from '../utils/soundFx';

interface CloudVoiceGameProps {
  game: GameConfig;
  onClose: () => void;
  onSaveVoiceRecording: (
    letter: string,
    audioDataUrl: string,
    durationSec: number
  ) => Promise<boolean>;
  onFinishGame: (gameId: string, score: number, practicedLetters: string[]) => Promise<number>;
}

const TOTAL_ROUNDS = 4;
const CLOUDS_PER_SKY = 16;
const LANES_COUNT = 4;

const LANE_ANIMATION_CLASSES = [
  'animate-cloud-lane-1',
  'animate-cloud-lane-2',
  'animate-cloud-lane-3',
  'animate-cloud-lane-4',
];

const CLOUD_TINTS = [
  { fill: '#FFFFFF', stroke: '#BAE6FD', text: 'text-indigo-700' },
  { fill: '#F8FAFC', stroke: '#DDD6FE', text: 'text-purple-700' },
  { fill: '#FFFDF7', stroke: '#FDE68A', text: 'text-sky-700' },
  { fill: '#F6FEFA', stroke: '#A7F3D0', text: 'text-emerald-700' },
];

function shuffleLetters(arr: ArabicLetterItem[]): ArabicLetterItem[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function CloudVoiceGame({
  game,
  onClose,
  onSaveVoiceRecording,
  onFinishGame,
}: CloudVoiceGameProps) {
  const [seed, setSeed] = useState(0);
  const [skyBatch, setSkyBatch] = useState(0);

  const skyLetters = useMemo(() => {
    const shuffled = shuffleLetters(ARABIC_ALPHABET);
    const start = (skyBatch * 12) % ARABIC_ALPHABET.length;
    const rotated = [...shuffled.slice(start), ...shuffled.slice(0, start)];
    return rotated.slice(0, CLOUDS_PER_SKY);
  }, [seed, skyBatch]);

  const cloudLanes = useMemo(() => {
    const perLane = Math.ceil(skyLetters.length / LANES_COUNT);
    return Array.from({ length: LANES_COUNT }, (_, laneIdx) =>
      skyLetters.slice(laneIdx * perLane, (laneIdx + 1) * perLane)
    );
  }, [skyLetters]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedCloud, setSelectedCloud] = useState<ArabicLetterItem | null>(null);
  const [practicedLetters, setPracticedLetters] = useState<string[]>([]);
  const [savedCount, setSavedCount] = useState(0);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedDuration, setRecordedDuration] = useState(2);
  const [micError, setMicError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [roundSent, setRoundSent] = useState(false);

  const [status, setStatus] = useState<'PLAYING' | 'SUMMARY'>('PLAYING');
  const [starsEarned, setStarsEarned] = useState(0);

  const sessionRef = useRef<ActiveRecorderSession | null>(null);
  const timerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const stoppingRef = useRef(false);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimer();
      if (sessionRef.current) {
        sessionRef.current.cancel();
        sessionRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (status === 'PLAYING' && !selectedCloud) {
      speakArabic('اختر سحابة من السماء واقرأ حرفها وسجل صوتك');
    }
  }, [status, roundIdx, selectedCloud]);

  const handleSelectCloud = (item: ArabicLetterItem) => {
    playTapChime();
    setSelectedCloud(item);
    setRecordedAudioUrl(null);
    setMicError(null);
    setRoundSent(false);
    speakArabic(`اخترت حرف ${item.name}، اضغط سجل الصوت واقرأ الحرف`);
  };

  const stopRecording = async () => {
    if (stoppingRef.current || !sessionRef.current) return;
    stoppingRef.current = true;
    clearTimer();
    const activeSession = sessionRef.current;
    sessionRef.current = null;

    try {
      const result = await activeSession.stop();
      playTapChime();
      setRecordedAudioUrl(result.audioDataUrl);
      setRecordedDuration(result.durationSec);
    } catch (err) {
      playGentleRetry();
      setMicError(
        err instanceof Error ? err.message : 'لم يُلتقط صوت، جرّب التحدث قرب الميكروفون.'
      );
    } finally {
      setIsRecording(false);
      stoppingRef.current = false;
    }
  };

  const startRecording = async () => {
    if (isRecording || stoppingRef.current) return;
    setMicError(null);
    setRecordedAudioUrl(null);

    // Stop any TTS playback before opening microphone so speech doesn't bleed into the mic
    stopAllSpeech();

    try {
      const session = await startVoiceRecordingSession();
      sessionRef.current = session;
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSeconds(secs);
        if (secs >= 8) {
          void stopRecording();
        }
      }, 250);
    } catch (err) {
      clearTimer();
      sessionRef.current = null;
      setIsRecording(false);
      playGentleRetry();
      setMicError(describeMicrophoneError(err));
    }
  };

  const handleAudioFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMicError(null);
    try {
      const result = await readAudioFileAsDataUrl(file);
      playTapChime();
      setRecordedAudioUrl(result.audioDataUrl);
      setRecordedDuration(result.durationSec);
    } catch (err) {
      playGentleRetry();
      setMicError(err instanceof Error ? err.message : 'تعذر قراءة الملف الصوتي.');
    }
  };

  const advanceRoundOrFinish = async (nextPracticed: string[], nextSavedCount: number) => {
    if (roundIdx + 1 < TOTAL_ROUNDS) {
      setTimeout(() => {
        setSelectedCloud(null);
        setRecordedAudioUrl(null);
        setMicError(null);
        setRoundSent(false);
        setRoundIdx((prev) => prev + 1);
      }, 650);
    } else {
      const score = nextSavedCount > 0 ? 100 : 70;
      const earned = await onFinishGame(game.id, score, nextPracticed);
      setStarsEarned(earned);
      playSuccessChime();
      speakArabic('أحسنت يا بطل! وصلت تسجيلاتك الصوتية إلى معلمتك');
      setStatus('SUMMARY');
    }
  };

  const handleSendRecording = async () => {
    if (!selectedCloud || !recordedAudioUrl || submitting) return;
    setMicError(null);
    setSubmitting(true);
    try {
      const ok = await onSaveVoiceRecording(
        selectedCloud.letter,
        recordedAudioUrl,
        recordedDuration
      );
      if (!ok) {
        playGentleRetry();
        setMicError('تعذر إرسال التسجيل الصوتي، جرّب إعادة التسجيل لمدة أقصر ثم أرسله.');
        return;
      }
      playSuccessChime();
      speakArabic('ممتاز! وصل تسجيلك الصوتي إلى المعلمة');
      setRoundSent(true);
      const nextPracticed = Array.from(new Set([...practicedLetters, selectedCloud.letter]));
      const nextSaved = savedCount + 1;
      setPracticedLetters(nextPracticed);
      setSavedCount(nextSaved);
      await advanceRoundOrFinish(nextPracticed, nextSaved);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestart = () => {
    playTapChime();
    clearTimer();
    if (sessionRef.current) {
      sessionRef.current.cancel();
      sessionRef.current = null;
    }
    setIsRecording(false);
    setSeed((s) => s + 1);
    setSkyBatch(0);
    setRoundIdx(0);
    setSelectedCloud(null);
    setPracticedLetters([]);
    setSavedCount(0);
    setRecordedAudioUrl(null);
    setMicError(null);
    setRoundSent(false);
    setStarsEarned(0);
    setStatus('PLAYING');
  };

  if (status === 'SUMMARY') {
    return (
      <div className="p-8 text-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-sky-100 mx-auto flex items-center justify-center">
          <Award className="w-10 h-10 text-sky-600" />
        </div>
        <div>
          <h4 className="font-display text-2xl font-extrabold text-stone-900">
            أحسنت القراءة يا بطل!
          </h4>
          <p className="mt-2 text-stone-600">
            سجّلت قراءة{' '}
            <span className="font-bold text-sky-700 tabular-nums">{savedCount}</span>{' '}
            حروف وأُرسلت أصواتك مباشرة إلى لوحة المعلمة، وحصدت{' '}
            <span className="font-bold text-amber-600 tabular-nums">
              +{starsEarned} نجوم
            </span>
            !
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-display font-bold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>العب مجدداً</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm cursor-pointer"
          >
            <span>العودة إلى ساحة الألعاب</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-6 space-y-4">
      {/* Progress Bar */}
      <div className="flex items-center justify-between gap-4 text-xs font-bold text-stone-600">
        <span>
          السحابة {roundIdx + 1} من {TOTAL_ROUNDS}
        </span>
        <div className="flex-1 h-2.5 bg-sky-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-sky-500 transition-all duration-300"
            style={{ width: `${((roundIdx + 1) / TOTAL_ROUNDS) * 100}%` }}
          />
        </div>
        <span className="tabular-nums text-emerald-700">
          تسجيلاتك: {savedCount}
        </span>
      </div>

      {/* Stage 1: Sky Full of Many Clouds Gliding Back and Forth */}
      {!selectedCloud ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                اختر سحابة من السماء!
              </h4>
              <p className="text-xs sm:text-sm text-slate-600">
                {CLOUDS_PER_SKY} سحابة تذهب وتأتي بالحروف — اضغط على أي سحابة لتقرأ حرفها وتسجّل صوتك
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapChime();
                setSkyBatch((prev) => prev + 1);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-extrabold cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>سحب جديدة (باقي الحروف)</span>
            </button>
          </div>

          <div className="relative rounded-3xl bg-gradient-to-b from-sky-500 via-sky-300 to-indigo-100 border-2 border-sky-200 py-5 px-2 sm:px-3 overflow-hidden shadow-inner space-y-2.5">
            {/* Decorative Sun */}
            <div
              aria-hidden="true"
              className="absolute top-3 left-4 w-12 h-12 rounded-full bg-amber-300 border-4 border-amber-100/90 shadow-md opacity-95 pointer-events-none"
            />

            {/* 4 Horizontal Drifting Sky Lanes (4 clouds per lane = 16 moving clouds) */}
            <div className="relative z-10 space-y-2">
              {cloudLanes.map((laneClouds, laneIdx) => (
                <div key={`lane-${laneIdx}`} className="w-full overflow-hidden py-1">
                  <div
                    className={`w-[152%] -mx-[26%] flex items-center justify-around gap-3 hover:[animation-play-state:paused] ${
                      LANE_ANIMATION_CLASSES[laneIdx % LANE_ANIMATION_CLASSES.length]
                    }`}
                  >
                    {laneClouds.map((item, cloudIdx) => {
                      const tint = CLOUD_TINTS[(laneIdx + cloudIdx) % CLOUD_TINTS.length];
                      const alreadyRecorded = practicedLetters.includes(item.letter);
                      return (
                        <button
                          key={`${skyBatch}-${item.letter}`}
                          type="button"
                          onClick={() => handleSelectCloud(item)}
                          className="group relative cursor-pointer focus:outline-none animate-cloud-bob shrink-0"
                        >
                          <div className="relative flex flex-col items-center justify-center w-32 h-22 sm:w-36 sm:h-24 transition-transform group-hover:scale-110 active:scale-95">
                            <svg
                              viewBox="0 0 200 120"
                              className="absolute inset-0 w-full h-full drop-shadow-md"
                              aria-hidden="true"
                            >
                              <path
                                d="M42 98H160C177 98 188 86 188 71C188 57 177 45 163 44C158 24 140 12 119 12C102 12 87 21 80 35C74 31 66 29 58 29C39 29 24 44 24 63C15 66 10 74 10 83C10 92 24 98 42 98Z"
                                fill={tint.fill}
                                stroke={alreadyRecorded ? '#10B981' : tint.stroke}
                                strokeWidth="4.5"
                              />
                            </svg>

                            {alreadyRecorded && (
                              <span
                                title="تم تسجيل هذا الحرف"
                                className="absolute -top-1 right-2 z-20 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </span>
                            )}

                            <div className="relative z-10 flex flex-col items-center pt-1.5">
                              <span
                                className={`font-display text-3xl sm:text-4xl font-extrabold leading-none ${tint.text}`}
                              >
                                {item.letter}
                              </span>
                              <span className="text-[11px] font-bold text-slate-600 mt-0.5">
                                {item.word}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Stage 2: Read Letter & Record Voice */
        <div className="space-y-5 max-w-xl mx-auto">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isRecording || submitting}
              onClick={() => {
                playTapChime();
                setSelectedCloud(null);
                setRecordedAudioUrl(null);
                setMicError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>اختر سحابة أخرى</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapChime();
                speakArabic(`حرف ${selectedCloud.name}، ${selectedCloud.word}`);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>استمع للحرف</span>
            </button>
          </div>

          <div className="rounded-3xl bg-gradient-to-b from-sky-50 to-indigo-50 border-2 border-sky-200 p-6 text-center space-y-2">
            <p className="text-xs font-bold text-sky-700">اقرأ هذا الحرف بصوتك الجميل:</p>
            <div className="font-display text-7xl font-extrabold text-indigo-700 leading-none">
              {selectedCloud.letter}
            </div>
            <p className="font-display text-xl font-extrabold text-slate-900 pt-1">
              حرف {selectedCloud.name} — {selectedCloud.wordWithHarakat}
            </p>
          </div>

          {/* Voice Recorder Controls */}
          <div className="rounded-3xl bg-white border border-indigo-100 p-5 space-y-4 text-center shadow-xs">
            <input
              ref={audioFileInputRef}
              type="file"
              accept="audio/*"
              capture="user"
              onChange={handleAudioFileUpload}
              className="hidden"
            />

            {!recordedAudioUrl ? (
              <div className="space-y-3">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="w-full py-4 px-6 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-display text-base sm:text-lg font-extrabold inline-flex items-center justify-center gap-2.5 shadow-sm cursor-pointer"
                  >
                    <Mic className="w-5 h-5" />
                    <span>سجّل الصوت واقرأ الحرف</span>
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-sm font-extrabold">
                      <span className="w-3 h-3 rounded-full bg-rose-600 animate-ping" />
                      <span className="tabular-nums">
                        جاري التسجيل... اقرأ الحرف الآن (0:{String(recordSeconds).padStart(2, '0')})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void stopRecording()}
                      className="w-full py-3.5 px-6 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-display text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Square className="w-4 h-4 fill-white" />
                      <span>إيقاف التسجيل</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-2">
                  <p className="text-xs font-extrabold text-emerald-900">
                    تم تسجيل صوتك! اسمعه قبل الإرسال للمعلمة:
                  </p>
                  <audio
                    controls
                    src={recordedAudioUrl}
                    className="w-full h-10"
                  />
                </div>

                {roundSent ? (
                  <div className="p-3 rounded-2xl bg-emerald-100 text-emerald-900 text-sm font-extrabold inline-flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    <span>وصل تسجيلك الصوتي للمعلمة!</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={startRecording}
                      className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>إعادة التسجيل</span>
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSendRecording}
                      className="flex-1 py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-display text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {submitting
                          ? 'جاري الإرسال للمعلمة...'
                          : 'أرسل صوتي للمعلمة والمتابعة'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {micError && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-bold space-y-2.5">
                <p className="leading-relaxed">{micError}</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>إعادة محاولة الميكروفون</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>تسجيل / رفع صوت من الجهاز</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextPracticed = Array.from(
                        new Set([...practicedLetters, selectedCloud.letter])
                      );
                      setPracticedLetters(nextPracticed);
                      void advanceRoundOrFinish(nextPracticed, savedCount);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-extrabold hover:bg-amber-100 cursor-pointer"
                  >
                    متابعة للسحابة التالية
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
