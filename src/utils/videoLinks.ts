export interface ParsedVideoSource {
  kind: 'youtube' | 'vimeo' | 'gdrive' | 'mp4' | 'story';
  embedUrl?: string;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID_RE = /^\d{5,12}$/;
const GDRIVE_ID_RE = /^[A-Za-z0-9_-]{10,60}$/;

export function parseSafeVideoSource(rawUrl?: string): ParsedVideoSource {
  if (!rawUrl || !rawUrl.trim()) {
    return { kind: 'story' };
  }

  let candidate = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(candidate);
    if (
      (parsed.hostname === 'www.google.com' || parsed.hostname === 'google.com') &&
      parsed.pathname === '/search'
    ) {
      const inner = parsed.searchParams.get('q');
      if (inner && /^https?:\/\//i.test(inner)) {
        candidate = inner;
        parsed = new URL(candidate);
      }
    }
  } catch {
    return { kind: 'story' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'story' };
  }

  const host = parsed.hostname.toLowerCase();

  // YouTube
  if (
    host === 'www.youtube.com' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be' ||
    host === 'www.youtube-nocookie.com'
  ) {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2] ?? '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] ?? '';
    } else {
      videoId = parsed.searchParams.get('v') ?? '';
    }

    if (YOUTUBE_ID_RE.test(videoId)) {
      return {
        kind: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const segments = parsed.pathname.split('/').filter(Boolean);
    const id = segments[segments.length - 1] ?? '';
    if (VIMEO_ID_RE.test(id)) {
      return {
        kind: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${id}`,
      };
    }
  }

  // Google Drive preview
  if (host === 'drive.google.com') {
    const match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
    const fileId = match?.[1] ?? '';
    if (GDRIVE_ID_RE.test(fileId)) {
      return {
        kind: 'gdrive',
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      };
    }
  }

  // Direct MP4 / WebM / OGG
  const lowerPath = parsed.pathname.toLowerCase();
  if (
    parsed.protocol === 'https:' &&
    (lowerPath.endsWith('.mp4') || lowerPath.endsWith('.webm') || lowerPath.endsWith('.ogg'))
  ) {
    return {
      kind: 'mp4',
      embedUrl: parsed.toString(),
    };
  }

  return { kind: 'story' };
}
