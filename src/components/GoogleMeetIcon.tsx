import type { SVGProps } from 'react';

export function GoogleMeetIcon({ className = 'w-5 h-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M7.5 5H14.5A2.5 2.5 0 0 1 17 7.5V16.5A2.5 2.5 0 0 1 14.5 19H5.5A2.5 2.5 0 0 1 3 16.5V9.5L7.5 5Z" />
      <polygon points="17 10.2 21.5 7.2 21.5 16.8 17 13.8" fill="currentColor" stroke="none" />
    </svg>
  );
}
