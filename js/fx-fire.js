// CLONE XIT - Fuego, humo, chispas y explosiones (sprites con pool; 3 luces dinámicas)
import * as THREE from 'three';

function makeTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  if (kind === 'fire') {
    grad.addColorStop(0, 'rgba(255,250,210,1)');
    grad.addColorStop(0.25, 'rgba(255,190,70,0.95)');
    grad.addColorStop(0.6, 'rgba(235,80,20,0.55)');
    grad.addColorStop(1, 'rgba(120,20,0,0)');
  } else if (kind === 'spark') {
    grad.addColorStop(0, 'rgba(255,255,230,1)');
    grad.addColorStop(0.4, 'rgba(255,200,90,0.8)');
    grad.addColorStop(1, 'rgba(255,120,20,0)');
  } else {
    grad.addColorStop(0, 'rgba(70,70,68,0.85)');
    grad.addColorStop(0.55, 'rgba(48,48,46,0.5)');
    grad.addColorStop(1, 'rgba(30,30,30,0)');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  if (kind === 'smoke') {
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${40 + Math.random() * 50},${40 + Math.random() * 50},${40 + Math.random() * 50},${0.05 + Math.random() * 0.08})`;
      g.beginPath();
      g.arc(10 + Math.random() * 44, 10 + Math.random() * 44, 3 + Math.random() * 9, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export class FireSystem {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.emitters = [];
    this.pool = [];
    this.active = [];
    this.time = 0;
    this.quality = 1;
    this.hurtTimer = 0;
    this.tex = { fire: makeTexture('fire'), smoke: makeTexture('smoke'), spark: makeTexture('spark') };
    const POOL = 150;
    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.SpriteMaterial({ map: this.tex.smoke, transparent: true, depthWrite: false, opacity: 0 });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 6;
      this.scene.add(sprite);
      this.pool.push({ sprite, mat, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 2, a0: 1, kind: 'smoke', spin: 0, rot: 0, used: false });
    }
    this.lights = [];
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight('#ff8a30', 0, 16, 2);
      l.castShadow = false;
      this.scene.add(l);
      this.lights.push(l);
    }
    this.flash = 0;
    this.flashPos = new THREE.Vector3();
  }

  addEmitter(opts) {
    const e = {
      x: opts.x, y: opts.y || 0, z: opts.z, type: opts.type || 'fire', intensity: opts.intensity ?? 1,
      radius: opts.radius ?? 0.4, light: opts.light !== false && (opts.type || 'fire') === 'fire', life: opts.life ?? Infinity,
      acc: 0, hurt: opts.hurt ?? ((opts.type || 'fire') === 'fire'), height: opts.height ?? 1, owner: opts.owner || null, on: true, rise: opts.rise ?? 1
    };
    this.emitters.push(e);
    return e;
  }

  removeEmitter(e) {
    const i = this.emitters.indexOf(e);
    if (i !== -1) this.emitters.splice(i, 1);
  }

  removeByOwner(owner) {
    this.emitters = this.emitters.filter((e) => e.owner !== owner);
  }

  _spawn(kind, x, y, z, vx, vy, vz, s0, s1, life, a0 = 1) {
    let p = null;
    for (const q of this.pool) { if (!q.used) { p = q; break; } }
    if (!p) return null;
    p.used = true;
    p.kind = kind;
    p.life = p.maxLife = life;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.s0 = s0; p.s1 = s1; p.a0 = a0;
    p.spin = (Math.random() - 0.5) * 1.2;
    p.rot = Math.random() * 6.28;
    p.mat.map = kind === 'smoke' ? this.tex.smoke : kind === 'spark' ? this.tex.spark : this.tex.fire;
    p.mat.blending = kind === 'smoke' ? THREE.NormalBlending : THREE.AdditiveBlending;
    p.mat.opacity = a0;
    p.mat.rotation = p.rot;
    p.mat.needsUpdate = true;
    p.sprite.position.set(x, y, z);
    p.sprite.scale.set(s0, s0, 1);
    p.sprite.visible = true;
    return p;
  }

  explosion(x, y, z, power = 1) {
    const g = this.game;
    for (let i = 0; i < 16 * power; i++) {
      const a = Math.random() * 6.28, r = Math.random() * 1.2 * power;
      this._spawn('fire', x + Math.cos(a) * r, y + 0.4 + Math.random() * 1.2, z + Math.sin(a) * r,
        Math.cos(a) * (1 + Math.random() * 3), 2 + Math.random() * 4, Math.sin(a) * (1 + Math.random() * 3), 1.5 * power, 4.5 * power, 0.7 + Math.random() * 0.6, 0.95);
    }
    for (let i = 0; i < 12 * power; i++) {
      const a = Math.random() * 6.28;
      this._spawn('smoke', x + Math.cos(a) * 0.8, y + 1 + Math.random(), z + Math.sin(a) * 0.8,
        Math.cos(a) * 1.2, 2 + Math.random() * 2.5, Math.sin(a) * 1.2, 2 * power, 7 * power, 3 + Math.random() * 3, 0.8);
    }
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 6.28;
      this._spawn('spark', x, y + 0.8, z, Math.cos(a) * (4 + Math.random() * 8), 4 + Math.random() * 8, Math.sin(a) * (4 + Math.random() * 8), 0.25, 0.1, 0.9 + Math.random() * 0.8, 1);
    }
    this.flash = 1;
    this.flashPos.set(x, y + 1.5, z);
    if (g.player) {
      const d = Math.hypot(g.player.position.x - x, g.player.position.z - z);
      if (d < 10 * power && g.player.damage) g.player.damage(Math.round(55 * power * (1 - d / (10 * power))), new THREE.Vector3(x, y, z));
      if (d < 45) g.shakeTime = Math.max(g.shakeTime || 0, 0.6 * (1 - d / 45) + 0.15);
    }
    const zm = g.zombies;
    if (zm && zm.zombies) {
      for (const zo of zm.zombies) {
        if (zo.state === 'dead') continue;
        const d = Math.hypot(zo.model.position.x - x, zo.model.position.z - z);
        if (d < 11 * power) zm.damage(zo, 140 * (1 - d / (11 * power)) + 20, { stagger: 2, bleed: 3 });
      }
      if (zm.emitNoise) zm.emitNoise(new THREE.Vector3(x, 0, z), 90, 4, 'explosion');
    }
    this._boom(x, z, power);
  }

  _boom(x, z, power) {
    const a = this.game.audio;
    const p = this.game.player;
    if (!a || !a.ctx || !a.master || !p) return;
    const ctx = a.ctx;
    const d = Math.hypot(p.position.x - x, p.position.z - z);
    const vol = Math.max(0.04, Math.min(1, 1 - d / 160)) * Math.min(1.2, 0.6 + power * 0.3);
    const len = Math.floor(ctx.sampleRate * 1.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      lp += 0.06 * ((Math.random() * 2 - 1) - lp);
      data[i] = lp * Math.pow(1 - t, 2.2) * 5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900 - Math.min(600, d * 4);
    src.connect(f).connect(g).connect(a.master);
    src.start();
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(28, ctx.currentTime + 0.9);
    og.gain.setValueAtTime(vol * 0.9, ctx.currentTime);
    og.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.0);
    o.connect(og).connect(a.master);
    o.start();
    o.stop(ctx.currentTime + 1.05);
  }

  update(dt) {
    this.time += dt;
    const cam = this.game.camera;
    const px = cam.position.x, pz = cam.position.z;
    const wind = (this.game.environment && this.game.environment.windX) || 0;
    // emisión
    const near = [];
    for (let i = this.emitters.length - 1; i >= 0; i--) {
      const e = this.emitters[i];
      e.life -= dt;
      if (e.life <= 0 || !e.on) { if (e.life <= 0) this.emitters.splice(i, 1); continue; }
      const d = Math.hypot(e.x - px, e.z - pz);
      const lim = e.type === 'column' ? 520 : 85;
      if (d > lim) continue;
      const lod = d > 45 ? 0.5 : 1;
      if (e.type === 'fire') {
        e.acc += dt * 16 * e.intensity * lod * this.quality;
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = Math.random() * 6.28, r = Math.random() * e.radius;
          this._spawn('fire', e.x + Math.cos(a) * r, e.y + 0.1, e.z + Math.sin(a) * r, (Math.random() - 0.5) * 0.5, (1.3 + Math.random() * 1.4) * e.rise, (Math.random() - 0.5) * 0.5, 0.55 * e.intensity + e.radius, 0.12, 0.55 + Math.random() * 0.5, 0.9);
        }
        // humo sobre el fuego
        if (Math.random() < dt * 3.2 * e.intensity * lod * this.quality) {
          this._spawn('smoke', e.x + (Math.random() - 0.5) * e.radius, e.y + e.height, e.z + (Math.random() - 0.5) * e.radius, (Math.random() - 0.5) * 0.4 + wind * 0.05, 1.1 + Math.random() * 0.8, (Math.random() - 0.5) * 0.4, 0.9 + e.radius, 3.8 + e.radius * 2, 3.2 + Math.random() * 2.4, 0.55);
        }
        if (e.light && this.quality > 0) near.push({ e, d });
      } else if (e.type === 'smoke') {
        e.acc += dt * 4.5 * e.intensity * lod * this.quality;
        while (e.acc >= 1) {
          e.acc -= 1;
          this._spawn('smoke', e.x + (Math.random() - 0.5) * e.radius, e.y + e.height, e.z + (Math.random() - 0.5) * e.radius, (Math.random() - 0.5) * 0.5, 1.4 + Math.random() * 1.2, (Math.random() - 0.5) * 0.5, 1.0 + e.radius, 4.5 + e.radius * 2.5, 3.8 + Math.random() * 3, 0.55);
        }
      } else if (e.type === 'column') {
        e.acc += dt * 0.9 * e.intensity * Math.min(1, this.quality);
        while (e.acc >= 1) {
          e.acc -= 1;
          this._spawn('smoke', e.x + (Math.random() - 0.5) * 3, e.y + 2, e.z + (Math.random() - 0.5) * 3, (Math.random() - 0.3) * 1.2, 5 + Math.random() * 2, (Math.random() - 0.5) * 1.2, 10 + Math.random() * 4, 34 + Math.random() * 12, 14 + Math.random() * 6, 0.6);
        }
      } else if (e.type === 'sparks') {
        e.acc += dt * 6 * e.intensity * this.quality;
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = Math.random() * 6.28;
          this._spawn('spark', e.x, e.y, e.z, Math.cos(a) * (1 + Math.random() * 2.5), 1 + Math.random() * 3, Math.sin(a) * (1 + Math.random() * 2.5), 0.2, 0.06, 0.5 + Math.random() * 0.5, 1);
        }
        if (e.light) near.push({ e, d });
      }
    }
    // partículas
    for (const p of this.pool) {
      if (!p.used) continue;
      p.life -= dt;
      if (p.life <= 0) { p.used = false; p.sprite.visible = false; continue; }
      const k = 1 - p.life / p.maxLife;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.z += p.vz * dt;
      if (p.kind === 'spark') p.vy -= 9 * dt;
      p.sprite.position.y += p.vy * dt;
      if (p.kind === 'smoke') { p.vx *= 0.995; p.vz *= 0.995; }
      const size = p.s0 + (p.s1 - p.s0) * k;
      p.sprite.scale.set(size, size, 1);
      p.mat.rotation += p.spin * dt;
      p.mat.opacity = p.kind === 'smoke' ? p.a0 * Math.sin(Math.min(1, k * 6) * Math.PI / 2) * (1 - k) : p.a0 * (1 - k * k);
    }
    // luces dinámicas: las 3 hogueras más cercanas
    near.sort((a, b) => a.d - b.d);
    for (let i = 0; i < this.lights.length; i++) {
      const L = this.lights[i];
      const item = near[i];
      if (item) {
        L.position.set(item.e.x, item.e.y + 1.0, item.e.z);
        L.intensity = (2.3 + Math.sin(this.time * 17 + i * 3) * 0.5 + Math.random() * 0.4) * Math.min(1.4, item.e.intensity);
        L.color.set('#ff8a30');
      } else L.intensity = 0;
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 2.6);
      const L = this.lights[0];
      L.position.copy(this.flashPos);
      L.color.set('#ffc070');
      L.distance = 40;
      L.intensity = Math.max(L.intensity, this.flash * 14);
    } else if (this.lights[0].distance !== 16) this.lights[0].distance = 16;
    // daño por fuego al jugador
    this.hurtTimer -= dt;
    if (this.hurtTimer <= 0) {
      this.hurtTimer = 0.8;
      const p = this.game.player;
      if (p && p.alive && !p.inVehicle) {
        for (const e of this.emitters) {
          if (!e.hurt || e.type !== 'fire') continue;
          if (Math.abs(e.x - p.position.x) < 1.2 + e.radius && Math.abs(e.z - p.position.z) < 1.2 + e.radius && Math.hypot(e.x - p.position.x, e.z - p.position.z) < 1.2 + e.radius) {
            if (p.damage) p.damage(5, new THREE.Vector3(e.x, e.y, e.z));
            break;
          }
        }
      }
    }
  }
}
