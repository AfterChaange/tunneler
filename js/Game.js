import { TILE, COLS, ROWS, WORLD_W, WORLD_H, AI_DIFFICULTIES } from './Config.js';
import { SoundManager } from './SoundManager.js';
import { WorldMap } from './WorldMap.js';
import { Tank } from './Tank.js';
import { AIController } from './AIController.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.fogCanvas = document.createElement('canvas');
    this.fogCtx = this.fogCanvas.getContext('2d');

    this.sound = new SoundManager();
    this.world = new WorldMap();

    this.state = 'MENU';
    this.mode = '1v1';
    this.difficulty = 'veteran';
    this.fogEnabled = true;

    this.tanks = [];
    this.aiControllers = [];
    this.projectiles = [];
    this.particles = [];
    this.sonarPulses = [];
    this.sonarBlips = [];
    this.keys = {};
    this.digSoundTimer = 0;

    this.camera = { x: 0, y: 0 };
    this.lastTime = performance.now();
    this.defaultMenuDesc = document.getElementById('ov-desc').innerHTML;

    this.bindEvents();
    this.resize();
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => {
      this.keys = {};
    });

    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyF' && this.state === 'PLAYING') {
        this.toggleFog();
      }
      if ((e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && this.state === 'PLAYING') {
        this.triggerSonar();
      }
      if (e.code === 'Escape') {
        if (this.state === 'PLAYING') {
          this.openPauseMenu();
        } else if (this.state === 'PAUSED') {
          this.resumeGame();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.setDifficulty(btn.dataset.diff);
      });
    });

    document.getElementById('btn-diff').addEventListener('click', (e) => {
      e.currentTarget.blur();
      const order = ['normal', 'veteran', 'ace'];
      const next = order[(order.indexOf(this.difficulty) + 1) % order.length];
      this.setDifficulty(next);
    });

    document.getElementById('btn-fog').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.toggleFog();
    });

    document.getElementById('btn-sound').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.sound.enabled = !this.sound.enabled;
      document.getElementById('btn-sound').textContent = `ZVUK: ${this.sound.enabled ? 'ZAP' : 'VYP'}`;
    });

    document.getElementById('btn-menu').addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (this.state === 'PLAYING') {
        this.openPauseMenu();
      } else if (this.state === 'PAUSED') {
        this.resumeGame();
      } else {
        this.showMainMenu();
      }
    });

    const resumeBtn = document.getElementById('btn-resume');
    if (resumeBtn) {
      resumeBtn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.resumeGame();
      });
    }

    document.getElementById('start-1v1').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.start('1v1');
    });
    document.getElementById('start-1v3').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.start('1v3');
    });
  }

  showMainMenu() {
    this.state = 'MENU';
    this.keys = {};
    document.getElementById('ov-title').textContent = 'TUNNELER';
    document.getElementById('ov-title').style.color = '#4ade80';
    document.getElementById('ov-desc').innerHTML = this.defaultMenuDesc;
    const resumeBtn = document.getElementById('btn-resume');
    if (resumeBtn) resumeBtn.style.display = 'none';
    document.getElementById('overlay').style.display = 'flex';
  }

  openPauseMenu() {
    this.state = 'PAUSED';
    this.keys = {};
    document.getElementById('ov-title').textContent = 'PAUZA';
    document.getElementById('ov-title').style.color = '#facc15';
    document.getElementById('ov-desc').innerHTML = this.defaultMenuDesc;
    const resumeBtn = document.getElementById('btn-resume');
    if (resumeBtn) resumeBtn.style.display = 'inline-block';
    document.getElementById('overlay').style.display = 'flex';
  }

  resumeGame() {
    if (this.state !== 'PAUSED') return;
    this.state = 'PLAYING';
    this.keys = {};
    this.lastTime = performance.now();
    document.getElementById('overlay').style.display = 'none';
  }

  setDifficulty(diffKey) {
    this.difficulty = diffKey;
    document.getElementById('btn-diff').textContent = `AI: ${AI_DIFFICULTIES[diffKey].label}`;
    document.querySelectorAll('.diff-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.diff === diffKey);
    });
    if (this.state === 'PLAYING' || this.state === 'PAUSED') {
      document.getElementById('mode-label').textContent = `${this.mode === '1v1' ? '1 vs 1' : '1 vs 3'} (${AI_DIFFICULTIES[this.difficulty].label})`;
    }
  }

  toggleFog() {
    this.fogEnabled = !this.fogEnabled;
    document.getElementById('btn-fog').textContent = `TMA: ${this.fogEnabled ? 'ZAP' : 'VYP'}`;
  }

  resize() {
    const topH = document.getElementById('ui-top').offsetHeight;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight - topH;
    this.fogCanvas.width = this.canvas.width;
    this.fogCanvas.height = this.canvas.height;
  }

  start(mode) {
    this.sound.init();
    this.mode = mode;
    this.projectiles = [];
    this.particles = [];
    this.sonarPulses = [];
    this.tanks = [];
    this.aiControllers = [];

    const bases = [
      { id: 0, name: 'Hráč', color: '#4ade80', c: 28, r: 28 },
      { id: 1, name: 'Rudý baron', color: '#f87171', c: COLS - 29, r: ROWS - 29 }
    ];

    if (mode === '1v3') {
      bases.push({ id: 2, name: 'Modrý duch', color: '#60a5fa', c: COLS - 29, r: 28 });
      bases.push({ id: 3, name: 'Žlutý škorpion', color: '#facc15', c: 28, r: ROWS - 29 });
    }

    this.world.generate(bases);

    const player = new Tank(bases[0], true);
    this.tanks.push(player);

    for (let i = 1; i < bases.length; i++) {
      const enemy = new Tank(bases[i], false);
      this.tanks.push(enemy);
      this.aiControllers.push(new AIController(enemy, i - 1));
    }

    this.state = 'PLAYING';
    document.getElementById('overlay').style.display = 'none';
    document.getElementById('mode-label').textContent = `${mode === '1v1' ? '1 vs 1' : '1 vs 3'} (${AI_DIFFICULTIES[this.difficulty].label})`;
  }

  triggerSonar() {
    const player = this.tanks[0];
    if (!player || !player.alive || player.energy < 6) return;

    player.energy -= 5;
    this.sound.play('sonar');
    this.sonarPulses.push({ x: player.x, y: player.y, r: 10, maxR: 520, life: 1.5 });

    this.aiControllers.forEach(ai => ai.hearNoise(player.x, player.y, 460));
  }

  spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 110;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.25 + Math.random() * 0.4,
        maxLife: 0.65,
        color,
        size: 2 + Math.random() * 3
      });
    }
  }

  update(dt) {
    if (this.state !== 'PLAYING') return;

    const player = this.tanks[0];
    this.tanks.forEach(t => {
      if (t.fireCooldown > 0) t.fireCooldown -= dt;
    });

    // Ovládání hráče
    if (player.alive) {
      let dx = 0;
      let dy = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) dy -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) dy += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;

      player.move(dx, dy, dt, this.world, this.tanks, () => this.sound.play('dig'));

      if (this.keys['Space']) {
        const proj = player.shoot(() => this.sound.play('shoot'));
        if (proj) {
          this.projectiles.push(proj);
          this.aiControllers.forEach(ai => ai.hearNoise(player.x, player.y, 350));
        }
      }
    }

    // Aktualizace AI
    this.aiControllers.forEach(ai => {
      ai.update(dt, player, this.world, this.tanks, this.projectiles, this.difficulty, (proj) => {
        this.projectiles.push(proj);
        if (Math.hypot(proj.x - player.x, proj.y - player.y) < 420) {
          this.sound.play('shoot');
        }
      });
    });

    // Aktualizace střel
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.update(
        dt,
        this.world,
        this.tanks,
        (hitTank, proj) => {
          this.sound.play('hit');
          this.spawnParticles(proj.x, proj.y, hitTank.color, 14);
          if (proj.ownerId === 0) {
            const ai = this.aiControllers.find(a => a.tank.id === hitTank.id);
            if (ai) ai.hearNoise(player.x, player.y, 600);
          }
          const destroyed = hitTank.takeDamage(22);
          if (destroyed) {
            this.sound.play('explode');
            this.spawnParticles(hitTank.x, hitTank.y, hitTank.color, 45);
            this.world.digCircle(hitTank.x, hitTank.y, TILE * 5);
          }
        },
        (ix, iy, col, cnt) => this.spawnParticles(ix, iy, col, cnt)
      );
      if (!p.alive) this.projectiles.splice(i, 1);
    }

    // Částice a sonar
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.sonarPulses.length - 1; i >= 0; i--) {
      const sp = this.sonarPulses[i];
      sp.r += 340 * dt;
      sp.life -= dt;
      if (sp.life <= 0) this.sonarPulses.splice(i, 1);
    }

    // Kamera
    if (player) {
      this.camera.x = Math.max(0, Math.min(WORLD_W - this.canvas.width, player.x - this.canvas.width / 2));
      this.camera.y = Math.max(0, Math.min(WORLD_H - this.canvas.height, player.y - this.canvas.height / 2));
    }

    // UI & konec hry
    this.updateUI();
    const enemiesAlive = this.tanks.slice(1).filter(t => t.alive).length;
    if (!player.alive) {
      this.endGame(false);
    } else if (enemiesAlive === 0) {
      this.endGame(true);
    }
  }

  updateUI() {
    const player = this.tanks[0];
    if (!player) return;
    document.getElementById('p-energy').style.width = `${player.energy}%`;
    document.getElementById('p-energy-txt').textContent = `${Math.ceil(player.energy)}%`;
    document.getElementById('p-shield').style.width = `${player.shield}%`;
    document.getElementById('p-shield-txt').textContent = `${Math.ceil(player.shield)}%`;

    const enemiesAlive = this.tanks.slice(1).filter(t => t.alive).length;
    document.getElementById('enemies-left').textContent = `Nepřátelé: ${enemiesAlive}`;
  }

  endGame(victory) {
    this.state = 'GAMEOVER';
    const title = document.getElementById('ov-title');
    const desc = document.getElementById('ov-desc');
    if (victory) {
      title.textContent = 'VÍTĚZSTVÍ!';
      title.style.color = '#4ade80';
      desc.textContent = `Všechny nepřátelské tanky na obtížnost ${AI_DIFFICULTIES[this.difficulty].label} byly zničeny.`;
    } else {
      title.textContent = 'ZNIČEN!';
      title.style.color = '#f87171';
      desc.textContent = 'Tvůj tank byl vyřazen z boje. Hlídej si štíty, kryj se v tunelech a dobíjej se včas v základně.';
    }
    document.getElementById('overlay').style.display = 'flex';
  }

  draw() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.ctx.fillStyle = '#050507';
    this.ctx.fillRect(0, 0, w, h);

    if (this.state === 'MENU') return;

    this.ctx.save();
    this.ctx.translate(-Math.floor(this.camera.x), -Math.floor(this.camera.y));

    // 1. Mapa
    this.ctx.drawImage(this.world.canvas, 0, 0);

    // 2. Popisky základen
    this.ctx.font = 'bold 11px Courier New';
    this.ctx.textAlign = 'center';
    this.tanks.forEach(t => {
      this.ctx.fillStyle = t.color;
      this.ctx.globalAlpha = 0.65;
      this.ctx.fillText(t.isPlayer ? 'TVÁ ZÁKLADNA' : t.name.toUpperCase(), (t.baseC + 0.5) * TILE, (t.baseR - 7) * TILE);
      this.ctx.globalAlpha = 1.0;
    });

    // 3. Tanky
    this.tanks[0].draw(this.ctx);
    this.aiControllers.forEach(ai => {
      ai.tank.draw(this.ctx, !this.fogEnabled, ai.getStateLabel());
    });

    // 4. Střely a částice
    this.projectiles.forEach(p => p.draw(this.ctx));

    this.particles.forEach(pt => {
      this.ctx.fillStyle = pt.color;
      this.ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      this.ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    });
    this.ctx.globalAlpha = 1.0;

    // 5. Sonar
    this.sonarPulses.forEach(sp => {
      this.ctx.strokeStyle = `rgba(74, 222, 128, ${sp.life / 1.5})`;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      this.ctx.stroke();

      this.tanks.slice(1).forEach(enemy => {
        if (!enemy.alive) return;
        const d = Math.hypot(enemy.x - sp.x, enemy.y - sp.y);
        if (Math.abs(d - sp.r) < 35) {
          this.ctx.fillStyle = enemy.color;
          this.ctx.beginPath();
          this.ctx.arc(enemy.x, enemy.y, 12, 0, Math.PI * 2);
          this.ctx.fill();
        }
      });
    });

    this.ctx.restore();

    // 6. Fog of War
    if (this.fogEnabled && this.tanks[0] && this.tanks[0].alive) {
      const p = this.tanks[0];
      const px = p.x - this.camera.x;
      const py = p.y - this.camera.y;

      this.fogCtx.globalCompositeOperation = 'source-over';
      this.fogCtx.fillStyle = 'rgba(4, 4, 7, 0.96)';
      this.fogCtx.fillRect(0, 0, w, h);

      this.fogCtx.globalCompositeOperation = 'destination-out';
      const grad = this.fogCtx.createRadialGradient(px, py, 55, px, py, 165);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      this.fogCtx.fillStyle = grad;
      this.fogCtx.beginPath();
      this.fogCtx.arc(px, py, 165, 0, Math.PI * 2);
      this.fogCtx.fill();

      this.ctx.drawImage(this.fogCanvas, 0, 0);
    }

    // 7. Minimapa
    this.drawMinimap();
  }

  drawMinimap() {
    const mw = 140;
    const mh = 100;
    const mx = this.canvas.width - mw - 12;
    const my = this.canvas.height - mh - 12;

    this.ctx.fillStyle = 'rgba(15, 15, 20, 0.85)';
    this.ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
    this.ctx.strokeStyle = '#475569';
    this.ctx.strokeRect(mx - 2, my - 2, mw + 4, mh + 4);

    this.ctx.drawImage(this.world.canvas, mx, my, mw, mh);

    if (this.fogEnabled) {
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      this.ctx.fillRect(mx, my, mw, mh);
    }

    this.tanks.forEach(t => {
      if (!t.alive) return;
      if (this.fogEnabled && !t.isPlayer) return;
      const tx = mx + (t.x / WORLD_W) * mw;
      const ty = my + (t.y / WORLD_H) * mh;
      this.ctx.fillStyle = t.color;
      this.ctx.fillRect(tx - 2, ty - 2, 4, 4);
    });
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.draw();

    requestAnimationFrame((t) => this.loop(t));
  }

  run() {
    requestAnimationFrame((t) => this.loop(t));
  }
}
