import { useEffect, useState } from 'react';

let introPlayed = false;

/** The mark. On the first page load a gamepad, a coin and a robot shuffle past, then the three slices land and the word splits once. */
export function Logo() {
  const [intro] = useState(() => !introPlayed);
  useEffect(() => { introPlayed = true; }, []);
  return (
    <>
    <svg viewBox="0 0 48 48" className={`size-8 overflow-visible ${intro ? 'logo-intro' : ''}`} stroke="#1E293B" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none" aria-hidden>
      {intro && (
        <>
          <g className="logo-guest">
            <path d="M13 9.5V8M35 9.5V8" strokeWidth="5" />
            <path d="M14 11H34C39 11 41 14 42 19L45 33C46 40 40 42 37.5 37L33 29H15L10.5 37C8 42 2 40 3 33L6 19C7 14 9 11 14 11Z" fill="#8B5CF6" />
            <path d="M13.5 15.5V21.5M10.5 18.5H16.5" stroke="#fff" strokeWidth="2.8" />
            <path d="M31 17.5H31.01" stroke="#F472B6" strokeWidth="4" />
            <path d="M36 20H36.01" stroke="#FBBF24" strokeWidth="4" />
            <circle cx="18" cy="27.5" r="3.6" fill="#F472B6" strokeWidth="2.6" />
            <circle cx="30" cy="27.5" r="3.6" fill="#FBBF24" strokeWidth="2.6" />
          </g>
          <g className="logo-guest">
            <circle cx="24" cy="24" r="18" fill="#FBBF24" />
            <path d="M19 15.5V32.5M19 15.5H26A4.2 4.2 0 0 1 26 24H19M26 24H27A4.2 4.2 0 0 1 27 32.5H19M21.5 12V15.5M26 12V15.5M21.5 32.5V36M26 32.5V36" strokeWidth="2.8" />
          </g>
          <g className="logo-guest">
            <path d="M24 14V8" />
            <circle cx="24" cy="6.5" r="2.5" fill="#FBBF24" />
            <path d="M5 24V31M43 24V31" />
            <rect x="9" y="14" width="30" height="27" rx="7" fill="#8B5CF6" />
            <path d="M18 24V26M30 24V26" stroke="#fff" strokeWidth="5" />
            <path d="M19 34H29" stroke="#F472B6" />
          </g>
        </>
      )}
      <path className="logo-slice" d="M10 6 25 14.8V33.2L10 42Z" fill="#8B5CF6" />
      <path className="logo-slice" d="M25 14.8 33 19.5V28.5L25 33.2Z" fill="#F472B6" />
      <path className="logo-slice" d="M33 19.5 41 24 33 28.5Z" fill="#FBBF24" />
    </svg>
    <span className="max-[26rem]:sr-only">Play<span className={intro ? 'word-split' : undefined}>split{intro && <><i className="word-half" data-text="split" aria-hidden /><i className="word-half" data-text="split" aria-hidden /><b className="word-cut" aria-hidden /></>}</span></span>
    </>
  );
}
