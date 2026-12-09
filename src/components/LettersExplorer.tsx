import { useEffect, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Palette,
  PenTool,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ARABIC_ALPHABET, type ArabicLetterItem } from '../utils/arabicAlphabet';
import type { WritingStroke } from '../types/curriculum';
import { LetterColoringStudio } from './LetterColoringStudio';
import { LetterWritingStudio } from './LetterWritingStudio';
import { playSuccessChime, playTapChime, speakArabic } from '../utils/soundFx';

interface LettersExplorerProps {
  completedLetters: string[];
  writtenLetters: string[];
  coloredLetters?: string[];
  homeworkLetters?: string[];
  initialSelectedLetter?: string;
  initialStudioMode?: 'write' | 'color';
  onCompleteLetter: (
    letter: string,
    practicedWriting?: boolean,
    practicedColoring?: boolean
  ) => Promise<void>;
  onSaveWritingClip?: (clip: {
    letter: string;
    status: 'correct' | 'incorrect' | 'incomplete';
    accuracy: number;
    durationMs: number;
    strokes: WritingStroke[];
  }) => Promise<void>;
}

export function LettersExplorer({
  completedLetters,
  writtenLetters,
  coloredLetters = [],
  homeworkLetters = [],
  initialSelectedLetter,
  initialStudioMode = 'write',
  onCompleteLetter,
  onSaveWritingClip,
}: LettersExplorerProps) {
  const [filter, setFilter] = useState<'all' | 'done' | 'todo'>('all');
  const [studioMode, setStudioMode] = useState<'write' | 'color'>(initialStudioMode);
  const [selected, setSelected] = useState<ArabicLetterItem>(() => {
    if (initialSelectedLetter) {
      return (
        ARABIC_ALPHABET.find((item) => item.letter === initialSelectedLetter) ??
        ARABIC_ALPHABET[0]
      );
    }
    const nextUnfinished = ARABIC_ALPHABET.find(
      (item) => !completedLetters.includes(item.letter)
    );
    return nextUnfinished ?? ARABIC_ALPHABET[0];
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialSelectedLetter) {
      const found = ARABIC_ALPHABET.find((i) => i.letter === initialSelectedLetter);
      if (found) setSelected(found);
    }
  }, [initialSelectedLetter]);

  useEffect(() => {
    setStudioMode(initialStudioMode);
  }, [initialStudioMode]);

  const filteredLetters = ARABIC_ALPHABET.filter((item) => {
    const isDone = completedLetters.includes(item.letter);
    if (filter === 'done') return isDone;
    if (filter === 'todo') return !isDone;
    return true;
  });

  const handleSelectLetter = (item: ArabicLetterItem) => {
    playTapChime();
    setSelected(item);
    speakArabic(`حرف ${item.name}، ${item.word}`);
  };

  const handleMarkPracticed = async () => {
    setSaving(true);
    try {
      await onCompleteLetter(selected.letter, false);
      playSuccessChime();
      speakArabic(`أحسنت! أتقنت نطق حرف ${selected.name}`);
    } finally {
      setSaving(false);
    }
  };

  const isSelectedDone = completedLetters.includes(selected.letter);
  const isSelectedWritten = writtenLetters.includes(selected.letter);
  const isSelectedColored = coloredLetters.includes(selected.letter);

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
            حروف الهجاء والكتابة والتلوين (٢٨ حرفاً)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            القراءة:{' '}
            <span className="font-bold text-indigo-700 tabular-nums">
              {completedLetters.length} / ٢٨
            </span>{' '}
            · الكتابة:{' '}
            <span className="font-bold text-emerald-700 tabular-nums">
              {writtenLetters.length} / ٢٨
            </span>{' '}
            · التلوين:{' '}
            <span className="font-bold text-pink-700 tabular-nums">
              {coloredLetters.length} / ٢٨
            </span>
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-indigo-100/70 rounded-2xl self-start">
          <button
            type="button"
            onClick={() => {
              playTapChime();
              setFilter('all');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'all'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-indigo-900 hover:bg-white/60'
            }`}
          >
            الكل (٢٨)
          </button>
          <button
            type="button"
            onClick={() => {
              playTapChime();
              setFilter('todo');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'todo'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-indigo-900 hover:bg-white/60'
            }`}
          >
            للتعلم ({28 - completedLetters.length})
          </button>
          <button
            type="button"
            onClick={() => {
              playTapChime();
              setFilter('done');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'done'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-indigo-900 hover:bg-white/60'
            }`}
          >
            متقنة ({completedLetters.length})
          </button>
        </div>
      </div>

      {/* 28 Letters Strip Selector */}
      <div className="bg-white rounded-[28px] border border-indigo-100 shadow-xs p-4 sm:p-5">
        {filteredLetters.length === 0 ? (
          <div className="py-8 text-center text-slate-500 text-sm">
            لا توجد حروف في هذا التصنيف حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-14 gap-2">
            {filteredLetters.map((item) => {
              const isDone = completedLetters.includes(item.letter);
              const isWritten = writtenLetters.includes(item.letter);
              const isColored = coloredLetters.includes(item.letter);
              const isHomework = homeworkLetters.includes(item.letter);
              const isActive = selected.letter === item.letter;
              return (
                <button
                  key={item.letter}
                  type="button"
                  onClick={() => handleSelectLetter(item)}
                  className={`relative flex flex-col items-center justify-center min-h-[68px] rounded-2xl border-2 transition-all cursor-pointer ${
                    isActive
                      ? 'border-indigo-600 bg-indigo-50 shadow-sm scale-[1.04]'
                      : isHomework
                        ? 'border-amber-300 bg-amber-50/70 hover:border-amber-400'
                        : isDone && isWritten
                          ? 'border-emerald-200 bg-emerald-50/70 hover:border-emerald-400'
                          : isDone
                            ? 'border-sky-200 bg-sky-50/60 hover:border-sky-400'
                            : 'border-slate-200/80 bg-[#F8FAFF] hover:bg-white hover:border-indigo-300'
                  }`}
                >
                  <span className="font-display text-2xl font-extrabold text-slate-900 leading-none">
                    {item.letter}
                  </span>
                  <span className="mt-1 text-[10px] font-bold text-slate-500 truncate max-w-[90%]">
                    {item.word}
                  </span>
                  {isHomework && (
                    <BookOpenCheck
                      className="w-3 h-3 text-amber-600 absolute top-1.5 right-1.5"
                      aria-label="واجب المعلمة"
                    />
                  )}
                  {isWritten && (
                    <PenTool
                      className="w-3 h-3 text-emerald-600 absolute top-1.5 left-1.5"
                      aria-label="متقن الكتابة"
                    />
                  )}
                  {isColored && (
                    <Palette
                      className="w-3 h-3 text-pink-600 absolute bottom-1.5 left-1.5"
                      aria-label="تم التلوين"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Letter Card + Interactive Writing Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Letter Reading & Pronunciation Card */}
        <div
          className={`lg:col-span-4 rounded-[28px] border ${selected.accentBorder} ${selected.accentBg} p-6 flex flex-col justify-between gap-5 shadow-xs`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-slate-600">
                الحرف {selected.order} من ٢٨
              </span>
              <h3 className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
                حرف {selected.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapChime();
                speakArabic(`حرف ${selected.name}، ${selected.word}`);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 text-xs font-bold shadow-xs cursor-pointer shrink-0"
            >
              <Volume2 className="w-4 h-4 text-indigo-600" />
              <span>استمع للنطق</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-white/80 py-7 px-5 text-center shadow-xs">
            <div className="font-display text-8xl font-extrabold text-indigo-700 leading-none select-none">
              {selected.letter}
            </div>
            <div className="mt-4 font-display text-3xl font-extrabold text-slate-900">
              {selected.wordWithHarakat}
            </div>
            <p className="mt-2 text-xs sm:text-sm text-slate-600">{selected.hint}</p>
          </div>

          <div className="space-y-2.5">
            {isSelectedDone ? (
              <div className="w-full py-3 px-4 rounded-2xl bg-emerald-100 text-emerald-900 font-bold text-xs sm:text-sm flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>تم إتقان نطق الحرف</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleMarkPracticed}
                className="w-full py-3.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-display text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>{saving ? 'جاري الحفظ...' : 'أتقنت النطق! (+١ نجمة)'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Interactive Letter Writing & Coloring Studio */}
        <div className="lg:col-span-8 space-y-3">
          <div className="inline-flex items-center gap-1.5 p-1.5 bg-white rounded-2xl border border-indigo-100 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                playTapChime();
                setStudioMode('write');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                studioMode === 'write'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-indigo-50'
              }`}
            >
              <PenTool className="w-4 h-4" />
              <span>تعلّم الكتابة</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapChime();
                setStudioMode('color');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                studioMode === 'color'
                  ? 'bg-pink-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-pink-50'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>تلوين الحرف</span>
            </button>
          </div>

          {studioMode === 'write' ? (
            <LetterWritingStudio
              item={selected}
              isWritten={isSelectedWritten}
              onCompleteWriting={(letter) => onCompleteLetter(letter, true, false)}
              onSaveWritingClip={onSaveWritingClip}
            />
          ) : (
            <LetterColoringStudio
              item={selected}
              isColored={isSelectedColored}
              onCompleteColoring={(letter) => onCompleteLetter(letter, false, true)}
            />
          )}
        </div>
      </div>
    </section>
  );
}
