import type { Vector2 } from '@/types/game';
import { ANIMATION_CONSTANTS } from '@/shared/utils/Constants';

export interface BurstEffectConfig {
  duration?: number;
  burstRadius?: number;
  sparkleRadius?: number;
  burstParticleCount?: number;
  sparkleParticleCount?: number;
}

export const COMPLETION_BURST_CONFIG = {
  burstRadius: 300,
  sparkleRadius: 240,
  burstParticleCount: 25,
  sparkleParticleCount: 50,
};

const COLORS = ['#72f6cc', '#ffd166', '#6ecbff', '#ff806e', '#bb9aff'];
const TAU = Math.PI * 2;

export class LevelCompletionBurstEffect {
  private readonly config: Required<BurstEffectConfig>;
  private elapsed = 0;
  private center: Vector2 | null = null;

  constructor(config: BurstEffectConfig = {}) {
    this.config = {
      duration: ANIMATION_CONSTANTS.levelCompletion.burstDuration,
      ...COMPLETION_BURST_CONFIG,
      ...config,
    };
  }

  start(center: Vector2): void {
    this.center = center;
    this.elapsed = 0;
  }

  update(deltaTime: number): boolean {
    this.elapsed += deltaTime;
    if (this.elapsed >= this.config.duration) this.center = null;
    return !this.center;
  }

  isActive(): boolean {
    return this.center !== null;
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (!this.center) return;
    const width = this.center.x * 2;
    const height = this.center.y * 2;
    const progress = this.elapsed / this.config.duration;
    ctx.save();
    ctx.globalAlpha = 1 - Math.pow(Math.max(0, 1 - this.elapsed / 250), 3);
    ctx.fillStyle = '#0e2036';
    ctx.fillRect(0, 0, width, height);
    ctx.translate(width / 2, height * 0.36);
    const scale = Math.min(width / 640, height / 800);
    ctx.scale(scale, scale);
    this.drawConfetti(ctx, progress);
    this.drawGlints(ctx, progress);
    ctx.restore();
  }

  private drawConfetti(ctx: CanvasRenderingContext2D, progress: number): void {
    // Sample ballistic paths at the current time so dropped frames cannot change the spread.
    for (let i = 0; i < this.config.burstParticleCount; i++) {
      const t = progress - (i % 5) * 0.034;
      if (t <= 0) continue;
      const side = i % 2 ? 1 : -1;
      const distance = this.config.burstRadius * (0.67 + (i * 7 % 13) / 26);
      const x = side * (1 - Math.exp(-4.6 * t)) * distance;
      const y = t * (560 * t - 775 + (i * 53 % 17) * 59);
      if (y > 134 && Math.abs(x) < 195) continue;
      const size = 8 + i % 4 * 2;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 20, (1 - progress) * 4);
      ctx.translate(x, y);
      ctx.rotate(i * 1.7 + side * (5 + i % 4) * t);
      ctx.scale(0.28 + 0.72 * Math.abs(Math.cos(i + 10 * t)), 1);
      const color = COLORS[i % COLORS.length];
      if (i % 4 === 0) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = '#fff8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, 1.8);
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(-4, -size / 2, 8, size);
        ctx.fillStyle = '#fff6';
        ctx.fillRect(-4, -size / 2, 8, 3);
      }
      ctx.restore();
    }
  }

  private drawGlints(ctx: CanvasRenderingContext2D, progress: number): void {
    for (let i = 0; i < this.config.sparkleParticleCount; i++) {
      const t = (progress - 0.06 - (i * 7 % 19) * 0.031) / 0.36;
      if (t <= 0 || t >= 1) continue;
      const angle = i * 2.4;
      const radius = this.config.sparkleRadius * (0.67 + (i % 9) / 16 + t * 0.18);
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (y > 140 && Math.abs(x) < 220) continue;
      const shimmer = Math.sin(t * Math.PI);
      const size = shimmer * (4 + i % 6);
      ctx.globalAlpha = shimmer;
      ctx.fillStyle = i % 2 ? '#fff6c2' : COLORS[i % COLORS.length];
      ctx.beginPath();
      ctx.moveTo(x, y - size * 1.4);
      ctx.lineTo(x + size * 0.22, y - size * 0.22);
      ctx.lineTo(x + size, y);
      ctx.lineTo(x + size * 0.22, y + size * 0.22);
      ctx.lineTo(x, y + size * 1.4);
      ctx.lineTo(x - size * 0.22, y + size * 0.22);
      ctx.lineTo(x - size, y);
      ctx.lineTo(x - size * 0.22, y - size * 0.22);
      ctx.closePath();
      ctx.fill();
    }
  }
}
