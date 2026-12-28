
import * as THREE from 'three';

export class DynamicWeatherFx {
  constructor(game) {
    this.game = game;
    this.canvas = document.getElementById('rain-lens');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.drops = [];
    this.splashes = null;
    this.time = 0;
    this.flashEl = document.createElement('div');
    this.flashEl.id = 'dh-lightning';
    this.flashEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;background:rgba(200,225,255,0);transition:background .08s;';
    document.body.appendChild(this.flashEl);
    this.flashTimer = 6 + Math.random() * 8;
    this.flashActive = 0;
    this._initAttackSlices();
    this._initSplashes();
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }


  _initAttackSlices() {
    const count = 120;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);
    const life = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = 0; pos[i * 3 + 1] = -100; pos[i * 3 + 2] = 0;
      vels[i * 3] = 0; vels[i * 3 + 1] = 0; vels[i * 3 + 2] = 0;
      life[i] = 0;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sliceVels = vels;
    this.sliceLife = life;

    // Textura de gota de rocío / estela de agua
    const c = document.createElement('canvas');
    c.width = 32; c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(16, 32, 2, 16, 32, 16);
    g.addColorStop(0, 'rgba(230, 245, 255, 0.95)');
    g.addColorStop(0.5, 'rgba(180, 220, 255, 0.5)');
    g.addColorStop(1, 'rgba(140, 200, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 64);
    const tex = new THREE.CanvasTexture(c);

    const mat = new THREE.PointsMaterial({
      map: tex,
      size: 0.35,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.sliceParticles = new THREE.Points(geo, mat);
    this.game.scene.add(this.sliceParticles);
  }

  triggerAttackRainSplash(origin, forward, heavy = false) {
    const rain = this.game.environment?.rainAmount || 0;
    if (rain < 0.04 || !this.sliceParticles) return;

    const count = heavy ? 36 : 18;
    const pos = this.sliceParticles.geometry.attributes.position;
    let spawned = 0;

    for (let i = 0; i < this.sliceLife.length && spawned < count; i++) {
      if (this.sliceLife[i] <= 0) {
        this.sliceLife[i] = 0.32 + Math.random() * 0.25;
        // Posición frente al arma cortando la lluvia
        pos.setXYZ(
          i,
          origin.x + forward.x * 1.1 + (Math.random() - 0.5) * 0.8,
          origin.y + 1.2 + (Math.random() - 0.5) * 0.6,
          origin.z + forward.z * 1.1 + (Math.random() - 0.5) * 0.8
        );
        // Velocidad en arco de corte abriendo gotas de agua
        const spreadX = -forward.z * (Math.random() - 0.5) * 3.5;
        const spreadZ = forward.x * (Math.random() - 0.5) * 3.5;
        this.sliceVels[i * 3] = forward.x * (2.8 + Math.random() * 2.2) + spreadX;
        this.sliceVels[i * 3 + 1] = 1.2 + Math.random() * 2.5;
        this.sliceVels[i * 3 + 2] = forward.z * (2.8 + Math.random() * 2.2) + spreadZ;
        spawned++;
      }
    }
    pos.needsUpdate = true;

    // Efecto de distorsión de onda expansiva en charcos al golpear
    const refl = this.game.reflections;
    if (refl && refl.reflector) {
      const u = refl.reflector.material.uniforms;
      if (u.uWaveSpeed) u.uWaveSpeed.value = Math.min(4.5, u.uWaveSpeed.value + (heavy ? 1.4 : 0.7));
    }
  }

  _initSplashes() {
    const count = 350;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 50;
      pos[i * 3 + 1] = 0.05 + Math.random() * 0.1;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 50;
      scales[i] = Math.random();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    // Textura de onda circular de gota
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = 'rgba(210, 235, 255, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(32, 32, 24, 0, Math.PI * 2);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);

    const mat = new THREE.PointsMaterial({
      map: tex,
      size: 0.45,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.splashes = new THREE.Points(geo, mat);
    this.splashes.visible = false;
    this.game.scene.add(this.splashes);
  }

  update(dt) {
    if (this.enabled === false) return;
    const env = this.game.environment;
    const rain = env ? (env.rainAmount || 0) : 0;

    // RELÁMPAGOS durante tormenta (lluvia intensa)
    if (rain > 0.5 && this.flashEl) {
      this.flashTimer -= dt;
      if (this.flashActive > 0) {
        this.flashActive -= dt;
        const a = Math.max(0, this.flashActive) * 1.6;
        this.flashEl.style.background = `rgba(200,225,255,${Math.min(0.85, a)})`;
        if (this.flashActive <= 0) this.flashEl.style.background = 'rgba(200,225,255,0)';
      } else if (this.flashTimer <= 0) {
        this.flashActive = 0.28 + Math.random() * 0.12;
        this.flashTimer = 5 + Math.random() * 9;
        if (this.game.audio) {
          if (this.game.audio.thunder) this.game.audio.thunder();
          else if (this.game.audio.noiseBurst) this.game.audio.noiseBurst(0.9, 120, 1.3, 0.18);
        }
      }
    }
    const player = this.game.player ? this.game.player.position : null;


    // Actualizar partículas de agua cortada por ataques cuerpo a cuerpo
    if (this.sliceParticles) {
      const pos = this.sliceParticles.geometry.attributes.position;
      let hasActive = false;
      for (let i = 0; i < this.sliceLife.length; i++) {
        if (this.sliceLife[i] > 0) {
          this.sliceLife[i] -= dt;
          hasActive = true;
          pos.setX(i, pos.getX(i) + this.sliceVels[i * 3] * dt);
          pos.setY(i, pos.getY(i) + this.sliceVels[i * 3 + 1] * dt);
          pos.setZ(i, pos.getZ(i) + this.sliceVels[i * 3 + 2] * dt);
          this.sliceVels[i * 3 + 1] -= 9.8 * dt; // gravedad en gotas
        } else if (pos.getY(i) > -50) {
          pos.setY(i, -100);
        }
      }
      if (hasActive) pos.needsUpdate = true;
    }

    // Actualizar salpicaduras de suelo (impactos de gotas)
    if (this.splashes && player) {
      this.splashes.visible = rain > 0.08;
      if (this.splashes.visible) {
        this.splashes.material.opacity = Math.min(0.65, rain * 0.7);
        this.splashes.position.x = player.x;
        this.splashes.position.z = player.z;
        const pos = this.splashes.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          if (Math.random() < dt * 4.5 * rain) {
            pos.setX(i, (Math.random() - 0.5) * 45);
            pos.setZ(i, (Math.random() - 0.5) * 45);
          }
        }
        pos.needsUpdate = true;
      }
    }

    // Gotas que salpican la pantalla: impacto, gota que se queda pegada y gotas que resbalan dejando rastro
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const g = this.game;
    const outside = (g._indoorAmt || 0) < 0.5 && !(g.player && g.player.inWater);
    const active = g.state === 'playing' && !g.isCinematic;
    const enabled = rain >= 0.05 && active;
    if (!enabled && this.drops.length === 0) return;
    if (!this._bead) this._bead = this._makeBeadSprite();

    const W = this.canvas.width;
    const H = this.canvas.height;
    const windX = env && env.windVector ? env.windVector.x * 2.5 : 0;

    // Nuevos impactos según la intensidad (solo a la intemperie)
    if (enabled && outside) {
      const maxDrops = Math.floor(30 + rain * 60);
      let spawns = (2 + rain * 20) * dt;
      while (spawns > 0 && this.drops.length < maxDrops) {
        if (Math.random() < spawns) this._spawnDrop(W, H, rain);
        spawns -= 1;
      }
    }
    const dry = (enabled && outside) ? 1 + (1 - rain) * 1.5 : 4;

    ctx.lineCap = 'round';
    // Primero los rastros, después las gotas y los impactos
    for (const d of this.drops) {
      if (d.trail > 1) {
        const a = Math.min(0.22, d.life * 0.22);
        const grad = ctx.createLinearGradient(d.x0, d.y0, d.x, d.y);
        grad.addColorStop(0, 'rgba(210,230,245,0)');
        grad.addColorStop(1, `rgba(210,230,245,${a})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1, d.r * 0.55);
        ctx.beginPath();
        ctx.moveTo(d.x0, d.y0);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.life -= dt * 0.11 * dry;

      // Impacto: anillo de salpicadura que se expande y se desvanece
      if (d.age < 0.22) {
        const t = d.age / 0.22;
        ctx.strokeStyle = `rgba(230,242,255,${(1 - t) * 0.5})`;
        ctx.lineWidth = Math.max(1, d.r * 0.35 * (1 - t));
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * (1 + 2.2 * t), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Resbalar: las gotas grandes ganan velocidad a tirones y pierden agua
      if (!d.sliding && d.canSlide && d.age > d.slideAt) {
        d.sliding = true;
        d.x0 = d.x; d.y0 = d.y; d.trail = 1;
      }
      if (d.sliding) {
        d.stall -= dt;
        if (d.stall <= 0) { d.stall = 0.15 + Math.random() * 0.5; d.stop = !d.stop; }
        if (!d.stop) d.vy = Math.min(260, d.vy + (40 + d.r * 22) * dt);
        else d.vy *= Math.max(0, 1 - 6 * dt);
        d.y += d.vy * dt;
        d.x += windX * dt * 4 + (Math.random() - 0.5) * 6 * dt;
        d.r = Math.max(1.8, d.r - dt * 0.35);
        d.trail += d.vy * dt;
        if (d.r <= 2.2 && d.vy < 8) { d.sliding = false; d.canSlide = false; }
      }

      const fade = Math.min(1, d.life * 1.8);
      if (d.y > H + 20 || d.life <= 0) { this.drops.splice(i, 1); continue; }
      const grow = d.age < 0.18 ? 0.45 + 0.55 * (d.age / 0.18) : 1;
      const size = d.r * 2.6 * grow;
      ctx.globalAlpha = Math.max(0, fade) * d.alpha;
      ctx.drawImage(this._bead, d.x - size / 2, d.y - size / 2, size, size * (d.sliding ? 1.18 : 1));
    }
    ctx.globalAlpha = 1;
  }

  _spawnDrop(W, H, rain) {
    const big = Math.random() < 0.28 + rain * 0.25;
    const r = big ? 3.6 + Math.random() * 4.6 : 1.4 + Math.random() * 2.2;
    const x = Math.random() * W;
    const y = Math.random() * H * 0.92;
    this.drops.push({
      x, y, r, age: 0, life: 0.7 + Math.random() * 0.9, vy: 0, alpha: 0.75 + Math.random() * 0.25,
      canSlide: big && Math.random() < 0.7, slideAt: 0.6 + Math.random() * 2.6,
      sliding: false, stop: false, stall: 0.1, x0: x, y0: y, trail: 0
    });
    // Gotitas que saltan alrededor del impacto
    if (big) {
      const n = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n && this.drops.length < 140; k++) {
        const a = Math.random() * Math.PI * 2;
        const dist = r * (1.6 + Math.random() * 2.4);
        this.drops.push({
          x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist, r: 0.8 + Math.random() * 1.1, age: 0.1,
          life: 0.5 + Math.random() * 0.6, vy: 0, alpha: 0.6, canSlide: false, slideAt: 99,
          sliding: false, stop: false, stall: 0, x0: 0, y0: 0, trail: 0
        });
      }
    }
  }

  // Gota de agua pre-dibujada: borde oscuro, interior que refracta, brillo y reflejo inferior
  _makeBeadSprite() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const body = x.createRadialGradient(32, 34, 4, 32, 32, 28);
    body.addColorStop(0, 'rgba(190,215,235,0.10)');
    body.addColorStop(0.75, 'rgba(170,200,225,0.22)');
    body.addColorStop(1, 'rgba(20,35,50,0.55)');
    x.fillStyle = body;
    x.beginPath(); x.arc(32, 32, 28, 0, Math.PI * 2); x.fill();
    const low = x.createRadialGradient(32, 46, 2, 32, 44, 16);
    low.addColorStop(0, 'rgba(235,248,255,0.55)');
    low.addColorStop(1, 'rgba(235,248,255,0)');
    x.fillStyle = low;
    x.beginPath(); x.arc(32, 32, 27, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.85)';
    x.beginPath(); x.ellipse(23, 21, 6, 4, -0.6, 0, Math.PI * 2); x.fill();
    return c;
  }
}
