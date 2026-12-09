import { useEffect, useMemo, useState } from 'react';
import { Award, RotateCcw, Volume2, X } from 'lucide-react';
import { ARABIC_ALPHABET } from '../utils/arabicAlphabet';
import type { GameConfig } from '../types/curriculum';
import { CloudVoiceGame } from './CloudVoiceGame';
import { playGentleRetry, playSuccessChime, playTapChime, speakArabic } from '../utils/soundFx';

interface InteractiveGameModalProps {
  game: GameConfig;
  onClose: () => void;
  onFinishGame: (gameId: string, score: number, practicedLetters: string[]) => Promise<number>;
  onSaveVoiceRecording?: (
    letter: string,
    audioDataUrl: string,
    durationSec: number
  ) => Promise<boolean>;
}

interface RoundQuestion {
  prompt: string;
  targetLetter: string;
  displayCue?: string;
  options: string[];
  correctAnswer: string;
  isSequence?: boolean;
  sequenceTarget?: string[];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildRoundsForGame(game: GameConfig): RoundQuestion[] {
  if (game.mode === 'custom-quiz' && game.questions && game.questions.length > 0) {
    return game.questions.map((q) => ({
      prompt: q.prompt,
      targetLetter: q.targetLetter,
      options: q.options,
      correctAnswer: q.correctAnswer,
    }));
  }

  if (game.mode === 'letter-order') {
    const startIndices = shuffle([0, 4, 8, 12, 16, 20, 24]).slice(0, 3);
    return startIndices.map((startIdx) => {
      const seq = ARABIC_ALPHABET.slice(startIdx, startIdx + 4).map((x) => x.letter);
      return {
        prompt: 'رتّب عربات القطار بالترتيب الهجائي الصحيح:',
        targetLetter: seq[0],
        options: shuffle(seq),
        correctAnswer: seq.join('-'),
        isSequence: true,
        sequenceTarget: seq,
      };
    });
  }

  const sampled = shuffle(ARABIC_ALPHABET).slice(0, 5);
  return sampled.map((target) => {
    const distractors = shuffle(
      ARABIC_ALPHABET.filter((item) => item.letter !== target.letter)
    )
      .slice(0, 3)
      .map((item) => item.letter);
    const options = shuffle([target.letter, ...distractors]);

    if (game.mode === 'word-picture') {
      return {
        prompt: `ما هو الحرف الأول في كلمة "${target.wordWithHarakat}"؟`,
        targetLetter: target.letter,
        displayCue: `${target.wordWithHarakat} · ${target.hint}`,
        options,
        correctAnswer: target.letter,
      };
    }

    if (game.mode === 'letter-sound') {
      return {
        prompt: 'اضغط على زر الصوت واستمع، ثم اختر الحرف الصحيح:',
        targetLetter: target.letter,
        displayCue: target.name,
        options,
        correctAnswer: target.letter,
      };
    }

    return {
      prompt: `ابحث عن حرف "${target.name}" (${target.word}) بين البطاقات:`,
      targetLetter: target.letter,
      displayCue: target.letter,
      options,
      correctAnswer: target.letter,
    };
  });
}

export function InteractiveGameModal({
  game,
  onClose,
  onFinishGame,
  onSaveVoiceRecording,
}: InteractiveGameModalProps) {
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => buildRoundsForGame(game), [game, seed]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [selectedSequence, setSelectedSequence] = useState<string[]>([]);
  const [status, setStatus] = useState<'PLAYING' | 'SUMMARY'>('PLAYING');
  const [starsEarned, setStarsEarned] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);

  const currentRound = rounds[roundIdx];

  const speakRoundPrompt = (round: RoundQuestion) => {
    const item = ARABIC_ALPHABET.find((l) => l.letter === round.targetLetter);
    if (game.mode === 'letter-sound') {
      speakArabic(item ? `حرف ${item.name}، ${item.word}` : round.targetLetter);
    } else if (game.mode === 'letter-catch') {
      speakArabic(
        item ? `ابحث عن حرف ${item.name}، ${item.word}` : round.prompt
      );
    } else if (game.mode === 'word-picture') {
      speakArabic(
        item ? `ما هو الحرف الأول في كلمة ${item.word}؟` : round.prompt
      );
    } else if (game.mode === 'letter-order') {
      speakArabic('رتّب الحروف بالترتيب الهجائي الصحيح');
    } else {
      speakArabic(round.prompt);
    }
  };

  useEffect(() => {
    if (game.mode !== 'cloud-voice' && status === 'PLAYING' && currentRound) {
      speakRoundPrompt(currentRound);
    }
  }, [status, roundIdx, currentRound, game.mode]);

  const advanceOrFinish = async (nextCorrectCount: number) => {
    if (roundIdx + 1 < rounds.length) {
      setTimeout(() => {
        setFeedback('idle');
        setSelectedSequence([]);
        setRoundIdx((prev) => prev + 1);
      }, 650);
    } else {
      const score = Math.round((nextCorrectCount / rounds.length) * 100);
      const practiced = Array.from(new Set(rounds.map((r) => r.targetLetter)));
      setSubmitting(true);
      try {
        const earned = await onFinishGame(game.id, score, practiced);
        setStarsEarned(earned);
        playSuccessChime();
        speakArabic('أحسنت يا بطل الروضة! لقد أنهيت اللعبة بنجاح');
        setStatus('SUMMARY');
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleOptionPick = (option: string) => {
    if (feedback !== 'idle' || submitting) return;

    if (currentRound.isSequence && currentRound.sequenceTarget) {
      if (selectedSequence.includes(option)) return;
      const expectedNext = currentRound.sequenceTarget[selectedSequence.length];
      if (option === expectedNext) {
        playTapChime();
        const nextSeq = [...selectedSequence, option];
        setSelectedSequence(nextSeq);
        if (nextSeq.length === currentRound.sequenceTarget.length) {
          setFeedback('correct');
          playSuccessChime();
          speakArabic('ممتاز! ترتيب صحيح');
          const nextCorrect = correctCount + 1;
          setCorrectCount(nextCorrect);
          advanceOrFinish(nextCorrect);
        }
      } else {
        playGentleRetry();
        speakArabic('حاول مرة أخرى');
        setFeedback('wrong');
        setTimeout(() => setFeedback('idle'), 500);
      }
      return;
    }

    if (option === currentRound.correctAnswer) {
      setFeedback('correct');
      playSuccessChime();
      speakArabic('أحسنت! إجابة صحيحة');
      const nextCorrect = correctCount + 1;
      setCorrectCount(nextCorrect);
      advanceOrFinish(nextCorrect);
    } else {
      setFeedback('wrong');
      playGentleRetry();
      speakArabic('حاول مرة أخرى');
      setTimeout(() => setFeedback('idle'), 550);
    }
  };

  const handleRestart = () => {
    playTapChime();
    setSeed((s) => s + 1);
    setRoundIdx(0);
    setCorrectCount(0);
    setFeedback('idle');
    setSelectedSequence([]);
    setStarsEarned(0);
    setStatus('PLAYING');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={game.title}
    >
      <div
        className={`bg-white w-full ${
          game.mode === 'cloud-voice' ? 'max-w-4xl' : 'max-w-2xl'
        } max-h-[92vh] overflow-y-auto rounded-3xl border border-stone-200 shadow-xl`}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-amber-50/70 border-b border-stone-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-extrabold text-stone-900">
              {game.title}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              {game.letterRangeLabel} · المكافأة: {game.starReward} نجوم
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق اللعبة"
            className="w-10 h-10 rounded-xl bg-white border border-stone-200 flex items-center justify-center text-stone-600 hover:text-stone-900 hover:bg-stone-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {game.mode === 'cloud-voice' ? (
          <CloudVoiceGame
            game={game}
            onClose={onClose}
            onSaveVoiceRecording={
              onSaveVoiceRecording ?? (async () => false)
            }
            onFinishGame={onFinishGame}
          />
        ) : status === 'PLAYING' && currentRound ? (
          <div className="p-6 sm:p-8 space-y-6">
            {/* Progress Bar */}
            <div className="flex items-center justify-between gap-4 text-xs font-bold text-stone-600">
              <span>
                الجولة {roundIdx + 1} من {rounds.length}
              </span>
              <div className="flex-1 h-2.5 bg-stone-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${((roundIdx + 1) / rounds.length) * 100}%` }}
                />
              </div>
              <span className="tabular-nums text-emerald-700">
                الإجابات: {correctCount}
              </span>
            </div>

            {/* Prompt Area */}
            <div className="bg-[#FAF9F5] rounded-2xl border border-stone-200/80 p-6 text-center space-y-4">
              <p className="font-display text-xl font-bold text-stone-900">
                {currentRound.prompt}
              </p>

              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  speakRoundPrompt(currentRound);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold text-sm sm:text-base shadow-sm cursor-pointer"
              >
                <Volume2 className="w-5 h-5" />
                <span>
                  {game.mode === 'letter-sound' ? 'اسمع الحرف مرة أخرى' : 'استمع للسؤال'}
                </span>
              </button>

              {game.mode === 'letter-catch' && currentRound.displayCue && (
                <div className="font-display text-6xl font-extrabold text-amber-600">
                  {currentRound.displayCue}
                </div>
              )}

              {game.mode === 'word-picture' && currentRound.displayCue && (
                <div className="text-lg font-bold text-emerald-800">
                  {currentRound.displayCue}
                </div>
              )}

              {currentRound.isSequence && currentRound.sequenceTarget && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  {currentRound.sequenceTarget.map((letter, idx) => {
                    const filled = selectedSequence[idx];
                    return (
                      <div
                        key={letter}
                        className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center font-display text-2xl font-extrabold ${
                          filled
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                            : 'border-dashed border-stone-300 bg-white text-stone-300'
                        }`}
                      >
                        {filled ?? '؟'}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Answer Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {currentRound.options.map((opt) => {
                const alreadyPicked =
                  currentRound.isSequence && selectedSequence.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={alreadyPicked || submitting}
                    onClick={() => handleOptionPick(opt)}
                    className={`min-h-[84px] rounded-2xl border-2 font-display text-3xl font-extrabold transition-all cursor-pointer ${
                      alreadyPicked
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 opacity-60'
                        : 'border-stone-200 bg-white text-stone-900 hover:border-sky-400 hover:bg-sky-50 active:scale-95 shadow-xs'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {/* Feedback line */}
            <div className="min-h-6 text-center text-sm font-bold">
              {feedback === 'correct' && (
                <span className="text-emerald-700">ممتاز! إجابة رائعة يا بطل!</span>
              )}
              {feedback === 'wrong' && (
                <span className="text-amber-700">حاول مرة أخرى، أنت قريب جداً!</span>
              )}
            </div>
          </div>
        ) : (
          <div className="p-8 text-center space-y-6">
            <div className="w-20 h-20 rounded-full bg-amber-100 mx-auto flex items-center justify-center">
              <Award className="w-10 h-10 text-amber-600" />
            </div>
            <div>
              <h4 className="font-display text-2xl font-extrabold text-stone-900">
                أحسنت يا بطل الروضة!
              </h4>
              <p className="mt-2 text-stone-600">
                أكملت اللعبة وحصلت على{' '}
                <span className="font-bold text-amber-600 tabular-nums">
                  +{starsEarned} نجوم
                </span>{' '}
                تضاف إلى رصيدك مباشرة!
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
        )}
      </div>
    </div>
  );
}
