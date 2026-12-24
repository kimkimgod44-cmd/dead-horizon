// CLONE XIT - Realismo del Mundo: niebla de suelo, charcos, vegetación, escombros arrastrados por viento y postes titilantes
import * as THREE from 'three';
import { terrainH } from './terrain.js';

export class WorldRealism {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.camera = game.camera;
    this.player = game.player;
    this.env = game.environment;
    this.clock = 0;

    this._initGroundFog();
    this._initWindDebris();
    this._initPuddles();
    this._initBrokenLights();
    this._initHorizonSmoke();
    this._initFootprints();
    this._initImpactFx();
    this._initBloodStains();

    this.active = true;
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  // 1. Niebla volumétrica a ras de suelo (Ground Fog)
  _initGroundFog() {
    const count = 35;
    const geo = new THREE.PlaneGeometry(16, 16);
    // Canvas textura nube suave
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(180, 195, 190, 0.22)');
    grad.addColorStop(0.5, 'rgba(140, 155, 150, 0.08)');
    grad.addColorStop(1, 'rgba(100, 110, 105, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide
    });

    this.fogGroup = new THREE.Group();
    this.fogPatches = [];
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(geo, mat);
      p.rotation.x = -Math.PI / 2;
      p.userData = {
        rx: (Math.random() - 0.5) * 140,
        rz: (Math.random() - 0.5) * 140,
        speed: 0.15 + Math.random() * 0.25,
        rotSpd: (Math.random() - 0.5) * 0.04
      };
      this.fogGroup.add(p);
      this.fogPatches.push(p);
    }
    this.scene.add(this.fogGroup);
  }

  // 2. Escombros, hojas y periódicos arrastrados por el viento
  _initWindDebris() {
    const N = 45;
    const pos = new Float32Array(N * 3);
    const rot = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);

    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8a7d65'; // Hoja seca / papel viejo
    ctx.fillRect(4, 4, 24, 18);
    ctx.fillStyle = '#4a3f2b';
    ctx.fillRect(6, 6, 20, 2);
    const tex = new THREE.CanvasTexture(c);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: tex,
      size: 0.42,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });

    this.debrisPts = new THREE.Points(geo, mat);
    this.debrisVels = vel;
    this.debrisCount = N;
    for (let i = 0; i < N; i++) {
      vel[i * 3] = (Math.random() - 0.5) * 0.6;
      vel[i * 3 + 1] = -0.15 - Math.random() * 0.2;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
    }
    this.scene.add(this.debrisPts);
  }

  // 3. Charcos reflectantes de agua en el asfalto (Puddles)
  _initPuddles() {
    const group = new THREE.Group();
    const pMat = new THREE.MeshStandardMaterial({
      color: '#0e1413',
      roughness: 0.08,
      metalness: 0.85
    });

    // Coloca charcos orgánicos cerca de cruces de calles habituales
    const coords = [
      [-12, 10], [18, -14], [-24, -32], [35, 42], [-45, 18], [60, -55], [0, -18], [-8, 48],
      [110, 20], [-110, -20], [25, 120], [-35, -120], [140, -80], [-140, 80]
    ];
    for (const [px, pz] of coords) {
      const rx = 2.5 + Math.random() * 2.2;
      const rz = 1.8 + Math.random() * 1.8;
      const pud = new THREE.Mesh(new THREE.CircleGeometry(1, 16), pMat);
      pud.rotation.x = -Math.PI / 2;
      pud.scale.set(rx, rz, 1);
      pud.position.set(px, 0.04, pz);
      pud.receiveShadow = true;
      group.add(pud);
    }
    this.scene.add(group);
    this.puddles = group;
  }

  // 4. Postes de luz rotos con parpadeo eléctrico
  _initBrokenLights() {
    this.flickerLights = [];
    const positions = [[-18, 45], [22, -65], [-75, -20], [80, 35]];
    for (const [x, z] of positions) {
      const pl = new THREE.PointLight('#ffeaae', 1.2, 18, 2);
      pl.position.set(x, 4.8, z);
      this.scene.add(pl);
      this.flickerLights.push({ light: pl, baseInt: 1.2, nextFlicker: 0 });
    }
  }

  // 5. Columnas de humo ascendente en el horizonte
  _initHorizonSmoke() {
    const group = new THREE.Group();
    const count = 5;
    const targets = [[-320, -420], [400, -280], [-450, 380], [380, 450], [0, -500]];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(40, 42, 45, 0.7)');
    gr.addColorStop(0.6, 'rgba(25, 26, 28, 0.3)');
    gr.addColorStop(1, 'rgba(10, 10, 10, 0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);

    this.smokePuffs = [];
    for (const [tx, tz] of targets) {
      for (let j = 0; j < 6; j++) {
        const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.45, depthWrite: false }));
        sm.position.set(tx + (Math.random() - 0.5) * 8, 4 + j * 8, tz + (Math.random() - 0.5) * 8);
        sm.scale.setScalar(12 + j * 4);
        group.add(sm);
        this.smokePuffs.push({ sprite: sm, baseY: sm.position.y, spd: 0.8 + Math.random() * 0.5 });
      }
    }
    this.scene.add(group);
  }

  // 6. Huellas dinámicas (Footprints)
  _initFootprints() {
    this.footprints = [];
    this.fpMat = new THREE.MeshBasicMaterial({ color: '#2b211a', transparent: true, opacity: 0.35, depthWrite: false });
    this.fpGeo = new THREE.PlaneGeometry(0.24, 0.42);
    this.lastFpPos = new THREE.Vector3();
  }

  _addFootprint(pos, yaw) {
    if (this.footprints.length > 24) {
      const old = this.footprints.shift();
      this.scene.remove(old.mesh);
    }
    const mesh = new THREE.Mesh(this.fpGeo, this.fpMat.clone());
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -yaw;
    mesh.position.set(pos.x, 0.03, pos.z);
    this.scene.add(mesh);
    this.footprints.push({ mesh, life: 18 });
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    // Actualizar impactos
    if (this.impactPool) {
      for (const imp of this.impactPool) {
        if (imp.sp.visible) {
          imp.life -= 0.016;
          imp.sp.material.opacity = Math.max(0, imp.life / 0.35);
          imp.sp.scale.addScalar(0.016 * 0.8);
          if (imp.life <= 0) imp.sp.visible = false;
        }
      }
    }
    if (!this.active || this.game.state !== 'playing' || document.hidden) return;
    const dt = 0.016;
    this.clock += dt;

    const pp = this.player.position;

    // 1. Mover niebla de suelo alrededor del jugador
    if (this.fogPatches) {
      for (const p of this.fogPatches) {
        const ud = p.userData;
        p.rotation.z += ud.rotSpd * dt;
        p.position.x = pp.x + ud.rx + Math.sin(this.clock * ud.speed) * 4;
        p.position.z = pp.z + ud.rz + Math.cos(this.clock * ud.speed) * 4;
        p.position.y = terrainH(p.position.x, p.position.z) + 0.35;
      }
    }

    // 2. Mover escombros de viento
    if (this.debrisPts) {
      const pos = this.debrisPts.geometry.attributes.position.array;
      const vels = this.debrisVels;
      const windX = (this.env?.windVector?.x || 0.4) * 3.5;
      const windZ = (this.env?.windVector?.z || 0.2) * 3.5;
      for (let i = 0; i < this.debrisCount; i++) {
        const k = i * 3;
        pos[k] += (vels[k] + windX) * dt;
        pos[k + 1] += vels[k + 1] * dt;
        pos[k + 2] += (vels[k + 2] + windZ) * dt;

        // Reset si cae al suelo o se aleja
        const grH = terrainH(pos[k], pos[k + 2]);
        if (pos[k + 1] <= grH + 0.1 || Math.hypot(pos[k] - pp.x, pos[k + 2] - pp.z) > 42) {
          pos[k] = pp.x + (Math.random() - 0.5) * 40;
          pos[k + 1] = grH + 1.5 + Math.random() * 3.5;
          pos[k + 2] = pp.z + (Math.random() - 0.5) * 40;
        }
      }
      this.debrisPts.geometry.attributes.position.needsUpdate = true;
    }

    // 3. Parpadeo postes de luz rotos
    for (const fl of this.flickerLights) {
      if (this.clock > fl.nextFlicker) {
        fl.nextFlicker = this.clock + 0.12 + Math.random() * 2.2;
        const dead = Math.random() > 0.45;
        fl.light.intensity = dead ? 0.05 : fl.baseInt * (0.6 + Math.random() * 0.6);
      }
    }

    // 4. Humo de horizonte
    for (const sm of this.smokePuffs) {
      sm.sprite.position.y += sm.spd * dt;
      sm.sprite.material.opacity = Math.max(0.08, 0.45 - (sm.sprite.position.y - sm.baseY) * 0.015);
      if (sm.sprite.position.y > sm.baseY + 28) {
        sm.sprite.position.y = sm.baseY;
      }
    }

    // 5. Huellas al caminar
    if (this.player && !this.player.inVehicle) {
      const d = Math.hypot(pp.x - this.lastFpPos.x, pp.z - this.lastFpPos.z);
      if (d > 1.4) {
        this.lastFpPos.copy(pp);
        this._addFootprint(pp, this.player.group.rotation.y);
      }
    }
    for (let i = this.footprints.length - 1; i >= 0; i--) {
      const fp = this.footprints[i];
      fp.life -= dt;
      fp.mesh.material.opacity = (fp.life / 18) * 0.35;
      if (fp.life <= 0) {
        this.scene.remove(fp.mesh);
        this.footprints.splice(i, 1);
      }
    }
  }

  // 7. Polvo e impacto de proyectiles en el mundo
  _initImpactFx() {
    const N = 20;
    this.impactPool = [];
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 14);
    g.addColorStop(0, 'rgba(255, 230, 160, 0.9)');
    g.addColorStop(0.4, 'rgba(200, 160, 110, 0.5)');
    g.addColorStop(1, 'rgba(120, 100, 80, 0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(c);

    for (let i = 0; i < N; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
      sp.visible = false;
      this.scene.add(sp);
      this.impactPool.push({ sp, life: 0, scale: 0.15 });
    }

    // Gancho en disparo para crear chispas/polvo en superficies
    const origShoot = this.game.weapons?.fire?.bind(this.game.weapons);
    if (origShoot) {
      this.game.weapons.fire = () => {
        const w = origShoot();
        if (w && this.game.camera) {
          const ray = new THREE.Raycaster();
          ray.setFromCamera(new THREE.Vector2(0, 0), this.game.camera);
          const hits = ray.intersectObjects(this.scene.children, true);
          const valid = hits.find(h => h.object && !h.object.userData.isZombie && h.distance < 80);
          if (valid) {
            this._spawnImpact(valid.point);
          }
        }
        return w;
      };
    }
  }

  _spawnImpact(pt) {
    const p = this.impactPool.find(x => !x.sp.visible) || this.impactPool[0];
    p.sp.position.copy(pt);
    p.sp.scale.setScalar(0.45);
    p.sp.material.opacity = 0.85;
    p.sp.visible = true;
    p.life = 0.35;
  }

  // 8. Manchas de sangre en el asfalto al eliminar infectados
  _initBloodStains() {
    this.bloodStains = [];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(110, 12, 8, 0.78)';
    ctx.beginPath();
    ctx.arc(32, 32, 22, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 14 + Math.random() * 16;
      ctx.beginPath();
      ctx.arc(32 + Math.cos(ang) * dist, 32 + Math.sin(ang) * dist, 4 + Math.random() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    this.bloodMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.65, depthWrite: false });
    this.bloodGeo = new THREE.PlaneGeometry(1.4, 1.4);

    // Conectar con bajas de zombis
    const origKill = this.game.zombies?.kill?.bind(this.game.zombies);
    if (origKill) {
      this.game.zombies.kill = (zombie, headshot) => {
        origKill(zombie, headshot);
        if (zombie?.model?.position) {
          this._addBloodStain(zombie.model.position);
        }
      };
    }
  }

  _addBloodStain(pos) {
    if (this.bloodStains.length > 30) {
      const old = this.bloodStains.shift();
      this.scene.remove(old);
    }
    const m = new THREE.Mesh(this.bloodGeo, this.bloodMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI * 2;
    m.position.set(pos.x, 0.04, pos.z);
    this.scene.add(m);
    this.bloodStains.push(m);
  }

}
