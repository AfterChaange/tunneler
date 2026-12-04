import { TILE, COLS, ROWS, AI_DIFFICULTIES } from './Config.js';

export class AIController {
  constructor(tank, roleIndex = 0) {
    this.tank = tank;
    this.role = roleIndex % 2 === 1 ? 'flanker' : 'hunter';

    this.state = 'PATROL';
    this.path = [];
    this.pathTimer = Math.random() * 0.5;
    this.reactionTimer = 0;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeTimer = 1 + Math.random() * 1.5;

    this.targetPos = null;
    this.lastKnownPlayerPos = null;
    this.memoryTimer = 0;

    this.stuckTimer = 0;
    this.lastCheckPos = { x: tank.x, y: tank.y };
    this.escapeVector = null;
    this.escapeTimer = 0;
  }

  hearNoise(x, y, radius) {
    if (!this.tank.alive) return;
    const dist = Math.hypot(x - this.tank.x, y - this.tank.y);
    if (dist <= radius) {
      this.lastKnownPlayerPos = { x, y };
      this.memoryTimer = 9.0;
    }
  }

  update(dt, player, world, allTanks, projectiles, diffKey, onShoot, onDig) {
    const t = this.tank;
    if (!t.alive) return;

    const diff = AI_DIFFICULTIES[diffKey] || AI_DIFFICULTIES.veteran;
    this.pathTimer -= dt;
    this.reactionTimer -= dt;
    this.memoryTimer = Math.max(0, this.memoryTimer - dt);
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeDir *= -1;
      this.strafeTimer = 0.7 + Math.random() * 1.1;
    }

    // Detekce zaseknutí
    this.stuckTimer += dt;
    if (this.stuckTimer >= 0.7) {
      const moved = Math.hypot(t.x - this.lastCheckPos.x, t.y - this.lastCheckPos.y);
      if (moved < 10 && this.state !== 'RECHARGE') {
        const ang = Math.random() * Math.PI * 2;
        this.escapeVector = { x: Math.cos(ang), y: Math.sin(ang) };
        this.escapeTimer = 0.65;
        this.path = [];
      }
      this.lastCheckPos = { x: t.x, y: t.y };
      this.stuckTimer = 0;
    }

    if (this.escapeTimer > 0) {
      this.escapeTimer -= dt;
      t.move(this.escapeVector.x, this.escapeVector.y, dt, world, allTanks, onDig);
      return;
    }

    // Vyhodnocení hrozeb a stavu
    const distToPlayer = player.alive ? Math.hypot(player.x - t.x, player.y - t.y) : Infinity;
    const canSeePlayer = player.alive &&
      distToPlayer < diff.sightRange &&
      world.hasLineOfSight(t.x, t.y, player.x, player.y);

    if (canSeePlayer) {
      this.lastKnownPlayerPos = { x: player.x, y: player.y };
      this.memoryTimer = 10.0;
    }

    const baseX = (t.baseC + 0.5) * TILE;
    const baseY = (t.baseR + 0.5) * TILE;
    const distToBase = Math.hypot(baseX - t.x, baseY - t.y);

    const criticalEnergy = t.energy < 24 || (this.state === 'RECHARGE' && t.energy < 88);
    const criticalShield = t.shield < 28 || (this.state === 'RECHARGE' && t.shield < 82);

    if (t.inOwnBase && (t.energy < 92 || t.shield < 92)) {
      this.state = 'RECHARGE';
    } else if (criticalEnergy || criticalShield) {
      this.state = 'RETREAT';
    } else if (canSeePlayer) {
      if (this.role === 'flanker' && distToPlayer > 175 && Math.random() < diff.flankChance * dt * 2) {
        this.state = 'FLANK';
      } else {
        this.state = 'ATTACK';
      }
    } else if (this.memoryTimer > 0 && this.lastKnownPlayerPos) {
      this.state = 'INVESTIGATE';
    } else {
      this.state = 'PATROL';
    }

    let moveX = 0;
    let moveY = 0;

    // Provedení chování dle stavu
    if (this.state === 'RECHARGE') {
      if (distToBase > 18) {
        moveX = baseX - t.x;
        moveY = baseY - t.y;
      }
    } else if (this.state === 'RETREAT') {
      if (this.pathTimer <= 0 || this.path.length === 0) {
        this.path = world.findPath(t.x, t.y, baseX, baseY);
        this.pathTimer = 1.1;
      }
      const steer = this.followPath();
      moveX = steer.x;
      moveY = steer.y;
    } else if (this.state === 'ATTACK') {
      const toPlayerX = player.x - t.x;
      const toPlayerY = player.y - t.y;
      const len = Math.hypot(toPlayerX, toPlayerY) || 1;
      const nx = toPlayerX / len;
      const ny = toPlayerY / len;

      const perpX = -ny * this.strafeDir;
      const perpY = nx * this.strafeDir;

      let radial = 0;
      if (distToPlayer > 155) radial = 0.7;
      else if (distToPlayer < 85) radial = -0.8;

      moveX = nx * radial + perpX * 0.85;
      moveY = ny * radial + perpY * 0.85;
    } else if (this.state === 'FLANK') {
      if (this.pathTimer <= 0 || this.path.length === 0) {
        const ang = Math.atan2(t.y - player.y, t.x - player.x) + (this.strafeDir * Math.PI * 0.55);
        const flankX = Math.max(40, Math.min((COLS - 8) * TILE, player.x + Math.cos(ang) * 140));
        const flankY = Math.max(40, Math.min((ROWS - 8) * TILE, player.y + Math.sin(ang) * 140));
        this.path = world.findPath(t.x, t.y, flankX, flankY);
        this.pathTimer = 0.9;
      }
      const steer = this.followPath();
      moveX = steer.x;
      moveY = steer.y;
    } else if (this.state === 'INVESTIGATE') {
      const dMem = Math.hypot(this.lastKnownPlayerPos.x - t.x, this.lastKnownPlayerPos.y - t.y);
      if (dMem < 26) {
        this.memoryTimer = 0;
        this.lastKnownPlayerPos = null;
      } else {
        if (this.pathTimer <= 0 || this.path.length === 0) {
          this.path = world.findPath(t.x, t.y, this.lastKnownPlayerPos.x, this.lastKnownPlayerPos.y);
          this.pathTimer = 0.85;
        }
        const steer = this.followPath();
        moveX = steer.x;
        moveY = steer.y;
      }
    } else {
      // PATROL
      if (!this.targetPos || Math.hypot(this.targetPos.x - t.x, this.targetPos.y - t.y) < 35 || this.path.length === 0) {
        this.targetPos = {
          x: (22 + Math.random() * (COLS - 44)) * TILE,
          y: (22 + Math.random() * (ROWS - 44)) * TILE
        };
        this.path = world.findPath(t.x, t.y, this.targetPos.x, this.targetPos.y);
        this.pathTimer = 1.6;
      }
      const steer = this.followPath();
      moveX = steer.x;
      moveY = steer.y;
    }

    // Uhýbání přilétajícím střelám
    const dodge = this.computeDodgeVector(projectiles);
    if (dodge && Math.random() < diff.dodgeChance) {
      moveX = moveX * 0.25 + dodge.x * 1.4;
      moveY = moveY * 0.25 + dodge.y * 1.4;
    }

    t.move(moveX, moveY, dt, world, allTanks, onDig);

    // Prediktivní střelba
    if (canSeePlayer && this.reactionTimer <= 0) {
      this.aimAndFire(player, diff, onShoot);
      this.reactionTimer = diff.reactionTime;
    }
  }

  followPath() {
    if (this.path.length === 0) return { x: 0, y: 0 };
    const wp = this.path[0];
    if (Math.hypot(wp.x - this.tank.x, wp.y - this.tank.y) < 20) {
      this.path.shift();
      if (this.path.length === 0) return { x: 0, y: 0 };
    }
    return {
      x: this.path[0].x - this.tank.x,
      y: this.path[0].y - this.tank.y
    };
  }

  computeDodgeVector(projectiles) {
    const t = this.tank;
    for (const p of projectiles) {
      if (!p.alive || p.ownerId === t.id) continue;

      const rx = t.x - p.x;
      const ry = t.y - p.y;
      const dist = Math.hypot(rx, ry);
      if (dist > 145) continue;

      const pSpeed = Math.hypot(p.vx, p.vy) || 1;
      const pnx = p.vx / pSpeed;
      const pny = p.vy / pSpeed;

      const projAlong = rx * pnx + ry * pny;
      if (projAlong < 0) continue;

      const perpDist = Math.abs(rx * pny - ry * pnx);
      if (perpDist < t.radius + 14) {
        const side = (rx * pny - ry * pnx) >= 0 ? 1 : -1;
        return { x: -pny * side, y: pnx * side };
      }
    }
    return null;
  }

  aimAndFire(player, diff, onShoot) {
    const t = this.tank;
    const bulletSpeed = 370;
    const dist = Math.hypot(player.x - t.x, player.y - t.y);
    const timeToImpact = (dist / bulletSpeed) * diff.leadFactor;

    const predX = player.x + player.vx * timeToImpact;
    const predY = player.y + player.vy * timeToImpact;

    let aimAngle = Math.atan2(predY - t.y, predX - t.x);
    aimAngle += (Math.random() - 0.5) * diff.aimError;

    t.dir = Math.round(((aimAngle + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;

    const proj = t.shoot();
    if (proj) {
      t.fireCooldown *= diff.fireCooldownMult;
      onShoot(proj);
    }
  }

  getStateLabel() {
    const map = {
      PATROL: 'HLÍDKA',
      INVESTIGATE: 'STOPA!',
      ATTACK: 'ÚTOK',
      FLANK: 'OBCHVAT',
      RETREAT: 'ÚSTUP',
      RECHARGE: 'DOBÍJENÍ'
    };
    return map[this.state] || '';
  }
}
