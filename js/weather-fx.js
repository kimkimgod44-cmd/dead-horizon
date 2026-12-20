
import * as THREE from 'three';

export class DynamicWeatherFx {
  constructor(game) {
    this.game = game;
    this.canvas = document.getElementById('rain-lens');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.drops = [];
    this.splashes = null;
    this.time = 0;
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
    const env = this.game.environment;
    const rain = env ? (env.rainAmount || 0) : 0;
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

    // Actualizar gotas condensadas y deslizándose en la lente de la cámara
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (rain < 0.05) {
      if (this.drops.length > 0) this.drops = [];
      return;
    }

    // Generar nuevas gotas según intensidad de lluvia
    const maxDrops = Math.floor(18 + rain * 45);
    if (this.drops.length < maxDrops && Math.random() < rain * 0.85) {
      this.drops.push({
        x: Math.random() * this.canvas.width,
        y: Math.random() * this.canvas.height * 0.85,
        r: 2.2 + Math.random() * 4.2,
        vy: 12 + Math.random() * 32,
        life: 1.0
      });
    }

    // Vector de viento para desvío lateral de gotas en lente
    const windX = env && env.windVector ? env.windVector.x * 2.5 : 0;

    // Dibujar y animar gotas
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += d.vy * dt;
      d.x += windX * dt * 8.0; // Desvío diagonal por viento extremo
      d.life -= dt * (0.12 + (1 - rain) * 0.2);

      ctx.save();
      ctx.fillStyle = `rgba(220, 238, 255, ${Math.min(0.42, d.life * 0.45)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();

      // Rastro sutil de deslizamiento hacia abajo
      ctx.strokeStyle = `rgba(200, 225, 245, ${Math.min(0.25, d.life * 0.25)})`;
      ctx.lineWidth = d.r * 0.6;
      ctx.beginPath();
      ctx.moveTo(d.x - windX * 0.4, d.y - d.r * 1.6);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
      ctx.restore();

      if (d.y > this.canvas.height + 10 || d.life <= 0) {
        this.drops.splice(i, 1);
      }
    }
  }
}
