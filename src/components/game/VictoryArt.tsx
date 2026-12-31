import { useEffect, useState } from 'react';
import './victory.css';

const teeth = Array.from({ length: 12 }, (_, i) => i * 30);
const glints = [
  [-161, -79, 11], [130, -88, 6], [176, 39, 9], [-136, 66, 7], [114, 92, 12], [-107, -108, 5],
];

function Gear() {
  return (
    <g className="win-gear">
      <use href="#gear-outline" y="7" fill="#8f481c" stroke="#542c20" strokeWidth="4" />
      <use href="#gear-outline" y="4" fill="#cc731c" />
      <use href="#gear-outline" fill="url(#brass)" />
      <circle r="80" fill="#a75512" stroke="#fffaad" strokeWidth="2" />
      <circle r="76" cy="1" fill="url(#brass)" />
      <circle r="69" fill="#0c223a" stroke="#b56317" strokeWidth="2" />
      <circle r="65" cy="3" fill="url(#enamel)" stroke="#3689a6" strokeWidth="1.5" />
      {teeth.map(angle => (
        <g key={angle} transform={`rotate(${angle + 15})`}>
          <circle cy="-73" r="2.2" fill="#9e5316" />
          <circle cy="-74" r="1.4" fill="#fff4b2" />
        </g>
      ))}
    </g>
  );
}

function StarPlate() {
  return (
    <g className="win-star" strokeLinejoin="round">
      <use href="#win-star" y="6" fill="#a35513" stroke="#713c1e" strokeWidth="5" />
      <use href="#win-star" fill="url(#brass)" stroke="#ffed91" strokeWidth="5" />
      <path d="M0 0V-55L17-23 54-17Z" fill="#ffba28" />
      <path d="M0 0 54-17 28 9 34 46Z" fill="#ff9b12" />
      <path d="M0 0 34 46 0 30-34 46Z" fill="#ffd84c" />
      <path d="M0 0-34 46-28 9-54-17Z" fill="#ffb91f" />
      <path d="M0 0-54-17-17-23 0-55Z" fill="#fff6aa" />
      <path d="M0 0 17-23 54-17ZM0 0 0 30-34 46Z" fill="#fff0a0" opacity=".6" />
      <path d="M0 0 28 9 34 46ZM0 0-28 9-34 46Z" fill="#e77912" opacity=".6" />
      <circle cy="1" r="17" fill="#995424" stroke="#ffea89" strokeWidth="2.5" />
      <g className="win-screw"><use href="#win-bolt" /></g>
    </g>
  );
}

export function VictoryArt() {
  return (
    <div className="victory-art" aria-hidden="true">
      <div className="win-rays" />
      <svg viewBox="-220 -132 440 280" fill="none">
        <defs>
          <linearGradient id="brass" x1=".28" y1="0" x2=".68" y2="1">
            <stop stopColor="#fff8b1"/><stop offset=".26" stopColor="#ffd95d"/>
            <stop offset=".55" stopColor="#ffad18"/><stop offset=".82" stopColor="#ffcf38"/>
            <stop offset="1" stopColor="#ed8013"/>
          </linearGradient>
          <linearGradient id="enamel" x2=".45" y2="1">
            <stop stopColor="#246587"/><stop offset="1" stopColor="#0e304e"/>
          </linearGradient>
          <linearGradient id="feather" x2=".2" y2="1">
            <stop stopColor="#b8fffb"/><stop offset=".5" stopColor="#58d8ec"/>
            <stop offset="1" stopColor="#259aca"/>
          </linearGradient>
          <linearGradient id="win-steel" x2=".2" y2="1">
            <stop stopColor="white"/><stop offset="1" stopColor="#a1bbd3"/>
          </linearGradient>
          <linearGradient id="reflection">
            <stop stopColor="#fff" stopOpacity="0"/><stop offset=".52" stopColor="#fff" stopOpacity=".65"/>
            <stop offset="1" stopColor="#fff" stopOpacity="0"/>
          </linearGradient>
          <g id="win-bolt">
            <circle cy="2" r="15" fill="#132941" />
            <circle r="14" fill="url(#win-steel)" stroke="white" strokeWidth="1.8" />
            <path d="M-7 0H7M0-7V7" stroke="#213751" strokeWidth="5" strokeLinecap="round" />
          </g>
          <g id="gear-outline">
            <circle r="84" />
            {teeth.map(angle => (
              <g key={angle} transform={`rotate(${angle})`}>
                <path d="M-17-81-13-94Q-12-98-8-98H8Q12-98 13-94L17-81Z" />
                <path d="M-15-85-12-94Q-11-96-8-96H9" stroke="#fff8b9" strokeWidth="2.6" opacity=".8" />
              </g>
            ))}
          </g>
          <path id="win-star" d="M0-56 17-23 54-17 28 9 34 46 0 30-34 46-28 9-54-17-17-23Z" />
          <g id="wing">
            {[0, 1, 2].map(i => (
              <g key={i} transform={`translate(${-i*18} ${i*34})`}>
                <path d="M45-22 188-59Q196-61 194-53L187-34Q183-24 172-21L45 10Z"
                  fill="#10597d" stroke="#0a3555" strokeWidth="3" />
                <path d="M45-27 188-64Q196-66 194-58L186-40Q183-32 172-29L45 5Z"
                  fill="url(#feather)" stroke="#a0f6fe" strokeWidth="2.4" />
                <path d="M110-26 176-44" stroke="#fff" opacity=".48" strokeWidth="3" strokeLinecap="round" />
              </g>
            ))}
            <use href="#win-bolt" transform="translate(121 -30) scale(.61) rotate(15)" />
          </g>
          <g id="tail">
            <path d="M1 74 62 43 104 131 67 122 49 144Z" fill="#9c3543" stroke="#592939" strokeWidth="2" />
            <path d="M1 69 62 39 104 126 66 116 49 139Z" fill="#ff7363" stroke="#ffab79" strokeWidth="2" />
            <path d="M10 72 62 48 90 99 37 117Z" fill="#b62f40" opacity=".55" />
            <path d="M21 72 49 125M67 69 89 116" stroke="#ffd782" strokeWidth="4" />
          </g>
          <clipPath id="medal-face"><circle r="82"/></clipPath>
        </defs>

        {[-1, 1].map(side => (
          <g key={side} transform={`scale(${side} 1)`}>
            <g className="win-tail"><use href="#tail"/></g>
            <g className="win-wing"><use href="#wing"/></g>
          </g>
        ))}
        <Gear />
        <StarPlate />
        <g clipPath="url(#medal-face)">
          <g className="win-gloss"><path d="M-75 97 7-97H76L-6 97Z" fill="url(#reflection)" /></g>
        </g>
        {glints.map(([x, y, r], i) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${r / 10})`}>
            <path className="win-glint" style={{ animationDelay: `${300 + i * 115}ms` }}
              d="M0-14Q1-1 11 0Q1 1 0 14Q-1 1-11 0Q-1-1 0-14Z" fill={i % 2 ? '#8af5e2' : '#ffe581'} />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function VictoryScores({ earned, total }: { earned: number; total: number }) {
  const [fraction, setFraction] = useState(() =>
    !earned || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 1 : 0
  );
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches || !earned) return;
    const start = performance.now();
    let handle: number;
    const tick = (time: number) => {
      const t = motion.matches ? 1 : Math.min(1, Math.max(0, (time - start - 510) / 760));
      setFraction(1 - (1 - t) ** 3);
      if (t < 1) handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [earned]);
  const points = Math.round(earned * fraction);
  return (
    <dl className="victory-scores">
      <div><dt>Level score</dt><dd>+{points.toLocaleString()}</dd></div>
      <div><dt>Total score</dt><dd>{(total - earned + points).toLocaleString()}</dd></div>
    </dl>
  );
}
