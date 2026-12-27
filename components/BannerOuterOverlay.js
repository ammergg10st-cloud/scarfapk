export default function BannerOuterOverlay({ outerKey = "none", compact = false }) {
  if (!outerKey || outerKey === "none") return null;
  const cls = `bouter-layer bouter-${outerKey}${compact ? " compact" : ""}`;

  if (outerKey === "creepy_eyes") {
    // Manga void eyes overflowing above the top & side borders (Discord pop-out style)
    return (
      <div aria-hidden="true" className={cls}>
        <svg viewBox="0 0 800 110" preserveAspectRatio="none" className="bouter-svg">
          <defs>
            <filter id="bouterShadow" x="-10%" y="-20%" width="120%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000" floodOpacity="0.85" />
            </filter>
          </defs>
          <path
            filter="url(#bouterShadow)"
            d="M0,110 L0,62 C40,34 86,28 134,42 C178,10 245,4 300,26 C356,0 444,0 500,26 C555,4 622,10 666,42 C714,28 760,34 800,62 L800,110 Z"
            fill="#07070c"
          />
          {/* Left cluster */}
          <g fill="#fff" stroke="#000" strokeWidth="2.5">
            <path d="M26,74 Q58,52 92,74 Q58,86 26,74 Z" />
            <circle cx="60" cy="70" r="6" fill="#0b0b12" />
            <path d="M112,56 Q142,38 172,56 Q142,68 112,56 Z" />
            <circle cx="144" cy="52" r="5" fill="#0b0b12" />
            <path d="M168,78 Q214,48 264,74 Q216,92 168,78 Z" />
            <ellipse cx="218" cy="70" rx="8" ry="11" fill="#0b0b12" />
            {/* Center giant eye */}
            <path d="M312,58 Q400,6 488,58 Q400,88 312,58 Z" />
            <ellipse cx="400" cy="50" rx="18" ry="20" fill="#0b0b12" />
            <circle cx="394" cy="44" r="4.5" fill="#fff" />
            {/* Lower center peek eye */}
            <path d="M324,96 Q360,80 398,96 Q360,106 324,96 Z" />
            <circle cx="362" cy="94" r="4.5" fill="#0b0b12" />
            {/* Right cluster */}
            <path d="M536,74 Q586,48 632,78 Q584,92 536,74 Z" />
            <ellipse cx="582" cy="70" rx="8" ry="11" fill="#0b0b12" />
            <path d="M628,56 Q658,38 688,56 Q658,68 628,56 Z" />
            <circle cx="656" cy="52" r="5" fill="#0b0b12" />
            <path d="M708,74 Q742,52 774,74 Q742,86 708,74 Z" />
            <circle cx="740" cy="70" r="6" fill="#0b0b12" />
          </g>
        </svg>
      </div>
    );
  }

  if (outerKey === "demon_horns") {
    return (
      <div aria-hidden="true" className={cls}>
        <svg viewBox="0 0 800 110" preserveAspectRatio="none" className="bouter-svg">
          <defs>
            <linearGradient id="hornG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff4d6d" />
              <stop offset="55%" stopColor="#9f1239" />
              <stop offset="100%" stopColor="#1a050c" />
            </linearGradient>
          </defs>
          <path d="M120,106 C106,62 64,28 24,14 C56,48 68,78 60,108 Z" fill="url(#hornG)" stroke="#ffd6e0" strokeWidth="1.5" />
          <path d="M210,106 C198,68 176,42 152,32 C164,62 170,84 166,108 Z" fill="url(#hornG)" stroke="#ff8fa3" strokeWidth="1.2" />
          <path d="M680,106 C694,62 736,28 776,14 C744,48 732,78 740,108 Z" fill="url(#hornG)" stroke="#ffd6e0" strokeWidth="1.5" />
          <path d="M590,106 C602,68 624,42 648,32 C636,62 630,84 634,108 Z" fill="url(#hornG)" stroke="#ff8fa3" strokeWidth="1.2" />
          <path d="M0,108 L800,108" stroke="#ff245b" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
        </svg>
      </div>
    );
  }

  if (outerKey === "sakura_arch") {
    return (
      <div aria-hidden="true" className={cls}>
        <svg viewBox="0 0 800 110" preserveAspectRatio="none" className="bouter-svg">
          <path d="M-10,98 Q120,18 290,82" fill="none" stroke="#5c2a3a" strokeWidth="7" strokeLinecap="round" />
          <path d="M810,98 Q680,18 510,82" fill="none" stroke="#5c2a3a" strokeWidth="7" strokeLinecap="round" />
          {[
            [62, 62, 16], [108, 42, 19], [164, 38, 15], [220, 56, 13], [268, 76, 11],
            [738, 62, 16], [692, 42, 19], [636, 38, 15], [580, 56, 13], [532, 76, 11],
            [396, 86, 12], [430, 92, 9],
          ].map(([cx, cy, r], i) => (
            <g key={i} transform={`translate(${cx},${cy})`}>
              <circle r={r} fill="#ff8ec4" opacity="0.92" />
              <circle r={r * 0.62} fill="#ffd6ea" />
              <circle r={r * 0.24} fill="#ff2e93" />
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (outerKey === "angel_wings") {
    return (
      <div aria-hidden="true" className={cls}>
        <svg viewBox="0 0 800 110" preserveAspectRatio="none" className="bouter-svg">
          <defs>
            <linearGradient id="wingG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.45" />
            </linearGradient>
          </defs>
          <path d="M0,104 C22,34 106,8 214,22 C180,32 162,48 158,64 C196,42 238,44 268,62 C230,68 206,82 196,104 Z" fill="url(#wingG)" />
          <path d="M800,104 C778,34 694,8 586,22 C620,32 638,48 642,64 C604,42 562,44 532,62 C570,68 594,82 604,104 Z" fill="url(#wingG)" />
        </svg>
      </div>
    );
  }

  if (outerKey === "dragon_flames") {
    return (
      <div aria-hidden="true" className={cls}>
        <i className="bouter-flames-bar" />
      </div>
    );
  }

  if (outerKey === "toji_chains_edge") {
    return (
      <div aria-hidden="true" className={cls}>
        <i className="bouter-chain-top" />
        <span className="bouter-chain-badge">伏黒 甚爾</span>
      </div>
    );
  }

  if (outerKey === "lightning_crown") {
    return (
      <div aria-hidden="true" className={cls}>
        <svg viewBox="0 0 800 100" preserveAspectRatio="none" className="bouter-svg bouter-zap">
          <polyline points="0,92 60,72 86,86 144,32 166,76 232,58 296,88 348,22 380,68 418,12 446,72 520,42 560,82 638,26 672,78 738,48 800,90" fill="none" stroke="#00e5ff" strokeWidth="4" strokeLinejoin="round" />
          <polyline points="0,92 60,72 86,86 144,32 166,76 232,58 296,88 348,22 380,68 418,12 446,72 520,42 560,82 638,26 672,78 738,48 800,90" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }

  if (outerKey === "royal_crown") {
    return (
      <div aria-hidden="true" className={cls}>
        <svg viewBox="0 0 800 110" preserveAspectRatio="xMidYMax meet" className="bouter-svg">
          <defs>
            <linearGradient id="crownG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff7ad" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fde047" />
            </linearGradient>
          </defs>
          <path d="M320,104 L334,46 L368,74 L400,20 L432,74 L466,46 L480,104 Z" fill="url(#crownG)" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="400" cy="18" r="6" fill="#ff2e93" />
          <circle cx="334" cy="44" r="5" fill="#00e5ff" />
          <circle cx="466" cy="44" r="5" fill="#00e5ff" />
          <rect x="318" y="96" width="164" height="10" rx="5" fill="url(#crownG)" stroke="#92400e" strokeWidth="1.5" />
        </svg>
      </div>
    );
  }

  return null;
}
