"use client";

import { useId } from "react";

/**
 * Solid versions of the glass nav icons, shown on the selected tab (Instagram
 * style: outline when idle, filled when selected). Same 24px grid and silhouettes
 * as the outline icons so the swap reads as the icon "filling in". Inner details
 * (door, plus, needle, fold) are punched out with a mask so they stay see-through
 * on the glass.
 */

type FilledIconProps = { size?: number; className?: string };

function Svg({ size = 24, className, children }: FilledIconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={className}
      style={{ display: "block" }}
    >
      {children}
    </svg>
  );
}

function useMaskId() {
  return `navmask-${useId().replace(/:/g, "")}`;
}

export function HomeFilled(props: FilledIconProps) {
  const m = useMaskId();
  return (
    <Svg {...props}>
      <mask id={m} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="#000" />
        <path
          d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
          fill="#fff"
          stroke="#fff"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M10 22v-6.5a1.5 1.5 0 0 1 1.5-1.5h1a1.5 1.5 0 0 1 1.5 1.5V22z" fill="#000" />
      </mask>
      <rect width="24" height="24" fill="currentColor" mask={`url(#${m})`} />
    </Svg>
  );
}

export function FeedFilled(props: FilledIconProps) {
  return (
    <Svg {...props}>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" fill="currentColor" />
      <path d="M2 4v16M22 4v16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  );
}

export function PostFilled(props: FilledIconProps) {
  const m = useMaskId();
  return (
    <Svg {...props}>
      <mask id={m} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect x="2" y="2" width="20" height="20" rx="6.5" fill="#fff" />
        <path d="M12 7.5v9M7.5 12h9" stroke="#000" strokeWidth="2.2" strokeLinecap="round" />
      </mask>
      <rect width="24" height="24" fill="currentColor" mask={`url(#${m})`} />
    </Svg>
  );
}

export function ExploreFilled(props: FilledIconProps) {
  const m = useMaskId();
  return (
    <Svg {...props}>
      <mask id={m} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <circle cx="12" cy="12" r="10.5" fill="#fff" />
        <path
          d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"
          fill="#000"
          stroke="#000"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </mask>
      <rect width="24" height="24" fill="currentColor" mask={`url(#${m})`} />
    </Svg>
  );
}

export function ChatFilled(props: FilledIconProps) {
  const m = useMaskId();
  return (
    <Svg {...props}>
      <mask id={m} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="#000" />
        <path
          d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"
          fill="#fff"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="m21.5 2.5-10.6 10.6" stroke="#000" strokeWidth="1.8" strokeLinecap="round" />
      </mask>
      <rect width="24" height="24" fill="currentColor" mask={`url(#${m})`} />
    </Svg>
  );
}

export function ProfileFilled(props: FilledIconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8" r="5" fill="currentColor" />
      <path d="M3 21.5a9 9 0 0 1 18 0 .5.5 0 0 1-.5.5h-17a.5.5 0 0 1-.5-.5z" fill="currentColor" />
    </Svg>
  );
}
