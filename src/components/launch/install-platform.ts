export type InstallPlatform =
  | "ios-safari"
  | "ios-other"
  | "android-chrome"
  | "quest-browser"
  | "macos-safari"
  | "desktop-chromium"
  | "firefox-windows"
  | "firefox-desktop"
  | "other";

export interface InstallInstructions {
  platform: InstallPlatform;
  text: string;
}

export function classifyInstallPlatform(userAgent: string, platform = "", touchPoints = 0): InstallPlatform {
  const ua = userAgent.toLowerCase();
  const os = platform.toLowerCase();
  if (/quest|oculus/.test(ua)) return "quest-browser";
  if (/iphone|ipad|ipod/.test(ua) || (os === "macintel" && touchPoints > 1)) {
    return /crios|fxios|edgios/.test(ua) ? "ios-other" : "ios-safari";
  }
  if (/android/.test(ua) && /chrome|chromium|samsungbrowser/.test(ua)) return "android-chrome";
  if (/mac/.test(os) && /safari/.test(ua) && !/chrome|chromium/.test(ua)) return "macos-safari";
  if (/windows/.test(ua) && /firefox/.test(ua)) return "firefox-windows";
  if (/firefox/.test(ua)) return "firefox-desktop";
  if (/chrome|chromium|edg\//.test(ua)) return "desktop-chromium";
  return "other";
}

export function getInstallInstructions(userAgent: string, platform = "", touchPoints = 0): InstallInstructions {
  const detected = classifyInstallPlatform(userAgent, platform, touchPoints);
  const text: Record<InstallPlatform, string> = {
    "ios-other": "Open this page in Safari. Choose Share and Add to Home Screen.",
    "ios-safari": "Open the Share menu, then choose Add to Home Screen.",
    "android-chrome": "Open the browser menu, then choose Install app or Add to Home screen.",
    "quest-browser": "Open the Quest Browser menu and choose Add shortcut to Library.",
    "macos-safari": "Choose File > Add to Dock, or use the Share menu and choose Add to Dock.",
    "desktop-chromium": "Use the install icon in the address bar, or choose Install from the browser menu.",
    "firefox-windows": "Use the web apps button in the address bar if available.",
    "firefox-desktop": "Open this page in Chrome or Edge and select the install icon.",
    other: "Use your browser's menu to add this game to your home screen or install it as an app.",
  };
  return { platform: detected, text: text[detected] };
}
