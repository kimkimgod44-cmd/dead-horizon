import * as THREE from 'three';

// CLONE XIT - Cajas de suministro periódicas (cada 3 minutos, 3 cajas)
const INTERVAL = 180; // segundos

export class SupplyDrops {
  constructor(game) {
    this.game = game;
    this.timer = INTERVAL;
    this.wave = 0;
    this.active = [];
  }

  reset() {
    this.timer = INTERVAL;
    this.wave = 0;
    this.clear();
  }

  clear() {
    for (const key of this.active) {
      const entry = this.game.loot.crates.get(key);
      if (entry) {
        this.game.loot.scene.remove(entry.group);
        this.game.loot.crates.delete(key);
      }
    }
    this.active = [];
  }

  update(dt) {
    const g = this.game;
    if (!g || g.state !== 'playing' || !g.player || !g.loot) return;
    // ¿Alguien (tú u otro jugador) ya abrió una de las cajas del último lanzamiento?
    if (this.active.length) {
      const stillOpen = this.active.filter((k) => g.loot.crates.has(k));
      if (stillOpen.length < this.active.length) {
        const taken = this.active.length - stillOpen.length;
        this.announcePickup(taken);
        this.active = stillOpen;
      }
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = INTERVAL;
    this.drop();
  }

  drop() {
    const g = this.game;
    const loot = g.loot;
    const base = (g.bases?.shelters || []).find((s) => s.id === 'spawn') || { x: 0, z: 16 };
    const p = { x: base.x, z: base.z };
    this.wave++;
    const types = ['military', 'medical', 'industrial'];
    const key = `drop:${this.wave}:${Date.now().toString(36)}`;
    const group = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const spots = [{ x: -7, z: 9 }, { x: 7, z: 9 }, { x: 0, z: -2 }];
      const spot = spots[i % spots.length];
      const crate = loot.makeCrate(p.x + spot.x, 0, types[i % types.length]);
      crate.userData.supply = i === 0 ? 'ammo' : i === 1 ? 'health' : 'mixed';
      crate.position.z = p.z + spot.z;
      crate.userData.id = `${key}:${i}`;
      // Baliza vertical para verlas de lejos
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.22, 9, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: crate.userData.supply === 'health' ? '#ff6a5b' : crate.userData.supply === 'ammo' ? '#d9c777' : '#c7ff3d', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.y = 4.6;
      crate.add(beam);
      const light = new THREE.PointLight(crate.userData.supply === 'health' ? '#ff6a5b' : crate.userData.supply === 'ammo' ? '#d9c777' : '#c7ff3d', 0.8, 9, 2);
      light.position.y = 1.1;
      crate.add(light);
      group.add(crate);
    }
    // Almacenar en la misma lista de cajas que usa el sistema de recogida
    const cell = loot.cellOf(p.x, p.z);
    loot.crates.set(key, { group, cx: cell.cx, cz: cell.cz });
    loot.scene.add(group);
    this.active = [key];

    g.audio?.uiConfirm?.();
    g.depth3?.showToast('SUMINISTROS EN LA BASE: 1 de munición (dorada), 1 de vida (roja) y 1 mixta (verde).', 5600);
    if (g.player?.position) {
      g.zombies?.emitNoise(p, 18, 1, 'supply');
    }
  }

  announcePickup(taken) {
    const g = this.game;
    const name = g.multiplayer?.getAuthUser?.()?.username || 'Un superviviente';
    const text = taken >= 3
      ? '¡Se recogieron las 3 cajas de suministro!'
      : `${taken === 1 ? 'Una caja de suministro fue recogida' : taken + ' cajas de suministro fueron recogidas'}`;
    g.depth3?.showToast(text + ' · ' + name, 4200);
    g.multiplayer?.emit?.('supply_taken_local', { name, taken });
    g.multiplayer?.send?.({ type: 'supply_taken', name, taken });
  }

  // Tiempo restante para el próximo lanzamiento
  get nextIn() {
    return Math.max(0, this.timer);
  }
}
