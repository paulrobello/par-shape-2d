import { MAX_LEVEL } from '@/game/saves/checkpoint';
import { useCloudControls } from '@/components/cloud/CloudSaves';
import type { SaveLoadManager } from '@/game/core/managers/SaveLoadManager';
import { Icon } from '@/components/Icon';
import type { GameUiSnapshot } from './gameStore';
import { InstallGame } from '@/components/launch/InstallGame';
import { PuzzleArt } from './PuzzleArt';
import { VictoryArt, VictoryScores } from './VictoryArt';
import { AudioControls, type AudioSettings } from './AudioControls';

interface ScreenProps {
  ui: GameUiSnapshot;
  saves: SaveLoadManager;
  onRestore: () => void;
  onPlay: () => void;
  onPause: () => void;
  onRetry: () => void;
  onNext: () => void;
  onDebug: () => void;
  blocked: boolean;
  countdown: number | null;
  audio: AudioSettings;
  onPreview: (playing: boolean) => void;
  onTestEffect: () => void;
  onAudioChange: (next: AudioSettings) => void;
}

function EditorLink() {
  // A document navigation lets the editor guard history Back with beforeunload.
  return <a href="/editor/" className="editor-link"><Icon name="editor" size={18} /> Shape editor</a>;
}

export function GameScreens({ ui, saves, onRestore, onPlay, onPause, onRetry, onNext, onDebug, blocked, countdown, audio, onAudioChange, onPreview, onTestEffect }: ScreenProps) {
  const { progress, controls } = useCloudControls(saves, ui.everStarted, onRestore);
  const final = ui.currentLevel === MAX_LEVEL;
  const playLabel = progress.completed ? 'Replay final level' : progress.level > 1 ? `Play level ${progress.level}` : 'Play';
  const preferences = (
    <div className="game-preferences">
      {controls}
      <AudioControls settings={audio} onChange={onAudioChange} onPreview={onPreview} onTestEffect={onTestEffect} />
    </div>
  );
  if (!ui.everStarted) {
    return (
      <section className="title-screen">
        <div className="title-content">
          <PuzzleArt />
          <h1 className="brand-wordmark"><span className="brand-screw" aria-hidden="true" />Screw <span>Sort</span></h1>
          <p>{progress.completed ? 'All 1,000 levels cleared. Replay the final puzzle for practice.' : 'Remove exposed screws to fill matching color trays and clear the board.'}</p>
          <div className="play-actions">
            <button className="ui-button primary" onClick={onPlay}><Icon name="play" /> {playLabel}</button>
            <EditorLink />
            {preferences}
          </div>
          <details className="how-to" onToggle={event => { if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' }); }}>
            <summary><Icon name="info" size={17} /> How to play</summary>
            <p>Tap a screw to release it. If it shakes, remove the shape covering it first.</p>
            <p>Each tray holds up to three screws. Unmatched screws wait in the five spare slots. If every slot fills, you have five seconds to free one.</p>
            <p className="shortcut-help">Arrow keys cycle through exposed screws. Enter removes one. Space pauses the game.</p>
          </details>
          <InstallGame />
        </div>
        <small>Created entirely with Claude Code AI by Paul Robello</small>
      </section>
    );
  }

  if (ui.levelWon || ui.levelComplete) {
    return (
      <section className="game-sheet victory" aria-labelledby="win-title">
        <div className="sheet-content">
          <VictoryArt />
          <h2 id="win-title" role="status">{final ? 'Game' : `Level ${ui.currentLevel}`} <span>complete!</span></h2>
          <VictoryScores earned={ui.levelScore} total={ui.totalScore} />
          {final && <p>All 1,000 levels cleared. Practice replays keep your final score.</p>}
          <div className="play-actions" inert={!ui.levelComplete}>
            <button className="ui-button primary" onClick={onNext}>
              {final ? 'Replay final level' : 'Next level'} <Icon name={final ? 'again' : 'next'} />
            </button>
            <EditorLink />
            {preferences}
          </div>
        </div>
      </section>
    );
  }

  if (ui.gameOver || ui.paused) {
    const paused = !ui.gameOver;
    return (
      <section className="game-sheet" aria-labelledby="result">
        <div className="sheet-content">
          <div className={`status-symbol${ui.gameOver ? ' lost' : ''}`}>
            <Icon name={paused ? 'pause' : 'again'} size={32} />
          </div>
          <h2 id="result" role="status">{paused ? 'Paused' : 'Game over'}</h2>
          <p>Level {ui.currentLevel} · {ui.levelScore.toLocaleString()} points</p>
          {ui.gameOver && <p>Keep a spare slot open by matching tray colors first.</p>}
          <div className="play-actions">
            <button className="ui-button primary" onClick={paused ? onPause : onRetry}>
              <Icon name={paused ? 'play' : 'again'} />
              {paused ? 'Resume' : 'Try again'}
            </button>
            {paused && <button className="ui-button" onClick={onRetry}><Icon name="again" /> Restart level</button>}
            {paused && <button className="debug-switch" aria-pressed={ui.debugMode} onClick={onDebug}>
              Debug {ui.debugMode ? 'on' : 'off'}
            </button>}
            <EditorLink />
            {preferences}
          </div>
          {paused && <p className="shortcut-help">Space or Esc to resume · R to restart{ui.debugMode && <><br />C to complete · G for game over</>}</p>}
        </div>
      </section>
    );
  }

  const notice = ui.holdingHolesFull ? `Slots full! Match a tray · ${countdown ?? 5}s` :
    blocked ? 'Blocked — clear the shape above' : '';
  return (
    <div className="game-hud">
      <div className="hud-readout">
        <div className="hud-row">
          <b>Level {ui.currentLevel}{ui.currentLevel % 10 === 0 && <span className="challenge-label">Challenge</span>}</b>
          <span>{ui.levelScore.toLocaleString()} pts</span>
        </div>
        <div className="progress-track" role="progressbar" aria-label="Level progress" aria-valuenow={Math.round(ui.progress)}>
          <div style={{ width: `${ui.progress}%` }} />
        </div>
        <div className="hud-row hud-detail" role="status">
          {notice ? <strong>{notice}</strong> : <><span>{ui.remaining ?? '…'} screws left</span><span>{Math.round(ui.progress)}%</span></>}
        </div>
      </div>
      <button className="ui-button" aria-label="Pause game" title="Pause (Space or Esc)" onClick={onPause}>
        <Icon name="pause" />
      </button>
    </div>
  );
}
