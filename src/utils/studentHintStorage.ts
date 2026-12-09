import type { AvatarCustomization, AvatarId, StudentProfile } from '../types/curriculum';

const HINT_STORAGE_KEY = 'baraem_last_student_preview_v1';

export interface RememberedStudentPreview {
  name: string;
  avatarId: AvatarId;
  avatarCustomization?: AvatarCustomization;
  customPhotoDataUrl?: string;
}

export function saveLastStudentPreview(student: Pick<
  StudentProfile,
  'name' | 'avatarId' | 'avatarCustomization' | 'customPhotoDataUrl'
>): void {
  if (typeof window === 'undefined' || !student.name) return;
  try {
    const payload: RememberedStudentPreview = {
      name: student.name,
      avatarId: student.avatarId,
      avatarCustomization: student.avatarCustomization,
      customPhotoDataUrl: student.customPhotoDataUrl,
    };
    window.localStorage.setItem(HINT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLastStudentPreview(): RememberedStudentPreview | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HINT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RememberedStudentPreview>;
    if (typeof parsed.name !== 'string' || !parsed.name.trim()) return null;
    return {
      name: parsed.name.trim(),
      avatarId: parsed.avatarId || 'star',
      avatarCustomization: parsed.avatarCustomization,
      customPhotoDataUrl: parsed.customPhotoDataUrl,
    };
  } catch {
    return null;
  }
}

export function clearLastStudentPreview(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(HINT_STORAGE_KEY);
  } catch {
    // ignore
  }
}
