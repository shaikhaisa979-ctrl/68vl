import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  LogOut,
  Megaphone,
  Plus,
  Search,
  Send,
  Sparkles,
  Square,
} from 'lucide-react';
import type { LiveMeetSession } from '../types/curriculum';
import { ARABIC_ALPHABET } from '../utils/arabicAlphabet';
import {
  createMeetSpace,
  extractMeetCode,
  getClassroomAccessToken,
  getMeetSpace,
  initClassroomAuth,
  listClassroomCourses,
  postCourseAnnouncement,
  signInWithGoogleClassroom,
  signOutGoogleClassroom,
  type ClassroomCourse,
  type MeetAccessType,
  type MeetSpace,
} from '../utils/googleClassroom';
import { GoogleMeetIcon } from './GoogleMeetIcon';

interface GoogleMeetPanelProps {
  meetSession: LiveMeetSession;
  onSaveMeetSession: (payload: {
    isActive: boolean;
    title: string;
    targetLetter: string;
    meetingUri: string;
    meetingCode: string;
    spaceName?: string;
    note: string;
  }) => Promise<boolean>;
}

type PendingMeetAction =
  | {
      kind: 'create-space';
      accessType: MeetAccessType;
    }
  | {
      kind: 'share-classroom';
      courseId: string;
      courseName: string;
      text: string;
    };

export function GoogleMeetPanel({ meetSession, onSaveMeetSession }: GoogleMeetPanelProps) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    getClassroomAccessToken()
  );
  const [loggingIn, setLoggingIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savingToStudents, setSavingToStudents] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [accessType, setAccessType] = useState<MeetAccessType>('OPEN');
  const [lookupInput, setLookupInput] = useState('');
  const [createdSpace, setCreatedSpace] = useState<MeetSpace | null>(null);

  // Student broadcast form
  const [title, setTitle] = useState(meetSession.title);
  const [targetLetter, setTargetLetter] = useState(meetSession.targetLetter || 'أ');
  const [meetingUri, setMeetingUri] = useState(meetSession.meetingUri || '');
  const [meetingCode, setMeetingCode] = useState(meetSession.meetingCode || '');
  const [spaceName, setSpaceName] = useState(meetSession.spaceName || '');
  const [note, setNote] = useState(meetSession.note);

  // Classroom quick-share
  const [courses, setCourses] = useState<ClassroomCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');

  // Mandatory explicit confirmation dialog before Google Workspace mutations
  const [pendingAction, setPendingAction] = useState<PendingMeetAction | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    setTitle(meetSession.title);
    setTargetLetter(meetSession.targetLetter || 'أ');
    setMeetingUri(meetSession.meetingUri || '');
    setMeetingCode(meetSession.meetingCode || '');
    setSpaceName(meetSession.spaceName || '');
    setNote(meetSession.note);
  }, [meetSession]);

  useEffect(() => {
    const unsub = initClassroomAuth(
      (signedUser, token) => {
        setUser(signedUser);
        setAccessToken(token);
      },
      () => {
        setAccessToken(null);
      }
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!accessToken) {
      setCourses([]);
      return;
    }
    listClassroomCourses(accessToken)
      .then((list) => {
        setCourses(list);
        if (list.length > 0 && !list.some((c) => c.id === selectedCourseId)) {
          setSelectedCourseId(list[0].id);
        }
      })
      .catch(() => {});
  }, [accessToken]);

  const handleGoogleSignIn = async () => {
    setLoggingIn(true);
    setError(null);
    try {
      const res = await signInWithGoogleClassroom();
      if (res) {
        setUser(res.user);
        setAccessToken(res.accessToken);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'تعذر تسجيل الدخول بحساب Google، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleClassroom();
    setUser(null);
    setAccessToken(null);
    setCourses([]);
  };

  const handleConfirmAction = async () => {
    if (!pendingAction || !accessToken) return;
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (pendingAction.kind === 'create-space') {
        const space = await createMeetSpace(accessToken, pendingAction.accessType);
        setCreatedSpace(space);
        setMeetingUri(space.meetingUri);
        setMeetingCode(space.meetingCode);
        setSpaceName(space.name);
        setSuccessMsg(
          `تم إنشاء غرفة Google Meet بنجاح! الرمز: ${space.meetingCode} — يمكنكِ الآن إرسالها للطلاب.`
        );
      } else if (pendingAction.kind === 'share-classroom') {
        await postCourseAnnouncement(accessToken, pendingAction.courseId, pendingAction.text);
        setSuccessMsg(
          `تم نشر رابط اجتماع Google Meet في فصل «${pendingAction.courseName}» على Google Classroom.`
        );
      }
      setPendingAction(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'تعذر تنفيذ الطلب عبر Google Meet — قد يتطلب الأمر إعادة تسجيل الدخول لمنح صلاحية Meet.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLookupSpace = async () => {
    if (!accessToken || !lookupInput.trim()) return;
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const space = await getMeetSpace(accessToken, lookupInput.trim());
      setCreatedSpace(space);
      setMeetingUri(space.meetingUri);
      setMeetingCode(space.meetingCode);
      setSpaceName(space.name);
      setSuccessMsg(`تم العثور على غرفة Google Meet: ${space.meetingCode}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر العثور على اجتماع Google Meet بهذا الرمز.'
      );
    } finally {
      setBusy(false);
    }
  };

  const normalizedUri = (() => {
    const trimmed = meetingUri.trim();
    if (trimmed) return trimmed;
    const code = extractMeetCode(meetingCode);
    return code ? `https://meet.google.com/${code}` : '';
  })();

  const normalizedCode = meetingCode.trim() || extractMeetCode(normalizedUri);

  const handlePublishToStudents = async (isActive: boolean) => {
    setError(null);
    setSuccessMsg(null);
    if (isActive && !normalizedUri) {
      setError('يرجى إنشاء غرفة Google Meet أو إدخال رابط الاجتماع قبل مشاركته مع الطلاب.');
      return;
    }
    setSavingToStudents(true);
    try {
      const ok = await onSaveMeetSession({
        isActive,
        title: title.trim() || 'لقاء Google Meet التفاعلي',
        targetLetter,
        meetingUri: normalizedUri,
        meetingCode: normalizedCode,
        spaceName: spaceName || undefined,
        note:
          note.trim() ||
          'أهلاً بأبطال براعم المستقبل! اضغطوا على زر الدخول للانضمام إلى اجتماع Google Meet مع المعلمة.',
      });
      if (ok) {
        setSuccessMsg(
          isActive
            ? 'تم إرسال رابط Google Meet إلى شاشة جميع الطلاب فوراً!'
            : 'تم إيقاف مشاركة اجتماع Google Meet من شاشة الطلاب.'
        );
      }
    } finally {
      setSavingToStudents(false);
    }
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  return (
    <section className="space-y-6">
      {/* Header & Google Sign-In Bar */}
      <div className="bg-white rounded-3xl border border-stone-200/80 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-teal-100 text-teal-800 flex items-center justify-center shrink-0">
            <GoogleMeetIcon className="w-7 h-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-extrabold text-stone-900">
                Google Meet · اللقاء المباشر
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                  meetSession.isActive
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    meetSession.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'
                  }`}
                />
                <span>{meetSession.isActive ? 'متاح للطلاب الآن' : 'غير مشارك حالياً'}</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              أنشئي غرفة اجتماع Google Meet بضغطة زر وشاركي رابطها مباشرة على شاشة الطلاب وفي Google Classroom.
            </p>
          </div>
        </div>

        {!accessToken ? (
          <button
            type="button"
            disabled={loggingIn}
            onClick={() => void handleGoogleSignIn()}
            className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 shadow-xs text-stone-800 font-bold text-sm cursor-pointer disabled:opacity-60 shrink-0"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            <span>{loggingIn ? 'جاري تسجيل الدخول...' : 'Sign in with Google'}</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 px-3 py-1.5 rounded-xl">
              متصل: {user?.displayName || user?.email || 'حساب المعلمة'}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm font-bold flex items-center gap-2"
        >
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-bold flex items-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Create / Inspect Google Meet Space */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-3xl border border-stone-200/80 p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <GoogleMeetIcon className="w-5 h-5 text-teal-700" />
                <h3 className="font-display text-lg font-extrabold text-stone-900">
                  إنشاء غرفة Google Meet
                </h3>
              </div>
              {createdSpace && (
                <span className="text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-xl">
                  غرفة جاهزة
                </span>
              )}
            </div>

            {accessToken ? (
              <div className="rounded-2xl bg-teal-50/70 border border-teal-200 p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor="meet-access-type"
                      className="block text-xs font-extrabold text-teal-950 mb-1"
                    >
                      صلاحية الدخول إلى الاجتماع
                    </label>
                    <select
                      id="meet-access-type"
                      value={accessType}
                      onChange={(e) => setAccessType(e.target.value as MeetAccessType)}
                      className="w-full px-3 py-2.5 rounded-xl border border-teal-200 bg-white text-xs sm:text-sm font-bold text-stone-900"
                    >
                      <option value="OPEN">مفتوح للطلاب بالرابط (OPEN)</option>
                      <option value="TRUSTED">الأشخاص الموثوقون والمؤسسة (TRUSTED)</option>
                      <option value="RESTRICTED">يتطلب إذن المعلمة عند الدخول (RESTRICTED)</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPendingAction({ kind: 'create-space', accessType })}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-display text-sm font-extrabold shadow-xs cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إنشاء اجتماع Google Meet جديد</span>
                  </button>
                </div>

                {/* Lookup existing Meet code */}
                <div className="pt-3 border-t border-teal-200/70 space-y-2">
                  <label
                    htmlFor="meet-lookup-code"
                    className="block text-xs font-bold text-teal-900"
                  >
                    أو البحث عن اجتماع قائم برمز Meet أو رابطه:
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="meet-lookup-code"
                      type="text"
                      value={lookupInput}
                      onChange={(e) => setLookupInput(e.target.value)}
                      placeholder="abc-mnop-xyz أو https://meet.google.com/..."
                      dir="ltr"
                      className="flex-1 px-3 py-2 rounded-xl border border-teal-200 bg-white text-xs font-bold text-left"
                    />
                    <button
                      type="button"
                      disabled={busy || !lookupInput.trim()}
                      onClick={() => void handleLookupSpace()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-teal-100 border border-teal-300 text-teal-900 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>استرجاع بيانات الاجتماع</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-stone-700 leading-relaxed">
                  سجّلي الدخول بحساب Google أعلاه لإنشاء غرف Google Meet تلقائياً بضغطة زر، أو ألصقي رابط اجتماعك الحالي في الحقول أدناه.
                </p>
                <button
                  type="button"
                  disabled={loggingIn}
                  onClick={() => void handleGoogleSignIn()}
                  className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer shrink-0"
                >
                  ربط Google Meet الآن
                </button>
              </div>
            )}

            {/* Meeting URI & Code Fields + Copy & Launch */}
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    رابط Google Meet
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={meetingUri}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMeetingUri(val);
                      const extracted = extractMeetCode(val);
                      if (extracted) setMeetingCode(extracted);
                    }}
                    placeholder="https://meet.google.com/abc-mnop-xyz"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs sm:text-sm font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    رمز الاجتماع
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={meetingCode}
                    onChange={(e) => setMeetingCode(e.target.value)}
                    placeholder="abc-mnop-xyz"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs sm:text-sm font-mono font-bold text-left"
                  />
                </div>
              </div>

              {normalizedUri && (
                <div className="rounded-2xl bg-sky-50/80 border border-sky-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-extrabold text-sky-950 truncate" dir="ltr">
                      {normalizedUri}
                    </p>
                    {normalizedCode && (
                      <p className="text-[11px] font-bold text-sky-800">
                        رمز الدخول:{' '}
                        <span className="font-mono tracking-wide">{normalizedCode}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(normalizedUri).then(() => {
                          setCopiedUri(true);
                          setTimeout(() => setCopiedUri(false), 2000);
                        });
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-sky-200 text-sky-900 text-xs font-bold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedUri ? 'تم النسخ!' : 'نسخ الرابط'}</span>
                    </button>

                    {normalizedCode && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(normalizedCode).then(() => {
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 2000);
                          });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-sky-200 text-sky-900 text-xs font-bold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedCode ? 'تم النسخ!' : 'نسخ الرمز'}</span>
                      </button>
                    )}

                    <a
                      href={normalizedUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold shadow-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>فتح Google Meet</span>
                    </a>
                  </div>
                </div>
              )}

              {/* Optional Share to Google Classroom Course */}
              {accessToken && courses.length > 0 && normalizedUri && (
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1">
                    <Megaphone className="w-4 h-4 text-emerald-700 shrink-0" />
                    <select
                      value={selectedCourseId}
                      onChange={(e) => setSelectedCourseId(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold text-stone-900"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.section ? `(${c.section})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={!selectedCourse}
                    onClick={() => {
                      if (!selectedCourse) return;
                      setPendingAction({
                        kind: 'share-classroom',
                        courseId: selectedCourse.id,
                        courseName: selectedCourse.name,
                        text: `ندعوكم لحضور لقاء Google Meet المباشر (${title.trim() || 'حصة الحروف'}):\n${normalizedUri}${normalizedCode ? `\nرمز الاجتماع: ${normalizedCode}` : ''}`,
                      });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    <span>نشر الرابط في Google Classroom</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Broadcast Active Google Meet to Students */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-stone-200/80 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <h3 className="font-display text-lg font-extrabold text-stone-900">
              مشاركة الاجتماع مع الطلاب
            </h3>
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            عند مشاركة الاجتماع، سيظهر رابط الدخول المباشر لـ Google Meet على شاشة جميع الطلاب الثمانية فوراً.
          </p>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              عنوان اللقاء
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              placeholder="مثال: لقاء Google Meet لحرف الألف"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              حرف الدرس المرافق
            </label>
            <select
              value={targetLetter}
              onChange={(e) => setTargetLetter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold"
            >
              {ARABIC_ALPHABET.map((item) => (
                <option key={item.letter} value={item.letter}>
                  {item.letter} — حرف {item.name} ({item.word})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              رسالة المعلمة للطلاب
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={220}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm"
            />
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={savingToStudents || !normalizedUri}
              onClick={() => void handlePublishToStudents(true)}
              className="w-full py-3.5 px-4 rounded-2xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <Send className="w-4 h-4" />
              <span>
                {savingToStudents
                  ? 'جاري الإرسال للطلاب...'
                  : meetSession.isActive
                    ? 'تحديث رابط Google Meet للطلاب'
                    : 'إرسال رابط Google Meet للطلاب الآن'}
              </span>
            </button>

            {meetSession.isActive && (
              <button
                type="button"
                disabled={savingToStudents}
                onClick={() => void handlePublishToStudents(false)}
                className="w-full py-2.5 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-display text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-rose-600 text-rose-600" />
                <span>إيقاف مشاركة الاجتماع من شاشة الطلاب</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mandatory Explicit Confirmation Dialog Before Google Workspace Mutation */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد تنفيذ إجراء Google Meet"
        >
          <div className="bg-white w-full max-w-md rounded-3xl border border-stone-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-800">
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
              <h3 className="font-display text-lg font-extrabold text-stone-900">
                {pendingAction.kind === 'create-space'
                  ? 'تأكيد إنشاء غرفة Google Meet'
                  : 'تأكيد نشر رابط Meet في Google Classroom'}
              </h3>
            </div>

            <p className="text-sm text-stone-700 leading-relaxed">
              {pendingAction.kind === 'create-space'
                ? 'هل تريدين إنشاء غرفة اجتماع جديدة عبر حسابك في Google Meet بصلاحية الدخول المحددة؟'
                : `هل تريدين نشر رابط اجتماع Google Meet كإعلان للطلاب في فصل «${pendingAction.courseName}»؟`}
            </p>

            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3 text-xs text-stone-700 leading-relaxed whitespace-pre-line">
              {pendingAction.kind === 'create-space'
                ? `نوع الوصول: ${pendingAction.accessType}`
                : pendingAction.text}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmAction()}
                className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
              >
                {busy ? 'جاري التنفيذ...' : 'تأكيد ومتابعة'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
