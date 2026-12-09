import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  Megaphone,
  Palette,
  PenTool,
  RefreshCw,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { LiveMeetSession } from '../types/curriculum';
import { ARABIC_ALPHABET } from '../utils/arabicAlphabet';
import {
  acceptClassroomInvitation,
  extractMeetCode,
  getClassroomAccessToken,
  getMeetSpace,
  initClassroomAuth,
  joinCourseWithCode,
  listClassroomCourses,
  listCourseAnnouncements,
  listCourseWork,
  listMyClassroomInvitations,
  signInWithGoogleClassroom,
  signOutGoogleClassroom,
  type ClassroomAnnouncement,
  type ClassroomCourse,
  type ClassroomCourseWork,
  type ClassroomInvitation,
  type MeetSpace,
} from '../utils/googleClassroom';
import { playSuccessChime, playTapChime, speakArabic } from '../utils/soundFx';
import { GoogleMeetIcon } from './GoogleMeetIcon';

interface StudentMeetClassroomViewProps {
  studentName: string;
  meetSession?: LiveMeetSession | null;
  onPracticeWriting: (letter: string) => void;
  onPracticeColoring: (letter: string) => void;
}

export function StudentMeetClassroomView({
  studentName,
  meetSession,
  onPracticeWriting,
  onPracticeColoring,
}: StudentMeetClassroomViewProps) {
  // Google Workspace Auth + Classroom + Meet Lookup
  const [gcToken, setGcToken] = useState<string | null>(() => getClassroomAccessToken());
  const [gcLoggingIn, setGcLoggingIn] = useState(false);
  const [gcLoading, setGcLoading] = useState(false);
  const [gcError, setGcError] = useState<string | null>(null);
  const [gcNotice, setGcNotice] = useState<string | null>(null);
  const [gcCourses, setGcCourses] = useState<ClassroomCourse[]>([]);
  const [gcSelectedCourseId, setGcSelectedCourseId] = useState('');
  const [gcInvites, setGcInvites] = useState<ClassroomInvitation[]>([]);
  const [gcWork, setGcWork] = useState<ClassroomCourseWork[]>([]);
  const [gcAnnouncements, setGcAnnouncements] = useState<ClassroomAnnouncement[]>([]);
  const [showJoinByCode, setShowJoinByCode] = useState(false);
  const [joinCourseId, setJoinCourseId] = useState('');
  const [joinCode, setJoinCode] = useState('');

  // Meet code lookup & copy feedback
  const [copiedCode, setCopiedCode] = useState(false);
  const [meetLookupInput, setMeetLookupInput] = useState('');
  const [lookupResult, setLookupResult] = useState<MeetSpace | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  useEffect(() => {
    const unsub = initClassroomAuth(
      (_user, token) => setGcToken(token),
      () => setGcToken(null)
    );
    return unsub;
  }, []);

  const refreshGoogleClassroom = async (token: string) => {
    setGcLoading(true);
    setGcError(null);
    try {
      const [courses, invites] = await Promise.all([
        listClassroomCourses(token),
        listMyClassroomInvitations(token).catch(() => []),
      ]);
      setGcCourses(courses);
      setGcInvites(invites.filter((i) => i.role === 'STUDENT'));
      if (courses.length > 0 && !courses.some((c) => c.id === gcSelectedCourseId)) {
        setGcSelectedCourseId(courses[0].id);
      }
    } catch (err) {
      setGcError(
        err instanceof Error ? err.message : 'تعذر تحميل صفوف Google Classroom.'
      );
    } finally {
      setGcLoading(false);
    }
  };

  useEffect(() => {
    if (gcToken) {
      void refreshGoogleClassroom(gcToken);
    }
  }, [gcToken]);

  useEffect(() => {
    if (!gcToken || !gcSelectedCourseId) return;
    Promise.all([
      listCourseWork(gcToken, gcSelectedCourseId).catch(() => []),
      listCourseAnnouncements(gcToken, gcSelectedCourseId).catch(() => []),
    ]).then(([work, ann]) => {
      setGcWork(work);
      setGcAnnouncements(ann);
    });
  }, [gcToken, gcSelectedCourseId]);

  const handleGoogleSignIn = async () => {
    setGcLoggingIn(true);
    setGcError(null);
    try {
      const res = await signInWithGoogleClassroom();
      if (res) {
        setGcToken(res.accessToken);
      }
    } catch (err) {
      setGcError(
        err instanceof Error ? err.message : 'تعذر تسجيل الدخول بحساب Google.'
      );
    } finally {
      setGcLoggingIn(false);
    }
  };

  const handleAcceptGcInvite = async (invitationId: string) => {
    if (!gcToken) return;
    setGcLoading(true);
    setGcError(null);
    setGcNotice(null);
    try {
      await acceptClassroomInvitation(gcToken, invitationId);
      playSuccessChime();
      setGcNotice('تم قبول الدعوة والانضمام إلى الصف بنجاح!');
      await refreshGoogleClassroom(gcToken);
    } catch (err) {
      setGcError(err instanceof Error ? err.message : 'تعذر قبول الدعوة.');
    } finally {
      setGcLoading(false);
    }
  };

  const handleJoinGcByCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!gcToken || !joinCourseId.trim() || !joinCode.trim()) return;
    setGcLoading(true);
    setGcError(null);
    setGcNotice(null);
    try {
      await joinCourseWithCode(gcToken, joinCourseId, joinCode);
      playSuccessChime();
      setGcNotice('تم الانضمام إلى الصف في Google Classroom بنجاح!');
      setJoinCourseId('');
      setJoinCode('');
      setShowJoinByCode(false);
      await refreshGoogleClassroom(gcToken);
    } catch (err) {
      setGcError(
        err instanceof Error
          ? err.message
          : 'تعذر الانضمام — تأكد من معرّف الصف ورمز الانضمام.'
      );
    } finally {
      setGcLoading(false);
    }
  };

  const handleLookupOrPrepareMeet = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    const code = extractMeetCode(meetLookupInput);
    if (!code) {
      setLookupError('يرجى كتابة رمز اجتماع Google Meet (مثال: abc-mnop-xyz).');
      return;
    }
    if (gcToken) {
      setLookupLoading(true);
      try {
        const space = await getMeetSpace(gcToken, code);
        setLookupResult(space);
        playSuccessChime();
        return;
      } catch {
        // Fallback to direct Meet URL if user does not own or cannot query space metadata
      } finally {
        setLookupLoading(false);
      }
    }
    setLookupResult({
      name: `spaces/${code}`,
      meetingCode: code,
      meetingUri: `https://meet.google.com/${encodeURIComponent(code)}`,
    });
    playTapChime();
  };

  const letterInfo =
    ARABIC_ALPHABET.find((a) => a.letter === meetSession?.targetLetter) ??
    ARABIC_ALPHABET[0];

  return (
    <div className="space-y-6">
      {/* SECTION 1: Google Meet Live Card */}
      {meetSession?.isActive && meetSession.meetingUri ? (
        <section className="rounded-[30px] bg-gradient-to-b from-teal-50 via-white to-sky-50 border-2 border-teal-400 p-6 sm:p-8 space-y-6 shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-3xl bg-teal-600 text-white flex items-center justify-center shadow-md shrink-0">
                <GoogleMeetIcon className="w-9 h-9" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>لقاء Google Meet مباشر الآن!</span>
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5">
                  {meetSession.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                speakArabic(
                  `مرحباً يا ${studentName}، حان موعد لقاء جوجل ميت مع المعلمة لحرف ${letterInfo.name}`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-teal-200 text-teal-900 text-xs font-extrabold cursor-pointer hover:bg-teal-50"
            >
              <Volume2 className="w-4 h-4 text-teal-700" />
              <span>استمع للرسالة</span>
            </button>
          </div>

          <p className="text-sm sm:text-base text-slate-700 leading-relaxed bg-white/90 rounded-2xl border border-teal-100 p-4">
            {meetSession.note}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-teal-200/80 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 text-xs font-bold">
                <span>حرف اللقاء:</span>
                <span className="w-8 h-8 rounded-lg bg-white border border-indigo-200 flex items-center justify-center font-display text-lg font-extrabold text-indigo-700">
                  {letterInfo.letter}
                </span>
                <span>({letterInfo.name})</span>
              </div>

              {meetSession.meetingCode && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 text-xs font-bold">
                  <span>رمز الاجتماع:</span>
                  <span className="font-mono text-sm font-extrabold" dir="ltr">
                    {meetSession.meetingCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard
                        ?.writeText(meetSession.meetingCode)
                        .then(() => {
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 2000);
                        });
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-teal-200 text-teal-800 text-[11px] font-extrabold cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedCode ? 'تم النسخ!' : 'نسخ'}</span>
                  </button>
                </div>
              )}
            </div>

            <a
              href={meetSession.meetingUri}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playSuccessChime()}
              className="w-full sm:w-auto min-w-[230px] py-3.5 px-7 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-display text-lg font-extrabold shadow-lg inline-flex items-center justify-center gap-2.5 transition-colors"
            >
              <GoogleMeetIcon className="w-6 h-6" />
              <span>دخول Google Meet الآن</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onPracticeWriting(letterInfo.letter)}
              className="py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <PenTool className="w-4 h-4" />
              <span>تدرّب على كتابة حرف {letterInfo.letter}</span>
            </button>

            <button
              type="button"
              onClick={() => onPracticeColoring(letterInfo.letter)}
              className="py-3 px-4 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <Palette className="w-4 h-4" />
              <span>لوّن حرف {letterInfo.letter} الآن</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-white rounded-[28px] border border-teal-200/80 p-7 sm:p-9 text-center space-y-5 shadow-xs">
          <div className="w-20 h-20 rounded-3xl bg-teal-50 border-2 border-teal-200 flex items-center justify-center mx-auto text-teal-700">
            <GoogleMeetIcon className="w-10 h-10" />
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              Google Meet · اللقاء المباشر مع المعلمة
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              عندما تفتح المعلمة اجتماع Google Meet وترسل الرابط للطلاب، سيظهر لك زر الدخول المباشر هنا فوراً!
            </p>
          </div>

          {/* Join by Meet code input */}
          <form
            onSubmit={handleLookupOrPrepareMeet}
            className="max-w-lg mx-auto rounded-2xl bg-teal-50/70 border border-teal-200 p-4 space-y-2.5 text-right"
          >
            <label
              htmlFor="student-meet-code-input"
              className="block text-xs font-extrabold text-teal-950"
            >
              هل لديك رمز أو رابط اجتماع Google Meet من المعلمة؟
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="student-meet-code-input"
                type="text"
                dir="ltr"
                value={meetLookupInput}
                onChange={(e) => {
                  setMeetLookupInput(e.target.value);
                  setLookupError(null);
                }}
                placeholder="abc-mnop-xyz أو https://meet.google.com/..."
                className="flex-1 px-3 py-2 rounded-xl border border-teal-200 bg-white text-xs font-bold text-left"
              />
              <button
                type="submit"
                disabled={lookupLoading || !meetLookupInput.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{lookupLoading ? 'جاري التحقق...' : 'فتح الاجتماع'}</span>
              </button>
            </div>

            {lookupError && (
              <p className="text-xs font-bold text-rose-700">{lookupError}</p>
            )}

            {lookupResult && (
              <div className="mt-2 rounded-xl bg-white border border-teal-200 p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800" dir="ltr">
                  {lookupResult.meetingUri}
                </span>
                <a
                  href={lookupResult.meetingUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold"
                >
                  <GoogleMeetIcon className="w-4 h-4" />
                  <span>دخول Google Meet</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </form>

          <div>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>يتم تحديث حالة الاجتماع تلقائياً فور مشاركة المعلمة للرابط!</span>
            </span>
          </div>
        </section>
      )}

      {/* SECTION 2: Google Classroom for Students */}
      <section className="bg-white rounded-[28px] border border-emerald-200/80 p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Google Classroom للطلاب
              </h3>
              <p className="text-xs text-slate-500">
                اقبل دعوات المعلمة أو استعرض واجبات وإعلانات صفك في Google Classroom
              </p>
            </div>
          </div>

          {!gcToken ? (
            <button
              type="button"
              disabled={gcLoggingIn}
              onClick={() => void handleGoogleSignIn()}
              className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 shadow-xs text-slate-800 font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{gcLoggingIn ? 'جاري الدخول...' : 'Sign in with Google'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshGoogleClassroom(gcToken)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                aria-label="تحديث Google Classroom"
              >
                <RefreshCw className={`w-4 h-4 ${gcLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setShowJoinByCode((p) => !p)}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-extrabold cursor-pointer"
              >
                {showJoinByCode ? 'إغلاق' : 'انضمام برمز الصف'}
              </button>
              <button
                type="button"
                onClick={() => {
                  void signOutGoogleClassroom().then(() => {
                    setGcToken(null);
                    setGcCourses([]);
                    setGcInvites([]);
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
              >
                خروج
              </button>
            </div>
          )}
        </div>

        {gcError && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{gcError}</span>
          </div>
        )}

        {gcNotice && (
          <div
            role="status"
            className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{gcNotice}</span>
          </div>
        )}

        {gcToken && showJoinByCode && (
          <form
            onSubmit={handleJoinGcByCode}
            className="rounded-2xl bg-sky-50/70 border border-sky-200 p-4 space-y-2.5"
          >
            <p className="text-xs font-extrabold text-sky-950">
              أدخل معرّف الصف ورمز الانضمام الذي أرسلته المعلمة:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={joinCourseId}
                onChange={(e) => setJoinCourseId(e.target.value)}
                placeholder="معرّف الصف"
                dir="ltr"
                className="px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs font-bold"
              />
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="رمز الانضمام (Code)"
                dir="ltr"
                className="px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs font-bold"
              />
              <button
                type="submit"
                disabled={gcLoading || !joinCourseId.trim() || !joinCode.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
              >
                أقبل والانضمام الآن
              </button>
            </div>
          </form>
        )}

        {gcToken && gcInvites.length > 0 && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5">
            <p className="text-xs font-extrabold text-emerald-950">
              لديك دعوات انضمام في Google Classroom ({gcInvites.length}):
            </p>
            <div className="space-y-2">
              {gcInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 bg-white rounded-xl border border-emerald-200 px-3.5 py-2.5"
                >
                  <span className="text-xs font-bold text-slate-800">
                    دعوة إلى صف رقم <span className="font-mono">{inv.courseId}</span>
                  </span>
                  <button
                    type="button"
                    disabled={gcLoading}
                    onClick={() => void handleAcceptGcInvite(inv.id)}
                    className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    أقبل
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {gcToken && gcCourses.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                صفوفك ({gcCourses.length}):
              </span>
              <select
                value={gcSelectedCourseId}
                onChange={(e) => setGcSelectedCourseId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900"
              >
                {gcCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.section ? `(${c.section})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                  <ClipboardList className="w-4 h-4 text-indigo-600" />
                  <span>واجبات الصف ({gcWork.length})</span>
                </div>
                {gcWork.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد واجبات منشورة بعد.</p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-700">
                    {gcWork.map((w) => (
                      <li key={w.id} className="truncate font-bold">
                        · {w.title}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                  <Megaphone className="w-4 h-4 text-amber-600" />
                  <span>إعلانات المعلمة ({gcAnnouncements.length})</span>
                </div>
                {gcAnnouncements.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد إعلانات بعد.</p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-700">
                    {gcAnnouncements.map((a) => (
                      <li key={a.id} className="leading-relaxed">
                        · {a.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
