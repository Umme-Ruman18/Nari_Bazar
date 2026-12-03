import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./NariBazarIntro.css";

/*
 * Timeline (seconds)
 *  0.0-1.8  1. The Journey Begins   (sunset, glowing trail, petal, quote)
 *  1.8-3.4  2. Petals Closed        (lotus bud)
 *  3.4-5.0  3. Petals Open          (lotus blooms)
 *  5.0-6.6  4. Logo Takes Shape     (logo rises from lotus, swirl ring)
 *  6.6-9.6  5. Brand Reveal         (bright bg, NariBazar, tagline)
 *  10.0     iris-close to homepage
 * Every delay below must match the delays in NariBazarIntro.css.
 */
const EXIT_START_MS = 10000;
const EXIT_DURATION_MS = 1200; // total intro ≈ 11.2s
const OPEN_AT = 3.4; // petals start opening (s)

/* Plays on every full page load / refresh, but NOT on internal route changes. */
let introPlayedThisLoad = false;

function shouldPlayIntro() {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
  } catch (e) {
    /* ignore */
  }
  return !introPlayedThisLoad;
}

/* Lotus petals in SVG units: [openAngle, height]. Closed angle = 22% of open angle. */
const LAYERS = [
  { k: "b", w: 78, items: [[-84, 120], [-60, 150], [-34, 176], [34, 176], [60, 150], [84, 120]] },
  { k: "m", w: 74, items: [[-62, 150], [-38, 176], [-14, 196], [14, 196], [38, 176], [62, 150]] },
  { k: "f", w: 70, items: [[-44, 140], [-22, 170], [0, 190], [22, 170], [44, 140]] },
];

const FALLING = [
  { l: "6%", s: 14, dur: 8, del: 0.2, dx: "40px" },
  { l: "18%", s: 10, dur: 9, del: 1.8, dx: "-30px" },
  { l: "30%", s: 18, dur: 8.5, del: 0.9, dx: "50px" },
  { l: "44%", s: 11, dur: 9.5, del: 3.2, dx: "-40px" },
  { l: "58%", s: 16, dur: 8.2, del: 0.5, dx: "36px" },
  { l: "70%", s: 10, dur: 9.2, del: 2.6, dx: "-50px" },
  { l: "82%", s: 20, dur: 8.6, del: 1.4, dx: "30px" },
  { l: "93%", s: 12, dur: 9, del: 3.6, dx: "-36px" },
];

/** NariBazar logo drawn in SVG: purple + pink flames with the woman's face profile. */
function Logo({ className }) {
  return (
    <svg className={className} viewBox="0 0 200 240" aria-hidden="true">
      <defs>
        <linearGradient id="nbiLgA" x1="0.2" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#5b1a9a" />
          <stop offset="0.55" stopColor="#8b2fc9" />
          <stop offset="1" stopColor="#b57cf2" />
        </linearGradient>
        <linearGradient id="nbiLgB" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#d6246f" />
          <stop offset="0.6" stopColor="#ec4899" />
          <stop offset="1" stopColor="#f9a8d4" />
        </linearGradient>
        <linearGradient id="nbiLgF" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff7fb" />
          <stop offset="1" stopColor="#fbd5ea" />
        </linearGradient>
      </defs>
      {/* pink flame (right, behind the face) */}
      <path
        d="M122 38C152 58 178 92 172 132C168 162 142 190 104 212C122 186 134 160 132 136C130 112 122 90 118 74C116 62 118 50 122 38Z"
        fill="url(#nbiLgB)"
      />
      {/* face profile */}
      <path
        d="M70 70L90 70C102 70 108 80 110 94C111 100 112 106 114 110C118 116 124 122 128 126C130 128 128 131 124 131L118 132C119 136 121 139 118 142C121 145 120 149 116 151C117 156 114 160 108 163C106 170 104 178 106 188L70 192Z"
        fill="url(#nbiLgF)"
      />
      {/* purple flame (left, large crescent with swoosh tail) */}
      <path
        d="M96 6C58 36 24 78 34 128C40 158 64 180 84 194C94 202 100 216 100 236C92 214 82 196 78 176C70 150 68 110 80 70C86 50 92 30 96 6Z"
        fill="url(#nbiLgA)"
      />
    </svg>
  );
}

/**
 * NariBazarIntro
 * Props:
 *  - onComplete (optional): called when the intro finishes or is skipped.
 */
export default function NariBazarIntro({ onComplete }) {
  const [active, setActive] = useState(shouldPlayIntro);
  const [exiting, setExiting] = useState(false);

  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finish = useCallback(() => {
    introPlayedThisLoad = true;
    setActive(false);
    if (typeof onCompleteRef.current === "function") onCompleteRef.current();
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    introPlayedThisLoad = true;
    const exitTimer = setTimeout(() => setExiting(true), EXIT_START_MS);
    const doneTimer = setTimeout(finish, EXIT_START_MS + EXIT_DURATION_MS);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [active, finish]);

  useEffect(() => {
    if (!active) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [active, finish]);

  const particles = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        left: `${(i * 37) % 100}%`,
        top: `${20 + ((i * 53) % 70)}%`,
        size: 3 + ((i * 7) % 5),
        delay: `${(0.6 + ((i * 0.37) % 5)).toFixed(2)}s`,
        duration: `${(5 + ((i * 0.37) % 3)).toFixed(2)}s`,
      })),
    []
  );

  const petals = useMemo(
    () =>
      LAYERS.flatMap((layer, li) =>
        layer.items.map(([o, h], i) => {
          const w = layer.w;
          const f = (n) => n.toFixed(1);
          return {
            key: `${layer.k}${i}`,
            layer: layer.k,
            h,
            d: `M0 0C${f(-w * 0.62)} ${f(-h * 0.12)} ${f(-w * 0.62)} ${f(-h * 0.62)} 0 ${-h}C${f(w * 0.62)} ${f(-h * 0.62)} ${f(w * 0.62)} ${f(-h * 0.12)} 0 0Z`,
            style: {
              "--o": `${o}deg`,
              "--c": `${(o * 0.22).toFixed(1)}deg`,
              "--d": `${(OPEN_AT + li * 0.12 + i * 0.03).toFixed(2)}s`,
            },
          };
        })
      ),
    []
  );

  if (!active) return null;

  return (
    <div
      className={`nbi-overlay${exiting ? " is-exiting" : ""}`}
      role="dialog"
      aria-label="NariBazar introduction"
    >
      {/* Backdrop layers */}
      <div className="nbi-rays" aria-hidden="true" />
      <div className="nbi-floor" aria-hidden="true" />

      {/* 1. The Journey Begins: sunset, hills, water, glowing trail, petal, quote */}
      <div className="nbi-s1" aria-hidden="true">
        <div className="nbi-sun" />
        <svg className="nbi-hills" viewBox="0 0 1000 200" preserveAspectRatio="none">
          <path d="M0 140C90 90 170 70 260 100C340 128 420 150 520 135C640 115 720 70 820 60C900 52 960 70 1000 85V200H0Z" fill="rgba(120,70,170,0.5)" />
          <path d="M0 172C120 142 240 150 360 160C500 172 640 140 760 120C860 102 940 110 1000 122V200H0Z" fill="rgba(150,95,190,0.6)" />
        </svg>
        <div className="nbi-water">
          <i className="nbi-sunpath" />
        </div>
        <svg className="nbi-trail" viewBox="0 0 1000 300" preserveAspectRatio="none">
          <path className="nbi-trail-p nbi-trail-p--1" pathLength="1" d="M70 250C30 205 230 175 400 205C580 238 700 150 930 170" />
          <path className="nbi-trail-p nbi-trail-p--2" pathLength="1" d="M110 270C60 235 250 205 420 230C600 255 720 180 910 195" />
        </svg>
        <span className="nbi-s1-petal" />
        <p className="nbi-quote">
          A JOURNEY
          <br />
          OF MORE THAN
          <br />
          JUST SERVICES...
        </p>
      </div>

      <div className="nbi-bright" aria-hidden="true" />

      <div className="nbi-particles" aria-hidden="true">
        {particles.map((p, i) => (
          <span
            key={i}
            className="nbi-particle"
            style={{ left: p.left, top: p.top, width: p.size, height: p.size, animationDelay: p.delay, animationDuration: p.duration }}
          />
        ))}
      </div>

      {/* Square stage that holds the lotus + logo */}
      <div className="nbi-stage">
        <div className="nbi-ripples" aria-hidden="true">
          <span style={{ "--d": "1.8s" }} />
          <span style={{ "--d": "2.7s" }} />
          <span style={{ "--d": "3.6s" }} />
        </div>

        {/* 2-3. Lotus bud, then petals open */}
        <svg className="nbi-lotus" viewBox="-200 -360 400 380" aria-hidden="true">
          <defs>
            <linearGradient id="nbiPb" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#5b1a9a" />
              <stop offset="0.6" stopColor="#a855f7" />
              <stop offset="1" stopColor="#ecc8f5" />
            </linearGradient>
            <linearGradient id="nbiPm" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#9333be" />
              <stop offset="0.55" stopColor="#e05cb8" />
              <stop offset="1" stopColor="#ffd7eb" />
            </linearGradient>
            <linearGradient id="nbiPf" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#be185d" />
              <stop offset="0.55" stopColor="#f472b6" />
              <stop offset="1" stopColor="#fff1f8" />
            </linearGradient>
            <radialGradient id="nbiGlow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fff3c8" stopOpacity="0.95" />
              <stop offset="0.5" stopColor="#ffc8e6" stopOpacity="0.4" />
              <stop offset="1" stopColor="#ffc8e6" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse className="nbi-lotus-glow" cx="0" cy="-8" rx="190" ry="60" fill="url(#nbiGlow)" />
          {petals.map((p) => (
            <g key={p.key} className="nbi-lp" style={p.style}>
              <path d={p.d} fill={`url(#nbiP${p.layer})`} stroke="#f5c066" strokeOpacity="0.7" strokeWidth="0.9" />
              <path d={p.d} transform="scale(0.5 0.88)" fill="rgba(255,255,255,0.22)" />
              <path d={`M0 -6Q2 ${-p.h * 0.5} 0 ${-p.h * 0.9}`} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.8" />
            </g>
          ))}
        </svg>

        {/* 4. Swirl ring around the logo */}
        <svg className="nbi-swirl" viewBox="0 0 400 400" aria-hidden="true">
          <defs>
            <linearGradient id="nbiSwirlGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#E9D5FF" />
              <stop offset="0.5" stopColor="#F9A8D4" />
              <stop offset="1" stopColor="#C084FC" />
            </linearGradient>
          </defs>
          <ellipse className="nbi-sw nbi-sw--1" cx="200" cy="190" rx="185" ry="95" transform="rotate(-14 200 190)" pathLength="1" />
          <ellipse className="nbi-sw nbi-sw--2" cx="200" cy="190" rx="170" ry="70" transform="rotate(16 200 190)" pathLength="1" />
          <ellipse className="nbi-sw nbi-sw--3" cx="200" cy="190" rx="150" ry="110" transform="rotate(-60 200 190)" pathLength="1" />
        </svg>

        {/* 4-5. Logo + brand reveal */}
        <div className="nbi-lockup">
          <div className="nbi-lockup-in">
            <Logo className="nbi-mark nbi-mark--lockup" />
            <span className="nbi-lk-word">NariBazar</span>
            <p className="nbi-lk-tag">Discover Services. Empower Women.</p>
            <div className="nbi-lk-div" aria-hidden="true">
              <i />
              <svg viewBox="0 0 24 24">
                <path d="M12 20c-3-1.5-5-4-5-7 2 0 3.6.8 5 2.4 1.4-1.6 3-2.4 5-2.4 0 3-2 5.5-5 7z" />
                <path d="M12 15.4C10.6 13 10.6 9.6 12 5c1.4 4.6 1.4 8 0 10.4z" />
                <path d="M3 11c2.5 0 4.3 1 5.4 3M21 11c-2.5 0-4.3 1-5.4 3" />
              </svg>
              <i />
            </div>
          </div>
        </div>
      </div>

      {/* Drifting petals */}
      <div className="nbi-petals" aria-hidden="true">
        {FALLING.map((p, i) => (
          <span
            key={i}
            className="nbi-fall"
            style={{ "--l": p.l, "--s": `${p.s}px`, "--dur": `${p.dur}s`, "--del": `${p.del}s`, "--dx": p.dx }}
          />
        ))}
      </div>

      <button type="button" className="nbi-skip" onClick={finish}>
        Skip Intro <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}