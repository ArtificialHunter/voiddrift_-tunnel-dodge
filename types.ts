
export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  GAMEOVER = 'GAMEOVER'
}

export interface Vector2 {
  x: number;
  y: number;
}

export interface Theme {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  bg: string;
  wall: string;
  accent: string;
  baseHue: number;
  shipShape: 'ARROW' | 'HEX' | 'WING' | 'DIAMOND' | 'STEALTH';
  particleType: 'shard' | 'tri' | 'rect' | 'circle';
}

export interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  brightness: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
  rotation?: number;
  vr?: number;
  shape?: 'circle' | 'rect' | 'tri' | 'arc' | 'shard';
}

export interface Projectile {
  x: number;
  y: number;
  vy: number;
  life: number;
  type?: 'NORMAL' | 'BEAM';
}

export interface TunnelSegment {
  y: number;
  left: number;
  right: number;
  isFragmented?: boolean;
}

export type ObstacleType = 'PRISM' | 'VOID' | 'BIT' | 'GATE' | 'CUTTER' | 'SPINNER' | 'HOLE' | 'DIVIDER' | 'DEBRIS';

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  sides: number;
  rotation: number;
  type: ObstacleType;
  passed: boolean;
  health?: number;
  horizontalDir?: number;
  oscillation?: number;
}

export interface Ability {
  id: 'SHIELD' | 'SLOW' | 'CANNON';
  name: string;
  key: string;
  cooldown: number;
  currentCooldown: number;
  duration: number;
  activeTimer: number;
  energyCost: number;
}
