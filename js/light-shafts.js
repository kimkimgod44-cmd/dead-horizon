// Rayos de luz que entran entre huecos (haces de luz + polvo en el aire).
// Son mallas ligeras con textura degradada, aditivas, para que funcionen en celulares.
import * as THREE from 'three';

function makeBeamTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++) {
    const vy = Math.pow(1 - y / 255, 0.7);          // más fuerte arriba, se desvanece abajo
    for (let x = 0; x < 64; x++) {
      const vx = Math.pow(1 - Math.abs(x - 31.5) / 31.5, 1.6); // bordes suaves
      const a = vx * vy;
      const i = (y * 64 + x) * 4;
      img.data[i] = 255; img.data[i + 1] = 236; img.data[i + 2] = 190;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class LightShafts {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'light-shafts';
    scene.add(this.group);
    this.time = 0;

    const tex = makeBeamTexture();
    const mat = new THREE.MeshBasicMaterial({
      map: tex, color: 0xffffff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    this.beamMat = mat;

    // Haces repartidos alrededor del jugador (posiciones fijas en el espacio local)
    this.beams = [];
    const count = 16;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const r = 6 + Math.random() * 30;
      const w = 1.8 + Math.random() * 3.2;
      const h = 34 + Math.random() * 18;
      const geo = new THREE.PlaneGeometry(w, h, 1, 1);
      const m1 = new THREE.Mesh(geo, mat);
      const m2 = new THREE.Mesh(geo, mat);
      m2.rotation.y = Math.PI / 2;               // dos planos cruzados = volumen
      const holder = new THREE.Group();
      holder.add(m1, m2);
      holder.userData = { ox: Math.cos(a) * r, oz: Math.sin(a) * r, phase: Math.random() * 10, speed: 0.12 + Math.random() * 0.18 };
      this.group.add(holder);
      this.beams.push(holder);
    }

    // Polvo que flota en los haces
    const N = 220;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 30;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustGeo = pg;
    this.dustMat = new THREE.PointsMaterial({
      color: 0xfff2d0, size: 0.09, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false
    });
    this.dust = new THREE.Points(pg, this.dustMat);
    this.group.add(this.dust);
    this.group.visible = false;
  }

  // Se llama cada cuadro. sunPos/sunTarget vienen de la luz direccional del sol.
  update(dt, playerPos, moon, env) {
    this.time += dt;
    const daylight = env.daylight ?? 0;
    const cloud = env.cloudAmount ?? 0;
    const rain = env.rainAmount ?? 0;
    const strength = Math.max(0, daylight - 0.25) / 0.75 * (1 - cloud * 0.8) * (1 - rain * 0.9);
    this.group.visible = strength > 0.01;
    if (!this.group.visible) return;

    // Dirección del sol: desde el objetivo hacia la luz
    const sunDir = new THREE.Vector3().subVectors(moon.position, moon.target.position).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(up, sunDir.clone().negate());

    this.group.position.set(playerPos.x, 0, playerPos.z);

    const base = 0.22 * strength;
    this.beamMat.opacity = base;
    this.beamMat.color.setHSL(0.11, 0.6, 0.5 + strength * 0.2);

    for (const b of this.beams) {
      const d = b.userData;
      const sway = 1 + 0.12 * Math.sin(this.time * d.speed + d.phase);
      // el centro del haz queda hacia el sol desde el punto del suelo, para que caiga en diagonal
      b.position.set(d.ox + sunDir.x * 18, sunDir.y * 18, d.oz + sunDir.z * 18);
      b.quaternion.copy(q);
      b.children.forEach((m) => { m.position.y = 0; m.scale.set(sway, 1, 1); });
    }

    // Polvo: deriva con el viento y solo se nota dentro de los haces
    this.dustMat.opacity = 0.35 * strength;
    this.dust.position.set(0, 0, 0);
    const arr = this.dustGeo.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += dt * 0.25;
      arr[i + 1] -= dt * 0.12;
      if (arr[i + 1] < 0) arr[i + 1] = 30;
      if (arr[i] > 30) arr[i] = -30;
    }
    this.dustGeo.attributes.position.needsUpdate = true;
  }
}
