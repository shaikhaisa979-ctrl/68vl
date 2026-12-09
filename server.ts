import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import type {
  AssignmentType,
  AvatarAccessoryId,
  AvatarCustomization,
  AvatarId,
  GameConfig,
  HairStyleId,
  HomeworkAssignment,
  LiveMeetSession,
  PointAwardEntry,
  StudentProfile,
  VideoCategory,
  VideoItem,
  VoiceRecordingEntry,
  WritingClipEntry,
  WritingStroke,
} from './src/types/curriculum.ts';

dotenv.config();

const PORT = 3000;
const DEFAULT_APPROVED_PINS = ['510', '043', '129', '145', '691', '354', '10', '759'];
const PIN_FORMAT_RE = /^\d{2,6}$/;
const TEACHER_DEMO_PIN = '0000';
const VALID_AVATARS: AvatarId[] = [
  'star',
  'lion',
  'rabbit',
  'butterfly',
  'cat',
  'bird',
  'flower',
  'car',
  'ball',
  'gamepad',
  'girl',
  'boy',
];
const ARABIC_28_LETTERS = [
  'أ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'هـ', 'و', 'ي',
];

const VALID_HAIR_STYLES: HairStyleId[] = [
  'pigtails', 'long', 'bob', 'hijab', 'short', 'curly', 'spiky', 'cap',
];
const VALID_HAIR_COLORS = ['#291709', '#6D3B1A', '#C68642', '#581C87', '#9F1239'];
const VALID_OUTFIT_COLORS = ['#EC4899', '#2563EB', '#10B981', '#8B5CF6', '#F59E0B', '#EF4444'];
const VALID_SKIN_TONES = ['#FDE2C8', '#FDBA74', '#D9915B', '#9A5B32'];
const VALID_ACCESSORIES: AvatarAccessoryId[] = ['none', 'bow', 'glasses', 'crown'];
const VALID_SHAPE_COLORS = [
  '#FBBF24', '#F97316', '#EF4444', '#FB7185', '#8B5CF6',
  '#0EA5E9', '#2563EB', '#10B981', '#312E81', '#F8FAFC',
];

function getDefaultShapeColor(avatarId: AvatarId): string {
  switch (avatarId) {
    case 'star': return '#FBBF24';
    case 'lion': return '#F97316';
    case 'rabbit': return '#F8FAFC';
    case 'butterfly': return '#FB7185';
    case 'cat': return '#FBBF24';
    case 'bird': return '#0EA5E9';
    case 'flower': return '#FB7185';
    case 'car': return '#EF4444';
    case 'gamepad': return '#312E81';
    default: return '#2563EB';
  }
}

function sanitizeAvatarCustomization(
  raw: unknown,
  avatarId: AvatarId
): AvatarCustomization {
  if (avatarId !== 'girl' && avatarId !== 'boy') {
    const fallbackColor = getDefaultShapeColor(avatarId);
    const color =
      raw && typeof raw === 'object'
        ? String((raw as Record<string, unknown>).primaryColor ?? '')
        : '';
    return {
      primaryColor: VALID_SHAPE_COLORS.includes(color) ? color : fallbackColor,
    };
  }
  const fallback: AvatarCustomization =
    avatarId === 'girl'
      ? {
          hairStyle: 'pigtails',
          hairColor: '#581C87',
          outfitColor: '#EC4899',
          skinTone: '#FDBA74',
          accessory: 'bow',
        }
      : {
          hairStyle: 'short',
          hairColor: '#291709',
          outfitColor: '#2563EB',
          skinTone: '#FDBA74',
          accessory: 'none',
        };
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  return {
    hairStyle: VALID_HAIR_STYLES.includes(obj.hairStyle as HairStyleId)
      ? (obj.hairStyle as HairStyleId)
      : fallback.hairStyle,
    hairColor: VALID_HAIR_COLORS.includes(String(obj.hairColor))
      ? String(obj.hairColor)
      : fallback.hairColor,
    outfitColor: VALID_OUTFIT_COLORS.includes(String(obj.outfitColor))
      ? String(obj.outfitColor)
      : fallback.outfitColor,
    skinTone: VALID_SKIN_TONES.includes(String(obj.skinTone))
      ? String(obj.skinTone)
      : fallback.skinTone,
    accessory: VALID_ACCESSORIES.includes(obj.accessory as AvatarAccessoryId)
      ? (obj.accessory as AvatarAccessoryId)
      : fallback.accessory,
  };
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_CUSTOM_PHOTO_LENGTH = 160_000;
const SAFE_DATA_AUDIO_RE =
  /^data:audio\/(webm|ogg|mp4|x-m4a|m4a|mpeg|mp3|wav|aac|3gpp|flac)(\s*;\s*codecs=[a-zA-Z0-9._,"'\s-]+)?;base64,[A-Za-z0-9+/=]+$/i;
const MAX_VOICE_AUDIO_LENGTH = 1_200_000;

function sanitizeCustomPhotoDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_CUSTOM_PHOTO_LENGTH) return undefined;
  if (!SAFE_DATA_IMAGE_RE.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeAudioDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_VOICE_AUDIO_LENGTH) return undefined;
  if (!SAFE_DATA_AUDIO_RE.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeVoiceRecordings(raw: unknown): VoiceRecordingEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: VoiceRecordingEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const letter = typeof rec.letter === 'string' ? rec.letter.trim() : '';
    const audioDataUrl = sanitizeAudioDataUrl(rec.audioDataUrl);
    const id = typeof rec.id === 'string' ? rec.id.trim().slice(0, 40) : '';
    const recordedAt = typeof rec.recordedAt === 'string' ? rec.recordedAt : '';
    const durationSec = typeof rec.durationSec === 'number' ? Math.max(1, Math.min(20, Math.round(rec.durationSec))) : 2;
    if (id && ARABIC_28_LETTERS.includes(letter) && audioDataUrl) {
      valid.push({
        id,
        letter,
        audioDataUrl,
        durationSec,
        recordedAt: recordedAt || new Date().toISOString(),
      });
    }
  }
  return valid.slice(0, 20);
}

function sanitizePointsLog(raw: unknown): PointAwardEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: PointAwardEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const id = typeof entry.id === 'string' ? entry.id.trim().slice(0, 40) : '';
    const delta = typeof entry.delta === 'number' ? Math.round(entry.delta) : 0;
    const reason =
      typeof entry.reason === 'string' && entry.reason.trim()
        ? entry.reason.trim().slice(0, 100)
        : 'مكافأة المعلمة';
    const awardedAt = typeof entry.awardedAt === 'string' ? entry.awardedAt : '';
    if (id && delta !== 0) {
      valid.push({
        id,
        delta,
        reason,
        awardedAt: awardedAt || new Date().toISOString(),
      });
    }
  }
  return valid.slice(0, 30);
}

const SAFE_HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function sanitizeWritingStrokes(raw: unknown): WritingStroke[] {
  if (!Array.isArray(raw)) return [];
  const strokes: WritingStroke[] = [];
  for (const s of raw.slice(0, 40)) {
    if (!s || typeof s !== 'object') continue;
    const obj = s as Record<string, unknown>;
    const rawPts = Array.isArray(obj.points) ? obj.points : [];
    const points = rawPts
      .slice(0, 260)
      .map((p) => {
        if (!p || typeof p !== 'object') return null;
        const pt = p as Record<string, unknown>;
        const x = typeof pt.x === 'number' && Number.isFinite(pt.x) ? Math.max(0, Math.min(600, Math.round(pt.x))) : null;
        const y = typeof pt.y === 'number' && Number.isFinite(pt.y) ? Math.max(0, Math.min(500, Math.round(pt.y))) : null;
        const t = typeof pt.t === 'number' && Number.isFinite(pt.t) ? Math.max(0, Math.min(120_000, Math.round(pt.t))) : 0;
        return x !== null && y !== null ? { x, y, t } : null;
      })
      .filter((pt): pt is { x: number; y: number; t: number } => pt !== null);

    if (points.length === 0) continue;
    const color =
      typeof obj.color === 'string' && SAFE_HEX_COLOR_RE.test(obj.color.trim())
        ? obj.color.trim()
        : '#2563EB';
    const width =
      typeof obj.width === 'number' && Number.isFinite(obj.width)
        ? Math.max(6, Math.min(36, Math.round(obj.width)))
        : 20;
    strokes.push({ color, width, points });
  }
  return strokes;
}

function sanitizeWritingClips(raw: unknown): WritingClipEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: WritingClipEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const clip = item as Record<string, unknown>;
    const id = typeof clip.id === 'string' ? clip.id.trim().slice(0, 40) : '';
    const letter = typeof clip.letter === 'string' ? clip.letter.trim() : '';
    const status =
      clip.status === 'correct' || clip.status === 'incorrect' || clip.status === 'incomplete'
        ? clip.status
        : null;
    const accuracy =
      typeof clip.accuracy === 'number' && Number.isFinite(clip.accuracy)
        ? Math.max(0, Math.min(100, Math.round(clip.accuracy)))
        : 0;
    const durationMs =
      typeof clip.durationMs === 'number' && Number.isFinite(clip.durationMs)
        ? Math.max(200, Math.min(120_000, Math.round(clip.durationMs)))
        : 1500;
    const strokes = sanitizeWritingStrokes(clip.strokes);
    const recordedAt = typeof clip.recordedAt === 'string' ? clip.recordedAt : '';
    if (id && ARABIC_28_LETTERS.includes(letter) && status && strokes.length > 0) {
      valid.push({
        id,
        letter,
        status,
        accuracy,
        durationMs,
        strokes,
        recordedAt: recordedAt || new Date().toISOString(),
      });
    }
  }
  return valid.slice(0, 35);
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

interface StoreData {
  teacherPasscodeHash: string | null;
  teacherPasscodeSalt: string | null;
  approvedPins: string[];
  students: Record<string, StudentProfile>;
  teacherDemoStudent: StudentProfile;
  games: GameConfig[];
  videos: VideoItem[];
  assignments: HomeworkAssignment[];
  meetSession: LiveMeetSession;
}

function createDefaultMeetSession(): LiveMeetSession {
  return {
    isActive: false,
    title: 'لقاء Google Meet التفاعلي',
    targetLetter: 'أ',
    meetingUri: '',
    meetingCode: '',
    note: 'أهلاً بأبطال براعم المستقبل! اضغطوا على زر الدخول للانضمام إلى اجتماع Google Meet مع المعلمة.',
    updatedAt: new Date().toISOString(),
  };
}

function normalizeMeetCodeFromUri(rawUri: string): string {
  try {
    const parsed = new URL(rawUri);
    const seg = parsed.pathname.replace(/^\/+|\/+$/g, '').split('/')[0] ?? '';
    return seg.trim().slice(0, 40);
  } catch {
    return '';
  }
}

function sanitizeMeetSession(raw: unknown): LiveMeetSession {
  const fallback = createDefaultMeetSession();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const rawUri = typeof obj.meetingUri === 'string' ? obj.meetingUri.trim() : '';
  const safeUri = rawUri && isValidSafeHttpUrl(rawUri) ? rawUri.slice(0, 240) : '';
  const rawCode = typeof obj.meetingCode === 'string' ? obj.meetingCode.trim().slice(0, 40) : '';
  const meetingCode = rawCode || (safeUri ? normalizeMeetCodeFromUri(safeUri) : '');
  const targetLetter =
    typeof obj.targetLetter === 'string' && ARABIC_28_LETTERS.includes(obj.targetLetter.trim())
      ? obj.targetLetter.trim()
      : fallback.targetLetter;
  return {
    isActive: Boolean(obj.isActive) && Boolean(safeUri),
    title:
      typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim().slice(0, 80)
        : fallback.title,
    targetLetter,
    meetingUri: safeUri,
    meetingCode,
    spaceName:
      typeof obj.spaceName === 'string' && obj.spaceName.trim()
        ? obj.spaceName.trim().slice(0, 80)
        : undefined,
    note:
      typeof obj.note === 'string' && obj.note.trim()
        ? obj.note.trim().slice(0, 220)
        : fallback.note,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt
        ? obj.updatedAt
        : fallback.updatedAt,
  };
}

function createTeacherDemoStudent(): StudentProfile {
  return {
    pin: TEACHER_DEMO_PIN,
    pinUsed: true,
    name: 'نسخة المعلمة (طالب تجريبي)',
    avatarId: 'star',
    stars: 0,
    teacherPoints: 0,
    pointsLog: [],
    completedLetters: [],
    writtenLetters: [],
    coloredLetters: [],
    watchedVideoIds: [],
    completedGameIds: [],
    completedAssignmentIds: [],
    badges: [],
    gameHistory: [],
    voiceRecordings: [],
    writingClips: [],
    lastActiveAt: null,
  };
}

function createInitialStudents(pins: string[] = DEFAULT_APPROVED_PINS): Record<string, StudentProfile> {
  const map: Record<string, StudentProfile> = {};
  for (const pin of pins) {
    map[pin] = {
      pin,
      pinUsed: false,
      name: '',
      avatarId: 'star',
      stars: 0,
      teacherPoints: 0,
      pointsLog: [],
      completedLetters: [],
      writtenLetters: [],
      coloredLetters: [],
      watchedVideoIds: [],
      completedGameIds: [],
      completedAssignmentIds: [],
      badges: [],
      gameHistory: [],
      voiceRecordings: [],
      writingClips: [],
      lastActiveAt: null,
    };
  }
  return map;
}

function createInitialGames(): GameConfig[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'game-letter-catch',
      title: 'صيد الحروف المرحة',
      subtitle: 'استمع إلى الحرف واختر البطاقة الصحيحة من حديقة الحروف',
      mode: 'letter-catch',
      starReward: 2,
      enabled: true,
      isCustom: false,
      letterRangeLabel: 'من أ إلى ي (٢٨ حرفاً)',
      createdAt: now,
    },
    {
      id: 'game-word-picture',
      title: 'كلمة وصورة',
      subtitle: 'طابق كل حرف هجائي مع كلمته وصورته المناسبة',
      mode: 'word-picture',
      starReward: 2,
      enabled: true,
      isCustom: false,
      letterRangeLabel: 'من أ إلى ي (٢٨ حرفاً)',
      createdAt: now,
    },
    {
      id: 'game-letter-order',
      title: 'قطار الحروف الهجائية',
      subtitle: 'رتّب عربات الحروف بالترتيب الهجائي الصحيح من الألف إلى الياء',
      mode: 'letter-order',
      starReward: 3,
      enabled: true,
      isCustom: false,
      letterRangeLabel: 'تسلسل كامل (٢٨ حرفاً)',
      createdAt: now,
    },
    {
      id: 'game-letter-sound',
      title: 'أذن المستكشف الصغير',
      subtitle: 'اسمع نطق الحرف بالصوت ثم اضغط على الفقاعة المطابقة',
      mode: 'letter-sound',
      starReward: 2,
      enabled: true,
      isCustom: false,
      letterRangeLabel: 'نطق جميع الحروف (٢٨ حرفاً)',
      createdAt: now,
    },
    {
      id: 'game-cloud-voice',
      title: 'سحب الحروف الناطقة',
      subtitle: 'اختر من بين كثير من السحب التي تذهب وتأتي في السماء ثم اقرأ حرفها وسجّل صوتك للمعلمة',
      mode: 'cloud-voice',
      starReward: 3,
      enabled: true,
      isCustom: false,
      letterRangeLabel: 'قراءة وتسجيل صوتي (أ إلى ي)',
      createdAt: now,
    },
  ];
}

function createInitialVideos(): VideoItem[] {
  const now = new Date().toISOString();
  const thumbs = {
    letters: '/src/assets/images/video_letters_adventure_1796322119067.jpg',
    nasheed: '/src/assets/images/video_nasheed_meadow_1796322117380.jpg',
    story: '/src/assets/images/video_story_oasis_1796322119423.jpg',
  };

  const curated: Array<{
    ytId: string;
    title: string;
    description: string;
    category: VideoCategory;
    targetLetter: string;
    url: string;
    thumb: string;
  }> = [
    {
      ytId: 'jYoSkcOiqf4',
      title: 'تعليم كتابة الحروف العربية (أ إلى ص) بدون موسيقى',
      description: 'تعليم كتابة الحروف الهجائية من الألف إلى الصاد للأطفال بطريقة واضحة وبدون موسيقى (تعلم مع زكريا).',
      category: 'حروف',
      targetLetter: 'أ - ص',
      url: 'https://www.youtube.com/watch?v=jYoSkcOiqf4',
      thumb: thumbs.letters,
    },
    {
      ytId: '0IIreyEhdd8',
      title: 'تعليم كتابة الحروف العربية (ض إلى ي) بدون موسيقى',
      description: 'تعليم كتابة الحروف الهجائية من الضاد إلى الياء للأطفال خطوة بخطوة بدون موسيقى (تعلم مع زكريا).',
      category: 'حروف',
      targetLetter: 'ض - ي',
      url: 'https://www.youtube.com/watch?v=0IIreyEhdd8',
      thumb: thumbs.letters,
    },
    {
      ytId: 'jrnxDPwjApg',
      title: 'تعليم الحروف العربية (أ ب ت ث) مع نور وقمر — بدون موسيقى',
      description: 'فيديو تعليمي هادئ لتعلم الحروف العربية الأولى مع أمثلة وكلمات واضحة بدون موسيقى.',
      category: 'حروف',
      targetLetter: 'أ - ث',
      url: 'https://www.youtube.com/watch?v=jrnxDPwjApg',
      thumb: thumbs.letters,
    },
    {
      ytId: '7niEDQOQtHg',
      title: 'تعلّم الحروف العربية (أ ب ت ث ج) بدون موسيقى',
      description: 'شرح مبسط لنطق وكلمات الحروف العربية الأولى للأطفال بدون أي موسيقى.',
      category: 'حروف',
      targetLetter: 'أ - ج',
      url: 'https://www.youtube.com/watch?v=7niEDQOQtHg',
      thumb: thumbs.letters,
    },
    {
      ytId: 'wutC8ZS2WSU',
      title: 'كتابة وتلوين الحروف العربية للأطفال بدون موسيقى',
      description: 'تدريب ممتع على كتابة وتلوين الحروف الهجائية العربية للأطفال بدون موسيقى.',
      category: 'حروف',
      targetLetter: 'أ - ي',
      url: 'https://www.youtube.com/watch?v=wutC8ZS2WSU',
      thumb: thumbs.letters,
    },
    {
      ytId: 'OQs8g1DN55o',
      title: 'أنشودة الحروف الأبجدية العربية للأطفال بدون موسيقى',
      description: 'أنشودة حروف الهجاء التعليمية للأطفال بأسلوب ممتع بدون موسيقى أو إيقاع (تعلم مع زكريا).',
      category: 'أناشيد',
      targetLetter: 'أ - ي',
      url: 'https://www.youtube.com/watch?v=OQs8g1DN55o',
      thumb: thumbs.nasheed,
    },
    {
      ytId: 'RYApcN6KJSc',
      title: 'كارتون سراج — الحلقة الأولى (حرف الألف والهمزة) بدون موسيقى',
      description: 'الحلقة الأولى من كارتون سراج لتعلم حرف الألف والهمزة بأسلوب قصصي شيق بدون موسيقى.',
      category: 'قصص',
      targetLetter: 'أ',
      url: 'https://www.youtube.com/watch?v=RYApcN6KJSc',
      thumb: thumbs.story,
    },
    {
      ytId: '7XumZLwaVDA',
      title: 'كارتون سراج — الحلقة الرابعة (حرف الثاء) بدون موسيقى',
      description: 'الحلقة الرابعة من كارتون سراج لتعلم حرف الثاء وكلماته بدون موسيقى.',
      category: 'قصص',
      targetLetter: 'ث',
      url: 'https://www.youtube.com/watch?v=7XumZLwaVDA',
      thumb: thumbs.story,
    },
    {
      ytId: '4ilmX7ptmUo',
      title: 'كارتون سراج — الحلقة السادسة (حرف الحاء) بدون موسيقى',
      description: 'الحلقة السادسة من كارتون سراج لتعلم حرف الحاء بأسلوب قصصي بدون موسيقى.',
      category: 'قصص',
      targetLetter: 'ح',
      url: 'https://www.youtube.com/watch?v=4ilmX7ptmUo',
      thumb: thumbs.story,
    },
  ];

  return curated.map((item) => ({
    id: `yt-${item.ytId}`,
    title: item.title,
    description: item.description,
    category: item.category,
    targetLetter: item.targetLetter,
    durationLabel: 'مقطع فيديو',
    durationSeconds: 10,
    starReward: 1,
    thumbnailUrl: item.thumb,
    videoUrl: item.url,
    scenes: [
      {
        caption: item.description,
        highlightLetter: item.targetLetter,
        highlightWord: item.title,
        durationSec: 10,
      },
    ],
    enabled: true,
    createdAt: now,
  }));
}

function loadStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const initialVideos = createInitialVideos();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      const rawPins = Array.isArray(parsed.approvedPins) ? parsed.approvedPins : [];
      const validCustomPins = Array.from(
        new Set(
          rawPins
            .filter((p): p is string => typeof p === 'string')
            .map((p) => p.trim())
            .filter((p) => PIN_FORMAT_RE.test(p) && p !== TEACHER_DEMO_PIN)
        )
      );
      const loadedPins =
        validCustomPins.length > 0 ? validCustomPins : [...DEFAULT_APPROVED_PINS];
      const students = createInitialStudents(loadedPins);
      if (parsed.students) {
        for (const pin of loadedPins) {
          if (parsed.students[pin]) {
            students[pin] = {
              ...students[pin],
              ...parsed.students[pin],
              teacherLabel:
                typeof parsed.students[pin]?.teacherLabel === 'string' &&
                parsed.students[pin]!.teacherLabel!.trim()
                  ? parsed.students[pin]!.teacherLabel!.trim().slice(0, 40)
                  : undefined,
              pinUsed: typeof parsed.students[pin]?.pinUsed === 'boolean'
                ? parsed.students[pin]!.pinUsed
                : Boolean(parsed.students[pin]?.name),
              writtenLetters: Array.isArray(parsed.students[pin]?.writtenLetters)
                ? parsed.students[pin]!.writtenLetters
                : [],
              coloredLetters: Array.isArray(parsed.students[pin]?.coloredLetters)
                ? parsed.students[pin]!.coloredLetters
                : [],
              completedAssignmentIds: Array.isArray(parsed.students[pin]?.completedAssignmentIds)
                ? parsed.students[pin]!.completedAssignmentIds
                : [],
              customPhotoDataUrl: sanitizeCustomPhotoDataUrl(
                parsed.students[pin]?.customPhotoDataUrl
              ),
              voiceRecordings: sanitizeVoiceRecordings(
                parsed.students[pin]?.voiceRecordings
              ),
              writingClips: sanitizeWritingClips(
                parsed.students[pin]?.writingClips
              ),
              teacherPoints:
                typeof parsed.students[pin]?.teacherPoints === 'number'
                  ? Math.max(0, Math.round(parsed.students[pin]!.teacherPoints!))
                  : 0,
              pointsLog: sanitizePointsLog(parsed.students[pin]?.pointsLog),
              pin,
            };
          }
        }
      }

      const initialGames = createInitialGames();
      const existingGames = Array.isArray(parsed.games) ? parsed.games : [];
      const existingGameIds = new Set(existingGames.map((g) => g.id));
      const missingGames = initialGames.filter((g) => !existingGameIds.has(g.id));
      const mergedGames = existingGames.length > 0 ? [...existingGames, ...missingGames] : initialGames;

      const existingVideos = Array.isArray(parsed.videos) ? parsed.videos : [];
      const legacyPlaceholderIds = new Set([
        'vid-alif-to-ya-intro',
        'vid-nasheed-meadow',
        'vid-story-oasis',
        'yt-Sv8JLqlfCAI',
        'yt-82MntXcdHuw',
        'yt-R4Gwpo_Nmbw',
        'yt-XwtJJCSP2jI',
        'yt-yZ9_F1hMFqI',
        'yt-WtdiENxmxPM',
        'yt-U5pjhJj5WTk',
        'yt-TkIuo9eA6fw',
        'yt-ZPYoyNiH0nI',
        'yt-udbsfwEfUrc',
      ]);
      const customOrKeptVideos = existingVideos.filter(
        (v) => !legacyPlaceholderIds.has(v.id)
      );
      const existingIds = new Set(customOrKeptVideos.map((v) => v.id));
      const missingCurated = initialVideos.filter((v) => !existingIds.has(v.id));
      const mergedVideos = [...customOrKeptVideos, ...missingCurated];

      const baseDemo = createTeacherDemoStudent();
      const rawDemo = parsed.teacherDemoStudent;
      const teacherDemoStudent: StudentProfile = rawDemo
        ? {
            ...baseDemo,
            ...rawDemo,
            pin: TEACHER_DEMO_PIN,
            pinUsed: true,
            name: rawDemo.name?.trim() || baseDemo.name,
            writtenLetters: Array.isArray(rawDemo.writtenLetters) ? rawDemo.writtenLetters : [],
            coloredLetters: Array.isArray(rawDemo.coloredLetters) ? rawDemo.coloredLetters : [],
            completedAssignmentIds: Array.isArray(rawDemo.completedAssignmentIds)
              ? rawDemo.completedAssignmentIds
              : [],
            customPhotoDataUrl: sanitizeCustomPhotoDataUrl(rawDemo.customPhotoDataUrl),
            voiceRecordings: sanitizeVoiceRecordings(rawDemo.voiceRecordings),
            writingClips: sanitizeWritingClips(rawDemo.writingClips),
            teacherPoints:
              typeof rawDemo.teacherPoints === 'number'
                ? Math.max(0, Math.round(rawDemo.teacherPoints))
                : 0,
            pointsLog: sanitizePointsLog(rawDemo.pointsLog),
          }
        : baseDemo;

      return {
        teacherPasscodeHash: parsed.teacherPasscodeHash ?? null,
        teacherPasscodeSalt: parsed.teacherPasscodeSalt ?? null,
        approvedPins: loadedPins,
        students,
        teacherDemoStudent,
        games: mergedGames,
        videos: mergedVideos.length > 0 ? mergedVideos : initialVideos,
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
        meetSession: sanitizeMeetSession((parsed as Record<string, unknown>).meetSession),
      };
    } catch {
      // Fallback to fresh store if file is unreadable
    }
  }
  const defaultPins = [...DEFAULT_APPROVED_PINS];
  const fresh: StoreData = {
    teacherPasscodeHash: null,
    teacherPasscodeSalt: null,
    approvedPins: defaultPins,
    students: createInitialStudents(defaultPins),
    teacherDemoStudent: createTeacherDemoStudent(),
    games: createInitialGames(),
    videos: createInitialVideos(),
    assignments: [],
    meetSession: createDefaultMeetSession(),
  };
  saveStore(fresh);
  return fresh;
}

function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

const store: StoreData = loadStore();

// In-memory session stores (Bearer tokens held in client React state)
interface StudentSession {
  pin: string;
  createdAt: number;
}
const studentSessions = new Map<string, StudentSession>();
const teacherSessions = new Set<string>();

// SSE Clients for real-time Teacher <-> Student synchronization
const sseClients = new Set<Response>();

function broadcastSyncEvent(eventType: string, detail?: Record<string, unknown>): void {
  const payload = JSON.stringify({
    type: eventType,
    timestamp: Date.now(),
    ...(detail ?? {}),
  });
  for (const client of sseClients) {
    try {
      client.write(`event: sync\ndata: ${payload}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

function computeBadges(student: StudentProfile): string[] {
  const earned = new Set<string>(student.badges);
  if (student.stars >= 1) earned.add('first-star');
  if (student.stars >= 10) earned.add('star-collector');
  if (student.stars >= 25) earned.add('golden-sprout');
  if (student.completedLetters.length >= 7) earned.add('letter-explorer');
  if (student.completedLetters.length >= 14) earned.add('half-alphabet');
  if (student.completedLetters.length >= 28) earned.add('alphabet-master');
  if (student.watchedVideoIds.length >= 2) earned.add('curious-listener');
  if (student.completedGameIds.length >= 3) earned.add('game-champion');
  return Array.from(earned);
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function verifyPasscode(passcode: string, salt: string, expectedHash: string): boolean {
  const actualBuf = Buffer.from(hashPasscode(passcode, salt), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function getStudentByPin(pin: string): StudentProfile | undefined {
  if (pin === TEACHER_DEMO_PIN) return store.teacherDemoStudent;
  return store.students[pin];
}

function requireStudentAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول برقمك السري أولاً.' });
    return;
  }
  const session = studentSessions.get(token);
  if (!session || !getStudentByPin(session.pin)) {
    res.status(401).json({ error: 'انتهت الجلسة، يرجى إدخال الرقم السري مجدداً.' });
    return;
  }
  (req as Request & { studentPin: string }).studentPin = session.pin;
  next();
}

function requireTeacherAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token || !teacherSessions.has(token)) {
    res.status(401).json({ error: 'يتطلب صلاحية دخول المعلمة.' });
    return;
  }
  next();
}

function isValidSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '[::1]' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // SSE stream for live synchronization between Student App and Teacher Dashboard
  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // Public curriculum & enabled games/videos (no student PII or PINs exposed)
  app.get('/api/public/content', (_req, res) => {
    res.json({
      games: store.games.filter((g) => g.enabled),
      videos: store.videos.filter((v) => v.enabled),
      assignments: store.assignments,
      approvedPinsCount: store.approvedPins.length,
      meetSession: store.meetSession,
    });
  });

  // Reliable Arabic TTS audio proxy with bounded in-memory cache so pronunciation works on all devices
  const ttsAudioCache = new Map<string, Buffer>();
  const SAFE_TTS_TEXT_RE = /^[\u0600-\u06FF\s0-9٠-٩A-Za-z.,،؛:!؟?\-()·«»/]+$/u;

  app.get('/api/tts', async (req, res) => {
    const rawText = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawText || rawText.length > 160 || !SAFE_TTS_TEXT_RE.test(rawText)) {
      res.status(400).json({ error: 'النص المطلوب للنطق غير صالح.' });
      return;
    }

    const cached = ttsAudioCache.get(rawText);
    if (cached) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached);
      return;
    }

    try {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=ar&client=gtx&q=${encodeURIComponent(
        rawText
      )}`;
      const upstream = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(4000),
      });
      if (!upstream.ok) {
        res.status(503).json({ error: 'تعذر جلب الصوت مؤقتاً.' });
        return;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      if (buffer.length === 0) {
        res.status(503).json({ error: 'ملف الصوت فارغ.' });
        return;
      }
      if (ttsAudioCache.size >= 300) {
        const oldestKey = ttsAudioCache.keys().next().value;
        if (oldestKey) ttsAudioCache.delete(oldestKey);
      }
      ttsAudioCache.set(rawText, buffer);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch {
      res.status(503).json({ error: 'تعذر تشغيل خدمة الصوت مؤقتاً.' });
    }
  });

  // Check if a remembered returning student name still exists (never exposes PINs or stats)
  app.post('/api/student/check-returning-name', (req, res) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!rawName) {
      res.json({ exists: false, studentPreview: null });
      return;
    }
    const match = Object.values(store.students).find((s) => s.name === rawName);
    if (!match) {
      res.json({ exists: false, studentPreview: null });
      return;
    }
    res.json({
      exists: true,
      studentPreview: {
        name: match.name,
        avatarId: match.avatarId,
        avatarCustomization: match.avatarCustomization,
        customPhotoDataUrl: match.customPhotoDataUrl,
      },
    });
  });

  // Look up an approved PIN to distinguish first-time setup vs returning student
  app.post('/api/student/lookup-pin', (req, res) => {
    const rawPin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const expectedStudentName =
      typeof req.body?.expectedStudentName === 'string'
        ? req.body.expectedStudentName.trim()
        : '';
    const studentMode =
      req.body?.studentMode === 'new' || req.body?.studentMode === 'returning'
        ? req.body.studentMode
        : undefined;

    if (!store.approvedPins.includes(rawPin)) {
      res.status(401).json({
        errorCode: 'INVALID_PIN',
        error: 'الرمز خاطئ! هذا الرقم السري غير صحيح، تأكد من الرمز الجديد من معلمتك ثم حاول مجدداً.',
      });
      return;
    }

    const existing = store.students[rawPin];
    const alreadyTaken = Boolean(existing.name) || Boolean(existing.pinUsed);

    if (studentMode === 'new' && alreadyTaken) {
      res.status(409).json({
        errorCode: 'PIN_ALREADY_TAKEN',
        error:
          'عذراً! هذا الرقم السري مكرر ومستخدم لطالب آخر بالفعل، لا يُقبل للطالب الجديد. اطلب من معلمتك رقماً سرياً غير مستخدم.',
      });
      return;
    }

    if (studentMode === 'returning' && !existing.name) {
      res.status(404).json({
        errorCode: 'PIN_NOT_REGISTERED',
        error: 'هذا الرقم جديد ولم يُسجَّل به أي طالب بعد! اختر «طالب جديد (أول مرة)» للتسجيل.',
      });
      return;
    }

    if (expectedStudentName && existing.name !== expectedStudentName) {
      res.status(403).json({
        errorCode: 'WRONG_USUAL_PIN',
        error: `الرمز خاطئ! هذا الرمز ليس رمزك المعتاد يا ${expectedStudentName}، لا يمكنك الدخول برمز مختلف.`,
      });
      return;
    }

    const isFirstTime = !existing.name;

    res.json({
      isFirstTime,
      studentPreview: existing.name
        ? {
            name: existing.name,
            avatarId: existing.avatarId,
            avatarCustomization: existing.avatarCustomization,
            customPhotoDataUrl: existing.customPhotoDataUrl,
          }
        : null,
    });
  });

  // Student login using one of the approved PINs with independent per-PIN persistence
  // First-time PIN: saves name, character/customization, and optional custom photo (rejects duplicate/taken PINs).
  // Returning PIN: refuses external profile edits and rejects wrong/unusual PIN if expectedStudentName is enforced.
  app.post('/api/student/login', (req, res) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawAvatar = typeof req.body?.avatarId === 'string' ? req.body.avatarId : '';
    const rawPin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const expectedStudentName =
      typeof req.body?.expectedStudentName === 'string'
        ? req.body.expectedStudentName.trim()
        : '';
    const isNewStudent = req.body?.isNewStudent === true;

    if (!store.approvedPins.includes(rawPin)) {
      res.status(401).json({
        errorCode: 'INVALID_PIN',
        error: 'الرمز خاطئ! هذا الرقم السري غير صحيح، تأكد من الرمز الجديد من معلمتك ثم حاول مجدداً.',
      });
      return;
    }

    const existing = store.students[rawPin];
    const alreadyTaken = Boolean(existing.name) || Boolean(existing.pinUsed);

    if ((isNewStudent || (!expectedStudentName && rawName.length > 0)) && alreadyTaken) {
      res.status(409).json({
        errorCode: 'PIN_ALREADY_TAKEN',
        error:
          'عذراً! هذا الرقم السري مكرر ومستخدم لطالب آخر بالفعل، لا يمكن التسجيل برقم مكرر.',
      });
      return;
    }

    if (expectedStudentName) {
      const expectedExists = Object.values(store.students).some(
        (s) => s.name === expectedStudentName
      );
      if (!expectedExists) {
        res.status(404).json({
          errorCode: 'PROFILE_RESET',
          error: 'تمت إعادة ضبط هذا الحساب من المعلمة، يرجى التسجيل برقمك السري من البداية.',
        });
        return;
      }
      if (existing.name !== expectedStudentName) {
        res.status(403).json({
          errorCode: 'WRONG_USUAL_PIN',
          error: `الرمز خاطئ! هذا الرمز ليس رمزك المعتاد يا ${expectedStudentName}، لا يمكنك الدخول برمز غير رمزك.`,
        });
        return;
      }
    }

    if (!existing.name) {
      const resolvedName = rawName.slice(0, 40);
      if (!resolvedName) {
        res.status(400).json({
          error: 'من فضلك اكتب اسمك الجميل في خانة "ما هو اسمك؟" لنرحب بك!',
        });
        return;
      }

      const hasPhotoField =
        typeof req.body?.customPhotoDataUrl === 'string' &&
        req.body.customPhotoDataUrl.trim().length > 0;
      const cleanPhoto = hasPhotoField
        ? sanitizeCustomPhotoDataUrl(req.body.customPhotoDataUrl)
        : undefined;
      if (hasPhotoField && !cleanPhoto) {
        res.status(400).json({
          error: 'صيغة الصورة غير مدعومة أو حجمها كبير جداً. يرجى اختيار صورة PNG أو JPG أو WebP.',
        });
        return;
      }

      const resolvedAvatar: AvatarId = VALID_AVATARS.includes(rawAvatar as AvatarId)
        ? (rawAvatar as AvatarId)
        : 'star';

      existing.name = resolvedName;
      existing.avatarId = resolvedAvatar;
      existing.avatarCustomization = sanitizeAvatarCustomization(
        req.body?.avatarCustomization,
        resolvedAvatar
      );
      if (cleanPhoto) {
        existing.customPhotoDataUrl = cleanPhoto;
      } else {
        delete existing.customPhotoDataUrl;
      }
    }

    existing.pinUsed = true;
    existing.lastActiveAt = new Date().toISOString();
    existing.badges = computeBadges(existing);
    saveStore(store);

    const token = crypto.randomBytes(32).toString('hex');
    studentSessions.set(token, { pin: rawPin, createdAt: Date.now() });

    broadcastSyncEvent('student:login', { pin: rawPin });

    res.json({
      token,
      student: existing,
    });
  });

  app.post('/api/student/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      studentSessions.delete(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/student/me', requireStudentAuth, (req, res) => {
    const pin = (req as Request & { studentPin: string }).studentPin;
    res.json({
      student: getStudentByPin(pin)!,
      games: store.games.filter((g) => g.enabled),
      videos: store.videos.filter((v) => v.enabled),
      assignments: store.assignments,
      meetSession: store.meetSession,
    });
  });

  app.post('/api/student/profile', requireStudentAuth, (req, res) => {
    const pin = (req as Request & { studentPin: string }).studentPin;
    const student = getStudentByPin(pin)!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 40) : '';
    const avatarId = typeof req.body?.avatarId === 'string' ? req.body.avatarId : '';

    if (name) student.name = name;
    if (VALID_AVATARS.includes(avatarId as AvatarId)) {
      student.avatarId = avatarId as AvatarId;
    }
    if (req.body?.avatarCustomization) {
      student.avatarCustomization = sanitizeAvatarCustomization(
        req.body.avatarCustomization,
        student.avatarId
      );
    }
    if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'customPhotoDataUrl')) {
      const rawPhoto = req.body.customPhotoDataUrl;
      if (rawPhoto === null || rawPhoto === '') {
        delete student.customPhotoDataUrl;
      } else {
        const cleanPhoto = sanitizeCustomPhotoDataUrl(rawPhoto);
        if (!cleanPhoto) {
          res.status(400).json({
            error: 'صيغة الصورة غير مدعومة أو حجمها كبير جداً. يرجى اختيار صورة PNG أو JPG أو WebP.',
          });
          return;
        }
        student.customPhotoDataUrl = cleanPhoto;
      }
    }
    student.lastActiveAt = new Date().toISOString();
    saveStore(store);
    broadcastSyncEvent('student:updated', { pin });
    res.json({ student });
  });

  // Mark an Arabic letter practiced (and/or written) & award a star on first completion
  app.post('/api/student/progress/letter', requireStudentAuth, (req, res) => {
    const pin = (req as Request & { studentPin: string }).studentPin;
    const student = getStudentByPin(pin)!;
    const letter = typeof req.body?.letter === 'string' ? req.body.letter.trim() : '';
    const practicedWriting = Boolean(req.body?.practicedWriting);
    const practicedColoring = Boolean(req.body?.practicedColoring);

    if (!ARABIC_28_LETTERS.includes(letter)) {
      res.status(400).json({ error: 'الحرف المحدد غير صالح.' });
      return;
    }

    let starsAdded = 0;
    if (!student.completedLetters.includes(letter)) {
      student.completedLetters.push(letter);
      student.stars += 1;
      starsAdded += 1;
    }
    if (practicedWriting && !student.writtenLetters.includes(letter)) {
      student.writtenLetters.push(letter);
      student.stars += 1;
      starsAdded += 1;
    }
    if (practicedColoring) {
      if (!Array.isArray(student.coloredLetters)) {
        student.coloredLetters = [];
      }
      if (!student.coloredLetters.includes(letter)) {
        student.coloredLetters.push(letter);
        student.stars += 1;
        starsAdded += 1;
      }
    }

    // Auto-complete matching letter homework assignments
    for (const hw of store.assignments) {
      if (
        hw.type === 'letter' &&
        hw.targetLetter === letter &&
        !student.completedAssignmentIds.includes(hw.id)
      ) {
        student.completedAssignmentIds.push(hw.id);
        student.stars += hw.starReward;
        starsAdded += hw.starReward;
      }
    }

    student.lastActiveAt = new Date().toISOString();
    student.badges = computeBadges(student);
    saveStore(store);
    broadcastSyncEvent('student:progress', { pin });

    res.json({ student, starsAdded });
  });

  // Record game completion and award stars
  app.post('/api/student/progress/game', requireStudentAuth, (req, res) => {
    const pin = (req as Request & { studentPin: string }).studentPin;
    const student = getStudentByPin(pin)!;
    const gameId = typeof req.body?.gameId === 'string' ? req.body.gameId.trim() : '';
    const score = typeof req.body?.score === 'number' ? Math.max(0, Math.min(100, Math.round(req.body.score))) : 0;
    const practicedLetters: string[] = Array.isArray(req.body?.practicedLetters)
      ? req.body.practicedLetters.filter((l: unknown): l is string => typeof l === 'string' && ARABIC_28_LETTERS.includes(l))
      : [];

    const game = store.games.find((g) => g.id === gameId && g.enabled);
    if (!game) {
      res.status(404).json({ error: 'اللعبة غير موجودة أو غير مفعّلة حالياً.' });
      return;
    }

    let starsEarned = score >= 50 ? game.starReward : 1;
    student.stars += starsEarned;
    if (!student.completedGameIds.includes(game.id)) {
      student.completedGameIds.push(game.id);
    }
    for (const letter of practicedLetters) {
      if (!student.completedLetters.includes(letter)) {
        student.completedLetters.push(letter);
      }
    }

    // Auto-complete matching game homework assignments
    for (const hw of store.assignments) {
      if (
        hw.type === 'game' &&
        hw.refId === game.id &&
        !student.completedAssignmentIds.includes(hw.id)
      ) {
        student.completedAssignmentIds.push(hw.id);
        student.stars += hw.starReward;
        starsEarned += hw.starReward;
      }
    }

    student.gameHistory.unshift({
      gameId: game.id,
      title: game.title,
      score,
      starsEarned,
      playedAt: new Date().toISOString(),
    });
    student.gameHistory = student.gameHistory.slice(0, 20);
    student.lastActiveAt = new Date().toISOString();
    student.badges = computeBadges(student);
    saveStore(store);
    broadcastSyncEvent('student:progress', { pin });

    res.json({ student, starsEarned });
  });

  // Record video watch completion and award star
  app.post('/api/student/progress/video', requireStudentAuth, (req, res) => {
    const pin = (req as Request & { studentPin: string }).studentPin;
    const student = getStudentByPin(pin)!;
    const videoId = typeof req.body?.videoId === 'string' ? req.body.videoId.trim() : '';

    const video = store.videos.find((v) => v.id === videoId && v.enabled);
    if (!video) {
      res.status(404).json({ error: 'الفيديو غير موجود.' });
      return;
    }

    let starsEarned = 0;
    if (!student.watchedVideoIds.includes(video.id)) {
      student.watchedVideoIds.push(video.id);
      starsEarned = video.starReward;
      student.stars += starsEarned;
    }

    // Auto-complete matching video homework assignments
    for (const hw of store.assignments) {
      if (
        hw.type === 'video' &&
        hw.refId === video.id &&
        !student.completedAssignmentIds.includes(hw.id)
      ) {
        student.completedAssignmentIds.push(hw.id);
        student.stars += hw.starReward;
        starsEarned += hw.starReward;
      }
    }

    student.lastActiveAt = new Date().toISOString();
    student.badges = computeBadges(student);
    saveStore(store);
    broadcastSyncEvent('student:progress', { pin });

    res.json({ student, starsEarned, alreadyWatched: starsEarned === 0 });
  });

  // Save a student's voice recording reading a letter (synced live to Teacher Dashboard)
  app.post('/api/student/voice-recordings', requireStudentAuth, (req, res) => {
    const pin = (req as Request & { studentPin: string }).studentPin;
    const student = getStudentByPin(pin)!;
    const letter = typeof req.body?.letter === 'string' ? req.body.letter.trim() : '';
    const audioDataUrl = sanitizeAudioDataUrl(req.body?.audioDataUrl);
    const durationSec =
      typeof req.body?.durationSec === 'number'
        ? Math.max(1, Math.min(20, Math.round(req.body.durationSec)))
        : 2;

    if (!ARABIC_28_LETTERS.includes(letter)) {
      res.status(400).json({ error: 'الحرف المحدد غير صالح.' });
      return;
    }

    if (!audioDataUrl) {
      res.status(400).json({
        error: 'تعذر حفظ التسجيل الصوتي؛ يرجى إعادة التسجيل لمدة قصيرة بصيغة صوتية صالحة.',
      });
      return;
    }

    const entry: VoiceRecordingEntry = {
      id: `rec-${crypto.randomUUID().slice(0, 8)}`,
      letter,
      audioDataUrl,
      durationSec,
      recordedAt: new Date().toISOString(),
    };

    student.voiceRecordings = [entry, ...(student.voiceRecordings ?? [])].slice(0, 20);
    if (!student.completedLetters.includes(letter)) {
      student.completedLetters.push(letter);
      student.stars += 1;
    }
    student.lastActiveAt = new Date().toISOString();
    student.badges = computeBadges(student);
    saveStore(store);
    broadcastSyncEvent('student:voice-recording', { pin, letter });

    res.status(201).json({ recording: entry, student });
  });

  // Save a student's handwriting replay clip (both correct & incorrect) for the teacher "كيف أكتب" section
  app.post('/api/student/writing-clips', requireStudentAuth, (req, res) => {
    const pin = (req as Request & { studentPin: string }).studentPin;
    const student = getStudentByPin(pin)!;
    const letter = typeof req.body?.letter === 'string' ? req.body.letter.trim() : '';
    const status =
      req.body?.status === 'correct' ||
      req.body?.status === 'incorrect' ||
      req.body?.status === 'incomplete'
        ? req.body.status
        : null;
    const accuracy =
      typeof req.body?.accuracy === 'number' && Number.isFinite(req.body.accuracy)
        ? Math.max(0, Math.min(100, Math.round(req.body.accuracy)))
        : 0;
    const durationMs =
      typeof req.body?.durationMs === 'number' && Number.isFinite(req.body.durationMs)
        ? Math.max(200, Math.min(120_000, Math.round(req.body.durationMs)))
        : 1500;
    const strokes = sanitizeWritingStrokes(req.body?.strokes);

    if (!ARABIC_28_LETTERS.includes(letter)) {
      res.status(400).json({ error: 'الحرف المحدد غير صالح.' });
      return;
    }
    if (!status || strokes.length === 0) {
      res.status(400).json({ error: 'مقطع الكتابة غير مكتمل.' });
      return;
    }

    const clip: WritingClipEntry = {
      id: `write-${crypto.randomUUID().slice(0, 8)}`,
      letter,
      status,
      accuracy,
      durationMs,
      strokes,
      recordedAt: new Date().toISOString(),
    };

    student.writingClips = [clip, ...(student.writingClips ?? [])].slice(0, 35);
    student.lastActiveAt = new Date().toISOString();
    saveStore(store);
    broadcastSyncEvent('student:writing-clip', { pin, letter, status });

    res.status(201).json({ clip, student });
  });

  // Teacher auth status (indicates whether env passcode or first-run claimed hash exists)
  app.get('/api/teacher/auth-status', (_req, res) => {
    const envPass = process.env.TEACHER_PASSCODE?.trim();
    const configured = Boolean(envPass || (store.teacherPasscodeHash && store.teacherPasscodeSalt));
    res.json({ configured });
  });

  // First-run teacher passcode claim (only when env TEACHER_PASSCODE is unset and no hash claimed yet)
  app.post('/api/teacher/setup', (req, res) => {
    const envPass = process.env.TEACHER_PASSCODE?.trim();
    if (envPass || (store.teacherPasscodeHash && store.teacherPasscodeSalt)) {
      res.status(409).json({ error: 'تم إعداد رمز المعلمة مسبقاً.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 40) {
      res.status(400).json({ error: 'يرجى اختيار رمز للمعلمة مكون من 4 أحرف أو أرقام على الأقل.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscode(passcode, salt);
    store.teacherPasscodeSalt = salt;
    store.teacherPasscodeHash = hash;
    saveStore(store);

    const token = crypto.randomBytes(32).toString('hex');
    teacherSessions.add(token);
    res.json({ token });
  });

  app.post('/api/teacher/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const envPass = process.env.TEACHER_PASSCODE?.trim();

    let valid = false;
    if (envPass) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPass);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (store.teacherPasscodeHash && store.teacherPasscodeSalt) {
      valid = verifyPasscode(passcode, store.teacherPasscodeSalt, store.teacherPasscodeHash);
    } else {
      res.status(400).json({ error: 'يرجى إعداد رمز المعلمة أولاً.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'رمز المعلمة غير صحيح.' });
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    teacherSessions.add(token);
    res.json({ token });
  });

  // Teacher dashboard state
  app.get('/api/teacher/state', requireTeacherAuth, (_req, res) => {
    const orderedStudents = store.approvedPins.map((pin) => store.students[pin]);
    res.json({
      students: orderedStudents,
      games: store.games,
      videos: store.videos,
      assignments: store.assignments,
      approvedPins: store.approvedPins,
      meetSession: store.meetSession,
    });
  });

  // Teacher shares/updates/stops a live Google Meet session for students
  app.post('/api/teacher/meet', requireTeacherAuth, (req, res) => {
    const isActive = Boolean(req.body?.isActive);
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 80)
        : 'لقاء Google Meet التفاعلي';
    const rawLetter = typeof req.body?.targetLetter === 'string' ? req.body.targetLetter.trim() : 'أ';
    const targetLetter = ARABIC_28_LETTERS.includes(rawLetter) ? rawLetter : 'أ';
    const note =
      typeof req.body?.note === 'string' && req.body.note.trim()
        ? req.body.note.trim().slice(0, 220)
        : 'أهلاً بأبطال براعم المستقبل! اضغطوا على زر الدخول للانضمام إلى اجتماع Google Meet مع المعلمة.';

    let meetingUri = typeof req.body?.meetingUri === 'string' ? req.body.meetingUri.trim() : '';
    let meetingCode = typeof req.body?.meetingCode === 'string' ? req.body.meetingCode.trim().slice(0, 40) : '';
    const spaceName =
      typeof req.body?.spaceName === 'string' && req.body.spaceName.trim()
        ? req.body.spaceName.trim().slice(0, 80)
        : undefined;

    if (!meetingUri && meetingCode) {
      const cleanCode = meetingCode.replace(/[^a-zA-Z0-9-]/g, '');
      if (cleanCode) {
        meetingCode = cleanCode;
        meetingUri = `https://meet.google.com/${cleanCode}`;
      }
    }
    if (meetingUri && !meetingCode) {
      meetingCode = normalizeMeetCodeFromUri(meetingUri);
    }

    if (isActive && (!meetingUri || !isValidSafeHttpUrl(meetingUri))) {
      res.status(400).json({
        error: 'يرجى إنشاء اجتماع Google Meet أو إدخال رابط اجتماع صحيح يبدأ بـ https://.',
      });
      return;
    }

    store.meetSession = {
      isActive,
      title,
      targetLetter,
      meetingUri: meetingUri && isValidSafeHttpUrl(meetingUri) ? meetingUri.slice(0, 240) : '',
      meetingCode,
      spaceName,
      note,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    broadcastSyncEvent('meet:updated', { isActive });
    res.json({ meetSession: store.meetSession });
  });

  // Teacher awards or adjusts stars/points for a student PIN ("نقاطي سر سعادتي")
  app.post('/api/teacher/students/:pin/stars', requireTeacherAuth, (req, res) => {
    const pin = req.params.pin;
    if (!store.approvedPins.includes(pin)) {
      res.status(404).json({ error: 'الرقم السري غير موجود.' });
      return;
    }
    const rawDelta = typeof req.body?.delta === 'number' ? Math.round(req.body.delta) : 0;
    const delta = Math.max(-20, Math.min(20, rawDelta));
    const badgeId = typeof req.body?.badgeId === 'string' ? req.body.badgeId.trim() : '';
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 100)
        : delta >= 0
          ? 'إجابة ومشاركة متميزة'
          : 'تعديل النقاط من المعلمة';
    const student = store.students[pin];

    if (delta !== 0) {
      student.stars = Math.max(0, student.stars + delta);
      student.teacherPoints = Math.max(0, (student.teacherPoints ?? 0) + delta);
      const entry: PointAwardEntry = {
        id: `pts-${crypto.randomUUID().slice(0, 8)}`,
        delta,
        reason,
        awardedAt: new Date().toISOString(),
      };
      student.pointsLog = [entry, ...(student.pointsLog ?? [])].slice(0, 30);
    }
    if (badgeId && !student.badges.includes(badgeId)) {
      student.badges.push(badgeId);
    }
    student.badges = computeBadges(student);
    saveStore(store);
    broadcastSyncEvent('teacher:student-updated', { pin });
    res.json({ student });
  });

  // Bulk ClassDojo-style award/adjust points for multiple students or whole class
  app.post('/api/teacher/students/bulk-stars', requireTeacherAuth, (req, res) => {
    const rawPins = Array.isArray(req.body?.pins) ? req.body.pins : [];
    const targetPins = Array.from(
      new Set(
        rawPins
          .map((p: unknown) => (typeof p === 'string' ? p.trim() : ''))
          .filter((p: string) => store.approvedPins.includes(p))
      )
    ) as string[];

    if (targetPins.length === 0) {
      res.status(400).json({ error: 'يرجى تحديد طالب واحد على الأقل.' });
      return;
    }

    const rawDelta = typeof req.body?.delta === 'number' ? Math.round(req.body.delta) : 0;
    const delta = Math.max(-20, Math.min(20, rawDelta));
    if (delta === 0) {
      res.status(400).json({ error: 'قيمة النقاط يجب أن تختلف عن الصفر.' });
      return;
    }

    const badgeId = typeof req.body?.badgeId === 'string' ? req.body.badgeId.trim() : '';
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 100)
        : delta >= 0
          ? 'مكافأة جماعية من المعلمة'
          : 'ملاحظة سلوكية';

    const now = new Date().toISOString();
    const updatedStudents: StudentProfile[] = [];

    for (const pin of targetPins) {
      const student = store.students[pin];
      student.stars = Math.max(0, student.stars + delta);
      student.teacherPoints = Math.max(0, (student.teacherPoints ?? 0) + delta);
      const entry: PointAwardEntry = {
        id: `pts-${crypto.randomUUID().slice(0, 8)}`,
        delta,
        reason,
        awardedAt: now,
      };
      student.pointsLog = [entry, ...(student.pointsLog ?? [])].slice(0, 30);
      if (badgeId && !student.badges.includes(badgeId)) {
        student.badges.push(badgeId);
      }
      student.badges = computeBadges(student);
      updatedStudents.push(student);
    }

    saveStore(store);
    broadcastSyncEvent('teacher:student-updated', { pins: targetPins });
    res.json({ students: updatedStudents });
  });

  // Clear all ClassDojo / star points across all students
  app.post('/api/teacher/students/clear-all-points', requireTeacherAuth, (_req, res) => {
    for (const pin of store.approvedPins) {
      const student = store.students[pin];
      student.stars = 0;
      student.teacherPoints = 0;
      student.pointsLog = [];
      student.badges = computeBadges(student).filter(
        (b) => b !== 'first-star' && b !== 'star-collector' && b !== 'golden-sprout'
      );
    }
    saveStore(store);
    broadcastSyncEvent('teacher:student-updated', { clearedAllPoints: true });
    res.json({ students: store.approvedPins.map((pin) => store.students[pin]) });
  });

  // Teacher sets a student's display name for ClassDojo & tracking
  app.post('/api/teacher/students/:pin/label', requireTeacherAuth, (req, res) => {
    const pin = req.params.pin;
    if (!store.approvedPins.includes(pin)) {
      res.status(404).json({ error: 'الطالب غير موجود.' });
      return;
    }
    const rawLabel =
      typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 40) : '';
    const student = store.students[pin];
    if (rawLabel) {
      student.teacherLabel = rawLabel;
      if (student.name) {
        student.name = rawLabel;
      }
    } else {
      delete student.teacherLabel;
    }
    saveStore(store);
    broadcastSyncEvent('teacher:student-updated', { pin });
    res.json({ student });
  });

  // Teacher changes a student's PIN while keeping all progress and immediately invalidating old sessions
  app.post('/api/teacher/students/:pin/pin', requireTeacherAuth, (req, res) => {
    const oldPin = req.params.pin;
    if (!store.approvedPins.includes(oldPin) || !store.students[oldPin]) {
      res.status(404).json({ error: 'الطالب أو الرقم السري غير موجود.' });
      return;
    }

    const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';
    if (!PIN_FORMAT_RE.test(newPin)) {
      res.status(400).json({
        error: 'يرجى إدخال رمز سري جديد من الأرقام فقط (من رقمين إلى 6 أرقام).',
      });
      return;
    }
    if (newPin === TEACHER_DEMO_PIN) {
      res.status(400).json({
        error: 'الرمز 0000 مخصص لنسخة المعلمة التجريبية فقط، يرجى اختيار رمز آخر.',
      });
      return;
    }
    if (newPin === oldPin) {
      res.status(400).json({ error: 'الرمز الجديد مطابق للرمز الحالي.' });
      return;
    }
    if (store.approvedPins.includes(newPin) || store.students[newPin]) {
      res.status(400).json({
        error: 'هذا الرمز مستخدم بالفعل لطالب آخر، يرجى اختيار رمز مختلف.',
      });
      return;
    }

    const existingStudent = store.students[oldPin];
    const migratedStudent: StudentProfile = {
      ...existingStudent,
      pin: newPin,
    };
    store.students[newPin] = migratedStudent;
    delete store.students[oldPin];
    store.approvedPins = store.approvedPins.map((p) => (p === oldPin ? newPin : p));

    for (const [tok, sess] of studentSessions.entries()) {
      if (sess.pin === oldPin) {
        studentSessions.delete(tok);
      }
    }

    saveStore(store);
    broadcastSyncEvent('teacher:student-pin-changed', { oldPin, newPin });
    res.json({ student: migratedStudent, approvedPins: store.approvedPins });
  });

  // Teacher-only demo student session (PIN 0000) for "نسخة الطالب" section inside Teacher Dashboard
  app.post('/api/teacher/demo-student-session', requireTeacherAuth, (_req, res) => {
    const token = crypto.randomBytes(32).toString('hex');
    studentSessions.set(token, { pin: TEACHER_DEMO_PIN, createdAt: Date.now() });
    res.json({
      token,
      student: store.teacherDemoStudent,
      games: store.games.filter((g) => g.enabled),
      videos: store.videos.filter((v) => v.enabled),
      assignments: store.assignments,
      meetSession: store.meetSession,
    });
  });

  // Reset Teacher demo student (0000) progress back to fresh state
  app.post('/api/teacher/demo-student-reset', requireTeacherAuth, (_req, res) => {
    store.teacherDemoStudent = createTeacherDemoStudent();
    saveStore(store);
    res.json({ student: store.teacherDemoStudent });
  });

  // Teacher deletes a voice recording entry
  app.delete(
    '/api/teacher/students/:pin/voice-recordings/:recId',
    requireTeacherAuth,
    (req, res) => {
      const { pin, recId } = req.params;
      if (!store.approvedPins.includes(pin)) {
        res.status(404).json({ error: 'الرقم السري غير موجود.' });
        return;
      }
      const student = store.students[pin];
      student.voiceRecordings = (student.voiceRecordings ?? []).filter(
        (rec) => rec.id !== recId
      );
      saveStore(store);
      broadcastSyncEvent('teacher:student-updated', { pin });
      res.json({ student });
    }
  );

  // Teacher deletes a writing replay clip
  app.delete(
    '/api/teacher/students/:pin/writing-clips/:clipId',
    requireTeacherAuth,
    (req, res) => {
      const { pin, clipId } = req.params;
      if (!store.approvedPins.includes(pin)) {
        res.status(404).json({ error: 'الطالب غير موجود.' });
        return;
      }
      const student = store.students[pin];
      student.writingClips = (student.writingClips ?? []).filter(
        (c) => c.id !== clipId
      );
      saveStore(store);
      broadcastSyncEvent('teacher:student-updated', { pin });
      res.json({ student });
    }
  );

  // Teacher unlocks a used PIN to allow one more login while keeping progress
  app.post('/api/teacher/students/:pin/unlock', requireTeacherAuth, (req, res) => {
    const pin = req.params.pin;
    if (!store.approvedPins.includes(pin)) {
      res.status(404).json({ error: 'الرقم السري غير موجود.' });
      return;
    }
    store.students[pin].pinUsed = false;
    saveStore(store);
    broadcastSyncEvent('teacher:student-updated', { pin });
    res.json({ student: store.students[pin] });
  });

  // Teacher resets a student PIN slot
  app.post('/api/teacher/students/:pin/reset', requireTeacherAuth, (req, res) => {
    const pin = req.params.pin;
    if (!store.approvedPins.includes(pin)) {
      res.status(404).json({ error: 'الرقم السري غير موجود.' });
      return;
    }
    store.students[pin] = {
      pin,
      pinUsed: false,
      name: '',
      avatarId: 'star',
      stars: 0,
      teacherPoints: 0,
      pointsLog: [],
      completedLetters: [],
      writtenLetters: [],
      coloredLetters: [],
      watchedVideoIds: [],
      completedGameIds: [],
      completedAssignmentIds: [],
      badges: [],
      gameHistory: [],
      voiceRecordings: [],
      writingClips: [],
      lastActiveAt: null,
    };
    saveStore(store);
    broadcastSyncEvent('teacher:student-updated', { pin });
    res.json({ student: store.students[pin] });
  });

  // Teacher creates a new custom game
  app.post('/api/teacher/games', requireTeacherAuth, (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
    const subtitle = typeof req.body?.subtitle === 'string' ? req.body.subtitle.trim().slice(0, 160) : '';
    const starReward = typeof req.body?.starReward === 'number' ? Math.max(1, Math.min(5, Math.round(req.body.starReward))) : 2;
    const targetLetter = typeof req.body?.targetLetter === 'string' ? req.body.targetLetter.trim() : 'أ';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 120) : '';
    const rawOptions = Array.isArray(req.body?.options) ? req.body.options : [];
    const options = rawOptions
      .filter((o: unknown): o is string => typeof o === 'string' && o.trim().length > 0)
      .map((o: string) => o.trim().slice(0, 40))
      .slice(0, 4);
    const correctAnswer = typeof req.body?.correctAnswer === 'string' ? req.body.correctAnswer.trim() : '';

    if (!title || !prompt || options.length < 2 || !options.includes(correctAnswer)) {
      res.status(400).json({ error: 'يرجى تعبئة عنوان اللعبة والسؤال وخيارات الإجابة بشكل صحيح.' });
      return;
    }

    const newGame: GameConfig = {
      id: `game-custom-${crypto.randomUUID().slice(0, 8)}`,
      title,
      subtitle: subtitle || `نشاط تفاعلي لحرف ${targetLetter}`,
      mode: 'custom-quiz',
      starReward,
      enabled: true,
      isCustom: true,
      letterRangeLabel: `حرف ${targetLetter}`,
      questions: [
        {
          prompt,
          targetLetter: ARABIC_28_LETTERS.includes(targetLetter) ? targetLetter : 'أ',
          options,
          correctAnswer,
        },
      ],
      createdAt: new Date().toISOString(),
    };

    store.games.push(newGame);
    saveStore(store);
    broadcastSyncEvent('teacher:games-updated');
    res.status(201).json({ game: newGame, games: store.games });
  });

  // Teacher updates game (toggle enabled or change starReward)
  app.patch('/api/teacher/games/:id', requireTeacherAuth, (req, res) => {
    const game = store.games.find((g) => g.id === req.params.id);
    if (!game) {
      res.status(404).json({ error: 'اللعبة غير موجودة.' });
      return;
    }
    if (typeof req.body?.enabled === 'boolean') {
      game.enabled = req.body.enabled;
    }
    if (typeof req.body?.starReward === 'number') {
      game.starReward = Math.max(1, Math.min(5, Math.round(req.body.starReward)));
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      game.title = req.body.title.trim().slice(0, 80);
    }
    saveStore(store);
    broadcastSyncEvent('teacher:games-updated');
    res.json({ game, games: store.games });
  });

  app.delete('/api/teacher/games/:id', requireTeacherAuth, (req, res) => {
    const idx = store.games.findIndex((g) => g.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'اللعبة غير موجودة.' });
      return;
    }
    if (!store.games[idx].isCustom) {
      res.status(400).json({ error: 'لا يمكن حذف الألعاب الأساسية؛ يمكنك إخفاؤها مؤقتاً.' });
      return;
    }
    store.games.splice(idx, 1);
    saveStore(store);
    broadcastSyncEvent('teacher:games-updated');
    res.json({ games: store.games });
  });

  // Teacher adds an educational video
  app.post('/api/teacher/videos', requireTeacherAuth, (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 90) : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 180) : '';
    const categoryRaw = typeof req.body?.category === 'string' ? req.body.category.trim() : 'حروف';
    const category: VideoCategory = (['حروف', 'أناشيد', 'قصص'] as VideoCategory[]).includes(categoryRaw as VideoCategory)
      ? (categoryRaw as VideoCategory)
      : 'حروف';
    const targetLetter = typeof req.body?.targetLetter === 'string' ? req.body.targetLetter.trim().slice(0, 12) : 'أ';
    const starReward = typeof req.body?.starReward === 'number' ? Math.max(1, Math.min(3, Math.round(req.body.starReward))) : 1;
    const rawVideoUrl = typeof req.body?.videoUrl === 'string' ? req.body.videoUrl.trim() : '';

    if (!title) {
      res.status(400).json({ error: 'يرجى إدخال عنوان الفيديو التعليمي.' });
      return;
    }

    if (rawVideoUrl && !isValidSafeHttpUrl(rawVideoUrl)) {
      res.status(400).json({ error: 'رابط الفيديو يجب أن يبدأ بـ https:// وصالح وآمن.' });
      return;
    }

    const thumbByCategory: Record<VideoCategory, string> = {
      'حروف': '/src/assets/images/video_letters_adventure_1796322119067.jpg',
      'أناشيد': '/src/assets/images/video_nasheed_meadow_1796322117380.jpg',
      'قصص': '/src/assets/images/video_story_oasis_1796322119423.jpg',
    };

    const newVideo: VideoItem = {
      id: `vid-custom-${crypto.randomUUID().slice(0, 8)}`,
      title,
      description: description || 'فيديو تعليمي مضاف من المعلمة لأطفال الروضة.',
      category,
      targetLetter: targetLetter || 'أ',
      durationLabel: '١:٠٠ دقيقة',
      durationSeconds: 12,
      starReward,
      thumbnailUrl: thumbByCategory[category],
      videoUrl: rawVideoUrl || undefined,
      scenes: [
        {
          caption: title,
          highlightLetter: ARABIC_28_LETTERS.includes(targetLetter) ? targetLetter : 'أ',
          highlightWord: description || 'هيا نتعلم معاً يا أبطال!',
          durationSec: 6,
        },
        {
          caption: 'أحسنت المشاهدة والاستماع! استعد لحصد نجمتك التشجيعية.',
          highlightLetter: ARABIC_28_LETTERS.includes(targetLetter) ? targetLetter : 'أ',
          highlightWord: 'ممتاز يا بطل الروضة',
          durationSec: 6,
        },
      ],
      enabled: true,
      createdAt: new Date().toISOString(),
    };

    store.videos.push(newVideo);
    saveStore(store);
    broadcastSyncEvent('teacher:videos-updated');
    res.status(201).json({ video: newVideo, videos: store.videos });
  });

  app.patch('/api/teacher/videos/:id', requireTeacherAuth, (req, res) => {
    const video = store.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'الفيديو غير موجود.' });
      return;
    }
    if (typeof req.body?.enabled === 'boolean') {
      video.enabled = req.body.enabled;
    }
    if (typeof req.body?.starReward === 'number') {
      video.starReward = Math.max(1, Math.min(3, Math.round(req.body.starReward)));
    }
    saveStore(store);
    broadcastSyncEvent('teacher:videos-updated');
    res.json({ video, videos: store.videos });
  });

  app.delete('/api/teacher/videos/:id', requireTeacherAuth, (req, res) => {
    const idx = store.videos.findIndex((v) => v.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'الفيديو غير موجود.' });
      return;
    }
    store.videos.splice(idx, 1);
    saveStore(store);
    broadcastSyncEvent('teacher:videos-updated');
    res.json({ videos: store.videos });
  });

  // Teacher creates a homework assignment (by choosing a letter, game, or video)
  app.post('/api/teacher/assignments', requireTeacherAuth, (req, res) => {
    const rawType = typeof req.body?.type === 'string' ? req.body.type.trim() : 'letter';
    const type: AssignmentType = (['letter', 'game', 'video'] as AssignmentType[]).includes(rawType as AssignmentType)
      ? (rawType as AssignmentType)
      : 'letter';
    const targetLetter = typeof req.body?.targetLetter === 'string' ? req.body.targetLetter.trim() : '';
    const refId = typeof req.body?.refId === 'string' ? req.body.refId.trim() : undefined;
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 90) : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 160) : '';
    const starReward =
      typeof req.body?.starReward === 'number'
        ? Math.max(1, Math.min(5, Math.round(req.body.starReward)))
        : 2;

    if (!ARABIC_28_LETTERS.includes(targetLetter)) {
      res.status(400).json({ error: 'يرجى اختيار حرف هجائي صحيح من أ إلى ي.' });
      return;
    }

    let resolvedTitle = rawTitle;
    if (type === 'game') {
      const game = store.games.find((g) => g.id === refId);
      if (!game) {
        res.status(404).json({ error: 'اللعبة المختارة غير موجودة.' });
        return;
      }
      resolvedTitle = resolvedTitle || `واجب لعبة: ${game.title} (حرف ${targetLetter})`;
    } else if (type === 'video') {
      const video = store.videos.find((v) => v.id === refId);
      if (!video) {
        res.status(404).json({ error: 'الفيديو المختار غير موجود.' });
        return;
      }
      resolvedTitle = resolvedTitle || `واجب فيديو: ${video.title} (حرف ${targetLetter})`;
    } else {
      resolvedTitle = resolvedTitle || `واجب نطق وكتابة حرف (${targetLetter})`;
    }

    const assignment: HomeworkAssignment = {
      id: `hw-${crypto.randomUUID().slice(0, 8)}`,
      type,
      title: resolvedTitle,
      targetLetter,
      refId,
      note: note || undefined,
      starReward,
      createdAt: new Date().toISOString(),
    };

    store.assignments.unshift(assignment);
    saveStore(store);
    broadcastSyncEvent('teacher:assignments-updated');
    res.status(201).json({ assignment, assignments: store.assignments });
  });

  app.delete('/api/teacher/assignments/:id', requireTeacherAuth, (req, res) => {
    const idx = store.assignments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'الواجب غير موجود.' });
      return;
    }
    store.assignments.splice(idx, 1);
    saveStore(store);
    broadcastSyncEvent('teacher:assignments-updated');
    res.json({ assignments: store.assignments });
  });

  // Vite middleware in dev, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: false,
          ws: false,
          watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
        },
        appType: 'spa',
      })
    );

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
  httpServer.on('error', (err) => {
    console.error('HTTP server failed to bind:', err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
