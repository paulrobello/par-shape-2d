function Bolt({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <circle r="16" fill="#0a1628" opacity=".55" />
      <circle r="13.5" fill="url(#steel)" stroke="#fff" strokeOpacity=".65" strokeWidth="1.5" />
      <path d="M-7 0H7M0-7V7" stroke="#24354b" strokeWidth="4.5" strokeLinecap="round" />
    </g>
  );
}

export function PuzzleArt() {
  return (
    <svg className="puzzle-art" aria-hidden="true" viewBox="0 0 420 238" fill="none">
      <defs>
        <linearGradient id="steel" x2=".25" y2="1">
          <stop stopColor="#fff"/><stop offset="1" stopColor="#a3bbd1"/>
        </linearGradient>
        <linearGradient id="bevel" x2="0" y2="1">
          <stop stopColor="white" stopOpacity=".3"/><stop offset="1" stopOpacity="0"/>
        </linearGradient>
        <path id="plate" d="M-72-30H72a30 30 0 0 1 0 60H-72a30 30 0 0 1 0-60Z"/>
        <path id="cap" d="M-10-62Q0-68 10-62L51-38Q61-32 61-20V23Q61 35 50 41L10 64Q0 70-10 64L-50 41Q-61 35-61 23V-20Q-61-32-51-38Z"/>
      </defs>
      <g stroke="#6691af" strokeWidth="1.6" opacity=".7" strokeLinecap="round">
        <path d="M57 86h14m-7-7v14m265 95h16m-8-8v16M156 25h10m-5-5v10" />
        <circle cx="103" cy="194" r="4"/><circle cx="356" cy="74" r="5"/>
      </g>
      <g transform="translate(155 122) rotate(-33)">
        <use href="#plate" fill="#126a90" y="8"/>
        <use href="#plate" fill="#37b4e9" stroke="#95e6ff" strokeWidth="2.5"/>
        <use href="#plate" fill="url(#bevel)"/>
        <Bolt x={-72} y={0} turn={13}/><Bolt x={72} y={0}/>
      </g>
      <g transform="translate(275 117) rotate(17)">
        <use href="#cap" y="8" fill="#a34245"/>
        <use href="#cap" fill="#fa7062" stroke="#ffb49a" strokeWidth="2.5"/>
        <use href="#cap" fill="url(#bevel)"/>
        <Bolt x={0} y={-32} turn={5}/><Bolt x={29} y={18} turn={-30}/>
      </g>
      <g transform="translate(201 139) rotate(42)">
        <rect x="-90" y="-23" width="180" height="59" rx="15" fill="#b17a19"/>
        <rect x="-90" y="-30" width="180" height="59" rx="15" fill="#ffbf37" stroke="#ffe795" strokeWidth="2.5"/>
        <rect x="-90" y="-30" width="180" height="59" rx="15" fill="url(#bevel)"/>
        <Bolt x={-61} y={0} turn={-23}/><Bolt x={61} y={0} turn={10}/>
        <circle r="11" fill="#503517" stroke="#ffe39b" strokeWidth="3"/>
      </g>
    </svg>
  );
}
