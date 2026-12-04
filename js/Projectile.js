import { TILE, WORLD_W, WORLD_H, CELL } from './Config.js';

export class Projectile {
  constructor(x, y, vx, vy, ownerId, color) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.ownerId = ownerId;
    this.color = color;
    this.life = 2.0;
    this.alive = true;
  }

  update(dt, world, tanks, onHitTank, onImpact) {
    this.life -= dt;
    if (this.life <= 0) {
      this.alive = false;
      return;
    }

    const steps = 4;
    const stepDt = dt / steps;

    for (let s = 0; s <= steps; s++) {
      if (s > 0) {
        this.x += this.vx * stepDt;
        this.y += this.vy * stepDt;
      }

      if (this.x < 0 || this.x >= WORLD_W || this.y < 0 || this.y >= WORLD_H) {
        this.alive = false;
        return;
      }

      const c = Math.floor(this.x / TILE);
      const r = Math.floor(this.y / TILE);
      const cell = world.getCell(c, r);

      if (cell === CELL.DIRT) {
        world.digCircle(this.x, this.y, TILE * 2.2);
        onImpact(this.x, this.y, '#c2854c', 6);
        this.alive = false;
        return;
      }

      if (cell === CELL.ROCK || cell === CELL.BASE_WALL) {
        onImpact(this.x, this.y, '#94a3b8', 6);
        this.alive = false;
        return;
      }

      for (const tank of tanks) {
        if (!tank.alive || tank.id === this.ownerId) continue;
        if (Math.hypot(this.x - tank.x, this.y - tank.y) < tank.radius + 3) {
          onHitTank(tank, this);
          this.alive = false;
          return;
        }
      }
    }
  }

  draw(ctx) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.025, this.y - this.vy * 0.025);
    ctx.stroke();
  }
}
