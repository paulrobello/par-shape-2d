'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';

import './audio-controls.css';

export interface AudioSettings {
  music: number;
  effects: number;
  musicMuted: boolean;
  effectsMuted: boolean;
}

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  music: 0.4,
  effects: 0.7,
  musicMuted: false,
  effectsMuted: false,
};

const AUDIO_SETTINGS_KEY = 'par-shape-2d.audio-settings';

function readAudioSettings(): AudioSettings {
  try {
    const stored = window.localStorage.getItem(AUDIO_SETTINGS_KEY);
    if (!stored) return DEFAULT_AUDIO_SETTINGS;
    const parsed = JSON.parse(stored) as Partial<AudioSettings>;
    return {
      music: clampVolume(parsed.music, DEFAULT_AUDIO_SETTINGS.music),
      effects: clampVolume(parsed.effects, DEFAULT_AUDIO_SETTINGS.effects),
      musicMuted: parsed.musicMuted === true,
      effectsMuted: parsed.effectsMuted === true,
    };
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

function clampVolume(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

export function useAudioSettings() {
  const [settings, setSettings] = useState<AudioSettings>(() => readAudioSettings());

  const update = (next: AudioSettings) => {
    const safeSettings: AudioSettings = {
      music: clampVolume(next.music, DEFAULT_AUDIO_SETTINGS.music),
      effects: clampVolume(next.effects, DEFAULT_AUDIO_SETTINGS.effects),
      musicMuted: next.musicMuted === true,
      effectsMuted: next.effectsMuted === true,
    };
    setSettings(safeSettings);
    try {
      window.localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(safeSettings));
    } catch {
      // Audio controls remain usable when storage is unavailable or full.
    }
  };

  const refreshAudio = useCallback(() => setSettings(readAudioSettings()), []);
  return { settings, update, refreshAudio };
}

interface AudioControlsProps {
  onPreview: (playing: boolean) => void;
  onTestEffect: () => void;
  settings: AudioSettings;
  onChange: (next: AudioSettings) => void;
}

function VolumeControl({
  label,
  value,
  muted,
  onChange,
  onToggleMute,
}: {
  label: string;
  value: number;
  muted: boolean;
  onChange: (value: number) => void;
  onToggleMute: () => void;
}) {
  const id = `audio-${label.toLowerCase()}`;
  return (
    <div className="audio-control-row">
      <div className="audio-control-heading">
        <label htmlFor={id}>{label}</label>
        <button
          type="button"
          className="audio-mute-button"
          aria-pressed={muted}
          aria-label={`${muted ? 'Unmute' : 'Mute'} ${label.toLowerCase()}`}
          onClick={onToggleMute}
        >
          {muted ? 'Muted' : 'On'}
        </button>
      </div>
      <div className="audio-slider-line">
        <input
          id={id}
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={value}
          aria-valuetext={`${Math.round(value * 100)} percent`}
          onChange={event => onChange(Number(event.target.value))}
        />
        <output htmlFor={id}>{Math.round(value * 100)}%</output>
      </div>
    </div>
  );
}

export function AudioControls({ settings, onChange, onPreview, onTestEffect }: AudioControlsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState(false);
  const musicMuted = settings.musicMuted || settings.music === 0;
  const effectsMuted = settings.effectsMuted || settings.effects === 0;

  useEffect(() => {
    if (!preview) return;
    const sample = window.setInterval(() => { if (!document.hidden) onTestEffect(); }, 1200);
    return () => window.clearInterval(sample);
  }, [preview, onTestEffect]);

  useEffect(() => {
    const hide = () => { if (document.hidden) dialog.current?.close(); };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);

  function togglePreview(playing: boolean) {
    setPreview(playing);
    onPreview(playing);
  }

  function change(next: Partial<AudioSettings>) {
    const value = { ...settings, ...next };
    onChange(value);
    if (preview && (value.musicMuted || !value.music) && (value.effectsMuted || !value.effects)) {
      togglePreview(false);
    }
  }

  return (
    <>
      <button type="button" className="audio-settings-button" aria-label="Sound settings"
        aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <Icon name="volume" size={17} /> Sound
      </button>
      <dialog
        ref={dialog}
        className="audio-dialog"
        aria-labelledby="audio-dialog-title"
        onClose={() => { if (preview) togglePreview(false); }}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      >
        <div className="audio-dialog-panel">
          <div className="audio-dialog-heading">
            <h3 id="audio-dialog-title">Sound settings</h3>
            <button type="button" className="audio-dialog-close" aria-label="Close sound settings"
              onClick={() => dialog.current?.close()}><Icon name="close" /></button>
          </div>
          <VolumeControl label="Music" value={settings.music} muted={musicMuted}
            onChange={music => change({ music, musicMuted: false })}
            onToggleMute={() => change({ musicMuted: !musicMuted, music: settings.music || DEFAULT_AUDIO_SETTINGS.music })} />
          <VolumeControl label="Effects" value={settings.effects} muted={effectsMuted}
            onChange={effects => change({ effects, effectsMuted: false })}
            onToggleMute={() => change({ effectsMuted: !effectsMuted, effects: settings.effects || DEFAULT_AUDIO_SETTINGS.effects })} />
          <button type="button" className="ui-button audio-preview" disabled={musicMuted && effectsMuted}
            onClick={() => togglePreview(!preview)}>
            <Icon name={preview ? 'pause' : 'play'} size={16} /> {preview ? 'Stop preview' : 'Preview sound'}
          </button>
        </div>
      </dialog>
    </>
  );
}
