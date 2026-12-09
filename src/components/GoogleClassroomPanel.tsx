import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Copy,
  LogOut,
  Megaphone,
  Plus,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  createClassroomCourse,
  getClassroomAccessToken,
  initClassroomAuth,
  inviteStudentToCourse,
  listClassroomCourses,
  listCourseAnnouncements,
  listCourseInvitations,
  listCourseStudents,
  listCourseWork,
  postCourseAnnouncement,
  postCourseAssignment,
  signInWithGoogleClassroom,
  signOutGoogleClassroom,
  type ClassroomAnnouncement,
  type ClassroomCourse,
  type ClassroomCourseWork,
  type ClassroomInvitation,
  type ClassroomStudent,
} from '../utils/googleClassroom';
import { ARABIC_ALPHABET } from '../utils/arabicAlphabet';

type PendingPublishAction =
  | {
      kind: 'assignment';
      courseId: string;
      courseName: string;
      title: string;
      description: string;
    }
  | {
      kind: 'announcement';
      courseId: string;
      courseName: string;
      text: string;
    }
  | {
      kind: 'create-course';
      name: string;
      section?: string;
      room?: string;
    }
  | {
      kind: 'invite-student';
      courseId: string;
      courseName: string;
      studentEmail: string;
    };

export function GoogleClassroomPanel() {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    getClassroomAccessToken()
  );
  const [needsAuth, setNeedsAuth] = useState(() => !getClassroomAccessToken());
  const [loggingIn, setLoggingIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [courses, setCourses] = useState<ClassroomCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [students, setStudents] = useState<ClassroomStudent[]>([]);
  const [pendingInvites, setPendingInvites] = useState<ClassroomInvitation[]>([]);
  const [courseWork, setCourseWork] = useState<ClassroomCourseWork[]>([]);
  const [announcements, setAnnouncements] = useState<ClassroomAnnouncement[]>([]);

  // Invite student by email/ID state
  const [inviteEmailInput, setInviteEmailInput] = useState('');

  // Composer for publishing a Classroom assignment or announcement (confirmed before send)
  const [selectedLetter, setSelectedLetter] = useState('أ');
  const [postTitle, setPostTitle] = useState('واجب حرف الألف — النطق والكتابة');
  const [postBody, setPostBody] = useState(
    'أهلاً بأبطال براعم المستقبل! يرجى الدخول إلى التطبيق والتدرّب على نطق وكتابة وتلوين حرف (أ).'
  );
  const [pendingAction, setPendingAction] = useState<PendingPublishAction | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Create Classroom Course form state
  const [showCreateCourse, setShowCreateCourse] = useState(false);
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseSection, setNewCourseSection] = useState('');
  const [newCourseRoom, setNewCourseRoom] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    const unsubscribe = initClassroomAuth(
      (signedUser, token) => {
        setUser(signedUser);
        setAccessToken(token);
        setNeedsAuth(false);
      },
      () => {
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return unsubscribe;
  }, []);

  const loadCourses = async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await listClassroomCourses(token);
      setCourses(list);
      if (list.length > 0 && !list.some((c) => c.id === selectedCourseId)) {
        setSelectedCourseId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل فصول Google Classroom.');
    } finally {
      setLoading(false);
    }
  };

  const loadCourseDetails = async (token: string, courseId: string) => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const [roster, invites, work, ann] = await Promise.all([
        listCourseStudents(token, courseId).catch(() => []),
        listCourseInvitations(token, courseId).catch(() => []),
        listCourseWork(token, courseId).catch(() => []),
        listCourseAnnouncements(token, courseId).catch(() => []),
      ]);
      setStudents(roster);
      setPendingInvites(invites.filter((i) => i.role === 'STUDENT'));
      setCourseWork(work);
      setAnnouncements(ann);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات الفصل.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      void loadCourses(accessToken);
    }
  }, [accessToken]);

  useEffect(() => {
    if (accessToken && selectedCourseId) {
      void loadCourseDetails(accessToken, selectedCourseId);
    }
  }, [accessToken, selectedCourseId]);

  const handleGoogleSignIn = async () => {
    setLoggingIn(true);
    setError(null);
    try {
      const res = await signInWithGoogleClassroom();
      if (res) {
        setUser(res.user);
        setAccessToken(res.accessToken);
        setNeedsAuth(false);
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
    setStudents([]);
    setCourseWork([]);
    setAnnouncements([]);
    setNeedsAuth(true);
  };

  const handleLetterPresetChange = (letter: string) => {
    setSelectedLetter(letter);
    const info = ARABIC_ALPHABET.find((a) => a.letter === letter);
    if (info) {
      setPostTitle(`واجب حرف ${info.name} (${info.letter})`);
      setPostBody(
        `أهلاً بأبطال براعم المستقبل! يرجى الدخول إلى التطبيق والتدرّب على نطق وكتابة وتلوين حرف ${info.name} (${info.wordWithHarakat}).`
      );
    }
  };

  const handleConfirmPublish = async () => {
    if (!pendingAction || !accessToken) return;
    setPublishing(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (pendingAction.kind === 'create-course') {
        const created = await createClassroomCourse(
          accessToken,
          pendingAction.name,
          pendingAction.section,
          pendingAction.room
        );
        setSuccessMsg(`تم إنشاء الصف «${created.name}» بنجاح في Google Classroom!`);
        setNewCourseName('');
        setNewCourseSection('');
        setNewCourseRoom('');
        setShowCreateCourse(false);
        setPendingAction(null);
        await loadCourses(accessToken);
        if (created.id) {
          setSelectedCourseId(created.id);
        }
        return;
      } else if (pendingAction.kind === 'invite-student') {
        await inviteStudentToCourse(
          accessToken,
          pendingAction.courseId,
          pendingAction.studentEmail
        );
        setSuccessMsg(
          `تم إرسال دعوة الانضمام للطالب (${pendingAction.studentEmail}) في فصل «${pendingAction.courseName}» بنجاح!`
        );
        setInviteEmailInput('');
      } else if (pendingAction.kind === 'assignment') {
        await postCourseAssignment(
          accessToken,
          pendingAction.courseId,
          pendingAction.title,
          pendingAction.description
        );
        setSuccessMsg(
          `تم نشر الواجب «${pendingAction.title}» في فصل «${pendingAction.courseName}».`
        );
      } else {
        await postCourseAnnouncement(
          accessToken,
          pendingAction.courseId,
          pendingAction.text
        );
        setSuccessMsg(`تم نشر الإعلان في فصل «${pendingAction.courseName}».`);
      }
      setPendingAction(null);
      await loadCourseDetails(accessToken, selectedCourseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تنفيذ العملية في Google Classroom.');
    } finally {
      setPublishing(false);
    }
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  return (
    <section className="space-y-6">
      <div className="bg-white rounded-3xl border border-stone-200/80 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-extrabold text-stone-900">
              ربط Google Classroom
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              استعرضي فصولك الدراسية وطلابك وانشري واجبات وإعلانات الحروف مباشرة إلى Google Classroom.
            </p>
          </div>
        </div>

        {needsAuth || !accessToken ? (
          <button
            type="button"
            disabled={loggingIn}
            onClick={() => void handleGoogleSignIn()}
            className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 shadow-xs text-stone-800 font-bold text-sm cursor-pointer disabled:opacity-60 shrink-0"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>{loggingIn ? 'جاري تسجيل الدخول...' : 'Sign in with Google'}</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
              متصل: {user?.displayName || user?.email || 'حساب المعلمة'}
            </span>
            <button
              type="button"
              onClick={() => void loadCourses(accessToken)}
              className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
              title="تحديث الفصول"
              aria-label="تحديث الفصول"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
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

      {!needsAuth && accessToken && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Course List & Details */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white rounded-3xl border border-stone-200/80 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-lg font-extrabold text-stone-900">
                  الفصول الدراسية ({courses.length})
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {courses.length > 0 && (
                    <select
                      value={selectedCourseId}
                      onChange={(e) => setSelectedCourseId(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold text-stone-900"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.section ? `(${c.section})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCreateCourse((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{showCreateCourse ? 'إغلاق النموذج' : 'إنشاء صف جديد'}</span>
                  </button>
                </div>
              </div>

              {showCreateCourse && (
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-3">
                  <p className="text-xs font-extrabold text-emerald-950">
                    إنشاء صف دراسي جديد في Google Classroom:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={newCourseName}
                      onChange={(e) => setNewCourseName(e.target.value)}
                      placeholder="اسم الصف (مثال: براعم الروضة)"
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={newCourseSection}
                      onChange={(e) => setNewCourseSection(e.target.value)}
                      placeholder="الشعبة (مثال: أ)"
                      className="px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={newCourseRoom}
                      onChange={(e) => setNewCourseRoom(e.target.value)}
                      placeholder="القاعة / المرحلة (اختياري)"
                      className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      disabled={!newCourseName.trim()}
                      onClick={() =>
                        setPendingAction({
                          kind: 'create-course',
                          name: newCourseName.trim(),
                          section: newCourseSection.trim() || undefined,
                          room: newCourseRoom.trim() || undefined,
                        })
                      }
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                    >
                      إنشاء الصف الآن
                    </button>
                  </div>
                </div>
              )}

              {courses.length === 0 && !loading ? (
                <div className="rounded-2xl bg-stone-50 border border-stone-200/70 p-4 text-sm text-stone-600 space-y-1">
                  <p className="font-bold text-stone-800">
                    لا توجد فصول في حساب Google Classroom الحالي بعد.
                  </p>
                  <p className="text-xs text-stone-500">
                    اضغطي على زر «إنشاء صف جديد» بالأعلى لإنشاء صفكِ الأول مباشرة.
                  </p>
                </div>
              ) : selectedCourse ? (
                <div className="space-y-4">
                  {selectedCourse.enrollmentCode && (
                    <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-sky-900 space-y-0.5">
                        <p>
                          رمز الانضمام للصف:{' '}
                          <strong className="font-mono text-sm tracking-wider text-sky-700">
                            {selectedCourse.enrollmentCode}
                          </strong>
                        </p>
                        <p className="text-[11px] text-sky-700">
                          معرّف الصف: <span className="font-mono">{selectedCourse.id}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(selectedCourse.enrollmentCode || '')
                            .then(() => {
                              setCopiedCode(true);
                              setTimeout(() => setCopiedCode(false), 2000);
                            });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-sky-800 text-xs font-bold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedCode ? 'تم النسخ!' : 'نسخ الرمز'}</span>
                      </button>
                    </div>
                  )}

                  {/* Invite Student by Email to Google Classroom */}
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-2">
                    <label
                      htmlFor="gc-invite-student-email"
                      className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-950"
                    >
                      <UserPlus className="w-4 h-4 text-emerald-700" />
                      <span>إضافة / دعوة طالب إلى فصل «{selectedCourse.name}»:</span>
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="gc-invite-student-email"
                        type="text"
                        value={inviteEmailInput}
                        onChange={(e) => setInviteEmailInput(e.target.value)}
                        placeholder="أدخلي بريد الطالب الإلكتروني في Google"
                        dir="ltr"
                        className="flex-1 px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold text-left"
                      />
                      <button
                        type="button"
                        disabled={!inviteEmailInput.trim()}
                        onClick={() => {
                          if (!inviteEmailInput.trim()) return;
                          setPendingAction({
                            kind: 'invite-student',
                            courseId: selectedCourse.id,
                            courseName: selectedCourse.name,
                            studentEmail: inviteEmailInput.trim(),
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>دعوة الطالب</span>
                      </button>
                    </div>
                    {pendingInvites.length > 0 && (
                      <p className="text-[11px] font-bold text-emerald-800">
                        دعوات بانتظار قبول الطالب: {pendingInvites.length}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-stone-50 border border-stone-200/70 p-4 space-y-2">
                      <div className="flex items-center gap-2 text-stone-800 font-bold text-xs">
                        <Users className="w-4 h-4 text-emerald-700" />
                        <span>الطلاب المسجلون ({students.length})</span>
                      </div>
                      {students.length === 0 ? (
                        <p className="text-xs text-stone-500">لا يوجد طلاب في هذا الفصل بعد.</p>
                      ) : (
                        <ul className="space-y-1 max-h-44 overflow-y-auto text-xs text-stone-700">
                          {students.map((st) => (
                            <li key={st.userId} className="truncate font-medium">
                              · {st.profile?.name?.fullName || st.profile?.emailAddress || 'طالب'}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-2xl bg-stone-50 border border-stone-200/70 p-4 space-y-2">
                      <div className="flex items-center gap-2 text-stone-800 font-bold text-xs">
                        <ClipboardList className="w-4 h-4 text-indigo-600" />
                        <span>أحدث الواجبات ({courseWork.length})</span>
                      </div>
                      {courseWork.length === 0 ? (
                        <p className="text-xs text-stone-500">لا توجد واجبات منشورة بعد.</p>
                      ) : (
                        <ul className="space-y-1.5 max-h-44 overflow-y-auto text-xs text-stone-700">
                          {courseWork.map((w) => (
                            <li key={w.id} className="truncate font-bold">
                              · {w.title}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {announcements.length > 0 && (
                    <div className="rounded-2xl bg-stone-50 border border-stone-200/70 p-4 space-y-2">
                      <div className="flex items-center gap-2 text-stone-800 font-bold text-xs">
                        <Megaphone className="w-4 h-4 text-amber-600" />
                        <span>آخر الإعلانات</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-stone-700 max-h-36 overflow-y-auto">
                        {announcements.map((a) => (
                          <li key={a.id} className="leading-relaxed">
                            · {a.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          {/* Publish Homework / Announcement to Google Classroom (with confirmation dialog) */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-stone-200/80 p-5 space-y-4">
            <h3 className="font-display text-lg font-extrabold text-stone-900">
              نشر واجب أو إعلان في الفصل
            </h3>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                اختيار حرف كقالب سريع
              </label>
              <select
                value={selectedLetter}
                onChange={(e) => handleLetterPresetChange(e.target.value)}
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
                عنوان الواجب
              </label>
              <input
                type="text"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                نص التوجيه / الإعلان
              </label>
              <textarea
                rows={3}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!selectedCourse || !postTitle.trim()}
                onClick={() => {
                  if (!selectedCourse) return;
                  setPendingAction({
                    kind: 'assignment',
                    courseId: selectedCourse.id,
                    courseName: selectedCourse.name,
                    title: postTitle.trim(),
                    description: postBody.trim(),
                  });
                }}
                className="py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-display text-xs font-extrabold cursor-pointer"
              >
                نشر كواجب في الفصل
              </button>

              <button
                type="button"
                disabled={!selectedCourse || !postBody.trim()}
                onClick={() => {
                  if (!selectedCourse) return;
                  setPendingAction({
                    kind: 'announcement',
                    courseId: selectedCourse.id,
                    courseName: selectedCourse.name,
                    text: postBody.trim(),
                  });
                }}
                className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-display text-xs font-extrabold cursor-pointer"
              >
                نشر كإعلان للطلاب
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Explicit Confirmation Dialog Before Mutating Google Classroom Data */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد النشر في Google Classroom"
        >
          <div className="bg-white w-full max-w-md rounded-3xl border border-stone-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-800">
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
              <h3 className="font-display text-lg font-extrabold text-stone-900">
                {pendingAction.kind === 'create-course'
                  ? 'تأكيد إنشاء صف في Google Classroom'
                  : pendingAction.kind === 'invite-student'
                    ? 'تأكيد دعوة طالب في Google Classroom'
                    : 'تأكيد النشر في Google Classroom'}
              </h3>
            </div>

            <p className="text-sm text-stone-700 leading-relaxed">
              {pendingAction.kind === 'create-course'
                ? `هل تريدين إنشاء صف دراسي جديد باسم «${pendingAction.name}» في حساب Google Classroom؟`
                : pendingAction.kind === 'invite-student'
                  ? `هل تريدين إرسال دعوة انضمام للطالب (${pendingAction.studentEmail}) إلى فصل «${pendingAction.courseName}»؟`
                  : pendingAction.kind === 'assignment'
                    ? `هل تريدين نشر الواجب «${pendingAction.title}» إلى فصل «${pendingAction.courseName}» في Google Classroom؟`
                    : `هل تريدين نشر الإعلان التالي إلى فصل «${pendingAction.courseName}» في Google Classroom؟`}
            </p>

            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3 text-xs text-stone-700 leading-relaxed">
              {pendingAction.kind === 'create-course'
                ? `${pendingAction.name}${pendingAction.section ? ` · الشعبة: ${pendingAction.section}` : ''}${pendingAction.room ? ` · ${pendingAction.room}` : ''}`
                : pendingAction.kind === 'invite-student'
                  ? `البريد الإلكتروني للطالب: ${pendingAction.studentEmail}`
                  : pendingAction.kind === 'assignment'
                    ? pendingAction.description || pendingAction.title
                    : pendingAction.text}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handleConfirmPublish()}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
              >
                {publishing ? 'جاري النشر...' : 'تأكيد ونشر الآن'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
