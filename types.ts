export interface Vector2 {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export enum EntityType {
  PLAYER,
  ENEMY,
  PLATFORM,
  PROJECTILE,
  GOAL,
  DECORATION
}

export interface Entity {
  id: string;
  type: EntityType;
  pos: Vector2;
  size: Size;
  vel: Vector2;
  color: string;
  isGrounded?: boolean;
  facingRight?: boolean;
  health?: number;
  label?: string; // For furniture names like "Sofa"
}

export interface GameState {
  player: Entity;
  owner: Entity;
  dogs: Entity[];
  platforms: Entity[];
  projectiles: Entity[];
  particles: Particle[];
  status: 'START' | 'PLAYING' | 'WON' | 'LOST';
  cameraX: number;
  score: number;
}

export interface Particle {
  id: string;
  pos: Vector2;
  vel: Vector2;
  life: number;
  color: string;
  size: number;
}

export interface JoystickOutput {
  x: number; // -1 to 1
  y: number; // -1 to 1
  angle: number; // Radians
  active: boolean;
}