import { TILE, COLS, ROWS, WORLD_W, WORLD_H, CELL } from './Config.js';

export class WorldMap {
  constructor() {
    this.grid = new Uint8Array(COLS * ROWS);
    this.ownerGrid = new Int8Array(COLS * ROWS);

    this.canvas = document.createElement('canvas');
    this.canvas.width = WORLD_W;
    this.canvas.height = WORLD_H;
    this.ctx = this.canvas.getContext('2d');

    // Mlha pro minimapu (odkrývá se postupně průzkumem hráče)
    this.minimapFogCanvas = document.createElement('canvas');
    this.minimapFogCanvas.width = COLS;
    this.minimapFogCanvas.height = ROWS;
    this.minimapFogCtx = this.minimapFogCanvas.getContext('2d');
  }

  generate(basesConfig) {
    this.grid.fill(CELL.DIRT);
    this.ownerGrid.fill(-1);

    // Reset mlhy na minimapě
    this.minimapFogCtx.globalCompositeOperation = 'source-over';
    this.minimapFogCtx.fillStyle = 'rgba(4, 4, 7, 0.94)';
    this.minimapFogCtx.fillRect(0, 0, COLS, ROWS);

    // Obvodové nezničitelné zdi
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (r < 3 || r >= ROWS - 3 || c < 3 || c >= COLS - 3) {
          this.setCell(c, r, CELL.ROCK);
        }
      }
    }

    // Náhodné shluky nezničitelných skal (s bezpečnou zónou kolem základen)
    const isNearAnyBase = (c, r) => {
      for (const b of basesConfig) {
        if (Math.abs(c - b.c) <= 16 && Math.abs(r - b.r) <= 15) {
          return true;
        }
      }
      return false;
    };

    for (let i = 0; i < 48; i++) {
      const rc = 14 + Math.floor(Math.random() * (COLS - 28));
      const rr = 14 + Math.floor(Math.random() * (ROWS - 28));
      const rad = 2 + Math.floor(Math.random() * 4);
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (dc * dc + dr * dr <= rad * rad) {
            const c = rc + dc;
            const r = rr + dr;
            if (!isNearAnyBase(c, r)) {
              this.setCell(c, r, CELL.ROCK);
            }
          }
        }
      }
    }

    // Vybudování základen
    basesConfig.forEach((b, idx) => {
      this.buildBase(b.c, b.r, idx);
    });

    // Odkrýt vlastní základnu hráče na minimapě
    if (basesConfig[0]) {
      this.revealMinimap((basesConfig[0].c + 0.5) * TILE, (basesConfig[0].r + 0.5) * TILE, 150);
    }

    this.renderFull();
  }

  buildBase(bc, br, ownerIdx) {
    const hw = 9;
    const hh = 8;
    const doorHalf = 2; // 5 dlaždic = 30 px průjezd pro tank o průměru 18 px

    for (let r = br - hh; r <= br + hh; r++) {
      for (let c = bc - hw; c <= bc + hw; c++) {
        if (r < 3 || r >= ROWS - 3 || c < 3 || c >= COLS - 3) continue;

        // 2 dlaždice silné zdi základny (brání prostřelení)
        const isWallZone =
          Math.abs(r - br) >= hh - 1 ||
          Math.abs(c - bc) >= hw - 1;

        const isVerticalDoor = Math.abs(c - bc) <= doorHalf && Math.abs(r - br) >= hh - 1;
        const isHorizontalDoor = Math.abs(r - br) <= doorHalf && Math.abs(c - bc) >= hw - 1;
        const isDoor = isVerticalDoor || isHorizontalDoor;

        const idx = r * COLS + c;
        if (isWallZone && !isDoor) {
          this.grid[idx] = CELL.BASE_WALL;
          this.ownerGrid[idx] = ownerIdx;
        } else {
          this.grid[idx] = CELL.BASE_FLOOR;
          this.ownerGrid[idx] = ownerIdx;
        }
      }
    }
  }

  revealMinimap(wx, wy, worldRadius) {
    const cx = wx / TILE;
    const cy = wy / TILE;
    const r = worldRadius / TILE;

    this.minimapFogCtx.save();
    this.minimapFogCtx.globalCompositeOperation = 'destination-out';
    this.minimapFogCtx.fillStyle = '#000';
    this.minimapFogCtx.beginPath();
    this.minimapFogCtx.arc(cx, cy, r, 0, Math.PI * 2);
    this.minimapFogCtx.fill();
    this.minimapFogCtx.restore();
  }

  getCell(c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return CELL.ROCK;
    return this.grid[r * COLS + c];
  }

  setCell(c, r, val) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
    this.grid[r * COLS + c] = val;
  }

  getOwner(c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return -1;
    return this.ownerGrid[r * COLS + c];
  }

  renderFull() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        this.renderCell(c, r);
      }
    }
  }

  renderCell(c, r) {
    const idx = r * COLS + c;
    const type = this.grid[idx];
    const x = c * TILE;
    const y = r * TILE;

    if (type === CELL.EMPTY) {
      this.ctx.fillStyle = '#0b0a09';
    } else if (type === CELL.DIRT) {
      const hash = (c * 37 + r * 17) % 11;
      this.ctx.fillStyle = hash < 3 ? '#5a3a1e' : (hash < 7 ? '#684323' : '#4e3118');
    } else if (type === CELL.ROCK) {
      const hash = (c * 13 + r * 29) % 7;
      this.ctx.fillStyle = hash < 3 ? '#475569' : '#334155';
    } else if (type === CELL.BASE_FLOOR) {
      const owner = this.ownerGrid[idx];
      const tints = ['#0f291e', '#2d1215', '#10233a', '#2e260e'];
      this.ctx.fillStyle = tints[owner] || '#1a1a1a';
    } else if (type === CELL.BASE_WALL) {
      const owner = this.ownerGrid[idx];
      const walls = ['#22c55e', '#ef4444', '#3b82f6', '#eab308'];
      this.ctx.fillStyle = walls[owner] || '#999';
    }

    this.ctx.fillRect(x, y, TILE, TILE);
  }

  hasDirtInCircle(wx, wy, radius) {
    const minC = Math.floor((wx - radius) / TILE);
    const maxC = Math.floor((wx + radius) / TILE);
    const minR = Math.floor((wy - radius) / TILE);
    const maxR = Math.floor((wy + radius) / TILE);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (this.getCell(c, r) === CELL.DIRT) {
          const cx = Math.max(c * TILE, Math.min(wx, (c + 1) * TILE));
          const cy = Math.max(r * TILE, Math.min(wy, (r + 1) * TILE));
          if ((wx - cx) ** 2 + (wy - cy) ** 2 <= radius * radius) {
            return true;
          }
        }
      }
    }
    return false;
  }

  digCircle(wx, wy, radius) {
    const minC = Math.floor((wx - radius) / TILE);
    const maxC = Math.floor((wx + radius) / TILE);
    const minR = Math.floor((wy - radius) / TILE);
    const maxR = Math.floor((wy + radius) / TILE);
    let dugCount = 0;

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (c < 0 || c >= COLS || r < 0 || r >= ROWS) continue;
        if (this.grid[r * COLS + c] !== CELL.DIRT) continue;
        const cx = Math.max(c * TILE, Math.min(wx, (c + 1) * TILE));
        const cy = Math.max(r * TILE, Math.min(wy, (r + 1) * TILE));
        if ((wx - cx) ** 2 + (wy - cy) ** 2 <= radius * radius) {
          this.grid[r * COLS + c] = CELL.EMPTY;
          this.renderCell(c, r);
          dugCount++;
        }
      }
    }
    return dugCount;
  }

  isBlocked(wx, wy, radius) {
    const minC = Math.floor((wx - radius) / TILE);
    const maxC = Math.floor((wx + radius) / TILE);
    const minR = Math.floor((wy - radius) / TILE);
    const maxR = Math.floor((wy + radius) / TILE);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const cell = this.getCell(c, r);
        if (cell === CELL.ROCK || cell === CELL.BASE_WALL) {
          const cx = Math.max(c * TILE, Math.min(wx, (c + 1) * TILE));
          const cy = Math.max(r * TILE, Math.min(wy, (r + 1) * TILE));
          if ((wx - cx) ** 2 + (wy - cy) ** 2 < radius * radius) {
            return true;
          }
        }
      }
    }
    return false;
  }

  hasLineOfSight(x1, y1, x2, y2) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.ceil(dist / (TILE * 0.8));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const c = Math.floor((x1 + (x2 - x1) * t) / TILE);
      const r = Math.floor((y1 + (y2 - y1) * t) / TILE);
      const cell = this.getCell(c, r);
      if (cell !== CELL.EMPTY && cell !== CELL.BASE_FLOOR) {
        return false;
      }
    }
    return true;
  }

  /**
   * A* Pathfinding po makro-mřížce (krok = 4x4 dlaždice).
   * Upřednostňuje již vykopané tunely (cena 1) před kopáním hlíny (cena 3.2)
   * a vyhýbá se nezničitelným skalám.
   */
  findPath(startX, startY, goalX, goalY) {
    const STEP = 4;
    const mCols = Math.floor(COLS / STEP);
    const mRows = Math.floor(ROWS / STEP);

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const sc = clamp(Math.floor(startX / (TILE * STEP)), 1, mCols - 2);
    const sr = clamp(Math.floor(startY / (TILE * STEP)), 1, mRows - 2);
    const gc = clamp(Math.floor(goalX / (TILE * STEP)), 1, mCols - 2);
    const gr = clamp(Math.floor(goalY / (TILE * STEP)), 1, mRows - 2);

    if (sc === gc && sr === gr) return [{ x: goalX, y: goalY }];

    const size = mCols * mRows;
    const costCache = new Float32Array(size).fill(-1);
    const passX = new Float32Array(size);
    const passY = new Float32Array(size);

    const cellCost = (mc, mr) => {
      const idx = mr * mCols + mc;
      if (costCache[idx] >= 0) return costCache[idx];

      const wx = (mc * STEP + STEP * 0.5) * TILE;
      const wy = (mr * STEP + STEP * 0.5) * TILE;

      // Najít průjezdný bod uvnitř makro-pole pro tank (poloměr 9 px)
      const candidates = [
        [wx, wy],
        [wx - TILE, wy],
        [wx + TILE, wy],
        [wx, wy - TILE],
        [wx, wy + TILE]
      ];
      let chosen = null;
      for (const pt of candidates) {
        if (!this.isBlocked(pt[0], pt[1], 9)) {
          chosen = pt;
          break;
        }
      }

      if (!chosen) {
        costCache[idx] = Infinity;
        return Infinity;
      }

      passX[idx] = chosen[0];
      passY[idx] = chosen[1];

      let dirt = 0;
      for (let dr = 0; dr < STEP; dr++) {
        for (let dc = 0; dc < STEP; dc++) {
          const cell = this.getCell(mc * STEP + dc, mr * STEP + dr);
          if (cell === CELL.DIRT) dirt++;
        }
      }
      const c = 1.0 + (dirt / (STEP * STEP)) * 2.2;
      costCache[idx] = c;
      return c;
    };

    const gScore = new Float32Array(size).fill(Infinity);
    const fScore = new Float32Array(size).fill(Infinity);
    const cameFrom = new Int32Array(size).fill(-1);
    const closed = new Uint8Array(size);

    const startIdx = sr * mCols + sc;
    const goalIdx = gr * mCols + gc;
    passX[startIdx] = startX;
    passY[startIdx] = startY;
    passX[goalIdx] = goalX;
    passY[goalIdx] = goalY;
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(gc - sc, gr - sr);

    const open = [startIdx];
    const dirs = [
      [0, -1, 1], [1, 0, 1], [0, 1, 1], [-1, 0, 1],
      [1, -1, 1.41], [1, 1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]
    ];

    let iterations = 0;
    let bestNode = startIdx;
    let bestDist = fScore[startIdx];

    while (open.length > 0 && iterations++ < 1400) {
      let bestOpenPos = 0;
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < fScore[open[bestOpenPos]]) bestOpenPos = i;
      }
      const current = open[bestOpenPos];
      open.splice(bestOpenPos, 1);

      if (current === goalIdx) {
        bestNode = goalIdx;
        break;
      }

      closed[current] = 1;
      const cc = current % mCols;
      const cr = Math.floor(current / mCols);

      const hCurr = Math.hypot(gc - cc, gr - cr);
      if (hCurr < bestDist) {
        bestDist = hCurr;
        bestNode = current;
      }

      for (const [dx, dy, distMult] of dirs) {
        const nc = cc + dx;
        const nr = cr + dy;
        if (nc < 1 || nc >= mCols - 1 || nr < 1 || nr >= mRows - 1) continue;
        const nIdx = nr * mCols + nc;
        if (closed[nIdx]) continue;

        // Zabránit šikmému zkracování přes roh zdi/skály
        if (dx !== 0 && dy !== 0) {
          if (!isFinite(cellCost(cc + dx, cr)) || !isFinite(cellCost(cc, cr + dy))) {
            continue;
          }
        }

        const cost = (nc === gc && nr === gr) ? 1 : cellCost(nc, nr);
        if (!isFinite(cost)) continue;

        // Ověřit, že tank skutečně projede mezi středem aktuálního a cílového makro-pole (nepřeskočí zeď)
        const ax = passX[current] || (cc * STEP + STEP * 0.5) * TILE;
        const ay = passY[current] || (cr * STEP + STEP * 0.5) * TILE;
        const bx = passX[nIdx] || (nc * STEP + STEP * 0.5) * TILE;
        const by = passY[nIdx] || (nr * STEP + STEP * 0.5) * TILE;
        if (
          this.isBlocked((ax + bx) * 0.5, (ay + by) * 0.5, 9) ||
          this.isBlocked(ax + (bx - ax) * 0.33, ay + (by - ay) * 0.33, 9) ||
          this.isBlocked(ax + (bx - ax) * 0.67, ay + (by - ay) * 0.67, 9)
        ) {
          continue;
        }

        const tentativeG = gScore[current] + cost * distMult;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(gc - nc, gr - nr) * 1.15;
          if (!open.includes(nIdx)) open.push(nIdx);
        }
      }
    }

    const path = [];
    let curr = bestNode;
    while (curr !== -1 && curr !== startIdx) {
      const pc = curr % mCols;
      const pr = Math.floor(curr / mCols);
      const px = passX[curr] || (pc * STEP + STEP * 0.5) * TILE;
      const py = passY[curr] || (pr * STEP + STEP * 0.5) * TILE;
      path.push({ x: px, y: py });
      curr = cameFrom[curr];
    }
    path.reverse();
    if (bestNode === goalIdx) path.push({ x: goalX, y: goalY });
    return path;
  }
}
