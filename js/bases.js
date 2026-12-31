import * as THREE from 'three';
import { ITEMS } from './items.js';
import { terrainH, SEA_LEVEL } from './terrain.js';

const DH_TEST = typeof location !== 'undefined' && location.hostname.indexOf('dead-horizon-web-test') === 0;
// Altura del suelo donde se apoya la base: en pruebas el relieve de Costa Ceniza,
// en principal 0 como siempre. El terreno de pruebas se aplana bajo cada refugio.
export const baseGroundY = (x, z) => (DH_TEST ? Math.max(terrainH(x, z), SEA_LEVEL) : 0);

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
  },
  spikes: {
    name: 'Pinchos', icon: '✳', cost: { wood: 3, scrap: 3 }, health: 260, trap: true, noCollider: true,
    desc: 'Trampa barata. Hiere y frena a quien la pisa. Los infectados no la atacan.'
  },
  mine: {
    name: 'Mina explosiva', icon: '◎', cost: { scrap: 5, electronics: 2 }, health: 120, trap: true, noCollider: true, oneShot: true,
    desc: 'Explota al primer infectado que se acerca. Daño en área de 4,5 metros.'
  },
  door: {
    name: 'Puerta con código', icon: '▦', cost: { wood: 5, scrap: 6, electronics: 2 }, health: 950,
    desc: 'Puerta reforzada. Al usarla por primera vez eliges un código de 4 números.'
  },
  chest: {
    name: 'Cofre seguro', icon: '▣', cost: { wood: 6, scrap: 8 }, health: 700,
    desc: 'Guarda y retira materiales. Comparte el almacén seguro de la base.'
  },
  lamp: {
    name: 'Foco de base', icon: '●', cost: { scrap: 4, electronics: 2 }, health: 320,
    desc: 'Luz fuerte para la noche. Úsalo cerca para encenderlo o apagarlo.'
  }
};

const woodMat = () => new THREE.MeshStandardMaterial({ color: '#6f5334', roughness: 0.92 });
const metalMat = () => new THREE.MeshStandardMaterial({ color: '#3d4640', roughness: 0.48, metalness: 0.72 });

export function buildStructureMesh(type) {
  const group = new THREE.Group();
  if (type === 'spikes') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 2.1), metalMat());
    base.position.y = 0.06;
    base.receiveShadow = true;
    group.add(base);
    const spikeMat = new THREE.MeshStandardMaterial({ color: '#9aa19a', roughness: 0.35, metalness: 0.85 });
    for (let ix = -2; ix <= 2; ix++) {
      for (let iz = -2; iz <= 2; iz++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 5), spikeMat);
        spike.position.set(ix * 0.38, 0.33, iz * 0.38);
        spike.rotation.z = (Math.random() - 0.5) * 0.35;
        spike.rotation.x = (Math.random() - 0.5) * 0.35;
        spike.castShadow = true;
        group.add(spike);
      }
    }
  } else if (type === 'mine') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.16, 14), metalMat());
    body.position.y = 0.08;
    body.castShadow = true;
    group.add(body);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b1f' }));
    led.position.y = 0.19;
    led.userData.mineLed = true;
    group.add(led);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.35, 20), new THREE.MeshBasicMaterial({ color: '#ff3b1f', transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(ring);
  }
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
    // Refuerzo visible: placas de metal remachadas por ambas caras
    const plateMat = new THREE.MeshStandardMaterial({ color: '#59625c', roughness: 0.42, metalness: 0.78 });
    for (const side of [-0.14, 0.14]) for (const y of [0.55, 1.55]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.34, 0.05), plateMat);
      plate.position.set(0, y, side); plate.castShadow = true; group.add(plate);
      for (const x of [-1.02, -0.34, 0.34, 1.02]) {
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), metal);
        rivet.position.set(x, y, side + Math.sign(side) * 0.045); group.add(rivet);
      }
    }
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

  else if (type === 'door') {
    const frame = metalMat();
    for (const x of [-1.18, 1.18]) { const post=new THREE.Mesh(new THREE.BoxGeometry(0.22,2.35,0.28),frame); post.position.set(x,1.17,0); post.castShadow=true; group.add(post); }
    const top=new THREE.Mesh(new THREE.BoxGeometry(2.6,0.24,0.3),frame); top.position.y=2.35; group.add(top);
    const leaf=new THREE.Group(); leaf.position.set(-1.05,0,0);
    const panel=new THREE.Mesh(new THREE.BoxGeometry(2.1,2.15,0.14),new THREE.MeshStandardMaterial({color:'#4c5750',roughness:0.45,metalness:0.75}));
    panel.position.set(1.05,1.12,0); panel.castShadow=true; leaf.add(panel);
    for(const y of [0.45,1.12,1.8]){const bar=new THREE.Mesh(new THREE.BoxGeometry(2.0,0.16,0.06),frame);bar.position.set(1.05,y,0.11);leaf.add(bar);}
    const pad=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.46,0.08),new THREE.MeshStandardMaterial({color:'#202622',roughness:0.5,metalness:0.4}));
    pad.position.set(1.78,1.25,0.14); leaf.add(pad);
    const screen=new THREE.Mesh(new THREE.BoxGeometry(0.24,0.12,0.02),new THREE.MeshBasicMaterial({color:'#7dff9a'}));
    screen.position.set(1.78,1.39,0.19); leaf.add(screen);
    for(let r=0;r<3;r++)for(let c=0;c<3;c++){const k=new THREE.Mesh(new THREE.BoxGeometry(0.055,0.055,0.02),new THREE.MeshBasicMaterial({color:'#ffd453'}));k.position.set(1.7+c*0.08,1.24-r*0.09,0.19);leaf.add(k);}
    group.add(leaf); group.userData.doorLeaf=leaf; group.userData.doorScreen=screen;
  } else if (type === 'chest') {
    const body=new THREE.Mesh(new THREE.BoxGeometry(1.7,0.95,1.05),new THREE.MeshStandardMaterial({color:'#5a4630',roughness:0.75,metalness:0.25}));
    body.position.y=0.5; body.castShadow=true; group.add(body);
    const lid=new THREE.Group(); lid.position.set(0,0.98,-0.52);
    const lidMesh=new THREE.Mesh(new THREE.BoxGeometry(1.8,0.18,1.12),metalMat()); lidMesh.position.set(0,0.09,0.52); lidMesh.castShadow=true; lid.add(lidMesh); group.add(lid);
    for(const x of [-0.65,0,0.65]){const strap=new THREE.Mesh(new THREE.BoxGeometry(0.14,1.02,1.1),metalMat());strap.position.set(x,0.52,0);group.add(strap);}
    const lock=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.42,0.1),new THREE.MeshStandardMaterial({color:'#c9a227',roughness:0.35,metalness:0.85}));
    lock.position.set(0,0.78,0.58); group.add(lock);
    const glow=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.06,0.02),new THREE.MeshBasicMaterial({color:'#7dff9a'})); glow.position.set(0,0.78,0.64); group.add(glow);
    group.userData.chestLid=lid;
  } else if (type === 'lamp') {
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.1,3.1,8),metalMat()); pole.position.y=1.55; pole.castShadow=true; group.add(pole);
    const base=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.55,0.25,10),metalMat()); base.position.y=0.13; group.add(base);
    const head=new THREE.Mesh(new THREE.BoxGeometry(0.72,0.42,0.42),metalMat()); head.position.y=3.25; head.castShadow=true; group.add(head);
    const bulb=new THREE.Mesh(new THREE.BoxGeometry(0.56,0.28,0.04),new THREE.MeshBasicMaterial({color:'#fff0b8'})); bulb.position.set(0,3.25,0.23); group.add(bulb);
    const light=new THREE.PointLight('#ffe2a0',2.4,20,2); light.position.set(0,3.2,0.4); group.add(light);
    group.userData.lampLight=light; group.userData.lampBulb=bulb;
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
    this.shelters = SHELTERS.map((def) => ({ ...def, y: baseGroundY(def.x, def.z), discovered: false, group: null }));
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
    this.fortifyShelters();
  }

  createShelters() {
    for (const shelter of this.shelters) {
      const group = new THREE.Group();
      group.position.set(shelter.x, shelter.y, shelter.z);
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
      this.addShelterLantern(shelter, group);
      if (shelter.big) this.buildBigBase(shelter, group);
      else this.dressShelter(shelter, group);
      this.addWallWear(shelter, group);
    }
  }




  // Desgaste y daños en las paredes: grietas, desconchones, impactos, hollín y óxido escurrido
  addWallWear(shelter, group) {
    const crackMat = new THREE.MeshBasicMaterial({ color: '#23261f', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
    const holeMat = new THREE.MeshBasicMaterial({ color: '#14160f', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const sootMat = new THREE.MeshBasicMaterial({ color: '#1b1d18', transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
    const streakMat = new THREE.MeshBasicMaterial({ color: '#3a3730', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
    const chipMat = new THREE.MeshStandardMaterial({ color: '#6e6c62', roughness: 0.97 });
    const rebarMat = new THREE.MeshStandardMaterial({ color: '#6a4a34', roughness: 0.85, metalness: 0.5 });
    const R = (() => { let s = shelter.id.length * 977 + 13; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; })();

    const radius = shelter.big ? 26.2 : 9.6;
    const wallH = shelter.big ? 2.6 : 1.35;

    // Grietas y manchas verticales repartidas por el perímetro
    for (let i = 0; i < (shelter.big ? 26 : 14); i++) {
      const a = R() * Math.PI * 2;
      const x = Math.cos(a) * (radius + 0.03), z = Math.sin(a) * (radius + 0.03);
      const y = 0.3 + R() * (wallH - 0.5);
      const h = 0.5 + R() * 1.5;
      // grieta principal en zigzag con dos ramas
      const seg = document.createElement('canvas');
      const cw = 64, ch = 128;
      seg.width = cw; seg.height = ch;
      const sx = seg.getContext('2d');
      sx.strokeStyle = 'rgba(24,26,20,.92)'; sx.lineWidth = 2.2; sx.beginPath();
      let px = cw / 2, py = 0;
      sx.moveTo(px, py);
      while (py < ch) { px += (R() - 0.5) * 16; py += 8 + R() * 10; sx.lineTo(px, py); }
      sx.stroke();
      sx.lineWidth = 1.2;
      for (let b = 0; b < 2; b++) {
        sx.beginPath();
        const by = 30 + R() * 70, bx = cw / 2 + (R() - 0.5) * 10;
        sx.moveTo(bx, by);
        sx.lineTo(bx + (R() - 0.5) * 34, by + 18 + R() * 26);
        sx.stroke();
      }
      const tex = new THREE.CanvasTexture(seg);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.35 + R() * 0.5, h), mat);
      crack.position.set(x, y, z);
      crack.rotation.y = -a + Math.PI / 2;
      crack.position.y = Math.min(wallH - 0.35, y);
      group.add(crack);
    }

    // Manchas de hollín sobre los accesos y escurrimientos de óxido
    const gates = shelter.big ? [[0, 26.6], [0, -26.6]] : [[0, 9.8]];
    for (const [gx, gz] of gates) {
      for (let i = 0; i < 5; i++) {
        const sm = new THREE.Mesh(new THREE.PlaneGeometry(1.4 + R() * 1.6, 1.2 + R() * 1.4), sootMat);
        sm.position.set(gx + (R() - 0.5) * 4.2, 1.8 + R() * 0.6, gz + (gz > 0 ? 0.04 : -0.04));
        sm.rotation.y = gz > 0 ? 0 : Math.PI;
        group.add(sm);
      }
    }
    for (let i = 0; i < (shelter.big ? 16 : 8); i++) {
      const a = R() * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.PlaneGeometry(0.16 + R() * 0.2, 0.8 + R() * 1.4), streakMat);
      st.position.set(Math.cos(a) * (radius + 0.02), wallH - 0.6, Math.sin(a) * (radius + 0.02));
      st.rotation.y = -a + Math.PI / 2;
      group.add(st);
    }

    // Desconchones con varilla a la vista y escombro al pie del muro
    for (let i = 0; i < (shelter.big ? 8 : 4); i++) {
      const a = R() * Math.PI * 2;
      const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
      const y = 0.35 + R() * (wallH - 0.9);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.26 + R() * 0.3, 7), chipMat);
      hole.position.set(x, y, z);
      hole.rotation.y = -a + Math.PI / 2;
      group.add(hole);
      for (let r = 0; r < 3; r++) {
        const rebar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45 + R() * 0.35, 4), rebarMat);
        rebar.position.set(x, y - 0.1 + R() * 0.2, z);
        rebar.rotation.set((R() - 0.5) * 0.9, -a, Math.PI / 2 + (R() - 0.5) * 0.7);
        group.add(rebar);
      }
      for (let r = 0; r < 3; r++) {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13 + R() * 0.12, 0), chipMat);
        chunk.position.set(x + (R() - 0.5) * 1.2, 0.1, z + (R() - 0.5) * 1.2);
        chunk.rotation.set(R() * 3, R() * 3, R() * 3);
        chunk.castShadow = true;
        group.add(chunk);
      }
    }

    // Manchas de sangre seca: salpicaduras, chorretones y rastros de arrastre
    const bloodTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = 'rgba(74,22,18,0)'; x.fillRect(0, 0, 128, 128);
      const blob = (cx2, cy2, r) => {
        const g3 = x.createRadialGradient(cx2, cy2, 1, cx2, cy2, r);
        g3.addColorStop(0, 'rgba(74,22,18,.92)'); g3.addColorStop(0.6, 'rgba(62,18,15,.7)'); g3.addColorStop(1, 'rgba(48,14,12,0)');
        x.fillStyle = g3; x.beginPath(); x.arc(cx2, cy2, r, 0, Math.PI * 2); x.fill();
      };
      blob(58, 52, 26); blob(76, 66, 16); blob(46, 70, 12);
      for (let i = 0; i < 26; i++) blob(30 + R() * 70, 26 + R() * 70, 1.5 + R() * 6);
      for (let i = 0; i < 7; i++) { x.fillStyle = 'rgba(70,20,16,.55)'; x.fillRect(54 + i * 1.6, 60 + R() * 10, 1.4 + R() * 2, 18 + R() * 42); }
      return new THREE.CanvasTexture(c);
    })();
    const bloodMat = new THREE.MeshBasicMaterial({ map: bloodTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < (shelter.big ? 18 : 9); i++) {
      const a = R() * Math.PI * 2;
      const x = Math.cos(a) * (radius + 0.04), z = Math.sin(a) * (radius + 0.04);
      const y = 0.35 + R() * (wallH - 0.7);
      const size = 0.55 + R() * 1.1;
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(size, size), bloodMat);
      sp.position.set(x, y, z);
      sp.rotation.y = -a + Math.PI / 2;
      sp.rotation.z = (R() - 0.5) * 0.4;
      group.add(sp);
    }
    // Charco y rastro de arrastre en el piso junto a los accesos
    const poolMat = new THREE.MeshBasicMaterial({ color: '#3d1512', transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < (shelter.big ? 10 : 5); i++) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(0.5 + R() * 1.2, 10), poolMat);
      pool.rotation.x = -Math.PI / 2;
      const a2 = R() * Math.PI * 2, d2 = 8 + R() * (shelter.big ? 16 : 3);
      pool.position.set(Math.cos(a2) * d2, 0.21, Math.sin(a2) * d2);
      group.add(pool);
    }

    // Impactos de bala agrupados (marcas oscuras con borde claro)
    const holeTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const x = c.getContext('2d');
      const g2 = x.createRadialGradient(16, 16, 1, 16, 16, 15);
      g2.addColorStop(0, 'rgba(12,12,10,.98)');
      g2.addColorStop(0.55, 'rgba(28,26,22,.85)');
      g2.addColorStop(0.82, 'rgba(120,116,104,.45)');
      g2.addColorStop(1, 'rgba(120,116,104,0)');
      x.fillStyle = g2; x.beginPath(); x.arc(16, 16, 16, 0, Math.PI * 2); x.fill();
      return new THREE.CanvasTexture(c);
    })();
    const holeDecalMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < (shelter.big ? 34 : 16); i++) {
      const a = R() * Math.PI * 2;
      const x = Math.cos(a) * (radius + 0.015), z = Math.sin(a) * (radius + 0.015);
      const y = 0.4 + R() * (wallH - 0.6);
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.11 + R() * 0.07, 0.11 + R() * 0.07), holeDecalMat);
      d.position.set(x, y, z);
      d.rotation.y = -a + Math.PI / 2;
      group.add(d);
    }
  }

  // Defensas fijas: torretas automáticas, alambre, erizos checos, bloques y minas de aproximación
  fortifyShelters() {
    const metal = () => new THREE.MeshStandardMaterial({ color: '#414843', roughness: 0.5, metalness: 0.7 });
    const dark = () => new THREE.MeshStandardMaterial({ color: '#333833', roughness: 0.7, metalness: 0.35 });
    const wire = () => new THREE.MeshStandardMaterial({ color: '#565b52', roughness: 0.55, metalness: 0.8 });
    const concrete = () => new THREE.MeshStandardMaterial({ color: '#5c6159', roughness: 0.96 });
    const sandbag = () => new THREE.MeshStandardMaterial({ color: '#77705a', roughness: 0.97 });
    const box = (mat, sx, sy, sz, x, y, z, ry = 0, parent) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true;
      (parent || this.scene).add(m); return m;
    };

    // Torreta fija con munición infinita
    const turret = (shelter, ox, oz, label) => {
      const group = buildStructureMesh('turret');
      group.position.set(shelter.x + ox, shelter.y, shelter.z + oz);
      this.scene.add(group);
      const box3 = new THREE.Box3(
        new THREE.Vector3(shelter.x + ox - 0.8, shelter.y, shelter.z + oz - 0.8),
        new THREE.Vector3(shelter.x + ox + 0.8, shelter.y + 1.6, shelter.z + oz + 0.8)
      );
      this.colliders.push(box3);
      const st = {
        id: ++this.structureId, type: 'turret', x: shelter.x + ox, z: shelter.z + oz,
        rotation: 0, health: 1400, maxHealth: 1400, group, box: box3, cooldown: 0, fixed: true, baseTurret: label || shelter.name
      };
      group.userData.structure = st;
      this.structures.push(st);
      return st;
    };

    // Erizo checo: tres vigas cruzadas
    const hedgehog = (x, z, ry, y = 0) => {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 0.16), dark());
        b.rotation.set(Math.PI / 4, i * Math.PI / 3, Math.PI / 4);
        b.castShadow = true;
        g.add(b);
      }
      g.position.set(x, y + 0.55, z); g.rotation.y = ry || 0;
      this.scene.add(g);
      return g;
    };

    // Rollo de alambre de púas
    const wireCoil = (x, z, y = 0) => {
      const g = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 4, 14), wire());
        t.position.set(Math.sin(i * 1.2) * 0.12, 0.5 + Math.cos(i * 1.7) * 0.12, i * 0.24 - 0.5);
        t.rotation.y = 0.4;
        g.add(t);
      }
      g.position.set(x, y, z);
      this.scene.add(g);
      return g;
    };

    for (const shelter of this.shelters) {
      if (shelter.big) {
        // Cuatro torretas en las esquinas del recinto
        for (const [ax, az, l] of [[1, 1, 'Noreste'], [-1, 1, 'Noroeste'], [1, -1, 'Sureste'], [-1, -1, 'Suroeste']]) {
          turret(shelter, ax * 22.5, az * 22.5, l);
          // Foco de obra sobre cada torreta (sin luz dinámica: solo la carcasa encendida)
          const housing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.34),
            new THREE.MeshStandardMaterial({ color: '#8d948b', emissive: '#cfe0d2', emissiveIntensity: 0.75, roughness: 0.5 }));
          housing.position.set(shelter.x + ax * 22.5, shelter.y + 3.4, shelter.z + az * 22.5);
          this.scene.add(housing);
        }
        // Alambre sobre la mitad de los tramos del muro
        for (let i = 0; i < 40; i += 2) {
          const a = (i / 40) * Math.PI * 2;
          const da = Math.min(Math.abs(a), Math.abs(a - Math.PI), Math.abs(a - 2 * Math.PI));
          if (da < 0.25) continue;
          const x = shelter.x + Math.cos(a) * 26.5, z = shelter.z + Math.sin(a) * 26.5;
          const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.02, 4, 12), wire());
          t.position.set(x, shelter.y + 2.85, z); t.rotation.set(Math.PI / 2, 0, -a);
          this.scene.add(t);
        }
        // Erizos y alambre delante de los dos portones
        for (const side of [-1, 1]) {
          for (const o of [-3.4, 0, 3.4]) hedgehog(shelter.x + o, shelter.z + side * 30.5, o * 0.2, shelter.y);
          wireCoil(shelter.x - 5.6, shelter.z + side * 29.2, shelter.y);
          wireCoil(shelter.x + 5.6, shelter.z + side * 29.2, shelter.y);
          // Bloques de concreto para cerrar el paso a los vehículos
          box(concrete(), 1.1, 1.2, 1.1, shelter.x - 2.4, shelter.y + 0.6, shelter.z + side * 28.2, 0.1);
          box(concrete(), 1.1, 1.2, 1.1, shelter.x + 2.4, shelter.y + 0.6, shelter.z + side * 28.2, -0.1);
          // Minas de aproximación
          const mine = buildStructureMesh('mine');
          mine.position.set(shelter.x, shelter.y, shelter.z + side * 33);
          this.scene.add(mine);
          const mb = new THREE.Box3(
            new THREE.Vector3(shelter.x - 1.25, shelter.y, shelter.z + side * 33 - 1.25),
            new THREE.Vector3(shelter.x + 1.25, shelter.y + 0.3, shelter.z + side * 33 + 1.25)
          );
          const ms = {
            id: ++this.structureId, type: 'mine', x: shelter.x, z: shelter.z + side * 33,
            rotation: 0, health: 240, maxHealth: 240, group: mine, box: mb, cooldown: 0, trap: true, oneShot: true, fixed: true
          };
          mine.userData.structure = ms;
          this.structures.push(ms);
        }
        this.addEmergencyLights(shelter, [[22.5, 22.5], [-22.5, 22.5], [22.5, -22.5], [-22.5, -22.5], [0, 26.2], [0, -26.2]]);
        // Sacos de arena flanqueando los portones por dentro
        for (const side of [-1, 1]) {
          for (const s of [-1, 1]) {
            for (let r = 0; r < 2; r++) {
              for (let k = 0; k < 3; k++) {
                box(sandbag(), 0.8, 0.26, 0.46, shelter.x + s * (4.2 + k * 0.82), shelter.y + 0.13 + r * 0.26, shelter.z + side * 24.4, (s * 0.06) + (k % 2) * 0.05);
              }
            }
          }
        }
      } else {
        this.addEmergencyLights(shelter, [[7.4, 0.6], [-6.8, -3.2], [0, 9.6]]);
        // Refugios pequeños: dos torretas y una línea de alambre y erizos
        turret(shelter, 7.4, 0.6, 'Este');
        turret(shelter, -6.8, -3.2, 'Oeste');
        for (const [ox, oz] of [[-4.6, 9.4], [-1.6, 10.1], [1.6, 10.1], [4.6, 9.4]]) wireCoil(shelter.x + ox, shelter.z + oz, shelter.y);
        for (const [ox, oz] of [[-6.2, 10.6], [0, 11.2], [6.2, 10.6]]) hedgehog(shelter.x + ox, shelter.z + oz, ox * 0.1, shelter.y);
        for (let k = 0; k < 6; k++) box(sandbag(), 0.8, 0.26, 0.46, shelter.x - 2.5 + k * 0.82, shelter.y + 0.13, shelter.z - 9.6, 0.02);
        for (let r = 1; r < 2; r++) box(sandbag(), 0.8, 0.26, 0.46, shelter.x - 2.1 + r * 0.82, shelter.y + 0.39, shelter.z - 9.6, 0.02);
      }
    }
  }


  // Luces de emergencia intermitentes: se encienden solas cuando hay infectados cerca del refugio
  addEmergencyLights(shelter, spots) {
    const lensMat = new THREE.MeshStandardMaterial({ color: '#4a1f18', emissive: '#ff2e18', emissiveIntensity: 0.05, roughness: 0.4 });
    const cageMat = new THREE.MeshStandardMaterial({ color: '#2a2e2a', roughness: 0.6, metalness: 0.6 });
    const lights = [];
    for (const [ox, oz] of spots) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6), cageMat);
      post.position.y = 0.45; g.add(post);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.08, 8), cageMat);
      base.position.y = 0.92; g.add(base);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lensMat.clone());
      lens.position.y = 1.08; g.add(lens);
      const cage = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 4, 10), cageMat);
      cage.position.y = 1.08; cage.rotation.x = Math.PI / 2; g.add(cage);
      g.position.set(ox, 0, oz);
      const holder = new THREE.Group();
      holder.add(g);
      shelter.group.add(holder);
      // haz horizontal tenue que gira, como baliza de techo
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.7, 3.2, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: '#ff3b1f', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
      );
      beam.rotation.z = Math.PI / 2;
      beam.position.set(ox + 1.6, 1.9, oz);
      shelter.group.add(beam);
      lights.push({ lens, light: null, beam, phase: Math.random() * 6.28 });
    }
    shelter.emergency = { lights, active: false, level: 0, nextStrobe: 0 };
  }

  // Farol cálido del refugio: de noche es lo único que se ve desde lejos
  addShelterLantern(shelter, group) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 6), metalMat());
    post.position.set(2.4, 1.6, -3.6); post.castShadow = true; group.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), metalMat());
    arm.position.set(2.85, 3.12, -3.6); group.add(arm);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: '#c9b98a', emissive: '#ffc98a', emissiveIntensity: 1.6, roughness: 0.5 }));
    glass.position.set(3.22, 2.94, -3.6); group.add(glass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 8), metalMat());
    cap.position.set(3.22, 3.2, -3.6); group.add(cap);
    const light = new THREE.PointLight('#ffb877', 9, 18, 2);
    light.position.set(3.22, 2.85, -3.6);
    light.castShadow = false;
    group.add(light);
    shelter.light = light;
  }

  // Detalle del refugio de sobrevivientes: torre, tanque de agua, sacos, cajas, generador,
  // vehículo averiado, puesto médico, antena, letrero y cuerdas con ropa
  dressShelter(shelter, group) {
    const R = (() => { let s = 0; for (const ch of shelter.id) s += ch.charCodeAt(0); return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; })();
    const wood = () => new THREE.MeshStandardMaterial({ color: '#6b5133', roughness: 0.94 });
    const woodDark = () => new THREE.MeshStandardMaterial({ color: '#4a3a26', roughness: 0.95 });
    const metal = () => new THREE.MeshStandardMaterial({ color: '#4a524c', roughness: 0.55, metalness: 0.6 });
    const rust = () => new THREE.MeshStandardMaterial({ color: '#6e4a35', roughness: 0.92 });
    const canvasMat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.96 });
    const add = (mesh, x, y, z, ry = 0, rx = 0, rz = 0, parent = group) => {
      mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
    };
    const box = (mat, sx, sy, sz) => new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    const cyl = (mat, rt, rb, h, seg = 8) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);

    // Atalaya de vigilancia
    const tx = -7.4, tz = -6.2;
    const deckY = 3.1;
    for (const [ox, oz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
      add(box(wood(), 0.16, deckY, 0.16), tx + ox, deckY / 2, tz + oz, 0, (R() - 0.5) * 0.03, (R() - 0.5) * 0.03);
      this.colliders.push(new THREE.Box3(
        new THREE.Vector3(shelter.x + tx + ox - 0.18, shelter.y, shelter.z + tz + oz - 0.18),
        new THREE.Vector3(shelter.x + tx + ox + 0.18, shelter.y + deckY, shelter.z + tz + oz + 0.18)
      ));
    }
    add(box(woodDark(), 2.4, 0.14, 2.4), tx, deckY + 0.07, tz);
    for (const [ox, oz] of [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]]) add(box(wood(), 0.09, 0.9, 0.09), tx + ox, deckY + 0.52, tz + oz);
    for (const o of [-1.15, 1.15]) {
      add(box(wood(), 2.4, 0.08, 0.08), tx, deckY + 0.95, tz + o);
      add(box(wood(), 0.08, 0.08, 2.4), tx + o, deckY + 0.95, tz);
    }
    const roof = add(new THREE.Mesh(new THREE.ConeGeometry(1.95, 0.75, 4), canvasMat('#4b564a')), tx, deckY + 2.15, tz, Math.PI / 4);
    roof.scale.set(1, 1, 1);
    for (const o of [-1.15, 1.15]) add(cyl(wood(), 0.05, 0.05, 2.1, 5), tx + o, deckY + 1.15, tz + (o > 0 ? 1.1 : -1.0));
    const ladder = add(box(wood(), 0.7, 3.2, 0.06), tx + 1.35, deckY / 2, tz, 0, 0, 0.05); ladder.castShadow = false;
    for (let i = 0; i < 9; i++) add(box(woodDark(), 0.62, 0.05, 0.07), tx + 1.35, 0.28 + i * 0.34, tz);

    // Tanque de agua elevado con tubería
    const wx = 6.2, wz = -6.0;
    for (const [ox, oz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) add(cyl(metal(), 0.08, 0.1, 2.4, 6), wx + ox, 1.2, wz + oz);
    add(cyl(rust(), 1.25, 1.25, 1.7, 14), wx, 3.35, wz);
    add(new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), rust()), wx, 4.2, wz);
    for (const y of [2.9, 3.8]) add(new THREE.Mesh(new THREE.TorusGeometry(1.27, 0.035, 5, 16), metal()), wx, y, wz, 0, Math.PI / 2);
    add(cyl(metal(), 0.07, 0.07, 2.3, 6), wx - 1.05, 1.15, wz + 0.4);
    add(cyl(metal(), 0.07, 0.07, 1.1, 6), wx - 1.05, 0.35, wz + 0.4, 0, Math.PI / 2);
    this.colliders.push(new THREE.Box3(
      new THREE.Vector3(shelter.x + wx - 1.3, shelter.y, shelter.z + wz - 1.3),
      new THREE.Vector3(shelter.x + wx + 1.3, shelter.y + 2.4, shelter.z + wz + 1.3)
    ));

    // Sacos de arena alrededor de la fogata (media luna abierta hacia el centro)
    for (let i = 0; i < 12; i++) {
      const a = 0.35 + (i / 11) * (Math.PI * 1.3);
      const sx = 3.5 + Math.cos(a) * 2.2, sz = 2.5 + Math.sin(a) * 2.2;
      for (let row = 0; row < 2; row++) {
        const sack = add(box(canvasMat(row ? '#6d6650' : '#7d755c'), 0.74, 0.26, 0.44), sx, 0.13 + row * 0.26, sz, a + (R() - 0.5) * 0.18, 0, (R() - 0.5) * 0.08);
        sack.scale.x = 0.92 + R() * 0.16;
      }
    }

    // Cajas, barriles y bidones junto a la carpa de suministros
    for (let i = 0; i < 7; i++) {
      const bx = -2.4 + (R() - 0.5) * 3.4, bz = -2.0 + (R() - 0.5) * 2.2;
      const s = 0.42 + R() * 0.3;
      const crate = add(box(wood(), s, s, s), bx, s / 2, bz, R() * Math.PI);
      for (const o of [-s / 2 + 0.04, s / 2 - 0.04]) add(box(woodDark(), s * 1.02, 0.05, 0.05), bx, s / 2, bz, 0, 0, 0, crate.parent === group ? group : group).position.set(bx, s / 2 + o, bz);
    }
    for (let i = 0; i < 4; i++) {
      const bx = 5.6 + (R() - 0.5) * 0.9, bz = 3.2 + (i % 2) * 0.85 - 0.4;
      add(cyl(i % 3 === 0 ? rust() : metal(), 0.29, 0.29, 0.9, 12), bx, 0.45, bz);
      add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 5, 12), metal()), bx, 0.62, bz, 0, Math.PI / 2);
    }
    for (let i = 0; i < 3; i++) add(cyl(rust(), 0.17, 0.17, 0.6, 10), -4.6 + i * 0.45, 0.3, 5.6 + (R() - 0.5) * 0.4);

    // Generador con cables y foco de trabajo
    const gx = 6.4, gz = 1.2;
    add(box(metal(), 1.25, 0.8, 0.8), gx, 0.4, gz);
    add(box(woodDark(), 1.35, 0.1, 0.9), gx, 0.85, gz);
    add(cyl(metal(), 0.09, 0.09, 0.55, 8), gx + 0.5, 1.1, gz, 0, 0, 0);
    add(box(canvasMat('#2f3532'), 0.35, 0.28, 0.02), gx - 0.2, 0.45, gz + 0.41);
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const cable = add(new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.025, 4, 14, Math.PI), canvasMat('#20241f')), gx - 0.7 - t * 0.6, 0.06, gz + 0.4 + t * 0.5, t * 0.6, Math.PI / 2, 0);
      cable.castShadow = false;
    }
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#d8cba6', emissive: '#ffd9a0', emissiveIntensity: 1.4 }));
    bulb.position.set(gx - 1.6, 1.9, gz + 0.9); group.add(bulb);
    const bulbPost = add(cyl(metal(), 0.04, 0.05, 1.95, 6), gx - 1.6, 0.98, gz + 0.9);
    bulbPost.castShadow = false;

    // Vehículo averiado en la entrada
    const vx = -8.4, vz = 4.6;
    add(box(rust(), 1.85, 0.62, 3.9), vx, 0.72, vz, 0.35);
    add(box(canvasMat('#333a33'), 1.7, 0.5, 1.9), vx, 1.28, vz - 0.35, 0.35);
    for (const [ox, oz] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) {
      const w = add(cyl(canvasMat('#1d201c'), 0.34, 0.34, 0.22, 12), vx + ox, 0.34, vz + oz, 0.35, 0, Math.PI / 2);
      w.castShadow = true;
    }
    add(box(metal(), 1.9, 0.12, 0.3), vx, 0.55, vz + 1.98, 0.35);
    this.colliders.push(new THREE.Box3(
      new THREE.Vector3(shelter.x + vx - 1.2, shelter.y, shelter.z + vz - 2.2),
      new THREE.Vector3(shelter.x + vx + 1.2, shelter.y + 1.6, shelter.z + vz + 2.2)
    ));

    // Puesto médico: carpa blanca con cruz, camilla y cajas de vendas
    const mx = -6.2, mz = 6.0;
    const medTent = new THREE.Group();
    add(box(canvasMat('#9a9c92'), 2.6, 1.9, 2.4), 0, 0.95, 0, 0, 0, 0, medTent).castShadow = true;
    add(box(canvasMat('#6f7269'), 2.9, 0.12, 2.7), 0, 1.95, 0, 0, 0, 0, medTent);
    const crossMat = new THREE.MeshStandardMaterial({ color: '#8f3a31', roughness: 0.8 });
    add(box(crossMat, 0.5, 0.16, 0.02), 0, 1.35, 1.21, 0, 0, 0, medTent);
    add(box(crossMat, 0.16, 0.5, 0.02), 0, 1.35, 1.21, 0, 0, 0, medTent);
    add(box(canvasMat('#2a2f2a'), 0.8, 1.0, 0.04), 0.6, 0.5, 1.21, 0, 0, 0, medTent);
    medTent.position.set(mx, 0, mz); medTent.rotation.y = 0.4; group.add(medTent);
    const cot = add(box(metal(), 0.85, 0.1, 2.0), mx + 1.9, 0.62, mz + 0.5, 0.4);
    add(box(canvasMat('#8d8a7c'), 0.8, 0.08, 1.9), mx + 1.9, 0.7, mz + 0.5, 0.4);
    for (const [ox, oz] of [[-0.36, -0.9], [0.36, -0.9], [-0.36, 0.9], [0.36, 0.9]]) add(cyl(metal(), 0.03, 0.03, 0.6, 5), mx + 1.9 + ox, 0.3, mz + 0.5 + oz);
    for (let i = 0; i < 3; i++) add(box(canvasMat('#b9b6a8'), 0.36, 0.24, 0.3), mx + 2.9 + i * 0.1, 0.12 + i * 0.22, mz - 0.4, 0.3);

    // Antena de radio con luz roja que parpadea
    const ax = 0.6, az = -8.2;
    add(cyl(metal(), 0.05, 0.09, 7.2, 6), ax, 3.6, az);
    for (let i = 0; i < 3; i++) {
      add(box(metal(), 2.0 - i * 0.5, 0.05, 0.05), ax, 4.6 + i * 1.0, az);
      add(cyl(metal(), 0.02, 0.02, 0.7, 4), ax, 4.9 + i * 1.0, az);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#8f3a31', emissive: '#ff3b24', emissiveIntensity: 2 }));
    beacon.position.set(ax, 7.35, az); group.add(beacon);
    shelter.beacon = beacon;

    // Letrero del refugio con el nombre
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#2c312b'; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#8b8f82'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 496, 112);
    ctx.font = 'bold 52px sans-serif'; ctx.fillStyle = '#d5d2c4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(shelter.name.toUpperCase(), 256, 56);
    ctx.font = 'bold 26px sans-serif'; ctx.fillStyle = '#9aa094';
    ctx.fillText('ZONA SEGURA · SOBREVIVIENTES', 256, 98);
    const tex = new THREE.CanvasTexture(canvas);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    board.position.set(0, 2.3, 9.2); group.add(board);
    for (const o of [-1.55, 1.55]) add(cyl(wood(), 0.07, 0.07, 2.7, 6), o, 1.35, 9.2);

    // Cuerda con ropa tendida entre dos postes
    const lx = 8.4, lz = -2.4;
    for (const o of [-2.2, 2.2]) add(cyl(wood(), 0.06, 0.07, 2.5, 6), lx, 1.25, lz + o * 0.9);
    const line = add(box(canvasMat('#262a24'), 0.02, 0.02, 4.6), lx, 2.25, lz);
    line.castShadow = false;
    const cloths = ['#6c7268', '#7d7466', '#565f57', '#8a836f'];
    for (let i = 0; i < 4; i++) {
      const c = add(box(canvasMat(cloths[i]), 0.03, 0.62 + (i % 2) * 0.2, 0.7), lx + 0.01, 1.94, lz - 1.5 + i * 1.0, (R() - 0.5) * 0.12);
      c.castShadow = false;
    }

    // Neumáticos apilados y alambre de púas en la cerca
    for (let i = 0; i < 3; i++) {
      const t = add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 6, 12), canvasMat('#23261f')), -0.4, 0.14 + i * 0.28, 6.6 + (R() - 0.5) * 0.2, 0, Math.PI / 2);
      t.castShadow = true;
    }
    for (let i = 0; i < 10; i++) {
      const a = 0.5 + (i / 10) * (Math.PI * 1.6);
      add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 4, 8), metal()), Math.cos(a) * 9.7, 1.15, Math.sin(a) * 9.7, -a);
    }

    // Rastros secos en el piso
    const stain = new THREE.MeshStandardMaterial({ color: '#3d2924', roughness: 1, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.CircleGeometry(0.35 + R() * 0.7, 9), stain);
      s.rotation.x = -Math.PI / 2;
      s.position.set((R() - 0.5) * 13, 0.2, (R() - 0.5) * 13);
      group.add(s);
    }
  }


  updateEmergency(shelter, dt, zombies) {
    const e = shelter.emergency;
    if (!e) return;
    const now = performance.now();
    const radius = shelter.big ? 46 : 34;
    let near = 0, closest = 999;
    if (zombies && zombies.zombies) {
      for (const z of zombies.zombies) {
        if (z.state === 'dead' || !z.model) continue;
        const d = Math.hypot(z.model.position.x - shelter.x, z.model.position.z - shelter.z);
        if (d < radius) { near++; closest = Math.min(closest, d); }
      }
    }
    const level = closest < 14 ? 3 : closest < 26 ? 2 : near > 0 ? 1 : 0;
    e.level = level;
    e.active = level > 0;
    e.near = near; e.closest = closest;
    const on = e.active;
    // estrobo: ráfagas cortas cada vez más rápidas según la amenaza
    const period = level === 3 ? 0.42 : level === 2 ? 0.75 : 1.3;
    if (on && now >= e.nextStrobe) {
      e.strobe = !e.strobe;
      e.nextStrobe = now + (e.strobe ? 120 : period * 1000);
    }
    const lit = on && e.strobe;
    for (const l of e.lights) {
      const pulse = lit ? 1 : 0.04;
      if (l.lens && l.lens.material) l.lens.material.emissiveIntensity += (pulse * 3.2 - l.lens.material.emissiveIntensity) * Math.min(1, dt * 18);
      if (l.light) l.light.intensity += ((lit ? (level === 3 ? 16 : 11) : 0) - l.light.intensity) * Math.min(1, dt * 20);
      if (l.beam) {
        l.beam.material.opacity += ((lit ? 0.16 : 0) - l.beam.material.opacity) * Math.min(1, dt * 14);
        l.beam.rotation.y += dt * (level === 3 ? 3.4 : 1.6);
        l.beam.position.x = Math.sin(now * 0.001 * (level === 3 ? 1.8 : 0.9) + l.phase) * 1.4;
      }
    }
  }

  // Base grande del punto de aparición: perímetro, torres, contenedores, helipuerto y luces
  buildBigBase(shelter, group) {
    const concrete = new THREE.MeshStandardMaterial({ color: '#7d8378', roughness: 0.95 });
    const dark = new THREE.MeshStandardMaterial({ color: '#565e55', roughness: 0.7, metalness: 0.2 });
    const rust = new THREE.MeshStandardMaterial({ color: '#96684a', roughness: 0.9 });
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
          new THREE.Vector3(shelter.x + x - hx, shelter.y, shelter.z + z - hz),
          new THREE.Vector3(shelter.x + x + hx, shelter.y + 3.2, shelter.z + z + hz)
        ));
      }
      wall.material = i % 3 === 0 ? rust : dark;
      if (i % 2 === 0) box(concrete, 0.55, 3.4, 0.55, x, 1.7, z);
      // Malla metalica sobre el muro: oculta la base de los zombies
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.7),
        new THREE.MeshStandardMaterial({ color: '#3d4a42', transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.9 }));
      mesh.position.set(x, 3.45, z); mesh.rotation.y = -a + Math.PI / 2;
      group.add(mesh);
    }
    // Techo de red de camuflaje sobre la zona central
    const roof = new THREE.Mesh(new THREE.CircleGeometry(15, 24),
      new THREE.MeshStandardMaterial({ color: '#46523e', transparent: true, opacity: 0.5, side: THREE.DoubleSide, roughness: 1 }));
    roof.rotation.x = -Math.PI / 2; roof.position.y = 6.4;
    group.add(roof);
    for (const [mx, mz] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 6.4, 6), dark);
      mast.position.set(mx, 3.2, mz); group.add(mast);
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
        new THREE.Vector3(shelter.x + x - sx / 2, shelter.y, shelter.z + z - sz / 2),
        new THREE.Vector3(shelter.x + x + sx / 2, shelter.y + h, shelter.z + z + sz / 2)
      ));
    };
    solid(-20, -20, 4.4, 4.4, 8.5);
    solid(20, -20, 4.4, 4.4, 8.5);
    solid(-20, 20, 4.4, 4.4, 8.5);
    solid(20, 20, 4.4, 4.4, 8.5);
    solid(-9, -2, 4.8, 1.7, 1.4);
    solid(9, -2, 4.8, 1.7, 1.4);
    solid(0, 8, 6, 3, 2.2);
    solid(-14, 10, 4, 4, 2.4);
    solid(14, 10, 4, 4, 2.4);
    solid(-14, -10, 4, 4, 2.4);
    solid(14, -10, 4, 4, 2.4);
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


  attachHealthBar(structure) {
    const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#1c211d', transparent: true, opacity: 0.82, depthTest: false }));
    bg.scale.set(1.7, 0.16, 1); bg.position.y = structure.type === 'lamp' ? 3.85 : 2.75; bg.visible = false;
    const fg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#7dff9a', transparent: true, opacity: 0.95, depthTest: false }));
    fg.scale.set(1.6, 0.1, 1); fg.position.set(0, bg.position.y, 0.01); fg.visible = false;
    structure.group.add(bg); structure.group.add(fg);
    structure.healthBg = bg; structure.healthFg = fg;
    this.refreshHealthBar(structure);
  }
  refreshHealthBar(structure) {
    if (!structure.healthFg) return;
    const ratio = Math.max(0, Math.min(1, structure.health / Math.max(1, structure.maxHealth)));
    const show = ratio < 0.999;
    structure.healthBg.visible = show; structure.healthFg.visible = show;
    structure.healthFg.scale.x = Math.max(0.02, 1.6 * ratio);
    structure.healthFg.position.x = -(1.6 - structure.healthFg.scale.x) / 2;
    structure.healthFg.material.color.set(ratio > 0.55 ? '#7dff9a' : ratio > 0.28 ? '#ffd453' : '#ff5d4a');
  }
  applyLevelVisual(structure) {
    const old = structure.group.getObjectByName('dh-level-plates');
    if (old) structure.group.remove(old);
    if (!structure.level) return;
    const g = new THREE.Group(); g.name = 'dh-level-plates';
    const mat = new THREE.MeshStandardMaterial({ color: structure.level >= 3 ? '#c9a227' : '#778078', roughness: 0.38, metalness: 0.82 });
    for (let i = 0; i < structure.level; i++) {
      const y = 0.35 + i * 0.55;
      for (const side of [-0.2, 0.2]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.2, 0.06), mat);
        plate.position.set(0, y, side); plate.castShadow = true; g.add(plate);
      }
    }
    structure.group.add(g);
  }
  nearbyAction(position) {
    if (!position || this.buildMode) return null;
    let best = null, bestD = 3.6;
    for (const st of this.structures) {
      if (st.trap) continue;
      const d = Math.hypot(position.x - st.x, position.z - st.z);
      if (d < bestD) { best = st; bestD = d; }
    }
    if (!best) return null;
    const name = (BUILD_TYPES[best.type]?.name) || best.type;
    if (best.type === 'door') return { structure: best, label: best.open ? 'Cerrar puerta con código' : (best.code ? 'Abrir puerta con código' : 'Crear código de la puerta') };
    if (best.type === 'chest') return { structure: best, label: 'Usar cofre seguro (guardar / retirar materiales)' };
    if (best.type === 'lamp') return { structure: best, label: best.lampOn === false ? 'Encender foco de base' : 'Apagar foco de base' };
    if (best.health < best.maxHealth * 0.999) {
      const cost = this.repairCost(best);
      return { structure: best, label: `Reparar ${name} (${Math.ceil(best.health)}/${best.maxHealth}) · ${cost.scrap} chatarra${cost.wood ? ` + ${cost.wood} madera` : ''}` };
    }
    if (!best.fixed && (best.level || 0) < 3 && ['wall','barricade','turret','door','chest'].includes(best.type)) {
      return { structure: best, label: `Reforzar ${name} a nivel ${(best.level || 0) + 1} · ${4 + (best.level || 0) * 3} chatarra` };
    }
    return null;
  }
  repairCost(st) {
    const missing = Math.max(0, st.maxHealth - st.health);
    return { scrap: Math.max(1, Math.ceil(missing / 180)), wood: ['wall','barricade','door','chest'].includes(st.type) ? Math.max(1, Math.ceil(missing / 260)) : 0 };
  }
  useNearbyAction(position) {
    const action = this.nearbyAction(position);
    if (!action) return false;
    const st = action.structure;
    if (this.player?.playAction) this.player.playAction(st.type === 'chest' ? 'interact' : 'repair', 0.8);
    if (st.type === 'door') return this.useDoor(st);
    if (st.type === 'chest') return this.useChest(st);
    if (st.type === 'lamp') {
      st.lampOn = st.lampOn === false;
      const light = st.group.userData.lampLight, bulb = st.group.userData.lampBulb;
      if (light) light.intensity = st.lampOn ? 2.4 : 0;
      if (bulb) bulb.material.color.set(st.lampOn ? '#fff0b8' : '#596057');
      this.onToast?.(st.lampOn ? '● Foco encendido.' : '● Foco apagado.');
      return true;
    }
    if (st.health < st.maxHealth * 0.999) {
      const cost = this.repairCost(st);
      if (this.inventory.count('scrap') < cost.scrap || (cost.wood && this.inventory.count('wood') < cost.wood)) {
        this.onToast?.(`Faltan materiales para reparar: ${cost.scrap} chatarra${cost.wood ? ` y ${cost.wood} madera` : ''}.`);
        return true;
      }
      this.inventory.removeItem('scrap', cost.scrap);
      if (cost.wood) this.inventory.removeItem('wood', cost.wood);
      st.health = st.maxHealth; this.refreshHealthBar(st);
      this.onToast?.(`▲ ${BUILD_TYPES[st.type]?.name || 'Estructura'} reparado al 100%.`);
      return true;
    }
    const level = (st.level || 0) + 1, cost = 4 + (st.level || 0) * 3;
    if (this.inventory.count('scrap') < cost) { this.onToast?.(`Faltan ${cost} de chatarra para reforzar.`); return true; }
    this.inventory.removeItem('scrap', cost);
    st.level = level;
    st.maxHealth = Math.round((BUILD_TYPES[st.type]?.health || st.maxHealth) * (1 + level * 0.45));
    st.health = st.maxHealth;
    this.applyLevelVisual(st); this.refreshHealthBar(st);
    this.onToast?.(`▲ Reforzado a nivel ${level}: placas visibles y vida ${st.maxHealth}.`);
    return true;
  }
  useDoor(st) {
    if (st.open) { st.open = false; st.openTimer = 0; this.onToast?.('Puerta cerrada.'); return true; }
    const ask = st.code ? 'Escribe el código de 4 números de la puerta:' : 'Crea el código de 4 números de tu puerta:';
    const entered = window.prompt(ask, '');
    if (entered === null) return true;
    const code = String(entered).replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) { this.onToast?.('El código debe tener 4 números.'); return true; }
    if (!st.code) { st.code = code; this.onToast?.('● Código guardado. No lo olvides.'); }
    else if (code !== st.code) {
      const screen = st.group.userData.doorScreen; if (screen) screen.material.color.set('#ff5d4a');
      this.onToast?.('Código incorrecto.');
      return true;
    }
    st.open = true; st.openTimer = 7;
    const screen = st.group.userData.doorScreen; if (screen) screen.material.color.set('#7dff9a');
    this.onToast?.('● Puerta abierta por 7 segundos.');
    return true;
  }
  useChest(st) {
    const K = 'deadHorizon.stash.v1';
    let stash = {};
    try { stash = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { stash = {}; }
    const mine = {};
    for (const slot of this.inventory.slots || []) if (slot && ITEMS[slot.id]?.type === 'material') mine[slot.id] = (mine[slot.id] || 0) + slot.qty;
    const lid = st.group.userData.chestLid; if (lid) lid.rotation.x = -0.75;
    setTimeout(() => { if (lid) lid.rotation.x = 0; }, 1200);
    if (Object.keys(mine).length) {
      let n = 0;
      for (const [id, q] of Object.entries(mine)) { this.inventory.removeItem(id, q); stash[id] = (stash[id] || 0) + q; n += q; }
      try { localStorage.setItem(K, JSON.stringify(stash)); } catch (e) {}
      this.onToast?.(`▣ Cofre seguro: guardaste ${n} materiales.`);
    } else if (Object.values(stash).reduce((a, n) => a + n, 0) > 0) {
      let n = 0;
      for (const [id, q] of Object.entries(stash)) { const added = this.inventory.addItem(id, q); if (added > 0) { stash[id] -= added; n += added; if (stash[id] <= 0) delete stash[id]; } }
      try { localStorage.setItem(K, JSON.stringify(stash)); } catch (e) {}
      this.onToast?.(n ? `▣ Cofre seguro: retiraste ${n} materiales.` : 'No tienes espacio ni peso libre en la mochila.');
    } else this.onToast?.('El cofre seguro está vacío. Lleva materiales para guardarlos.');
    return true;
  }

  reset() {
    for (const structure of this.structures.filter((s) => !s.fixed)) {
      this.scene.remove(structure.group);
      const index = this.colliders.indexOf(structure.box);
      if (index !== -1) this.colliders.splice(index, 1);
    }
    this.structures = this.structures.filter((s) => s.fixed);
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
    this.ghost.position.set(x, baseGroundY(x, z), z);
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
    group.position.set(x, baseGroundY(x, z), z);
    group.rotation.y = this.rotation;
    this.scene.add(group);
    const box = new THREE.Box3(
      new THREE.Vector3(x - 1.25, baseGroundY(x, z), z - 1.25),
      new THREE.Vector3(x + 1.25, baseGroundY(x, z) + 2.2, z + 1.25)
    );
    if (!def.noCollider) this.colliders.push(box);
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
      cooldown: 0,
      trap: Boolean(def.trap)
    };
    structure.level = 0; structure.lampOn = true;
    group.userData.structure = structure;
    this.attachHealthBar(structure);
    this.structures.push(structure);
    if (this.player?.playAction) this.player.playAction(this.selectedType==='mine'?'mine':'build', this.selectedType==='mine'?1.1:0.9);
    if (this.onBuild) this.onBuild(structure, def);
    this.onToast?.(`${def.name} construido.`);
    return true;
  }

  damageStructure(structure, amount) {
    structure.health -= amount * (structure.fixed ? 0.35 : 0.6);
    this.refreshHealthBar(structure);
    if (structure.health <= 0) this.destroyStructure(structure);
  }

  destroyStructure(structure, silent = false) {
    const index = this.structures.indexOf(structure);
    if (index === -1) return;
    this.structures.splice(index, 1);
    this.scene.remove(structure.group);
    const cIndex = this.colliders.indexOf(structure.box);
    if (cIndex !== -1) this.colliders.splice(cIndex, 1);
    if (!silent) this.onToast?.('Una estructura del refugio fue destruida.');
  }

  turretFire(structure, zombie) {
    const from = structure.group.position.clone();
    from.y += 1.5;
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

  detonateMine(structure, zombies) {
    const R = 4.5;
    const from = new THREE.Vector3(structure.x, (structure.group ? structure.group.position.y : 0) + 0.3, structure.z);
    for (const zombie of zombies.zombies) {
      if (zombie.state === 'dead') continue;
      const d = Math.hypot(zombie.model.position.x - structure.x, zombie.model.position.z - structure.z);
      if (d > R) continue;
      this.onTurretHit?.(zombie, Math.round(170 * (1 - d / R)) + 40);
    }
    const dp = Math.hypot(this.player.position.x - structure.x, this.player.position.z - structure.z);
    if (dp < 3.6 && this.player.alive !== false) {
      this.player.damage(Math.round(14 + 26 * (1 - dp / 3.6)), from);
    }
    if (this.onMineBlast) this.onMineBlast(from);
    this.onToast?.('Mina detonada.');
    this.destroyStructure(structure, true);
  }

  update(dt, playerPosition, zombies) {
    for (const shelter of this.shelters) {
      if (shelter.fire) {
        const flame = shelter.fire.userData.flame;
        const light = shelter.fire.userData.fireLight;
        if (flame) flame.scale.y = 0.8 + Math.sin(performance.now() * 0.008 + shelter.x) * 0.22;
        if (light) light.intensity = 1.45 + Math.sin(performance.now() * 0.006) * 0.25;
      }
      if (shelter.beacon) {
        const p = Math.sin(performance.now() * 0.0035);
        shelter.beacon.material.emissiveIntensity = p > 0.4 ? 2.4 : 0.25;
        shelter.beacon.visible = true;
      }
      if (shelter.emergency) this.updateEmergency(shelter, dt, zombies);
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
      if (structure.type === 'door') {
        if (structure.open) { structure.openTimer = (structure.openTimer || 0) - dt; if (structure.openTimer <= 0) structure.open = false; }
        const leaf = structure.group.userData.doorLeaf;
        if (leaf) leaf.rotation.y += ((structure.open ? -1.85 : 0) - leaf.rotation.y) * Math.min(1, dt * 7);
        const idx = this.colliders.indexOf(structure.box);
        if (structure.open && idx !== -1) this.colliders.splice(idx, 1);
        if (!structure.open && idx === -1 && Math.abs(leaf?.rotation.y || 0) < 0.25) this.colliders.push(structure.box);
      }
      if (structure.type === 'lamp' && structure.lampOn !== false) {
        const light = structure.group.userData.lampLight;
        if (light) light.intensity = 2.3 + Math.sin(performance.now() * 0.01 + structure.x) * 0.12;
      }
      if (structure.type === 'campfire') {
        if (Math.hypot(playerPosition.x - structure.x, playerPosition.z - structure.z) < 4.5 && this.player.health < 100) {
          this.player.heal(4 * dt);
        }
      }
      if (structure.type === 'spikes') {
        structure.cooldown = (structure.cooldown || 0) - dt;
        if (structure.cooldown <= 0) {
          let touched = 0;
          for (const zombie of zombies.zombies) {
            if (zombie.state === 'dead') continue;
            if (Math.hypot(zombie.model.position.x - structure.x, zombie.model.position.z - structure.z) > 1.55) continue;
            touched++;
            this.onTurretHit?.(zombie, 16);
            zombie.speed = Math.min(zombie.speed, (zombie.baseSpeed || zombie.speed) * 0.45);
            zombie.slowTimer = 1.6;
          }
          if (touched) {
            structure.cooldown = 0.5;
            this.damageStructure(structure, 2 * touched);
          }
        }
      }
      if (structure.type === 'mine') {
        const led = structure.group.userData.mineLed;
        if (led) led.visible = Math.sin(performance.now() * 0.01) > -0.2;
        for (const zombie of zombies.zombies) {
          if (zombie.state === 'dead') continue;
          if (Math.hypot(zombie.model.position.x - structure.x, zombie.model.position.z - structure.z) > 1.75) continue;
          this.detonateMine(structure, zombies);
          break;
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
            const head = structure.group.userData.turretHead;
            if (head) head.rotation.y = Math.atan2(target.model.position.x - structure.x, target.model.position.z - structure.z);
            if (!structure.armed) {
              structure.armed = true;
              const audio = this.player && this.player.game ? this.player.game.audio : null;
              if (audio && audio.turretAlarm) audio.turretAlarm(0.7);
            }
            this.turretFire(structure, target);
          }
        }
      }

      if (!structure.trap) for (const zombie of zombies.zombies) {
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
      built: this.structures.filter((s) => !s.fixed).map((s) => ({ type: s.type, x: s.x, z: s.z, rotation: s.rotation, health: s.health, level: s.level || 0, code: s.code || null, lampOn: s.lampOn !== false })),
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
        const level = Math.max(0, Math.min(3, Math.floor(Number(saved.level) || 0)));
        const maxHealth = Math.round(def.health * (1 + level * 0.45));
        const safeHealth = Number.isFinite(health) ? Math.max(1, Math.min(maxHealth, health)) : maxHealth;
        const group = buildStructureMesh(saved.type);
        group.position.set(x, baseGroundY(x, z), z);
        group.rotation.y = safeRotation;
        this.scene.add(group);
        const box = new THREE.Box3(
          new THREE.Vector3(x - 1.25, baseGroundY(x, z), z - 1.25),
          new THREE.Vector3(x + 1.25, baseGroundY(x, z) + 2.2, z + 1.25)
        );
        if (!def.noCollider) this.colliders.push(box);
        const structure = {
          id: ++this.structureId,
          type: saved.type,
          x,
          z,
          rotation: safeRotation,
          health: safeHealth,
          maxHealth,
          level,
          code: typeof saved.code === 'string' && /^\d{4}$/.test(saved.code) ? saved.code : null,
          lampOn: saved.lampOn !== false,
          trap: Boolean(def.trap),
          group,
          box,
          cooldown: 0
        };
        group.userData.structure = structure;
        this.attachHealthBar(structure);
        this.applyLevelVisual(structure);
        if (structure.type === 'lamp' && !structure.lampOn) { const l = group.userData.lampLight; if (l) l.intensity = 0; const b = group.userData.lampBulb; if (b) b.material.color.set('#596057'); }
        this.structures.push(structure);
      }
    }
  }
}
