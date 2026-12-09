import type { AvatarCustomization, AvatarId } from '../types/curriculum';
import { getDefaultCustomization, getDefaultShapeColor } from '../utils/arabicAlphabet';

interface AvatarArtProps {
  avatarId: AvatarId;
  customization?: AvatarCustomization;
  customPhotoUrl?: string;
  size?: number;
  className?: string;
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function AvatarArt({
  avatarId,
  customization,
  customPhotoUrl,
  size = 56,
  className = '',
}: AvatarArtProps) {
  if (customPhotoUrl && SAFE_DATA_IMAGE_RE.test(customPhotoUrl)) {
    return (
      <img
        src={customPhotoUrl}
        alt="صورة الطالب"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover border-2 border-indigo-200 shadow-xs shrink-0 ${className}`}
      />
    );
  }
  switch (avatarId) {
    case 'star': {
      const fill = customization?.primaryColor || getDefaultShapeColor('star');
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#FEF3C7" />
          <path
            d="M40 12L47.5 27.6L64.8 30.1L52.4 42.2L55.3 59.4L40 51.3L24.7 59.4L27.6 42.2L15.2 30.1L32.5 27.6L40 12Z"
            fill={fill}
            stroke="#92400E"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="34" cy="36" r="2.4" fill="#1E293B" />
          <circle cx="46" cy="36" r="2.4" fill="#1E293B" />
          <path d="M35.5 42.5C37.2 44.8 42.8 44.8 44.5 42.5" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="30" cy="40" r="2.2" fill="#F87171" opacity="0.55" />
          <circle cx="50" cy="40" r="2.2" fill="#F87171" opacity="0.55" />
        </svg>
      );
    }
    case 'lion': {
      const maneColor = customization?.primaryColor || getDefaultShapeColor('lion');
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#FFEDD5" />
          <circle cx="40" cy="42" r="24" fill={maneColor} stroke="#7C2D12" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="6" fill="#FDBA74" stroke="#7C2D12" strokeWidth="2" />
          <circle cx="56" cy="24" r="6" fill="#FDBA74" stroke="#7C2D12" strokeWidth="2" />
          <circle cx="40" cy="42" r="17" fill="#FCD34D" />
          <circle cx="34" cy="39" r="2.4" fill="#431407" />
          <circle cx="46" cy="39" r="2.4" fill="#431407" />
          <path d="M37 45L40 48L43 45H37Z" fill="#9A3412" />
          <path d="M35.5 50.5C37.5 52.5 42.5 52.5 44.5 50.5" stroke="#431407" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    case 'rabbit': {
      const fur = customization?.primaryColor || getDefaultShapeColor('rabbit');
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#E0F2FE" />
          <ellipse cx="30" cy="23" rx="6" ry="15" fill={fur} stroke="#475569" strokeWidth="2" />
          <ellipse cx="50" cy="23" rx="6" ry="15" fill={fur} stroke="#475569" strokeWidth="2" />
          <ellipse cx="30" cy="24" rx="3" ry="10" fill="#FDA4AF" />
          <ellipse cx="50" cy="24" rx="3" ry="10" fill="#FDA4AF" />
          <circle cx="40" cy="48" r="18" fill={fur} stroke="#475569" strokeWidth="2" />
          <circle cx="34" cy="45" r="2.4" fill="#1E293B" />
          <circle cx="46" cy="45" r="2.4" fill="#1E293B" />
          <ellipse cx="40" cy="50" rx="3" ry="2" fill="#FB7185" />
          <path d="M36 54C38 56 42 56 44 54" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    case 'butterfly': {
      const wing = customization?.primaryColor || getDefaultShapeColor('butterfly');
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#FCE7F3" />
          <ellipse cx="26" cy="34" rx="13" ry="11" fill={wing} stroke="#334155" strokeWidth="2" />
          <ellipse cx="54" cy="34" rx="13" ry="11" fill={wing} stroke="#334155" strokeWidth="2" />
          <ellipse cx="28" cy="49" rx="9" ry="8" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
          <ellipse cx="52" cy="49" rx="9" ry="8" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
          <circle cx="25" cy="33" r="4" fill="#FDF2F8" opacity="0.85" />
          <circle cx="55" cy="33" r="4" fill="#FDF2F8" opacity="0.85" />
          <rect x="37" y="26" width="6" height="28" rx="3" fill="#4A044E" />
          <path d="M38 26C35 20 31 19 29 20" stroke="#4A044E" strokeWidth="2" strokeLinecap="round" />
          <path d="M42 26C45 20 49 19 51 20" stroke="#4A044E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    case 'cat': {
      const fur = customization?.primaryColor || getDefaultShapeColor('cat');
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#F5F5F4" />
          <path d="M22 36L24 18L36 28Z" fill={fur} stroke="#475569" strokeWidth="2" strokeLinejoin="round" />
          <path d="M58 36L56 18L44 28Z" fill={fur} stroke="#475569" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="40" cy="45" r="19" fill={fur} stroke="#475569" strokeWidth="2" />
          <circle cx="33.5" cy="42" r="2.5" fill="#1E293B" />
          <circle cx="46.5" cy="42" r="2.5" fill="#1E293B" />
          <path d="M38 47L40 49.5L42 47H38Z" fill="#FB7185" />
          <path d="M20 45H28M20 49H28M52 45H60M52 49H60" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M36 52.5C38 54.5 42 54.5 44 52.5" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    case 'bird': {
      const feather = customization?.primaryColor || getDefaultShapeColor('bird');
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#CFFAFE" />
          <circle cx="40" cy="44" r="18" fill={feather} stroke="#1E293B" strokeWidth="2" />
          <ellipse cx="40" cy="49" rx="11" ry="9" fill="#FFFFFF" opacity="0.75" />
          <path d="M36 26C38 19 44 19 45 26" fill={feather} stroke="#1E293B" strokeWidth="1.5" />
          <circle cx="33" cy="39" r="2.4" fill="#0F172A" />
          <circle cx="47" cy="39" r="2.4" fill="#0F172A" />
          <path d="M36 43L40 48L44 43H36Z" fill="#F59E0B" stroke="#B45309" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 44C21 38 25 38 26 44" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M54 44C55 38 59 38 62 44" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    }
    case 'car': {
      const body = customization?.primaryColor || getDefaultShapeColor('car');
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#FEE2E2" />
          <path
            d="M22 36L28 24C29.2 21.6 31.6 20 34.4 20H46.8C49.6 20 52 21.6 53.2 24L59 36H22Z"
            fill="#93C5FD"
            stroke="#1D4ED8"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="13" y="34" width="54" height="17" rx="7" fill={body} stroke="#1E293B" strokeWidth="2.2" />
          <rect x="38.5" y="22.5" width="3" height="11.5" fill="#1D4ED8" opacity="0.5" />
          <circle cx="17.5" cy="41" r="2.8" fill="#FDE047" />
          <circle cx="62.5" cy="41" r="2.8" fill="#FDE047" />
          <circle cx="25" cy="52" r="7" fill="#1E293B" />
          <circle cx="25" cy="52" r="3" fill="#CBD5E1" />
          <circle cx="55" cy="52" r="7" fill="#1E293B" />
          <circle cx="55" cy="52" r="3" fill="#CBD5E1" />
        </svg>
      );
    }
    case 'ball': {
      const patch = customization?.primaryColor || getDefaultShapeColor('ball');
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#ECFCCB" />
          <circle cx="40" cy="40" r="23" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.4" />
          <polygon points="40,30 49,36.5 45.5,47 34.5,47 31,36.5" fill={patch} stroke="#1E293B" strokeWidth="1.2" />
          <path d="M40 17V30M49 36.5L61 32M45.5 47L53 58M34.5 47L27 58M31 36.5L19 32" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="40,17 45,21 35,21" fill={patch} />
          <polygon points="62,33 58,39 59,29" fill={patch} />
          <polygon points="18,33 22,39 21,29" fill={patch} />
        </svg>
      );
    }
    case 'gamepad': {
      const shell = customization?.primaryColor || getDefaultShapeColor('gamepad');
      const isLight = shell === '#F8FAFC';
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#E0E7FF" />
          <path
            d="M25 29H55C61.5 29 66 34.5 66 42.5L64.5 52C64 55.8 60.8 58 57.5 57.5C55 57.1 53.2 55 51.5 51.5L49.5 48H30.5L28.5 51.5C26.8 55 25 57.1 22.5 57.5C19.2 58 16 55.8 15.5 52L14 42.5C14 34.5 18.5 29 25 29Z"
            fill={shell}
            stroke="#1E1B4B"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M26 35V43M22 39H30" stroke={isLight ? '#1E293B' : '#E0E7FF'} strokeWidth="3" strokeLinecap="round" />
          <circle cx="53" cy="35" r="2.3" fill="#34D399" />
          <circle cx="57.5" cy="39" r="2.3" fill="#F87171" />
          <circle cx="48.5" cy="39" r="2.3" fill="#F472B6" />
          <circle cx="53" cy="43" r="2.3" fill="#60A5FA" />
          <rect x="36" y="38" width="8" height="3" rx="1.5" fill="#818CF8" />
        </svg>
      );
    }
    case 'girl': {
      const cfg = { ...getDefaultCustomization('girl'), ...(customization ?? {}) };
      const hairStyle =
        cfg.hairStyle === 'long' || cfg.hairStyle === 'bob' || cfg.hairStyle === 'hijab'
          ? cfg.hairStyle
          : 'pigtails';
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#FFE4E6" />
          {/* Back hair layer based on style */}
          {hairStyle === 'pigtails' && (
            <>
              <circle cx="20" cy="34" r="9.5" fill={cfg.hairColor} />
              <circle cx="60" cy="34" r="9.5" fill={cfg.hairColor} />
              <circle cx="23" cy="27" r="3.2" fill={cfg.outfitColor} />
              <circle cx="57" cy="27" r="3.2" fill={cfg.outfitColor} />
            </>
          )}
          {hairStyle === 'long' && (
            <path
              d="M20 34C20 20 28 15 40 15C52 15 60 20 60 34V54C60 56 54 57 50 55H30C26 57 20 56 20 54V34Z"
              fill={cfg.hairColor}
            />
          )}
          {hairStyle === 'bob' && (
            <path
              d="M21 34C21 20 29 15 40 15C51 15 59 20 59 34V45C56 47 24 47 21 45V34Z"
              fill={cfg.hairColor}
            />
          )}
          {hairStyle === 'hijab' && (
            <path
              d="M19 37C19 20 28 14 40 14C52 14 61 20 61 37C61 48 55 56 49 58H31C25 56 19 48 19 37Z"
              fill={cfg.outfitColor}
            />
          )}

          {/* Outfit */}
          <path d="M21 59C23 50 30 47 40 47C50 47 57 50 59 59" fill={cfg.outfitColor} />
          <path d="M34 48L40 53L46 48" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />

          {/* Face */}
          <circle cx="40" cy="36.5" r="15.5" fill={cfg.skinTone} />

          {/* Front bangs */}
          {hairStyle === 'hijab' ? (
            <path
              d="M24 34C24 22 31 16 40 16C49 16 56 22 56 34C52 26 46 24 40 24C34 24 28 26 24 34Z"
              fill={cfg.outfitColor}
              stroke="#FFFFFF"
              strokeWidth="1.2"
              strokeOpacity="0.4"
            />
          ) : (
            <path
              d="M24 34C24 22 31 17 40 17C49 17 56 22 56 34C51 28 45 26.5 40 26.5C35 26.5 29 28 24 34Z"
              fill={cfg.hairColor}
            />
          )}

          {/* Eyes, blush & smile */}
          <circle cx="34.5" cy="36.5" r="2.2" fill="#1E293B" />
          <circle cx="45.5" cy="36.5" r="2.2" fill="#1E293B" />
          <circle cx="30.5" cy="40" r="2.2" fill="#FB7185" opacity="0.5" />
          <circle cx="49.5" cy="40" r="2.2" fill="#FB7185" opacity="0.5" />
          <path d="M35.5 42.5C37.3 44.6 42.7 44.6 44.5 42.5" stroke="#7C2D12" strokeWidth="2" strokeLinecap="round" />

          {/* Accessory */}
          {cfg.accessory === 'glasses' && (
            <g stroke="#1E293B" strokeWidth="1.8" fill="none">
              <circle cx="34.5" cy="36.5" r="4.6" />
              <circle cx="45.5" cy="36.5" r="4.6" />
              <line x1="39.1" y1="36.5" x2="40.9" y2="36.5" />
            </g>
          )}
          {cfg.accessory === 'crown' && (
            <path d="M31 20L33 13L37 17L40 11L43 17L47 13L49 20H31Z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.4" strokeLinejoin="round" />
          )}
          {cfg.accessory === 'bow' && (
            <g>
              <path d="M40 20L33 15V23L40 20ZM40 20L47 15V23L40 20Z" fill="#F43F5E" />
              <circle cx="40" cy="20" r="2.3" fill="#FFE4E6" />
            </g>
          )}
        </svg>
      );
    }
    case 'boy': {
      const cfg = { ...getDefaultCustomization('boy'), ...(customization ?? {}) };
      const hairStyle =
        cfg.hairStyle === 'curly' || cfg.hairStyle === 'spiky' || cfg.hairStyle === 'cap'
          ? cfg.hairStyle
          : 'short';
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#DBEAFE" />
          {/* Outfit */}
          <path d="M21 59C23 50 30 47 40 47C50 47 57 50 59 59" fill={cfg.outfitColor} />
          <rect x="36" y="48" width="8" height="4" rx="2" fill="#FFFFFF" opacity="0.7" />

          {/* Face */}
          <circle cx="40" cy="37" r="15.5" fill={cfg.skinTone} />

          {/* Hair / Cap */}
          {hairStyle === 'short' && (
            <>
              <path
                d="M24 34C24 23 31 17 40 17C49 17 56 23 56 34C54 29 49 26 42 26C36 26 30 28 24 34Z"
                fill={cfg.hairColor}
              />
              <path d="M37 18C39 14 44 14 45 18" stroke={cfg.hairColor} strokeWidth="3" strokeLinecap="round" />
            </>
          )}
          {hairStyle === 'curly' && (
            <g fill={cfg.hairColor}>
              <circle cx="29" cy="24" r="6" />
              <circle cx="36" cy="20" r="6.5" />
              <circle cx="44" cy="20" r="6.5" />
              <circle cx="51" cy="24" r="6" />
              <circle cx="25" cy="30" r="4.5" />
              <circle cx="55" cy="30" r="4.5" />
            </g>
          )}
          {hairStyle === 'spiky' && (
            <path
              d="M24 33L27 21L33 24L38 14L43 22L49 15L53 23L56 33C51 28 45 26 40 26C35 26 29 28 24 33Z"
              fill={cfg.hairColor}
            />
          )}
          {hairStyle === 'cap' && (
            <g>
              <path d="M24 32C24 21 31 16 40 16C49 16 56 21 56 32H24Z" fill={cfg.outfitColor} />
              <path d="M23 30H61C62 30 62 34 57 34H23V30Z" fill={cfg.hairColor} />
            </g>
          )}

          {/* Eyes, blush & smile */}
          <circle cx="34.5" cy="37.5" r="2.2" fill="#0F172A" />
          <circle cx="45.5" cy="37.5" r="2.2" fill="#0F172A" />
          <circle cx="30.5" cy="41" r="2" fill="#FB7185" opacity="0.45" />
          <circle cx="49.5" cy="41" r="2" fill="#FB7185" opacity="0.45" />
          <path d="M35.5 43.5C37.3 45.6 42.7 45.6 44.5 43.5" stroke="#7C2D12" strokeWidth="2" strokeLinecap="round" />

          {/* Accessory */}
          {cfg.accessory === 'glasses' && (
            <g stroke="#1E293B" strokeWidth="1.8" fill="none">
              <circle cx="34.5" cy="37.5" r="4.6" />
              <circle cx="45.5" cy="37.5" r="4.6" />
              <line x1="39.1" y1="37.5" x2="40.9" y2="37.5" />
            </g>
          )}
          {cfg.accessory === 'crown' && (
            <path d="M31 19L33 12L37 16L40 10L43 16L47 12L49 19H31Z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.4" strokeLinejoin="round" />
          )}
          {cfg.accessory === 'bow' && (
            <g>
              <path d="M40 49L34 46V52L40 49ZM40 49L46 46V52L40 49Z" fill="#F43F5E" />
              <circle cx="40" cy="49" r="1.8" fill="#FFFFFF" />
            </g>
          )}
        </svg>
      );
    }
    case 'flower':
    default: {
      const petal = customization?.primaryColor || getDefaultShapeColor('flower');
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#D1FAE5" />
          <circle cx="40" cy="22" r="10" fill={petal} stroke="#64748B" strokeWidth="1" strokeOpacity="0.4" />
          <circle cx="56" cy="34" r="10" fill={petal} stroke="#64748B" strokeWidth="1" strokeOpacity="0.4" />
          <circle cx="50" cy="53" r="10" fill={petal} stroke="#64748B" strokeWidth="1" strokeOpacity="0.4" />
          <circle cx="30" cy="53" r="10" fill={petal} stroke="#64748B" strokeWidth="1" strokeOpacity="0.4" />
          <circle cx="24" cy="34" r="10" fill={petal} stroke="#64748B" strokeWidth="1" strokeOpacity="0.4" />
          <circle cx="40" cy="39" r="12" fill="#FDE047" stroke="#CA8A04" strokeWidth="2" />
          <circle cx="36" cy="37" r="2" fill="#713F12" />
          <circle cx="44" cy="37" r="2" fill="#713F12" />
          <path d="M36.5 42C38.2 44 41.8 44 43.5 42" stroke="#713F12" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
  }
}
