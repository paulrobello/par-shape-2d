/**
 * GameTimerManager - Manages all timer-related functionality including game over countdown, 
 * level complete delays, and throttling for logging
 */

import { IGameTimerManager, TimerState } from './GameManagerTypes';
import { DebugLogger } from '@/shared/utils/DebugLogger';

export class GameTimerManager implements IGameTimerManager {
  private state: TimerState;
  private paused = false;
  private remainingMs = 0;
  private deadline = 0;
  private onTimeout: (() => void) | null = null;

  constructor() {
    this.state = this.createInitialState();
  }

  private createInitialState(): TimerState {
    return {
      gameOverCountdown: null,
      levelCompleteTimer: null,
      lastCollisionLogTime: 0
    };
  }

  getTimerState(): TimerState {
    return { ...this.state };
  }

  startGameOverCountdown(callback: () => void): void {
    this.clearGameOverCountdown();
    this.remainingMs = 5000;
    this.onTimeout = callback;
    if (!this.paused) this.scheduleCountdown();
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (!this.onTimeout) return;
    if (paused) {
      if (this.state.gameOverCountdown) clearTimeout(this.state.gameOverCountdown);
      this.state.gameOverCountdown = null;
      this.remainingMs = Math.max(0, this.deadline - Date.now());
    } else {
      this.scheduleCountdown();
    }
  }

  countdownSeconds(): number | null {
    if (!this.onTimeout) return null;
    return Math.max(0, Math.ceil((this.paused ? this.remainingMs : this.deadline - Date.now()) / 1000));
  }

  private scheduleCountdown(): void {
    this.deadline = Date.now() + this.remainingMs;
    this.state.gameOverCountdown = setTimeout(() => {
      const callback = this.onTimeout;
      this.clearGameOverCountdown();
      callback?.();
    }, this.remainingMs);
  }

  startLevelCompleteTimer(callback: () => void): void {
    // Clear any existing level complete timer
    if (this.state.levelCompleteTimer) {
      clearTimeout(this.state.levelCompleteTimer);
    }

    DebugLogger.logGame('🎯 Starting 6-second delay before showing completion screen');

    // Start 6-second delay before showing level complete screen
    this.state.levelCompleteTimer = setTimeout(() => {
      this.state.levelCompleteTimer = null;
      DebugLogger.logGame('✨ Showing level complete screen after 6-second delay');
      callback();
    }, 6000);
  }

  clearAllTimers(): void {
    this.paused = false;
    this.clearGameOverCountdown();
    this.clearLevelCompleteTimer();
  }

  private clearGameOverCountdown(): void {
    this.onTimeout = null;
    if (this.state.gameOverCountdown) {
      clearTimeout(this.state.gameOverCountdown);
      this.state.gameOverCountdown = null;
      DebugLogger.logGame('🔄 Game over countdown cleared');
    }
  }

  private clearLevelCompleteTimer(): void {
    if (this.state.levelCompleteTimer) {
      clearTimeout(this.state.levelCompleteTimer);
      this.state.levelCompleteTimer = null;
      DebugLogger.logGame('🔄 Level complete timer cleared');
    }
  }

  shouldLogCollision(): boolean {
    const now = Date.now();
    return now - this.state.lastCollisionLogTime >= 100; // Max 1 log per 100ms
  }

  updateCollisionLogTime(): void {
    this.state.lastCollisionLogTime = Date.now();
  }

  // Public methods for timer state checks
  hasGameOverCountdown(): boolean {
    return this.onTimeout !== null;
  }

  hasLevelCompleteTimer(): boolean {
    return this.state.levelCompleteTimer !== null;
  }

  // Manual timer control methods
  clearGameOverTimer(): void {
    this.clearGameOverCountdown();
  }

  clearLevelCompleteTimerManual(): void {
    this.clearLevelCompleteTimer();
  }

  // Reset all timer state
  resetTimerState(): void {
    this.clearAllTimers();
    this.state.lastCollisionLogTime = 0;
  }
}