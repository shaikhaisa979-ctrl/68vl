import { useCallback, useEffect, useState } from 'react';
import { StudentDashboard } from './components/StudentDashboard';
import { StudentLoginView } from './components/StudentLoginView';
import { TeacherDashboard } from './components/TeacherDashboard';
import type {
  AssignmentType,
  AvatarCustomization,
  AvatarId,
  GameConfig,
  HomeworkAssignment,
  LiveMeetSession,
  StudentProfile,
  VideoItem,
  WritingStroke,
} from './types/curriculum';
import { saveLastStudentPreview } from './utils/studentHintStorage';

type AppView = 'student-login' | 'student-home' | 'teacher-portal';

export default function App() {
  const [view, setView] = useState<AppView>('student-login');
  const [studentToken, setStudentToken] = useState<string | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [teacherToken, setTeacherToken] = useState<string | null>(null);

  const [games, setGames] = useState<GameConfig[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [assignments, setAssignments] = useState<HomeworkAssignment[]>([]);
  const [meetSession, setMeetSession] = useState<LiveMeetSession | null>(null);
  const [syncTick, setSyncTick] = useState(0);

  const fetchContentAndProfile = useCallback(async () => {
    try {
      if (studentToken) {
        const res = await fetch('/api/student/me', {
          headers: { Authorization: `Bearer ${studentToken}` },
        });
        if (res.status === 401) {
          setStudentToken(null);
          setStudent(null);
          setMeetSession(null);
          setView('student-login');
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setStudent(data.student);
          setGames(data.games);
          setVideos(data.videos);
          setAssignments(Array.isArray(data.assignments) ? data.assignments : []);
          setMeetSession(data.meetSession ?? null);
          return;
        }
      }
      const res = await fetch('/api/public/content');
      if (res.ok) {
        const data = await res.json();
        setGames(data.games);
        setVideos(data.videos);
        setAssignments(Array.isArray(data.assignments) ? data.assignments : []);
        setMeetSession(data.meetSession ?? null);
      }
    } catch {
      // Keep current state on temporary network errors
    }
  }, [studentToken]);

  useEffect(() => {
    fetchContentAndProfile();
  }, [fetchContentAndProfile, syncTick]);

  // Real-time Server-Sent Events subscription between Student App & Teacher Dashboard
  useEffect(() => {
    const source = new EventSource('/api/stream');
    source.addEventListener('sync', () => {
      setSyncTick((prev) => prev + 1);
    });
    return () => {
      source.close();
    };
  }, []);

  const handleStudentLoginSuccess = (token: string, loggedStudent: StudentProfile) => {
    saveLastStudentPreview(loggedStudent);
    setStudentToken(token);
    setStudent(loggedStudent);
    setView('student-home');
  };

  const handleCompleteLetter = async (
    letter: string,
    practicedWriting = false,
    practicedColoring = false
  ) => {
    if (!studentToken) return;
    const res = await fetch('/api/student/progress/letter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ letter, practicedWriting, practicedColoring }),
    });
    if (res.ok) {
      const data = await res.json();
      setStudent(data.student);
    }
  };

  const handleFinishGame = async (
    gameId: string,
    score: number,
    practicedLetters: string[]
  ): Promise<number> => {
    if (!studentToken) return 0;
    const res = await fetch('/api/student/progress/game', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ gameId, score, practicedLetters }),
    });
    if (res.ok) {
      const data = await res.json();
      setStudent(data.student);
      return data.starsEarned ?? 0;
    }
    return 0;
  };

  const handleCompleteVideo = async (
    videoId: string
  ): Promise<{ starsEarned: number; alreadyWatched: boolean }> => {
    if (!studentToken) return { starsEarned: 0, alreadyWatched: false };
    const res = await fetch('/api/student/progress/video', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ videoId }),
    });
    if (res.ok) {
      const data = await res.json();
      setStudent(data.student);
      return {
        starsEarned: data.starsEarned ?? 0,
        alreadyWatched: Boolean(data.alreadyWatched),
      };
    }
    return { starsEarned: 0, alreadyWatched: false };
  };

  const handleSaveVoiceRecording = async (
    letter: string,
    audioDataUrl: string,
    durationSec: number
  ): Promise<boolean> => {
    if (!studentToken) return false;
    const res = await fetch('/api/student/voice-recordings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ letter, audioDataUrl, durationSec }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.student) {
        setStudent(data.student);
      }
      return true;
    }
    return false;
  };

  const handleSaveWritingClip = async (clip: {
    letter: string;
    status: 'correct' | 'incorrect' | 'incomplete';
    accuracy: number;
    durationMs: number;
    strokes: WritingStroke[];
  }) => {
    if (!studentToken) return;
    try {
      const res = await fetch('/api/student/writing-clips', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify(clip),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.student) {
          setStudent(data.student);
        }
      }
    } catch {
      // Ignore transient network failures when saving writing replay clips
    }
  };

  const handleStudentLogout = () => {
    if (studentToken) {
      fetch('/api/student/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentToken}` },
      }).catch(() => {});
    }
    setStudentToken(null);
    setStudent(null);
    setView('student-login');
  };

  const handleQuickAssignHomework = async (params: {
    type: AssignmentType;
    targetLetter: string;
    refId?: string;
    title?: string;
    starReward?: number;
  }): Promise<boolean> => {
    if (!teacherToken) return false;
    const res = await fetch('/api/teacher/assignments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${teacherToken}`,
      },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.assignments)) {
        setAssignments(data.assignments);
      }
      return true;
    }
    return false;
  };

  const handleUpdateProfile = async (payload: {
    name?: string;
    avatarId?: AvatarId;
    avatarCustomization?: AvatarCustomization;
    customPhotoDataUrl?: string | null;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!studentToken) return { ok: false };
    const res = await fetch('/api/student/profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.student) {
      saveLastStudentPreview(data.student);
      setStudent(data.student);
      return { ok: true };
    }
    return { ok: false, error: data.error || 'تعذر حفظ التعديلات.' };
  };

  if (view === 'teacher-portal') {
    return (
      <TeacherDashboard
        teacherToken={teacherToken}
        onTeacherTokenChange={setTeacherToken}
        onBackToStudents={() => {
          setStudentToken(null);
          setStudent(null);
          setView('student-login');
        }}
        syncTick={syncTick}
      />
    );
  }

  if (view === 'student-home' && student && studentToken) {
    return (
      <StudentDashboard
        student={student}
        games={games}
        videos={videos}
        assignments={assignments}
        meetSession={meetSession}
        onCompleteLetter={handleCompleteLetter}
        onSaveWritingClip={handleSaveWritingClip}
        onFinishGame={handleFinishGame}
        onSaveVoiceRecording={handleSaveVoiceRecording}
        onCompleteVideo={handleCompleteVideo}
        onUpdateProfile={handleUpdateProfile}
        onAssignHomework={teacherToken ? handleQuickAssignHomework : undefined}
        onLogout={handleStudentLogout}
      />
    );
  }

  return (
    <StudentLoginView
      onLoginSuccess={handleStudentLoginSuccess}
      onOpenTeacherPortal={() => setView('teacher-portal')}
    />
  );
}
