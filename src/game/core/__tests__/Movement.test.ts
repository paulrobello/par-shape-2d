import { Bodies } from 'matter-js';
import { afterEach, expect, it, vi } from 'vitest';
import { PhysicsWorld } from '@/shared/physics/PhysicsWorld';
import { ConstraintUtils } from '@/shared/physics/ConstraintUtils';
import { PHYSICS_CONSTANTS } from '@/shared/utils/Constants';
import { Screw } from '@/game/entities/Screw';
import { GameLoop } from '../GameLoop';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('drops a released plate briskly and keeps a swinging plate anchored', () => {
  const world = new PhysicsWorld({ enableBoundaries: false });
  const released = Bodies.rectangle(400, 200, 120, 36, PHYSICS_CONSTANTS.shape);
  const hinged = Bodies.rectangle(150, 200, 120, 36, PHYSICS_CONSTANTS.shape);
  const screw = new Screw('pin', 'plate', { x: 100, y: 200 }, 'blue');
  const { constraint, anchorBody } = ConstraintUtils.createSingleScrewConstraint(hinged, screw, { stiffness: 0.8 });
  world.addBodies([released, hinged, anchorBody]);
  world.addConstraints([constraint]);
  let fallSteps = 0;
  let swingSteps = 0;
  let drift = 0;
  for (let tick = 1; tick <= 120; tick++) {
    world.update();
    if (!fallSteps && released.position.y >= 500) fallSteps = tick;
    if (!swingSteps && Math.abs(hinged.angle) >= Math.PI / 4) swingSteps = tick;
    const pivot = constraint.pointA;
    drift = Math.max(drift, Math.hypot(hinged.position.x + pivot.x - 100, hinged.position.y + pivot.y - 200));
  }
  world.destroy();
  expect(fallSteps).toBeGreaterThan(0);
  expect(fallSteps).toBeLessThanOrEqual(36);
  expect(swingSteps).toBeGreaterThan(0);
  expect(swingSteps).toBeLessThanOrEqual(35);
  expect(drift).toBeLessThan(1);
});

it('keeps the 60 Hz simulation moving at 20 fps and bounds long stalls', () => {
  let frame: FrameRequestCallback = () => {};
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.spyOn(performance, 'now').mockReturnValue(0);
  const update = vi.fn();
  const loop = new GameLoop(60, update, () => {});
  loop.start();
  for (let tick = 1; tick <= 20; tick++) frame(50 * tick);
  const steps = update.mock.calls.length;
  frame(31000);
  loop.stop();
  expect(steps).toBeGreaterThanOrEqual(59);
  expect(update.mock.calls.length - steps).toBeLessThanOrEqual(4);
});
