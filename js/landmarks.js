
import * as THREE from 'three';

const MAT = {
  concrete: new THREE.MeshStandardMaterial({ color: '#8f918b', roughness: 0.95 }),
  asphalt: new THREE.MeshStandardMaterial({ color: '#3a3d40', roughness: 1 }),
  paint: new THREE.MeshStandardMaterial({ color: '#d9d6c3', roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: '#6c7378', roughness: 0.6, metalness: 0.55 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: '#3c4348', roughness: 0.65, metalness: 0.5 }),
  olive: new THREE.MeshStandardMaterial({ color: '#4a5238', roughness: 0.9 }),
  sand: new THREE.MeshStandardMaterial({ color: '#8a7a58', roughness: 1 }),
  rust: new THREE.MeshStandardMaterial({ color: '#7a4b32', roughness: 0.9 }),
  red: new THREE.MeshStandardMaterial({ color: '#a3322a', roughness: 0.8 }),
  glass: new THREE.MeshStandardMaterial({ color: '#7fa8b5', roughness: 0.2, metalness: 0.4, transparent: true, opacity: 0.55 }),
  jet: new THREE.MeshStandardMaterial({ color: '#5a636b', roughness: 0.5, metalness: 0.6 }),
  hazard: new THREE.MeshStandardMaterial({ color: '#c9a227', roughness: 0.85 })
};

function rngFactory(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function addCollider(world, x, z, w, d, h) {
  const b = new THREE.Box3(
    new THREE.Vector3(x - w / 2, 0, z - d / 2),
    new THREE.Vector3(x + w / 2, h, z + d / 2)
  );
  world.colliders.push(b);
  return b;
}

function hangar(group, x, z, rot, world) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.add(box(26, 8, 18, MAT.metal, 0, 0, 0));
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 26, 14, 1, false, 0, Math.PI), MAT.darkMetal);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 8;
  g.add(roof);
  g.add(box(10, 7, 0.4, MAT.darkMetal, 0, 0, 9));
  group.add(g);
  addCollider(world, x, z, 22, 18, 12);
}

function controlTower(group, x, z, world) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(box(9, 22, 9, MAT.concrete, 0, 0, 0));
  g.add(box(13, 3.5, 13, MAT.glass, 0, 22, 0));
  g.add(box(14, 0.6, 14, MAT.darkMetal, 0, 25.5, 0));
  const mast = box(0.4, 9, 0.4, MAT.metal, 0, 26, 0);
  g.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3b2f' }));
  beacon.position.y = 35.4;
  g.add(beacon);
  group.add(g);
  addCollider(world, x, z, 9, 9, 26);
}

function jet(group, x, z, rot, world, store = null) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.65, 15, 12), MAT.jet);
  body.rotation.x = Math.PI / 2;
  body.position.y = 1.35;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4, 12), MAT.jet);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 1.35, -9.4);
  g.add(nose);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.glass);
  canopy.position.set(0, 2.05, -4.2);
  g.add(canopy);
  const wing = box(13, 0.3, 4.2, MAT.jet, 0, 1.25, 0.6);
  g.add(wing);
  const tail = box(4.4, 0.25, 2.2, MAT.jet, 0, 2.2, 6.2);
  g.add(tail);
  const fin = box(0.25, 2.6, 2.4, MAT.jet, 0, 2.4, 6.3);
  g.add(fin);
  for (const sx of [-1, 1]) {
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.4, 10), MAT.darkMetal);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(sx * 1.7, 1.0, 4.4);
    g.add(engine);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  group.add(g);
  addCollider(world, x, z, 9, 17, 3);
  if (store) store.push({ group: g, home: new THREE.Vector3(x, 0, z), rot, phase: 'idle', timer: 0, target: null, cooldown: 0 });
}

function watchtower(group, x, z, world) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  for (const sx of [-1.3, 1.3]) {
    for (const sz of [-1.3, 1.3]) {
      g.add(box(0.35, 7.5, 0.35, MAT.darkMetal, sx, 0, sz));
    }
  }
  g.add(box(4.4, 0.35, 4.4, MAT.olive, 0, 7.4, 0));
  g.add(box(4.4, 2.4, 0.3, MAT.olive, 0, 7.7, 2.1));
  g.add(box(0.3, 2.4, 4.4, MAT.olive, 2.1, 7.7, 0));
  g.add(box(5.2, 0.35, 5.2, MAT.darkMetal, 0, 10.1, 0));
  group.add(g);
  addCollider(world, x, z, 4.6, 4.6, 9);
}


function turret(group, x, z, world, store) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(box(1.8, 1.1, 1.8, MAT.concrete, 0, 0, 0));
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.4, 12), MAT.darkMetal);
  post.position.y = 1.8;
  g.add(post);
  const head = new THREE.Group();
  head.position.y = 2.7;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1.7), MAT.olive);
  head.add(body);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.2, 8), MAT.darkMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.05, -1.6);
  head.add(barrel);
  const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff4d3d' }));
  sensor.position.set(0, 0.55, -0.4);
  head.add(sensor);
  g.add(head);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  group.add(g);
  addCollider(world, x, z, 2.2, 2.2, 2.6);
  store.push({ position: new THREE.Vector3(x, 2.95, z), head, sensor, cooldown: 0, target: null });
}

function props(seed) {
  const rnd = rngFactory(seed);
  const types = ['crate', 'barrel', 'sandbag', 'tent', 'antenna', 'generator', 'ammobox', 'tires', 'pallet', 'cone', 'floodlight', 'fuel'];
  const out = [];
  for (let i = 0; i < 150; i++) out.push({ type: types[i % types.length], r: rnd(), a: rnd() * Math.PI * 2, s: 0.8 + rnd() * 0.5 });
  return out;
}

function makeProp(p) {
  const g = new THREE.Group();
  switch (p.type) {
    case 'crate':
      g.add(box(1.3, 1.1, 1.3, MAT.olive));
      break;
    case 'barrel':
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 12), MAT.rust));
      break;
    case 'sandbag': {
      for (let i = 0; i < 3; i++) g.add(box(1.5, 0.32, 0.55, MAT.sand, 0, i * 0.32, 0));
      break;
    }
    case 'tent': {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.1, 2, 4), MAT.olive);
      t.rotation.y = Math.PI / 4;
      t.position.y = 1;
      g.add(t);
      break;
    }
    case 'antenna':
      g.add(box(0.25, 7, 0.25, MAT.metal, 0, 0, 0));
      g.add(box(2.2, 0.15, 0.15, MAT.metal, 0, 5.4, 0));
      break;
    case 'generator':
      g.add(box(1.8, 1.2, 1.0, MAT.darkMetal));
      g.add(box(0.5, 0.5, 0.4, MAT.metal, 0.8, 1.2, 0));
      break;
    case 'ammobox':
      g.add(box(0.9, 0.55, 0.6, MAT.olive));
      break;
    case 'tires':
      for (let i = 0; i < 3; i++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 8, 14), MAT.darkMetal);
        t.rotation.x = Math.PI / 2;
        t.position.y = 0.18 + i * 0.32;
        g.add(t);
      }
      break;
    case 'pallet':
      g.add(box(1.4, 0.15, 1.1, MAT.rust, 0, 0.1, 0));
      break;
    case 'cone':
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 10), MAT.hazard));
      break;
    case 'floodlight':
      g.add(box(0.2, 4.5, 0.2, MAT.metal, 0, 0, 0));
      g.add(box(1.1, 0.5, 0.5, MAT.darkMetal, 0, 4.5, 0));
      break;
    case 'fuel':
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 4, 16), MAT.rust));
      break;
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function buildLandmarks(scene, world) {
  const root = new THREE.Group();
  root.name = 'Landmarks';
  scene.add(root);

  const A = { x: 480, z: -520 };
  const B = { x: -520, z: 520 };
  const turrets = [];
  const jets = [];

  // Aeropuerto
  const apron = box(320, 0.12, 130, MAT.concrete, A.x, 0, A.z);
  root.add(apron);
  const runway = box(340, 0.16, 34, MAT.asphalt, A.x, 0.02, A.z - 30);
  root.add(runway);
  for (let i = -9; i <= 9; i++) {
    const dash = box(9, 0.02, 1.1, MAT.paint, A.x + i * 17, 0.19, A.z - 30);
    root.add(dash);
  }
  for (const side of [-1, 1]) {
    for (let i = -6; i <= 6; i++) {
      const lamp = box(0.6, 0.25, 0.6, MAT.hazard, A.x + i * 26, 0.19, A.z - 30 + side * 15);
      root.add(lamp);
    }
  }
  const taxi = box(120, 0.14, 18, MAT.asphalt, A.x + 150, 0.03, A.z + 5);
  root.add(taxi);

  controlTower(root, A.x + 205, A.z + 10, world);
  hangar(root, A.x - 70, A.z + 48, 0, world);
  hangar(root, A.x - 20, A.z + 48, 0, world);
  hangar(root, A.x + 40, A.z + 48, 0, world);
  const terminal = new THREE.Group();
  terminal.position.set(A.x + 150, 0, A.z + 55);
  terminal.add(box(60, 9, 18, MAT.concrete, 0, 0, 0));
  terminal.add(box(60, 3, 2.5, MAT.glass, 0, 6, -9));
  root.add(terminal);
  addCollider(world, A.x + 150, A.z + 55, 60, 18, 9);

  jet(root, A.x - 90, A.z - 30, 0, world, jets);
  jet(root, A.x - 40, A.z - 30, 0, world, jets);
  jet(root, A.x + 10, A.z - 30, 0, world, jets);
  jet(root, A.x + 70, A.z + 5, Math.PI / 2, world, jets);
  turret(root, A.x - 200, A.z - 55, world, turrets);
  turret(root, A.x + 200, A.z - 55, world, turrets);
  turret(root, A.x - 200, A.z + 45, world, turrets);
  turret(root, A.x + 200, A.z + 45, world, turrets);
  turret(root, A.x + 150, A.z + 15, world, turrets);
  turret(root, A.x - 20, A.z + 20, world, turrets);

  // Zona restringida (perímetro del aeropuerto)
  const R = { x: A.x, z: A.z, rx: 215, rz: 130 };
  const signs = [-1, 1];
  for (const sx of signs) {
    for (const sz of signs) {
      const g = new THREE.Group();
      g.position.set(A.x + sx * R.rx, 0, A.z + sz * R.rz);
      g.add(box(0.25, 3.2, 0.25, MAT.metal));
      const sign = box(3.4, 1.4, 0.16, MAT.hazard, 0, 2.6, 0);
      g.add(sign);
      root.add(g);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b2f' }));
      beacon.position.set(A.x + sx * R.rx, 4.2, A.z + sz * R.rz);
      root.add(beacon);
    }
  }
  for (let i = 0; i < 4; i++) {
    const gx = A.x + (i % 2 === 0 ? -R.rx : R.rx);
    const gz = A.z + (i < 2 ? -1 : 1) * 40;
    const gate = new THREE.Group();
    gate.position.set(gx, 0, gz);
    gate.add(box(0.4, 5.5, 0.4, MAT.darkMetal, -4.5, 0, 0));
    gate.add(box(0.4, 5.5, 0.4, MAT.darkMetal, 4.5, 0, 0));
    gate.add(box(9.4, 0.5, 0.5, MAT.red, 0, 5.4, 0));
    gate.add(box(7, 0.3, 0.3, MAT.hazard, 0, 4.6, 0));
    root.add(gate);
  }

  // Base militar
  const basePad = box(230, 0.1, 210, MAT.concrete, B.x, 0, B.z);
  root.add(basePad);
  const barracks = [[-60, -50], [-60, -10], [-60, 30], [20, -60], [80, -60]];
  for (const [dx, dz] of barracks) {
    const g = new THREE.Group();
    g.position.set(B.x + dx, 0, B.z + dz);
    g.add(box(28, 5.5, 10, MAT.olive, 0, 0, 0));
    g.add(box(30, 0.6, 12, MAT.darkMetal, 0, 5.5, 0));
    root.add(g);
    addCollider(world, B.x + dx, B.z + dz, 28, 10, 6);
  }
  const command = new THREE.Group();
  command.position.set(B.x + 30, 0, B.z + 30);
  command.add(box(20, 8, 16, MAT.concrete, 0, 0, 0));
  command.add(box(21, 0.8, 17, MAT.darkMetal, 0, 8, 0));
  command.add(box(2.2, 2.2, 0.4, MAT.hazard, 6, 6.2, -8.2));
  root.add(command);
  addCollider(world, B.x + 30, B.z + 30, 20, 16, 8);
  watchtower(root, B.x - 100, B.z - 90, world);
  watchtower(root, B.x + 100, B.z - 90, world);
  watchtower(root, B.x - 100, B.z + 90, world);
  watchtower(root, B.x + 100, B.z + 90, world);
  turret(root, B.x - 55, B.z - 85, world, turrets);
  turret(root, B.x + 55, B.z - 85, world, turrets);
  turret(root, B.x - 55, B.z + 85, world, turrets);
  turret(root, B.x + 55, B.z + 85, world, turrets);
  turret(root, B.x - 5, B.z - 25, world, turrets);

  const helipad = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.2, 24), MAT.asphalt);
  helipad.position.set(B.x - 15, 0.16, B.z + 75);
  root.add(helipad);
  const hMark = box(2, 0.03, 9, MAT.paint, B.x - 15, 0.28, B.z + 75);
  root.add(hMark);

  jet(root, B.x + 45, B.z - 20, Math.PI / 2, world, jets);
  jet(root, B.x + 45, B.z + 15, Math.PI / 2, world, jets);

  // Mástil de bandera y radar
  const radar = new THREE.Group();
  radar.position.set(B.x + 90, 0, B.z + 60);
  radar.add(box(1.6, 9, 1.6, MAT.metal));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(3.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.darkMetal);
  dish.rotation.x = Math.PI / 2.4;
  dish.position.y = 9.4;
  radar.add(dish);
  root.add(radar);
  addCollider(world, B.x + 90, B.z + 60, 2.4, 2.4, 9);

  // Valla perimetral simple
  for (const [cx, cz, len, horiz] of [[0, -105, 230, true], [0, 105, 230, true], [-115, 0, 210, false], [115, 0, 210, false]]) {
    const fence = box(horiz ? len : 0.18, 1.8, horiz ? 0.18 : len, MAT.darkMetal, B.x + cx, 0.2, B.z + cz);
    root.add(fence);
  }

  // Más de 150 objetos repartidos
  const extra = props(20261219);
  const spots = [
    { x: B.x, z: B.z, r: 120, n: 80 },
    { x: A.x, z: A.z, r: 150, n: 50 },
    { x: A.x + 150, z: A.z + 50, r: 60, n: 20 }
  ];
  let made = 0;
  for (const spot of spots) {
    const list = extra.slice(made, made + spot.n);
    made += spot.n;
    for (const p of list) {
      const angle = p.a;
      const dist = 12 + p.r * spot.r;
      const pr = makeProp(p);
      pr.position.set(spot.x + Math.cos(angle) * dist, 0.1, spot.z + Math.sin(angle) * dist);
      pr.rotation.y = p.r * Math.PI * 2;
      pr.scale.setScalar(p.s);
      root.add(pr);
    }
  }

  return { turrets, jets, zones: [{ x: A.x, z: A.z, r: 210, name: 'AEROPUERTO · ZONA RESTRINGIDA' }, { x: B.x, z: B.z, r: 150, name: 'BASE MILITAR' }], props: made };
}
