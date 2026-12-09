import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gamepad2,
  GraduationCap,
  KeyRound,
  Lock,
  Mic,
  PenTool,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  Tv,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { ARABIC_ALPHABET, AVATAR_OPTIONS } from '../utils/arabicAlphabet';
import type {
  AssignmentType,
  AvatarCustomization,
  AvatarId,
  GameConfig,
  HomeworkAssignment,
  LiveMeetSession,
  StudentProfile,
  TeacherFullState,
  VideoCategory,
  VideoItem,
} from '../types/curriculum';
import { AvatarArt } from './AvatarArt';
import { ClassDojoPointsBoard } from './ClassDojoPointsBoard';
import { GoogleClassroomPanel } from './GoogleClassroomPanel';
import { GoogleMeetIcon } from './GoogleMeetIcon';
import { GoogleMeetPanel } from './GoogleMeetPanel';
import { AppLogo } from './SkyHeaderBackdrop';
import { StudentDashboard } from './StudentDashboard';
import { WritingReplayPlayer } from './WritingReplayPlayer';
import { playGentleRetry, playSuccessChime, speakArabic } from '../utils/soundFx';

type TeacherTab =
  | 'students'
  | 'voices'
  | 'writing'
  | 'points'
  | 'assignments'
  | 'games'
  | 'videos'
  | 'classroom'
  | 'meet'
  | 'student-preview';

interface TeacherDashboardProps {
  teacherToken: string | null;
  onTeacherTokenChange: (token: string | null) => void;
  onBackToStudents: () => void;
  syncTick: number;
}

export function TeacherDashboard({
  teacherToken,
  onTeacherTokenChange,
  onBackToStudents,
  syncTick,
}: TeacherDashboardProps) {
  const [authConfigured, setAuthConfigured] = useState<boolean | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [state, setState] = useState<TeacherFullState | null>(null);
  const [activeTab, setActiveTab] = useState<TeacherTab>('students');
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmResetPin, setConfirmResetPin] = useState<string | null>(null);
  const [editingPinFor, setEditingPinFor] = useState<string | null>(null);
  const [newPinDraft, setNewPinDraft] = useState('');
  const [pinChangeError, setPinChangeError] = useState<string | null>(null);
  const [pinChangeSaving, setPinChangeSaving] = useState(false);
  const [copiedPin, setCopiedPin] = useState<string | null>(null);

  // Add Game Form State
  const [gameTitle, setGameTitle] = useState('');
  const [gameLetter, setGameLetter] = useState('أ');
  const [gamePrompt, setGamePrompt] = useState('');
  const [gameOptionsText, setGameOptionsText] = useState('أ, ب, ت, ث');
  const [gameCorrect, setGameCorrect] = useState('أ');
  const [gameStars, setGameStars] = useState(2);

  // Add Video Form State
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDesc, setVideoDesc] = useState('');
  const [videoCat, setVideoCat] = useState<VideoCategory>('حروف');
  const [videoLetter, setVideoLetter] = useState('أ');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoStars, setVideoStars] = useState(1);

  // Add Homework Assignment State
  const [hwLetter, setHwLetter] = useState('أ');
  const [hwNote, setHwNote] = useState('');
  const [hwStars, setHwStars] = useState(2);
  const [hwItemLetters, setHwItemLetters] = useState<Record<string, string>>({});

  // Voice Recordings Section Filter State
  const [voiceFilterPin, setVoiceFilterPin] = useState<string>('ALL');
  const [voiceFilterLetter, setVoiceFilterLetter] = useState<string>('ALL');

  // Writing Clips («كيف أكتب») Filter State
  const [writingFilterPin, setWritingFilterPin] = useState<string>('ALL');
  const [writingFilterStatus, setWritingFilterStatus] = useState<
    'ALL' | 'correct' | 'needs-review'
  >('ALL');
  const [writingFilterLetter, setWritingFilterLetter] = useState<string>('ALL');

  // Teacher Demo Student View (PIN 0000) State
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [demoStudent, setDemoStudent] = useState<StudentProfile | null>(null);
  const [demoMeetSession, setDemoMeetSession] = useState<LiveMeetSession | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    fetch('/api/teacher/auth-status')
      .then((r) => r.json())
      .then((d) => setAuthConfigured(Boolean(d.configured)))
      .catch(() => setAuthConfigured(true));
  }, []);

  const fetchTeacherState = async (token: string) => {
    try {
      const res = await fetch('/api/teacher/state', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onTeacherTokenChange(null);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as TeacherFullState;
        setState(data);
      }
    } catch {
      // Keep previous state on transient failure
    }
  };

  useEffect(() => {
    if (teacherToken) {
      fetchTeacherState(teacherToken);
    }
  }, [teacherToken, syncTick]);

  const ensureDemoStudentSession = async () => {
    if (!teacherToken) return;
    setDemoLoading(true);
    try {
      const res = await fetch('/api/teacher/demo-student-session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setDemoToken(data.token);
        setDemoStudent(data.student);
        setDemoMeetSession(data.meetSession ?? null);
      }
    } finally {
      setDemoLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'student-preview' && teacherToken && (!demoToken || !demoStudent)) {
      void ensureDemoStudentSession();
    }
  }, [activeTab, teacherToken]);

  useEffect(() => {
    if (!demoToken) return;
    fetch('/api/student/me', {
      headers: { Authorization: `Bearer ${demoToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.meetSession) {
          setDemoMeetSession(data.meetSession);
        }
      })
      .catch(() => {});
  }, [demoToken, syncTick]);

  const handleTeacherAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = authConfigured ? '/api/teacher/login' : '/api/teacher/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        playGentleRetry();
        speakArabic('الرمز خاطئ');
        setAuthError(data.error || 'الرمز خاطئ! تعذر الدخول إلى لوحة المعلمة.');
        return;
      }
      playSuccessChime();
      setPasscodeInput('');
      setAuthConfigured(true);
      onTeacherTokenChange(data.token);
    } catch {
      playGentleRetry();
      setAuthError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setAuthLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleAdjustStars = async (
    pin: string,
    delta: number,
    badgeId?: string,
    reason?: string
  ) => {
    if (!teacherToken) return;
    const res = await fetch(`/api/teacher/students/${pin}/stars`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({ delta, badgeId, reason }),
    });
    if (res.ok) {
      if (delta > 0 || badgeId) {
        playSuccessChime();
      }
      await fetchTeacherState(teacherToken);
      const stuName = state?.students.find((s) => s.pin === pin)?.name || `رقم ${pin}`;
      showToast(
        badgeId
          ? `تم منح وسام المعلمة و+${delta} نقطة لـ ${stuName}`
          : delta > 0
            ? `تمت إضافة +${delta} نقطة لـ ${stuName} في نقاطي سر سعادتي`
            : `تم تحديث نقاط ${stuName}`
      );
    }
  };

  const handleBulkAwardPoints = async (
    pins: string[],
    delta: number,
    reason: string,
    badgeId?: string
  ): Promise<boolean> => {
    if (!teacherToken || pins.length === 0) return false;
    const res = await fetch('/api/teacher/students/bulk-stars', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({ pins, delta, reason, badgeId }),
    });
    if (!res.ok) return false;
    await fetchTeacherState(teacherToken);
    showToast(
      pins.length === 1
        ? `تم تحديث نقاط الطالب (${delta > 0 ? `+${delta}` : delta} · ${reason})`
        : `تم تحديث نقاط ${pins.length} طلاب (${delta > 0 ? `+${delta}` : delta} · ${reason})`
    );
    return true;
  };

  const handleClearAllPoints = async (): Promise<boolean> => {
    if (!teacherToken) return false;
    const res = await fetch('/api/teacher/students/clear-all-points', {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (!res.ok) return false;
    await fetchTeacherState(teacherToken);
    showToast('تم مسح جميع النقاط لجميع الطلاب وإرجاعها إلى ٠.');
    return true;
  };

  const handleRenameStudents = async (
    updates: Array<{ pin: string; label: string }>
  ): Promise<boolean> => {
    if (!teacherToken) return false;
    try {
      const results = await Promise.all(
        updates.map((u) =>
          fetch(`/api/teacher/students/${u.pin}/label`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${teacherToken}`,
            },
            body: JSON.stringify({ label: u.label }),
          })
        )
      );
      if (results.some((r) => !r.ok)) return false;
      await fetchTeacherState(teacherToken);
      showToast('تم حفظ أسماء الطلاب بنجاح.');
      return true;
    } catch {
      return false;
    }
  };

  const handleResetDemoStudent = async () => {
    if (!teacherToken) return;
    const res = await fetch('/api/teacher/demo-student-reset', {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      setDemoStudent(data.student);
      showToast('تمت إعادة ضبط نسخة الطالب التجريبية (0000).');
    }
  };

  const handleDeleteVoiceRecording = async (pin: string, recId: string) => {
    if (!teacherToken) return;
    const res = await fetch(`/api/teacher/students/${pin}/voice-recordings/${recId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (res.ok) {
      await fetchTeacherState(teacherToken);
      showToast('تم حذف التسجيل الصوتي.');
    }
  };

  const handleDeleteWritingClip = async (pin: string, clipId: string) => {
    if (!teacherToken) return;
    const res = await fetch(`/api/teacher/students/${pin}/writing-clips/${clipId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (res.ok) {
      await fetchTeacherState(teacherToken);
      showToast('تم حذف مقطع الكتابة.');
    }
  };

  const handleResetStudent = async (pin: string) => {
    if (!teacherToken) return;
    const res = await fetch(`/api/teacher/students/${pin}/reset`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (res.ok) {
      setConfirmResetPin(null);
      if (editingPinFor === pin) {
        setEditingPinFor(null);
        setNewPinDraft('');
        setPinChangeError(null);
      }
      await fetchTeacherState(teacherToken);
      showToast(`تمت إعادة ضبط ملف الرقم السري ${pin} بنجاح`);
    }
  };

  const generateUnusedStudentPin = () => {
    const used = new Set([...(state?.approvedPins ?? []), '0000']);
    for (let attempt = 0; attempt < 100; attempt++) {
      const candidate = String(1000 + Math.floor(Math.random() * 9000));
      if (!used.has(candidate)) {
        return candidate;
      }
    }
    return String(10000 + Math.floor(Math.random() * 89999));
  };

  const handleCopyPin = (pin: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(pin).catch(() => {});
    }
    setCopiedPin(pin);
    setTimeout(() => {
      setCopiedPin((prev) => (prev === pin ? null : prev));
    }, 2000);
    showToast(`تم نسخ الرقم السري ${pin}`);
  };

  const openPinEditor = (pin: string) => {
    setConfirmResetPin(null);
    setEditingPinFor(pin);
    setNewPinDraft('');
    setPinChangeError(null);
  };

  const handleChangeStudentPin = async (oldPin: string) => {
    if (!teacherToken) return;
    const trimmed = newPinDraft.trim();
    if (!/^\d{2,6}$/.test(trimmed)) {
      playGentleRetry();
      setPinChangeError('يرجى إدخال رمز جديد من الأرقام فقط (من رقمين إلى 6 أرقام).');
      return;
    }
    if (trimmed === '0000') {
      playGentleRetry();
      setPinChangeError('الرمز 0000 مخصص لنسخة المعلمة التجريبية فقط.');
      return;
    }
    if (trimmed === oldPin) {
      playGentleRetry();
      setPinChangeError('الرمز الجديد مطابق للرمز الحالي.');
      return;
    }

    setPinChangeSaving(true);
    setPinChangeError(null);
    try {
      const res = await fetch(`/api/teacher/students/${oldPin}/pin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${teacherToken}`,
        },
        body: JSON.stringify({ newPin: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        playGentleRetry();
        setPinChangeError(data.error || 'تعذر تغيير الرمز السري.');
        return;
      }
      playSuccessChime();
      const stuName =
        state?.students.find((s) => s.pin === oldPin)?.name ||
        state?.students.find((s) => s.pin === oldPin)?.teacherLabel ||
        `الطالب`;
      setEditingPinFor(null);
      setNewPinDraft('');
      setPinChangeError(null);
      await fetchTeacherState(teacherToken);
      showToast(
        `تم تغيير رمز ${stuName} إلى (${trimmed}) — يجب على الطالب إدخال الرمز الجديد للدخول.`
      );
    } catch {
      playGentleRetry();
      setPinChangeError('حدث خطأ في الاتصال بالخادم أثناء تغيير الرمز.');
    } finally {
      setPinChangeSaving(false);
    }
  };

  const handleCreateGame = async (e: FormEvent) => {
    e.preventDefault();
    if (!teacherToken) return;
    const options = gameOptionsText
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch('/api/teacher/games', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({
        title: gameTitle.trim(),
        targetLetter: gameLetter,
        prompt: gamePrompt.trim(),
        options,
        correctAnswer: gameCorrect.trim(),
        starReward: gameStars,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'تعذر إضافة اللعبة');
      return;
    }
    setGameTitle('');
    setGamePrompt('');
    await fetchTeacherState(teacherToken);
    showToast('تمت إضافة اللعبة ومزامنتها مع نسخة الطلاب فوراً!');
  };

  const handleToggleGame = async (game: GameConfig) => {
    if (!teacherToken) return;
    const res = await fetch(`/api/teacher/games/${game.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({ enabled: !game.enabled }),
    });
    if (res.ok) {
      await fetchTeacherState(teacherToken);
      showToast('تم تحديث حالة اللعبة للطلاب.');
    }
  };

  const handleDeleteGame = async (gameId: string) => {
    if (!teacherToken) return;
    const res = await fetch(`/api/teacher/games/${gameId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (res.ok) {
      await fetchTeacherState(teacherToken);
      showToast('تم حذف اللعبة.');
    }
  };

  const handleCreateVideo = async (e: FormEvent) => {
    e.preventDefault();
    if (!teacherToken) return;
    const res = await fetch('/api/teacher/videos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({
        title: videoTitle.trim(),
        description: videoDesc.trim(),
        category: videoCat,
        targetLetter: videoLetter,
        videoUrl: videoUrl.trim(),
        starReward: videoStars,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'تعذر إضافة الفيديو');
      return;
    }
    setVideoTitle('');
    setVideoDesc('');
    setVideoUrl('');
    await fetchTeacherState(teacherToken);
    showToast('تم نشر الفيديو ومزامنته مع نسخة الطلاب فوراً!');
  };

  const handleToggleVideo = async (video: VideoItem) => {
    if (!teacherToken) return;
    const res = await fetch(`/api/teacher/videos/${video.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify({ enabled: !video.enabled }),
    });
    if (res.ok) {
      await fetchTeacherState(teacherToken);
      showToast('تم تحديث حالة الفيديو للطلاب.');
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!teacherToken) return;
    const res = await fetch(`/api/teacher/videos/${videoId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (res.ok) {
      await fetchTeacherState(teacherToken);
      showToast('تم حذف الفيديو.');
    }
  };

  const handleAssignHomework = async (params: {
    type: AssignmentType;
    targetLetter: string;
    refId?: string;
    title?: string;
    note?: string;
    starReward?: number;
  }) => {
    if (!teacherToken) return;
    const res = await fetch('/api/teacher/assignments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'تعذر تعيين الواجب.');
      return;
    }
    await fetchTeacherState(teacherToken);
    showToast(`تم تعيين واجب حرف (${params.targetLetter}) وإرساله لجميع الطلاب فوراً!`);
  };

  const handleCreateLetterHomework = async (e: FormEvent) => {
    e.preventDefault();
    const letterItem = ARABIC_ALPHABET.find((a) => a.letter === hwLetter);
    await handleAssignHomework({
      type: 'letter',
      targetLetter: hwLetter,
      title: letterItem
        ? `واجب حرف ${letterItem.name} (${letterItem.letter})`
        : `واجب حرف (${hwLetter})`,
      note: hwNote.trim() || undefined,
      starReward: hwStars,
    });
    setHwNote('');
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!teacherToken) return;
    const res = await fetch(`/api/teacher/assignments/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    if (res.ok) {
      await fetchTeacherState(teacherToken);
      showToast('تم حذف الواجب من قائمة الطلاب.');
    }
  };

  const handleSaveMeetSession = async (payload: {
    isActive: boolean;
    title: string;
    targetLetter: string;
    meetingUri: string;
    meetingCode: string;
    spaceName?: string;
    note: string;
  }): Promise<boolean> => {
    if (!teacherToken) return false;
    const res = await fetch('/api/teacher/meet', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || 'تعذر حفظ بيانات Google Meet.');
      return false;
    }
    await fetchTeacherState(teacherToken);
    setDemoMeetSession(data.meetSession ?? null);
    showToast(
      payload.isActive
        ? 'تم إرسال رابط Google Meet إلى الطلاب بنجاح!'
        : 'تم إيقاف مشاركة اجتماع Google Meet.'
    );
    return true;
  };

  if (!teacherToken) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] flex flex-col">
        <header className="w-full border-b border-stone-200/80 bg-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            <div className="flex items-center gap-3 shrink-0">
              <AppLogo size="sm" className="border-emerald-200" />
              <span className="font-display text-xl font-extrabold text-emerald-800 whitespace-nowrap">
                براعم المستقبل · لوحة المعلمة
              </span>
            </div>
            <button
              type="button"
              onClick={onBackToStudents}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة لنسخة الطلاب</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl border border-stone-200 shadow-sm p-7 space-y-6">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <Lock className="w-6 h-6 text-emerald-700" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-stone-900">
                {authConfigured === false
                  ? 'إعداد رمز المعلمة لأول مرة'
                  : 'تسجيل دخول المعلمة'}
              </h1>
              <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
                {authConfigured === false
                  ? 'أنشئي رمز دخول خاصاً بك لإدارة الألعاب والفيديوهات ومتابعة نجوم الطلاب الثمانية بشكل متزامن.'
                  : 'أدخلي رمز المعلمة للوصول إلى لوحة المتابعة والمحتوى.'}
              </p>
            </div>

            <form onSubmit={handleTeacherAuth} className="space-y-4">
              <div>
                <label
                  htmlFor="teacher-passcode"
                  className="block text-sm font-bold text-stone-700 mb-1.5"
                >
                  رمز المعلمة
                </label>
                <input
                  id="teacher-passcode"
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => {
                    setPasscodeInput(e.target.value);
                    setAuthError(null);
                  }}
                  placeholder={authConfigured === false ? 'اختاري رمزاً (4 أحرف فأكثر)' : 'أدخلي الرمز السري'}
                  className="w-full px-4 py-3 rounded-2xl border-2 border-stone-200 bg-stone-50 focus:bg-white focus:border-emerald-600 focus:outline-none text-stone-900"
                />
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3.5 px-5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-display font-bold text-base cursor-pointer disabled:opacity-60"
              >
                {authLoading
                  ? 'جاري التحقق...'
                  : authConfigured === false
                    ? 'حفظ الرمز والدخول للوحة'
                    : 'دخول لوحة المعلمة'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const totalStarsAcrossClass =
    state?.students.reduce((sum, s) => sum + s.stars, 0) ?? 0;
  const activeStudentsCount =
    state?.students.filter((s) => Boolean(s.name)).length ?? 0;
  const allVoiceRecordings = (state?.students ?? [])
    .flatMap((stu) =>
      (stu.voiceRecordings ?? []).map((rec) => ({
        ...rec,
        student: stu,
      }))
    )
    .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
  const totalVoiceRecordings = allVoiceRecordings.length;

  const allWritingClips = (state?.students ?? [])
    .flatMap((stu) =>
      (stu.writingClips ?? []).map((clip) => ({
        ...clip,
        student: stu,
      }))
    )
    .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
  const totalWritingClips = allWritingClips.length;

  const getStudentDisplayName = (stu: StudentProfile) =>
    stu.name || stu.teacherLabel || 'طالب جديد';

  return (
    <div className="min-h-screen bg-[#FAF9F5] flex flex-col">
      <header className="w-full border-b border-stone-200/80 bg-white sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <AppLogo size="sm" className="border-emerald-200" />
            <span className="font-display text-lg sm:text-xl font-extrabold text-emerald-800 whitespace-nowrap">
              لوحة المعلمة · براعم المستقبل
            </span>
          </div>

          <button
            type="button"
            onClick={onBackToStudents}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-stone-800 bg-stone-100 hover:bg-stone-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>صفحة الدخول</span>
          </button>
        </div>

        {/* Desktop & Tablet Full Tab Bar (all tabs visible at a glance) */}
        <nav
          aria-label="أقسام لوحة المعلمة"
          className="hidden lg:block border-t border-stone-100 bg-stone-50/70"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center gap-2 text-xs xl:text-sm font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'students'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-stone-700 hover:bg-white hover:text-stone-900'
              }`}
            >
              تقدم الطلاب
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('meet')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'meet'
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'bg-teal-50/90 text-teal-900 hover:bg-teal-100'
              }`}
            >
              <GoogleMeetIcon className="w-4 h-4" />
              <span>Google Meet</span>
              {state?.meetSession?.isActive && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('classroom')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'classroom'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-emerald-50/80 text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Google Classroom</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('writing')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'writing'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-stone-700 hover:bg-white hover:text-stone-900'
              }`}
            >
              <Video className="w-4 h-4" />
              <span>كيف أكتب ({totalWritingClips})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('voices')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'voices'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-stone-700 hover:bg-white hover:text-stone-900'
              }`}
            >
              <Mic className="w-4 h-4" />
              <span>التسجيلات الصوتية ({totalVoiceRecordings})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('points')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'points'
                  ? 'bg-amber-500 text-slate-950 shadow-2xs'
                  : 'text-stone-700 hover:bg-white hover:text-stone-900'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>نقاطي سر سعادتي</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assignments')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'assignments'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-stone-700 hover:bg-white hover:text-stone-900'
              }`}
            >
              الواجبات ({state?.assignments.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('games')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'games'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-stone-700 hover:bg-white hover:text-stone-900'
              }`}
            >
              إدارة الألعاب
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('videos')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'videos'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-stone-700 hover:bg-white hover:text-stone-900'
              }`}
            >
              إدارة الفيديوهات
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('student-preview')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'student-preview'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-stone-700 hover:bg-white hover:text-stone-900'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>نسخة الطالب (0000)</span>
            </button>
          </div>
        </nav>

        {/* Mobile/Tablet tabs */}
        <div className="lg:hidden border-t border-stone-100 px-3 py-2 flex items-center gap-1.5 overflow-x-auto bg-white">
          {(
            [
              { id: 'students', label: 'الطلاب' },
              { id: 'meet', label: 'Google Meet' },
              { id: 'classroom', label: 'Google Classroom' },
              { id: 'writing', label: `كيف أكتب (${totalWritingClips})` },
              { id: 'voices', label: `الأصوات (${totalVoiceRecordings})` },
              { id: 'points', label: 'نقاطي سر سعادتي' },
              { id: 'assignments', label: 'الواجبات' },
              { id: 'games', label: 'الألعاب' },
              { id: 'videos', label: 'الفيديوهات' },
              { id: 'student-preview', label: 'نسخة الطالب (0000)' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === t.id
                  ? t.id === 'points'
                    ? 'bg-amber-100 text-amber-900'
                    : t.id === 'voices'
                      ? 'bg-rose-50 text-rose-800'
                      : t.id === 'writing' || t.id === 'student-preview'
                        ? 'bg-indigo-100 text-indigo-900'
                        : 'bg-emerald-50 text-emerald-800'
                  : 'text-stone-600 hover:bg-stone-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {notice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* KPI Summary Row */}
        <section className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className="bg-white rounded-2xl border border-stone-200/80 p-4 text-right hover:border-emerald-300 transition-colors cursor-pointer"
          >
            <p className="text-xs font-bold text-stone-500">الأرقام السرية المفعلة</p>
            <p className="font-display text-2xl font-extrabold text-stone-900 mt-1 tabular-nums">
              {activeStudentsCount} / 8
            </p>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('meet')}
            className="bg-white rounded-2xl border border-teal-200/90 p-4 text-right hover:border-teal-400 transition-colors cursor-pointer"
          >
            <p className="text-xs font-bold text-teal-800 inline-flex items-center gap-1.5">
              <GoogleMeetIcon className="w-3.5 h-3.5" />
              <span>Google Meet</span>
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-teal-700 mt-1">
              {state?.meetSession?.isActive ? 'مباشر الآن' : 'جاهز للبدء'}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('writing')}
            className="bg-white rounded-2xl border border-indigo-200/90 p-4 text-right hover:border-indigo-400 transition-colors cursor-pointer"
          >
            <p className="text-xs font-bold text-indigo-700">مقاطع كيف أكتب</p>
            <p className="font-display text-2xl font-extrabold text-indigo-600 mt-1 tabular-nums">
              {totalWritingClips}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('points')}
            className="bg-white rounded-2xl border border-amber-200/90 p-4 text-right hover:border-amber-400 transition-colors cursor-pointer"
          >
            <p className="text-xs font-bold text-amber-700">نقاطي سر سعادتي</p>
            <p className="font-display text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">
              {totalStarsAcrossClass}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('voices')}
            className="bg-white rounded-2xl border border-rose-200/90 p-4 text-right hover:border-rose-400 transition-colors cursor-pointer"
          >
            <p className="text-xs font-bold text-rose-700">التسجيلات الصوتية</p>
            <p className="font-display text-2xl font-extrabold text-rose-600 mt-1 tabular-nums">
              {totalVoiceRecordings}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('games')}
            className="bg-white rounded-2xl border border-stone-200/80 p-4 text-right hover:border-sky-300 transition-colors cursor-pointer"
          >
            <p className="text-xs font-bold text-stone-500">الألعاب والفيديوهات</p>
            <p className="font-display text-2xl font-extrabold text-sky-700 mt-1 tabular-nums">
              {(state?.games.filter((g) => g.enabled).length ?? 0) +
                (state?.videos.filter((v) => v.enabled).length ?? 0)}
            </p>
          </button>
        </section>

        {/* TAB 1: Students Roster (All 8 PINs) */}
        {activeTab === 'students' && state && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-700" />
              <h2 className="font-display text-xl font-extrabold text-stone-900">
                متابعة الطلاب حسب الأرقام السرية الثمانية (مزامنة فورية)
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state.students.map((stu: StudentProfile) => {
                const avatarLabel =
                  AVATAR_OPTIONS.find((a) => a.id === stu.avatarId)?.label ?? 'نجمة';
                return (
                  <article
                    key={stu.pin}
                    className="bg-white rounded-3xl border border-stone-200/80 p-5 space-y-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                          <AvatarArt
                            avatarId={stu.avatarId}
                            customization={stu.avatarCustomization}
                            customPhotoUrl={stu.customPhotoDataUrl}
                            size={46}
                          />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 tabular-nums">
                            <span className="inline-flex items-center gap-1 font-bold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-lg">
                              <span>الرقم السري: {stu.pin}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyPin(stu.pin)}
                                title="نسخ الرقم السري"
                                aria-label={`نسخ الرقم السري ${stu.pin}`}
                                className="text-stone-500 hover:text-emerald-700 cursor-pointer p-0.5"
                              >
                                {copiedPin === stu.pin ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{stu.customPhotoDataUrl ? 'صورة شخصية' : avatarLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className={stu.name ? 'text-emerald-700 font-bold' : 'text-stone-500 font-bold'}>
                              {stu.name ? 'نشط' : 'متاح للتسجيل'}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-extrabold text-stone-900 mt-0.5">
                            {stu.name || stu.teacherLabel || 'لم يسجل طالب بعد'}
                          </h3>
                        </div>
                      </div>

                      <div className="text-left">
                        <div className="inline-flex items-center gap-1 font-display text-xl font-extrabold text-amber-600 tabular-nums">
                          <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
                          <span>{stu.stars}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-2 pt-3 border-t border-stone-100 text-center text-xs">
                      <div className="bg-indigo-50/70 rounded-xl p-2">
                        <p className="text-slate-500">النطق</p>
                        <p className="font-bold text-slate-900 tabular-nums mt-0.5">
                          {stu.completedLetters.length}/28
                        </p>
                      </div>
                      <div className="bg-emerald-50/70 rounded-xl p-2">
                        <p className="text-slate-500">الكتابة</p>
                        <p className="font-bold text-emerald-800 tabular-nums mt-0.5">
                          {(stu.writtenLetters ?? []).length}/28
                        </p>
                      </div>
                      <div className="bg-purple-50/70 rounded-xl p-2">
                        <p className="text-slate-500">الواجبات</p>
                        <p className="font-bold text-purple-800 tabular-nums mt-0.5">
                          {(stu.completedAssignmentIds ?? []).length}/{state.assignments.length}
                        </p>
                      </div>
                      <div className="bg-sky-50/70 rounded-xl p-2">
                        <p className="text-slate-500">المقاطع</p>
                        <p className="font-bold text-slate-900 tabular-nums mt-0.5">
                          {stu.watchedVideoIds.length}
                        </p>
                      </div>
                      <div className="bg-amber-50/70 rounded-xl p-2">
                        <p className="text-slate-500">الأوسمة</p>
                        <p className="font-bold text-slate-900 tabular-nums mt-0.5">
                          {stu.badges.length}
                        </p>
                      </div>
                    </div>

                    {state.assignments.length > 0 && (
                      <div className="pt-2 border-t border-stone-100 space-y-1.5">
                        <p className="text-[11px] font-bold text-stone-500">حالة الواجبات:</p>
                        <div className="flex flex-wrap gap-1.5">
                          {state.assignments.map((hw) => {
                            const solved = (stu.completedAssignmentIds ?? []).includes(hw.id);
                            return (
                              <span
                                key={hw.id}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold ${
                                  solved
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                                }`}
                              >
                                {solved ? (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Clock className="w-3 h-3 text-rose-600" />
                                )}
                                <span>
                                  حرف {hw.targetLetter}: {solved ? 'تم الحل' : 'لم يُحل'}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {(stu.voiceRecordings ?? []).length > 0 && (
                      <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-900 inline-flex items-center gap-1.5">
                          <Mic className="w-3.5 h-3.5 text-rose-500" />
                          <span>
                            لديه {(stu.voiceRecordings ?? []).length} تسجيلات صوتية
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setVoiceFilterPin(stu.pin);
                            setVoiceFilterLetter('ALL');
                            setActiveTab('voices');
                          }}
                          className="px-3 py-1 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-extrabold cursor-pointer"
                        >
                          الاستماع في قسم الأصوات
                        </button>
                      </div>
                    )}

                    {(stu.writingClips ?? []).length > 0 && (
                      <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-900 inline-flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-indigo-600" />
                          <span>
                            لديه {(stu.writingClips ?? []).length} مقاطع كتابة
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setWritingFilterPin(stu.pin);
                            setWritingFilterStatus('ALL');
                            setWritingFilterLetter('ALL');
                            setActiveTab('writing');
                          }}
                          className="px-3 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold cursor-pointer"
                        >
                          مشاهدة في كيف أكتب
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAdjustStars(stu.pin, 1)}
                          className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold cursor-pointer tabular-nums"
                        >
                          +1 نجمة
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustStars(stu.pin, 3)}
                          className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold cursor-pointer tabular-nums"
                        >
                          +3 نجوم
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustStars(stu.pin, 2, 'teacher-hero', 'وسام المعلمة للتميز')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-bold cursor-pointer"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>وسام المعلمة</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            editingPinFor === stu.pin
                              ? setEditingPinFor(null)
                              : openPinEditor(stu.pin)
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            editingPinFor === stu.pin
                              ? 'bg-sky-700 text-white'
                              : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200'
                          }`}
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>تغيير الرمز</span>
                        </button>

                        {confirmResetPin === stu.pin ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleResetStudent(stu.pin)}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                            >
                              تأكيد المسح
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmResetPin(null)}
                              className="px-2.5 py-1.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPinFor(null);
                              setConfirmResetPin(stu.pin);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-stone-500 hover:text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>إعادة ضبط</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {editingPinFor === stu.pin && (
                      <div className="mt-2 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-950">
                            <KeyRound className="w-4 h-4 text-sky-700" />
                            <span>تغيير الرقم السري للطالب (الحالي: {stu.pin})</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setNewPinDraft(generateUnusedStudentPin());
                              setPinChangeError(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100 border border-sky-200 text-sky-800 text-[11px] font-extrabold cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>توليد رمز تلقائي</span>
                          </button>
                        </div>

                        <p className="text-[11px] text-sky-900/80 leading-relaxed">
                          عند الحفظ، يتوقف الرمز القديم فوراً ويجب على الطالب إدخال الرمز الجديد الذي يأخذه منكِ للدخول إلى حسابه بنفس نجومه وتقدمه.
                        </p>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            dir="ltr"
                            value={newPinDraft}
                            onChange={(e) => {
                              setNewPinDraft(e.target.value.replace(/[^0-9]/g, '').slice(0, 6));
                              setPinChangeError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleChangeStudentPin(stu.pin);
                              }
                            }}
                            placeholder="أدخلي رمزاً من ٢ إلى ٦ أرقام"
                            className="flex-1 px-3.5 py-2 rounded-xl border border-sky-300 bg-white text-center font-display text-lg font-extrabold tracking-widest text-slate-900 tabular-nums focus:outline-none focus:border-sky-600"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={pinChangeSaving}
                              onClick={() => void handleChangeStudentPin(stu.pin)}
                              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                            >
                              {pinChangeSaving ? 'جاري الحفظ...' : 'حفظ الرمز الجديد'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPinFor(null);
                                setNewPinDraft('');
                                setPinChangeError(null);
                              }}
                              className="px-3 py-2 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>

                        {pinChangeError && (
                          <div
                            role="alert"
                            className="flex items-center gap-1.5 text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
                          >
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span>{pinChangeError}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB: Dedicated Voice Recordings Section */}
        {activeTab === 'voices' && state && (
          <section className="space-y-5">
            <div className="bg-white rounded-3xl border border-rose-200/80 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 flex items-center justify-center shrink-0">
                  <Mic className="w-6 h-6 text-rose-600" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-extrabold text-stone-900">
                    قسم التسجيلات الصوتية للطلاب
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                    استمعي لقراءة كل طالب من لعبة «سحب الحروف الناطقة» وكافئيه بنقاط مباشرة.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={voiceFilterPin}
                  onChange={(e) => setVoiceFilterPin(e.target.value)}
                  aria-label="تصفية حسب الطالب"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-800"
                >
                  <option value="ALL">جميع الطلاب ({totalVoiceRecordings})</option>
                  {state.students.map((stu) => (
                    <option key={stu.pin} value={stu.pin}>
                      {stu.name ? stu.name : `رقم ${stu.pin}`} ({(stu.voiceRecordings ?? []).length})
                    </option>
                  ))}
                </select>

                <select
                  value={voiceFilterLetter}
                  onChange={(e) => setVoiceFilterLetter(e.target.value)}
                  aria-label="تصفية حسب الحرف"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-800"
                >
                  <option value="ALL">كل الحروف</option>
                  {ARABIC_ALPHABET.map((item) => (
                    <option key={item.letter} value={item.letter}>
                      حرف {item.letter} ({item.name})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(() => {
              const filteredRecordings = allVoiceRecordings.filter((item) => {
                if (voiceFilterPin !== 'ALL' && item.student.pin !== voiceFilterPin) return false;
                if (voiceFilterLetter !== 'ALL' && item.letter !== voiceFilterLetter) return false;
                return true;
              });

              if (filteredRecordings.length === 0) {
                return (
                  <div className="bg-white rounded-3xl border border-stone-200/80 p-10 text-center space-y-2">
                    <Mic className="w-10 h-10 text-stone-300 mx-auto" />
                    <p className="font-display text-lg font-extrabold text-stone-800">
                      لا توجد تسجيلات صوتية مطابقة حالياً
                    </p>
                    <p className="text-xs sm:text-sm text-stone-500">
                      عندما يسجّل أي طالب صوته في لعبة «سحب الحروف الناطقة» سيظهر هنا مباشرة.
                    </p>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredRecordings.map((rec) => (
                    <article
                      key={rec.id}
                      className="bg-white rounded-3xl border border-sky-200/80 p-5 space-y-4 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                            <AvatarArt
                              avatarId={rec.student.avatarId}
                              customization={rec.student.avatarCustomization}
                              customPhotoUrl={rec.student.customPhotoDataUrl}
                              size={38}
                            />
                          </div>
                          <div>
                            <h3 className="font-display text-base font-extrabold text-stone-900">
                              {rec.student.name || `طالب رقم ${rec.student.pin}`}
                            </h3>
                            <p className="text-xs text-stone-500 tabular-nums">
                              الرقم السري: {rec.student.pin} · المدة: {rec.durationSec} ث
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center font-display text-2xl font-extrabold text-indigo-700">
                            {rec.letter}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteVoiceRecording(rec.student.pin, rec.id)}
                            aria-label="حذف التسجيل الصوتي"
                            className="p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-3">
                        <audio controls src={rec.audioDataUrl} className="w-full h-10" />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-xs font-bold text-stone-600">
                          مكافأة القراءة الجميلة:
                        </span>
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3].map((pts) => (
                            <button
                              key={pts}
                              type="button"
                              onClick={() =>
                                handleAdjustStars(
                                  rec.student.pin,
                                  pts,
                                  undefined,
                                  `قراءة صوتية جميلة لحرف ${rec.letter}`
                                )
                              }
                              className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold cursor-pointer tabular-nums"
                            >
                              +{pts} {pts === 1 ? 'نقطة' : 'نقاط'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              );
            })()}
          </section>
        )}

        {/* TAB: Dedicated «كيف أكتب» Student Writing Video Replay Section */}
        {activeTab === 'writing' && state && (
          <section className="space-y-5">
            <div className="bg-white rounded-3xl border border-indigo-200/80 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 flex items-center justify-center shrink-0">
                  <PenTool className="w-6 h-6 text-indigo-600" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-extrabold text-stone-900">
                    قسم كيف أكتب · متابعة كتابة الحروف بالفيديو
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                    شاهدي تسجيل فيديو لطريقة كتابة كل طالب للحرف وهل كتبه بشكل صحيح أم غير صحيح، مع إمكانية المكافأة أو إرسال تدريب.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={writingFilterPin}
                  onChange={(e) => setWritingFilterPin(e.target.value)}
                  aria-label="تصفية مقاطع الكتابة حسب الطالب"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-800"
                >
                  <option value="ALL">جميع الطلاب ({totalWritingClips})</option>
                  {state.students.map((stu) => (
                    <option key={stu.pin} value={stu.pin}>
                      {getStudentDisplayName(stu)} ({(stu.writingClips ?? []).length})
                    </option>
                  ))}
                </select>

                <select
                  value={writingFilterStatus}
                  onChange={(e) =>
                    setWritingFilterStatus(
                      e.target.value as 'ALL' | 'correct' | 'needs-review'
                    )
                  }
                  aria-label="تصفية حسب صحة الكتابة"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-800"
                >
                  <option value="ALL">كل المحاولات</option>
                  <option value="correct">كتابة صحيحة فقط</option>
                  <option value="needs-review">كتابة غير صحيحة / تحتاج مراجعة</option>
                </select>

                <select
                  value={writingFilterLetter}
                  onChange={(e) => setWritingFilterLetter(e.target.value)}
                  aria-label="تصفية مقاطع الكتابة حسب الحرف"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-800"
                >
                  <option value="ALL">كل الحروف</option>
                  {ARABIC_ALPHABET.map((item) => (
                    <option key={item.letter} value={item.letter}>
                      حرف {item.letter} ({item.name})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(() => {
              const filteredClips = allWritingClips.filter((item) => {
                if (writingFilterPin !== 'ALL' && item.student.pin !== writingFilterPin) {
                  return false;
                }
                if (writingFilterLetter !== 'ALL' && item.letter !== writingFilterLetter) {
                  return false;
                }
                if (writingFilterStatus === 'correct' && item.status !== 'correct') {
                  return false;
                }
                if (writingFilterStatus === 'needs-review' && item.status === 'correct') {
                  return false;
                }
                return true;
              });

              if (filteredClips.length === 0) {
                return (
                  <div className="bg-white rounded-3xl border border-stone-200/80 p-10 text-center space-y-2">
                    <Video className="w-10 h-10 text-stone-300 mx-auto" />
                    <p className="font-display text-lg font-extrabold text-stone-800">
                      لا توجد مقاطع كتابة مطابقة حالياً
                    </p>
                    <p className="text-xs sm:text-sm text-stone-500">
                      عندما يكتب أي طالب الحرف ويضغط «تحقّق من كتابتي»، سيُسجّل مقطع الفيديو هنا فوراً سواء كانت كتابته صحيحة أو خاطئة.
                    </p>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredClips.map((clip) => {
                    const isCorrect = clip.status === 'correct';
                    const isIncomplete = clip.status === 'incomplete';
                    return (
                      <article
                        key={clip.id}
                        className={`bg-white rounded-3xl border p-5 space-y-4 shadow-xs ${
                          isCorrect
                            ? 'border-emerald-200'
                            : isIncomplete
                              ? 'border-amber-200'
                              : 'border-rose-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                              <AvatarArt
                                avatarId={clip.student.avatarId}
                                customization={clip.student.avatarCustomization}
                                customPhotoUrl={clip.student.customPhotoDataUrl}
                                size={38}
                              />
                            </div>
                            <div>
                              <h3 className="font-display text-base font-extrabold text-stone-900">
                                {getStudentDisplayName(clip.student)}
                              </h3>
                              <p className="text-[11px] text-stone-500 tabular-nums mt-0.5">
                                {new Date(clip.recordedAt).toLocaleString('ar-SA', {
                                  dateStyle: 'short',
                                  timeStyle: 'short',
                                })}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold border ${
                                isCorrect
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : isIncomplete
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-rose-50 text-rose-800 border-rose-200'
                              }`}
                            >
                              {isCorrect ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                              )}
                              <span>
                                {isCorrect
                                  ? `كتابة صحيحة · ${clip.accuracy}%`
                                  : isIncomplete
                                    ? `غير مكتملة · ${clip.accuracy}%`
                                    : `كتابة غير صحيحة · ${clip.accuracy}%`}
                              </span>
                            </span>

                            <span className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center font-display text-xl font-extrabold text-indigo-700">
                              {clip.letter}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleDeleteWritingClip(clip.student.pin, clip.id)}
                              aria-label="حذف مقطع الكتابة"
                              className="p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <WritingReplayPlayer clip={clip} />

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-100">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleAdjustStars(
                                  clip.student.pin,
                                  1,
                                  undefined,
                                  `مكافأة محاولة كتابة حرف ${clip.letter}`
                                )
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold cursor-pointer tabular-nums"
                            >
                              +1 نقطة
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleAdjustStars(
                                  clip.student.pin,
                                  2,
                                  undefined,
                                  `كتابة متقنة لحرف ${clip.letter}`
                                )
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold cursor-pointer tabular-nums"
                            >
                              +2 نقطتان
                            </button>
                          </div>

                          {!isCorrect && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAssignHomework({
                                  type: 'letter',
                                  targetLetter: clip.letter,
                                  title: `مراجعة كتابة حرف ${clip.letter}`,
                                  note: 'يرجى التدرب مجدداً على كتابة الحرف على السطر',
                                  starReward: 2,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold cursor-pointer"
                            >
                              <BookOpenCheck className="w-3.5 h-3.5" />
                              <span>تعيين واجب إعادة كتابة</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              );
            })()}
          </section>
        )}

        {/* TAB: Google Meet Live Video Integration */}
        {activeTab === 'meet' && state && (
          <GoogleMeetPanel
            meetSession={state.meetSession}
            onSaveMeetSession={handleSaveMeetSession}
          />
        )}

        {/* TAB: Google Classroom Integration */}
        {activeTab === 'classroom' && <GoogleClassroomPanel />}

        {/* TAB: Dedicated ClassDojo-style "نقاطي سر سعادتي" Section */}
        {activeTab === 'points' && state && (
          <ClassDojoPointsBoard
            students={state.students}
            onAwardPoints={handleBulkAwardPoints}
            onClearAllPoints={handleClearAllPoints}
            onRenameStudents={handleRenameStudents}
          />
        )}

        {/* TAB: Teacher's Own Student Preview (PIN 0000) */}
        {activeTab === 'student-preview' && state && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-gradient-to-l from-indigo-600 to-sky-600 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold">
                    قسم نسخة الطالب للمعلمة · الرقم السري: <span className="tabular-nums">0000</span>
                  </h2>
                  <p className="text-xs text-indigo-100">
                    نسخة طالب كاملة للمعلمة فقط بالرقم السري 0000 للتجربة والعرض أمام الصف دون التأثير على حسابات الطلاب.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleResetDemoStudent()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة ضبط 0000</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('students')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-indigo-800 hover:bg-indigo-50 text-xs font-extrabold cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>العودة لأقسام المعلمة</span>
                </button>
              </div>
            </div>

            {demoLoading || !demoStudent || !demoToken ? (
              <div className="bg-white rounded-3xl border border-indigo-100 p-10 text-center text-sm font-bold text-slate-600">
                جاري فتح نسخة الطالب بالرقم السري 0000...
              </div>
            ) : (
              <div className="rounded-[32px] overflow-hidden border-2 border-indigo-200 shadow-md">
                <StudentDashboard
                  student={demoStudent}
                  games={state.games.filter((g) => g.enabled)}
                  videos={state.videos.filter((v) => v.enabled)}
                  assignments={state.assignments}
                  meetSession={demoMeetSession ?? state.meetSession}
                  onCompleteLetter={async (
                    letter,
                    practicedWriting = false,
                    practicedColoring = false
                  ) => {
                    const res = await fetch('/api/student/progress/letter', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${demoToken}`,
                      },
                      body: JSON.stringify({
                        letter,
                        practicedWriting,
                        practicedColoring,
                      }),
                    });
                    if (res.ok) {
                      const data = await res.json();
                      setDemoStudent(data.student);
                    }
                  }}
                  onSaveWritingClip={async (clip) => {
                    const res = await fetch('/api/student/writing-clips', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${demoToken}`,
                      },
                      body: JSON.stringify(clip),
                    });
                    if (res.ok) {
                      const data = await res.json();
                      if (data.student) setDemoStudent(data.student);
                    }
                  }}
                  onFinishGame={async (gameId, score, practicedLetters) => {
                    const res = await fetch('/api/student/progress/game', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${demoToken}`,
                      },
                      body: JSON.stringify({ gameId, score, practicedLetters }),
                    });
                    if (res.ok) {
                      const data = await res.json();
                      setDemoStudent(data.student);
                      return data.starsEarned ?? 0;
                    }
                    return 0;
                  }}
                  onSaveVoiceRecording={async (letter, audioDataUrl, durationSec) => {
                    const res = await fetch('/api/student/voice-recordings', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${demoToken}`,
                      },
                      body: JSON.stringify({ letter, audioDataUrl, durationSec }),
                    });
                    if (res.ok) {
                      const data = await res.json();
                      if (data.student) setDemoStudent(data.student);
                      return true;
                    }
                    return false;
                  }}
                  onCompleteVideo={async (videoId) => {
                    const res = await fetch('/api/student/progress/video', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${demoToken}`,
                      },
                      body: JSON.stringify({ videoId }),
                    });
                    if (res.ok) {
                      const data = await res.json();
                      setDemoStudent(data.student);
                      return {
                        starsEarned: data.starsEarned ?? 0,
                        alreadyWatched: Boolean(data.alreadyWatched),
                      };
                    }
                    return { starsEarned: 0, alreadyWatched: false };
                  }}
                  onUpdateProfile={async (payload: {
                    name?: string;
                    avatarId?: AvatarId;
                    avatarCustomization?: AvatarCustomization;
                    customPhotoDataUrl?: string | null;
                  }) => {
                    const res = await fetch('/api/student/profile', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${demoToken}`,
                      },
                      body: JSON.stringify(payload),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (res.ok && data.student) {
                      setDemoStudent(data.student);
                      return { ok: true };
                    }
                    return { ok: false, error: data.error || 'تعذر حفظ التعديلات.' };
                  }}
                  onAssignHomework={async (params: {
                    type: AssignmentType;
                    targetLetter: string;
                    refId?: string;
                    title?: string;
                    starReward?: number;
                  }) => {
                    await handleAssignHomework(params);
                    return true;
                  }}
                  onLogout={() => setActiveTab('students')}
                />
              </div>
            )}
          </section>
        )}

        {/* TAB: Assign Homework (Choose any letter أ–ي) */}
        {activeTab === 'assignments' && state && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleCreateLetterHomework}
              className="lg:col-span-6 bg-white rounded-3xl border border-stone-200/80 p-6 space-y-5"
            >
              <div className="flex items-center gap-2">
                <BookOpenCheck className="w-5 h-5 text-emerald-700" />
                <div>
                  <h2 className="font-display text-lg font-extrabold text-stone-900">
                    تعيين حرف كواجب للطلاب
                  </h2>
                  <p className="text-xs text-stone-500">
                    اختاري الحرف المطلوب من الألف إلى الياء ليظهر في شاشة الطلاب كواجب اليوم
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-stone-700 mb-2">
                  ١. اختاري الحرف ليكون واجباً:
                </p>
                <div className="grid grid-cols-7 gap-1.5">
                  {ARABIC_ALPHABET.map((item) => {
                    const selected = hwLetter === item.letter;
                    return (
                      <button
                        key={item.letter}
                        type="button"
                        onClick={() => setHwLetter(item.letter)}
                        className={`h-11 rounded-xl border-2 font-display text-xl font-extrabold transition-all cursor-pointer ${
                          selected
                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs scale-[1.04]'
                            : 'bg-stone-50 text-stone-800 border-stone-200 hover:border-emerald-400 hover:bg-emerald-50'
                        }`}
                      >
                        {item.letter}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    ملاحظة المعلمة للطفل (اختياري)
                  </label>
                  <input
                    type="text"
                    value={hwNote}
                    onChange={(e) => setHwNote(e.target.value)}
                    placeholder={`مثال: تدرب على نطق وكتابة حرف ${hwLetter}`}
                    maxLength={140}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:border-emerald-600 focus:outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    نجوم الواجب
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={hwStars}
                    onChange={(e) => setHwStars(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <BookOpenCheck className="w-4 h-4" />
                <span>تعيين حرف ({hwLetter}) كواجب للطلاب</span>
              </button>
            </form>

            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-extrabold text-stone-900">
                  الواجبات المعيّنة حالياً ({state.assignments.length})
                </h2>
              </div>

              {state.assignments.length === 0 ? (
                <div className="bg-white rounded-3xl border border-stone-200/80 p-8 text-center text-sm text-stone-500">
                  لا توجد واجبات معيّنة حالياً. اختاري حرفاً من القائمة أو اضغطي «تعيين كواجب» داخل أي لعبة أو فيديو.
                </div>
              ) : (
                <div className="space-y-3">
                  {state.assignments.map((hw: HomeworkAssignment) => {
                    const solvedStudents = state.students.filter((s) =>
                      (s.completedAssignmentIds ?? []).includes(hw.id)
                    );
                    const unsolvedStudents = state.students.filter(
                      (s) => !(s.completedAssignmentIds ?? []).includes(hw.id)
                    );
                    const typeLabel =
                      hw.type === 'game' ? 'لعبة' : hw.type === 'video' ? 'فيديو' : 'حرف وكتابة';
                    return (
                      <div
                        key={hw.id}
                        className="bg-white rounded-2xl border border-stone-200/80 p-4 space-y-3.5"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center font-display text-2xl font-extrabold text-emerald-800 shrink-0">
                              {hw.targetLetter}
                            </div>
                            <div>
                              <p className="text-[11px] font-bold text-emerald-700">
                                {typeLabel} · +{hw.starReward} نجوم · حلّه {solvedStudents.length} من 8
                              </p>
                              <h3 className="font-display text-base font-extrabold text-stone-900">
                                {hw.title}
                              </h3>
                              {hw.note && (
                                <p className="text-xs text-stone-500 mt-0.5">{hw.note}</p>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteAssignment(hw.id)}
                            aria-label="حذف الواجب"
                            className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-stone-100">
                          {/* Students who solved the homework */}
                          <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-3 space-y-2">
                            <p className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>حلّوا الواجب ({solvedStudents.length})</span>
                            </p>
                            {solvedStudents.length === 0 ? (
                              <p className="text-[11px] text-emerald-800/70">
                                لم يحلّه أي طالب بعد.
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {solvedStudents.map((stu) => (
                                  <span
                                    key={stu.pin}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-bold text-stone-800"
                                  >
                                    <AvatarArt
                                      avatarId={stu.avatarId}
                                      customization={stu.avatarCustomization}
                                      customPhotoUrl={stu.customPhotoDataUrl}
                                      size={18}
                                    />
                                    <span>{stu.name || `رقم ${stu.pin}`}</span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Students who have NOT solved the homework yet */}
                          <div className="rounded-xl bg-rose-50/60 border border-rose-200/80 p-3 space-y-2">
                            <p className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-rose-600" />
                              <span>لم يحلّوا الواجب بعد ({unsolvedStudents.length})</span>
                            </p>
                            {unsolvedStudents.length === 0 ? (
                              <p className="text-[11px] text-emerald-700 font-bold">
                                أتمّ جميع الطلاب هذا الواجب!
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {unsolvedStudents.map((stu) => (
                                  <span
                                    key={stu.pin}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-rose-200 text-[11px] font-bold text-stone-700"
                                  >
                                    <AvatarArt
                                      avatarId={stu.avatarId}
                                      customization={stu.avatarCustomization}
                                      customPhotoUrl={stu.customPhotoDataUrl}
                                      size={18}
                                    />
                                    <span>
                                      {stu.name ? stu.name : `غير مسجل (${stu.pin})`}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 2: Manage Games */}
        {activeTab === 'games' && state && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2">
                <Gamepad2 className="w-5 h-5 text-amber-600" />
                <h2 className="font-display text-xl font-extrabold text-stone-900">
                  الألعاب المتزامنة مع الطلاب
                </h2>
              </div>

              <div className="space-y-3">
                {state.games.map((g) => {
                  const chosenLetter =
                    hwItemLetters[g.id] ||
                    g.questions?.[0]?.targetLetter ||
                    'أ';
                  return (
                    <div
                      key={g.id}
                      className="bg-white rounded-2xl border border-stone-200/80 p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-xs text-stone-500">
                            {g.letterRangeLabel} · المكافأة: {g.starReward} نجوم
                          </p>
                          <h3 className="font-display text-base font-extrabold text-stone-900 mt-0.5">
                            {g.title}
                          </h3>
                          <p className="text-xs text-stone-600 mt-0.5">{g.subtitle}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleGame(g)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                              g.enabled
                                ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                            }`}
                          >
                            {g.enabled ? 'مفعّلة للطلاب' : 'مخفية'}
                          </button>
                          {g.isCustom && (
                            <button
                              type="button"
                              onClick={() => handleDeleteGame(g.id)}
                              aria-label="حذف اللعبة"
                              className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-stone-600">
                            الحرف المطلوب:
                          </span>
                          <select
                            value={chosenLetter}
                            onChange={(e) =>
                              setHwItemLetters((prev) => ({
                                ...prev,
                                [g.id]: e.target.value,
                              }))
                            }
                            className="px-2.5 py-1 rounded-lg border border-stone-200 bg-stone-50 text-xs font-bold"
                          >
                            {ARABIC_ALPHABET.map((item) => (
                              <option key={item.letter} value={item.letter}>
                                {item.letter} — {item.word}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleAssignHomework({
                              type: 'game',
                              refId: g.id,
                              targetLetter: chosenLetter,
                              title: `واجب لعبة: ${g.title} (حرف ${chosenLetter})`,
                              starReward: g.starReward,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold cursor-pointer"
                        >
                          <BookOpenCheck className="w-3.5 h-3.5" />
                          <span>تعيين كواجب</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleCreateGame}
              className="lg:col-span-5 bg-white rounded-3xl border border-stone-200/80 p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-700" />
                <h3 className="font-display text-lg font-extrabold text-stone-900">
                  إضافة لعبة تفاعلية جديدة
                </h3>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  اسم اللعبة
                </label>
                <input
                  type="text"
                  required
                  value={gameTitle}
                  onChange={(e) => setGameTitle(e.target.value)}
                  placeholder="مثال: تحدي حرف الشين"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:border-emerald-600 focus:outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    الحرف المستهدف (أ - ي)
                  </label>
                  <select
                    value={gameLetter}
                    onChange={(e) => setGameLetter(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold"
                  >
                    {ARABIC_ALPHABET.map((item) => (
                      <option key={item.letter} value={item.letter}>
                        {item.letter} — {item.word}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    النجوم المكتسبة
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={gameStars}
                    onChange={(e) => setGameStars(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  سؤال النشاط للطفل
                </label>
                <input
                  type="text"
                  required
                  value={gamePrompt}
                  onChange={(e) => setGamePrompt(e.target.value)}
                  placeholder="مثال: أي حرف تبدأ به كلمة شمس؟"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:border-emerald-600 focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  الخيارات (افصلي بينها بفاصلة)
                </label>
                <input
                  type="text"
                  required
                  value={gameOptionsText}
                  onChange={(e) => setGameOptionsText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  الإجابة الصحيحة (يجب أن تطابق أحد الخيارات)
                </label>
                <input
                  type="text"
                  required
                  value={gameCorrect}
                  onChange={(e) => setGameCorrect(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm cursor-pointer"
              >
                نشر اللعبة للطلاب فوراً
              </button>
            </form>
          </section>
        )}

        {/* TAB 3: Manage Videos */}
        {activeTab === 'videos' && state && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2">
                <Tv className="w-5 h-5 text-sky-600" />
                <h2 className="font-display text-xl font-extrabold text-stone-900">
                  الفيديوهات التعليمية المتزامنة
                </h2>
              </div>

              <div className="space-y-3">
                {state.videos.map((v) => {
                  const defaultVideoLetter = ARABIC_ALPHABET.some(
                    (a) => a.letter === v.targetLetter
                  )
                    ? v.targetLetter
                    : 'أ';
                  const chosenLetter = hwItemLetters[v.id] || defaultVideoLetter;
                  return (
                    <div
                      key={v.id}
                      className="bg-white rounded-2xl border border-stone-200/80 p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-xs text-stone-500">
                            {v.category} · {v.targetLetter} · +{v.starReward} نجمة
                          </p>
                          <h3 className="font-display text-base font-extrabold text-stone-900 mt-0.5">
                            {v.title}
                          </h3>
                          <p className="text-xs text-stone-600 mt-0.5">{v.description}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleVideo(v)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                              v.enabled
                                ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                            }`}
                          >
                            {v.enabled ? 'ظاهر للطلاب' : 'مخفي'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVideo(v.id)}
                            aria-label="حذف الفيديو"
                            className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-stone-600">
                            تحديد الحرف للواجب:
                          </span>
                          <select
                            value={chosenLetter}
                            onChange={(e) =>
                              setHwItemLetters((prev) => ({
                                ...prev,
                                [v.id]: e.target.value,
                              }))
                            }
                            className="px-2.5 py-1 rounded-lg border border-stone-200 bg-stone-50 text-xs font-bold"
                          >
                            {ARABIC_ALPHABET.map((item) => (
                              <option key={item.letter} value={item.letter}>
                                {item.letter} — {item.word}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleAssignHomework({
                              type: 'video',
                              refId: v.id,
                              targetLetter: chosenLetter,
                              title: `واجب فيديو: ${v.title} (حرف ${chosenLetter})`,
                              starReward: Math.max(1, v.starReward),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-950 text-xs font-bold cursor-pointer"
                        >
                          <BookOpenCheck className="w-3.5 h-3.5" />
                          <span>تعيين كواجب</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleCreateVideo}
              className="lg:col-span-5 bg-white rounded-3xl border border-stone-200/80 p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-sky-700" />
                <h3 className="font-display text-lg font-extrabold text-stone-900">
                  إضافة فيديو تعليمي جديد
                </h3>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  عنوان الفيديو
                </label>
                <input
                  type="text"
                  required
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  placeholder="مثال: قصة حرف الفاء والفراشة"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:border-sky-600 focus:outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    القسم
                  </label>
                  <select
                    value={videoCat}
                    onChange={(e) => setVideoCat(e.target.value as VideoCategory)}
                    className="w-full px-2.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold"
                  >
                    <option value="حروف">حروف</option>
                    <option value="أناشيد">أناشيد</option>
                    <option value="قصص">قصص</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    الحرف
                  </label>
                  <select
                    value={videoLetter}
                    onChange={(e) => setVideoLetter(e.target.value)}
                    className="w-full px-2.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold"
                  >
                    {ARABIC_ALPHABET.map((item) => (
                      <option key={item.letter} value={item.letter}>
                        {item.letter}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    النجوم
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3}
                    value={videoStars}
                    onChange={(e) => setVideoStars(Number(e.target.value))}
                    className="w-full px-2.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  وصف قصير ومحتوى القصة
                </label>
                <textarea
                  rows={2}
                  value={videoDesc}
                  onChange={(e) => setVideoDesc(e.target.value)}
                  placeholder="اشرحي للطفل ماذا سيشاهد في هذا المقطع..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:border-sky-600 focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  رابط المقطع (بدون موسيقى — يوتيوب أو Vimeo أو MP4 — https://)
                </label>
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold text-sm cursor-pointer"
              >
                نشر الفيديو للطلاب فوراً
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
