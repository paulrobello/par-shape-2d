import { expect, it } from 'vitest';
import { classifyInstallPlatform } from './install-platform';

it.each([
  ['iPhone Safari', '', 5, 'ios-safari'],
  ['iPhone CriOS Safari', '', 5, 'ios-other'],
  ['Macintosh Safari', 'MacIntel', 5, 'ios-safari'],
  ['Macintosh Safari', 'MacIntel', 0, 'macos-safari'],
  ['Android Chrome Safari OculusBrowser', '', 0, 'quest-browser'],
  ['Android Chrome', '', 2, 'android-chrome'],
  ['Windows Firefox', '', 0, 'firefox-windows'],
  ['Macintosh Firefox', '', 0, 'firefox-desktop'],
  ['Chrome Safari', 'MacIntel', 0, 'desktop-chromium'],
] as const)('classifies %s on %s with %d touch points', (ua, platform, points, expected) => {
  expect(classifyInstallPlatform(ua, platform, points)).toBe(expected);
});
