// CLONE XIT - Ayuda de apuntado automática (mira asistida)
import * as THREE from 'three';

const KEY_AIM = 'ux.aim.v1';
const DEFAULT = { enabled: true, strength: 62, radius: 0.085, maxDist: 70, xhColor: '#eaf2df', xhStyle: 'cross', xhSize: 100 };

class AimAssist {
  constructor() {
    this.cfg = { ...DEFAULT };
    try {
      const saved = JSON.parse(localStorage.getItem(KEY_AIM) || 'null');
      if (saved && typeof saved === 'object') this.cfg = { ...this.cfg, ...saved };
    } catch (_) {}
    this._cacheT = 0;
    this._cache = { x: 0, y: 0 };
    this._target = null;
    window.DHAimAssist = this;
    this._initRing();
    this.applyCrosshair();
  }

  applyCrosshair() {
    const c = this.cfg;
    const root = document.documentElement;
    root.style.setProperty('--xh-color', c.xhColor || '#eaf2df');
    root.style.setProperty('--xh-glow', hexToGlow(c.xhColor || '#eaf2df'));
    root.style.setProperty('--xh-size', String((c.xhSize || 100) / 100));
    document.body.classList.remove('xh-dot', 'xh-circle', 'xh-chevron', 'xh-tstyle', 'xh-thin');
    if (c.xhStyle && c.xhStyle !== 'cross') document.body.classList.add('xh-' + c.xhStyle);
  }

  _initRing() {
    this.ring = document.createElement('div');
    this.ring.id = 'aim-assist-ring';
    document.body.appendChild(this.ring);
    const tick = () => {
      requestAnimationFrame(tick);
      if (!this.ring) return;
      const on = this.cfg.enabled && this._target;
      this.ring.classList.toggle('on', !!on);
      this.ring.style.opacity = this.cfg.enabled ? '1' : '0';
    };
    tick();
  }

  save() {
    try { localStorage.setItem(KEY_AIM, JSON.stringify(this.cfg)); } catch (_) {}
  }

  // Devuelve el desplazamiento en NDC hacia el zombi más cercano dentro del cono de la mira
  offset(game) {
    if (!this.cfg.enabled) return { x: 0, y: 0 };
    const now = performance.now();
    if (now - this._cacheT < 16) return this._cache;
    this._cacheT = now;

    const cam = game.camera;
    const zs = game.zombies && game.zombies.zombies;
    if (!cam || !zs || !game.player || !game.player.alive) {
      this._target = null;
      return (this._cache = { x: 0, y: 0 });
    }
    const camPos = cam.position;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const radius = this.cfg.radius;
    let best = null;

    for (const z of zs) {
      if (!z || z.state === 'dead' || z.state === 'dying' || !z.model || !z.model.visible) continue;
      if (z._hideV !== undefined && z._hideV < 0.3) continue;
      const p = new THREE.Vector3();
      const parts = z.model.userData && z.model.userData.parts;
      if (parts && parts.torso) parts.torso.getWorldPosition(p);
      else p.copy(z.model.position).setY(z.model.position.y + 1.1);
      const dist = camPos.distanceTo(p);
      if (dist > this.cfg.maxDist || dist < 1.2) continue;
      const v = p.clone().project(cam);
      if (v.z > 1 || v.z < -1) continue;
      const d = Math.hypot(v.x * aspect, v.y);
      if (d > radius * (1 + 4 / Math.max(6, dist))) continue;
      if (game.rayWorldHit) {
        const dir = p.clone().sub(camPos).normalize();
        const wall = game.rayWorldHit(camPos.clone(), dir, dist);
        if (wall && wall.distance < dist - 1.2) continue;
      }
      const score = d + dist * 0.0004;
      if (!best || score < best.score) best = { ndcX: v.x, ndcY: v.y, dist, score, z };
    }

    this._target = best;
    if (!best) return (this._cache = { x: 0, y: 0 });
    const k = Math.max(0, Math.min(1, this.cfg.strength / 100));
    // A menor distancia, mayor magnetismo (hasta el doble del factor base)
    const boost = Math.min(1.6, 1 + 18 / Math.max(8, best.dist));
    return (this._cache = { x: best.ndcX * k * boost, y: best.ndcY * k * boost });
  }

  get locked() { return !!this._target; }
}

export const aimAssist = new AimAssist();

function hexToGlow(hex) {
  try {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},0.75)`;
  } catch (_) { return 'rgba(199,255,61,0.75)'; }
}
