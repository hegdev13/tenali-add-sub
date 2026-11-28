/** Inline SVG frog facing right, used in Task 4: Frog Jump Adventure. */

interface FrogSvgProps {
  size?: number;
  className?: string;
}

/** A simple, friendly frog facing right. Pure presentational — no state. */
export const FrogSvg = ({ size = 56, className = '' }: FrogSvgProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 56 56"
    aria-hidden="true"
    className={className}
    style={{ overflow: 'visible' }}
  >
    {/* Body */}
    <ellipse cx="28" cy="32" rx="18" ry="14" fill="#66bb6a" />
    {/* Belly */}
    <ellipse cx="28" cy="34" rx="11" ry="9" fill="#a5d6a7" />

    {/* Back legs */}
    <ellipse cx="12" cy="43" rx="7" ry="4" fill="#4caf50" transform="rotate(-20 12 43)" />
    <ellipse cx="44" cy="43" rx="7" ry="4" fill="#4caf50" transform="rotate(20 44 43)" />

    {/* Front legs (facing right) */}
    <ellipse cx="38" cy="40" rx="5" ry="3" fill="#4caf50" transform="rotate(-10 38 40)" />
    <ellipse cx="18" cy="40" rx="5" ry="3" fill="#4caf50" transform="rotate(10 18 40)" />

    {/* Head */}
    <ellipse cx="28" cy="22" rx="14" ry="11" fill="#66bb6a" />

    {/* Eye whites */}
    <circle cx="21" cy="15" r="6" fill="#ffffff" />
    <circle cx="35" cy="15" r="6" fill="#ffffff" />
    {/* Eye pupils */}
    <circle cx="22" cy="15" r="3.5" fill="#1a3a1a" />
    <circle cx="36" cy="15" r="3.5" fill="#1a3a1a" />
    {/* Eye shine */}
    <circle cx="23" cy="13.5" r="1.2" fill="#ffffff" />
    <circle cx="37" cy="13.5" r="1.2" fill="#ffffff" />

    {/* Nostrils */}
    <circle cx="25" cy="21" r="1" fill="#357a38" />
    <circle cx="31" cy="21" r="1" fill="#357a38" />

    {/* Smile */}
    <path
      d="M 22 26 Q 28 30 34 26"
      stroke="#357a38"
      strokeWidth="1.5"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);
