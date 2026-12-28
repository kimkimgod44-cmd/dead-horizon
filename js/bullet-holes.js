// Dead Horizon - Impactos de bala en las paredes: cada disparo deja marca donde pega.
// Usa el trazado de la cámara contra los refugios y estructuras cercanas, sin rayos caros.
import * as THREE from 'three';

const G = () => window.__cloneXit;
const MAX = 140;

export class BulletHoles {
  constructor(game) {
    this.game = game;
    this.decals = [];
    this.ray = new THREE.Raycaster();
    this.ray.far = 70;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(10,10,8,.98)'); g.addColorStop(0.5, 'rgba(26,24,20,.88)');
    g.addColorStop(0.8, 'rgba(138,132,118,.5)'); g.addColorStop(1, 'rgba(138,132,118,0)');
    x.fillStyle = g; x.beginPath(); x.arc(16, 16, 16, 0, Math.PI * 2); x.fill();
    this.tex = new THREE.CanvasTexture(c);
    this.geo = new THREE.PlaneGeometry(0.13, 0.13);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
    this.bind();
  }

  targets() {
    const g = G(); const list = [];
    const p = g.camera ? g.camera.position : null;
    const near = (x, z) => !p || Math.hypot(x - p.x, z - p.z) < 75;
    if (g.bases && g.bases.shelters) for (const s of g.bases.shelters) if (s.group && near(s.x || 0, s.z || 0)) list.push(s.group);
    if (g.bases && g.bases.structures) for (const st of g.bases.structures) if (st.group && near(st.x || 0, st.z || 0)) list.push(st.group);
    return list;
  }

  bind() {
    const g = G(); if (!g || g._dhHoles || typeof g.shoot !== 'function') return;
    g._dhHoles = true;
    const orig = g.shoot.bind(g);
    g.shoot = (...a) => {
      const before = g.weapons && g.weapons.current ? g.weapons.current.ammo : 0;
      const r = orig(...a);
      const after = g.weapons && g.weapons.current ? g.weapons.current.ammo : 0;
      if (after < before) this.place();
      return r;
    };
  }

  place() {
    const now = performance.now();
    if (now - (this._lastPlace || 0) < 90) return;
    this._lastPlace = now;
    const g = G(); if (!g || !g.camera) return;
    try {
      const dir = new THREE.Vector3(); g.camera.getWorldDirection(dir);
      // dispersión leve para que no queden todos en el mismo punto
      dir.x += (Math.random() - 0.5) * 0.012; dir.y += (Math.random() - 0.5) * 0.012; dir.z += (Math.random() - 0.5) * 0.012;
      dir.normalize();
      this.ray.set(g.camera.position, dir);
      const hits = this.ray.intersectObjects(this.targets(), true);
      if (!hits.length) return;
      const hit = hits[0];
      if (!hit.face || hit.distance > 60) return;
      let n = hit.face.normal.clone ? hit.face.normal.clone() : hit.face.normal;
      if (hit.object.matrixWorld && n.transformDirection) n = n.transformDirection(hit.object.matrixWorld);
      const d = new THREE.Mesh(this.geo, this.mat);
      d.position.copy(hit.point).addScaledVector(n, 0.012);

      d.lookAt(d.position.clone().add(n));
      d.rotation.z = Math.random() * Math.PI;
      const s = 0.75 + Math.random() * 0.6;
      d.scale.set(s, s, s);
      g.scene.add(d);
      this.decals.push(d);
      if (this.decals.length > MAX) {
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
  if (g && g.scene && g.camera) { booted = true; window.__dhBulletHoles = new BulletHoles(g); return; }
  requestAnimationFrame(boot);
})();
