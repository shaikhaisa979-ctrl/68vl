import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckSquare,
  Heart,
  Pencil,
  Plus,
  Shuffle,
  Sparkles,
  Star,
  ThumbsUp,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { StudentProfile } from '../types/curriculum';
import { AvatarArt } from './AvatarArt';
import { playGentleRetry, playSuccessChime, playTapChime, speakArabic } from '../utils/soundFx';

interface DojoSkill {
  id: string;
  label: string;
  delta: number;
  category: 'positive' | 'needs-work';
  emoji: string;
  badgeId?: string;
}

const DEFAULT_DOJO_SKILLS: DojoSkill[] = [
  { id: 'pos-participate', label: 'مشاركة وتفاعل', delta: 1, category: 'positive', emoji: '🙋' },
  { id: 'pos-correct', label: 'إجابة صحيحة', delta: 2, category: 'positive', emoji: '🌟' },
  { id: 'pos-reading', label: 'قراءة حرف جميل', delta: 2, category: 'positive', emoji: '📖' },
  { id: 'pos-teamwork', label: 'عمل جماعي رائع', delta: 2, category: 'positive', emoji: '🤝' },
  { id: 'pos-helping', label: 'مساعدة الأصدقاء', delta: 1, category: 'positive', emoji: '💛' },
  { id: 'pos-calm', label: 'هدوء وانضباط', delta: 1, category: 'positive', emoji: '🌿' },
  { id: 'pos-homework', label: 'إتمام الواجب بإتقان', delta: 3, category: 'positive', emoji: '📝' },
  {
    id: 'pos-hero',
    label: 'بطل الحصة',
    delta: 5,
    category: 'positive',
    emoji: '🏆',
    badgeId: 'teacher-hero',
  },
  { id: 'neg-focus', label: 'يحتاج تركيزاً أكثر', delta: -1, category: 'needs-work', emoji: '👀' },
  { id: 'neg-interrupt', label: 'عدم مقاطعة الأصدقاء', delta: -1, category: 'needs-work', emoji: '🤫' },
  { id: 'neg-calm', label: 'الالتزام بالهدوء', delta: -1, category: 'needs-work', emoji: '⚠️' },
];

const CUSTOM_SKILLS_KEY = 'baraem_dojo_custom_skills_v1';

function loadCustomSkills(): DojoSkill[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SKILLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const DEFAULT_ARABIC_NAMES = [
  'سلمى',
  'عمر',
  'ليان',
  'آدم',
  'نور',
  'يوسف',
  'مريم',
  'ريان',
];

interface ClassDojoPointsBoardProps {
  students: StudentProfile[];
  onAwardPoints: (
    pins: string[],
    delta: number,
    reason: string,
    badgeId?: string
  ) => Promise<boolean>;
  onClearAllPoints: () => Promise<boolean>;
  onRenameStudents: (updates: Array<{ pin: string; label: string }>) => Promise<boolean>;
}

export function ClassDojoPointsBoard({
  students,
  onAwardPoints,
  onClearAllPoints,
  onRenameStudents,
}: ClassDojoPointsBoardProps) {
  const [customSkills, setCustomSkills] = useState<DojoSkill[]>(() => loadCustomSkills());
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedPins, setSelectedPins] = useState<string[]>([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});

  // Modal target: either array of PINs, or null when closed
  const [modalTargetPins, setModalTargetPins] = useState<string[] | null>(null);
  const [modalTitle, setModalTitle] = useState<string>('');
  const [skillTab, setSkillTab] = useState<'positive' | 'needs-work'>('positive');

  // Custom skill creator inside modal
  const [showAddSkill, setShowAddSkill] = useState(false);
  const [newSkillLabel, setNewSkillLabel] = useState('');
  const [newSkillDelta, setNewSkillDelta] = useState(2);

  // Random student picker state
  const [randomPicking, setRandomPicking] = useState(false);
  const [highlightedPin, setHighlightedPin] = useState<string | null>(null);

  // Floating ClassDojo celebration banner
  const [dojoBanner, setDojoBanner] = useState<{
    text: string;
    positive: boolean;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_SKILLS_KEY, JSON.stringify(customSkills));
    } catch {
      // ignore storage errors
    }
  }, [customSkills]);

  const studentDisplayNames = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((stu, idx) => {
      const explicit = stu.name?.trim() || stu.teacherLabel?.trim();
      map.set(
        stu.pin,
        explicit || DEFAULT_ARABIC_NAMES[idx % DEFAULT_ARABIC_NAMES.length]
      );
    });
    return map;
  }, [students]);

  const getDisplayName = (stu: StudentProfile) =>
    studentDisplayNames.get(stu.pin) || stu.name || stu.teacherLabel || 'طالب';

  const sortedStudents = useMemo(
    () =>
      [...students].sort(
        (a, b) =>
          Number(Boolean(b.name || b.teacherLabel)) -
            Number(Boolean(a.name || a.teacherLabel)) || b.stars - a.stars
      ),
    [students]
  );

  const activeStudents = useMemo(
    () => sortedStudents.filter((s) => Boolean(s.name || s.teacherLabel)),
    [sortedStudents]
  );

  const allSkills = useMemo(
    () => [...DEFAULT_DOJO_SKILLS, ...customSkills],
    [customSkills]
  );

  const totalClassPoints = useMemo(
    () => students.reduce((sum, s) => sum + s.stars, 0),
    [students]
  );

  const positiveCount = useMemo(
    () =>
      students.reduce(
        (sum, s) => sum + (s.pointsLog ?? []).filter((e) => e.delta > 0).length,
        0
      ),
    [students]
  );

  const needsWorkCount = useMemo(
    () =>
      students.reduce(
        (sum, s) => sum + (s.pointsLog ?? []).filter((e) => e.delta < 0).length,
        0
      ),
    [students]
  );

  const recentFeed = useMemo(() => {
    return students
      .flatMap((stu) =>
        (stu.pointsLog ?? []).map((entry) => ({
          ...entry,
          student: stu,
        }))
      )
      .sort((a, b) => new Date(b.awardedAt).getTime() - new Date(a.awardedAt).getTime())
      .slice(0, 10);
  }, [students]);

  const openModalForPins = (pins: string[], title: string) => {
    if (pins.length === 0) return;
    playTapChime();
    setModalTargetPins(pins);
    setModalTitle(title);
    setSkillTab('positive');
    setShowAddSkill(false);
  };

  const openWholeClassModal = () => {
    const targetList = activeStudents.length > 0 ? activeStudents : sortedStudents;
    openModalForPins(
      targetList.map((s) => s.pin),
      `كل الصف (${targetList.length} طلاب)`
    );
  };

  const handleTileClick = (stu: StudentProfile) => {
    if (multiSelectMode) {
      playTapChime();
      setSelectedPins((prev) =>
        prev.includes(stu.pin) ? prev.filter((p) => p !== stu.pin) : [...prev, stu.pin]
      );
      return;
    }
    openModalForPins([stu.pin], getDisplayName(stu));
  };

  const handleOpenRenameModal = () => {
    playTapChime();
    const initialDraft: Record<string, string> = {};
    students.forEach((stu) => {
      initialDraft[stu.pin] = getDisplayName(stu);
    });
    setDraftNames(initialDraft);
    setShowRenameModal(true);
  };

  const handleSaveNames = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const updates = students.map((stu) => ({
        pin: stu.pin,
        label: (draftNames[stu.pin] ?? '').trim(),
      }));
      const ok = await onRenameStudents(updates);
      if (ok) {
        playSuccessChime();
        setShowRenameModal(false);
        setDojoBanner({
          text: 'تم حفظ أسماء الطلاب في لوحة النقاط بنجاح.',
          positive: true,
        });
        setTimeout(() => setDojoBanner(null), 3500);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRandomPick = () => {
    const pool = activeStudents.length > 0 ? activeStudents : sortedStudents;
    if (pool.length === 0 || randomPicking) return;
    setRandomPicking(true);
    playTapChime();

    let step = 0;
    const maxSteps = 12;
    const interval = window.setInterval(() => {
      const candidate = pool[Math.floor(Math.random() * pool.length)];
      setHighlightedPin(candidate.pin);
      step += 1;
      if (step >= maxSteps) {
        window.clearInterval(interval);
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        const chosenName = getDisplayName(chosen);
        setHighlightedPin(chosen.pin);
        setRandomPicking(false);
        playSuccessChime();
        speakArabic(`البطل المختار ${chosenName}`);
        setTimeout(() => {
          setHighlightedPin(null);
          openModalForPins([chosen.pin], `الاختيار العشوائي: ${chosenName}`);
        }, 550);
      }
    }, 95);
  };

  const handleApplySkill = async (skill: DojoSkill) => {
    if (!modalTargetPins || modalTargetPins.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onAwardPoints(
        modalTargetPins,
        skill.delta,
        skill.label,
        skill.badgeId
      );
      if (ok) {
        if (skill.delta >= 0) {
          playSuccessChime();
        } else {
          playGentleRetry();
        }
        const prefix = skill.delta > 0 ? `+${skill.delta}` : `${skill.delta}`;
        setDojoBanner({
          text: `${skill.emoji} ${prefix} (${skill.label}) ← ${modalTitle}`,
          positive: skill.delta >= 0,
        });
        setTimeout(() => setDojoBanner(null), 4000);
        setModalTargetPins(null);
        setMultiSelectMode(false);
        setSelectedPins([]);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCustomSkill = (e: FormEvent) => {
    e.preventDefault();
    const label = newSkillLabel.trim();
    if (!label) return;
    const absDelta = Math.max(1, Math.min(10, Math.abs(Math.round(newSkillDelta))));
    const delta = skillTab === 'positive' ? absDelta : -absDelta;
    const created: DojoSkill = {
      id: `custom-${Date.now()}`,
      label,
      delta,
      category: skillTab,
      emoji: skillTab === 'positive' ? '✨' : '💬',
    };
    setCustomSkills((prev) => [...prev, created]);
    setNewSkillLabel('');
    setShowAddSkill(false);
    void handleApplySkill(created);
  };

  const positivePct =
    positiveCount + needsWorkCount > 0
      ? Math.round((positiveCount / (positiveCount + needsWorkCount)) * 100)
      : 100;

  return (
    <section className="space-y-5">
      {/* ClassDojo-style Top Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-[#6366F1] via-[#7C3AED] to-[#EC4899] text-white p-5 sm:p-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/95 flex items-center justify-center shrink-0 shadow-sm">
            <Heart className="w-7 h-7 text-rose-500 fill-rose-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-2xl font-extrabold">
                نقاطي سر سعادتي
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-extrabold">
                نظام كلاس دوجو التفاعلي
              </span>
            </div>
            <p className="text-xs sm:text-sm text-indigo-50 mt-1">
              اضغطي على أي طالب أو «كل الصف» لمنح نقاط فورية على الإجابات والسلوك الإيجابي.
            </p>
          </div>
        </div>

        {/* Positive Donut Summary */}
        <div className="flex items-center gap-4 bg-white/15 backdrop-blur-xs border border-white/25 rounded-2xl px-4 py-3 shrink-0">
          <div className="text-center">
            <p className="text-[11px] font-bold text-indigo-100">مجموع نقاط الصف</p>
            <p className="font-display text-2xl font-extrabold tabular-nums">
              {totalClassPoints}
            </p>
          </div>
          <div className="w-px h-9 bg-white/25" />
          <div className="text-center">
            <p className="text-[11px] font-bold text-emerald-200">إيجابية الصف</p>
            <p className="font-display text-2xl font-extrabold tabular-nums">
              {positivePct}%
            </p>
          </div>
        </div>
      </div>

      {/* Live Celebration Toast Banner */}
      {dojoBanner && (
        <div
          className={`p-4 rounded-2xl border-2 font-display text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 shadow-sm animate-bounce ${
            dojoBanner.positive
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
          <span>{dojoBanner.text}</span>
        </div>
      )}

      {/* ClassDojo Quick Toolbar */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openWholeClassModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display text-xs sm:text-sm font-extrabold cursor-pointer shadow-xs"
          >
            <Users className="w-4 h-4" />
            <span>منح نقاط لكل الصف</span>
          </button>

          <button
            type="button"
            onClick={handleRandomPick}
            disabled={randomPicking}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-display text-xs sm:text-sm font-extrabold cursor-pointer shadow-xs"
          >
            <Shuffle className="w-4 h-4" />
            <span>{randomPicking ? 'جاري الاختيار...' : 'اختيار طالب عشوائي'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapChime();
              setMultiSelectMode((prev) => !prev);
              setSelectedPins([]);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer border transition-colors ${
              multiSelectMode
                ? 'bg-emerald-600 text-white border-emerald-700'
                : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>{multiSelectMode ? 'إلغاء التحديد المتعدد' : 'تحديد عدة طلاب'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenRenameModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors"
          >
            <Pencil className="w-4 h-4" />
            <span>تعديل أسماء الطلاب</span>
          </button>

          <button
            type="button"
            disabled={submitting || totalClassPoints === 0}
            onClick={() => {
              playTapChime();
              setConfirmClearAll(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>مسح جميع النقاط</span>
          </button>
        </div>

        {multiSelectMode && (
          <button
            type="button"
            disabled={selectedPins.length === 0}
            onClick={() =>
              openModalForPins(
                selectedPins,
                `مجموعة محددة (${selectedPins.length} طلاب)`
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-200 disabled:text-stone-400 text-white font-display text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            <Award className="w-4 h-4" />
            <span>منح نقاط للمحددين ({selectedPins.length})</span>
          </button>
        )}
      </div>

      {confirmClearAll && (
        <div className="bg-rose-50 border-2 border-rose-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-rose-950">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <p className="text-xs sm:text-sm font-extrabold">
              هل تريدين مسح جميع النقاط لجميع الطلاب وإرجاع رصيدهم إلى ٠؟
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  const ok = await onClearAllPoints();
                  if (ok) {
                    playTapChime();
                    setConfirmClearAll(false);
                    setDojoBanner({
                      text: 'تم مسح جميع النقاط وإرجاع نقاط الصف إلى ٠.',
                      positive: true,
                    });
                    setTimeout(() => setDojoBanner(null), 3500);
                  }
                } finally {
                  setSubmitting(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
            >
              نعم، مسح جميع النقاط
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmClearAll(false)}
              className="px-4 py-2 rounded-xl bg-white border border-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {/* ClassDojo Classroom Tiles Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {/* Whole Class Tile */}
        <button
          type="button"
          onClick={openWholeClassModal}
          className="relative group bg-gradient-to-b from-indigo-50 to-white rounded-[28px] border-2 border-indigo-200 hover:border-indigo-500 p-5 flex flex-col items-center justify-center gap-3 text-center shadow-xs hover:shadow-md transition-all cursor-pointer"
        >
          <span className="absolute top-3 left-3 min-w-9 h-8 px-2.5 rounded-full bg-indigo-600 text-white font-display text-sm font-extrabold flex items-center justify-center shadow-xs tabular-nums">
            {totalClassPoints}
          </span>

          <div className="w-20 h-20 rounded-full bg-indigo-100 border-4 border-white shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
            <Users className="w-10 h-10 text-indigo-600" />
          </div>

          <div>
            <p className="font-display text-base font-extrabold text-indigo-950">
              كل الصف
            </p>
            <p className="text-[11px] font-bold text-indigo-600 mt-0.5">
              نقاط جماعية للجميع
            </p>
          </div>
        </button>

        {/* Individual Student Dojo Tiles */}
        {sortedStudents.map((stu) => {
          const isSelected = selectedPins.includes(stu.pin);
          const isHighlighted = highlightedPin === stu.pin;
          return (
            <button
              key={stu.pin}
              type="button"
              onClick={() => handleTileClick(stu)}
              className={`relative group bg-white rounded-[28px] border-2 p-5 flex flex-col items-center justify-center gap-3 text-center shadow-xs transition-all cursor-pointer ${
                isHighlighted
                  ? 'border-amber-400 bg-amber-50 scale-105 ring-4 ring-amber-200'
                  : isSelected
                    ? 'border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-200'
                    : 'border-stone-200/90 hover:border-sky-400 hover:shadow-md'
              }`}
            >
              {/* Top-left ClassDojo Points Bubble */}
              <span
                className={`absolute top-3 left-3 min-w-9 h-8 px-2.5 rounded-full font-display text-sm font-extrabold flex items-center justify-center shadow-xs tabular-nums ${
                  stu.stars > 0
                    ? 'bg-emerald-500 text-white'
                    : 'bg-stone-200 text-stone-700'
                }`}
              >
                {stu.stars}
              </span>

              {/* Top-right selection checkbox in multi-select mode */}
              {multiSelectMode && (
                <span
                  className={`absolute top-3 right-3 w-7 h-7 rounded-full border-2 flex items-center justify-center ${
                    isSelected
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-white border-stone-300'
                  }`}
                >
                  {isSelected && <Check className="w-4 h-4" />}
                </span>
              )}

              <div className="w-20 h-20 rounded-full bg-amber-50 border-4 border-sky-100 shadow-xs flex items-center justify-center group-hover:scale-105 transition-transform">
                <AvatarArt
                  avatarId={stu.avatarId}
                  customization={stu.avatarCustomization}
                  customPhotoUrl={stu.customPhotoDataUrl}
                  size={64}
                />
              </div>

              <div className="w-full">
                <p className="font-display text-base font-extrabold text-stone-900 truncate">
                  {getDisplayName(stu)}
                </p>
                <p className="text-[11px] font-bold text-stone-500 tabular-nums mt-0.5">
                  نقاط المعلمة: {stu.teacherPoints ?? 0}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live ClassDojo Feed */}
      {recentFeed.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200/80 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <h3 className="font-display text-base font-extrabold text-stone-900">
                سجل نقاط الحصة المباشر
              </h3>
            </div>
            <span className="text-xs font-bold text-stone-500 tabular-nums">
              {positiveCount} إيجابي · {needsWorkCount} تحسين
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {recentFeed.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-stone-50 border border-stone-200/70"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarArt
                    avatarId={item.student.avatarId}
                    customization={item.student.avatarCustomization}
                    customPhotoUrl={item.student.customPhotoDataUrl}
                    size={30}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-stone-900 truncate">
                      {getDisplayName(item.student)}
                    </p>
                    <p className="text-[11px] text-stone-600 truncate">{item.reason}</p>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full font-display text-xs font-extrabold tabular-nums shrink-0 ${
                    item.delta >= 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {item.delta > 0 ? `+${item.delta}` : item.delta}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ClassDojo Skill Award Modal */}
      {modalTargetPins && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={modalTitle}
        >
          <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[32px] border border-indigo-100 shadow-2xl">
            <div className="px-6 py-4 bg-gradient-to-l from-indigo-600 to-purple-600 text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Star className="w-6 h-6 text-amber-300 fill-amber-300 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-indigo-100">نقاطي سر سعادتي</p>
                  <h3 className="font-display text-xl font-extrabold">{modalTitle}</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalTargetPins(null)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Positive vs Needs Work Tabs */}
              <div className="flex items-center justify-between gap-2 bg-stone-100 p-1.5 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setSkillTab('positive')}
                  className={`flex-1 py-2.5 px-4 rounded-xl font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    skillTab === 'positive'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-stone-700 hover:bg-white/60'
                  }`}
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span>نقاط إيجابية</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSkillTab('needs-work')}
                  className={`flex-1 py-2.5 px-4 rounded-xl font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    skillTab === 'needs-work'
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'text-stone-700 hover:bg-white/60'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>يحتاج تحسين</span>
                </button>
              </div>

              {/* ClassDojo Skill Badges Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {allSkills
                  .filter((s) => s.category === skillTab)
                  .map((skill) => (
                    <button
                      key={skill.id}
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleApplySkill(skill)}
                      className={`group relative rounded-2xl border-2 p-4 flex flex-col items-center text-center gap-2 transition-all cursor-pointer hover:scale-[1.03] active:scale-95 disabled:opacity-60 ${
                        skill.category === 'positive'
                          ? 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-500 hover:bg-emerald-50'
                          : 'bg-rose-50/50 border-rose-200 hover:border-rose-500 hover:bg-rose-50'
                      }`}
                    >
                      <span
                        className={`absolute top-2 left-2 min-w-7 h-6 px-2 rounded-full font-display text-xs font-extrabold flex items-center justify-center tabular-nums ${
                          skill.delta >= 0
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {skill.delta > 0 ? `+${skill.delta}` : skill.delta}
                      </span>

                      <span className="text-3xl pt-1" aria-hidden="true">
                        {skill.emoji}
                      </span>
                      <span className="font-display text-xs sm:text-sm font-extrabold text-stone-900 leading-snug">
                        {skill.label}
                      </span>
                    </button>
                  ))}

                {/* Add Custom Skill Tile */}
                <button
                  type="button"
                  onClick={() => setShowAddSkill((p) => !p)}
                  className="rounded-2xl border-2 border-dashed border-stone-300 hover:border-indigo-400 bg-stone-50 hover:bg-indigo-50/40 p-4 flex flex-col items-center justify-center gap-2 text-stone-600 hover:text-indigo-700 cursor-pointer"
                >
                  <Plus className="w-7 h-7" />
                  <span className="font-display text-xs font-extrabold">إضافة مهارة خاصة</span>
                </button>
              </div>

              {showAddSkill && (
                <form
                  onSubmit={handleCreateCustomSkill}
                  className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-3"
                >
                  <p className="text-xs font-extrabold text-indigo-950">
                    إنشاء مهارة جديدة في لوحة كلاس دوجو:
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      required
                      value={newSkillLabel}
                      onChange={(e) => setNewSkillLabel(e.target.value)}
                      maxLength={40}
                      placeholder="مثال: خط جميل، حفظ السورة، مشاركة سريعة..."
                      className="flex-1 px-3.5 py-2 rounded-xl border border-indigo-200 bg-white text-sm font-bold"
                    />
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={newSkillDelta}
                      onChange={(e) => setNewSkillDelta(Number(e.target.value))}
                      className="w-24 px-3 py-2 rounded-xl border border-indigo-200 bg-white text-sm font-extrabold tabular-nums"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display text-xs font-extrabold cursor-pointer"
                    >
                      حفظ ومنح
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rename Students Modal (No PINs displayed) */}
      {showRenameModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تعديل أسماء الطلاب"
        >
          <form
            onSubmit={handleSaveNames}
            className="bg-white w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[32px] border border-sky-100 shadow-2xl"
          >
            <div className="px-6 py-4 bg-gradient-to-l from-sky-600 to-indigo-600 text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Pencil className="w-5 h-5 shrink-0" />
                <div>
                  <h3 className="font-display text-lg font-extrabold">أسماء طلاب الصف</h3>
                  <p className="text-xs text-sky-100">
                    اكتبي اسم كل طالب ليظهر مباشرة في لوحة النقاط
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRenameModal(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {students.map((stu) => (
                  <div
                    key={stu.pin}
                    className="flex items-center gap-3 p-2.5 rounded-2xl border border-stone-200 bg-stone-50"
                  >
                    <AvatarArt
                      avatarId={stu.avatarId}
                      customization={stu.avatarCustomization}
                      customPhotoUrl={stu.customPhotoDataUrl}
                      size={40}
                    />
                    <input
                      type="text"
                      value={draftNames[stu.pin] ?? ''}
                      onChange={(e) =>
                        setDraftNames((prev) => ({ ...prev, [stu.pin]: e.target.value }))
                      }
                      maxLength={40}
                      placeholder="اسم الطالب"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm font-bold text-stone-900 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowRenameModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-display text-xs sm:text-sm font-extrabold cursor-pointer"
                >
                  {submitting ? 'جاري الحفظ...' : 'حفظ الأسماء'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
