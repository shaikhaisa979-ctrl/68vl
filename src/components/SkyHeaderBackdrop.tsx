import type { ReactNode } from 'react';

interface SkyHeaderBackdropProps {
  children: ReactNode;
}

export function SkyHeaderBackdrop({ children }: SkyHeaderBackdropProps) {
  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#436FE8] via-[#5B8CF7] to-[#7CB8FF] text-white">
      {/* Decorative twinkling stars and clouds */}
      <svg
        viewBox="0 0 1200 320"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none select-none"
        aria-hidden="true"
      >
        {/* Soft clouds */}
        <g fill="#FFFFFF" opacity="0.2">
          <ellipse cx="180" cy="85" rx="75" ry="26" />
          <ellipse cx="220" cy="75" rx="55" ry="28" />
          <ellipse cx="950" cy="95" rx="90" ry="30" />
          <ellipse cx="1010" cy="82" rx="60" ry="26" />
        </g>

        {/* Stars */}
        <g fill="#FDE047" opacity="0.85">
          <circle cx="95" cy="48" r="3" />
          <circle cx="290" cy="42" r="4" />
          <circle cx="510" cy="36" r="3.5" />
          <circle cx="740" cy="54" r="3" />
          <circle cx="1090" cy="45" r="4" />
        </g>

        {/* Distant fairy-tale castle silhouette */}
        <g opacity="0.28" fill="#E0E7FF">
          <rect x="82" y="195" width="46" height="65" rx="4" />
          <polygon points="82,195 105,165 128,195" />
          <rect x="132" y="210" width="32" height="50" rx="4" />
          <polygon points="132,210 148,185 164,210" />
        </g>

        {/* Rolling green meadow hills */}
        <path
          d="M0 265 Q220 215 470 258 T950 245 T1200 260 L1200 320 L0 320 Z"
          fill="#6FD37C"
        />
        <path
          d="M0 285 Q320 245 640 280 T1200 272 L1200 320 L0 320 Z"
          fill="#4DB862"
        />
      </svg>

      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function SmilingStarMascot({ size = 86 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 110 110"
      fill="none"
      className="drop-shadow-md shrink-0"
      aria-hidden="true"
    >
      <path
        d="M55 10L66.8 34.4L93.8 38.2L74.4 57.2L79 84L55 71.3L31 84L35.6 57.2L16.2 38.2L43.2 34.4L55 10Z"
        fill="#FDE047"
        stroke="#F59E0B"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="45" cy="50" r="3.6" fill="#451A03" />
      <circle cx="65" cy="50" r="3.6" fill="#451A03" />
      <circle cx="46.2" cy="48.8" r="1.2" fill="#FFFFFF" />
      <circle cx="66.2" cy="48.8" r="1.2" fill="#FFFFFF" />
      <ellipse cx="38" cy="56" rx="4" ry="2.4" fill="#FB7185" opacity="0.6" />
      <ellipse cx="72" cy="56" rx="4" ry="2.4" fill="#FB7185" opacity="0.6" />
      <path
        d="M47 59C50.5 63.5 59.5 63.5 63 59"
        stroke="#451A03"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export const APP_LOGO_SRC =
  '/assets/aistudio/Gemini_Generated_Image_nb8uc9nb8uc9nb8u_bd9c4ed8.jpg';

const LOGO_SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-20 h-20 sm:w-24 sm:h-24',
};

export function AppLogo({
  size = 'lg',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  return (
    <div
      className={`${LOGO_SIZE_CLASSES[size]} rounded-full overflow-hidden border-2 border-white/90 shadow-md bg-[#FDF9EC] shrink-0 ${className}`.trim()}
    >
      <img
        src={APP_LOGO_SRC}
        alt="شعار برنامج براعم المستقبل"
        className="w-full h-full object-cover object-center scale-[1.18]"
      />
    </div>
  );
}

