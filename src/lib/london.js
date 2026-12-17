// Shared London context: brick and Portland-stone blocks along streets.
import * as M from './mat.js';
import { city } from './env.js';
export const londonStyles = () => [
  M.windows({ wall: '#8e5b45', glass: '#262c31', frame: '#e8e2d6', floorH: 3.4, bayW: 2.8, winW: 1.3, winH: 2.1, sill: 0.9, seed: 201 }),
  M.windows({ wall: '#cfc7b6', glass: '#283038', frame: '#dcd6ca', floorH: 3.6, bayW: 3.0, winW: 1.5, winH: 2.2, sill: 0.9, seed: 202 }),
  M.windows({ wall: '#a77a5c', glass: '#252b30', frame: '#efe9dd', floorH: 3.3, bayW: 2.6, winW: 1.2, winH: 2.0, sill: 0.9, seed: 203 }),
  M.curtain({ glass: '#6f8592', spandrel: '#3d4a52', frame: '#b5b9bc', floorH: 3.8, panelW: 1.5, seed: 204 }),
];
export const londonCity = (o) => city({ block: 65, street: 16, hMin: 14, hMax: 34, tallChance: 0.05, tallMax: 110, density: 0.9, styles: londonStyles(), ...o });
