type Cue = 'release' | 'land' | 'blocked' | 'tray' | 'win' | 'loss';
type Track = Cue | 'workshop';

const effects: Cue[] = ['release', 'land', 'blocked', 'tray', 'win', 'loss'];
const MAX_EFFECTS = 8;
const FADE = 0.03;

function clamp(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

export class GameAudio {
  private context?: AudioContext;
  private effectsGain?: GainNode;
  private readonly buffers = new Map<Track, AudioBuffer>();
  private readonly loading = new Set<Track>();
  private readonly pendingUntil = new Map<Cue, number>();
  private readonly active = new Set<AudioBufferSourceNode>();
  private readonly lastPlayed = new Map<Cue, number>();
  private music?: { source: AudioBufferSourceNode; gain: GainNode; startedAt: number };
  private offset = 0;
  private musicVolume = 0.4;
  private effectsVolume = 0.7;
  private playing = false;
  private disposed = false;
  private readonly requests = new AbortController();

  // Called synchronously from the initiating gesture, including keyboard start.
  public unlock(): void {
    if (this.disposed || (!this.musicVolume && !this.effectsVolume)) return;
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.effectsGain = this.context.createGain();
        this.effectsGain.gain.value = this.effectsVolume;
        this.effectsGain.connect(this.context.destination);
      }
      const context = this.context;
      void context.resume().then(() => {
        if (this.disposed) return;
        if (this.effectsVolume) {
          for (const cue of effects) {
            if (this.buffers.has(cue)) this.playPending(cue);
            else void this.load(cue, context);
          }
        }
        if (this.musicVolume) void this.load('workshop', context);
        this.startMusic();
      }).catch(() => { /* A later gesture can retry a blocked resume. */ });
    } catch {
      // Audio is optional on browsers without Web Audio or an available output device.
    }
  }

  private async load(track: Track, context: AudioContext): Promise<void> {
    if (this.buffers.has(track) || this.loading.has(track)) return;
    this.loading.add(track);
    try {
      const extension = track === 'workshop' ? 'mp3' : 'wav';
      const response = await fetch(`/audio/${track}.${extension}`, { signal: this.requests.signal });
      if (!response.ok || this.disposed) return;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (this.disposed) return;
      this.buffers.set(track, buffer);
      if (track === 'workshop') this.startMusic();
      else this.playPending(track);
    } catch {
      // A failed cue is retried on the next unlock, never on every screw tap.
    } finally {
      this.loading.delete(track);
    }
  }

  public setPlaying(playing: boolean): void {
    this.playing = playing;
    if (playing) this.startMusic();
    else this.pauseMusic();
  }

  public setVolumes(music: number, effects: number): void {
    const enabled = (!this.musicVolume && music > 0) || (!this.effectsVolume && effects > 0);
    this.musicVolume = clamp(music);
    this.effectsVolume = clamp(effects);
    if (enabled && this.playing) this.unlock();
    if (this.effectsGain) this.effectsGain.gain.value = this.effectsVolume;
    if (!this.effectsVolume) this.stopEffects();
    if (!this.musicVolume) this.pauseMusic();
    else if (this.music && this.context) {
      this.music.gain.gain.setTargetAtTime(this.musicVolume, this.context.currentTime, 0.01);
    } else this.startMusic();
  }

  private startMusic(): void {
    const context = this.context;
    const buffer = this.buffers.get('workshop');
    if (!context || !buffer || this.music || !this.playing || !this.musicVolume || context.state !== 'running') return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    gain.connect(context.destination);
    const now = context.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(this.musicVolume, now + FADE);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(0, this.offset);
    this.music = { source, gain, startedAt: now - this.offset };
  }

  private pauseMusic(): void {
    if (!this.music || !this.context) return;
    const { source, gain, startedAt } = this.music;
    const now = this.context.currentTime;
    this.offset = (now - startedAt) % source.buffer!.duration;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, FADE / 5);
    source.stop(now + FADE);
    this.music = undefined;
  }

  private playPending(cue: Cue): void {
    const deadline = this.pendingUntil.get(cue);
    this.pendingUntil.delete(cue);
    if (deadline !== undefined && performance.now() <= deadline) this.play(cue);
  }

  public play(cue: Cue): void {
    const context = this.context;
    const buffer = this.buffers.get(cue);
    if (!context || !this.effectsGain || !this.effectsVolume) return;
    if (!buffer || context.state !== 'running') {
      // Late taps are misleading. Result cues can still play over their result screen.
      const graceMs = cue === 'win' || cue === 'loss' ? 800 : 120;
      this.pendingUntil.set(cue, performance.now() + graceMs);
      return;
    }
    // Several transfers can arrive in the same frame. Avoid stacking identical transients.
    if (this.active.size >= MAX_EFFECTS || context.currentTime - (this.lastPlayed.get(cue) ?? -1) < 0.045) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    if (cue === 'release') source.playbackRate.value = 0.98 + Math.random() * 0.04;
    source.connect(this.effectsGain);
    this.active.add(source);
    this.lastPlayed.set(cue, context.currentTime);
    source.onended = () => { this.active.delete(source); source.disconnect(); };
    source.start();
  }

  public stopEffects(): void {
    for (const source of this.active) {
      source.stop();
      source.disconnect();
    }
    this.active.clear();
    this.lastPlayed.clear();
    this.pendingUntil.clear();
  }

  public dispose(): void {
    this.disposed = true;
    this.requests.abort();
    this.stopEffects();
    this.pauseMusic();
    this.buffers.clear();
    void this.context?.close().catch(() => {});
    this.context = undefined;
    this.effectsGain = undefined;
  }
}
