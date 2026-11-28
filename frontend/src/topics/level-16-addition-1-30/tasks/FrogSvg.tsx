/** Inline SVG frog facing forward-right, used in Task 4: Frog Jump Adventure. */

interface FrogSvgProps {
  size?: number;
  className?: string;
}

/**
 * A friendly, slightly cartoonish frog.
 * viewBox is 0 0 60 56.
 * The body bottom lands at y≈52, the top of the head at y≈4.
 * "Feet" are at approximately y=50, so when the wrapper bottom
 * is set to touch the pad top, the frog sits naturally on the pad.
 */
export const FrogSvg = ({ size = 56, className = '' }: FrogSvgProps) => (
  <svg
    width={size}
    height={Math.round(size * 56 / 60)}
    viewBox="0 0 60 56"
    aria-hidden="true"
    className={className}
    style={{ overflow: 'visible', display: 'block' }}
  >
    {/* ── Back legs (tucked under body) ── */}
    <ellipse cx="10" cy="46" rx="9" ry="5" fill="#388e3c" transform="rotate(-25 10 46)" />
    <ellipse cx="50" cy="46" rx="9" ry="5" fill="#388e3c" transform="rotate(25 50 46)" />

    {/* ── Feet ── */}
    <ellipse cx="6"  cy="50" rx="7" ry="3.5" fill="#2e7d32" transform="rotate(-10 6 50)" />
    <ellipse cx="54" cy="50" rx="7" ry="3.5" fill="#2e7d32" transform="rotate(10 54 50)" />

    {/* ── Body ── */}
    <ellipse cx="30" cy="37" rx="20" ry="15" fill="#66bb6a" />

    {/* ── Belly ── */}
    <ellipse cx="30" cy="40" rx="12" ry="10" fill="#a5d6a7" />

    {/* ── Front arms ── */}
    <ellipse cx="13" cy="40" rx="6"  ry="3.5" fill="#4caf50" transform="rotate(15 13 40)" />
    <ellipse cx="47" cy="40" rx="6"  ry="3.5" fill="#4caf50" transform="rotate(-15 47 40)" />

    {/* ── Neck / head transition ── */}
    <ellipse cx="30" cy="27" rx="13" ry="9"  fill="#66bb6a" />

    {/* ── Head ── */}
    <ellipse cx="30" cy="20" rx="16" ry="13" fill="#66bb6a" />

    {/* ── Eye bulges (outer) ── */}
    <circle cx="20" cy="12" r="8"   fill="#66bb6a" />
    <circle cx="40" cy="12" r="8"   fill="#66bb6a" />

    {/* ── Eye whites ── */}
    <circle cx="20" cy="12" r="6.5" fill="#ffffff" />
    <circle cx="40" cy="12" r="6.5" fill="#ffffff" />

    {/* ── Pupils ── */}
    <circle cx="21" cy="12" r="4"   fill="#1a2e1a" />
    <circle cx="41" cy="12" r="4"   fill="#1a2e1a" />

    {/* ── Iris highlight ── */}
    <circle cx="21" cy="12" r="2"   fill="#3a6b3a" />
    <circle cx="41" cy="12" r="2"   fill="#3a6b3a" />

    {/* ── Eye shine ── */}
    <circle cx="22.5" cy="10" r="1.5" fill="#ffffff" />
    <circle cx="42.5" cy="10" r="1.5" fill="#ffffff" />

    {/* ── Nostrils ── */}
    <circle cx="27" cy="22" r="1.2" fill="#357a38" />
    <circle cx="33" cy="22" r="1.2" fill="#357a38" />

    {/* ── Smile ── */}
    <path
      d="M 23 27 Q 30 32 37 27"
      stroke="#357a38"
      strokeWidth="1.8"
      fill="none"
      strokeLinecap="round"
    />

    {/* ── Cheek blush ── */}
    <circle cx="16" cy="24" r="4" fill="rgba(255,120,120,0.18)" />
    <circle cx="44" cy="24" r="4" fill="rgba(255,120,120,0.18)" />
  </svg>
);
