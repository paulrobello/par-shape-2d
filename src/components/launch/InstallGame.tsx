'use client';

import { useEffect, useState } from 'react';
import { getInstallInstructions } from './install-platform';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const preference = 'par-shape-2d.install.seen';

export function InstallGame() {
  const [state, setState] = useState<'hidden' | 'offer' | 'link' | 'help' | 'installed'>('hidden');
  const [request, setRequest] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (!query.has('installprompt') && (navigator.webdriver || query.has('noinstall') || query.has('debug'))) return;
    const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches ||
      ('standalone' in navigator && navigator.standalone);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setRequest(event as InstallPrompt);
    };
    const onInstalled = () => setState('installed');
    const initialize = () => {
      if (installed) return onInstalled();
      try {
        setState(localStorage.getItem(preference) ? 'link' : 'offer');
        localStorage.setItem(preference, '1');
      } catch {
        setState('link');
      }
    };
    const initial = window.setTimeout(initialize, 0);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.clearTimeout(initial);
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!request) return setState('help');
    try {
      await request.prompt();
      const choice = await request.userChoice;
      setState(choice.outcome === 'accepted' ? 'installed' : 'link');
    } catch {
      setState('help');
    } finally {
      setRequest(null);
    }
  };

  if (state === 'hidden') return null;
  if (state === 'installed') return <span className="install-row">App installed</span>;
  if (state === 'help') return (
    <div className="install-row" role="status">
      <span>{getInstallInstructions(navigator.userAgent, navigator.platform, navigator.maxTouchPoints).text}</span>
      <button type="button" onClick={() => setState('link')}>Done</button>
    </div>
  );
  return (
    <div className="install-row">
      <button type="button" onClick={install}>Install app</button>
      {state === 'offer' && <button type="button" onClick={() => setState('link')}>Not now</button>}
    </div>
  );
}
