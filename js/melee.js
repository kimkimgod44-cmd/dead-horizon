import * as THREE from 'three';

export const MELEE_WEAPONS = [
  {
    id: 'knife', name: 'Cuchillo de combate', class: 'Cuchillo',
    damage: 28, heavy: 46, range: 2.15, arc: 1.35, speed: 0.38, heavySpeed: 0.78,
    stamina: 7, heavyStamina: 16, knockback: 0.8, bleed: 1.4, maxDurability: 120
  },
  {
    id: 'machete', name: 'Machete oxidado', class: 'Machete',
    damage: 38, heavy: 68, range: 2.45, arc: 1.55, speed: 0.46, heavySpeed: 0.92,
    stamina: 10, heavyStamina: 22, knockback: 1.1, bleed: 2.2, maxDurability: 160
  },
  {
    id: 'bat', name: 'Bate reforzado', class: 'Contundente',
    damage: 44, heavy: 82, range: 2.65, arc: 1.8, speed: 0.58, heavySpeed: 1.12,
    stamina: 13, heavyStamina: 28, knockback: 2.4, bleed: 0, maxDurability: 220
  },
  {
    id: 'axe', name: 'Hacha de bomberos', class: 'Hacha',
    damage: 58, heavy: 105, range: 2.35, arc: 1.3, speed: 0.72, heavySpeed: 1.3,
    stamina: 17, heavyStamina: 34, knockback: 1.7, bleed: 3.2, maxDurability: 190
  }
];

function makeWeaponMesh(def) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#aeb7ae', roughness: 0.34, metalness: 0.82 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: '#4f5851', roughness: 0.42, metalness: 0.7 });
  const handleMat = new THREE.MeshStandardMaterial({ color: '#392a1e', roughness: 0.9 });
  const wrapMat = new THREE.MeshStandardMaterial({ color: '#1d2420', roughness: 0.95 });

  if (def.id === 'knife') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.48), steel);
    blade.position.set(0, 0, -0.22);
    group.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 4), steel);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.5;
    group.add(tip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), darkSteel);
    guard.position.z = 0.03;
    group.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 7), wrapMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = 0.15;
    group.add(grip);
  } else if (def.id === 'machete') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.66), steel);
    blade.position.set(0, 0, -0.3);
    group.add(blade);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 0.55), darkSteel);
    back.position.set(0, 0.045, -0.25);
    group.add(back);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.25), handleMat);
    grip.position.z = 0.17;
    group.add(grip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.055), darkSteel);
    guard.position.z = 0.035;
    group.add(guard);
  } else if (def.id === 'bat') {
    const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.92, 9), handleMat);
    bat.rotation.x = Math.PI / 2;
    bat.position.z = -0.28;
    group.add(bat);
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.075 - i * 0.008, 0.012, 5, 9), darkSteel);
      band.position.z = -0.42 - i * 0.13;
      group.add(band);
    }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 8, 6), darkSteel);
    cap.position.z = -0.76;
    group.add(cap);
  } else {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.9, 8), handleMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.24;
    group.add(shaft);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.22), steel);
    head.position.set(0, 0.02, -0.68);
    group.add(head);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.37, 0.06), darkSteel);
    edge.position.set(0, 0.02, -0.81);
    group.add(edge);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 5), steel);
    spike.rotation.x = Math.PI / 2;
    spike.position.set(0, 0, -0.94);
    group.add(spike);
  }
  group.position.set(0, -0.1, 0.1);
  group.rotation.x = -0.35;
  group.traverse((obj) => { if (obj.isMesh) obj.castShadow = true; });
  return group;
}

export class MeleeSystem {
  constructor(player, audio) {
    this.player = player;
    this.audio = audio;
    this.weapons = MELEE_WEAPONS.map((def) => ({ ...def, durability: def.maxDurability }));
    this.currentIndex = 1;
    this.active = false;
    this.cooldown = 0;
    this.comboStep = 0;
    this.comboTimer = 0;
    this.swingTime = 0;
    this.swingDuration = 0;
    this.blocking = false;
    this.blockTime = 0;
    this.visual = null;
    this.onHit = null;
  }

  get current() {
    return this.weapons[this.currentIndex];
  }

  get durabilityPercent() {
    return Math.max(0, this.current.durability / this.current.maxDurability);
  }

  equip(index = this.currentIndex) {
    this.currentIndex = Math.max(0, Math.min(this.weapons.length - 1, index));
    this.active = true;
    this.attach();
    return this.current;
  }

  cycle() {
    this.currentIndex = (this.currentIndex + 1) % this.weapons.length;
    return this.equip(this.currentIndex);
  }

  deactivate() {
    this.active = false;
    this.blocking = false;
    this.player.blockReduction = 0;
    if (this.visual) {
      this.player.weaponMount?.remove(this.visual);
      this.visual = null;
    }
  }

  attach() {
    if (this.visual) this.player.weaponMount?.remove(this.visual);
    // La malla se construye con la hoja hacia -Z y el arma de fuego hacia +Z;
    // se gira media vuelta y se centra la empuñadura en la palma.
    const gripZ = { knife: 0.15, machete: 0.17, bat: 0.10, axe: 0.12 }[this.current.id] ?? 0.14;
    const inner = makeWeaponMesh(this.current);
    inner.position.set(0, 0, 0);
    inner.rotation.set(0, Math.PI, 0);
    inner.position.z = gripZ;
    this.visual = new THREE.Group();
    this.visual.name = 'MeleeHolder';
    this.visual.add(inner);
    if (this.player.setUnarmed) this.player.setUnarmed(false);
    if (this.player.setWeaponClass) this.player.setWeaponClass('Cuerpo a cuerpo', this.current.id);
    this.player.attachWeapon(this.visual);
  }

  canAttack(heavy = false) {
    if (!this.player.alive || this.cooldown > 0) return false;
    if (this.player.stamina < (heavy ? this.current.heavyStamina : this.current.stamina)) return false;
    return true;
  }

  attack(heavy, zombies, forward) {
    if (!this.canAttack(heavy)) return null;
    const weapon = this.current;
    const cost = heavy ? weapon.heavyStamina : weapon.stamina;
    this.player.stamina = Math.max(0, this.player.stamina - cost);
    const attackCombo = heavy ? 0 : this.comboStep;
    const comboMultiplier = heavy ? 1 : 1 + attackCombo * 0.16;
    this.cooldown = heavy ? weapon.heavySpeed : weapon.speed;
    this.swingDuration = this.cooldown;
    this.swingTime = this.cooldown;
    this.comboStep = heavy ? 0 : (attackCombo + 1) % 3;
    this.comboTimer = 1.25;
    this.audio?.meleeSwing(heavy);
    if (this.player && typeof this.player.triggerCombatAction === 'function') {
      // La animación debe usar el golpe que acaba de comenzar, no el siguiente del combo.
      this.player.triggerCombatAction(heavy, attackCombo, this.cooldown);
    }

    const targets = [];
    const origin = this.player.position;
    const range = weapon.range + (heavy ? 0.2 : 0);
    for (const zombie of zombies.zombies) {
      if (zombie.state === 'dead') continue;
      const dx = zombie.model.position.x - origin.x;
      const dz = zombie.model.position.z - origin.z;
      const distance = Math.hypot(dx, dz);
      if (distance > range + 0.55) continue;
      const dot = (dx / (distance || 1)) * forward.x + (dz / (distance || 1)) * forward.z;
      if (dot < Math.cos(weapon.arc / 2)) continue;
      targets.push({ zombie, distance, dx, dz });
    }
    targets.sort((a, b) => a.distance - b.distance);
    const limit = heavy ? (weapon.id === 'axe' ? 2 : 3) : 2;
    const results = [];
    for (const target of targets.slice(0, limit)) {
      const durabilityPenalty = this.durabilityPercent <= 0 ? 0.38 : this.durabilityPercent < 0.25 ? 0.72 : 1;
      const base = (heavy ? weapon.heavy : weapon.damage) * comboMultiplier * durabilityPenalty * ((this.player && this.player.meleeMult) || 1);
      const direction = new THREE.Vector3(target.dx, 0, target.dz).normalize();
      const hit = zombies.damage(target.zombie, base, {
        zone: 'torso',
        direction,
        point: target.zombie.model.position.clone().setY(1.1),
        stagger: (heavy ? 1.3 : 0.45) + weapon.knockback * 0.18,
        bleed: weapon.bleed
      });
      const knock = weapon.knockback * (heavy ? 1.8 : 1) * (target.zombie.type === 'brute' ? 0.3 : 1);
      target.zombie.model.position.addScaledVector(direction, Math.min(0.55, knock * 0.14));
      this.consumeDurability(heavy ? 2 : 1);
      results.push({ ...hit, zombie: target.zombie, point: target.zombie.model.position.clone().setY(1.1) });
    }
    if (results.length && this.onHit) this.onHit(results, heavy);
    return { results, heavy, weapon: weapon.id };
  }

  consumeDurability(amount) {
    this.current.durability = Math.max(0, this.current.durability - amount);
  }

  update(dt, blocking) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer <= 0) this.comboStep = 0;
    if (this.swingTime > 0) {
      this.swingTime = Math.max(0, this.swingTime - dt);
      if (this.visual) {
        const progress = 1 - this.swingTime / (this.swingDuration || 1);
        const swing = Math.sin(progress * Math.PI);
        this.visual.rotation.z = -swing * (this.swingTime > this.swingDuration * 0.5 ? 0.9 : 0.25);
        this.visual.rotation.x = swing * 1.15;
      }
    } else if (this.visual) {
      this.visual.rotation.z *= Math.pow(0.001, dt);
      this.visual.rotation.x += (0 - this.visual.rotation.x) * Math.min(1, dt * 10);
    }

    this.blocking = Boolean(blocking && this.active && this.player.alive && this.player.stamina > 0);
    if (this.player) this.player.isBlocking = this.blocking;
    if (this.blocking) {
      this.blockTime += dt;
      this.player.stamina = Math.max(0, this.player.stamina - 6 * dt);
      this.player.blockReduction = this.blockTime < 0.28 ? 0.9 : 0.62;
    } else {
      this.blockTime = 0;
      this.player.blockReduction = 0;
    }
  }

  exportData() {
    return {
      active: this.active,
      currentIndex: this.currentIndex,
      durability: this.weapons.map((w) => w.durability)
    };
  }

  importData(data) {
    if (!data) return;
    this.currentIndex = Math.max(0, Math.min(this.weapons.length - 1, Number(data.currentIndex) || 0));
    if (Array.isArray(data.durability)) {
      this.weapons.forEach((weapon, index) => {
        const value = Number(data.durability[index]);
        if (Number.isFinite(value)) weapon.durability = Math.max(0, Math.min(weapon.maxDurability, value));
      });
    }
    this.active = Boolean(data.active);
    if (this.active) this.equip(this.currentIndex);
    else this.deactivate();
  }
}
