type Props = {
  size?: number;
  className?: string;
};

/**
 * Hippodome brand mark (vector redraw of the company logo): gold arch,
 * two blocks in currentColor (navy on light / white on dark, mirroring the
 * official light/dark lockups), green/red bars. Decorative — the adjacent
 * "Hippodome" text carries the accessible name.
 */
export default function LogoMark({ size = 30, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <polygon points="23,4 35,1 35,17 23,20" fill="currentColor" />
      <polygon points="23,34 35,32 35,45 23,47" fill="currentColor" />
      <path
        className="logo-gold"
        d="M8 42C12 28 24 19 37 20c10 1 16 8 16 17v10H41V37c0-5-4-8-10-7-9 1-18 6-23 12Z"
      />
      <rect x="23" y="51" width="8" height="3.4" fill="#43a047" />
      <rect x="34.5" y="51" width="8" height="3.4" fill="#e53935" />
    </svg>
  );
}
