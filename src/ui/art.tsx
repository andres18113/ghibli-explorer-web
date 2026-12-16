// Small hand-drawn illustrations shared across the app.

/** A soft cumulus cloud. `seed` varies the puff arrangement. */
export function Cloud({ width = 320, seed = 0, className, style }: { width?: number; seed?: number; className?: string; style?: React.CSSProperties }) {
  const puffs = [
    [62, 70, 44], [110, 52, 56], [170, 46, 62], [228, 60, 48], [270, 78, 34], [140, 84, 52], [86, 92, 36], [210, 92, 40],
  ].map(([x, y, r], i) => [x + ((seed * 13 + i * 7) % 11) - 5, y + ((seed * 5 + i * 3) % 7) - 3, r] as const);
  return (
    <svg className={className} style={style} width={width} viewBox="0 0 330 130" aria-hidden="true" focusable="false">
      <g fill="#fff">
        {puffs.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
        <rect x="40" y="86" width="250" height="40" rx="20" />
      </g>
      <g fill="#dbe7f3" opacity="0.8">
        {puffs.slice(5).map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y + r * 0.55} rx={r * 0.9} ry={r * 0.32} />)}
      </g>
    </svg>
  );
}

/** The soot sprite that points at whatever an algorithm is looking at. */
export function SootSprite({ size = 30, looking = 0 }: { size?: number; looking?: -1 | 0 | 1 }) {
  const dx = looking * 1.7;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <g fill="none" stroke="#171522" strokeWidth="2" strokeLinecap="round">
        <path d="M10 27Q3 28 2 35M38 26Q44 25 46 31M18 37l-3 8h-4M30 37l3 8h4" />
      </g>
      <path fill="#191624" stroke="#fff4d0" strokeWidth="1.2" strokeLinejoin="round"
        d="M24 4l4-3 1 5 6-2-1 5 7-1-3 6 6 1-4 5 5 3-5 3 3 6-6-1 1 6-6-2-1 6-5-3-4 4-3-4-6 2 1-5-7 1 2-6-6-1 4-5-5-4 6-2-4-6 7 1-1-6 6 2 2-6 4 3Z" />
      <path d="M11 17Q15 6 29 9Q16 10 11 17" fill="#575162" />
      {[17, 31].map((cx) => (
        <g key={cx}>
          <ellipse cx={cx} cy="22" rx="6.6" ry="7.4" fill="#fffdf2" />
          <circle cx={cx + dx} cy="23.5" r="3.35" fill="#171522" />
          <circle cx={cx + dx - 1} cy="22.2" r="1" fill="white" />
        </g>
      ))}
    </svg>
  );
}

export function ForestSpirit({ mood = "thinking", className }: { mood?: "thinking" | "happy" | "resting"; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 160 174" aria-hidden="true" focusable="false">
      <ellipse cx="80" cy="164" rx="66" ry="7" fill="#243d3420" />
      <path fill="#626962" d="M45 51Q29 34 47 5Q60 15 57 42L103 42Q100 15 113 5Q131 34 115 51Z" />
      <path fill="#818780" stroke="#535c56" strokeWidth="2" d="M80 32C40 32 13 69 13 120Q13 165 80 165T147 120C147 69 120 32 80 32Z" />
      <path fill="#f6eed6" d="M27 133C27 101 50 83 80 83S133 101 133 133Q133 162 80 162T27 133Z" />
      <g fill="none" stroke="#777e74" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M51 106l7-5 7 4m8-4 7-5 7 5m8 4 7-4 7 5M41 122l7-5 7 4m7-3 7-5 7 4m8 0 7-4 7 5m7 3 7-4 7 5" />
      </g>
      <g stroke="#282f2c" strokeWidth="2.3" strokeLinecap="round" fill="none">
        <path d="M39 70L9 64M39 75L4 76M40 80L12 87M121 70L151 64M121 75L156 76M120 80L148 87" />
        {mood === "resting" ? <path d="M42 61q8 6 16 0M102 61q8 6 16 0" /> : [50,110].map(cx => (
          <g key={cx}>
            <circle cx={cx} cy="61" r="8" strokeWidth="1.2" fill="#fffdf3" />
            <circle className="spirit-pupil" cx={cx} cy={mood === "thinking" ? 58 : 61} r="3.4" fill="#222929" stroke="none" />
          </g>
        ))}
        <path d="M72 61q8-4 16 0-8 9-16 0Z" fill="#282f2c" />
        {mood === "happy" && <path d="M72 74q8 5 16 0" />}
      </g>
      <g fill="#626962">
        <ellipse cx="46" cy="159" rx="17" ry="8" />
        <ellipse cx="114" cy="159" rx="17" ry="8" />
      </g>
      <path d="M58 36Q68 16 104 26Q95 40 58 36" fill="#538349" />
      <path d="M61 35Q78 27 96 28M84 29Q86 17 80 13" fill="none" stroke="#345b37" strokeWidth="2" />
    </svg>
  );
}
