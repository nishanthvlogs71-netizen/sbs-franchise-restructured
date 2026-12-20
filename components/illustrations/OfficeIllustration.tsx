
type WindowGridProps = {
  x: number;
  y: number;
  cols: number;
  rows: number;
  w: number;
  h: number;
  gapX: number;
  gapY: number;
  fill: string;
  litFill?: string;
  litEvery?: number;
  opacity?: number;
};

function WindowGrid({
  x,
  y,
  cols,
  rows,
  w,
  h,
  gapX,
  gapY,
  fill,
  litFill,
  litEvery = 4,
  opacity = 1,
}: WindowGridProps) {
  return (
    <g opacity={opacity}>
      {Array.from({ length: rows * cols }, (_, index) => {
        const row = Math.floor(index / cols);
        const col = index % cols;
        const isLit = litFill && index % litEvery === 0;

        return (
          <rect
            key={index}
            x={x + col * (w + gapX)}
            y={y + row * (h + gapY)}
            width={w}
            height={h}
            rx="2"
            fill={isLit ? litFill : fill}
          />
        );
      })}
    </g>
  );
}

export default function OfficeIllustration() {
  return (
    <svg
      viewBox="0 0 600 500"
      role="img"
      aria-label="Modern SBS Technologies office building illustration"
      className="h-auto w-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="officeBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>

        <linearGradient id="building" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#dbeafe" />
          <stop offset="100%" stopColor="#93c5fd" />
        </linearGradient>
      </defs>

      <rect width="600" height="500" rx="28" fill="url(#officeBg)" />

      <circle cx="490" cy="85" r="45" fill="#facc15" opacity=".8" />
      <circle cx="100" cy="100" r="65" fill="#60a5fa" opacity=".2" />

      <path
        d="M50 430 L550 430"
        stroke="#facc15"
        strokeWidth="5"
        strokeLinecap="round"
      />

      <rect x="130" y="115" width="330" height="315" rx="8" fill="url(#building)" />

      <rect x="110" y="100" width="370" height="25" rx="5" fill="#facc15" />

      <WindowGrid
        x={155}
        y={150}
        cols={4}
        rows={4}
        w={45}
        h={38}
        gapX={22}
        gapY={18}
        fill="#1e40af"
        litFill="#fef08a"
      />

      <rect x="270" y="345" width="65" height="85" rx="5" fill="#1e3a8a" />

      <rect x="282" y="355" width="40" height="75" fill="#60a5fa" />

      <path
        d="M100 430 L500 430"
        stroke="#ffffff"
        strokeWidth="4"
        opacity=".5"
      />

      <text
        x="300"
        y="475"
        textAnchor="middle"
        fontSize="24"
        fontWeight="bold"
        fill="#ffffff"
      >
        SBS TECHNOLOGIES
      </text>
    </svg>
  );
}
