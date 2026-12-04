export const TILE = 6;
export const COLS = 280;
export const ROWS = 200;
export const WORLD_W = COLS * TILE;
export const WORLD_H = ROWS * TILE;

export const CELL = {
  EMPTY: 0,
  DIRT: 1,
  ROCK: 2,
  BASE_FLOOR: 3,
  BASE_WALL: 4
};

export const DIR_VECTORS = [
  { x: 0,  y: -1 }, // 0: N
  { x: 1,  y: -1 }, // 1: NE
  { x: 1,  y: 0  }, // 2: E
  { x: 1,  y: 1  }, // 3: SE
  { x: 0,  y: 1  }, // 4: S
  { x: -1, y: 1  }, // 5: SW
  { x: -1, y: 0  }, // 6: W
  { x: -1, y: -1 }  // 7: NW
];

export const AI_DIFFICULTIES = {
  normal: {
    label: 'NORMÁLNÍ',
    reactionTime: 0.35,
    aimError: 0.28,
    leadFactor: 0.45,
    dodgeChance: 0.35,
    fireCooldownMult: 1.35,
    flankChance: 0.15,
    sightRange: 300
  },
  veteran: {
    label: 'VETERÁN',
    reactionTime: 0.16,
    aimError: 0.10,
    leadFactor: 0.85,
    dodgeChance: 0.72,
    fireCooldownMult: 1.0,
    flankChance: 0.50,
    sightRange: 370
  },
  ace: {
    label: 'ESO',
    reactionTime: 0.06,
    aimError: 0.02,
    leadFactor: 1.05,
    dodgeChance: 0.95,
    fireCooldownMult: 0.82,
    flankChance: 0.75,
    sightRange: 440
  }
};
