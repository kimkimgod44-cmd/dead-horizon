import * as THREE from 'three';
import { ITEMS } from './items.js';

export const SHELTERS = [
  { id: 'alpha', name: 'Refugio Alpha', x: 24, z: 24 },
  { id: 'bravo', name: 'Refugio Bravo', x: -132, z: 96 },
  { id: 'charlie', name: 'Refugio Charlie', x: 176, z: -72 }
];

export const BUILD_TYPES = {
  barricade: {
    name: 'Barricada', icon: '▤', cost: { wood: 4, scrap: 2 }, health: 300,
    desc: 'Cobertura baja que frena a los infectados.'
  },
  wall: {
    name: 'Muro reforzado', icon: '▥', cost: { wood: 6, scrap: 3 }, health: 460,
    desc: 'Defensa alta para cerrar accesos.'
  },
  campfire: {
    name: 'Fogata', icon: '△', cost: { wood: 3, scrap: 1 }, health: 140,
    desc: 'Ilumina y regenera salud en un radio de 4,5 metros.'
  },
  turret: {
    name: 'Torreta automática', icon: '⌖', cost: { scrap: 12, electronics: 4 }, health: 340,
    desc: 'Detecta y dispara a infectados en un radio de 20 metros.'
  }
};

const woodMat = () => new THREE.MeshStandardMaterial({ color: '#6f5334', roughness: 0.92 });
const metalMat = () => new THREE.MeshStandardMaterial({ color: '#3d4640', roughness: 0.48, metalness: 0.72 });

function buildStructureMesh(type) {
  const group = new THREE.Group();
  if (type === 'wall') {
    const wood = woodMat();
    for (let i = 0; i < 6; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.85, 0.16), wood);
      plank.position.set(-1.05 + i * 0.42, 0.95, 0);
      plank.castShadow = true;
      group.add(plank);
    }
    const metal = metalMat();
    for (const x of [-1.15, 1.15]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.15, 0.2), metal);
      post.position.set(x, 1.05, 0);
      post.castShadow = true;
      group.add(post);
    }
    const brace = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 0.12), metal);
    brace.position.y = 1.45;
    brace.rotation.z = -0.18;
    group.add(brace);
  } else if (type === 'barricade') {
    const wood = woodMat();
    for (let i = 0; i < 3; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.3, 0.18), wood);
      slat.position.set(0, 0.35 + i * 0.38, 0);
      slat.castShadow = true;
      group.add(slat);
    }
    const metal = metalMat();
    for (const x of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.18, 0.45), metal);
      leg.position.set(x, 0.58, 0);
      leg.rotation.x = 0.24;
      leg.castShadow = true;
      group.add(leg);
    }
  } else if (type === 'campfire') {
    const stone = new THREE.MeshStandardMaterial({ color: '#4e4c43', roughness: 1 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17), stone);
      rock.position.set(Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55);
      group.add(rock);
    }
    const logMat = new THREE.MeshStandardMaterial({ color: '#3b2b1c', roughness: 1 });
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.72, 7), logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = i * Math.PI / 4;
      log.position.y = 0.15;
      group.add(log);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.75, 8),
      new THREE.MeshBasicMaterial({ color: '#ff9a2e', transparent: true, opacity: 0.9 })
    );
    flame.position.y = 0.58;
    group.add(flame);
    const light = new THREE.PointLight('#ff9d45', 1.7, 10, 2);
    light.position.y = 0.8;
    group.add(light);
    group.userData.flame = flame;
    group.userData.fireLight = light;
  } else if (type === 'turret') {
    const metal = metalMat();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.3, 10), metal);
    base.position.y = 0.16;
    base.castShadow = true;
    group.add(base);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.2, 8), metal);
    mast.position.y = 0.88;
    group.add(mast);
    const head = new THREE.Group();
    head.position.y = 1.5;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.58), metal);
    housing.castShadow = true;
    head.add(housing);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.7, 8), metal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0, 0.5);
    head.add(barrel);
    const lens = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#ff4b35' })
    );
    lens.position.set(0, 0.17, 0.2);
    head.add(lens);
    group.add(head);
    group.userData.turretHead = head;
  }
  return group;
}

export class BaseManager {
  constructor(scene, colliders, inventory, player, onBuild, onToast) {
    this.scene = scene;
    this.colliders = colliders;
    this.inventory = inventory;
    this.player = player;
    this.onBuild = onBuild;
    this.onToast = onToast;
    this.shelters = SHELTERS.map((def) => ({ ...def, discovered: false, group: null }));
    this.structures = [];
    this.structureId = 0;
    this.buildMode = false;
    this.selectedType = 'barricade';
    this.rotation = 0;
    this.ghost = null;
    this.ghostValid = false;
    this.currentShelter = null;
    this.onEnterShelter = null;
    this.buildZone = 17;
    this.createShelters();
  }

  createShelters() {
    for (const shelter of this.shelters) {
      const group = new THREE.Group();
      group.position.set(shelter.x, 0, shelter.z);
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(11, 11, 0.18, 24),
        new THREE.MeshStandardMaterial({ color: '#555a50', roughness: 0.95 })
      );
      pad.position.y = 0.09;
      pad.receiveShadow = true;
      group.add(pad);

      const fenceMat = new THREE.MeshStandardMaterial({ color: '#6d5a3d', roughness: 0.9 });
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2;
        if (Math.abs(angle) < 0.25 || Math.abs(angle - Math.PI) < 0.25) continue;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), fenceMat);
        post.position.set(Math.cos(angle) * 9.7, 0.72, Math.sin(angle) * 9.7);
        post.castShadow = true;
        group.add(post);
      }
      for (const angle of [0.7, 2.3, 4.0, 5.4]) {
        const tent = new THREE.Group();
        const canvas = new THREE.MeshStandardMaterial({ color: '#4d604c', roughness: 0.95 });
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.7, 4), canvas);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 0.95;
        roof.castShadow = true;
        tent.add(roof);
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.7, 0.75), new THREE.MeshStandardMaterial({ color: '#27352b' }));
        flap.position.set(0, 0.45, 1.1);
        tent.add(flap);
        tent.position.set(Math.cos(angle) * 6.4, 0, Math.sin(angle) * 6.4);
        tent.rotation.y = -angle;
        group.add(tent);
      }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 6, 6), metalMat());
      mast.position.set(-4, 3, -4);
      group.add(mast);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.7), new THREE.MeshBasicMaterial({ color: '#c7ff3d', side: THREE.DoubleSide }));
      flag.position.set(-3.35, 5.4, -4);
      group.add(flag);
      const fire = buildStructureMesh('campfire');
      fire.position.set(3.5, 0.1, 2.5);
      group.add(fire);

      const bench = new THREE.Group();
      const benchMat = new THREE.MeshStandardMaterial({ color: '#70583a', roughness: 0.92 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.95), benchMat);
      top.position.y = 0.9;
      top.castShadow = true;
      bench.add(top);
      for (const [x, z] of [[-0.9, -0.32], [0.9, -0.32], [-0.9, 0.32], [0.9, 0.32]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), metalMat());
        leg.position.set(x, 0.45, z);
        bench.add(leg);
      }
      const vise = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.2), metalMat());
      vise.position.set(-0.68, 1.05, 0);
      bench.add(vise);
      const toolbox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.3), new THREE.MeshStandardMaterial({ color: '#8b3e2c', roughness: 0.7 }));
      toolbox.position.set(0.55, 1.08, 0.1);
      bench.add(toolbox);
      bench.position.set(-3.2, 0.1, 3.2);
      group.add(bench);

      this.scene.add(group);
      shelter.group = group;
      shelter.fire = fire;
    }
  }

  reset() {
    for (const structure of this.structures) {
      this.scene.remove(structure.group);
      const index = this.colliders.indexOf(structure.box);
      if (index !== -1) this.colliders.splice(index, 1);
    }
    this.structures = [];
    for (const shelter of this.shelters) shelter.discovered = false;
    this.currentShelter = null;
  }

  get totalBuilt() {
    return this.structures.length;
  }

  getStationsAt(position) {
    const stations = new Set(['field']);
    for (const shelter of this.shelters) {
      const benchDistance = Math.hypot(position.x - (shelter.x - 3.2), position.z - (shelter.z + 3.2));
      const fireDistance = Math.hypot(position.x - (shelter.x + 3.5), position.z - (shelter.z + 2.5));
      if (benchDistance <= 7) stations.add('workbench');
      if (fireDistance <= 5.5) stations.add('campfire');
    }
    for (const structure of this.structures) {
      if (structure.type === 'campfire' && Math.hypot(position.x - structure.x, position.z - structure.z) <= 5) {
        stations.add('campfire');
      }
    }
    return stations;
  }

  getShelterAt(x, z, radius = 12) {
    return this.shelters.find((shelter) => Math.hypot(x - shelter.x, z - shelter.z) <= radius) || null;
  }

  canBuildAt(x, z) {
    return this.shelters.some((shelter) => Math.hypot(x - shelter.x, z - shelter.z) <= this.buildZone);
  }

  enterBuildMode() {
    if (this.buildMode) return;
    this.buildMode = true;
    this.selectType(this.selectedType);
  }

  exitBuildMode() {
    this.buildMode = false;
    if (this.ghost) {
      this.scene.remove(this.ghost);
      this.ghost = null;
    }
    this.ghostValid = false;
  }

  toggleBuildMode() {
    if (this.buildMode) this.exitBuildMode();
    else this.enterBuildMode();
  }

  selectType(type) {
    if (!BUILD_TYPES[type]) return;
    this.selectedType = type;
    this.buildMode = true;
    if (this.ghost) this.scene.remove(this.ghost);
    this.ghost = buildStructureMesh(type);
    this.ghost.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.material = new THREE.MeshStandardMaterial({
        color: '#9dff75', transparent: true, opacity: 0.42,
        roughness: 0.6, metalness: 0.1, depthWrite: false
      });
      obj.castShadow = false;
      obj.receiveShadow = false;
    });
    this.scene.add(this.ghost);
  }

  rotate() {
    this.rotation = (this.rotation + Math.PI / 2) % (Math.PI * 2);
  }

  updateGhost(playerPosition, playerRotation) {
    if (!this.buildMode || !this.ghost) return;
    const forward = new THREE.Vector3(Math.sin(playerRotation), 0, Math.cos(playerRotation));
    const x = Math.round((playerPosition.x + forward.x * 4.2) / 2) * 2;
    const z = Math.round((playerPosition.z + forward.z * 4.2) / 2) * 2;
    this.ghost.position.set(x, 0, z);
    this.ghost.rotation.y = this.rotation;

    const inZone = this.canBuildAt(x, z);
    const tooClose = this.structures.some((s) => Math.hypot(s.x - x, s.z - z) < 2.0);
    let blocked = !inZone || tooClose;
    if (!blocked) {
      for (const box of this.colliders) {
        if (box === this.ghost?.userData.box) continue;
        if (x + 1.3 > box.min.x && x - 1.3 < box.max.x && z + 1.3 > box.min.z && z - 1.3 < box.max.z) {
          blocked = true;
          break;
        }
      }
    }
    this.ghostValid = !blocked;
    const color = this.ghostValid ? '#9dff75' : '#ff5d4a';
    this.ghost.traverse((obj) => {
      if (obj.isMesh) obj.material.color.set(color);
    });
  }

  hasCost(type) {
    const def = BUILD_TYPES[type];
    return Object.entries(def.cost).every(([id, qty]) => this.inventory.count(id) >= qty);
  }

  placeStructure() {
    if (!this.buildMode || !this.ghost || !this.ghostValid) {
      this.onToast?.('No puedes construir aquí.');
      return false;
    }
    const def = BUILD_TYPES[this.selectedType];
    if (!this.hasCost(this.selectedType)) {
      this.onToast?.(`Faltan materiales para ${def.name}.`);
      return false;
    }
    for (const [id, qty] of Object.entries(def.cost)) this.inventory.removeItem(id, qty);
    const x = this.ghost.position.x;
    const z = this.ghost.position.z;
    const group = buildStructureMesh(this.selectedType);
    group.position.set(x, 0, z);
    group.rotation.y = this.rotation;
    this.scene.add(group);
    const box = new THREE.Box3(
      new THREE.Vector3(x - 1.25, 0, z - 1.25),
      new THREE.Vector3(x + 1.25, 2.2, z + 1.25)
    );
    this.colliders.push(box);
    const structure = {
      id: ++this.structureId,
      type: this.selectedType,
      x,
      z,
      rotation: this.rotation,
      health: def.health,
      maxHealth: def.health,
      group,
      box,
      cooldown: 0
    };
    group.userData.structure = structure;
    this.structures.push(structure);
    if (this.onBuild) this.onBuild(structure, def);
    this.onToast?.(`${def.name} construido.`);
    return true;
  }

  damageStructure(structure, amount) {
    structure.health -= amount;
    if (structure.health <= 0) this.destroyStructure(structure);
  }

  destroyStructure(structure) {
    const index = this.structures.indexOf(structure);
    if (index === -1) return;
    this.structures.splice(index, 1);
    this.scene.remove(structure.group);
    const cIndex = this.colliders.indexOf(structure.box);
    if (cIndex !== -1) this.colliders.splice(cIndex, 1);
    this.onToast?.('Una estructura del refugio fue destruida.');
  }

  turretFire(structure, zombie) {
    const from = structure.group.position.clone();
    from.y = 1.5;
    const to = zombie.model.position.clone();
    to.y += 1.0;
    const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
    const material = new THREE.LineBasicMaterial({ color: '#ffb45f', transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geometry, material);
    this.scene.add(line);
    setTimeout(() => {
      this.scene.remove(line);
      geometry.dispose();
      material.dispose();
    }, 55);
    // El daño real lo aplica el gestor de zombis desde main mediante onTurretHit.
    if (this.onTurretHit) this.onTurretHit(zombie, 26);
  }

  update(dt, playerPosition, zombies) {
    for (const shelter of this.shelters) {
      if (shelter.fire) {
        const flame = shelter.fire.userData.flame;
        const light = shelter.fire.userData.fireLight;
        if (flame) flame.scale.y = 0.8 + Math.sin(performance.now() * 0.008 + shelter.x) * 0.22;
        if (light) light.intensity = 1.45 + Math.sin(performance.now() * 0.006) * 0.25;
      }
    }

    const inside = this.getShelterAt(playerPosition.x, playerPosition.z);
    if (inside !== this.currentShelter) {
      this.currentShelter = inside;
      if (inside) {
        if (!inside.discovered) {
          inside.discovered = true;
          this.onToast?.(`${inside.name} descubierto. Zona segura y de construcción.`);
        }
        if (this.onEnterShelter) this.onEnterShelter(inside);
      }
    }
    if (inside && this.player.health < 100) this.player.heal(2.8 * dt);

    for (const structure of this.structures) {
      if (!structure.group.parent) continue;
      if (structure.type === 'campfire') {
        if (Math.hypot(playerPosition.x - structure.x, playerPosition.z - structure.z) < 4.5 && this.player.health < 100) {
          this.player.heal(4 * dt);
        }
      }
      if (structure.type === 'turret') {
        structure.cooldown -= dt;
        if (structure.cooldown <= 0) {
          let target = null;
          let best = 20;
          for (const zombie of zombies.zombies) {
            if (zombie.state === 'dead') continue;
            const distance = Math.hypot(zombie.model.position.x - structure.x, zombie.model.position.z - structure.z);
            if (distance < best) { best = distance; target = zombie; }
          }
          if (target) {
            structure.cooldown = 1.15;
            this.turretFire(structure, target);
          }
        }
      }

      for (const zombie of zombies.zombies) {
        if (zombie.state === 'dead') continue;
        const distance = Math.hypot(zombie.model.position.x - structure.x, zombie.model.position.z - structure.z);
        if (distance < 2.15) {
          this.damageStructure(structure, zombie.damage * 0.55 * dt);
          if (structure.health <= 0) break;
        }
      }
    }
  }

  exportData() {
    return {
      built: this.structures.map((s) => ({ type: s.type, x: s.x, z: s.z, rotation: s.rotation, health: s.health })),
      shelters: this.shelters.map((s) => ({ id: s.id, discovered: s.discovered }))
    };
  }

  importData(data) {
    this.reset();
    if (!data) return;
    if (Array.isArray(data.shelters)) {
      for (const saved of data.shelters) {
        const shelter = this.shelters.find((s) => s.id === saved.id);
        if (shelter) shelter.discovered = Boolean(saved.discovered);
      }
    }
    if (Array.isArray(data.built)) {
      for (const saved of data.built) {
        const def = BUILD_TYPES[saved.type];
        if (!def) continue;
        const group = buildStructureMesh(saved.type);
        group.position.set(saved.x, 0, saved.z);
        group.rotation.y = saved.rotation || 0;
        this.scene.add(group);
        const box = new THREE.Box3(
          new THREE.Vector3(saved.x - 1.25, 0, saved.z - 1.25),
          new THREE.Vector3(saved.x + 1.25, 2.2, saved.z + 1.25)
        );
        this.colliders.push(box);
        const structure = {
          id: ++this.structureId,
          type: saved.type,
          x: saved.x,
          z: saved.z,
          rotation: saved.rotation || 0,
          health: Math.max(1, Number(saved.health) || def.health),
          maxHealth: def.health,
          group,
          box,
          cooldown: 0
        };
        group.userData.structure = structure;
        this.structures.push(structure);
      }
    }
  }
}
