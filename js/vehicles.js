// CLONE XIT - Gestor de vehículos: 21 modelos, suspensión por rueda, colisiones, daño, fuego y explosión
import { potholeHit } from './world-props.js';
import { terrainH, activeMap } from './terrain.js';
import * as THREE from 'three';
import { SuspensionBody, CarDynamics } from './vehicle-physics.js';
import { CAR_SPECS, buildCar, disposeCar } from './car-models.js';
import { addRealism } from './realism.js';

const ORIGINALS = [
  { spec: 'interceptor', name: 'Interceptor GT', type: 'Deportivo', color: '#7a2f27', x: 5.5, z: 6, heading: 0.1 },
  { spec: 'ranger', name: 'Ranger 4×4', type: 'Pickup', color: '#4b5b4c', x: -5.5, z: -38, heading: Math.PI },
  { spec: 'urban', name: 'Urban Sedan', type: 'Sedán', color: '#384452', x: 4.8, z: 66, heading: 0.02 },
  { spec: 'medic', name: 'Medic 07', type: 'Ambulancia', color: '#d4d7cc', x: -4.8, z: -112, heading: Math.PI },
  { spec: 'cargo', name: 'Cargo Van', type: 'Furgoneta', color: '#5b5141', x: 164.8, z: 20, heading: 0 },
  { spec: 'patrol', name: 'Patrol Unit', type: 'Policial', color: '#2e3531', x: -164.8, z: 48, heading: Math.PI }
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _v = new THREE.Vector3();

export class VehicleManager {
  constructor(scene, colliders, player, spatial, game = null) {
    this.scene = scene;
    this.colliders = colliders;
    this.player = player;
    this.spatial = spatial;
    this.game = game;
    this.vehicles = [];
    this.active = null;
    this.nearest = null;
    this.collisionCooldown = 0;
    this.taken = new Set();
    this.streamLimit = 36;
    this._visTimer = 0;
    this._cullTimer = 0;
    for (const o of ORIGINALS) {
      const v = this._create(o.spec, o.x, o.z, o.heading, o.color, { name: o.name, type: o.type, persistent: true });
      v.sound = spatial.attachVehicleEngine(v.group);
    }
  }

  get fx() { return this.game && this.game.fx; }
  get platforms() { return (this.game && this.game.world && this.game.world.platforms) || []; }

  // -------------------------------------------------------------------- creación
  _create(specId, x, z, heading, color, opts = {}) {
    const spec = CAR_SPECS[specId] || CAR_SPECS.urban;
    const group = addRealism(buildCar(spec.id, color || spec.colors[0]), 0.4);
    group.position.set(x, 0, z);
    group.rotation.y = heading;
    this.scene.add(group);
    const susp = new SuspensionBody({
      wheelRadius: spec.R, wheels: spec.wheels, restLen: 0.26 + spec.R * 0.16,
      freq: spec.mass > 5000 ? 1.25 : spec.mass > 2000 ? 1.4 : spec.maxSpeed > 26 ? 1.8 : 1.55,
      ry2: Math.pow(spec.L * 0.3, 2), rx2: Math.pow(spec.w * 0.4, 2)
    });
    const dyn = new CarDynamics({ accel: spec.accel, brake: spec.brake, maxSpeed: spec.maxSpeed, grip: spec.grip, wheelBase: spec.wb, maxSteer: spec.maxSteer, mass: spec.mass });
    dyn.heading = heading;
    const r = Math.min(spec.w * 0.47, 1.25);
    const n = Math.max(2, Math.round(spec.L / (r * 1.5)));
    const circles = [];
    for (let i = 0; i < n; i++) circles.push(-(spec.L / 2 - r) + i * ((spec.L - 2 * r) / (n - 1)));
    const v = {
      data: { name: opts.name || spec.name, type: opts.type || spec.type, color: color || spec.colors[0] },
      spec, group, heading, speed: 0,
      fuel: 55 + Math.random() * 40, health: 100, maxHealth: 100, active: false, sound: null,
      wheels: group.userData.wheels, frontWheels: group.userData.frontWheels, wheelInfo: group.userData.wheelInfo,
      dyn, susp, radius: r, circles, awake: true, persistent: !!opts.persistent, cellKey: opts.cellKey || null, idx: opts.idx ?? -1,
      used: false, burning: false, exploded: false, fireTimer: 0, steerVis: 0, smoke: null, flame: null, impactCd: 0, sleepTimer: 0
    };
    this.vehicles.push(v);
    if (activeMap() === 'costa-ceniza') v.susp.ride = terrainH(group.position.x, group.position.z);
    this._applyPose(v, 0);
    return v;
  }

  spawnStreamed(cellKey, idx, specId, x, z, heading, color) {
    const key = cellKey + ':' + idx;
    if (this.taken.has(key)) return null;
    if (this.vehicles.some((v) => v.cellKey === cellKey && v.idx === idx)) return null;
    const streamed = this.vehicles.filter((v) => !v.persistent);
    if (streamed.length >= this.streamLimit) {
      const p = this.player.position;
      let far = null, fd = 0;
      for (const v of streamed) {
        if (v.active || v.used) continue;
        const d = Math.hypot(v.group.position.x - p.x, v.group.position.z - p.z);
        if (d > fd) { fd = d; far = v; }
      }
      if (!far || fd < 120) return null;
      this._remove(far);
    }
    return this._create(specId, x, z, heading, color, { cellKey, idx });
  }

  despawnCell(cellKey) {
    for (const v of this.vehicles.slice()) {
      if (v.cellKey === cellKey && !v.used && !v.active) this._remove(v);
    }
  }

  _remove(v) {
    if (v === this.active) return;
    this.scene.remove(v.group);
    disposeCar(v.group);
    if (v.sound && this.spatial.detachVehicleEngine) this.spatial.detachVehicleEngine(v.sound);
    if (this.fx) this.fx.removeByOwner(v);
    if (v.wreckBox) {
      const i = this.colliders.indexOf(v.wreckBox);
      if (i !== -1) this.colliders.splice(i, 1);
    }
    const i = this.vehicles.indexOf(v);
    if (i !== -1) this.vehicles.splice(i, 1);
  }

  attachAudio() {
    for (const v of this.vehicles) if (v.persistent && !v.sound) v.sound = this.spatial.attachVehicleEngine(v.group);
  }

  // -------------------------------------------------------------------- guardado
  exportData() {
    return this.vehicles.filter((v) => v.persistent).map((v) => ({
      x: v.group.position.x, z: v.group.position.z, heading: v.heading, fuel: v.fuel, health: v.health
    }));
  }

  importData(data) {
    if (!Array.isArray(data)) return;
    const originals = this.vehicles.filter((v) => v.persistent);
    data.forEach((saved, index) => {
      const v = originals[index];
      if (!v || !saved || typeof saved !== 'object') return;
      // Los guardados antiguos o parcialmente dañados no deben teletransportar
      // vehículos al origen ni vaciar combustible/vida por campos ausentes.
      const x = Number(saved.x);
      const z = Number(saved.z);
      const heading = Number(saved.heading);
      const fuel = Number(saved.fuel);
      const health = Number(saved.health);
      if (Number.isFinite(x) && Number.isFinite(z)) {
        v.group.position.set(x, 0, z);
      }
      if (Number.isFinite(heading)) v.heading = heading;
      v.dyn.heading = v.heading;
      v.dyn.vx = 0; v.dyn.vz = 0; v.dyn.yaw = 0;
      if (Number.isFinite(fuel)) v.fuel = clamp(fuel, 0, 100);
      if (Number.isFinite(health)) v.health = clamp(health, 0, 100);
      v.speed = 0;
      if (activeMap() === 'costa-ceniza') v.susp.ride = terrainH(v.group.position.x, v.group.position.z);
      this._applyPose(v, 0);
    });
  }

  // -------------------------------------------------------------------- entrada y salida
  updateNearby(playerPosition) {
    if (this.active) { this.nearest = null; return; }
    let best = Infinity, nearest = null;
    for (const v of this.vehicles) {
      if (v.exploded) continue;
      const d = Math.hypot(v.group.position.x - playerPosition.x, v.group.position.z - playerPosition.z);
      const reach = 3.4 + v.spec.L * 0.2;
      if (d < reach && d < best) { best = d; nearest = v; }
    }
    this.nearest = nearest;
  }

  enterNearest() {
    if (!this.nearest || this.active) return false;
    const v = this.nearest;
    if (!v.sound) v.sound = this.spatial.attachVehicleEngine(v.group);
    this.active = v;
    v.active = true;
    v.used = true;
    v.awake = true;
    if (v.cellKey) this.taken.add(v.cellKey + ':' + v.idx);
    this.player.inVehicle = true;
    this.player.group.visible = false;
    this.player.position.copy(v.group.position);
    if (v.sound) this.spatial.startVehicleEngine(v.sound);
    return true;
  }

  exitActive() {
    if (!this.active) return false;
    const v = this.active;
    const h = v.heading;
    const fwd = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
    const left = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h));
    const base = Math.max(v.spec.L, v.spec.w) * 0.5 + 1.5;
    const candidates = [
      v.group.position.clone().addScaledVector(fwd, v.spec.L / 2 + 1.6),
      v.group.position.clone().addScaledVector(left, v.spec.w / 2 + 1.2),
      v.group.position.clone().addScaledVector(left, -(v.spec.w / 2 + 1.2)),
      v.group.position.clone().addScaledVector(fwd, -(v.spec.L / 2 + 1.4))
    ];
    // En garajes estrechos, busca una salida libre alrededor del vehículo.
    for (const radius of [base, base + 2.5, base + 5]) {
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        candidates.push(v.group.position.clone().add(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius)));
      }
    }
    const safe = candidates.find(c => Math.abs(c.x) < 955 && Math.abs(c.z) < 955 && this.player.canMoveTo(c.x, c.z));
    // Salida de emergencia: no dejar al jugador oculto dentro del coche si todo está bloqueado.
    const exit = safe || candidates[4] || v.group.position.clone().addScaledVector(left, base);
    v.active = false;
    v.awake = true;
    if (v.sound) this.spatial.stopVehicleEngine(v.sound);
    this.player.position.set(exit.x, terrainH(exit.x, exit.z), exit.z);
    this.player.group.position.copy(this.player.position);
    this.player.group.visible = true;
    this.player.inVehicle = false;
    this.active = null;
    this.nearest = null;
    return true;
  }

  // -------------------------------------------------------------------- entorno cercano
  _gather(v, margin = 2.5) {
    const px = v.group.position.x, pz = v.group.position.z;
    const now = performance.now();
    const cache = v._gatherCache;
    if (cache && now - cache.at < 120 && Math.hypot(px - cache.x, pz - cache.z) < 1.5 && cache.n === this.colliders.length) {
      return cache.result;
    }
    const R = v.spec.L / 2 + margin;
    const walls = [], bumps = [], plats = [];
    for (const b of this.colliders) {
      if (b.max.x < px - R || b.min.x > px + R || b.max.z < pz - R || b.min.z > pz + R) continue;
      if (b.max.y <= 0.45 && b.min.y <= 0.05) bumps.push(b);
      else if (b.min.y < 3.0) walls.push(b);
    }
    for (const p of this.platforms) {
      if (p.maxX < px - R || p.minX > px + R || p.maxZ < pz - R || p.minZ > pz + R) continue;
      plats.push(p);
    }
    const result = { walls, bumps, plats };
    v._gatherCache = { at: now, x: px, z: pz, n: this.colliders.length, result };
    return result;
  }

  _groundFn(v, near) {
    const limit = v.group.position.y + 0.65;
    return (x, z) => {
      let h = terrainH(x, z);
      for (const b of near.bumps) if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.max.y > h) h = b.max.y;
      for (const p of near.plats) if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ && p.y <= limit && p.y > h) h = p.y;
      return h;
    };
  }

  // -------------------------------------------------------------------- colisiones
  _resolveStatic(v, near) {
    const d = v.dyn;
    const sh = Math.sin(d.heading), ch = Math.cos(d.heading);
    const r = v.radius;
    const px0 = v.group.position.x, pz0 = v.group.position.z;
    let px = px0, pz = pz0, impact = 0;
    const ride = v.group.position.y;
    for (const off of v.circles) {
      for (const b of near.walls) {
        if (b.max.y <= ride + 0.45) continue;
        const cx = px + sh * off, cz = pz + ch * off;
        const qx = clamp(cx, b.min.x, b.max.x), qz = clamp(cz, b.min.z, b.max.z);
        let dx = cx - qx, dz = cz - qz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        let nx, nz, pen;
        if (d2 > 1e-6) { const dd = Math.sqrt(d2); nx = dx / dd; nz = dz / dd; pen = r - dd; }
        else {
          const l = cx - b.min.x, rr = b.max.x - cx, u = cz - b.min.z, dn = b.max.z - cz;
          const m = Math.min(l, rr, u, dn);
          if (m === l) { nx = -1; nz = 0; } else if (m === rr) { nx = 1; nz = 0; } else if (m === u) { nx = 0; nz = -1; } else { nx = 0; nz = 1; }
          pen = r + m;
        }
        px += nx * pen; pz += nz * pen;
        const vn = d.vx * nx + d.vz * nz;
        if (vn < 0) {
          d.vx -= (1 + 0.22) * vn * nx;
          d.vz -= (1 + 0.22) * vn * nz;
          impact = Math.max(impact, -vn);
          const side = nx * ch - nz * sh;
          d.yaw += side * off * -vn * 0.045;
        }
      }
    }
    v.group.position.x = px;
    v.group.position.z = pz;
    return impact;
  }

  _hurtVehicle(v, impact) {
    if (impact < 3.2 || v.impactCd > 0 || v.exploded) return;
    v.impactCd = 0.45;
    const dmg = (impact - 3.2) * 4.2 * (v.spec.mass > 4000 ? 0.55 : 1);
    v.health = Math.max(0, v.health - dmg);
    if (this.game && v.active) {
      this.game.shakeTime = Math.max(this.game.shakeTime || 0, Math.min(0.5, impact * 0.04));
      if (this.game.urban && this.game.urban.sfx) this.game.urban.sfx('thud');
      if (v.active && this.game.audio && this.game.audio.crash) this.game.audio.crash(impact / 9);
    }
    if (this.game && this.game.zombies && this.game.zombies.emitNoise) this.game.zombies.emitNoise(v.group.position.clone(), 28 + impact * 2, 3, 'vehicle');
    v.susp.vy += Math.min(1.5, impact * 0.12);
    v.awake = true;
  }

  _vehicleVsVehicle(a) {
    for (const b of this.vehicles) {
      if (b === a || b.exploded) continue;
      const dx = b.group.position.x - a.group.position.x, dz = b.group.position.z - a.group.position.z;
      const reach = (a.spec.L + b.spec.L) / 2 + 0.5;
      if (dx * dx + dz * dz > reach * reach) continue;
      const sa = Math.sin(a.dyn.heading), ca = Math.cos(a.dyn.heading);
      const sb = Math.sin(b.dyn.heading), cb = Math.cos(b.dyn.heading);
      let pushed = false;
      for (const oa of a.circles) {
        for (const ob of b.circles) {
          const ax = a.group.position.x + sa * oa, az = a.group.position.z + ca * oa;
          const bx = b.group.position.x + sb * ob, bz = b.group.position.z + cb * ob;
          let ex = bx - ax, ez = bz - az;
          const dist = Math.hypot(ex, ez) || 1e-4;
          const min = a.radius + b.radius;
          if (dist >= min) continue;
          ex /= dist; ez /= dist;
          const pen = min - dist;
          const ma = a.spec.mass, mb = b.spec.mass;
          const wa = mb / (ma + mb), wb = ma / (ma + mb);
          a.group.position.x -= ex * pen * wa; a.group.position.z -= ez * pen * wa;
          b.group.position.x += ex * pen * wb; b.group.position.z += ez * pen * wb;
          const rel = (b.dyn.vx - a.dyn.vx) * ex + (b.dyn.vz - a.dyn.vz) * ez;
          if (rel < 0) {
            const j = -(1.25) * rel / (1 / ma + 1 / mb);
            a.dyn.vx -= (j / ma) * ex; a.dyn.vz -= (j / ma) * ez;
            b.dyn.vx += (j / mb) * ex; b.dyn.vz += (j / mb) * ez;
            const imp = -rel;
            this._hurtVehicle(a, imp * (mb / (ma + mb)) * 1.6);
            this._hurtVehicle(b, imp * (ma / (ma + mb)) * 1.6);
            b.dyn.yaw += (ex * cb - ez * sb) * ob * imp * 0.01;
            pushed = true;
          }
          b.awake = true;
        }
      }
      if (pushed) a.awake = true;
    }
  }

  _runOverZombies(v) {
    const zm = this.game && this.game.zombies;
    if (!zm || !zm.zombies) return;
    const speed = Math.abs(v.dyn.forwardSpeed);
    if (speed < 2.2) return;
    const sh = Math.sin(v.dyn.heading), ch = Math.cos(v.dyn.heading);
    for (const z of zm.zombies) {
      if (z.state === 'dead') continue;
      const zx = z.model.position.x, zz = z.model.position.z;
      if (Math.abs(zx - v.group.position.x) > v.spec.L || Math.abs(zz - v.group.position.z) > v.spec.L) continue;
      for (const off of v.circles) {
        const cx = v.group.position.x + sh * off, cz = v.group.position.z + ch * off;
        if (Math.hypot(zx - cx, zz - cz) < v.radius + 0.45) {
          // DAÑO CINÉTICO MEJORADO: mayor velocidad = mayor impacto y derribo
          const kineticDmg = speed * 18 + 24;
          zm.damage(z, kineticDmg, { stagger: 2.2, bleed: 4 });
          const knockFactor = Math.min(1.4, speed * 0.08);
          z.model.position.x += sh * knockFactor * Math.sign(v.dyn.forwardSpeed);
          z.model.position.z += ch * knockFactor * Math.sign(v.dyn.forwardSpeed);
          z.model.rotation.x += 0.4; // inclinación por golpe
          // La camioneta ya no pierde toda la inercia instantánea con zombis normales
          const slowDown = (z.type === 'brute') ? 0.94 : 0.988;
          v.dyn.vx *= slowDown; v.dyn.vz *= slowDown;
          if (v.active) v.health = Math.max(0, v.health - (z.type === 'brute' ? 1.2 : 0.35));
          break;
        }
      }
    }
  }

  // -------------------------------------------------------------------- pose visual
  // Vuelco: a gran velocidad, un giro brusco puede hacer rodar el vehículo (los camiones y buses vuelcan antes)
  _rollover(v, dt, steerInput) {
    const g = this.game;
    v.rollCd = Math.max(0, (v.rollCd || 0) - dt);
    const f = v.dyn.forwardSpeed;
    if (v.rollState) {
      const r = v.rollState;
      r.t += dt;
      const damp = Math.exp(-0.9 * dt);
      v.dyn.vx *= damp; v.dyn.vz *= damp;
      if (r.t >= r.dur) {
        v.rollState = null;
        v.rollCd = 3;
        v.rollCharge = 0;
        v.dyn.vx *= 0.3; v.dyn.vz *= 0.3; v.dyn.yaw = 0;
        v.health = Math.max(0, v.health - (22 + r.speed * 1.2));
        if (g && g.player && g.player.damage) g.player.damage(Math.round(8 + r.speed * 0.7), v.group.position.clone());
        if (g) {
          g.shakeTime = Math.max(g.shakeTime || 0, 0.6);
          if (g.urban && g.urban.sfx) g.urban.sfx('thud');
          if (g.zombies && g.zombies.emitNoise) g.zombies.emitNoise(v.group.position.clone(), 55, 3, 'vehicle');
        }
        v.awake = true;
        // muchas vueltas seguidas: el vehículo se incendia y explota
        v.rollTurns = ((v.rollTurnsT || 0) > 0 ? (v.rollTurns || 0) : 0) + r.turns;
        v.rollTurnsT = 14;
        if (v.rollTurns >= 3 && !v.burning && !v.exploded) {
          v.health = 0;
          v.burning = true;
          v.fireTimer = 3.0;
          v.fuse = true;
          if (g && g.depth3 && g.depth3.showToast) g.depth3.showToast('¡El vehículo está en llamas! ¡Aléjate!', 3000);
          if (v.active && g) {
            const p = this.player;
            g.exitVehicle();
            if (p.damage) { p.hurtCooldown = 0; p.damage(18, v.group.position.clone()); }
          }
        }
      }
      return;
    }
    v.rollTurnsT = Math.max(0, (v.rollTurnsT || 0) - dt);
    const tall = v.spec.mass > 4000;
    const lat = Math.abs(v.dyn.yaw * f);
    const hard = v.rollCd <= 0 && Math.abs(steerInput) > 0.6 && Math.abs(f) > (tall ? 9 : 17) && lat > (tall ? 12 : 38);
    v.rollCharge = hard ? (v.rollCharge || 0) + dt : Math.max(0, (v.rollCharge || 0) - dt * 2);
    const sign = Math.sign(v.dyn.yaw) || 1;
    const leanTarget = hard ? 0.2 * sign : 0;
    v.lean = (v.lean || 0) + (leanTarget - (v.lean || 0)) * Math.min(1, dt * 8);
    if (v.rollCharge > 0.2) {
      const turns = Math.abs(f) > 24 ? 2 : 1;
      v.rollState = { t: 0, dur: 1.1 + turns * 0.45, dir: sign, turns, speed: Math.abs(f) };
      if (g && g.depth3 && g.depth3.showToast) g.depth3.showToast('¡EL VEHÍCULO VUELCA!', 2200);
      if (g) g.shakeTime = Math.max(g.shakeTime || 0, 0.5);
    }
  }

  _applyRoll(v) {
    const grp = v.group;
    const r = v.rollState;
    if (r) {
      const k = Math.min(1, r.t / r.dur);
      const ease = k * k * (3 - 2 * k);
      grp.rotation.z = v.susp.roll + r.dir * r.turns * Math.PI * 2 * ease;
      grp.rotation.x = -v.susp.pitch + Math.sin(k * Math.PI * 2) * 0.12;
      grp.position.y = v.susp.ride + Math.sin(Math.PI * k) * (0.7 + Math.min(1.2, r.speed * 0.04));
    } else if (v.lean) {
      grp.rotation.z = v.susp.roll + v.lean;
    }
  }

  _applyPose(v, dt) {
    const g = v.group;
    const s = v.susp;
    g.position.y = s.ride;
    g.rotation.set(-s.pitch, v.heading, s.roll);
    const info = v.wheelInfo;
    const spin = v.dyn.forwardSpeed / v.spec.R;
    for (let i = 0; i < info.length; i++) {
      const w = info[i];
      const sw = s.wheels[i];
      w.pivot.position.y = sw ? sw.visualY : v.spec.R;
      w.spin.rotation.x += spin * dt;
      if (w.front) w.pivot.rotation.y = v.steerVis;
    }
    const ud = g.userData;
    if (ud.steer) ud.steer.rotation.z = -v.steerVis * 3.2;
    if (ud.needle) ud.needle.rotation.z = -Math.min(2.4, Math.abs(v.dyn.forwardSpeed) / Math.max(10, v.spec.maxSpeed) * 2.4);
  }

  // -------------------------------------------------------------------- fuego, humo y explosión
  _damageFx(v, dt) {
    const fx = this.fx;
    if (!fx || v.exploded) return;
    const g = v.group.position;
    const h = v.heading;
    const hx = g.x + Math.sin(h) * (v.spec.L / 2 - 0.9), hz = g.z + Math.cos(h) * (v.spec.L / 2 - 0.9);
    if (v.health < 38 && !v.smoke) v.smoke = fx.addEmitter({ x: hx, y: 1.0, z: hz, type: 'smoke', intensity: 1, radius: 0.4, owner: v, height: 0.2 });
    if (v.smoke) { v.smoke.x = hx; v.smoke.z = hz; v.smoke.intensity = v.health < 18 ? 2 : 1; }
    if (v.health < 14 && !v.flame) v.flame = fx.addEmitter({ x: hx, y: 0.9, z: hz, type: 'fire', intensity: 0.8, radius: 0.35, owner: v, height: 0.6, hurt: false });
    if (v.flame) { v.flame.x = hx; v.flame.z = hz; }
    if (v.health <= 0 && !v.burning) {
      v.burning = true;
      v.fireTimer = 3.2 + Math.random() * 1.5;
      if (v.active && this.game) {
        const p = this.player;
        this.game.exitVehicle();
        if (p.damage) { p.hurtCooldown = 0; p.damage(18, v.group.position.clone()); }
      }
    }
    if (v.burning && !v.exploded) {
      v.fireTimer -= dt;
      // cuenta regresiva sonora: 3, 2, 1 (solo si estás cerca)
      if (v.fuse && this.game && this.game.audio) {
        const sec = Math.ceil(v.fireTimer);
        if (sec !== v.fuseBeep && sec >= 1 && sec <= 3) {
          v.fuseBeep = sec;
          const near = Math.hypot(v.group.position.x - this.player.position.x, v.group.position.z - this.player.position.z) < 60;
          if (near) this.game.audio.countdownBeep(false);
        }
        if (v.fireTimer <= 0 && !v.fuseFinal) { v.fuseFinal = true; this.game.audio.countdownBeep(true); }
      }
      if (v.fireTimer <= 0) this._explode(v);
    }
  }

  _explode(v) {
    const fx = this.fx;
    v.exploded = true;
    v.burning = false;
    v.awake = true;
    const g = v.group.position;
    if (fx) {
      fx.explosion(g.x, 0.6, g.z, v.spec.mass > 4000 ? 1.8 : 1.2);
      fx.removeByOwner(v);
      v.flame = fx.addEmitter({ x: g.x, y: 0.5, z: g.z, type: 'fire', intensity: 1.2, radius: 0.9, owner: v, height: 0.9, life: 90 });
      v.smoke = fx.addEmitter({ x: g.x, y: 1.2, z: g.z, type: 'column', intensity: 0.7, owner: v, life: 240 });
    }
    // chatarra calcinada: pintura negra, cristales fuera, saltan las ruedas
    const ud = v.group.userData;
    if (ud.paint) { ud.paint.color.set('#15130f'); ud.paint.metalness = 0.15; ud.paint.roughness = 0.97; }
    v.group.traverse((o) => { if (o.material && o.material.transparent && o.material.opacity < 0.7) o.visible = false; });
    v.susp.vy += 4.2;
    v.susp.pitchRate += (Math.random() - 0.5) * 2.2;
    v.susp.rollRate += (Math.random() - 0.5) * 2.6;
    v.dyn.vx *= 0.2; v.dyn.vz *= 0.2;
    v.data.name += ' (siniestrado)';
    // el casco carbonizado es un obstáculo sólido
    const sp = v.spec;
    const box = new THREE.Box3(new THREE.Vector3(g.x - sp.w / 2, 0, g.z - sp.w / 2), new THREE.Vector3(g.x + sp.w / 2, 1.6, g.z + sp.w / 2));
    if (sp.L > 5) { box.min.set(g.x - sp.L / 2 * Math.abs(Math.sin(v.heading)) - sp.w / 2 * Math.abs(Math.cos(v.heading)), 0, g.z - sp.L / 2 * Math.abs(Math.cos(v.heading)) - sp.w / 2 * Math.abs(Math.sin(v.heading))); box.max.set(g.x + sp.L / 2 * Math.abs(Math.sin(v.heading)) + sp.w / 2 * Math.abs(Math.cos(v.heading)), 1.8, g.z + sp.L / 2 * Math.abs(Math.cos(v.heading)) + sp.w / 2 * Math.abs(Math.sin(v.heading))); }
    this.colliders.push(box);
    v.wreckBox = box;
    v.used = true;
    if (v.cellKey) this.taken.add(v.cellKey + ':' + v.idx);
    if (this.nearest === v) this.nearest = null;
  }

  // -------------------------------------------------------------------- actualización
  updateActive(dt, input) {
    const v = this.active;
    if (!v) return;
    dt = Math.min(dt, 0.05);
    v.impactCd = Math.max(0, v.impactCd - dt);
    const move = input.getMove();
    const throttle = move.y;
    const steerInput = -move.x;
    const handbrake = !!input.actions.jump;
    const powered = v.fuel > 0 && !v.exploded;
    // Turbo: se gasta mientras se usa y se recarga solo; si se vacía, hay que esperar a tener 25 %
    if (v.turbo === undefined) { v.turbo = 100; v.turboLock = false; }
    const wantTurbo = !!(input.carControls && input.carControls.turbo) || (input.keys && input.keys.has('ShiftLeft'));
    const boosting = wantTurbo && !v.turboLock && v.turbo > 0 && powered && throttle > 0.05;
    if (boosting) { v.turbo = Math.max(0, v.turbo - 34 * dt); if (v.turbo <= 0) v.turboLock = true; }
    else { v.turbo = Math.min(100, v.turbo + 14 * dt); if (v.turboLock && v.turbo >= 25) v.turboLock = false; }
    v.dyn.boost += ((boosting ? 1 : 0) - v.dyn.boost) * Math.min(1, dt * 4);
    const tb = typeof document !== 'undefined' ? document.getElementById('car-turbo') : null;
    if (tb) { tb.style.setProperty('--fill', Math.round(v.turbo) + '%'); tb.classList.toggle('empty', v.turboLock); }
    const near = this._gather(v);
    const ground = this._groundFn(v, near);

    const rolling = !!v.rollState;
    v.dyn.step(dt, rolling ? 0 : throttle, rolling ? 0 : steerInput, rolling ? false : handbrake, powered && !rolling, 1);
    v.heading = v.dyn.heading;
    this._rollover(v, dt, steerInput);
    // baches: sacuden el vehículo y, a mucha velocidad, lo dañan
    const spd = Math.abs(v.dyn.forwardSpeed);
    const ph = spd > 3 ? potholeHit(v.group.position.x, v.group.position.z, spd) : null;
    if (ph) {
      v.susp.vy += Math.min(2.4, 0.7 + spd * 0.08);
      v.susp.rollRate += (Math.random() - 0.5) * Math.min(2, spd * 0.12);
      if (this.game) {
        this.game.shakeTime = Math.max(this.game.shakeTime || 0, Math.min(0.35, spd * 0.015));
        if (this.game.urban && this.game.urban.sfx) this.game.urban.sfx('thud');
      }
      if (spd > 16) v.health = Math.max(0, v.health - (spd - 16) * 0.6);
    }
    if (!Number.isFinite(v.group.position.x) || !Number.isFinite(v.group.position.y) || !Number.isFinite(v.group.position.z)
      || !Number.isFinite(v.dyn.vx) || !Number.isFinite(v.dyn.vz) || !Number.isFinite(v.dyn.heading)) {
      // Recuperación sin explotar: forwardSpeed es de solo lectura (se deriva de vx/vz)
      const px = Number.isFinite(v.group.position.x) ? v.group.position.x : (this.player.position.x || 0);
      const pz = Number.isFinite(v.group.position.z) ? v.group.position.z : (this.player.position.z || 16);
      v.group.position.set(px, terrainH(px, pz), pz);
      v.dyn.vx = 0; v.dyn.vz = 0;
      if (!Number.isFinite(v.dyn.heading)) v.dyn.heading = v.heading || 0;
      v.heading = v.dyn.heading;
    }
    v.group.position.x += v.dyn.vx * dt;
    v.group.position.z += v.dyn.vz * dt;
    const impact = this._resolveStatic(v, near);
    if (impact > 0) this._hurtVehicle(v, impact);
    this._vehicleVsVehicle(v);
    const lim = 957;
    v.group.position.x = clamp(v.group.position.x, -lim, lim);
    v.group.position.z = clamp(v.group.position.z, -lim, lim);

    v.steerVis += (steerInput * v.spec.maxSteer * 0.85 - v.steerVis) * Math.min(1, dt * 10);
    v.susp.step(dt, v.group.position.x, v.group.position.z, v.heading, ground, v.dyn.longAcc, v.dyn.latAcc);
    v.speed = v.dyn.forwardSpeed;
    this._applyPose(v, dt);
    this._applyRoll(v);
    this._runOverZombies(v);
    this._damageFx(v, dt);
    if (this.active !== v) return;

    v.fuel = Math.max(0, v.fuel - (0.05 + Math.abs(v.speed) * 0.011) * (1 + 1.5 * v.dyn.boost) * dt);
    if (v.sound) this.spatial.updateVehicleEngine(v.sound, v.speed, throttle);
    this.player.position.copy(v.group.position);
    this.player.position.y = terrainH(this.player.position.x, this.player.position.z);
  }

  // vehículos sin conductor: deslizan, se asientan y se duermen
  update(dt) {
    dt = Math.min(dt, 0.05);
    const p = this.player.position;
    this._visTimer -= dt;
    this._cullTimer -= dt;
    const doVis = this._visTimer <= 0;
    if (doVis) this._visTimer = 0.35;
    for (const v of this.vehicles) {
      const dx = v.group.position.x - p.x, dz = v.group.position.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (doVis && v.group.userData.interior) v.group.userData.interior.visible = v.active || dist < 45;
      if (v.active) continue;
      if (v.exploded) {
        if (v.awake && dist < 80) {
          const near = this._gather(v);
          v.dyn.step(dt, 0, 0, true, false, 1);
          v.group.position.x += v.dyn.vx * dt; v.group.position.z += v.dyn.vz * dt;
          v.susp.step(dt, v.group.position.x, v.group.position.z, v.heading, this._groundFn(v, near), 0, 0);
          this._applyPose(v, dt);
          if (v.susp.settled() && Math.hypot(v.dyn.vx, v.dyn.vz) < 0.05) v.awake = false;
        }
        continue;
      }
      if (v.smoke || v.flame || v.burning) this._damageFx(v, dt);
      if (!v.awake || dist > 80) continue;
      v.impactCd = Math.max(0, v.impactCd - dt);
      const near = this._gather(v);
      v.dyn.step(dt, 0, 0, false, false, 1);
      const damp = Math.exp(-1.6 * dt);
      v.dyn.vx *= damp; v.dyn.vz *= damp;
      v.group.position.x += v.dyn.vx * dt;
      v.group.position.z += v.dyn.vz * dt;
      v.heading = v.dyn.heading;
      const impact = this._resolveStatic(v, near);
      if (impact > 0) this._hurtVehicle(v, impact);
      this._vehicleVsVehicle(v);
      v.susp.step(dt, v.group.position.x, v.group.position.z, v.heading, this._groundFn(v, near), 0, 0);
      v.speed = v.dyn.forwardSpeed;
      this._applyPose(v, dt);
      if (Math.hypot(v.dyn.vx, v.dyn.vz) < 0.04 && v.susp.settled()) { v.sleepTimer += dt; if (v.sleepTimer > 0.6) { v.awake = false; v.sleepTimer = 0; v.dyn.vx = v.dyn.vz = 0; } }
      else v.sleepTimer = 0;
    }
    if (this._cullTimer <= 0) {
      this._cullTimer = 3;
      for (const v of this.vehicles.slice()) {
        if (v.persistent || v.active || v.exploded) continue;
        const d = Math.hypot(v.group.position.x - p.x, v.group.position.z - p.z);
        if (v.used && d > 520) this._remove(v);
      }
    }
  }

  canDriveTo(x, z) {
    for (const box of this.colliders) {
      if (box.max.y <= 0.45) continue;
      if (x + 1.35 > box.min.x && x - 1.35 < box.max.x && z + 1.35 > box.min.z && z - 1.35 < box.max.z) return false;
    }
    return Math.abs(x) < 957 && Math.abs(z) < 957;
  }

  // cámara en primera persona dentro de la cabina
  cabinView(v) {
    const e = v.group.userData.eye || { x: 0.4, y: 1.3, z: 0.2 };
    v.group.updateMatrixWorld(true);
    const pos = new THREE.Vector3(e.x, e.y, e.z).applyMatrix4(v.group.matrixWorld);
    const dir = new THREE.Vector3(0, -0.02, 1).transformDirection(v.group.matrixWorld);
    return { pos, dir };
  }

  get speedKmh() {
    return this.active ? Math.abs(this.active.speed) * 3.6 : 0;
  }

  refuel(amount) {
    const v = this.active || this.nearest;
    if (!v) return null;
    v.fuel = Math.min(100, v.fuel + amount);
    return v;
  }
}
