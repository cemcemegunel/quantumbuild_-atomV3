import { ElementData, OrbitalDefinition } from './types';

// Element isimleri ve konfigürasyonları (Z=2 - Z=20)
export const ELEMENTS: ElementData[] = [
  { atomicNumber: 2, symbol: 'He', name: 'Helyum', config: '1s²' },
  { atomicNumber: 3, symbol: 'Li', name: 'Lityum', config: '[He] 2s¹' },
  { atomicNumber: 4, symbol: 'Be', name: 'Berilyum', config: '[He] 2s²' },
  { atomicNumber: 5, symbol: 'B', name: 'Bor', config: '[He] 2s² 2p¹' },
  { atomicNumber: 6, symbol: 'C', name: 'Karbon', config: '[He] 2s² 2p²' },
  { atomicNumber: 7, symbol: 'N', name: 'Azot', config: '[He] 2s² 2p³' },
  { atomicNumber: 8, symbol: 'O', name: 'Oksijen', config: '[He] 2s² 2p⁴' },
  { atomicNumber: 9, symbol: 'F', name: 'Flor', config: '[He] 2s² 2p⁵' },
  { atomicNumber: 10, symbol: 'Ne', name: 'Neon', config: '[He] 2s² 2p⁶' },
  { atomicNumber: 11, symbol: 'Na', name: 'Sodyum', config: '[Ne] 3s¹' },
  { atomicNumber: 12, symbol: 'Mg', name: 'Magnezyum', config: '[Ne] 3s²' },
  { atomicNumber: 13, symbol: 'Al', name: 'Alüminyum', config: '[Ne] 3s² 3p¹' },
  { atomicNumber: 14, symbol: 'Si', name: 'Silisyum', config: '[Ne] 3s² 3p²' },
  { atomicNumber: 15, symbol: 'P', name: 'Fosfor', config: '[Ne] 3s² 3p³' },
  { atomicNumber: 16, symbol: 'S', name: 'Kükürt', config: '[Ne] 3s² 3p⁴' },
  { atomicNumber: 17, symbol: 'Cl', name: 'Klor', config: '[Ne] 3s² 3p⁵' },
  { atomicNumber: 18, symbol: 'Ar', name: 'Argon', config: '[Ne] 3s² 3p⁶' },
  { atomicNumber: 19, symbol: 'K', name: 'Potasyum', config: '[Ar] 4s¹' },
  { atomicNumber: 20, symbol: 'Ca', name: 'Kalsiyum', config: '[Ar] 4s²' },
];

// Aufbau sırasına göre orbitaller
export const ORBITALS: OrbitalDefinition[] = [
  { id: '1s', n: 1, l: 0, type: 's', capacity: 2, energyRank: 1, groupName: '1s' },
  { id: '2s', n: 2, l: 0, type: 's', capacity: 2, energyRank: 2, groupName: '2s' },
  { id: '2px', n: 2, l: 1, type: 'p', axis: 'x', capacity: 2, energyRank: 3, groupName: '2p' },
  { id: '2py', n: 2, l: 1, type: 'p', axis: 'y', capacity: 2, energyRank: 3, groupName: '2p' },
  { id: '2pz', n: 2, l: 1, type: 'p', axis: 'z', capacity: 2, energyRank: 3, groupName: '2p' },
  { id: '3s', n: 3, l: 0, type: 's', capacity: 2, energyRank: 4, groupName: '3s' },
  { id: '3px', n: 3, l: 1, type: 'p', axis: 'x', capacity: 2, energyRank: 5, groupName: '3p' },
  { id: '3py', n: 3, l: 1, type: 'p', axis: 'y', capacity: 2, energyRank: 5, groupName: '3p' },
  { id: '3pz', n: 3, l: 1, type: 'p', axis: 'z', capacity: 2, energyRank: 5, groupName: '3p' },
  { id: '4s', n: 4, l: 0, type: 's', capacity: 2, energyRank: 6, groupName: '4s' },
];

export const getRandomElement = (): ElementData => {
  const idx = Math.floor(Math.random() * ELEMENTS.length);
  return ELEMENTS[idx];
};