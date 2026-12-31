import { terrainH } from './terrain.js';
import * as THREE from 'three';
import { CONFIG, ZOMBIE_TYPES, pickZombieType } from './config.js';
import { createZombieModel } from './glb-zombies.js';

export class ZombieManager {
  constructor(scene, player, spawnPoints, colliders) {
    this.scene = scene;
    this.player = player;
    this.spawnPoints = spawnPoints;
    this.colliders = colliders;
    this.platforms = (player && player.platforms) || [];
    this.zombies = [];
    this.zombieIdCounter = 0;
    this.kills = 0;
    this.spatialAudio = null;
    this.projectiles = [];
    this.onScream = null;
    this.onHordeStart = null;
    this.onHordeEnd = null;
    this.hordeTimer = 120;
    this.hordeActive = false;
    this.hordeQueue = 0;
    this.hordeSpawnTimer = 0;
    this.hordeWave = 0;
    this.hordeSpawnFailures = 0;
    this.maxHordeAlive = 80;
    this.hordeMultiplier = 1;
    try { const m = parseFloat(localStorage.getItem('dh.hordeMult')); if (m >= 1 && m <= 20) this.hordeMultiplier = m; } catch (e) {}
    this.endless = false;
    try { this.endless = localStorage.getItem('dh.endless') === '1'; } catch (e) {}
    this.maxTotalAlive = 100;
    this.alertMaterials = this.createAlertMaterials();
    this.spawnAll();
  }

  get gameRef() { return this.game || (this.player && this.player.game) || null; }

  setSpatialAudio(spatial) {
    this.spatialAudio = spatial;
    for (const zombie of this.zombies) spatial.attachZombie(zombie.model);
  }

  createAlertMaterials() {
    const make = (color, text) => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 64, 64);
      ctx.font = 'bold 52px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgba(0,0,0,.8)';
      ctx.shadowBlur = 6;
      ctx.fillText(text, 32, 34);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      return new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
    };
    return {
      alert: make('#ffd453', '!'),
      chase: make('#ff4d3d', '!'),
      search: make('#ffb347', '?')
    };
  }

  spawnAll() {
    const points = Array.isArray(this.spawnPoints) ? this.spawnPoints.filter((point) =>
      point && Number.isFinite(point.x) && Number.isFinite(point.z)
    ) : [];
    const count = Number.isFinite(CONFIG.zombieCount) ? Math.min(this.maxTotalAlive, Math.max(0, Math.floor(CONFIG.zombieCount))) : 0;
    if (!points.length || count === 0) return;
    for (let i = 0; i < count; i++) {
      const base = points[i % points.length];
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 9;
      const pos = new THREE.Vector3(base.x + Math.cos(angle) * radius, 0, base.z + Math.sin(angle) * radius);
      this.spawn(pos);
    }
  }

  setNetworkAuthority(isHost) {
    this.networkReplica = !isHost;
    if (isHost || this._networkReplicaInitialized) return;
    this._networkReplicaInitialized = true;
    for (const zombie of this.zombies) {
      this.spatialAudio?.detachZombie(zombie.model);
      this.scene.remove(zombie.model);
      zombie.model.userData.entity = null;
    }
    this.zombies = [];
  }

  applyNetworkSnapshot(rows) {
    if (!Array.isArray(rows)) return false;
    this.setNetworkAuthority(false);
    const types = Object.keys(ZOMBIE_TYPES);
    const seen = new Set();
    for (const row of rows.slice(0, 40)) {
      if (!Array.isArray(row) || row.length !== 7) continue;
      const [typeIndex, x, y, z, yaw, id, health] = row;
      if (!Number.isInteger(typeIndex) || !types[typeIndex] ||
          ![x, y, z, yaw, health].every(Number.isFinite) ||
          typeof id !== 'string' || !id || id.length > 80) continue;
      seen.add(id);
      let zombie = this.zombies.find((item) => item.id === id);
      if (!zombie) {
        zombie = this.spawn(new THREE.Vector3(x, y, z), types[typeIndex]);
        zombie.id = id;
        zombie.networkReplica = true;
      }
      if (zombie.type !== types[typeIndex]) continue;
      if (!zombie.networkTarget) {
        zombie.model.position.set(x, y, z);
        zombie.model.rotation.y = yaw;
      }
      zombie.networkTarget = { position: new THREE.Vector3(x, y, z), yaw };
      zombie.health = Math.max(0, Math.min(zombie.maxHealth, health));
      zombie.state = 'idle';
      zombie.alertIcon.visible = false;
    }
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const zombie = this.zombies[i];
      if (seen.has(zombie.id)) continue;
      this.spatialAudio?.detachZombie(zombie.model);
      this.scene.remove(zombie.model);
      zombie.model.userData.entity = null;
      this.zombies.splice(i, 1);
    }
    return true;
  }

  setQualityLimit(limit) {
    this.maxTotalAlive = Math.max(16, Math.min(120, Math.floor(Number(limit) || 60)));
    this.maxHordeAlive = this.maxTotalAlive;
  }

  spawn(position, forcedType = null) {
    if (this.aliveCount >= this.maxTotalAlive) return null;
    const type = forcedType || pickZombieType();
    const config = ZOMBIE_TYPES[type];
    const model = createZombieModel(type, config);
    model.position.copy(position);
    model.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(model);
    const speedFactor = 0.9 + Math.random() * 0.2;
    const initialSpeed = config.speed * speedFactor;
    const zombie = {
      flankSeed: this.zombieIdCounter + 1,
      id: `z_${Date.now().toString(36)}_${(++this.zombieIdCounter).toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      model,
      type,
      config,
      health: config.health,
      maxHealth: config.health,
      speed: initialSpeed,
      baseSpeed: initialSpeed,
      damage: config.damage,
      state: 'idle',
      home: position.clone(),
      alertness: 0,
      lastKnown: null,
      memoryTimer: 0,
      investigateTimer: 0,
      searchTimer: 0,
      searchPoints: [],
      searchIndex: 0,
      alertTimer: 0,
      stateAge: 0,
      attackAnim: 0,
      idleTimer: 2 + Math.random() * 6,
      attackTimer: 0,
      spitTimer: 2 + Math.random() * 3,
      deadTimer: 0,
      wanderAngle: Math.random() * Math.PI * 2,
      walkTime: Math.random() * 10,
      hitFlash: 0,
      staggerTimer: 0,
      bleedTime: 0,
      bleedDps: 0,
      growlTimer: 2 + Math.random() * 8,
      armLost: false,
      legLost: false,
      headLost: false,
      screamed: false
    };
    model.userData.entity = zombie;
    if (type === 'bloater') {
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff8a1a', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.position.set(0, 1.15, 0.22);
      glow.userData.uxOwnedGeometry = true;
      model.add(glow);
      zombie.glowMesh = glow;
    }
    const alertIcon = new THREE.Sprite(this.alertMaterials.alert);
    alertIcon.scale.set(0.55, 0.55, 1);
    alertIcon.position.set(0, 2.18, 0);
    alertIcon.visible = false;
    model.add(alertIcon);
    zombie.alertIcon = alertIcon;
    this.zombies.push(zombie);
    if (this.spatialAudio) this.spatialAudio.attachZombie(model);
    return zombie;
  }

  startHorde(count = null) {
    if (this.hordeActive) return false;
    const nextWave = this.hordeWave + 1;
    const mult = this.hordeMultiplier || 1;
    const requested = count == null ? Math.min(48, Math.round((16 + nextWave * 5) * mult)) : Number(count);
    if (!Number.isFinite(requested)) return false;
    const size = Math.max(0, Math.min(48, Math.floor(requested)));
    if (size === 0) return false;
    this.hordeWave = nextWave;
    this.hordeActive = true;
    this.hordeQueue = size;
    this.hordeSpawnTimer = 0;
    if (this.onHordeStart) this.onHordeStart(size, this.hordeWave);
    return true;
  }

  spawnHordeZombie() {
    if (this.aliveCount >= this.maxHordeAlive) return null;
    let x = 0, z = 0, valid = false;
    for (let attempt = 0; attempt < 8; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 30 + Math.random() * 18;
      x = this.player.position.x + Math.cos(angle) * radius;
      z = this.player.position.z + Math.sin(angle) * radius;
      if (this.canStand(x, z)) { valid = true; break; }
    }
    if (!valid) return false;
    const type = this.hordeWave > 3 && Math.random() < 0.08 ? 'bloater'
      : this.hordeWave > 2 && Math.random() < 0.10 ? 'climber'
      : this.hordeWave > 2 && Math.random() < 0.18 ? 'brute'
      : Math.random() < 0.28 ? 'runner'
      : Math.random() < 0.2 ? 'spitter'
      : Math.random() < 0.1 ? 'screamer'
      : 'walker';
    const zombie = this.spawn(new THREE.Vector3(x, 0, z), type);
    if (!zombie) return null;
    zombie.inHorde = true;
    return true;
  }

  get hitMeshes() {
    // Caché corta: recorrer el modelo de cada zombie por perdigón congelaba.
    const now = performance.now();
    const alive = this.zombies.reduce((n, z) => n + (z.state !== 'dead' ? 1 : 0), 0);
    if (this._hitCache && now - this._hitCacheAt < 250 && this._hitCacheAlive === alive && this._hitCacheTotal === this.zombies.length) {
      return this._hitCache;
    }
    const meshes = [];
    for (const z of this.zombies) {
      if (z.state === 'dead') continue;
      z.model.traverse((child) => {
        if (child.isMesh) {
          child.userData.entity = z;
          meshes.push(child);
        }
      });
    }
    this._hitCache = meshes;
    this._hitCacheAt = now;
    this._hitCacheAlive = alive;
    this._hitCacheTotal = this.zombies.length;
    return meshes;
  }

  get aliveCount() {
    return this.zombies.filter((z) => z.state !== 'dead').length;
  }

  dismember(zombie, object, zone) {
    if (zone === 'limb_arm' && !zombie.armLost && object.parent) {
      object.parent.removeFromParent();
      zombie.armLost = true;
      return true;
    }
    if (zone === 'limb_leg' && !zombie.legLost && object.parent) {
      object.parent.removeFromParent();
      zombie.legLost = true;
      zombie.speed = zombie.baseSpeed * 0.48;
      return true;
    }
    return false;
  }

  kill(zombie, headshot = false, credit = true) {
    if (zombie.state === 'dead') return;
    zombie.state = 'dead';
    zombie.deadTimer = 0;
    zombie.headLost = headshot;
    if (headshot) zombie.model.userData.parts.head.visible = false;
    const credited = !(typeof window !== 'undefined' && window.__DH_TEST_NO_MAPS_MODES && credit === false);
    if (credited) this.kills++;
    if (this.audio && this.audio.zombieDeath) this.audio.zombieDeath();
    if (credited && this.game && this.game.skills) this.game.skills.onKill(headshot);
    if (this.game && this.game.status) this.game.status.onHurt(1);
    if (zombie.type === 'bloater' && !zombie.exploded) this.explodeBloater(zombie);
    if (zombie.config.screams && !zombie.screamed) {
      zombie.screamed = true;
      this.startHorde(8 + this.hordeWave * 2);
      if (this.onScream) this.onScream(zombie);
    }
  }

  explodeBloater(zombie) {
    zombie.exploded = true;
    if (zombie.glowMesh) zombie.glowMesh.visible = false;
    const pos = zombie.model.position;
    const R = 5.5;
    const gr = this.gameRef;
    const fx = gr ? (gr.effects || gr.fx || null) : null;
    const p3 = new THREE.Vector3(pos.x, pos.y + 1.1, pos.z);
    if (fx && fx.bloodBurst) { fx.bloodBurst(p3, true); fx.bloodBurst(p3.clone().add(new THREE.Vector3(0.3, 0.2, 0)), true); }
    if (this.audio && this.audio.crash) this.audio.crash(1.2);
    if (this.audio && this.audio.thunder) this.audio.thunder();
    // Daño al jugador según la cercanía
    const dp = Math.hypot(this.player.position.x - pos.x, this.player.position.z - pos.z);
    if (dp < R && this.player.alive !== false) {
      const k = 1 - dp / R;
      this.player.damage(Math.round(10 + 30 * k) * (gr && gr.damageMult ? gr.damageMult : 1), pos);
    }
    // Daño en cadena a otros infectados cercanos
    for (const other of this.zombies) {
      if (other === zombie || other.state === 'dead') continue;
      const d = Math.hypot(other.model.position.x - pos.x, other.model.position.z - pos.z);
      if (d < R) this.damage(other, Math.round(140 * (1 - d / R)) + 20, { stagger: 1.4, credit: false });
    }
    if (this.emitNoise) this.emitNoise(pos.clone(), 40, 3, 'explosion');
  }

  damage(zombie, amount, info = {}) {
    // Las réplicas son visuales: el invitado avisa al anfitrión y él aplica el daño real.
    if (this.networkReplica) {
      const replicaAmount = Number(amount);
      if (zombie && zombie.id && Number.isFinite(replicaAmount) && replicaAmount > 0) {
        zombie.hitFlash = 0.12;
        try { this.onReplicaHit?.(zombie, Math.min(4000, replicaAmount), info); } catch (e) { /* sin conexión */ }
      }
      return { killed: false, damage: 0, dismembered: false };
    }
    const damageAmount = Number(amount);
    if (!zombie || zombie.state === 'dead' || !Number.isFinite(damageAmount) || damageAmount <= 0) {
      return { killed: false, damage: 0, dismembered: false };
    }
    const healthBefore = Number(zombie.health);
    if (!Number.isFinite(healthBefore) || healthBefore <= 0) {
      return { killed: false, damage: 0, dismembered: false };
    }
    const actual = Math.min(healthBefore, damageAmount);
    zombie.health = Math.max(0, healthBefore - actual);
    zombie.hitFlash = 0.14;
    zombie.lastKnown = this.player.position.clone();
    zombie.alertness = 1;
    if (zombie.state !== 'chase' && zombie.state !== 'attack') this.setState(zombie, 'investigate');
    const staggerScale = zombie.type === 'brute' ? 0.35 : zombie.type === 'runner' ? 0.7 : 1;
    zombie.staggerTimer = Math.max(zombie.staggerTimer, (info.stagger || 0) * staggerScale);
    if (info.bleed > 0) {
      zombie.bleedDps = Math.max(zombie.bleedDps, info.bleed);
      zombie.bleedTime = Math.max(zombie.bleedTime, 3.4); zombie._bleedCredit = info.credit !== false;
    }

    let dismembered = false;
    if (info.object && zombie.health > 0 && zombie.health < zombie.maxHealth * 0.62) {
      dismembered = this.dismember(zombie, info.object, info.zone);
    }
    if (info.direction && zombie.health > 0) {
      const resist = zombie.type === 'brute' ? 0.35 : 1;
      zombie.model.position.addScaledVector(info.direction, Math.min(0.45, actual * 0.006) * resist);
    }

    const killed = zombie.health <= 0;
    if (killed) this.kill(zombie, info.zone === 'head', info.credit !== false);
    else if (this.onHurt) this.onHurt(zombie, { dismembered, zone: info.zone, damage: actual });
    return { killed, damage: actual, dismembered };
  }

  reset() {
    for (const zombie of this.zombies) {
      this.spatialAudio?.detachZombie(zombie.model);
      this.scene.remove(zombie.model);
    }
    this.zombies = [];
    for (const projectile of this.projectiles) {
      this.scene.remove(projectile.mesh);
      projectile.mesh.geometry?.dispose();
      const materials = Array.isArray(projectile.mesh.material) ? projectile.mesh.material : [projectile.mesh.material];
      for (const material of materials) material?.dispose();
    }
    this.projectiles = [];
    this.kills = 0;
    this.hordeTimer = 120;
    this.hordeActive = false;
    this.hordeQueue = 0;
    this.hordeSpawnTimer = 0;
    this.hordeWave = 0;
    this.hordeSpawnFailures = 0;
    this.spawnAll();
    if (this.spatialAudio) {
      for (const zombie of this.zombies) this.spatialAudio.attachZombie(zombie.model);
    }
  }

  groundAt(x, z, y) {
    let best = terrainH(x, z);
    for (const pl of this.platforms) {
      if (x >= pl.minX && x <= pl.maxX && z >= pl.minZ && z <= pl.maxZ) {
        if (pl.y <= y + 0.66 && pl.y > best) best = pl.y;
      }
    }
    return best;
  }

  _colliderGrid() {
    if (this._grid && this._gridRef === this.colliders && this._gridN === this.colliders.length) return this._grid;
    const cell = 16, grid = new Map();
    for (const box of this.colliders) {
      const x0 = Math.floor(box.min.x / cell), x1 = Math.floor(box.max.x / cell);
      const z0 = Math.floor(box.min.z / cell), z1 = Math.floor(box.max.z / cell);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx + ',' + gz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(box);
      }
    }
    this._grid = grid; this._gridRef = this.colliders; this._gridN = this.colliders.length;
    return grid;
  }

  canStand(x, z) {
    const near = this._colliderGrid().get(Math.floor(x / 16) + ',' + Math.floor(z / 16)) || [];
    for (const box of near) {
      if (box.min.y >= 1.2) continue;
      if (x + 0.35 > box.min.x && x - 0.35 < box.max.x && z + 0.35 > box.min.z && z - 0.35 < box.max.z) return false;
    }
    const limit = 950;
    return x > -limit && x < limit && z > -limit && z < limit;
  }

  fireAcid(zombie) {
    const from = zombie.model.position.clone();
    from.y = 1.35;
    const target = this.player.position.clone();
    target.y = 1.0;
    const velocity = target.sub(from).normalize().multiplyScalar(12);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#8dff3d' })
    );
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, velocity, life: 3.2, damage: 14 });
  }

  setState(zombie, state) {
    if (zombie.state === state || zombie.state === 'dead') return;
    const wasHunting = zombie.state === 'chase' || zombie.state === 'attack';
    zombie.state = state;
    if (state === 'chase' && !wasHunting && this.onDetect && this.player?.alive) {
      const d = zombie.model.position.distanceTo(this.player.position);
      this.onDetect(zombie, d);
      if (this.audio && d < 22 && this.audio.zombieNotice) this.audio.zombieNotice();
    }
    zombie.stateAge = 0;
    zombie.alertTimer = state === 'alert' ? 0.9 + Math.random() * 0.5 : 0;
    zombie.investigateTimer = state === 'investigate' ? 11 : 0;
    if (state === 'search') this.beginSearch(zombie);
    if (state === 'chase') {
      zombie.attackTimer = Math.min(zombie.attackTimer, 0.35);
      zombie.memoryTimer = zombie.config.memory;
    }
    zombie.alertIcon.visible = ['alert', 'investigate', 'search', 'chase', 'attack'].includes(state);
    zombie.alertIcon.material = state === 'chase' || state === 'attack'
      ? this.alertMaterials.chase
      : state === 'search' || state === 'investigate'
        ? this.alertMaterials.search
        : this.alertMaterials.alert;
  }

  beginSearch(zombie) {
    const center = zombie.lastKnown || this.player.position;
    zombie.searchPoints = [];
    for (let i = 0; i < 4; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.5 + Math.random() * 5.5;
      const x = center.x + Math.cos(angle) * radius;
      const z = center.z + Math.sin(angle) * radius;
      if (this.canStand(x, z)) zombie.searchPoints.push(new THREE.Vector3(x, 0, z));
    }
    if (!zombie.searchPoints.length) zombie.searchPoints.push(center.clone());
    zombie.searchIndex = 0;
    zombie.searchTimer = zombie.config.memory;
  }

  emitNoise(position, radius, priority = 1, type = 'noise', exclude = null) {
    this.lastNoise = { radius, priority, type, time: performance.now(), at: position.clone() };
    for (const zombie of this.zombies) {
      if (zombie.state === 'dead' || zombie === exclude) continue;
      const dx = position.x - zombie.model.position.x;
      const dz = position.z - zombie.model.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > radius) continue;
      const falloff = 1 - distance / radius;
      const gain = (0.22 + priority * 0.17) * falloff * zombie.config.hearing;
      zombie.alertness = Math.min(1, zombie.alertness + gain);
      const angle = Math.random() * Math.PI * 2;
      const error = 0.8 + falloff * 2.2;
      zombie.lastKnown = new THREE.Vector3(
        position.x + Math.cos(angle) * error,
        0,
        position.z + Math.sin(angle) * error
      );
      if (priority >= 3 || zombie.alertness >= 0.45) {
        if (zombie.state === 'idle' || zombie.state === 'return') this.setState(zombie, 'investigate');
        else if (zombie.state === 'alert' && priority >= 2) this.setState(zombie, 'investigate');
      } else if (zombie.state === 'idle' && zombie.alertness >= 0.18) {
        this.setState(zombie, 'alert');
      }
      if ((zombie.state === 'investigate' || zombie.state === 'search') && priority >= 3) {
        zombie.investigateTimer = Math.max(zombie.investigateTimer, 8);
      }
    }
  }

  setFlashlight(info) {
    this.flashlight = info && info.on ? info : null;
  }

  applyFlashlight(z, dt, distance) {
    const f = this.flashlight;
    if (!f || z.state === 'dead') return;
    const model = z.model;
    const tx = model.position.x - f.position.x;
    const ty = model.position.y + 1.0 - f.position.y;
    const tz = model.position.z - f.position.z;
    const dist3 = Math.hypot(tx, ty, tz);
    if (dist3 > f.range || dist3 < 0.5) return;
    const cos = (tx * f.direction.x + ty * f.direction.y + tz * f.direction.z) / dist3;
    if (cos < f.cosCone) return;
    const proximity = 1 - dist3 / f.range;
    const gain = dt * (0.35 + proximity * 0.9) * f.strength * z.config.hearing;
    z.alertness = Math.min(1, z.alertness + gain);
    z.lastKnown = this.player.position.clone();
    z.lightLured = true;
    if (z.state === 'idle' || z.state === 'return') {
      if (z.alertness >= 0.2) this.setState(z, 'alert');
    }
    if (z.state === 'alert' && z.alertness >= 0.45) this.setState(z, 'investigate');
    if (z.state === 'search') this.setState(z, 'investigate');
    if (z.alertness >= 0.95 && dist3 < 22 && z.state === 'investigate') this.setState(z, 'chase');
    if (z.state === 'investigate') z.investigateTimer = Math.max(z.investigateTimer, 6);
  }

  onFlashlightOff() {
    const dark = this.darkness ?? 0;
    if (dark < 0.15) return;
    const hide = 1 - 0.5 * dark;
    for (const z of this.zombies) {
      if (z.state === 'dead') continue;
      const dist = Math.hypot(z.model.position.x - this.player.position.x, z.model.position.z - this.player.position.z);
      if (z.lightLured && (z.state === 'alert' || z.state === 'investigate' || z.state === 'search')) {
        z.alertness *= 0.25;
        if (z.state === 'investigate') z.investigateTimer = Math.min(z.investigateTimer, 3);
        else if (z.state === 'alert') this.setState(z, 'return');
        else if (z.state === 'search') z.searchTimer = Math.min(z.searchTimer || 4, 4);
      } else if ((z.state === 'chase' || z.state === 'attack') && dist > 7 * (1 - 0.4 * dark) + 2 && dist > 38 * 0.6 * hide) {
        z.memoryTimer = Math.min(z.memoryTimer, 2.5);
      }
      z.lightLured = false;
    }
  }

  updateGlow(dt) {
    const f = this.flashlight;
    if (!f || !f.glowRadius) {
      this.glowTimer = 0;
      return;
    }
    this.glowTimer = (this.glowTimer || 0) - dt;
    if (this.glowTimer > 0) return;
    this.glowTimer = 0.5;
    const pp = f.playerPos;
    for (const z of this.zombies) {
      if (z.state === 'dead' || z.state === 'chase' || z.state === 'attack') continue;
      const dist = Math.hypot(z.model.position.x - pp.x, z.model.position.z - pp.z);
      if (dist > f.glowRadius) continue;
      if (f.isBlocked && f.isBlocked(z.model.position)) continue;
      const closeness = 1 - dist / f.glowRadius;
      z.alertness = Math.min(1, z.alertness + (0.12 + closeness * 0.35) * f.strength * z.config.hearing);
      const err = 1.5 + (1 - closeness) * 3;
      const a = Math.random() * Math.PI * 2;
      z.lastKnown = new THREE.Vector3(pp.x + Math.cos(a) * err, 0, pp.z + Math.sin(a) * err);
      z.lightLured = true;
      if ((z.state === 'idle' || z.state === 'return') && z.alertness >= 0.2) this.setState(z, 'alert');
      if ((z.state === 'alert' || z.state === 'search') && z.alertness >= 0.45) this.setState(z, 'investigate');
      if (z.state === 'investigate') z.investigateTimer = Math.max(z.investigateTimer, 7);
    }
  }

  canSeePlayer(zombie, distance) {
    const boost = this.flashlight ? 1 + 0.35 * this.flashlight.strength : 1;
    const sight = this.sightFactor ?? 1;
    const dark = this.flashlight ? 0 : (this.darkness ?? 0);
    const crouch = (this.player.crouchAmt || 0) * (this.flashlight ? 0.4 : 1);
    const hide = (1 - 0.5 * dark) * (1 - 0.55 * crouch);
    if (!this.player.alive || distance > (zombie.type === 'runner' ? 46 : 38) * boost * sight * hide) return false;
    if (distance < 7 * (0.6 + 0.4 * sight) * (1 - 0.4 * dark) * (1 - 0.5 * crouch)) return true;
    const fx = Math.sin(zombie.model.rotation.y);
    const fz = Math.cos(zombie.model.rotation.y);
    const dx = (this.player.position.x - zombie.model.position.x) / (distance || 1);
    const dz = (this.player.position.z - zombie.model.position.z) / (distance || 1);
    if (fx * dx + fz * dz <= 0.15) return false;
    // Muros y mallas esconden de verdad: sin linea de vista no te detectan
    return !this.segmentBlocked(zombie, distance);
  }

  segmentBlocked(zombie, distance) {
    const nowSeg = performance.now();
    if (zombie._segAt && nowSeg - zombie._segAt < 150) return zombie._segBlocked;
    zombie._segAt = nowSeg;
    const result = this._segmentBlockedNow(zombie, distance);
    zombie._segBlocked = result;
    return result;
  }

  _segmentBlockedNow(zombie, distance) {
    const o = zombie.model.position;
    const p = this.player.position;
    const from = new THREE.Vector3(o.x, o.y + 1.4, o.z);
    const to = new THREE.Vector3(p.x, p.y + 1.3, p.z);
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    for (const box of this.colliders) {
      if (box.max.x < Math.min(from.x, to.x) || box.min.x > Math.max(from.x, to.x)) continue;
      if (box.max.z < Math.min(from.z, to.z) || box.min.z > Math.max(from.z, to.z)) continue;
      let tmin = 0, tmax = 1, miss = false;
      for (const [axis, d] of [['x', dx], ['y', dy], ['z', dz]]) {
        if (Math.abs(d) < 1e-6) {
          if (from[axis] < box.min[axis] || from[axis] > box.max[axis]) { miss = true; break; }
          continue;
        }
        let t1 = (box.min[axis] - from[axis]) / d;
        let t2 = (box.max[axis] - from[axis]) / d;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) { miss = true; break; }
      }
      if (miss || tmax <= tmin) continue;
      if (box.containsPoint(from)) continue;
      if ((tmax - tmin) * distance > 0.35) return true;
    }
    return false;
  }

  moveToward(zombie, targetX, targetZ, speed, dt) {
    const position = zombie?.model?.position;
    if (!position || !Number.isFinite(targetX) || !Number.isFinite(targetZ)
      || !Number.isFinite(position.x) || !Number.isFinite(position.z)
      || !Number.isFinite(speed) || speed <= 0 || !Number.isFinite(dt) || dt <= 0) return Infinity;
    const dx = targetX - position.x;
    const dz = targetZ - position.z;
    const distance = Math.hypot(dx, dz);
    if (!Number.isFinite(distance)) return Infinity;
    if (distance < 0.05) return 0;
    const dirX = dx / distance;
    const dirZ = dz / distance;
    const step = speed * Math.min(dt, 0.05);
    const nx = zombie.model.position.x + dirX * step;
    const nz = zombie.model.position.z + dirZ * step;
    if (this.canStand(nx, zombie.model.position.z)) zombie.model.position.x = nx;
    else if (this.canStand(nx, zombie.model.position.z + dirZ * step)) zombie.model.position.x = nx;
    if (this.canStand(zombie.model.position.x, nz)) zombie.model.position.z = nz;
    else if (this.canStand(zombie.model.position.x + dirX * step, nz)) zombie.model.position.z = nz;
    zombie.model.rotation.y = Math.atan2(dirX, dirZ);
    const floor = this.groundAt(zombie.model.position.x, zombie.model.position.z, zombie.model.position.y);
    if (floor > zombie.model.position.y + 0.02 && floor - zombie.model.position.y <= 0.66) {
      zombie.model.position.y = floor;
    } else if (floor < zombie.model.position.y - 0.25) {
      zombie.model.position.y = Math.max(floor, zombie.model.position.y - 3.2 * dt);
    }
    return distance;
  }

  updateProjectiles(dt) {
    if (!Number.isFinite(dt) || dt <= 0 || !this.player?.position) return;
    const playerPosition = this.player.position;
    const playerValid = Number.isFinite(playerPosition.x)
      && Number.isFinite(playerPosition.y) && Number.isFinite(playerPosition.z);
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const valid = p?.mesh?.position && p.velocity
        && Number.isFinite(p.life)
        && Number.isFinite(p.damage) && p.damage > 0
        && Number.isFinite(p.velocity.x) && Number.isFinite(p.velocity.y)
        && Number.isFinite(p.velocity.z)
        && Number.isFinite(p.mesh.position.x)
        && Number.isFinite(p.mesh.position.y)
        && Number.isFinite(p.mesh.position.z);
      if (!valid) {
        if (p?.mesh) this.scene.remove(p.mesh);
        p?.mesh?.geometry?.dispose();
        const materials = Array.isArray(p?.mesh?.material) ? p.mesh.material : [p?.mesh?.material];
        for (const material of materials) material?.dispose();
        this.projectiles.splice(i, 1);
        continue;
      }
      p.life -= dt;
      p.velocity.y -= 4.2 * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      const dx = p.mesh.position.x - playerPosition.x;
      const dy = p.mesh.position.y - (playerPosition.y + 1.1);
      const dz = p.mesh.position.z - playerPosition.z;
      const hit = playerValid && Math.hypot(dx, dy, dz) < 0.85;
      if (hit && !this.player.inVehicle) this.player.damage(p.damage, p.mesh.position);
      if (hit || p.life <= 0 || p.mesh.position.y < 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry?.dispose();
        const materials = Array.isArray(p.mesh.material) ? p.mesh.material : [p.mesh.material];
        for (const material of materials) material?.dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  update(dt, audio) {
    this.audio = audio;
    if (this.paused || !Number.isFinite(dt) || dt <= 0) return; // evita avanzar sistemas con delta inválido
    dt = Math.min(dt, 0.05); // limita saltos de simulación al reanudar una pestaña o dispositivo lento
    if (this.networkReplica) {
      const blend = 1 - Math.exp(-14 * dt);
      for (const zombie of this.zombies) {
        const target = zombie.networkTarget;
        if (target) {
          zombie.model.position.lerp(target.position, blend);
          let yawDelta = target.yaw - zombie.model.rotation.y;
          while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
          while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
          zombie.model.rotation.y += yawDelta * blend;
        }
        this.animateZombie(zombie, dt);
      }
      return;
    }
    if (!this.hordeActive) {
      this.hordeTimer -= dt;
      if (this.hordeTimer <= 0) {
        this.startHorde();
        this.hordeTimer = 180;
      }
    } else {
      this.hordeSpawnTimer -= dt;
      if (this.hordeQueue > 0 && this.hordeSpawnTimer <= 0) {
        this.hordeSpawnTimer = 0.18; // Invasión rápida de horda
        const spawned = this.spawnHordeZombie();
        if (spawned === true) {
          this.hordeQueue--;
          this.hordeSpawnFailures = 0;
        } else if (spawned === false) {
          this.hordeSpawnFailures++;
          if (this.hordeSpawnFailures >= 16) {
            this.hordeQueue = 0;
            this.hordeSpawnFailures = 0;
          }
        }
      }
      if (this.hordeQueue <= 0 && !this.zombies.some((z) => z.inHorde && z.state !== 'dead')) {
        this.hordeActive = false;
        this.hordeTimer = this.endless ? 6 : 180;
        if (this.onHordeEnd) this.onHordeEnd(this.hordeWave);
      }
    }

    this.updateProjectiles(dt);
    this.updateGlow(dt);

    const frameDt = dt;
    for (const z of this.zombies) {
      dt = frameDt;
      const model = z.model;
      if (z.state === 'dead') {
        z.deadTimer += dt;
        z.alertIcon.visible = false;
        model.rotation.x = Math.min(Math.PI / 2, model.rotation.x + dt * 3.4);
        if (z.deadTimer > 1.3) model.position.y -= dt * 0.45;
        if (model.userData.uxEyes) model.userData.uxEyes.color.setRGB(0.02, 0, 0);
        continue;
      }
      // Zombies lejos (>45 m) y sin perseguir: IA 5 veces por segundo.
      // Se acumula el dt saltado para que al actualizar se muevan lo que
      // toca (antes avanzaban a 1/4 de velocidad por pensar 1 de 4 frames).
      if (z.state !== 'chase' && z.state !== 'attack') {
        const fdx = this.player.position.x - model.position.x;
        const fdz = this.player.position.z - model.position.z;
        if (fdx * fdx + fdz * fdz > 2025) {
          z._farAcc = (z._farAcc || 0) + frameDt;
          if (z._farAcc < 0.2) continue;
          dt = Math.min(z._farAcc, 0.35);
          z._farAcc = 0;
        } else {
          z._farAcc = 0;
        }
      } else {
        z._farAcc = 0;
      }
      if (z.bleedTime > 0) {
        const frameTime = Number.isFinite(dt) && dt > 0 ? dt : 0;
        const bleedDps = Number.isFinite(z.bleedDps) && z.bleedDps > 0 ? z.bleedDps : 0;
        z.bleedTime = Math.max(0, z.bleedTime - frameTime);
        if (bleedDps > 0 && Number.isFinite(z.health) && z.health > 0) {
          z.health = Math.max(0, z.health - bleedDps * frameTime);
        }
        if (z.health <= 0) {
          this.kill(z, false, z._bleedCredit !== false);
          continue;
        }
        if (z.bleedTime <= 0) z.bleedDps = 0;
      }
      if (z.hitFlash > 0) {
        z.hitFlash -= dt;
        const flash = z.hitFlash > 0 ? 0.2 : 0;
        const tm = model.userData.parts.torso.material;
        if (tm && tm.emissive) { tm.emissive.setRGB(flash, 0, 0); if ('emissiveIntensity' in tm) tm.emissiveIntensity = flash > 0 ? 0.6 : 0; }
      }

      if (z.glowMesh && z.glowMesh.visible) { const s = 1 + Math.sin(performance.now() * 0.008 + z.walkTime) * 0.25; z.glowMesh.scale.setScalar(s); }
      const eyes = model.userData.uxEyes;
      if (eyes) {
        const k = (z.state === 'chase' || z.state === 'attack') ? 1 : (z.state === 'idle' || z.state === 'return') ? 0.3 : 0.6;
        eyes.color.copy(model.userData.eyeBase).multiplyScalar(0.12 + 0.5 * k);
      }
      const dx = this.player.position.x - model.position.x;
      const dz = this.player.position.z - model.position.z;
      const distance = Math.hypot(dx, dz);
      this.applyFlashlight(z, dt, distance);
      const seePlayer = this.canSeePlayer(z, distance);

      if (seePlayer) {
        z.alertness = 1;
        z.lastKnown = this.player.position.clone();
        z.memoryTimer = z.config.memory;
        if (z.state !== 'chase' && z.state !== 'attack') this.setState(z, 'chase');
      } else {
        z.alertness = Math.max(0, z.alertness - dt * 0.035);
        z.cornered = false;
        if (z.state === 'chase' || z.state === 'attack') {
          const blocked = this.segmentBlocked(z, distance);
          const sharpTurn = this.player.turnedCorner && distance > 4;
          if (blocked) {
            z.cornered = true;
            const trail = this.player.trail;
            let behind = z.lastKnown;
            if (trail && trail.length) {
              const cutoff = performance.now() - 1400;
              for (const pt of trail) if (pt.t <= cutoff) behind = pt;
            }
            if (behind && distance > 5 && Math.hypot(behind.x - z.lastKnown.x, behind.z - z.lastKnown.z) > 2) z.lastKnown = new THREE.Vector3(behind.x, 0, behind.z);
            z.memoryTimer -= dt * (sharpTurn ? 4.5 : 2.2);
          } else {
            z.memoryTimer -= dt;
          }
          if (z.memoryTimer <= 0) this.setState(z, 'search');
        }
      }

      z.stateAge += dt;
      z.growlTimer -= dt;
      if (z.growlTimer <= 0 && (seePlayer || z.state === 'alert' || z.state === 'investigate')) {
        z.growlTimer = seePlayer ? 4 + Math.random() * 7 : 6 + Math.random() * 8;
        if (this.spatialAudio) this.spatialAudio.playZombieGrowl(z);
        else if (audio && distance < 22) { if (audio.zombieGrowlType) audio.zombieGrowlType(z.type); else audio.growl(); }
      }

      if (z.type === 'spitter' && seePlayer && (z.state === 'chase' || z.state === 'attack') && distance > 7 && distance < 24) {
        z.spitTimer -= dt;
        if (z.spitTimer <= 0) {
          z.spitTimer = 3.2 + Math.random() * 1.8;
          this.fireAcid(z);
          if (audio && distance < 24 && audio.zombieSpit) audio.zombieSpit();
        }
      }

      if (z.staggerTimer > 0) {
        z.staggerTimer -= dt;
        model.rotation.z = Math.sin(z.staggerTimer * 32) * 0.12;
        z.walkTime += dt * 2.2;
        this.updateAlertIcon(z);
        continue;
      }

      if (z.state === 'idle') {
        z.idleTimer -= dt;
        z.wanderAngle += (Math.random() - 0.5) * dt * 1.1;
        const step = z.baseSpeed * 0.18 * dt;
        if (this.canStand(model.position.x + Math.cos(z.wanderAngle) * step, model.position.z)) {
          model.position.x += Math.cos(z.wanderAngle) * step;
        }
        model.rotation.y = z.wanderAngle;
        if (z.idleTimer <= 0) {
          z.idleTimer = 3 + Math.random() * 7;
          z.wanderAngle += (Math.random() - 0.5) * 1.8;
        }
        if (z.alertness >= 0.2 && z.lastKnown) this.setState(z, 'alert');
      } else if (z.state === 'alert') {
        z.alertTimer -= dt;
        if (z.lastKnown) {
          const targetAngle = Math.atan2(z.lastKnown.x - model.position.x, z.lastKnown.z - model.position.z);
          const diff = Math.atan2(Math.sin(targetAngle - model.rotation.y), Math.cos(targetAngle - model.rotation.y));
          model.rotation.y += diff * Math.min(1, dt * 4.5);
        }
        if (z.alertTimer <= 0) this.setState(z, 'investigate');
      } else if (z.state === 'investigate') {
        z.investigateTimer -= dt;
        const target = z.lastKnown || this.player.position;
        const targetDistance = this.moveToward(z, target.x, target.z, z.speed * 0.66, dt);
        if (targetDistance < 1.5) this.setState(z, 'search');
        else if (z.investigateTimer <= 0 || z.alertness < 0.15) this.setState(z, 'search');
      } else if (z.state === 'search') {
        z.searchTimer -= dt;
        if (!z.searchPoints.length) this.beginSearch(z);
        const point = z.searchPoints[z.searchIndex] || z.lastKnown || z.home;
        const pointDistance = this.moveToward(z, point.x, point.z, z.speed * 0.38, dt);
        if (pointDistance < 1.15) {
          z.searchIndex++;
          if (z.searchIndex >= z.searchPoints.length) this.setState(z, 'return');
        }
        if (z.searchTimer <= 0) this.setState(z, 'return');
      } else if (z.state === 'chase') {
        if (distance > 1.85) {
          let speed = z.speed;
          if (z.type === 'runner' && distance < 15) speed *= 1.38; // Corredor más feroz
          if (z.cornered && z.lastKnown) speed *= 0.85;
          // IA DE FLANQUEO / ENCERRAMIENTO:
          // Desfase angular para que la horda rodee al jugador y no choquen entre sí en fila
          const flankAngle = (((z.flankSeed || 0) % 7) - 3) * 0.28;
          const pPos = this.player.position;
          const cosF = Math.cos(flankAngle), sinF = Math.sin(flankAngle);
          const relX = (z.cornered && z.lastKnown ? z.lastKnown.x : pPos.x) - model.position.x;
          const relZ = (z.cornered && z.lastKnown ? z.lastKnown.z : pPos.z) - model.position.z;
          const tx = model.position.x + (relX * cosF - relZ * sinF);
          const tz = model.position.z + (relX * sinF + relZ * cosF);
          let leapLift = 0;
          if (z.type === 'climber') {
            z.leapCd = (z.leapCd ?? (1.5 + Math.random() * 2)) - dt;
            if (z.leapT > 0) {
              z.leapT -= dt;
              const k = Math.min(1, Math.max(0, 1 - z.leapT / 0.55));
              leapLift = Math.sin(Math.PI * k) * 1.5;
              speed *= 3.4;
              if (z.leapT <= 0) z.leapCd = 3.2 + Math.random() * 2.2;
            } else if (z.leapCd <= 0 && distance > 3.5 && distance < 11) {
              z.leapT = 0.55; z.leapCd = 99;
              if (audio && audio.zombieGrowlType) audio.zombieGrowlType('runner');
            }
          }
          this.moveToward(z, tx, tz, speed, dt);
          if (z.type === 'climber') { model.position.y += leapLift - (z.liftApplied || 0); z.liftApplied = leapLift; }
        } else {
          this.setState(z, 'attack');
        }
      } else if (z.state === 'attack') {
        if (distance > 2.15 || !this.player.alive) {
          this.setState(z, seePlayer ? 'chase' : 'search');
        } else {
          z.attackTimer -= dt;
          if (z.attackTimer <= 0) {
            z.attackTimer = z.type === 'brute' ? 1.5 : 1.15;
            z.attackAnim = 0.34;
            this.player.damage(z.damage * (this.gameRef && this.gameRef.damageMult ? this.gameRef.damageMult : 1), model.position);
            if (z.type === 'climber' && this.gameRef && this.gameRef.drivingVehicle && Number.isFinite(this.gameRef.drivingVehicle.health)) {
              const v = this.gameRef.drivingVehicle;
              v.health = Math.max(0, v.health - 2.5);
            }
            if (audio && audio.zombieBite) audio.zombieBite();
          }
        }
      } else if (z.state === 'return') {
        const homeDistance = this.moveToward(z, z.home.x, z.home.z, z.speed * 0.42, dt);
        if (homeDistance < 1.5) {
          z.state = 'idle';
          z.idleTimer = 4 + Math.random() * 6;
          z.alertness = 0;
        }
      }

      this.updateAlertIcon(z);
      this.animateZombie(z, dt);
    }
    this.pruneDeadZombies();
  }

  pruneDeadZombies() {
    const corpseLifetime = 20;
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const zombie = this.zombies[i];
      if (zombie.state !== 'dead' || !Number.isFinite(zombie.deadTimer)
        || zombie.deadTimer < corpseLifetime) continue;
      this.spatialAudio?.detachZombie(zombie.model);
      this.scene.remove(zombie.model);
      if (zombie.alertIcon) zombie.model.remove(zombie.alertIcon);
      zombie.model.traverse((object) => {
        if (object.userData?.uxOwnedGeometry) object.geometry?.dispose();
        if (!object.isMesh || !object.material) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (material?.userData?.uxZombieOwned) material.dispose();
        }
      });
      zombie.model.userData.entity = null;
      this.zombies.splice(i, 1);
    }
  }

  animateZombie(zombie, dt) {
    const parts = zombie.model.userData.parts;
    const state = zombie.state;
    const t = zombie.walkTime;
    const speed = state === 'chase' ? 8.6 : state === 'attack' ? 3.2 : state === 'investigate' ? 5.0 : state === 'search' ? 3.1 : state === 'return' ? 2.8 : 1.7;
    zombie.walkTime += dt * speed;

    const stride = state === 'chase' ? 0.4 : state === 'investigate' ? 0.3 : state === 'search' ? 0.2 : state === 'attack' ? 0.08 : state === 'return' ? 0.24 : 0.11;
    const swing = Math.sin(t) * stride * (zombie.legLost ? 0.38 : 1);
    parts.legs[0].rotation.x = swing;
    parts.legs[1].rotation.x = -swing;
    // Postura: el modelo trae las caderas ligeramente echadas hacia atrás; se corrige con una ligera
    // inclinación hacia delante solo al correr y se queda recto en el resto de estados.
    if (parts.hips) {
      const lean = state === 'chase' ? 0.07 : state === 'attack' ? 0.04 : 0;
      const k = Math.min(1, dt * 8);
      parts.hips.rotation.x += (lean - parts.hips.rotation.x) * k;
      parts.hips.rotation.z += (0 - parts.hips.rotation.z) * k;
      if (parts.torso) { parts.torso.rotation.x += (0 - parts.torso.rotation.x) * k; parts.torso.rotation.z += (0 - parts.torso.rotation.z) * k; }
    }

    let leftArm = -0.95;
    let rightArm = -0.95;
    let leftSpread = 0;
    let rightSpread = 0;
    let headYaw = 0;
    let headTilt = Math.sin(t * 0.31) * 0.06;

    if (state === 'idle') {
      leftArm = -0.92 + Math.sin(t * 0.72) * 0.06;
      rightArm = -0.92 - Math.sin(t * 0.72) * 0.06;
      headYaw = Math.sin(t * 0.18) * 0.18;
    } else if (state === 'alert') {
      leftArm = -1.15 + Math.sin(t * 1.8) * 0.035;
      rightArm = -1.15 - Math.sin(t * 1.8) * 0.035;
      leftSpread = 0.08;
      rightSpread = -0.08;
      headYaw = Math.sin(t * 1.05) * 0.48;
      headTilt = 0.15 + Math.sin(t * 0.8) * 0.08;
    } else if (state === 'investigate') {
      leftArm = -1.34 + Math.sin(t * 0.75) * 0.055;
      rightArm = -1.34 - Math.sin(t * 0.75) * 0.055;
      headYaw = Math.sin(t * 0.42) * 0.12;
      headTilt = 0.06;
    } else if (state === 'search') {
      leftArm = -1.02 + Math.sin(t * 0.55) * 0.08;
      rightArm = -0.75 - Math.sin(t * 0.55) * 0.06;
      headYaw = Math.sin(t * 0.86) * 0.7;
      headTilt = Math.sin(t * 0.4) * 0.15;
    } else if (state === 'chase') {
      leftArm = -1.48 + Math.sin(t * 0.9) * 0.19;
      rightArm = -1.48 - Math.sin(t * 0.9) * 0.19;
      headYaw = Math.sin(t * 0.25) * 0.08;
      headTilt = -0.04;
    } else if (state === 'attack') {
      leftArm = -1.35 + Math.sin(t * 2.8) * 0.2;
      rightArm = -1.55 - Math.sin(t * 2.8) * 0.35;
      headTilt = -0.08;
    } else if (state === 'return') {
      leftArm = -0.88 + Math.sin(t * 0.5) * 0.05;
      rightArm = -0.66;
      headTilt = 0.12;
    }

    const ease = Math.min(1, dt * 10);
    parts.arms[0].rotation.x += (leftArm - parts.arms[0].rotation.x) * ease;
    if (!zombie.armLost) parts.arms[1].rotation.x += (rightArm - parts.arms[1].rotation.x) * ease;
    parts.arms[0].rotation.z += (leftSpread - parts.arms[0].rotation.z) * ease;
    if (!zombie.armLost) parts.arms[1].rotation.z += (rightSpread - parts.arms[1].rotation.z) * ease;

    if (zombie.attackAnim > 0) {
      zombie.attackAnim = Math.max(0, zombie.attackAnim - dt);
      const progress = 1 - zombie.attackAnim / 0.34;
      const swipe = Math.sin(progress * Math.PI);
      if (!zombie.armLost) {
        parts.arms[1].rotation.x = -0.55 - swipe * 1.95;
        parts.arms[1].rotation.z = -swipe * 0.46;
      }
      parts.arms[0].rotation.x = -1.1 + swipe * 0.35;
      parts.head.rotation.z = swipe * 0.12;
      zombie.model.rotation.z = swipe * 0.035;
    } else if (zombie.legLost) {
      zombie.model.rotation.z = 0.12;
    } else {
      zombie.model.rotation.z = 0;
    }

    parts.head.rotation.y += (headYaw - parts.head.rotation.y) * Math.min(1, dt * 6);
    parts.head.rotation.z += (headTilt - parts.head.rotation.z) * Math.min(1, dt * 6);

    const bob = state === 'alert' ? 0.006 + Math.sin(t * 2.1) * 0.004 : Math.abs(Math.sin(t)) * (state === 'chase' ? 0.038 : 0.021);
    zombie.model.position.y = terrainH(zombie.model.position.x, zombie.model.position.z) + bob;
    if (zombie.state !== 'dead' && zombie.model.rotation.x !== 0) zombie.model.rotation.x = 0; // de pie, sin inclinarse
  }

  updateAlertIcon(zombie) {
    const visible = ['alert', 'investigate', 'search', 'chase', 'attack'].includes(zombie.state);
    zombie.alertIcon.visible = visible;
    if (!visible) return;
    zombie.alertIcon.position.y = 2.18 + Math.sin(zombie.walkTime * 2.4) * 0.055;
    const pulse = 1 + Math.sin(zombie.walkTime * 3.1) * 0.035;
    zombie.alertIcon.scale.set(0.55 * pulse, 0.55 * pulse, 1);
    zombie.alertIcon.material = zombie.state === 'chase' || zombie.state === 'attack'
      ? this.alertMaterials.chase
      : zombie.state === 'search' || zombie.state === 'investigate'
        ? this.alertMaterials.search
        : this.alertMaterials.alert;
  }
}
