/**
 * Two marker drawings beside the headline, for screens with room to spare. The cable of the gamepad on the left runs down
 * behind the games; on the right it comes out again and splits into three, each strand as thick as the time it stands for.
 */
export const HeroArt = () => (
  <div aria-hidden className="pointer-events-none max-[80rem]:hidden">
    <svg viewBox="0 0 220 420" fill="none" strokeLinecap="round" strokeLinejoin="round" className="hero-art right-[calc(100%-4.5rem)]">
      <g transform="rotate(-13 100 170)">
        <path className="art-fill" fill="#8B5CF6" opacity=".9" d="M55 132H157C176 132 184 143 188 160L199 210C203 233 181 241 170 223L154 197H70L54 223C42 241 20 233 25 210L35 160C39 143 43 132 55 132Z" />
        <path className="art-line" pathLength="1" d="M48 125H150C169 125 177 136 181 153L192 203C196 226 174 234 163 216L147 190H63L47 216C35 234 13 226 18 203L28 153C32 136 36 125 48 125Z" />
        <path className="art-line" pathLength="1" d="M60 143V169M47 156H73" />
        <path className="art-dot" fill="#FBBF24" d="M140 141a7 7 0 1 0 .1 0Z" /><path className="art-dot" fill="#F472B6" d="M157 157a7 7 0 1 0 .1 0Z" />
        <path className="art-line" pathLength="1" d="M94 150H112" />
      </g>
      <path className="art-line art-cable" pathLength="1" d="M92 126C86 92 52 74 34 94C16 116 48 136 66 112C92 76 146 60 178 96C222 148 206 236 152 262C96 288 40 292 52 330C62 366 196 330 200 420" />
    </svg>
    <svg viewBox="0 0 220 420" fill="none" strokeLinecap="round" strokeLinejoin="round" className="hero-art left-[calc(100%-4.5rem)]">
      <path className="art-line art-cable" pathLength="1" d="M20 420C24 352 156 392 158 344C160 314 112 318 112 280" />
      <g className="art-strands" strokeWidth="1">
        <path pathLength="1" stroke="#8B5CF6" strokeWidth="13" d="M107 278C104 218 44 236 46 142" />
        <path pathLength="1" stroke="#F472B6" strokeWidth="9" d="M116 278C116 214 124 190 118 100" />
        <path pathLength="1" stroke="#FBBF24" strokeWidth="5" d="M122 278C126 222 186 236 182 176" />
      </g>
      {[[46, 116, 27, '#8B5CF6'], [117, 74, 22, '#F472B6'], [182, 158, 16, '#FBBF24']].map(([x, y, r, c]) => (
        <g key={c} className="art-dot">
          <circle cx={+x + 4} cy={+y + 4} r={r} fill={String(c)} />
          <circle cx={x} cy={y} r={r} fill="#FFFDF5" stroke="#1E293B" strokeWidth="4" />
          <path d={`M${+x + +r * 0.32} ${+y - +r * 0.34}C${+x - +r * 0.1} ${+y - +r * 0.62} ${+x - +r * 0.55} ${+y - +r * 0.12} ${x} ${y}S${+x + +r * 0.1} ${+y + +r * 0.62} ${+x - +r * 0.34} ${+y + +r * 0.36}M${x} ${+y - +r * 0.66}V${+y + +r * 0.66}`} stroke="#1E293B" strokeWidth={+r > 20 ? 3.5 : 2.6} />
        </g>
      ))}
    </svg>
  </div>
);
