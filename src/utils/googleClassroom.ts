import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const CLASSROOM_SCOPES = [
  'https://www.googleapis.com/auth/classroom.addons.student',
  'https://www.googleapis.com/auth/classroom.addons.teacher',
  'https://www.googleapis.com/auth/classroom.announcements',
  'https://www.googleapis.com/auth/classroom.announcements.readonly',
  'https://www.googleapis.com/auth/classroom.courses',
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.coursework.students.readonly',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly',
  'https://www.googleapis.com/auth/classroom.guardianlinks.me.readonly',
  'https://www.googleapis.com/auth/classroom.guardianlinks.students',
  'https://www.googleapis.com/auth/classroom.guardianlinks.students.readonly',
  'https://www.googleapis.com/auth/classroom.profile.emails',
  'https://www.googleapis.com/auth/classroom.profile.photos',
  'https://www.googleapis.com/auth/classroom.push-notifications',
  'https://www.googleapis.com/auth/classroom.rosters',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.me.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.students.readonly',
  'https://www.googleapis.com/auth/classroom.topics',
  'https://www.googleapis.com/auth/classroom.topics.readonly',
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/meetings.space.readonly',
] as const;

export const GOOGLE_WORKSPACE_SCOPES = CLASSROOM_SCOPES;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of CLASSROOM_SCOPES) {
  provider.addScope(scope);
}

// Keep OAuth access token strictly in memory (never localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initClassroomAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) {
        cachedAccessToken = null;
      }
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleClassroom(): Promise<{
  user: User;
  accessToken: string;
} | null> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('تعذر الحصول على رمز الدخول من Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getClassroomAccessToken(): string | null {
  return cachedAccessToken;
}

export async function signOutGoogleClassroom(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
}

export interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
  room?: string;
  courseState?: string;
  enrollmentCode?: string;
  alternateLink?: string;
}

export interface ClassroomStudent {
  userId: string;
  profile?: {
    name?: { fullName?: string };
    emailAddress?: string;
    photoUrl?: string;
  };
}

export interface ClassroomCourseWork {
  id: string;
  title: string;
  description?: string;
  state?: string;
  alternateLink?: string;
  creationTime?: string;
}

export interface ClassroomAnnouncement {
  id: string;
  text: string;
  state?: string;
  creationTime?: string;
  alternateLink?: string;
}

async function classroomFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data as { error?: { message?: string } })?.error?.message ||
      'تعذر الاتصال بخدمة Google Classroom.';
    throw new Error(msg);
  }
  return data as T;
}

export async function listClassroomCourses(token: string): Promise<ClassroomCourse[]> {
  const data = await classroomFetch<{ courses?: ClassroomCourse[] }>(
    'https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&courseStates=PROVISIONED&pageSize=20',
    token
  );
  return data.courses ?? [];
}

export async function createClassroomCourse(
  token: string,
  name: string,
  section?: string,
  room?: string
): Promise<ClassroomCourse> {
  const baseBody = {
    name,
    section: section?.trim() || undefined,
    room: room?.trim() || undefined,
    ownerId: 'me',
  };

  try {
    return await classroomFetch<ClassroomCourse>(
      'https://classroom.googleapis.com/v1/courses',
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          ...baseBody,
          courseState: 'ACTIVE',
        }),
      }
    );
  } catch {
    return classroomFetch<ClassroomCourse>(
      'https://classroom.googleapis.com/v1/courses',
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          ...baseBody,
          courseState: 'PROVISIONED',
        }),
      }
    );
  }
}

export async function listCourseStudents(
  token: string,
  courseId: string
): Promise<ClassroomStudent[]> {
  const data = await classroomFetch<{ students?: ClassroomStudent[] }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/students?pageSize=30`,
    token
  );
  return data.students ?? [];
}

export async function listCourseWork(
  token: string,
  courseId: string
): Promise<ClassroomCourseWork[]> {
  const data = await classroomFetch<{ courseWork?: ClassroomCourseWork[] }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWork?pageSize=15`,
    token
  );
  return data.courseWork ?? [];
}

export async function listCourseAnnouncements(
  token: string,
  courseId: string
): Promise<ClassroomAnnouncement[]> {
  const data = await classroomFetch<{ announcements?: ClassroomAnnouncement[] }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements?pageSize=10`,
    token
  );
  return data.announcements ?? [];
}

export async function postCourseAnnouncement(
  token: string,
  courseId: string,
  text: string
): Promise<ClassroomAnnouncement> {
  return classroomFetch<ClassroomAnnouncement>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        text,
        state: 'PUBLISHED',
      }),
    }
  );
}

export async function postCourseAssignment(
  token: string,
  courseId: string,
  title: string,
  description: string
): Promise<ClassroomCourseWork> {
  return classroomFetch<ClassroomCourseWork>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWork`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        title,
        description,
        workType: 'ASSIGNMENT',
        state: 'PUBLISHED',
      }),
    }
  );
}

export interface ClassroomInvitation {
  id: string;
  courseId: string;
  userId: string;
  role: 'STUDENT' | 'TEACHER' | 'OWNER' | 'COURSE_ROLE_UNSPECIFIED';
}

export async function inviteStudentToCourse(
  token: string,
  courseId: string,
  studentEmailOrId: string
): Promise<ClassroomInvitation> {
  return classroomFetch<ClassroomInvitation>(
    'https://classroom.googleapis.com/v1/invitations',
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        courseId,
        userId: studentEmailOrId.trim(),
        role: 'STUDENT',
      }),
    }
  );
}

export async function listCourseInvitations(
  token: string,
  courseId: string
): Promise<ClassroomInvitation[]> {
  const data = await classroomFetch<{ invitations?: ClassroomInvitation[] }>(
    `https://classroom.googleapis.com/v1/invitations?courseId=${encodeURIComponent(courseId)}`,
    token
  );
  return data.invitations ?? [];
}

export async function listMyClassroomInvitations(
  token: string
): Promise<ClassroomInvitation[]> {
  const data = await classroomFetch<{ invitations?: ClassroomInvitation[] }>(
    'https://classroom.googleapis.com/v1/invitations?userId=me',
    token
  );
  return data.invitations ?? [];
}

export async function acceptClassroomInvitation(
  token: string,
  invitationId: string
): Promise<void> {
  const res = await fetch(
    `https://classroom.googleapis.com/v1/invitations/${encodeURIComponent(invitationId)}:accept`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    }
  );
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const msg =
      (data as { error?: { message?: string } })?.error?.message ||
      'تعذر قبول الدعوة في Google Classroom.';
    throw new Error(msg);
  }
}

export async function joinCourseWithCode(
  token: string,
  courseId: string,
  enrollmentCode: string
): Promise<ClassroomStudent> {
  return classroomFetch<ClassroomStudent>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId.trim())}/students?enrollmentCode=${encodeURIComponent(enrollmentCode.trim())}`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ userId: 'me' }),
    }
  );
}

export type MeetAccessType = 'OPEN' | 'TRUSTED' | 'RESTRICTED';

export interface MeetSpaceConfig {
  accessType?: MeetAccessType;
  entryPointAccess?: 'ALL' | 'CREATOR_APP_ONLY';
}

export interface MeetSpace {
  name: string;
  meetingUri: string;
  meetingCode: string;
  config?: MeetSpaceConfig;
}

async function meetFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data as { error?: { message?: string } })?.error?.message ||
      'تعذر الاتصال بخدمة Google Meet.';
    throw new Error(msg);
  }
  return data as T;
}

export function extractMeetCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const seg = parsed.pathname.replace(/^\/+|\/+$/g, '').split('/')[0] ?? '';
      return seg.trim();
    } catch {
      return '';
    }
  }
  if (trimmed.startsWith('spaces/')) {
    return trimmed.slice('spaces/'.length).trim();
  }
  return trimmed.replace(/^\/+|\/+$/g, '');
}

export async function createMeetSpace(
  token: string,
  accessType: MeetAccessType = 'OPEN'
): Promise<MeetSpace> {
  try {
    return await meetFetch<MeetSpace>('https://meet.googleapis.com/v2/spaces', token, {
      method: 'POST',
      body: JSON.stringify({
        config: {
          accessType,
        },
      }),
    });
  } catch {
    return meetFetch<MeetSpace>('https://meet.googleapis.com/v2/spaces', token, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }
}

export async function getMeetSpace(
  token: string,
  spaceOrCodeOrUri: string
): Promise<MeetSpace> {
  const idOrCode = extractMeetCode(spaceOrCodeOrUri);
  if (!idOrCode) {
    throw new Error('يرجى إدخال رمز اجتماع Google Meet أو رابطه بشكل صحيح.');
  }
  return meetFetch<MeetSpace>(
    `https://meet.googleapis.com/v2/spaces/${encodeURIComponent(idOrCode)}`,
    token
  );
}


