export const TILE = 6;
export const COLS = 250;
export const ROWS = 180;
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
  easy: {
    label: 'LEHKÁ',
    reactionTime: 0.14,
    aimError: 0.08,
    leadFactor: 0.85,
    dodgeChance: 0.75,
    fireCooldownMult: 0.95,
    flankChance: 0.55,
    sightRange: 340,
    playerDamage: 28,
    aiDamage: 15
  },
  normal: {
    label: 'NORMÁLNÍ',
    reactionTime: 0.36,
    aimError: 0.24,
    leadFactor: 0.50,
    dodgeChance: 0.38,
    fireCooldownMult: 1.30,
    flankChance: 0.22,
    sightRange: 285,
    playerDamage: 24,
    aiDamage: 19
  },
  veteran: {
    label: 'VETERÁN',
    reactionTime: 0.20,
    aimError: 0.13,
    leadFactor: 0.75,
    dodgeChance: 0.62,
    fireCooldownMult: 1.05,
    flankChance: 0.45,
    sightRange: 335,
    playerDamage: 24,
    aiDamage: 19
  },
  ace: {
    label: 'ESO',
    reactionTime: 0.09,
    aimError: 0.04,
    leadFactor: 0.95,
    dodgeChance: 0.88,
    fireCooldownMult: 0.85,
    flankChance: 0.68,
    sightRange: 400,
    playerDamage: 24,
    aiDamage: 19
  }
};
