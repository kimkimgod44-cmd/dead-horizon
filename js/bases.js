import * as THREE from 'three';
import { ITEMS } from './items.js';

export const SHELTERS = [
  { id: 'spawn', name: 'Base Central', x: 0, z: 16, big: true },
  { id: 'alpha', name: 'Refugio Alpha', x: 24, z: 24 },
  { id: 'bravo', name: 'Refugio Bravo', x: -132, z: 96 },
  { id: 'charlie', name: 'Refugio Charlie', x: 176, z: -72 }
];

export const BUILD_TYPES = {
  barricade: {
    name: 'Barricada', icon: '▤', cost: { wood: 4, scrap: 2 }, health: 540,
    desc: 'Cobertura baja que frena a los infectados.'
  },
  wall: {
    name: 'Muro reforzado', icon: '▥', cost: { wood: 6, scrap: 3 }, health: 830,
    desc: 'Defensa alta para cerrar accesos.'
  },
  campfire: {
    name: 'Fogata', icon: '△', cost: { wood: 3, scrap: 1 }, health: 250,
    desc: 'Ilumina y regenera salud en un radio de 4,5 metros.'
  },
  turret: {
    name: 'Torreta automática', icon: '⌖', cost: { scrap: 12, electronics: 4 }, health: 610,
    desc: 'Detecta y dispara a infectados en un radio de 20 metros.'
  }
};

const woodMat = () => new THREE.MeshStandardMaterial({ color: '#6f5334', roughness: 0.92 });
const metalMat = () => new THREE.MeshStandardMaterial({ color: '#3d4640', roughness: 0.48, metalness: 0.72 });

export function buildStructureMesh(type) {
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
      if (shelter.big) this.buildBigBase(shelter, group);
    }
  }

  // Base grande del punto de aparición: perímetro, torres, contenedores, helipuerto y luces
  buildBigBase(shelter, group) {
    const concrete = new THREE.MeshStandardMaterial({ color: '#5b6058', roughness: 0.95 });
    const dark = new THREE.MeshStandardMaterial({ color: '#3a403c', roughness: 0.7, metalness: 0.35 });
    const rust = new THREE.MeshStandardMaterial({ color: '#7a4c33', roughness: 0.9 });
    const sand = new THREE.MeshStandardMaterial({ color: '#8a7f63', roughness: 0.95 });
    const wood = () => new THREE.MeshStandardMaterial({ color: '#6f5334', roughness: 0.92 });
    const box = (mat, sx, sy, sz, x, y, z, ry = 0, parent = group) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.position.set(x, y, z); m.rotation.y = ry;
      m.castShadow = true; m.receiveShadow = true; parent.add(m);
      return m;
    };

    // Losa de concreto más amplia bajo toda la base
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 0.22, 40), concrete);
    slab.position.y = 0.11; slab.receiveShadow = true; group.add(slab);

    // Muro perimetral con dos portones abiertos al norte y al sur
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const da = Math.min(Math.abs(a), Math.abs(a - Math.PI), Math.abs(a - 2 * Math.PI));
      if (da < 0.25) continue; // portones este y oeste, anchos para sacar el auto
      const x = Math.cos(a) * 26.5, z = Math.sin(a) * 26.5;
      const wall = box(dark, 3.1, 2.6, 0.45, x, 1.3, z, -a + Math.PI / 2);
      {
        const ry = -a + Math.PI / 2;
        const hx = Math.abs(Math.cos(ry)) * 1.55 + Math.abs(Math.sin(ry)) * 0.3;
        const hz = Math.abs(Math.sin(ry)) * 1.55 + Math.abs(Math.cos(ry)) * 0.3;
        this.colliders.push(new THREE.Box3(
          new THREE.Vector3(shelter.x + x - hx, 0, shelter.z + z - hz),
          new THREE.Vector3(shelter.x + x + hx, 3.2, shelter.z + z + hz)
        ));
      }
      wall.material = i % 3 === 0 ? rust : dark;
      if (i % 2 === 0) box(concrete, 0.55, 3.4, 0.55, x, 1.7, z);
    }
    // Marco de los portones
    for (const side of [-1, 1]) {
      box(concrete, 0.7, 4, 0.7, -1.9, 2, side * 26.5);
      box(concrete, 0.7, 4, 0.7, 1.9, 2, side * 26.5);
      box(rust, 4.6, 0.5, 0.6, 0, 4.1, side * 26.5);
    }

    // Torres de vigilancia en dos esquinas
    const tower = (tx, tz) => {
      const g = new THREE.Group();
      g.position.set(tx, 0, tz);
      for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) box(dark, 0.28, 6.2, 0.28, lx, 3.1, lz, 0, g);
      box(concrete, 4, 0.3, 4, 0, 6.2, 0, 0, g);
      box(rust, 3.6, 1.0, 0.25, 0, 6.8, -1.8, 0, g);
      box(rust, 3.6, 1.0, 0.25, 0, 6.8, 1.8, 0, g);
      box(rust, 0.25, 1.0, 3.6, -1.8, 6.8, 0, 0, g);
      box(rust, 0.25, 1.0, 3.6, 1.8, 6.8, 0, 0, g);
      box(dark, 4.6, 0.18, 4.6, 0, 8.4, 0, 0, g);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffe9b8' }));
      lamp.position.set(0, 8.0, 0); g.add(lamp);
      // reflector
      const spot = new THREE.PointLight('#ffdca8', 1.4, 26, 2);
      spot.position.set(0, 8, 0); g.add(spot);
      group.add(g);
    };
    tower(-20, -20);
    tower(20, -20);
    tower(-20, 20);
    tower(20, 20);

    // Contenedores de suministros y barracones
    box(rust, 6.2, 2.6, 2.5, -11, 1.4, 6, 0.05);
    box(dark, 6.2, 0.12, 2.5, -11, 2.75, 6, 0.05);
    box(sand, 6.2, 2.6, 2.5, 11, 1.4, 6, -0.04);
    box(dark, 6.2, 0.12, 2.5, 11, 2.75, 6, -0.04);
    box(rust, 5.4, 2.2, 2.4, 0, 1.2, -12.5, 0);
    for (const bx of [-2.2, 2.2]) box(dark, 0.2, 1.8, 0.2, bx, 0.9, -11.4);
    box(dark, 5.2, 0.16, 2.2, 0, 2.4, -12.5);

    // Depósitos de combustible y generador
    for (const [x, z] of [[-6.5, -9], [-3.4, -9]]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.6, 14), sand);
      tank.position.set(x, 1.4, z); tank.castShadow = true; group.add(tank);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 14), dark);
      cap.position.set(x, 2.75, z); group.add(cap);
    }
    box(dark, 2.6, 1.8, 2.0, 6.5, 1.0, -9);
    for (let i = 0; i < 4; i++) box(rust, 2.6, 0.1, 0.1, 6.5, 0.5 + i * 0.35, -7.9);

    // Helipuerto con la H
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.14, 28), new THREE.MeshStandardMaterial({ color: '#4a4f49', roughness: 0.9 }));
    pad.position.set(0, 0.26, 4); pad.receiveShadow = true; group.add(pad);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.4, 5.0, 32), new THREE.MeshBasicMaterial({ color: '#d9d2a6', side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.34, 4); group.add(ring);
    box(new THREE.MeshBasicMaterial({ color: '#e8e2bd' }), 0.5, 0.02, 2.6, -1.1, 0.34, 4);
    box(new THREE.MeshBasicMaterial({ color: '#e8e2bd' }), 0.5, 0.02, 2.6, 1.1, 0.34, 4);
    box(new THREE.MeshBasicMaterial({ color: '#e8e2bd' }), 1.7, 0.02, 0.5, 0, 0.34, 4);

    // Mástiles de luz que iluminan la base de noche
    for (const [x, z] of [[-8, 10], [8, 10], [0, -6]]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 7.5, 8), dark);
      mast.position.set(x, 3.75, z); group.add(mast);
      box(dark, 1.0, 0.2, 0.7, x, 7.5, z);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.5), new THREE.MeshBasicMaterial({ color: '#fff0c2' }));
      glow.position.set(x, 7.38, z); group.add(glow);
      const pl = new THREE.PointLight('#ffe6b0', 1.1, 30, 2);
      pl.position.set(x, 7.2, z); group.add(pl);
    }

    // Sacos de arena y barricadas frente a los portones
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const bag = box(sand, 1.5, 0.55, 0.8, i * 1.55, 0.28, side * 16.6, 0.1);
        bag.rotation.z = 0.02;
        const bag2 = box(sand, 1.5, 0.55, 0.8, i * 1.55, 0.83, side * 16.6, 0.1);
        bag2.rotation.z = -0.02;
      }
    }

    // Banderas de la base
    for (const [x, z, c] of [[-18.5, 0, '#c7ff3d'], [18.5, 0, '#ff6b4a']]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 9, 6), dark);
      pole.position.set(x, 4.5, z); group.add(pole);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      cloth.position.set(x + 1.1, 8.2, z); group.add(cloth);
    }

    // Colisión de las piezas grandes (torres, contenedores, depósitos y generador)
    const solid = (x, z, sx, sz, h = 2.6) => {
      this.colliders.push(new THREE.Box3(
        new THREE.Vector3(shelter.x + x - sx / 2, 0, shelter.z + z - sz / 2),
        new THREE.Vector3(shelter.x + x + sx / 2, h, shelter.z + z + sz / 2)
      ));
    };
    solid(-13, -13, 4.4, 4.4, 8.5);
    solid(13, -13, 4.4, 4.4, 8.5);
    solid(-11, 6, 6.4, 2.7);
    solid(11, 6, 6.4, 2.7);
    solid(0, -12.5, 5.6, 2.6);
    solid(-6.5, -9, 2.4, 2.4);
    solid(-3.4, -9, 2.4, 2.4);
    solid(6.5, -9, 2.8, 2.2);

    shelter.bigBase = true;
    // ===== Mobiliario y servicios para los jugadores =====
    // Mesa de trabajo y banco de crafteo
    box(rust, 4.6, 0.16, 1.5, -9, 1.02, -2);
    for (const lx of [-11, -7]) box(dark, 0.16, 1.0, 1.3, lx, 0.5, -2);
    box(dark, 0.5, 0.35, 0.4, -10.6, 1.3, -2);   // yunque
    box(rust, 1.2, 0.12, 0.6, -8.2, 1.16, -2);   // caja de herramientas

    // Puesto médico: camilla, botiquín y luz
    box(sand, 2.4, 0.18, 0.9, 9, 0.9, -3);
    for (const lx of [8, 10]) box(dark, 0.12, 0.9, 0.8, lx, 0.45, -3);
    box(new THREE.MeshStandardMaterial({ color: '#e8e8e0', roughness: 0.8 }), 1.0, 0.35, 0.55, 9, 1.15, -3.6);
    const medLight = new THREE.PointLight('#bfe6ff', 1.1, 12, 2);
    medLight.position.set(9, 2.6, -3); group.add(medLight);

    // Depósito de agua elevado con tubería
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 4.2, 18), dark);
    tank.position.set(-16, 2.4, 8); tank.castShadow = true; group.add(tank);
    for (const [lx, lz] of [[-17.6, 6.4], [-14.4, 6.4], [-17.6, 9.6], [-14.4, 9.6]]) box(concrete, 0.3, 4.4, 0.3, lx, 2.2, lz);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.2, 10), metalMat());
    pipe.position.set(-13.2, 1.2, 8); pipe.rotation.z = Math.PI / 2.4; group.add(pipe);

    // Generador eléctrico con cableado y luz parpadeante
    box(rust, 2.4, 1.5, 1.3, 14, 0.85, 10);
    box(dark, 0.9, 0.7, 0.1, 14, 1.1, 9.3);
    const genLight = new THREE.PointLight('#ffb45c', 1.3, 10, 2);
    genLight.position.set(14, 2.2, 10); group.add(genLight);

    // Literas y zona de descanso bajo una lona
    for (let i = 0; i < 3; i++) {
      box(dark, 2.0, 0.14, 0.9, -18 + i * 2.3, 0.72, -9);
      box(dark, 2.0, 0.14, 0.9, -18 + i * 2.3, 1.74, -9);
      for (const lx of [-19, -17]) box(metalMat(), 0.1, 1.8, 0.1, -18 + i * 2.3 + (lx + 18), 0.9, -9);
      box(concrete, 2.0, 0.1, 0.9, -18 + i * 2.3, 0.9, -9);
    }
    box(rust, 8.2, 0.14, 5.2, -15, 2.95, -9);

    // Puesto de munición y armero
    box(dark, 3.0, 1.15, 1.0, 17, 0.68, -10);
    box(rust, 2.6, 0.1, 0.85, 17, 1.3, -10);
    for (const lx of [15.6, 18.4]) box(metalMat(), 0.14, 1.3, 0.9, lx, 0.65, -10);

    // Puesto de guardia con sacos de arena
    for (let i = 0; i < 6; i++) {
      const sx = -6 + (i % 3) * 1.5;
      const sy = 0.25 + Math.floor(i / 3) * 0.5;
      box(sand, 1.4, 0.5, 0.7, sx, sy, 22.5);
    }

    // Faroles del perímetro para iluminar de noche
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lx = Math.cos(a) * 23, lz = Math.sin(a) * 23;
      box(dark, 0.16, 3.2, 0.16, lx, 1.6, lz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffe6a8' }));
      bulb.position.set(lx, 3.3, lz); group.add(bulb);
      if (i % 2 === 0) {
        const pl = new THREE.PointLight('#ffd79a', 0.9, 14, 2);
        pl.position.set(lx, 3.3, lz); group.add(pl);
      }
    }

    // Radio de comunicación con antena
    box(dark, 0.2, 9, 0.2, 14, 4.5, -17);
    for (let i = 0; i < 3; i++) box(metalMat(), 2.2 - i * 0.5, 0.08, 0.08, 14, 6 + i * 1.1, -17);
    box(rust, 1.4, 1.2, 0.9, 13, 0.7, -17);

    // Caja de equipo nocturno: 5 miras de visión nocturna disponibles por defecto (se toman con E)
    {
      const crateMat = new THREE.MeshStandardMaterial({ color: '#2f4a3a', roughness: 0.7, metalness: 0.3 });
      box(crateMat, 1.5, 0.9, 0.9, 12, 0.67, -10.2);
      box(dark, 1.56, 0.1, 0.96, 12, 1.16, -10.2);
      const glowMat = new THREE.MeshBasicMaterial({ color: '#39ff6b' });
      box(glowMat, 0.5, 0.12, 0.02, 12, 0.75, -9.73);
      const nvLight = new THREE.PointLight('#39ff6b', 1.1, 8, 2);
      nvLight.position.set(12, 2.0, -10.2); group.add(nvLight);
    }

    // Hoguera central con bancos y tiendas de campaña
    {
      const stone = new THREE.MeshStandardMaterial({ color: '#4e4c43', roughness: 1 });
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22), stone);
        rock.position.set(Math.cos(a) * 1.0, 0.2, 6 + Math.sin(a) * 1.0); group.add(rock);
      }
      const logM = new THREE.MeshStandardMaterial({ color: '#3b2b1c', roughness: 1 });
      for (let i = 0; i < 5; i++) {
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 7), logM);
        lg.position.set(0, 0.3, 6); lg.rotation.z = Math.PI / 2; lg.rotation.y = (i / 5) * Math.PI; group.add(lg);
      }
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 8), new THREE.MeshBasicMaterial({ color: '#ff8a2b', transparent: true, opacity: 0.85 }));
      flame.position.set(0, 0.95, 6); group.add(flame);
      const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.9, 8), new THREE.MeshBasicMaterial({ color: '#ffe27a' }));
      flame2.position.set(0, 0.8, 6); group.add(flame2);
      const fireLight = new THREE.PointLight('#ff9a3c', 2.2, 16, 2);
      fireLight.position.set(0, 1.6, 6); group.add(fireLight);
      for (const a of [0.6, 2.2, 3.8, 5.4]) box(wood(), 2.2, 0.22, 0.5, Math.cos(a) * 3.4, 0.45, 6 + Math.sin(a) * 3.4, -a + Math.PI / 2);
      for (const tz of [-1.5, 3.5]) {
        const tent = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.2, 4), new THREE.MeshStandardMaterial({ color: '#5d6b4a', roughness: 0.95 }));
        tent.position.set(-22, 1.1, tz); tent.rotation.y = Math.PI / 4; tent.castShadow = true; group.add(tent);
      }
      // banderas en las torres
      for (const [fx, fz] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) {
        box(dark, 0.08, 3.2, 0.08, fx + 2.6, 9.8, fz);
        box(new THREE.MeshStandardMaterial({ color: '#8a1616', roughness: 0.8, side: THREE.DoubleSide }), 1.4, 0.8, 0.04, fx + 3.3, 11.0, fz);
      }
    }

    // Almacén (cofre compartido) y mástil de radio ya existente
    box(new THREE.MeshStandardMaterial({ color: '#4c3b24', roughness: 0.8 }), 1.8, 1.1, 1.0, -13.5, 0.7, -2);
    box(metalMat(), 1.9, 0.1, 1.1, -13.5, 1.28, -2);
    box(new THREE.MeshBasicMaterial({ color: '#ffd453' }), 0.4, 0.1, 0.02, -13.5, 0.85, -1.47);

    // Zona de vehículos con marcas pintadas
    box(concrete, 7, 0.06, 4.2, 18, 0.24, 14);
    for (let i = 0; i < 3; i++) box(sand, 0.15, 0.08, 3.8, 16 + i * 2, 0.26, 14);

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
    structure.health -= amount * (structure.fixed ? 0.35 : 0.6);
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
      built: this.structures.filter((s) => !s.fixed).map((s) => ({ type: s.type, x: s.x, z: s.z, rotation: s.rotation, health: s.health })),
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
      for (const saved of data.built.slice(0, 200)) {
        if (!saved || typeof saved !== 'object') continue;
        const def = BUILD_TYPES[saved.type];
        const x = Number(saved.x), z = Number(saved.z);
        if (!def || !Number.isFinite(x) || !Number.isFinite(z)) continue;
        const rotation = Number(saved.rotation);
        const health = Number(saved.health);
        const safeRotation = Number.isFinite(rotation) ? rotation : 0;
        const safeHealth = Number.isFinite(health) ? Math.max(1, Math.min(def.health, health)) : def.health;
        const group = buildStructureMesh(saved.type);
        group.position.set(x, 0, z);
        group.rotation.y = safeRotation;
        this.scene.add(group);
        const box = new THREE.Box3(
          new THREE.Vector3(x - 1.25, 0, z - 1.25),
          new THREE.Vector3(x + 1.25, 2.2, z + 1.25)
        );
        this.colliders.push(box);
        const structure = {
          id: ++this.structureId,
          type: saved.type,
          x,
          z,
          rotation: safeRotation,
          health: safeHealth,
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
