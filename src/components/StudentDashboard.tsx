import { useRef, useState, type ChangeEvent } from 'react';
import {
  Award,
  BookOpenCheck,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Gamepad2,
  Home,
  LogOut,
  Palette,
  PenTool,
  Play,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ARABIC_ALPHABET,
  AVATAR_OPTIONS,
  BADGE_DEFINITIONS,
  getDefaultCustomization,
  getDefaultShapeColor,
} from '../utils/arabicAlphabet';
import type {
  AssignmentType,
  AvatarCustomization,
  AvatarId,
  GameConfig,
  HomeworkAssignment,
  LiveMeetSession,
  StudentProfile,
  VideoCategory,
  VideoItem,
  WritingStroke,
} from '../types/curriculum';
import { AvatarArt } from './AvatarArt';
import { AvatarCustomizer } from './AvatarCustomizer';
import { GoogleMeetIcon } from './GoogleMeetIcon';
import { InteractiveGameModal } from './InteractiveGameModal';
import { LetterColoringStudio } from './LetterColoringStudio';
import { LettersExplorer } from './LettersExplorer';
import { AppLogo, SkyHeaderBackdrop } from './SkyHeaderBackdrop';
import { StudentMeetClassroomView } from './StudentMeetClassroomView';
import { VideoPlayerModal } from './VideoPlayerModal';
import { resizeAvatarImage } from '../utils/imageUpload';
import {
  isSoundMuted,
  playSuccessChime,
  playTapChime,
  setSoundMuted,
  speakArabic,
} from '../utils/soundFx';

type StudentTab = 'home' | 'classroom' | 'coloring' | 'games' | 'videos' | 'achievements';

interface StudentDashboardProps {
  student: StudentProfile;
  games: GameConfig[];
  videos: VideoItem[];
  assignments: HomeworkAssignment[];
  meetSession?: LiveMeetSession | null;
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
  onFinishGame: (gameId: string, score: number, practicedLetters: string[]) => Promise<number>;
  onSaveVoiceRecording?: (
    letter: string,
    audioDataUrl: string,
    durationSec: number
  ) => Promise<boolean>;
  onCompleteVideo: (videoId: string) => Promise<{ starsEarned: number; alreadyWatched: boolean }>;
  onUpdateProfile?: (payload: {
    name?: string;
    avatarId?: AvatarId;
    avatarCustomization?: AvatarCustomization;
    customPhotoDataUrl?: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  onAssignHomework?: (params: {
    type: AssignmentType;
    targetLetter: string;
    refId?: string;
    title?: string;
    starReward?: number;
  }) => Promise<boolean>;
  onLogout: () => void;
}

const GAME_CARD_THEMES = [
  'bg-gradient-to-b from-[#EDE7FF] to-[#F7F3FF] border-purple-200/80',
  'bg-gradient-to-b from-[#E0F5FF] to-[#F3FAFF] border-sky-200/80',
  'bg-gradient-to-b from-[#FFF3D6] to-[#FFFBF0] border-amber-200/80',
  'bg-gradient-to-b from-[#E3FAEC] to-[#F4FDF7] border-emerald-200/80',
];

export function StudentDashboard({
  student,
  games,
  videos,
  assignments,
  meetSession,
  onCompleteLetter,
  onSaveWritingClip,
  onFinishGame,
  onSaveVoiceRecording,
  onCompleteVideo,
  onUpdateProfile,
  onAssignHomework,
  onLogout,
}: StudentDashboardProps) {
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [videoFilter, setVideoFilter] = useState<'الكل' | VideoCategory>('الكل');
  const [activeGame, setActiveGame] = useState<GameConfig | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [focusedLetter, setFocusedLetter] = useState<string | undefined>(undefined);
  const [coloringLetter, setColoringLetter] = useState<string>('أ');
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});
  const [teacherAssignNotice, setTeacherAssignNotice] = useState<string | null>(null);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [draftName, setDraftName] = useState(student.name);
  const [draftAvatarId, setDraftAvatarId] = useState<AvatarId>(student.avatarId);
  const [draftCustomByAvatar, setDraftCustomByAvatar] = useState<
    Partial<Record<AvatarId, AvatarCustomization>>
  >({});
  const [draftPhotoDataUrl, setDraftPhotoDataUrl] = useState<string | undefined>(
    student.customPhotoDataUrl
  );
  const [photoUploading, setPhotoUploading] = useState(false);
  const [avatarModalError, setAvatarModalError] = useState<string | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const lettersSectionRef = useRef<HTMLDivElement | null>(null);
  const studioFileInputRef = useRef<HTMLInputElement | null>(null);

  const avatarLabel = student.customPhotoDataUrl
    ? 'صورة شخصية'
    : AVATAR_OPTIONS.find((a) => a.id === student.avatarId)?.label ?? 'نجمة';

  const getDraftCustomizationFor = (id: AvatarId): AvatarCustomization => {
    if (draftCustomByAvatar[id]) return draftCustomByAvatar[id]!;
    if (id === 'girl' || id === 'boy') return getDefaultCustomization(id);
    return { primaryColor: getDefaultShapeColor(id) };
  };

  const openCharacterStudio = () => {
    playTapChime();
    setDraftName(student.name);
    setDraftAvatarId(student.avatarId);
    setDraftCustomByAvatar({
      girl: getDefaultCustomization('girl'),
      boy: getDefaultCustomization('boy'),
      [student.avatarId]:
        student.avatarCustomization ??
        (student.avatarId === 'girl' || student.avatarId === 'boy'
          ? getDefaultCustomization(student.avatarId)
          : { primaryColor: getDefaultShapeColor(student.avatarId) }),
    });
    setDraftPhotoDataUrl(student.customPhotoDataUrl);
    setAvatarModalError(null);
    setShowAvatarModal(true);
  };

  const handleStudioPhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarModalError(null);
    setPhotoUploading(true);
    try {
      const dataUrl = await resizeAvatarImage(file);
      playTapChime();
      setDraftPhotoDataUrl(dataUrl);
    } catch (err) {
      setAvatarModalError(
        err instanceof Error ? err.message : 'تعذر تجهيز الصورة المختارة.'
      );
    } finally {
      setPhotoUploading(false);
    }
  };

  const levelLabel =
    student.stars >= 25
      ? 'المستوى الثالث'
      : student.stars >= 10
        ? 'المستوى الثاني'
        : 'المستوى الأول';

  const nextLetter =
    ARABIC_ALPHABET.find(
      (item) =>
        !student.completedLetters.includes(item.letter) ||
        !student.writtenLetters.includes(item.letter)
    ) ?? ARABIC_ALPHABET[0];

  const filteredVideos =
    videoFilter === 'الكل'
      ? videos
      : videos.filter((v) => v.category === videoFilter);

  const featuredVideo = filteredVideos[0] ?? null;
  const secondaryVideos = filteredVideos.slice(1);

  const switchTab = (tab: StudentTab) => {
    playTapChime();
    setActiveTab(tab);
    if (tab === 'classroom') {
      speakArabic('جوجل ميت وكلاس روم');
    } else if (tab === 'coloring') {
      speakArabic('تلوين الحروف الجميلة');
    } else if (tab === 'games') {
      speakArabic('الألعاب التعليمية');
    } else if (tab === 'videos') {
      speakArabic('الفيديوهات التعليمية');
    } else if (tab === 'achievements') {
      speakArabic(`إنجازاتي، لديك ${student.stars} نجوم`);
    }
  };

  const jumpToLetterWriting = (letter: string) => {
    playTapChime();
    const targetItem = ARABIC_ALPHABET.find((a) => a.letter === letter);
    if (targetItem) {
      speakArabic(`حرف ${targetItem.name}، ${targetItem.word}`);
    }
    setFocusedLetter(letter);
    setActiveTab('home');
    setTimeout(() => {
      lettersSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleOpenHomework = (hw: HomeworkAssignment) => {
    playTapChime();
    if (hw.type === 'game' && hw.refId) {
      const targetGame = games.find((g) => g.id === hw.refId);
      if (targetGame) {
        setActiveGame(targetGame);
        return;
      }
    }
    if (hw.type === 'video' && hw.refId) {
      const targetVideo = videos.find((v) => v.id === hw.refId);
      if (targetVideo) {
        setActiveVideo(targetVideo);
        return;
      }
    }
    jumpToLetterWriting(hw.targetLetter);
  };

  const triggerQuickAssign = async (params: {
    type: AssignmentType;
    targetLetter: string;
    refId?: string;
    title?: string;
    starReward?: number;
  }) => {
    if (!onAssignHomework) return;
    const ok = await onAssignHomework(params);
    if (ok) {
      setTeacherAssignNotice(`تم تعيين واجب حرف (${params.targetLetter}) بنجاح!`);
      setTimeout(() => setTeacherAssignNotice(null), 3000);
    }
  };

  const completedAssignmentIds = student.completedAssignmentIds ?? [];
  const homeworkLetters = assignments
    .filter((hw) => hw.type === 'letter')
    .map((hw) => hw.targetLetter);

  const coloredLetters = student.coloredLetters ?? [];

  const heroMetaByTab: Record<StudentTab, { title: string; subtitle: string }> = {
    home: {
      title: 'مغامرة الحروف',
      subtitle: `${student.completedLetters.length} / 28 حرفاً · كتابة ${student.writtenLetters.length} / 28 · تلوين ${coloredLetters.length} / 28`,
    },
    classroom: {
      title: 'Google Meet · كلاس روم',
      subtitle: meetSession?.isActive
        ? `لقاء مباشر الآن: ${meetSession.title}`
        : 'انضم إلى لقاء Google Meet المباشر أو تابع صفك في Google Classroom',
    },
    coloring: {
      title: 'تلوين الحروف',
      subtitle: `لوّن الحروف بأجمل الألوان والملصقات · تم تلوين ${coloredLetters.length} / 28 حرفاً`,
    },
    games: {
      title: 'الألعاب التعليمية',
      subtitle: 'العب وتعلّم واكسب النجوم والأوسمة!',
    },
    videos: {
      title: 'الفيديوهات',
      subtitle: `تعلّم واستمتع بالمقاطع مع ${student.name}`,
    },
    achievements: {
      title: 'أنت مبدع!',
      subtitle: 'استمر في التعلّم لتجمع المزيد من النجوم والأوسمة',
    },
  };

  const progressRatio = Math.round((student.completedLetters.length / 28) * 100);
  const gameProgressRatio =
    games.length > 0
      ? Math.round((student.completedGameIds.length / games.length) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-[#EFF4FF] flex flex-col pb-24">
      {/* Enchanted Sky & Meadow Header */}
      <SkyHeaderBackdrop>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-14 sm:pb-16 space-y-5">
          {/* Top Student HUD Bar */}
          <div className="flex items-center justify-between gap-4">
            {/* Student Avatar & Name */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={openCharacterStudio}
                title="غرفة إطلالتي · أعدّل شخصيتي"
                className="relative w-12 h-12 rounded-full bg-white/95 p-1 shadow-sm flex items-center justify-center shrink-0 cursor-pointer hover:scale-105 transition-transform"
              >
                <AvatarArt
                  avatarId={student.avatarId}
                  customization={student.avatarCustomization}
                  customPhotoUrl={student.customPhotoDataUrl}
                  size={40}
                />
                <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full bg-amber-400 border border-white flex items-center justify-center shadow-xs">
                  <Palette className="w-3 h-3 text-slate-900" />
                </span>
              </button>
              <div>
                <p className="font-display text-base sm:text-lg font-extrabold leading-tight">
                  {student.name}
                </p>
                <p className="text-xs text-indigo-100">
                  {levelLabel} · {avatarLabel} ({student.pin})
                </p>
              </div>
            </div>

            {/* Right/Left Actions: Star Counter + Edit Character + Switch Student + Teacher Portal */}
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-900/35 border border-white/25 backdrop-blur-xs">
                <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
                <span className="font-display text-base font-extrabold tabular-nums">
                  {student.stars}
                </span>
              </div>

              <button
                type="button"
                onClick={openCharacterStudio}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>أعدّل شخصيتي</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  setSoundMuted(next);
                  setMuted(next);
                  if (!next) {
                    playTapChime();
                    speakArabic('تم تشغيل الصوت');
                  }
                }}
                title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={onLogout}
                title="تبديل الطالب"
                aria-label="تبديل الطالب"
                className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Hero Centerpiece */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-5 pt-1">
            <div className="flex items-center gap-4">
              <AppLogo size="lg" />
              <div className="space-y-1.5 text-right">
                <h1 className="font-display text-2xl sm:text-4xl font-extrabold drop-shadow-xs">
                  {heroMetaByTab[activeTab].title}
                </h1>
                <p className="text-sm text-indigo-50 font-medium">
                  {heroMetaByTab[activeTab].subtitle}
                </p>
              </div>
            </div>

            {activeTab === 'home' && (
              <div className="w-full sm:w-64 bg-indigo-950/25 backdrop-blur-xs rounded-2xl p-3.5 border border-white/20">
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span>تقدم الأبجدية</span>
                  <span className="tabular-nums">{student.completedLetters.length} / 28</span>
                </div>
                <div className="h-2.5 bg-white/25 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-l from-amber-300 to-emerald-400 transition-all duration-300"
                    style={{ width: `${progressRatio}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </SkyHeaderBackdrop>

      {/* Main Content Sheet rising gently over Meadow */}
      <main className="relative z-20 -mt-8 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6">
        <div className="bg-[#F6F8FF] rounded-[32px] border border-white shadow-lg p-5 sm:p-8 space-y-8">
          {/* TAB 1: HOME */}
          {activeTab === 'home' && (
            <>
              {/* Live Google Meet Banner */}
              {meetSession?.isActive && meetSession.meetingUri && (
                <section className="rounded-[26px] border-2 border-teal-400 bg-gradient-to-l from-teal-50 via-emerald-50 to-sky-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0 animate-pulse">
                      <GoogleMeetIcon className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                        لقاء Google Meet مباشر الآن: {meetSession.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">{meetSession.note}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={meetSession.meetingUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playSuccessChime()}
                      className="px-5 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-display text-sm sm:text-base font-extrabold shadow-md inline-flex items-center justify-center gap-2"
                    >
                      <GoogleMeetIcon className="w-5 h-5" />
                      <span>دخول Google Meet الآن</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </section>
              )}

              {/* Today's Missions */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-extrabold text-slate-900">
                    مهام اليوم
                  </h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  {/* Next Lesson Featured Card */}
                  <button
                    type="button"
                    onClick={() => jumpToLetterWriting(nextLetter.letter)}
                    className="lg:col-span-5 text-right bg-gradient-to-l from-[#ECE8FF] to-[#F6F4FF] hover:from-[#E5DFFF] border border-indigo-200/80 rounded-[26px] p-5 flex items-center justify-between gap-4 shadow-xs transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-white shadow-xs flex items-center justify-center font-display text-4xl font-extrabold text-indigo-700 shrink-0">
                        {nextLetter.letter}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-indigo-600">الدرس التالي</p>
                        <h3 className="font-display text-xl font-extrabold text-slate-900 mt-0.5">
                          حرف {nextLetter.name}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1">
                          تعلّم نطق وكتابة {nextLetter.wordWithHarakat}
                        </p>
                      </div>
                    </div>

                    <div className="w-11 h-11 rounded-full bg-indigo-600 group-hover:bg-indigo-700 text-white flex items-center justify-center shrink-0 transition-colors">
                      <ChevronLeft className="w-5 h-5" />
                    </div>
                  </button>

                  {/* 5 Pastel Quick Tiles (including Google Meet) */}
                  <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    <button
                      type="button"
                      onClick={() => switchTab('classroom')}
                      className="relative col-span-2 sm:col-span-1 rounded-[24px] bg-[#E2FBF2] hover:bg-[#CEF7E8] border border-teal-200/90 p-4 text-right flex flex-col justify-between gap-3 transition-colors cursor-pointer"
                    >
                      {meetSession?.isActive && (
                        <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-extrabold animate-pulse">
                          مباشر!
                        </span>
                      )}
                      <div className="w-11 h-11 rounded-2xl bg-white shadow-xs flex items-center justify-center text-teal-700">
                        <GoogleMeetIcon className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                          Google Meet
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {meetSession?.isActive ? 'اضغط للدخول الآن' : 'اللقاء وكلاس روم'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => switchTab('games')}
                      className="rounded-[24px] bg-[#F5EBFF] hover:bg-[#EFE0FF] border border-purple-200/70 p-4 text-right flex flex-col justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-white shadow-xs flex items-center justify-center text-purple-600">
                        <Gamepad2 className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                          لعبة تفاعلية
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">العب واكسب النجوم</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => switchTab('videos')}
                      className="rounded-[24px] bg-[#E3F5FF] hover:bg-[#D5EEFF] border border-sky-200/70 p-4 text-right flex flex-col justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-white shadow-xs flex items-center justify-center text-sky-600">
                        <Tv className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                          فيديو تعليمي
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">أناشيد وقصص</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => jumpToLetterWriting(nextLetter.letter)}
                      className="rounded-[24px] bg-[#FFF4E0] hover:bg-[#FFEBC7] border border-amber-200/70 p-4 text-right flex flex-col justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-white shadow-xs flex items-center justify-center text-amber-600">
                        <PenTool className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                          تعلّم الكتابة
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">تتبّع الحرف</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setColoringLetter(nextLetter.letter);
                        switchTab('coloring');
                      }}
                      className="rounded-[24px] bg-[#FFE8F3] hover:bg-[#FFD8EA] border border-pink-200/70 p-4 text-right flex flex-col justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-white shadow-xs flex items-center justify-center text-pink-600">
                        <Palette className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                          تلوين الحروف
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">لوّن وأبدع</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Teacher Homework Section */}
                {teacherAssignNotice && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{teacherAssignNotice}</span>
                  </div>
                )}

                {assignments.length > 0 && (
                  <div className="bg-white rounded-[26px] border border-amber-200/90 p-5 space-y-3.5 shadow-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                          <BookOpenCheck className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-display text-lg font-extrabold text-slate-900">
                            واجبات المعلمة
                          </h3>
                          <p className="text-xs text-slate-500 tabular-nums">
                            أنجزت {completedAssignmentIds.length} من {assignments.length} واجبات
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {assignments.map((hw) => {
                        const isDone = completedAssignmentIds.includes(hw.id);
                        return (
                          <div
                            key={hw.id}
                            className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                              isDone
                                ? 'bg-emerald-50/70 border-emerald-200'
                                : 'bg-amber-50/40 border-amber-200/80'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-2xl bg-white border border-amber-200 flex items-center justify-center font-display text-2xl font-extrabold text-indigo-700 shrink-0">
                                {hw.targetLetter}
                              </div>
                              <div>
                                <p className="text-[11px] font-bold text-amber-800">
                                  واجب · +{hw.starReward} نجوم
                                </p>
                                <p className="font-display text-sm font-extrabold text-slate-900">
                                  {hw.title}
                                </p>
                                {hw.note && (
                                  <p className="text-xs text-slate-600 mt-0.5">{hw.note}</p>
                                )}
                              </div>
                            </div>

                            {isDone ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-bold shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>تم الإنجاز</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenHomework(hw)}
                                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                              >
                                ابدأ الواجب
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Character Studio & Teacher Dashboard Link Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={openCharacterStudio}
                    className="w-full rounded-[24px] bg-gradient-to-l from-amber-50 to-white hover:from-amber-100/80 border border-amber-200 p-4 px-5 flex items-center justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 text-right">
                      <div className="w-11 h-11 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0">
                        <AvatarArt
                          avatarId={student.avatarId}
                          customization={student.avatarCustomization}
                          customPhotoUrl={student.customPhotoDataUrl}
                          size={36}
                        />
                      </div>
                      <div>
                        <p className="font-display text-base font-extrabold text-slate-900">
                          غرفة إطلالتي · أعدّل شخصيتي
                        </p>
                        <p className="text-xs text-slate-500">
                          غيّر شخصيتك أو أضف صورتك الخاصة من هنا
                        </p>
                      </div>
                    </div>
                    <ChevronLeft className="w-5 h-5 text-amber-600 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => switchTab('achievements')}
                    className="w-full rounded-[24px] bg-white hover:bg-indigo-50/50 border border-indigo-100 p-4 px-5 flex items-center justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 text-right">
                      <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <Trophy className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-display text-base font-extrabold text-slate-900">
                          نجومي وأوسمتي ({student.stars})
                        </p>
                        <p className="text-xs text-slate-500">
                          شاهد تقدمك ونقاط التشجيع التي حصلت عليها
                        </p>
                      </div>
                    </div>
                    <ChevronLeft className="w-5 h-5 text-indigo-500 shrink-0" />
                  </button>
                </div>
              </section>

              {/* Full 28 Letters + Writing & Coloring Studio */}
              <div ref={lettersSectionRef}>
                <LettersExplorer
                  completedLetters={student.completedLetters}
                  writtenLetters={student.writtenLetters}
                  coloredLetters={coloredLetters}
                  homeworkLetters={homeworkLetters}
                  initialSelectedLetter={focusedLetter}
                  onCompleteLetter={onCompleteLetter}
                  onSaveWritingClip={onSaveWritingClip}
                />
              </div>
            </>
          )}

          {/* TAB: GOOGLE MEET & GOOGLE CLASSROOM */}
          {activeTab === 'classroom' && (
            <StudentMeetClassroomView
              studentName={student.name}
              meetSession={meetSession}
              onPracticeWriting={(letter) => jumpToLetterWriting(letter)}
              onPracticeColoring={(letter) => {
                playTapChime();
                setColoringLetter(letter);
                setActiveTab('coloring');
              }}
            />
          )}

          {/* TAB: LETTER COLORING */}
          {activeTab === 'coloring' && (
            <div className="space-y-6">
              <div className="bg-white rounded-[26px] border border-pink-100 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-pink-100 text-pink-700 flex items-center justify-center shrink-0">
                    <Palette className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-slate-900">
                      ركن تلوين الحروف
                    </h2>
                    <p className="text-xs text-slate-500 tabular-nums">
                      اختر أي حرف لتلوينه بألوانك الجميلة · تم تلوين {coloredLetters.length} من ٢٨
                    </p>
                  </div>
                </div>
                <div className="w-full sm:w-64 h-3 bg-pink-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-l from-pink-500 to-amber-400 transition-all duration-300"
                    style={{ width: `${Math.round((coloredLetters.length / 28) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="bg-white rounded-[28px] border border-indigo-100 shadow-xs p-4 sm:p-5">
                <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-14 gap-2">
                  {ARABIC_ALPHABET.map((item) => {
                    const isColored = coloredLetters.includes(item.letter);
                    const isActive = coloringLetter === item.letter;
                    return (
                      <button
                        key={item.letter}
                        type="button"
                        onClick={() => {
                          playTapChime();
                          setColoringLetter(item.letter);
                          speakArabic(`حرف ${item.name}، ${item.word}`);
                        }}
                        className={`relative flex flex-col items-center justify-center min-h-[64px] rounded-2xl border-2 transition-all cursor-pointer ${
                          isActive
                            ? 'border-pink-600 bg-pink-50 shadow-sm scale-[1.04]'
                            : isColored
                              ? 'border-emerald-200 bg-emerald-50/70 hover:border-emerald-400'
                              : 'border-slate-200/80 bg-[#F8FAFF] hover:bg-white hover:border-pink-300'
                        }`}
                      >
                        <span className="font-display text-2xl font-extrabold text-slate-900 leading-none">
                          {item.letter}
                        </span>
                        <span className="mt-1 text-[10px] font-bold text-slate-500 truncate max-w-[90%]">
                          {item.name}
                        </span>
                        {isColored && (
                          <Palette
                            className="w-3 h-3 text-pink-600 absolute top-1.5 left-1.5"
                            aria-label="تم التلوين"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <LetterColoringStudio
                item={
                  ARABIC_ALPHABET.find((a) => a.letter === coloringLetter) ??
                  ARABIC_ALPHABET[0]
                }
                isColored={coloredLetters.includes(coloringLetter)}
                onCompleteColoring={(letter) => onCompleteLetter(letter, false, true)}
              />
            </div>
          )}

          {/* TAB 2: GAMES */}
          {activeTab === 'games' && (
            <div className="space-y-7">
              {/* Game Progress Strip */}
              <div className="bg-white rounded-[26px] border border-indigo-100 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <Gamepad2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-slate-900">
                      تقدمك في الألعاب
                    </h2>
                    <p className="text-xs text-slate-500 tabular-nums">
                      أكملت {student.completedGameIds.length} من {games.length} ألعاب
                    </p>
                  </div>
                </div>
                <div className="w-full sm:w-72 h-3 bg-indigo-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${gameProgressRatio}%` }}
                  />
                </div>
              </div>

              {/* Suggested Games Grid */}
              <section className="space-y-4">
                <h3 className="font-display text-xl font-extrabold text-slate-900">
                  ألعاب مقترحة لك
                </h3>
                {games.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-indigo-100 p-10 text-center text-slate-500">
                    لا توجد ألعاب مفعّلة حالياً من قِبل المعلمة.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {games.map((game, idx) => {
                      const theme = GAME_CARD_THEMES[idx % GAME_CARD_THEMES.length];
                      return (
                        <article
                          key={game.id}
                          className={`rounded-[26px] border p-5 flex flex-col justify-between gap-5 shadow-xs ${theme}`}
                        >
                          <div className="space-y-2.5 text-center">
                            <div className="w-16 h-16 rounded-2xl bg-white mx-auto shadow-xs flex items-center justify-center font-display text-2xl font-extrabold text-indigo-700">
                              أ ي
                            </div>
                            <h4 className="font-display text-lg font-extrabold text-slate-900">
                              {game.title}
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {game.subtitle}
                            </p>
                            <p className="text-[11px] font-bold text-indigo-700">
                              {game.letterRangeLabel} · +{game.starReward} نجوم
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              playTapChime();
                              setActiveGame(game);
                            }}
                            className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                          >
                            <span>العب الآن</span>
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Completed Games Strip */}
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  <h3 className="font-display text-lg font-extrabold text-slate-900">
                    الألعاب المكتملة
                  </h3>
                </div>
                {student.completedGameIds.length === 0 ? (
                  <p className="text-sm text-slate-500 bg-white rounded-2xl border border-indigo-100 p-5">
                    العب أي لعبة بالأعلى لتظهر هنا مع نجومها الذهبية!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {games
                      .filter((g) => student.completedGameIds.includes(g.id))
                      .map((g) => (
                        <div
                          key={g.id}
                          className="bg-white rounded-2xl border border-indigo-100 p-4 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-display text-sm font-extrabold text-slate-900">
                              {g.title}
                            </p>
                            <div className="flex items-center gap-0.5 mt-1">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className="w-4 h-4 text-amber-400 fill-amber-400"
                                />
                              ))}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveGame(g)}
                            className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer"
                          >
                            إعادة
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: VIDEOS */}
          {activeTab === 'videos' && (
            <div className="space-y-6">
              {/* Segmented Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="inline-flex items-center gap-1.5 p-1.5 bg-indigo-100/70 rounded-2xl">
                  {(['الكل', 'حروف', 'أناشيد', 'قصص'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setVideoFilter(cat)}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        videoFilter === cat
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-indigo-900 hover:bg-white/70'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500">
                  اضغط على أي مقطع للمشاهدة وحصد نجمته
                </p>
              </div>

              {filteredVideos.length === 0 ? (
                <div className="bg-white rounded-3xl border border-indigo-100 p-10 text-center text-slate-500">
                  لا توجد مقاطع فيديو في هذا القسم حالياً.
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Featured Hero Video Card */}
                  {featuredVideo && (
                    <article className="bg-white rounded-[28px] border border-indigo-100 overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12">
                      <div className="lg:col-span-6 relative h-56 sm:h-64 bg-indigo-50">
                        {!failedThumbIds[featuredVideo.id] ? (
                          <img
                            src={featuredVideo.thumbnailUrl}
                            alt={featuredVideo.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedThumbIds((prev) => ({
                                ...prev,
                                [featuredVideo.id]: true,
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-100 to-sky-100">
                            <Tv className="w-12 h-12 text-indigo-500" />
                          </div>
                        )}
                      </div>

                      <div className="lg:col-span-6 p-6 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <p className="text-xs font-bold text-indigo-600">
                            {featuredVideo.category} · {featuredVideo.targetLetter} · +
                            {featuredVideo.starReward} نجمة
                          </p>
                          <h3 className="font-display text-2xl font-extrabold text-slate-900">
                            {featuredVideo.title}
                          </h3>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            {featuredVideo.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            playTapChime();
                            setActiveVideo(featuredVideo);
                          }}
                          className="w-full sm:w-auto self-start px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-white" />
                          <span>
                            {student.watchedVideoIds.includes(featuredVideo.id)
                              ? 'إعادة المشاهدة'
                              : 'شاهد واحصد نجمة'}
                          </span>
                        </button>
                      </div>
                    </article>
                  )}

                  {/* Remaining Video Cards */}
                  {secondaryVideos.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {secondaryVideos.map((video) => {
                        const watched = student.watchedVideoIds.includes(video.id);
                        return (
                          <article
                            key={video.id}
                            className="bg-white rounded-[24px] border border-indigo-100 overflow-hidden flex flex-col justify-between shadow-xs"
                          >
                            <div className="h-40 bg-indigo-50 overflow-hidden">
                              {!failedThumbIds[video.id] ? (
                                <img
                                  src={video.thumbnailUrl}
                                  alt={video.title}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedThumbIds((prev) => ({
                                      ...prev,
                                      [video.id]: true,
                                    }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-sky-100 to-indigo-100">
                                  <Tv className="w-10 h-10 text-indigo-600" />
                                </div>
                              )}
                            </div>

                            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                              <div>
                                <p className="text-xs text-slate-500">
                                  {video.category} · {video.targetLetter} · +{video.starReward} نجمة
                                </p>
                                <h4 className="font-display text-base font-extrabold text-slate-900 mt-1">
                                  {video.title}
                                </h4>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  playTapChime();
                                  setActiveVideo(video);
                                }}
                                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-display text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-white" />
                                <span>{watched ? 'تمت المشاهدة · إعادة' : 'مشاهدة المقطع'}</span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ACHIEVEMENTS */}
          {activeTab === 'achievements' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Stars Summary Card */}
                <div className="bg-white rounded-[26px] border border-indigo-100 p-6 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                      <Star className="w-9 h-9 text-amber-400 fill-amber-400" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-500">نجومي</p>
                      <p className="font-display text-3xl font-extrabold text-slate-900 tabular-nums">
                        {student.stars}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        نجمة جمعتها في رحلتك بالرقم السري ({student.pin})
                      </p>
                    </div>
                  </div>
                </div>

                {/* Progress Ring Card */}
                <div className="bg-white rounded-[26px] border border-indigo-100 p-6 flex items-center gap-5">
                  <div className="relative w-20 h-20 shrink-0">
                    <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
                      <circle
                        cx="40"
                        cy="40"
                        r="32"
                        fill="none"
                        stroke="#E0E7FF"
                        strokeWidth="8"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r="32"
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 32}
                        strokeDashoffset={
                          2 * Math.PI * 32 * (1 - student.completedLetters.length / 28)
                        }
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center font-display text-sm font-extrabold text-slate-900 tabular-nums">
                      {student.completedLetters.length}/28
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500">تقدمي في التعلم</p>
                    <h3 className="font-display text-lg font-extrabold text-slate-900 mt-0.5">
                      حروف الهجاء والكتابة
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 tabular-nums">
                      نطق {student.completedLetters.length} حرفاً · كتابة{' '}
                      {student.writtenLetters.length} حرفاً
                    </p>
                  </div>
                </div>
              </div>

              {(student.pointsLog ?? []).length > 0 && (
                <div className="bg-gradient-to-l from-amber-50 via-white to-emerald-50 rounded-[28px] border border-amber-200 p-6 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="w-5 h-5 text-amber-500" />
                      <h3 className="font-display text-lg font-extrabold text-slate-900">
                        نقاطي سر سعادتي (من معلمتي)
                      </h3>
                    </div>
                    <span className="px-3.5 py-1 rounded-full bg-amber-400 text-slate-950 font-display text-xs font-extrabold tabular-nums">
                      {student.teacherPoints ?? 0} نقطة
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(student.pointsLog ?? []).slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="px-3.5 py-2 rounded-2xl bg-white border border-amber-200/80 text-xs font-bold text-slate-800 flex items-center gap-1.5 shadow-2xs"
                      >
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        <span className="text-emerald-700 font-extrabold tabular-nums">
                          {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
                        </span>
                        <span>· {entry.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Badges Grid */}
              <div className="bg-white rounded-[28px] border border-indigo-100 p-6 space-y-4">
                <h3 className="font-display text-xl font-extrabold text-slate-900">
                  أوسمتي التشجيعية
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                  {BADGE_DEFINITIONS.map((badge) => {
                    const unlocked = student.badges.includes(badge.id);
                    return (
                      <div
                        key={badge.id}
                        className={`rounded-2xl border p-4 text-center space-y-2 ${
                          unlocked
                            ? 'bg-gradient-to-b from-amber-50 to-white border-amber-300'
                            : 'bg-slate-50 border-slate-200/70 opacity-60'
                        }`}
                      >
                        <div
                          className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${
                            unlocked
                              ? 'bg-amber-400 text-slate-950 shadow-xs'
                              : 'bg-slate-200 text-slate-400'
                          }`}
                        >
                          <Award className="w-6 h-6" />
                        </div>
                        <p className="font-display text-xs sm:text-sm font-extrabold text-slate-900">
                          {badge.title}
                        </p>
                        <p className="text-[11px] text-slate-500 leading-snug">
                          {badge.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Floating Bottom Navigation Bar */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed bottom-3 left-0 right-0 z-40 px-3 pointer-events-none"
      >
        <div className="max-w-2xl mx-auto bg-white/95 backdrop-blur-md rounded-full border border-indigo-100 shadow-xl p-1.5 grid grid-cols-6 gap-1 pointer-events-auto">
          {(
            [
              { id: 'home', label: 'الرئيسية', icon: Home },
              { id: 'classroom', label: 'Google Meet', icon: GoogleMeetIcon },
              { id: 'coloring', label: 'التلوين', icon: Palette },
              { id: 'games', label: 'الألعاب', icon: Gamepad2 },
              { id: 'videos', label: 'الفيديوهات', icon: Tv },
              { id: 'achievements', label: 'إنجازاتي', icon: Trophy },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const hasLiveMeet =
              item.id === 'classroom' && Boolean(meetSession?.isActive);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-full transition-colors cursor-pointer min-h-[48px] ${
                  active
                    ? item.id === 'coloring'
                      ? 'bg-pink-600 text-white shadow-sm'
                      : item.id === 'classroom'
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-indigo-700 hover:bg-indigo-50/70'
                }`}
              >
                <Icon className="w-5 h-5" />
                {hasLiveMeet && (
                  <span
                    aria-label="لقاء Google Meet مباشر"
                    className="absolute top-1.5 left-3 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse"
                  />
                )}
                <span className="text-[10px] sm:text-[11px] font-bold mt-0.5 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {activeGame && (
        <InteractiveGameModal
          game={activeGame}
          onClose={() => setActiveGame(null)}
          onFinishGame={onFinishGame}
          onSaveVoiceRecording={onSaveVoiceRecording}
        />
      )}

      {activeVideo && (
        <VideoPlayerModal
          video={activeVideo}
          alreadyWatched={student.watchedVideoIds.includes(activeVideo.id)}
          onClose={() => setActiveVideo(null)}
          onCompleteWatch={onCompleteVideo}
        />
      )}

      {showAvatarModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] border border-indigo-100 shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                    غرفة إطلالتي · أعدّل شخصيتي
                  </h2>
                  <p className="text-xs text-slate-500">
                    اختر شخصية جديدة أو أضف صورتك الخاصة من جهازك
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAvatarModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4 text-slate-600" />
              </button>
            </div>

            {/* Live Preview + Name */}
            <div className="rounded-2xl bg-indigo-50/60 border border-indigo-100 p-4 flex flex-col sm:flex-row items-center gap-4">
              <AvatarArt
                avatarId={draftAvatarId}
                customization={getDraftCustomizationFor(draftAvatarId)}
                customPhotoUrl={draftPhotoDataUrl}
                size={76}
              />
              <div className="flex-1 w-full space-y-1.5">
                <label
                  htmlFor="studio-student-name"
                  className="block text-xs font-extrabold text-slate-700"
                >
                  اسمي الجميل
                </label>
                <input
                  id="studio-student-name"
                  type="text"
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setAvatarModalError(null);
                  }}
                  maxLength={40}
                  placeholder="اكتب اسمك هنا"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-white text-slate-900 text-sm font-bold focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Custom Photo Upload Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <p className="font-display text-sm font-extrabold text-slate-900">
                اختر شخصية أو أضف صورة
              </p>
              <div className="flex items-center gap-2">
                <input
                  ref={studioFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleStudioPhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={photoUploading}
                  onClick={() => studioFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold border border-amber-300 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>
                    {photoUploading
                      ? 'جاري تجهيز الصورة...'
                      : draftPhotoDataUrl
                        ? 'تغيير الصورة المرفوعة'
                        : 'إضافة صورة بدل الشخصيات'}
                  </span>
                </button>
                {draftPhotoDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapChime();
                      setDraftPhotoDataUrl(undefined);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف الصورة</span>
                  </button>
                )}
              </div>
            </div>

            {/* All 12 Characters Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {AVATAR_OPTIONS.map((option) => {
                const selected = !draftPhotoDataUrl && draftAvatarId === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      playTapChime();
                      setDraftPhotoDataUrl(undefined);
                      setDraftAvatarId(option.id);
                    }}
                    className={`flex flex-col items-center justify-center p-2 rounded-2xl border-2 transition-all cursor-pointer min-h-[84px] ${
                      selected
                        ? `${option.bgTint} border-indigo-600 ring-2 ${option.ringColor} scale-[1.02] shadow-sm`
                        : 'bg-[#F8FAFF] border-indigo-100 hover:border-indigo-300 hover:bg-white'
                    }`}
                  >
                    <AvatarArt
                      avatarId={option.id}
                      customization={getDraftCustomizationFor(option.id)}
                      size={44}
                    />
                    <span className="mt-1 text-[11px] font-bold text-slate-800 whitespace-nowrap">
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {!draftPhotoDataUrl && (
              <AvatarCustomizer
                avatarId={draftAvatarId}
                value={getDraftCustomizationFor(draftAvatarId)}
                onChange={(next) =>
                  setDraftCustomByAvatar((prev) => ({
                    ...prev,
                    [draftAvatarId]: next,
                  }))
                }
              />
            )}

            {avatarModalError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold"
              >
                {avatarModalError}
              </div>
            )}

            <button
              type="button"
              disabled={savingAvatar}
              onClick={async () => {
                if (!onUpdateProfile) {
                  setShowAvatarModal(false);
                  return;
                }
                const cleanName = draftName.trim();
                if (!cleanName) {
                  setAvatarModalError('يرجى كتابة اسمك الجميل قبل الحفظ.');
                  return;
                }
                setSavingAvatar(true);
                setAvatarModalError(null);
                try {
                  const res = await onUpdateProfile({
                    name: cleanName,
                    avatarId: draftAvatarId,
                    avatarCustomization: getDraftCustomizationFor(draftAvatarId),
                    customPhotoDataUrl: draftPhotoDataUrl ?? null,
                  });
                  if (!res.ok) {
                    setAvatarModalError(res.error || 'تعذر حفظ التعديلات.');
                    return;
                  }
                  playTapChime();
                  setShowAvatarModal(false);
                } finally {
                  setSavingAvatar(false);
                }
              }}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-display font-extrabold text-sm cursor-pointer"
            >
              {savingAvatar ? 'جاري حفظ شخصيتك...' : 'حفظ شخصيتي الجديدة'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
