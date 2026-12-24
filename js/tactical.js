import * as THREE from 'three';

// CLONE XIT - Tácticas: Señalizador Ping en el terreno y Trampa de Clavos colocable
export class TacticalSystem {
  constructor(game) {
    this.game = game;
    this.pings = [];
    this.traps = [];
    this._initUI();
  }

  _initUI() {
    const bar = document.createElement('div');
    bar.id = 'tactical-bar';
    bar.style.cssText = 'position:fixed;left:18px;bottom:180px;z-index:56;display:flex;flex-direction:column;gap:8px;pointer-events:auto';
    bar.innerHTML = `
      <button id="btn-tac-ping" type="button" class="tac-btn" title="Marcar punto táctico" style="display:none">📍</button>
      <button id="btn-tac-trap" type="button" class="tac-btn" title="Colocar trampa de clavos (gasta 2 de chatarra)">🪤</button>
    `;
    document.body.appendChild(bar);

    document.getElementById('btn-tac-ping')?.addEventListener('click', () => this.placePing());
    document.getElementById('btn-tac-trap')?.addEventListener('click', () => this.placeTrap());

    window.addEventListener('keydown', (e) => {
      if (this.game.state !== 'playing') return;
      if (e.code === 'KeyT') { e.preventDefault(); this.placePing(); }
      if (e.code === 'KeyY') { e.preventDefault(); this.placeTrap(); }
    });
  }

  placePing() {
    const g = this.game;
    if (!g.player || !g.player.alive) return;
    const p = g.player.position;
    const dir = new THREE.Vector3();
    g.camera.getWorldDirection(dir);
    dir.y = 0; dir.normalize();

    // Punto objetivo 12 metros hacia el frente
    const tx = p.x + dir.x * 12;
    const tz = p.z + dir.z * 12;
    const ty = (g.world && g.world.terrainHeightAt ? g.world.terrainHeightAt(tx, tz) : p.y) + 0.1;

    // Crear marcador 3D (columna de luz naranja con haz vertical)
    const group = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.3, 0.55, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffa500, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    group.add(ring);

    const beamGeo = new THREE.CylinderGeometry(0.04, 0.04, 6, 12);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffa500, transparent: true, opacity: 0.65 });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 3;
    group.add(beam);

    group.position.set(tx, ty, tz);
    g.scene.add(group);

    const pingObj = { group, ring, beam, timer: 10 };
    this.pings.push(pingObj);

    // Audio cue y notificación
    if (g.audio && g.audio.noiseBurst) g.audio.noiseBurst(0.12, 1400, 1.2, 0.18);
    g.depth3?.showToast('Punto táctico marcado (10 s).', 2600);

    // Sincronizar en sala multijugador si está conectado
    if (g.multiplayer && g.multiplayer.isConnected) {
      g.multiplayer.send({ type: 'tactical_ping', x: tx, y: ty, z: tz });
    }
  }

  placeTrap() {
    const g = this.game;
    if (!g.player || !g.player.alive) return;
    const inv = g.inventory;
    if (!inv || inv.count('scrap') < 2) {
      g.depth3?.showToast('Necesitas 2 piezas de chatarra para armar una trampa de clavos.', 3400);
      return;
    }
    inv.removeItem('scrap', 2);

    const p = g.player.position;
    const tx = p.x;
    const tz = p.z;
    const ty = p.y + 0.04;

    const group = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x2e2f30, roughness: 0.8, metalness: 0.7 });
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xadb5bd, roughness: 0.3, metalness: 0.9 });

    // Tabla base
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.8), baseMat);
    group.add(base);

    // Clavos afilados verticales
    for (let ix = -0.3; ix <= 0.35; ix += 0.2) {
      for (let iz = -0.3; iz <= 0.35; iz += 0.2) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.14, 6), spikeMat);
        spike.position.set(ix + (Math.random() - 0.5) * 0.03, 0.08, iz + (Math.random() - 0.5) * 0.03);
        group.add(spike);
      }
    }

    group.position.set(tx, ty, tz);
    g.scene.add(group);

    this.traps.push({ group, x: tx, z: tz, uses: 3 });
    if (g.audio && g.audio.noiseBurst) g.audio.noiseBurst(0.18, 800, 1.5, 0.22);
    g.depth3?.showToast('Trampa de clavos colocada (3 usos).', 3000);
  }

  update(dt) {
    const g = this.game;
    const bar = document.getElementById('tactical-bar');
    if (bar) bar.style.display = (g.state === 'playing' && g.player && g.player.alive && !g.drivingVehicle) ? 'flex' : 'none';

    // 1. Actualizar pings
    for (let i = this.pings.length - 1; i >= 0; i--) {
      const p = this.pings[i];
      p.timer -= dt;
      p.ring.rotation.z += dt * 1.8;
      p.beam.material.opacity = Math.min(0.7, p.timer / 3);
      if (p.timer <= 0) {
        g.scene.remove(p.group);
        p.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
        this.pings.splice(i, 1);
      }
    }

    // 2. Comprobar infectados sobre trampas
    if (!g.zombies || !g.zombies.zombies) return;
    const zm = g.zombies;
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      for (const z of zm.zombies) {
        if (!z || z.state === 'dead' || !z.model) continue;
        const zp = z.model.position;
        if (Math.hypot(zp.x - tr.x, zp.z - tr.z) < 0.65) {
          // Daño severo e inmovilización/ralentización
          z.speed = Math.max(0.4, z.speed * 0.45);
          zm.damage(z, 48, { stagger: 2.2, bleed: 4 });
          tr.uses--;
          if (g.audio && g.audio.noiseBurst) g.audio.noiseBurst(0.15, 600, 1.8, 0.25);
          if (tr.uses <= 0) break;
        }
      }
      if (tr.uses <= 0) {
        g.scene.remove(tr.group);
        tr.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
        this.traps.splice(i, 1);
      }
    }
  }
}
