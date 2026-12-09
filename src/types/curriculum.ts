export type AvatarId =
  | 'star'
  | 'lion'
  | 'rabbit'
  | 'butterfly'
  | 'cat'
  | 'bird'
  | 'flower'
  | 'car'
  | 'ball'
  | 'gamepad'
  | 'girl'
  | 'boy';

export type HairStyleId =
  | 'pigtails'
  | 'long'
  | 'bob'
  | 'hijab'
  | 'short'
  | 'curly'
  | 'spiky'
  | 'cap';

export type AvatarAccessoryId = 'none' | 'glasses' | 'crown' | 'bow';

export interface AvatarCustomization {
  hairStyle?: HairStyleId;
  hairColor?: string;
  outfitColor?: string;
  skinTone?: string;
  accessory?: AvatarAccessoryId;
  primaryColor?: string;
}

export interface AvatarOption {
  id: AvatarId;
  label: string;
  bgTint: string;
  ringColor: string;
}

export type GameMode =
  | 'letter-catch'
  | 'word-picture'
  | 'letter-order'
  | 'letter-sound'
  | 'cloud-voice'
  | 'custom-quiz';

export interface CustomQuestion {
  prompt: string;
  targetLetter: string;
  options: string[];
  correctAnswer: string;
}

export interface GameConfig {
  id: string;
  title: string;
  subtitle: string;
  mode: GameMode;
  starReward: number;
  enabled: boolean;
  isCustom?: boolean;
  letterRangeLabel: string;
  questions?: CustomQuestion[];
  createdAt: string;
}

export type VideoCategory = 'حروف' | 'أناشيد' | 'قصص';

export interface StoryScene {
  caption: string;
  highlightLetter?: string;
  highlightWord?: string;
  durationSec: number;
}

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  category: VideoCategory;
  targetLetter: string;
  durationLabel: string;
  durationSeconds: number;
  starReward: number;
  thumbnailUrl: string;
  videoUrl?: string;
  scenes: StoryScene[];
  enabled: boolean;
  createdAt: string;
}

export interface GameHistoryEntry {
  gameId: string;
  title: string;
  score: number;
  starsEarned: number;
  playedAt: string;
}

export type AssignmentType = 'letter' | 'game' | 'video';

export interface HomeworkAssignment {
  id: string;
  type: AssignmentType;
  title: string;
  targetLetter: string;
  refId?: string;
  note?: string;
  starReward: number;
  createdAt: string;
}

export interface VoiceRecordingEntry {
  id: string;
  letter: string;
  audioDataUrl: string;
  durationSec: number;
  recordedAt: string;
}

export interface PointAwardEntry {
  id: string;
  delta: number;
  reason: string;
  awardedAt: string;
}

export interface WritingStrokePoint {
  x: number;
  y: number;
  t: number;
}

export interface WritingStroke {
  color: string;
  width: number;
  points: WritingStrokePoint[];
}

export interface WritingClipEntry {
  id: string;
  letter: string;
  status: 'correct' | 'incorrect' | 'incomplete';
  accuracy: number;
  durationMs: number;
  strokes: WritingStroke[];
  recordedAt: string;
}

export interface StudentProfile {
  pin: string;
  pinUsed: boolean;
  name: string;
  teacherLabel?: string;
  avatarId: AvatarId;
  avatarCustomization?: AvatarCustomization;
  customPhotoDataUrl?: string;
  stars: number;
  teacherPoints?: number;
  pointsLog?: PointAwardEntry[];
  completedLetters: string[];
  writtenLetters: string[];
  coloredLetters?: string[];
  watchedVideoIds: string[];
  completedGameIds: string[];
  completedAssignmentIds: string[];
  badges: string[];
  gameHistory: GameHistoryEntry[];
  voiceRecordings?: VoiceRecordingEntry[];
  writingClips?: WritingClipEntry[];
  lastActiveAt: string | null;
}

export interface LiveMeetSession {
  isActive: boolean;
  title: string;
  targetLetter: string;
  meetingUri: string;
  meetingCode: string;
  spaceName?: string;
  note: string;
  updatedAt: string;
}

export interface PublicAppState {
  games: GameConfig[];
  videos: VideoItem[];
  assignments: HomeworkAssignment[];
  approvedPins: string[];
  meetSession?: LiveMeetSession | null;
}

export interface TeacherFullState {
  students: StudentProfile[];
  games: GameConfig[];
  videos: VideoItem[];
  assignments: HomeworkAssignment[];
  approvedPins: string[];
  meetSession: LiveMeetSession;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  requiredStars?: number;
  requiredLetters?: number;
  requiredVideos?: number;
}
