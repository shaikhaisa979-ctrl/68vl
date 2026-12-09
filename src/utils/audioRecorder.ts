export interface RecordedVoiceResult {
  audioDataUrl: string;
  durationSec: number;
}

export interface ActiveRecorderSession {
  stop: () => Promise<RecordedVoiceResult>;
  cancel: () => void;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/aac',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // ignore unsupported query
    }
  }
  return '';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('تعذر قراءة التسجيل الصوتي.'));
        return;
      }
      let result = reader.result;
      if (result.startsWith('data:video/webm')) {
        result = `data:audio/webm${result.slice('data:video/webm'.length)}`;
      } else if (result.startsWith('data:application/ogg')) {
        result = `data:audio/ogg${result.slice('data:application/ogg'.length)}`;
      }
      if (result.startsWith('data:audio/')) {
        resolve(result);
      } else {
        reject(new Error('صيغة الصوت غير مدعومة، حاول التسجيل مجدداً.'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصوت المسجّل.'));
    reader.readAsDataURL(blob);
  });
}

function encodeMonoWavBlob(samples: Float32Array[], sourceSampleRate: number): Blob {
  const targetSampleRate = 16000;
  let totalLen = 0;
  for (const chunk of samples) totalLen += chunk.length;

  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const chunk of samples) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const ratio = Math.max(1, sourceSampleRate / targetSampleRate);
  const outLength = Math.max(1, Math.floor(merged.length / ratio));
  const pcmBuffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(pcmBuffer);

  const writeAscii = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + outLength * 2, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, targetSampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, outLength * 2, true);

  let writeOffset = 44;
  for (let i = 0; i < outLength; i += 1) {
    const srcIdx = Math.min(merged.length - 1, Math.floor(i * ratio));
    const clamped = Math.max(-1, Math.min(1, merged[srcIdx] ?? 0));
    view.setInt16(
      writeOffset,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true
    );
    writeOffset += 2;
  }

  return new Blob([pcmBuffer], { type: 'audio/wav' });
}

async function openMicrophoneStream(): Promise<MediaStream> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    throw new Error('UNSUPPORTED_BROWSER');
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'OverconstrainedError' || name === 'TypeError') {
      return await navigator.mediaDevices.getUserMedia({ audio: true });
    }
    throw err;
  }
}

function stopStreamTracks(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // ignore
    }
  }
}

export function describeMicrophoneError(err: unknown): string {
  if (err instanceof Error && err.message === 'UNSUPPORTED_BROWSER') {
    return 'المتصفح الحالي لا يتيح الميكروفون مباشرة؛ يمكنك رفع أو تسجيل صوت من زر "اختر ملفاً صوتياً" بالأسفل.';
  }
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return 'الميكروفون محظور في المتصفح أو النافذة. اضغط على أيقونة القفل/الميكروفون في شريط العنوان واسمح بالصوت ثم أعد المحاولة.';
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return 'لم يتم العثور على ميكروفون متصل بهذا الجهاز.';
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return 'الميكروفون مستخدم حالياً من تطبيق آخر، أغلقه ثم حاول مجدداً.';
    }
  }
  return 'تعذر تشغيل الميكروفون؛ تأكد من إذن الصوت أو استخدم خيار التسجيل من الجهاز بالأسفل.';
}

async function startWebAudioWavSession(stream: MediaStream): Promise<ActiveRecorderSession> {
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) {
    stopStreamTracks(stream);
    throw new Error('UNSUPPORTED_BROWSER');
  }

  const ctx = new Ctor();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
  const source = ctx.createMediaStreamSource(stream);
  const processor = ctx.createScriptProcessor(4096, 1, 1);
  const silentGain = ctx.createGain();
  silentGain.gain.value = 0;

  const chunks: Float32Array[] = [];
  const startedAt = Date.now();
  let closed = false;

  processor.onaudioprocess = (ev) => {
    if (closed) return;
    const channel = ev.inputBuffer.getChannelData(0);
    chunks.push(new Float32Array(channel));
  };

  source.connect(processor);
  processor.connect(silentGain);
  silentGain.connect(ctx.destination);

  const cleanup = () => {
    closed = true;
    try {
      processor.disconnect();
      source.disconnect();
      silentGain.disconnect();
    } catch {
      // ignore
    }
    stopStreamTracks(stream);
    ctx.close().catch(() => {});
  };

  return {
    cancel: cleanup,
    stop: async () => {
      const sampleRate = ctx.sampleRate || 44100;
      const elapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      cleanup();
      if (chunks.length === 0) {
        throw new Error('لم يُلتقط صوت، جرّب التحدث قرب الميكروفون.');
      }
      const wavBlob = encodeMonoWavBlob(chunks, sampleRate);
      const audioDataUrl = await blobToDataUrl(wavBlob);
      return { audioDataUrl, durationSec: elapsed };
    },
  };
}

export async function startVoiceRecordingSession(): Promise<ActiveRecorderSession> {
  const stream = await openMicrophoneStream();

  if (typeof MediaRecorder === 'undefined') {
    return startWebAudioWavSession(stream);
  }

  try {
    const mimeType = pickSupportedAudioMime();
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    const chunks: Blob[] = [];
    const startedAt = Date.now();
    let settled = false;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    recorder.start(250);

    return {
      cancel: () => {
        settled = true;
        if (recorder.state === 'recording') {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
        stopStreamTracks(stream);
      },
      stop: () =>
        new Promise<RecordedVoiceResult>((resolve, reject) => {
          if (settled) {
            reject(new Error('تم إلغاء التسجيل.'));
            return;
          }
          const finish = async () => {
            if (settled) return;
            settled = true;
            stopStreamTracks(stream);
            const elapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
            const blobType = recorder.mimeType || mimeType || 'audio/webm';
            const blob = new Blob(chunks, { type: blobType });
            if (blob.size === 0) {
              reject(new Error('لم يُلتقط صوت، جرّب التحدث قرب الميكروفون.'));
              return;
            }
            try {
              const audioDataUrl = await blobToDataUrl(blob);
              resolve({ audioDataUrl, durationSec: elapsed });
            } catch (err) {
              reject(err);
            }
          };

          recorder.onerror = () => {
            if (settled) return;
            settled = true;
            stopStreamTracks(stream);
            reject(new Error('حدث خلل أثناء التسجيل الصوتي، حاول مجدداً.'));
          };

          recorder.onstop = () => {
            void finish();
          };

          if (recorder.state === 'recording' || recorder.state === 'paused') {
            try {
              recorder.requestData?.();
            } catch {
              // ignore
            }
            recorder.stop();
          } else {
            void finish();
          }
        }),
    };
  } catch {
    return startWebAudioWavSession(stream);
  }
}

export async function readAudioFileAsDataUrl(file: File): Promise<RecordedVoiceResult> {
  const isAudioExt = /\.(m4a|mp3|wav|ogg|webm|aac|3gp|3gpp|flac)$/i.test(file.name);
  const allowedType =
    file.type.startsWith('audio/') ||
    file.type === 'video/webm' ||
    file.type === 'application/ogg' ||
    (!file.type && isAudioExt);

  if (!allowedType) {
    throw new Error('يرجى اختيار ملف صوتي صالح.');
  }
  if (file.size > 850 * 1024) {
    throw new Error('حجم الملف الصوتي كبير؛ اختر تسجيلاً قصيراً أقل من ١٠ ثوانٍ.');
  }
  const audioDataUrl = await blobToDataUrl(file);
  return { audioDataUrl, durationSec: 3 };
}
