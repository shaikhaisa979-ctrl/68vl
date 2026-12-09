import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  UserRound,
  XCircle,
} from 'lucide-react';
import {
  AVATAR_OPTIONS,
  getDefaultCustomization,
  getDefaultShapeColor,
} from '../utils/arabicAlphabet';
import type { AvatarCustomization, AvatarId, StudentProfile } from '../types/curriculum';
import { AvatarArt } from './AvatarArt';
import { AvatarCustomizer } from './AvatarCustomizer';
import { AppLogo, SkyHeaderBackdrop } from './SkyHeaderBackdrop';
import { resizeAvatarImage } from '../utils/imageUpload';
import {
  clearLastStudentPreview,
  loadLastStudentPreview,
  saveLastStudentPreview,
  type RememberedStudentPreview,
} from '../utils/studentHintStorage';
import {
  playGentleRetry,
  playSuccessChime,
  playTapChime,
  speakArabic,
} from '../utils/soundFx';

interface StudentLoginViewProps {
  onLoginSuccess: (token: string, student: StudentProfile) => void;
  onOpenTeacherPortal: () => void;
}

type LoginPhase = 'role' | 'pin' | 'first-time' | 'returning';

export function StudentLoginView({
  onLoginSuccess,
  onOpenTeacherPortal,
}: StudentLoginViewProps) {
  const [initialRemembered] = useState<RememberedStudentPreview | null>(() =>
    loadLastStudentPreview()
  );
  const [phase, setPhase] = useState<LoginPhase>('role');
  const [studentMode, setStudentMode] = useState<'new' | 'returning'>('new');
  const [pin, setPin] = useState('');
  const [returningPreview, setReturningPreview] = useState<RememberedStudentPreview | null>(
    initialRemembered
  );
  const [pinCheckStatus, setPinCheckStatus] = useState<{
    kind: 'valid' | 'wrong';
    message: string;
  } | null>(null);

  // First-time setup state
  const [name, setName] = useState('');
  const [avatarId, setAvatarId] = useState<AvatarId>('star');
  const [customByAvatar, setCustomByAvatar] = useState<
    Partial<Record<AvatarId, AvatarCustomization>>
  >(() => ({
    girl: getDefaultCustomization('girl'),
    boy: getDefaultCustomization('boy'),
  }));
  const [customPhotoDataUrl, setCustomPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoLoading, setPhotoLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Refresh remembered student's latest avatar/photo from server (never exposes PIN)
  useEffect(() => {
    if (!initialRemembered?.name) return;
    let cancelled = false;
    fetch('/api/student/check-returning-name', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: initialRemembered.name }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.exists || !data.studentPreview) {
          clearLastStudentPreview();
          setReturningPreview(null);
          setPhase((prev) => (prev === 'role' ? 'role' : 'pin'));
          setPin('');
        } else {
          setReturningPreview(data.studentPreview);
          saveLastStudentPreview(data.studentPreview);
        }
      })
      .catch(() => {
        // Keep cached preview on temporary network failure
      });
    return () => {
      cancelled = true;
    };
  }, [initialRemembered]);

  const getCustomizationFor = (id: AvatarId): AvatarCustomization => {
    if (customByAvatar[id]) return customByAvatar[id]!;
    if (id === 'girl' || id === 'boy') return getDefaultCustomization(id);
    return { primaryColor: getDefaultShapeColor(id) };
  };

  const handleLookupPin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPinCheckStatus(null);

    const trimmedPin = pin.trim();
    if (!trimmedPin) {
      playGentleRetry();
      const msg = 'من فضلك أدخل الرقم السري الخاص بك.';
      setPinCheckStatus({ kind: 'wrong', message: msg });
      setError(msg);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/student/lookup-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: trimmedPin, studentMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        playGentleRetry();
        speakArabic(data.errorCode === 'PIN_ALREADY_TAKEN' ? 'الرقم مكرر' : 'الرمز خاطئ');
        const msg = data.error || 'الرمز خاطئ! تأكد من الرقم السري وحاول مجدداً.';
        setPinCheckStatus({ kind: 'wrong', message: msg });
        setError(msg);
        return;
      }

      playSuccessChime();
      if (data.isFirstTime) {
        setPinCheckStatus({
          kind: 'valid',
          message: 'الرمز صحيح! جهّز اسمك وشخصيتك لأول مرة.',
        });
        setReturningPreview(null);
        setPhase('first-time');
      } else {
        setPinCheckStatus({
          kind: 'valid',
          message: `الرمز صحيح! أهلاً بعودتك يا ${data.studentPreview?.name ?? ''}.`,
        });
        setReturningPreview(data.studentPreview ?? null);
        setPhase('returning');
      }
    } catch {
      setError('حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setPhotoLoading(true);
    try {
      const dataUrl = await resizeAvatarImage(file);
      playTapChime();
      setCustomPhotoDataUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تجهيز الصورة المختارة.');
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleFirstTimeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      playGentleRetry();
      setError('من فضلك اكتب اسمك الجميل في خانة "ما هو اسمك؟" لنرحب بك!');
      return;
    }

    setLoading(true);
    try {
      const selectedCustomization = getCustomizationFor(avatarId);
      const res = await fetch('/api/student/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: pin.trim(),
          name: name.trim(),
          avatarId,
          avatarCustomization: selectedCustomization,
          customPhotoDataUrl: customPhotoDataUrl ?? undefined,
          isNewStudent: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        playGentleRetry();
        if (data.errorCode === 'PIN_ALREADY_TAKEN') {
          setPhase('pin');
          setStudentMode('new');
          setPinCheckStatus({ kind: 'wrong', message: data.error });
        }
        setError(data.error || 'تعذر تسجيل الدخول، حاول مجدداً.');
        return;
      }
      playSuccessChime();
      speakArabic(`أهلاً بك يا ${data.student.name}`);
      onLoginSuccess(data.token, data.student);
    } catch {
      setError('حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  const handleReturningSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPinCheckStatus(null);

    const trimmedPin = pin.trim();
    if (!trimmedPin) {
      playGentleRetry();
      const msg = 'من فضلك أدخل رقمك السري المعتاد للدخول.';
      setPinCheckStatus({ kind: 'wrong', message: msg });
      setError(msg);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/student/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: trimmedPin,
          expectedStudentName: returningPreview?.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        playGentleRetry();
        speakArabic('الرمز خاطئ');
        if (data.errorCode === 'PROFILE_RESET') {
          clearLastStudentPreview();
          setReturningPreview(null);
          setPhase('pin');
          setPin('');
        }
        const msg =
          data.error || 'الرمز خاطئ! تأكد من إدخال الرمز الصحيح الذي حصلت عليه من معلمتك.';
        setPinCheckStatus({ kind: 'wrong', message: msg });
        setError(msg);
        return;
      }
      playSuccessChime();
      setPinCheckStatus({
        kind: 'valid',
        message: 'الرمز صحيح! جاري فتح عالمك...',
      });
      speakArabic(`أهلاً بعودتك يا ${data.student.name}`);
      onLoginSuccess(data.token, data.student);
    } catch {
      setError('حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  const resetToPinStep = (clearRemembered = false, nextMode: 'new' | 'returning' = 'new') => {
    playTapChime();
    if (clearRemembered) {
      clearLastStudentPreview();
    }
    setStudentMode(nextMode);
    setPhase('pin');
    setPin('');
    setReturningPreview(null);
    setPinCheckStatus(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#EFF4FF] flex flex-col">
      <SkyHeaderBackdrop>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-14">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <AppLogo size="sm" />
              <span className="font-display text-xl sm:text-2xl font-extrabold whitespace-nowrap">
                براعم المستقبل
              </span>
            </div>
            {phase !== 'role' && (
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  setPhase('role');
                  setError(null);
                  setPinCheckStatus(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-xs text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
                <span>تغيير الدور (معلم / طالب)</span>
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <AppLogo size="lg" />
            <div className="text-center sm:text-right space-y-1.5">
              <p className="text-xs font-bold text-indigo-100">
                روضة اللغة العربية · ٢٨ حرفاً (أ إلى ي)
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold leading-snug">
                أهلاً بك في مغامرة الحروف!
              </h1>
              <p className="text-sm text-indigo-50 max-w-xl">
                {phase === 'role' &&
                  'قبل إدخال الرقم السري، اختر هل أنت معلم / معلمة أم طالب / طالبة للدخول إلى بوابتك الخاصة.'}
                {phase === 'pin' &&
                  'أدخل رقمك السري أولاً لنفتح لك ملفك الخاص أو نجهّز شخصيتك لأول مرة.'}
                {phase === 'first-time' &&
                  'أهلاً بك معنا لأول مرة! اكتب اسمك واختر شخصيتك أو أضف صورتك لتبدأ الرحلة.'}
                {phase === 'returning' &&
                  'مرحباً بعودتك! أدخل الرقم السري الذي حصلت عليه من معلمتك للدخول إلى عالمك.'}
              </p>
            </div>
          </div>
        </div>
      </SkyHeaderBackdrop>

      <main className="relative z-20 -mt-8 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pb-10">
        {/* PHASE 0: Choose Role (Teacher vs Student) */}
        {phase === 'role' && (
          <div className="max-w-2xl mx-auto bg-white rounded-[32px] border border-indigo-100 shadow-lg p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-1.5">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                من أنت؟ اختر للمتابعة
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                اختر بوابتك أولاً لإدخال الرمز الخاص بك
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  speakArabic('أهلاً بك يا بطل، أدخل رقمك السري');
                  setError(null);
                  setPinCheckStatus(null);
                  setPhase(returningPreview ? 'returning' : 'pin');
                }}
                className="group flex flex-col items-center justify-between gap-3 rounded-[28px] border-2 border-sky-200 hover:border-indigo-500 bg-gradient-to-b from-sky-50 to-white p-6 text-center shadow-xs hover:shadow-md transition-all cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-100 text-indigo-700 mx-auto flex items-center justify-center group-hover:scale-105 transition-transform">
                    <GraduationCap className="w-9 h-9" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-extrabold text-slate-900">
                      طالب / طالبة
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      أدخل رقمك السري الخاص للدخول إلى الحروف والألعاب والفيديوهات
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 text-white font-display text-xs font-extrabold">
                  <span>دخول الطلاب</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  onOpenTeacherPortal();
                }}
                className="group flex flex-col items-center justify-between gap-3 rounded-[28px] border-2 border-emerald-200 hover:border-emerald-600 bg-gradient-to-b from-emerald-50 to-white p-6 text-center shadow-xs hover:shadow-md transition-all cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center group-hover:scale-105 transition-transform">
                    <ShieldCheck className="w-9 h-9" />
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-slate-900">
                    معلم / معلمة
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-700 text-white font-display text-xs font-extrabold">
                  <span>دخول المعلمة</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </div>
        )}

        {/* PHASE 1: Enter PIN */}
        {phase === 'pin' && (
          <div className="max-w-lg mx-auto bg-white rounded-[32px] border border-indigo-100 shadow-lg p-6 sm:p-8">
            <form onSubmit={handleLookupPin} className="space-y-6">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setStudentMode('new');
                    setError(null);
                    setPinCheckStatus(null);
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-3 rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                    studentMode === 'new'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900 shadow-xs'
                      : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-indigo-200'
                  }`}
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>طالب جديد (أول مرة)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setStudentMode('returning');
                    setError(null);
                    setPinCheckStatus(null);
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-3 rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                    studentMode === 'returning'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-xs'
                      : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-emerald-200'
                  }`}
                >
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>لديّ حساب سابق</span>
                </button>
              </div>

              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
                  <KeyRound className="w-8 h-8 text-amber-500" />
                </div>
                <label
                  htmlFor="student-pin-lookup"
                  className="block font-display text-xl sm:text-2xl font-extrabold text-slate-900"
                >
                  {studentMode === 'new' ? 'أدخل رقمك السري الجديد' : 'ما هو الرقم السري لحسابك؟'}
                </label>
                <p className="text-xs sm:text-sm text-slate-500">
                  {studentMode === 'new'
                    ? 'اطلب من معلمتك رقماً سرياً غير مستخدم من قبل (لن يُقبل رقم طالب آخر).'
                    : 'أدخل الرقم السري الخاص بحسابك المسجّل سابقاً للدخول.'}
                </p>
              </div>

              <input
                id="student-pin-lookup"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={pin}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                  setPin(digitsOnly);
                  setError(null);
                  setPinCheckStatus(null);
                }}
                placeholder="أدخل الرقم السري"
                className={`w-full px-4 py-4 rounded-2xl border-2 text-center font-display text-3xl font-extrabold tracking-widest text-slate-900 tabular-nums focus:outline-none transition-colors ${
                  pinCheckStatus?.kind === 'wrong'
                    ? 'border-rose-400 bg-rose-50/50 focus:border-rose-500'
                    : 'border-indigo-100 bg-amber-50/40 focus:border-indigo-500 focus:bg-white'
                }`}
              />

              {(pinCheckStatus || error) && (
                <div
                  role="alert"
                  className={`p-3.5 rounded-2xl border text-sm font-bold flex items-center justify-center gap-2 text-center ${
                    pinCheckStatus?.kind === 'valid'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
                >
                  {pinCheckStatus?.kind === 'valid' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                  <span>{pinCheckStatus?.message || error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-display text-lg font-extrabold flex items-center justify-center gap-3 shadow-sm transition-colors cursor-pointer"
              >
                <span>{loading ? 'جاري التحقق...' : 'متابعة'}</span>
                <ArrowLeft className="w-5 h-5" />
              </button>
            </form>
          </div>
        )}

        {/* PHASE 2A: First-time setup */}
        {phase === 'first-time' && (
          <div className="bg-white rounded-[32px] border border-indigo-100 shadow-lg p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-indigo-100">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>تسجيل لأول مرة</span>
                </span>
                <span className="text-xs font-bold text-slate-500 tabular-nums">
                  الرقم السري: {pin}
                </span>
              </div>

              <button
                type="button"
                onClick={() => resetToPinStep(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>تغيير الرقم السري</span>
              </button>
            </div>

            <form onSubmit={handleFirstTimeSubmit} className="space-y-7">
              <div>
                <label
                  htmlFor="student-name-input"
                  className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-900 mb-2.5"
                >
                  <UserRound className="w-5 h-5 text-indigo-600" />
                  <span>١. ما هو اسمك؟</span>
                </label>
                <input
                  id="student-name-input"
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                  placeholder="اكتب اسمك الجميل هنا (مثال: سلمى أو عمر)"
                  maxLength={40}
                  className="w-full px-4 py-3.5 rounded-2xl border-2 border-indigo-100 bg-[#F8FAFF] text-slate-900 text-base font-medium placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                />
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-display text-lg font-extrabold text-slate-900">
                    ٢. اختر شخصيتك أو أضف صورتك
                  </p>

                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={photoLoading}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs sm:text-sm font-extrabold border border-amber-300 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>
                        {photoLoading
                          ? 'جاري تجهيز الصورة...'
                          : customPhotoDataUrl
                            ? 'تغيير الصورة المرفوعة'
                            : 'إضافة صورة بدل الشخصيات'}
                      </span>
                    </button>

                    {customPhotoDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          playTapChime();
                          setCustomPhotoDataUrl(undefined);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف الصورة</span>
                      </button>
                    )}
                  </div>
                </div>

                {customPhotoDataUrl ? (
                  <div className="rounded-3xl border-2 border-amber-300 bg-amber-50/50 p-5 flex flex-col sm:flex-row items-center gap-4">
                    <AvatarArt
                      avatarId={avatarId}
                      customization={getCustomizationFor(avatarId)}
                      customPhotoUrl={customPhotoDataUrl}
                      size={88}
                    />
                    <div className="text-center sm:text-right space-y-1">
                      <p className="font-display text-base font-extrabold text-slate-900">
                        تم اختيار صورتك الخاصة بنجاح!
                      </p>
                      <p className="text-xs text-slate-600">
                        ستظهر هذه الصورة في حسابك وعند المعلمة. يمكنك اختيار أي شخصية من الأسفل للعودة للشخصيات.
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {AVATAR_OPTIONS.map((option) => {
                    const selected = !customPhotoDataUrl && avatarId === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          playTapChime();
                          setCustomPhotoDataUrl(undefined);
                          setAvatarId(option.id);
                        }}
                        className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border-2 transition-all cursor-pointer min-h-[92px] ${
                          selected
                            ? `${option.bgTint} border-indigo-600 ring-2 ${option.ringColor} scale-[1.03] shadow-sm`
                            : 'bg-[#F8FAFF] border-indigo-100 hover:border-indigo-300 hover:bg-white'
                        }`}
                      >
                        <AvatarArt
                          avatarId={option.id}
                          customization={getCustomizationFor(option.id)}
                          size={48}
                        />
                        <span
                          className={`mt-1.5 text-xs font-bold whitespace-nowrap ${
                            selected ? 'text-slate-900' : 'text-slate-600'
                          }`}
                        >
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!customPhotoDataUrl && (
                  <div className="mt-4">
                    <AvatarCustomizer
                      avatarId={avatarId}
                      value={getCustomizationFor(avatarId)}
                      onChange={(next) => {
                        setCustomByAvatar((prev) => ({ ...prev, [avatarId]: next }));
                      }}
                    />
                  </div>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold flex items-center gap-2"
                >
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-display text-lg font-extrabold flex items-center justify-center gap-3 shadow-sm transition-colors cursor-pointer"
              >
                <span>{loading ? 'جاري حفظ شخصيتك...' : 'حفظ شخصيتي وابدأ التعلم'}</span>
                <ArrowLeft className="w-5 h-5" />
              </button>
            </form>
          </div>
        )}

        {/* PHASE 2B: Returning student (ONLY saved character/photo + usual PIN input — zero editing on login screen) */}
        {phase === 'returning' && returningPreview && (
          <div className="max-w-lg mx-auto bg-white rounded-[32px] border border-indigo-100 shadow-lg p-6 sm:p-8">
            <form onSubmit={handleReturningSubmit} className="space-y-6 text-center">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 text-xs font-extrabold">
                  شخصيتك المحفوظة
                </span>
                <button
                  type="button"
                  onClick={() => resetToPinStep(true, 'new')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>طالب جديد / رقم آخر</span>
                </button>
              </div>

              <div className="flex flex-col items-center gap-3 py-2">
                <div className="w-28 h-28 rounded-full bg-indigo-50/70 border-4 border-indigo-100 flex items-center justify-center shadow-sm">
                  <AvatarArt
                    avatarId={returningPreview.avatarId}
                    customization={returningPreview.avatarCustomization}
                    customPhotoUrl={returningPreview.customPhotoDataUrl}
                    size={96}
                  />
                </div>
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                    أهلاً بعودتك يا {returningPreview.name}!
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    أدخل رقمك السري الذي حصلت عليه من معلمتك للدخول، ويمكنك تعديل شخصيتك من الداخل بعد الدخول.
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-right">
                <label
                  htmlFor="returning-student-pin"
                  className="flex items-center justify-center gap-1.5 text-sm font-extrabold text-slate-700"
                >
                  <KeyRound className="w-4 h-4 text-amber-500" />
                  <span>الرقم السري (من المعلمة)</span>
                </label>
                <input
                  id="returning-student-pin"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  value={pin}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                    setPin(digitsOnly);
                    setError(null);
                    setPinCheckStatus(null);
                  }}
                  placeholder="أدخل رقمك السري"
                  className={`w-full px-4 py-4 rounded-2xl border-2 text-center font-display text-3xl font-extrabold tracking-widest text-slate-900 tabular-nums focus:outline-none transition-colors ${
                    pinCheckStatus?.kind === 'wrong'
                      ? 'border-rose-400 bg-rose-50/50 focus:border-rose-500'
                      : pinCheckStatus?.kind === 'valid'
                        ? 'border-emerald-400 bg-emerald-50/40 focus:border-emerald-500'
                        : 'border-indigo-100 bg-amber-50/40 focus:border-indigo-500 focus:bg-white'
                  }`}
                />
              </div>

              {(pinCheckStatus || error) && (
                <div
                  role="alert"
                  className={`p-3.5 rounded-2xl border text-sm font-bold flex items-center justify-center gap-2 text-center ${
                    pinCheckStatus?.kind === 'valid'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
                >
                  {pinCheckStatus?.kind === 'valid' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                  <span>{pinCheckStatus?.message || error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-display text-lg font-extrabold flex items-center justify-center gap-3 shadow-sm transition-colors cursor-pointer"
              >
                <span>{loading ? 'جاري التحقق والدخول...' : 'دخول إلى عالمي'}</span>
                <ArrowLeft className="w-5 h-5" />
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
