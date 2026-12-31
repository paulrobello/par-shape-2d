const paths = {
  volume: 'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  cloud: 'M7 19h11a4.5 4.5 0 0 0 .6-9A7 7 0 0 0 5.1 9 5.1 5.1 0 0 0 7 19z',
  play: 'M6 4.5v15l13-7.5z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  again: 'M3 4v6h6M4 10a8.4 8.4 0 1 1 1.6 7.5',
  editor: 'm14 5 5 5M4 20l5-1L21 7l-5-5L4 14zM13 20h8',
  back: 'm10 5-7 7 7 7M3 12h18',
  next: 'M3 12h18m-7-7 7 7-7 7',
  check: 'm3 12 6 6L21 6',
  close: 'm6 6 12 12M6 18 18 6',
  select: 'm4 3 16 10-7 1-4 7z',
  circle: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  rectangle: 'M2 5h20v14H2z',
  polygon: 'm12 2 9 5v10l-9 5-9-5V7z',
  capsule: 'M3.9 11.2a6.3 6.3 0 0 0 8.9 8.9l7.3-7.3a6.3 6.3 0 0 0-8.9-8.9z',
  path: 'M5 8V17m2 2 10-2m2-2-4-9m-3-2L7 5M3 4h4v4H3zM12 2h4v4h-4zM17 15h4v4h-4zM3 17h4v4H3z',
  settings: 'M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z',
  open: 'M3 18V5h7l2 3h8v3M3 19l3-8h16l-3 8z',
  copy: 'M8 8h12v13H8zM4 16V3h12',
  save: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  new: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.4',
  rotate: 'M2 6v4h4M2 10a10 10 0 0 1 15-6M22 18v-4h-4m4 0a10 10 0 0 1-15 6M10 6h4v12h-4z',
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' || name === 'pause' ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
