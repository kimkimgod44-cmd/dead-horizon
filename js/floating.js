import * as THREE from 'three';

const MAT = {
  barrelRed: new THREE.MeshStandardMaterial({ color: '#8a2f24', roughness: 0.55, metalness: 0.5 }),
  barrelBlue: new THREE.MeshStandardMaterial({ color: '#2c4f7a', roughness: 0.55, metalness: 0.5 }),
  barrelGreen: new THREE.MeshStandardMaterial({ color: '#3f5a33', roughness: 0.6, metalness: 0.45 }),
  wood: new THREE.MeshStandardMaterial({ color: '#6d5136', roughness: 0.95 }),
  plank: new THREE.MeshStandardMaterial({ color: '#8a6d49', roughness: 0.95 }),
  crate: new THREE.MeshStandardMaterial({ color: '#5c6658', roughness: 0.7, metalness: 0.35 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#161817', roughness: 0.9 })
};

const GEO = {
  barrel: new THREE.CylinderGeometry(0.32, 0.32, 0.9, 12),
  log: new THREE.CylinderGeometry(0.2, 0.24, 3.4, 8),
  plank: new THREE.BoxGeometry(2.4, 0.08, 0.32),
  crate: new THREE.BoxGeometry(0.85, 0.7, 0.85),
  tire: new THREE.TorusGeometry(0.34, 0.14, 8, 16)
};

function makeProp(kind) {
  const group = new THREE.Group();
  let mesh;
  let draft = 0.3;
  switch (kind) {
    case 'barrel': {
      const mats = [MAT.barrelRed, MAT.barrelBlue, MAT.barrelGreen];
      mesh = new THREE.Mesh(GEO.barrel, mats[Math.floor(Math.random() * mats.length)]);
      mesh.position.y = 0.45;
      draft = 0.55;
      group.userData.platform = { hx: 0.34, hz: 0.34, top: 0.9, sound: 'metal' };
      break;
    }
    case 'log':
      mesh = new THREE.Mesh(GEO.log, MAT.wood);
      mesh.rotation.z = Math.PI / 2;
      mesh.position.y = 0.2;
      draft = 0.2;
      group.userData.platform = { hx: 1.7, hz: 0.24, top: 0.4, sound: 'wood' };
      break;
    case 'plank':
      mesh = new THREE.Mesh(GEO.plank, MAT.plank);
      mesh.position.y = 0.05;
      draft = 0.04;
      group.userData.platform = { hx: 1.2, hz: 0.17, top: 0.09, sound: 'wood' };
      break;
    case 'tire':
      mesh = new THREE.Mesh(GEO.tire, MAT.rubber);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.y = 0.14;
      draft = 0.1;
      group.userData.platform = { hx: 0.46, hz: 0.46, top: 0.28, sound: 'dirt' };
      break;
    default:
      mesh = new THREE.Mesh(GEO.crate, MAT.crate);
      mesh.position.y = 0.35;
      draft = 0.35;
      group.userData.platform = { hx: 0.44, hz: 0.44, top: 0.7, sound: 'metal' };
  }
  mesh.castShadow = true;
  group.add(mesh);
  group.userData.draft = draft;
  group.userData.kind = kind;
  group.userData.windExposure = { barrel: 0.5, log: 0.35, plank: 1.0, tire: 0.8, crate: 0.6 }[kind] ?? 0.6;
  return group;
}

export class FloatingSystem {
  constructor(scene, world, loot, audio = null) {
    this.scene = scene;
    this.world = world;
    this.loot = loot;
    this.audio = audio;
    this.props = [];
    this.time = 0;
    this.maxPerLake = 6;
    this.wind = { x: 0, z: 0 };
    this.windMag = 0;
  }

  // Avanza un objeto flotante: sube a la superficie, la corriente lo arrastra y sale por la orilla.
  step(obj, dt, extra = {}) {
    const fl = obj.userData.fl || (obj.userData.fl = { vx: 0, vz: 0, mode: 'idle', phase: Math.random() * 6.28, beachedAt: 0 });
    const pos = obj.position;
    const cur = this.world.getCurrent(pos.x, pos.z);
    const draft = obj.userData.draft ?? extra.draft ?? 0.3;

    if (cur) {
      if (fl.mode === 'idle' || fl.mode === 'out') {
        fl.mode = 'float';
        fl.entered = true;
      }
      const k = Math.min(1, dt * 1.6);
      const expo = (obj.userData.windExposure ?? 0.5) * 0.35;
      fl.vx += (cur.x * 0.9 + this.wind.x * expo - fl.vx) * k;
      fl.vz += (cur.z * 0.9 + this.wind.z * expo - fl.vz) * k;
      pos.x += fl.vx * dt;
      pos.z += fl.vz * dt;
      const surface = cur.lake.top ? cur.lake.top.position.y : cur.lake.level;
      const rough = 1 + Math.min(2.5, this.windMag * 0.3);
      const bob = Math.sin(this.time * 1.8 + fl.phase) * 0.05 * rough;
      fl.load = (fl.load || 0) + ((fl.loadTarget || 0) - (fl.load || 0)) * Math.min(1, dt * 4);
      const target = surface - draft + bob - fl.load * 0.14;
      if (pos.y < target) pos.y = Math.min(target, pos.y + 1.1 * dt);
      else pos.y += (target - pos.y) * Math.min(1, dt * 6);
      const tilt = 0.09 * Math.min(2.2, 1 + this.windMag * 0.22);
      obj.rotation.x = Math.sin(this.time * 1.3 + fl.phase) * tilt;
      obj.rotation.z = Math.cos(this.time * 1.1 + fl.phase * 1.7) * tilt;
      const dx = pos.x - cur.lake.x;
      const dz = pos.z - cur.lake.z;
      const r = Math.hypot(dx, dz) || 1;
      obj.rotation.y += (((-dz / r) * fl.vx + (dx / r) * fl.vz) * 0.08 + Math.sin(this.time * 0.5 + fl.phase) * 0.1) * dt;
    } else if (fl.mode === 'float' || fl.mode === 'out') {
      fl.mode = 'out';
      fl.vx *= Math.max(0, 1 - 2.2 * dt);
      fl.vz *= Math.max(0, 1 - 2.2 * dt);
      pos.x += fl.vx * dt;
      pos.z += fl.vz * dt;
      fl.fallV = (fl.fallV || 0) + 9 * dt;
      pos.y = Math.max(0, pos.y - fl.fallV * dt);
      obj.rotation.x *= Math.max(0, 1 - 4 * dt);
      obj.rotation.z *= Math.max(0, 1 - 4 * dt);
      if (pos.y <= 0 && Math.hypot(fl.vx, fl.vz) < 0.15) {
        fl.mode = 'beached';
        fl.beachedAt = this.time;
        fl.entered = false;
      }
    } else if (fl.mode === 'beached') {
      pos.y = 0;
    }
  }

  localOffset(prop, x, z) {
    const dx = x - prop.position.x;
    const dz = z - prop.position.z;
    const cos = Math.cos(prop.rotation.y);
    const sin = Math.sin(prop.rotation.y);
    return { lx: dx * cos - dz * sin, lz: dx * sin + dz * cos };
  }

  release(player) {
    const prop = player.riding;
    if (prop?.userData.fl) {
      prop.userData.fl.loadTarget = 0;
      player.airVel = { x: prop.userData.fl.vx || 0, z: prop.userData.fl.vz || 0 };
    }
    player.riding = null;
    player.grounded = false;
    player.velocityY = Math.min(player.velocityY, 0);
  }

  updateRider(dt, player) {
    const pos = player.position;
    if (!player.alive) {
      if (player.riding) this.release(player);
      return;
    }

    if (player.riding) {
      this.prevPlayerY = pos.y;
      const prop = player.riding;
      const idx = this.props.indexOf(prop);
      const plat = prop.userData.platform;
      if (idx < 0 || !plat) {
        this.release(player);
        return;
      }
      const ud = prop.userData;
      const dYaw = prop.rotation.y - (ud.prevYaw ?? prop.rotation.y);
      let ox = pos.x - (ud.prevX ?? prop.position.x);
      let oz = pos.z - (ud.prevZ ?? prop.position.z);
      const cos = Math.cos(dYaw);
      const sin = Math.sin(dYaw);
      const rx = ox * cos + oz * sin;
      const rz = -ox * sin + oz * cos;
      pos.x = prop.position.x + rx;
      pos.z = prop.position.z + rz;
      const { lx, lz } = this.localOffset(prop, pos.x, pos.z);
      const inside = Math.abs(lx) <= plat.hx + 0.12 && Math.abs(lz) <= plat.hz + 0.12;
      if (!inside || player.velocityY > 0.5 || !player.grounded) {
        this.release(player);
      } else {
        pos.y = prop.position.y + plat.top;
        player.velocityY = 0;
        player.grounded = true;
        ud.fl.loadTarget = 1;
        player.ridingSound = plat.sound;
      }
      return;
    }

    if (player.airVel) {
      if (player.grounded || player.inWater) {
        player.airVel = null;
      } else {
        const k = Math.max(0, 1 - 0.5 * dt);
        player.airVel.x *= k;
        player.airVel.z *= k;
        const nx = pos.x + player.airVel.x * dt;
        const nz = pos.z + player.airVel.z * dt;
        if (!player.canMoveTo || player.canMoveTo(nx, pos.z)) pos.x = nx;
        if (!player.canMoveTo || player.canMoveTo(pos.x, nz)) pos.z = nz;
      }
    }
    const prevY = this.prevPlayerY ?? pos.y;
    this.prevPlayerY = pos.y;

    for (const prop of this.props) {
      const plat = prop.userData.platform;
      const fl = prop.userData.fl;
      if (!plat || !fl || fl.mode === 'out') continue;
      if (Math.abs(pos.x - prop.position.x) > 3 || Math.abs(pos.z - prop.position.z) > 3) continue;
      const { lx, lz } = this.localOffset(prop, pos.x, pos.z);
      const top = prop.position.y + plat.top;
      const falling = player.velocityY <= 0.5;
      const airborne = !player.grounded && !player.inWater;
      const margin = airborne ? 0.3 : 0.12;
      const over = Math.abs(lx) <= plat.hx + margin && Math.abs(lz) <= plat.hz + margin;
      const crossing = prevY >= top - 0.1 && pos.y <= top + 0.1;
      if (over && falling && ((pos.y >= top - 0.55 && pos.y <= top + 0.4) || crossing)) {
        if (Math.abs(lx) > plat.hx) {
          const sx = Math.sign(lx) * plat.hx * 0.85;
          const cos = Math.cos(prop.rotation.y);
          const sin = Math.sin(prop.rotation.y);
          pos.x = prop.position.x + sx * cos + lz * sin;
          pos.z = prop.position.z - sx * sin + lz * cos;
        }
        if (Math.abs(lz) > plat.hz) {
          const sz = Math.sign(lz) * plat.hz * 0.85;
          const { lx: lx2 } = this.localOffset(prop, pos.x, pos.z);
          const cos = Math.cos(prop.rotation.y);
          const sin = Math.sin(prop.rotation.y);
          pos.x = prop.position.x + lx2 * cos + sz * sin;
          pos.z = prop.position.z - lx2 * sin + sz * cos;
        }
        this.mount(player, prop, top, airborne);
        return;
      }
      const near = Math.abs(lx) <= plat.hx + 1.0 && Math.abs(lz) <= plat.hz + 1.0;
      if (near && player.inWater && player.velocityY > 3 && pos.y >= top - 1.3) {
        const cx = Math.max(-plat.hx * 0.6, Math.min(plat.hx * 0.6, lx));
        const cz = Math.max(-plat.hz * 0.6, Math.min(plat.hz * 0.6, lz));
        const cos = Math.cos(prop.rotation.y);
        const sin = Math.sin(prop.rotation.y);
        pos.x = prop.position.x + cx * cos + cz * sin;
        pos.z = prop.position.z - cx * sin + cz * cos;
        this.mount(player, prop, top, false);
        return;
      }
    }
  }

  mount(player, prop, top, fromAir = false) {
    player.riding = prop;
    player.position.y = top;
    player.velocityY = 0;
    player.grounded = true;
    player.inWater = false;
    player.airVel = null;
    prop.userData.fl.loadTarget = 1;
    prop.userData.fl.load = Math.max(prop.userData.fl.load || 0, fromAir ? 1.6 : 0.6);
    player.ridingSound = prop.userData.platform.sound;
    this.audio?.stepSurface?.(prop.userData.platform.sound, { sprint: true, wet: fromAir ? 0.5 : 0.8 });
    if (!fromAir) this.audio?.splash?.(false);
    else this.audio?.noiseBurst?.(0.1, 600, 0.8, 0.12);
  }

  spawnProp(lake) {
    const kinds = ['barrel', 'log', 'plank', 'crate', 'tire', 'barrel', 'plank'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const prop = makeProp(kind);
    const mag = Math.hypot(lake.flow.x, lake.flow.z) || 1;
    const ux = lake.flow.x / mag;
    const uz = lake.flow.z / mag;
    const lateral = (Math.random() - 0.5) * lake.r * 0.9;
    const back = lake.r * (0.62 + Math.random() * 0.25);
    let sx = lake.x - ux * back - uz * lateral;
    let sz = lake.z - uz * back + ux * lateral;
    const mates = this.props.filter((p) => p.userData.lake === lake && p.userData.fl.mode === 'float');
    if (mates.length && Math.random() < 0.75) {
      const mate = mates[Math.floor(Math.random() * mates.length)];
      const gap = 2.2 + Math.random() * 2.0;
      const side = (Math.random() - 0.5) * 3;
      const cx = mate.position.x - ux * gap - uz * side;
      const cz = mate.position.z - uz * gap + ux * side;
      if (Math.hypot(cx - lake.x, cz - lake.z) < lake.r * 0.9) {
        sx = cx;
        sz = cz;
      }
    }
    prop.position.set(sx, 0, sz);
    prop.rotation.y = Math.random() * Math.PI * 2;
    prop.userData.lake = lake;
    prop.userData.fl = { vx: 0, vz: 0, mode: 'float', phase: Math.random() * 6.28, beachedAt: 0, entered: true };
    prop.userData.prevX = prop.position.x;
    prop.userData.prevZ = prop.position.z;
    prop.userData.prevYaw = prop.rotation.y;
    this.scene.add(prop);
    this.props.push(prop);
    lake.floaters = (lake.floaters || 0) + 1;
  }

  removeProp(index) {
    const prop = this.props[index];
    this.scene.remove(prop);
    if (prop.userData.lake) prop.userData.lake.floaters = Math.max(0, (prop.userData.lake.floaters || 1) - 1);
    this.props.splice(index, 1);
  }

  update(dt, playerPos, player = null) {
    this.time += dt;
    const lakes = this.world.streaming.lakes;
    const active = new Set(lakes.values());

    for (const lake of lakes.values()) {
      if (Math.hypot(playerPos.x - lake.x, playerPos.z - lake.z) > 140) continue;
      lake.spawnTimer = (lake.spawnTimer ?? Math.random() * 4) - dt;
      if (lake.spawnTimer <= 0) {
        lake.spawnTimer = 7 + Math.random() * 8;
        if ((lake.floaters || 0) < this.maxPerLake) this.spawnProp(lake);
      }
    }

    for (let i = this.props.length - 1; i >= 0; i--) {
      const prop = this.props[i];
      const fl = prop.userData.fl;
      if (!active.has(prop.userData.lake) && fl.mode !== 'out' && fl.mode !== 'beached') {
        this.removeProp(i);
        continue;
      }
      this.step(prop, dt);
      if (fl.mode === 'beached' && this.time - fl.beachedAt > 18) this.removeProp(i);
      else if (Math.hypot(playerPos.x - prop.position.x, playerPos.z - prop.position.z) > 260) this.removeProp(i);
    }

    if (player) this.updateRider(dt, player);
    for (const prop of this.props) {
      prop.userData.prevX = prop.position.x;
      prop.userData.prevZ = prop.position.z;
      prop.userData.prevYaw = prop.rotation.y;
    }

    if (this.loot?.crates) {
      for (const entry of this.loot.crates.values()) {
        for (const crate of entry.group.children) {
          if (!crate.userData.fl && !this.world.getWater(crate.position.x, crate.position.z)) continue;
          this.step(crate, dt, { draft: 0.35 });
        }
      }
    }
  }
}
