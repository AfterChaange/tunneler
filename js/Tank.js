import { TILE, CELL, DIR_VECTORS } from './Config.js';
import { Projectile } from './Projectile.js';

export class Tank {
  constructor(config, isPlayer = false) {
    this.id = config.id;
    this.name = config.name;
    this.color = config.color;
    this.isPlayer = isPlayer;

    this.baseC = config.c;
    this.baseR = config.r;
    this.x = (config.c + 0.5) * TILE;
    this.y = (config.r + 0.5) * TILE;
    this.vx = 0;
    this.vy = 0;

    this.dir = 0;
    this.radius = 9;
    this.energy = 100;
    this.maxEnergy = 100;
    this.shield = 100;
    this.maxShield = 100;
    this.fireCooldown = 0;
    this.alive = true;
    this.inOwnBase = false;
  }

  move(dx, dy, dt, world, otherTanks, onDig) {
    if (!this.alive) return;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;

      const angle = Math.atan2(dy, dx);
      this.dir = Math.round(((angle + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;

      const isDigging = world.hasDirtInCircle(this.x + dx * 4, this.y + dy * 4, this.radius + 3);

      const speed = isDigging ? 75 : 125;
      const energyFactor = this.energy > 0 ? 1.0 : 0.40;
      const moveDist = speed * energyFactor * dt;

      const canStand = (nx, ny) =>
        !this.collidesWithTanks(nx, ny, otherTanks) && !world.isBlocked(nx, ny, this.radius);

      const nextX = this.x + dx * moveDist;
      const nextY = this.y + dy * moveDist;

      let moved = false;
      if (dx !== 0) {
        if (canStand(nextX, this.y)) {
          this.x = nextX;
          moved = true;
        } else if (dy === 0) {
          // Jemné sklouznutí kolem rohu dveří nebo skály
          const slide = Math.min(moveDist * 0.75, 2.5);
          if (canStand(nextX, this.y - 6) && canStand(this.x, this.y - slide)) {
            this.y -= slide;
            moved = true;
          } else if (canStand(nextX, this.y + 6) && canStand(this.x, this.y + slide)) {
            this.y += slide;
            moved = true;
          }
        }
      }

      if (dy !== 0) {
        if (canStand(this.x, nextY)) {
          this.y = nextY;
          moved = true;
        } else if (dx === 0) {
          const slide = Math.min(moveDist * 0.75, 2.5);
          if (canStand(this.x - 6, nextY) && canStand(this.x - slide, this.y)) {
            this.x -= slide;
            moved = true;
          } else if (canStand(this.x + 6, nextY) && canStand(this.x + slide, this.y)) {
            this.x += slide;
            moved = true;
          }
        }
      }

      if (moved) {
        this.vx = dx * speed * energyFactor;
        this.vy = dy * speed * energyFactor;
      } else {
        this.vx = 0;
        this.vy = 0;
      }

      // Kopání hlíny přímo pod tankem i těsně před jeho přídí
      const dugBody = world.digCircle(this.x, this.y, this.radius + 3.5);
      const dugFront = world.digCircle(this.x + dx * 4, this.y + dy * 4, this.radius + 2.5);
      const dug = dugBody + dugFront;

      if (dug > 0) {
        this.energy = Math.max(0, this.energy - dug * 0.052);
        if (onDig) {
          onDig(this.x + dx * this.radius, this.y + dy * this.radius, dug);
        }
      } else if (moved) {
        this.energy = Math.max(0, this.energy - 0.8 * dt);
      }
    } else {
      this.vx = 0;
      this.vy = 0;
      this.energy = Math.max(0, this.energy - 0.22 * dt);
    }

    // Dobíjení ve vlastní základně
    const c = Math.floor(this.x / TILE);
    const r = Math.floor(this.y / TILE);
    if (world.getCell(c, r) === CELL.BASE_FLOOR && world.getOwner(c, r) === this.id) {
      this.inOwnBase = true;
      this.energy = Math.min(this.maxEnergy, this.energy + 35 * dt);
      this.shield = Math.min(this.maxShield, this.shield + 22 * dt);
    } else {
      this.inOwnBase = false;
      // Při úplném vybití energie mimo základnu pomalu slábnou štíty
      if (this.energy <= 0) {
        this.takeDamage(2.2 * dt);
      }
    }
  }

  collidesWithTanks(nx, ny, otherTanks) {
    for (const other of otherTanks) {
      if (other === this || !other.alive) continue;
      if (Math.hypot(nx - other.x, ny - other.y) < this.radius + other.radius) {
        return true;
      }
    }
    return false;
  }

  shoot(onShootSound) {
    if (!this.alive || this.fireCooldown > 0 || this.energy < 2.0) return null;

    this.energy -= 1.8;
    this.fireCooldown = 0.27;
    if (onShootSound) onShootSound();

    const v = DIR_VECTORS[this.dir];
    const len = Math.hypot(v.x, v.y);
    const speed = 370;

    return new Projectile(
      this.x + (v.x / len) * (this.radius + 1.5),
      this.y + (v.y / len) * (this.radius + 1.5),
      (v.x / len) * speed,
      (v.y / len) * speed,
      this.id,
      this.color
    );
  }

  takeDamage(amount) {
    if (!this.alive) return false;
    this.shield -= amount;
    if (this.shield <= 0) {
      this.shield = 0;
      this.alive = false;
      return true; // zničen
    }
    return false;
  }

  draw(ctx, showLabel = false, aiLabel = '') {
    if (!this.alive) return;

    // Vizuální efekt dobíjení ve vlastní základně
    if (this.inOwnBase && (this.energy < this.maxEnergy - 0.5 || this.shield < this.maxShield - 0.5)) {
      const pulse = 0.45 + 0.35 * Math.sin(performance.now() * 0.012);
      ctx.save();
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.dir * (Math.PI / 4));

    // Pásy
    ctx.fillStyle = '#1e1e24';
    ctx.fillRect(-9, -8, 4, 16);
    ctx.fillRect(5, -8, 4, 16);

    // Tělo tanku
    ctx.fillStyle = this.color;
    ctx.fillRect(-6, -7, 12, 14);

    // Věž a hlaveň
    ctx.fillStyle = '#111';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-1.5, -13, 3, 10);

    ctx.restore();

    if (!this.isPlayer) {
      const bw = 22;
      ctx.fillStyle = '#000';
      ctx.fillRect(this.x - bw / 2, this.y - 18, bw, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(this.x - bw / 2, this.y - 18, bw * (this.shield / this.maxShield), 3);

      if (showLabel && aiLabel) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '9px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText(aiLabel, this.x, this.y - 22);
      }
    }
  }
}
