export type Spin = 'up' | 'down';

export interface Electron {
  id: string;
  orbitalId: string;
  spin: Spin;
}

export type OrbitalType = 's' | 'p';

export interface OrbitalDefinition {
  id: string; // e.g., '1s', '2px'
  n: number; // Principal quantum number
  l: number; // Azimuthal (0=s, 1=p)
  type: OrbitalType;
  axis?: 'x' | 'y' | 'z';
  capacity: number;
  energyRank: number; // For sorting/Aufbau
  groupName: string; // e.g. "2p"
}

export interface ElementData {
  atomicNumber: number;
  symbol: string;
  name: string;
  config: string; // e.g., "1s2 2s2"
}

export interface GameState {
  targetElement: ElementData;
  placedOrbitals: string[]; // List of orbital IDs that have been "built"
  electrons: Electron[];
  isComplete: boolean;
  score: number;
}

export interface Feedback {
  type: 'success' | 'error' | 'info';
  message: string;
}