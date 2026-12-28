// Dead Horizon - Sangre en las paredes: al morir un infectado cerca de un muro, queda la salpicadura.
import * as THREE from 'three';

const G = () => window.__cloneXit;
const MAX = 90;

function splatTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const blob = (cx, cy, r, a) => {
    const g = x.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, `rgba(78,24,19,${a})`);
    g.addColorStop(0.6, `rgba(64,19,15,${a * 0.75})`);
    g.addColorStop(1, 'rgba(50,15,12,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  };
  blob(62, 58, 28, 0.95); blob(80, 72, 17, 0.85); blob(46, 74, 13, 0.8);
  for (let i = 0; i < 30; i++) blob(26 + Math.random() * 78, 24 + Math.random() * 82, 1.5 + Math.random() * 7, 0.9);
  for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(72,22,17,.6)'; x.fillRect(52 + i * 2, 66 + Math.random() * 8, 1.5 + Math.random() * 2.5, 16 + Math.random() * 44); }
  return new THREE.CanvasTexture(c);
}

export class BloodWalls {
  constructor(game) {
    this.game = game;
    this.decals = [];
    this.ray = new THREE.Raycaster();
    this.ray.far = 12;
    this.tex = splatTexture();
    this.geo = new THREE.PlaneGeometry(1, 1);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide });
    this.bind();
  }

  walls() {
    const g = G(); const list = [];
    if (g.bases && g.bases.shelters) for (const s of g.bases.shelters) if (s.group) list.push(s.group);
    if (g.bases && g.bases.structures) for (const st of g.bases.structures) if (st.group) list.push(st.group);
    return list;
  }

  bind() {
    const g = G(); if (!g || g._dhBlood || !g.zombies || typeof g.zombies.kill !== 'function') return;
    g._dhBlood = true;
    const orig = g.zombies.kill.bind(g.zombies);
    g.zombies.kill = (z, ...rest) => {
      const alive = z && z.state !== 'dead';
      const r = orig(z, ...rest);
      if (alive && z && z.model) this.splash(z.model.position);
      return r;
    };
  }

  splash(pos) {
    const g = G(); if (!g || !g.camera) return;
    try {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + Math.random() * 0.8;
        const dir = new THREE.Vector3(Math.cos(a), (Math.random() - 0.4) * 0.5, Math.sin(a)).normalize();
        this.ray.set(new THREE.Vector3(pos.x, pos.y + 1.0, pos.z), dir);
        const hits = this.ray.intersectObjects(this.walls(), true);
        if (!hits.length) continue;
        const hit = hits[0];
        if (!hit.face) continue;
        let n = hit.face.normal.clone ? hit.face.normal.clone() : hit.face.normal;
        if (hit.object.matrixWorld && n.transformDirection) n = n.transformDirection(hit.object.matrixWorld);
        const d = new THREE.Mesh(this.geo, this.mat);
        d.position.copy(hit.point).addScaledVector(n, 0.014);
        d.lookAt(d.position.clone().add(n));
        d.rotation.z = Math.random() * Math.PI;
        const s = 0.8 + Math.random() * 1.1;
        d.scale.set(s, s * (0.85 + Math.random() * 0.5), s);
        g.scene.add(d);
        this.decals.push(d);
      }
      while (this.decals.length > MAX) {
        const old = this.decals.shift();
        g.scene.remove(old);
      }
    } catch (e) { /* sin trazado */ }
  }
}

let booted = false;
(function boot() {
  if (booted) return;
  const g = G();
  if (g && g.scene && g.zombies) { booted = true; window.__dhBloodWalls = new BloodWalls(g); return; }
  requestAnimationFrame(boot);
})();
