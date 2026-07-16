/**
 * ScrewPhysicsService - Handles physics constraints and body management
 * Manages creation, removal, and updates of physics constraints for screws
 */

import { Screw } from '@/game/entities/Screw';
import { Shape } from '@/game/entities/Shape';
import { EventBus } from '@/game/events/EventBus';
import { ConstraintUtils, ScrewConstraintResult } from '@/shared/physics/ConstraintUtils';
import { DEBUG_CONFIG } from '@/shared/utils/Constants';
import { DebugLogger } from '@/shared/utils/DebugLogger';
import { Body, Sleeping } from 'matter-js';
import { ScrewColor, Container, HoldingHole } from '@/types/game';

export interface IScrewPhysicsService {
  createScrewConstraint(screw: Screw, shape: Shape): void;
  removeConstraintOnly(screwId: string): boolean;
  updateShapeConstraints(shapeId: string): void;
  updateScrewPositions(): void;
  makeFullyDynamic(shape: Shape): void;
}

interface PhysicsState {
  screws: Map<string, Screw>;
  constraints: Map<string, ScrewConstraintResult>;
  screwCounter: number;
  containerColors: ScrewColor[];
  containers: Container[];
  holdingHoles: HoldingHole[];
  allShapes: Shape[];
  layerIndexLookup: Map<string, number>;
  virtualGameWidth: number;
  virtualGameHeight: number;
  visibleLayers: Set<string>;
}

export class ScrewPhysicsService implements IScrewPhysicsService {
  private state: PhysicsState;
  private eventBus: EventBus;
  private source: string;

  constructor(state: PhysicsState, eventBus: EventBus, source: string) {
    this.state = state;
    this.eventBus = eventBus;
    this.source = source;
  }

  /**
   * Create a physics constraint for a screw
   */
  public createScrewConstraint(screw: Screw, shape: Shape): void {
    const positionMismatch = Math.abs(shape.position.x - shape.body.position.x) > 0.1 || Math.abs(shape.position.y - shape.body.position.y) > 0.1;
    
    if (DEBUG_CONFIG.logPhysicsDebug) {
      DebugLogger.logPhysics(`🔧 Creating constraint for screw ${screw.id} on shape ${shape.id}`);
      DebugLogger.logPhysics(`🔧 Constraint creation for ${shape.isComposite ? 'composite' : 'regular'} body:`);
      DebugLogger.logPhysics(`  Shape.position: (${shape.position.x.toFixed(1)}, ${shape.position.y.toFixed(1)})`);
      DebugLogger.logPhysics(`  Body.position: (${shape.body.position.x.toFixed(1)}, ${shape.body.position.y.toFixed(1)})`);
      DebugLogger.logPhysics(`  Screw.position: (${screw.position.x.toFixed(1)}, ${screw.position.y.toFixed(1)})`);
      if (positionMismatch) {
        console.error(`❌ POSITION MISMATCH DETECTED for shape ${shape.id}: shape.position ≠ body.position`);
      }
    }
    
    // Use shared utilities to create constraint
    const constraintResult = ConstraintUtils.createSingleScrewConstraint(
      shape.body,
      screw
    );

    // Store the constraint and anchor body
    screw.setConstraint(constraintResult.constraint);
    screw.anchorBody = constraintResult.anchorBody;
    this.state.constraints.set(screw.id, constraintResult);

    // Emit physics body added event with unique source to avoid loop detection
    this.eventBus.emit({
      type: 'physics:body:added',
      timestamp: Date.now(),
      source: `${this.source}-${screw.id}`,
      bodyId: constraintResult.anchorBody.id.toString(),
      shape,
      body: constraintResult.anchorBody
    });

    // Emit constraint added event
    this.eventBus.emit({
      type: 'physics:constraint:added',
      timestamp: Date.now(),
      source: `${this.source}-${screw.id}`,
      constraintId: constraintResult.constraint.id?.toString() || screw.id,
      screw,
      constraint: constraintResult.constraint
    });
    
    DebugLogger.logScrew(`Constraint created for screw ${screw.id} on ${shape.isComposite ? 'composite' : 'regular'} body`);
  }

  /**
   * Remove constraint and anchor body for a screw
   */
  public removeConstraintOnly(screwId: string): boolean {
    const screw = this.state.screws.get(screwId);
    if (!screw) return false;

    // Check if constraint already removed to prevent loops
    const constraintResult = this.state.constraints.get(screwId);
    const anchorBody = screw.anchorBody;
    
    // If no constraint or anchor body exists, already removed
    if (!constraintResult && !anchorBody) return false;
    
    if (constraintResult || anchorBody) {
      // Emit a single atomic removal event for both constraint and anchor body
      this.eventBus.emit({
        type: 'physics:screw:removed:immediate',
        timestamp: Date.now(),
        source: this.source,
        screwId: screwId,
        constraint: constraintResult?.constraint,
        anchorBody: constraintResult?.anchorBody || anchorBody,
        shape: this.state.allShapes.find(s => s.id === screw.shapeId)!
      });
      
      // Clear references immediately
      this.state.constraints.delete(screwId);
      screw.anchorBody = undefined;
      screw.removeConstraint();
    }

    // Check remaining screws for this shape after this one is removed
    const shape = this.state.allShapes.find(s => s.id === screw.shapeId);
    
    // Enhanced debugging for shape lookup issues
    if (!shape) {
      console.error(`⚠️ ScrewPhysicsService: Could not find shape ${screw.shapeId} for screw ${screwId}`);
      console.error(`Available shapes (${this.state.allShapes.length}):`, this.state.allShapes.map(s => s.id));
      console.error(`Screw details:`, { id: screw.id, shapeId: screw.shapeId, isCollected: screw.isCollected, isBeingCollected: screw.isBeingCollected });
      
      // Try to find if shape exists in any other collection or if there's an ID mismatch
      console.error(`State allShapes count: ${this.state.allShapes.length}`);
      console.error(`Looking for shape with ID: "${screw.shapeId}"`);
      console.error(`Available shape IDs: [${this.state.allShapes.map(s => `"${s.id}"`).join(', ')}]`);
      
      return false; // Early return if shape not found
    }
    
    this.applyPostRemovalDynamics(shape, screw, screwId);

    return true;
  }

  /**
   * After a screw's constraint is removed, transition the shape's physics state
   * based on how many screws still constrain it: 0 -> fully dynamic, 1 ->
   * partially dynamic (re-anchored to the remaining screw), else stays static.
   * Verbatim move out of removeConstraintOnly (QA-003).
   */
  private applyPostRemovalDynamics(shape: Shape, screw: Screw, screwId: string): void {
    const allShapeScrews = this.getScrewsForShape(screw.shapeId);
    // Count screws that are still constraining the shape
    // Exclude collected, being collected, and in-container screws
    const shapeScrews = allShapeScrews.filter(s =>
      !s.isCollected && !s.isBeingCollected && !s.isInContainer && s.id !== screwId
    );

    DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logShapeDebug && DEBUG_CONFIG.logScrewDebug, `Shape ${shape.id}: Total screws=${allShapeScrews.length}, Constraining screws=${shapeScrews.length} after removing ${screwId}`);
    DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `  Screws: ${allShapeScrews.map(s => `${s.id}(collected:${s.isCollected},collecting:${s.isBeingCollected},inContainer:${s.isInContainer})`).join(', ')}`);

    if (shapeScrews.length === 0) {
      // No screws left - make shape fully dynamic
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `🔧 Shape ${shape.id} has no screws left - making fully dynamic`);
      this.makeShapeDynamic(shape, screw);
    } else if (shapeScrews.length === 1) {
      // One screw left - make shape dynamic but keep it anchored
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `🔧 Shape ${shape.id} has 1 screw left - making partially dynamic`);
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `   Remaining screw: ${shapeScrews[0].id}`);
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `   Shape current state: isStatic=${shape.body.isStatic}`);
      this.makeShapePartiallyDynamic(shape);
      // Update constraints for the remaining single screw
      this.updateShapeConstraints(screw.shapeId);
    } else {
      // Multiple screws still attached - shape remains static
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `🔧 Shape ${shape.id} still has ${shapeScrews.length} screws - remaining static`);
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `   Remaining screws: ${shapeScrews.map(s => s.id).join(', ')}`);
    }
  }

  /**
   * Update constraints when shape has only one screw remaining
   */
  public updateShapeConstraints(shapeId: string): void {
    const shapeScrews = this.getScrewsForShape(shapeId).filter(s => !s.isCollected && !s.isBeingCollected && !s.isInContainer);

    if (shapeScrews.length === 1) {
      const remainingScrew = shapeScrews[0];
      const oldConstraint = this.state.constraints.get(remainingScrew.id);

      if (oldConstraint && oldConstraint.constraint) {
        // Emit constraint removed event
        this.eventBus.emit({
          type: 'physics:constraint:removed',
          timestamp: Date.now(),
          source: this.source,
          constraintId: oldConstraint.constraint.id?.toString() || remainingScrew.id,
          screw: remainingScrew
        });
        this.state.constraints.delete(remainingScrew.id);

        // Remove old anchor body
        const oldAnchorBody = remainingScrew.anchorBody;
        if (oldAnchorBody) {
          // Immediately remove anchor body from physics world
          this.eventBus.emit({
            type: 'physics:body:removed:immediate',
            timestamp: Date.now(),
            source: this.source,
            bodyId: oldAnchorBody.id.toString(),
            anchorBody: oldAnchorBody,
            shape: this.state.allShapes.find(s => s.id === shapeId)!
          });
        }

        const shapeBody = oldConstraint.constraint.bodyA;
        const shape = this.state.allShapes.find(s => s.id === shapeId);
        
        if (shapeBody && shape) {
          // CRITICAL: Ensure the shape position is synchronized for ALL shapes, not just composite
          shape.updateFromBody();
          DebugLogger.logPhysics(`🔧 Shape constraint recreation (${shape.isComposite ? 'composite' : 'regular'}):`);
          DebugLogger.logPhysics(`  Shape.position: (${shape.position.x.toFixed(1)}, ${shape.position.y.toFixed(1)})`);
          DebugLogger.logPhysics(`  Body.position: (${shapeBody.position.x.toFixed(1)}, ${shapeBody.position.y.toFixed(1)})`);
          DebugLogger.logPhysics(`  Screw.position: (${remainingScrew.position.x.toFixed(1)}, ${remainingScrew.position.y.toFixed(1)})`);
          
          // Use shared utilities to recreate constraint with single-screw appropriate stiffness
          // For single-screw constraints, use lower stiffness to allow natural pivoting movement
          const singleScrewOptions = {
            stiffness: shape.isComposite ? 0.7 : 0.8, // Lower stiffness for better movement
            damping: 0.1 // Good damping for smooth movement
          };
          
          const newConstraintResult = ConstraintUtils.createSingleScrewConstraint(
            shapeBody,
            remainingScrew,
            singleScrewOptions
          );
          
          DebugLogger.logPhysics(`🔧 Recreated constraint for composite body`);
          
          // Update screw references
          remainingScrew.setConstraint(newConstraintResult.constraint);
          remainingScrew.anchorBody = newConstraintResult.anchorBody;
          this.state.constraints.set(remainingScrew.id, newConstraintResult);
          
          // Emit physics body added event
          this.eventBus.emit({
            type: 'physics:body:added',
            timestamp: Date.now(),
            source: `${this.source}-${remainingScrew.id}-recreate`,
            bodyId: newConstraintResult.anchorBody.id.toString(),
            shape: this.state.allShapes.find(s => s.id === shapeId)!,
            body: newConstraintResult.anchorBody
          });
          
          // Emit constraint added event
          this.eventBus.emit({
            type: 'physics:constraint:added',
            timestamp: Date.now(),
            source: `${this.source}-${remainingScrew.id}-recreate`,
            constraintId: newConstraintResult.constraint.id?.toString() || remainingScrew.id,
            screw: remainingScrew,
            constraint: newConstraintResult.constraint
          });
        }
      }
    }
  }

  /**
   * Update screw positions based on their constraints
   */
  public updateScrewPositions(): void {
    DebugLogger.logPhysics(`🔧 ScrewPhysicsService.updateScrewPositions() called`);
    for (const screw of this.state.screws.values()) {
      if (screw.isCollected || screw.isBeingCollected) continue;

      // Find the shape for this screw to use local offset positioning
      const shape = this.state.allShapes.find(s => s.id === screw.shapeId);
      
      // PRIORITY: Use local offset positioning if available and shape exists
      if (screw.localOffset && shape && shape.body) {
        DebugLogger.logPhysics(`🔧 ScrewPhysicsService: Using local offset positioning for ${screw.id}`);
        screw.updateFromShapeBody(shape.body);
        continue; // Skip anchor body positioning if local offset works
      }

      // FALLBACK: Use anchor body positioning
      const anchorBody = screw.anchorBody;
      if (anchorBody) {
        // Use anchor body position directly - this is the most reliable method
        screw.position.x = anchorBody.position.x;
        screw.position.y = anchorBody.position.y;
      } else {
        // FALLBACK: Use constraint-based positioning
        const constraint = screw.constraint;
        if (constraint && constraint.bodyA) {
          const shapeBody = constraint.bodyA;
          const offsetX = constraint.pointA?.x || 0;
          const offsetY = constraint.pointA?.y || 0;

          // Transform local constraint coordinates to world coordinates
          const cos = Math.cos(shapeBody.angle);
          const sin = Math.sin(shapeBody.angle);

          // Apply rotation to the local offset and add to body position
          screw.position.x = shapeBody.position.x + (offsetX * cos - offsetY * sin);
          screw.position.y = shapeBody.position.y + (offsetX * sin + offsetY * cos);
          
          DebugLogger.logPhysics(`🔄 Updated screw ${screw.id} position: body=(${shapeBody.position.x.toFixed(1)}, ${shapeBody.position.y.toFixed(1)}), angle=${(shapeBody.angle * 180 / Math.PI).toFixed(1)}°, offset=(${offsetX.toFixed(1)}, ${offsetY.toFixed(1)}), final=(${screw.position.x.toFixed(1)}, ${screw.position.y.toFixed(1)})`);
        }
      }
    }
    
    // Debug logging for single-screw composite bodies
    this.logSingleScrewCompositeBodies();
  }

  /** Diagnostic-only: logs single-screw composite body alignment when physics debug is on. */
  private logSingleScrewCompositeBodies(): void {
    if (DEBUG_CONFIG.logPhysicsDebug) {
      for (const shape of this.state.allShapes) {
        const shapeScrews = this.getScrewsForShape(shape.id).filter(s => !s.isCollected && !s.isBeingCollected && !s.isInContainer);
        if (shapeScrews.length === 1 && shape.isComposite && shape.body && !shape.body.isStatic) {
          const screw = shapeScrews[0];
          const constraint = this.state.constraints.get(screw.id);
          if (constraint) {
            const distance = Math.sqrt(
              Math.pow(screw.position.x - shape.body.position.x, 2) +
              Math.pow(screw.position.y - shape.body.position.y, 2)
            );
            DebugLogger.logPhysics(`🔄 Composite ${shape.id}: body=(${shape.body.position.x.toFixed(1)}, ${shape.body.position.y.toFixed(1)}), angle=${(shape.body.angle * 180 / Math.PI).toFixed(1)}°, screw=(${screw.position.x.toFixed(1)}, ${screw.position.y.toFixed(1)}), distance=${distance.toFixed(1)}`);
          }
        }
      }
    }
  }

  private getScrewsForShape(shapeId: string): Screw[] {
    return Array.from(this.state.screws.values()).filter(
      screw => screw.shapeId === shapeId
    );
  }

  /**
   * Transitions a shape from static to dynamic physics state when all screws are removed.
   * 
   * Critical physics sequence:
   * 1. Capture current velocities BEFORE changing static state (Matter.js resets them)
   * 2. Calculate linear velocity from rotational motion around the last screw position
   * 3. Apply captured velocities after state change to preserve momentum
   * 4. Add small nudge to overcome perfect balance edge cases
   * 
   * Physics principle: When a shape rotates around a pivot, each point has linear velocity = ω × r
   * where ω is angular velocity and r is the radius vector from pivot to center of mass
   * 
   * @param shape The shape to make dynamic
   * @param lastScrew The last screw that was removed (used as rotation pivot)
   */
  private makeShapeDynamic(shape: Shape, lastScrew: Screw): void {
    // IMPORTANT: Capture velocities BEFORE changing static state
    const capturedVelocity = { ...shape.body.velocity };
    const capturedAngularVelocity = shape.body.angularVelocity;
    
    DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges, `🔧 Shape ${shape.id} BEFORE: isStatic=${shape.body.isStatic}, isSleeping=${shape.body.isSleeping}, velocity=(${capturedVelocity.x.toFixed(2)}, ${capturedVelocity.y.toFixed(2)}), angularVel=${capturedAngularVelocity.toFixed(3)}, position=(${shape.body.position.x.toFixed(1)}, ${shape.body.position.y.toFixed(1)})`);
    if (shape.isComposite) {
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges, `🔧 COMPOSITE BODY - parts: ${shape.body.parts.length}, type: ${shape.body.type}`);
    }
    
    Body.setStatic(shape.body, false);
    Sleeping.set(shape.body, false);
    
    // CRITICAL: Synchronize shape position with physics body after state change
    DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges, `🔧 Shape ${shape.id} BEFORE updateFromBody: shape.position=(${shape.position.x.toFixed(1)}, ${shape.position.y.toFixed(1)}), body.position=(${shape.body.position.x.toFixed(1)}, ${shape.body.position.y.toFixed(1)})`);
    shape.updateFromBody();
    DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges, `🔧 Shape ${shape.id} AFTER updateFromBody: shape.position=(${shape.position.x.toFixed(1)}, ${shape.position.y.toFixed(1)}), body.position=(${shape.body.position.x.toFixed(1)}, ${shape.body.position.y.toFixed(1)})`);
    
    DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && shape.isComposite, `🔧 Shape ${shape.id} AFTER setStatic(false): position=(${shape.body.position.x.toFixed(1)}, ${shape.body.position.y.toFixed(1)})`);
    
    // Calculate linear velocity from the pivot point (last screw position)
    let linearVelocity = shape.body.velocity;
    
    if (Math.abs(capturedAngularVelocity) > 0.01 && lastScrew.position) {
      // Calculate the radius from pivot to center of mass
      const dx = shape.body.position.x - lastScrew.position.x;
      const dy = shape.body.position.y - lastScrew.position.y;
      
      // Linear velocity from rotation: v = ω × r
      const rotationalVelocityX = -capturedAngularVelocity * dy;
      const rotationalVelocityY = capturedAngularVelocity * dx;
      
      linearVelocity = {
        x: rotationalVelocityX,
        y: rotationalVelocityY
      };
      
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `🔧 Calculated linear velocity from rotation: pivot=(${lastScrew.position.x.toFixed(1)}, ${lastScrew.position.y.toFixed(1)}), radius=(${dx.toFixed(1)}, ${dy.toFixed(1)}), velocity=(${linearVelocity.x.toFixed(2)}, ${linearVelocity.y.toFixed(2)})`);
    }
    
    // Apply preserved velocities
    Body.setVelocity(shape.body, linearVelocity);
    Body.setAngularVelocity(shape.body, capturedAngularVelocity);
    
    // Add a small nudge if the shape has very little velocity to overcome perfect balance
    // This handles cases where shapes are perfectly balanced on their last screw position
    if (Math.abs(linearVelocity.x) < 0.1 && Math.abs(linearVelocity.y) < 0.1) {
      const nudgeVelocity = {
        x: (Math.random() - 0.5) * 0.2, // Small random horizontal nudge
        y: 0.1 // Small downward nudge to start falling
      };
      Body.setVelocity(shape.body, nudgeVelocity);
      
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges, `🔧 Applied physics nudge to perfectly balanced shape ${shape.id}: (${nudgeVelocity.x.toFixed(3)}, ${nudgeVelocity.y.toFixed(3)})`);
    }
    
    // Shape physics state changed - now fully dynamic
    DebugLogger.logPhysics(`Shape ${shape.id} made fully dynamic - no screws left`);
  }

  /**
   * Public method to make a shape fully dynamic when all screws are removed
   */
  public makeFullyDynamic(shape: Shape): void {
    // Create a mock screw for the private method (since it needs a lastScrew parameter)
    const mockScrew = {
      position: { x: shape.position.x, y: shape.position.y }
    } as Screw;
    
    this.makeShapeDynamic(shape, mockScrew);
  }

  private makeShapePartiallyDynamic(shape: Shape): void {
    DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `🔧 Shape ${shape.id} BEFORE makePartiallyDynamic: isStatic=${shape.body.isStatic}, isSleeping=${shape.body.isSleeping}, velocity=(${shape.body.velocity.x.toFixed(3)}, ${shape.body.velocity.y.toFixed(3)}), angularVel=${shape.body.angularVelocity.toFixed(3)}`);
    
    if (shape.body.isStatic) {
      Body.setStatic(shape.body, false);
      Sleeping.set(shape.body, false);
      
      // CRITICAL: Synchronize shape position with physics body after state change
      shape.updateFromBody();
      
      // Small nudge to ensure physics activation - more effective for composite bodies
      const nudgeDirection = Math.random() > 0.5 ? 1 : -1;
      const nudgeAmount = shape.isComposite ? 0.01 : 0.005; // Slightly larger nudge for composite bodies
      Body.setAngularVelocity(shape.body, nudgeDirection * nudgeAmount);
      
      // Also add a small linear velocity nudge to help overcome static friction
      const linearNudge = {
        x: (Math.random() - 0.5) * 0.1,
        y: Math.random() * 0.05 // Small downward component
      };
      Body.setVelocity(shape.body, linearNudge);
      
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `🔧 Shape ${shape.id} AFTER makePartiallyDynamic: isStatic=${shape.body.isStatic}, isSleeping=${shape.body.isSleeping}, velocity=(${shape.body.velocity.x.toFixed(3)}, ${shape.body.velocity.y.toFixed(3)}), angularVel=${shape.body.angularVelocity.toFixed(3)}`);
    } else {
      DebugLogger.logConditional(DEBUG_CONFIG.logPhysicsStateChanges && DEBUG_CONFIG.logScrewDebug, `🔧 Shape ${shape.id} was already dynamic - no change needed`);
    }
  }
}