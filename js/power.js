import * as THREE from 'three';

// CLONE XIT - Generador y energía: da luz a la base pero hace ruido y gasta combustible
const K = 'cloneXit.power.v1';
const FUEL_PER_MIN = 1;          // un bidón dura 50 minutos de juego
const NOISE_RADIUS = 42;
const NOISE_EVERY = 22;          // segundos entre pulsos de ruido

export class Power {
  constructor(game) {
    this.game = game;
    this.units = [];
    this.fridges = [];             // generadores colocados
    this.saved = [];
    this.acc = 0;
    this.nightRun = false;
    this.noiseTimer = NOISE_EVERY;
    this._load();
    this._buildUI();
  }

  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 4200); }
  _load() { try { this.saved = JSON.parse(localStorage.getItem(K) || '[]'); } catch (e) { this.saved = []; } }
  _save() { try { localStorage.setItem(K, JSON.stringify(this.units.map((u) => ({ x: u.x, z: u.z, fuel: u.fuel, on: u.on })))); } catch (e) { /* sin almacenamiento */ } }

  _buildUI() {
    const b = document.createElement('button');
    b.id = 'gen-btn';
    b.type = 'button';
    b.style.cssText = 'display:none;position:fixed;right:16px;bottom:210px;z-index:58;padding:10px 14px;border-radius:12px;border:2px solid #c7ff3d;background:rgba(8,12,10,.92);color:#eef5ea;font:700 12px system-ui,sans-serif;letter-spacing:1px';
    b.textContent = 'GENERADOR';
    b.addEventListener('click', () => this.toggleNearest());
    document.body.appendChild(b);
    this.btn = b;
    const f = document.createElement('button');
    f.id = 'fridge-btn';
    f.type = 'button';
    f.style.cssText = 'display:none;position:fixed;right:16px;bottom:258px;z-index:58;padding:10px 14px;border-radius:12px;border:2px solid #8fd3ff;background:rgba(8,12,10,.92);color:#eef5ea;font:700 12px system-ui,sans-serif;letter-spacing:1px';
    f.textContent = 'NEVERA';
    f.addEventListener('click', () => this.useFridge());
    document.body.appendChild(f);
    this.fridgeBtn = f;
  }

  isNight() {
    const env = this.game.environment;
    if (!env) return true;
    const t = Number(env.time) || 0;
    return t < 6.6 || t > 18.4;
  }

  placeFridge() {
    const inv = this.game.inventory;
    if (!inv || inv.count('fridge') <= 0) { this.toast('Necesitas una nevera portátil. Aparece en el botín de las casas.'); return; }
    const g = this.game.player.group;
    const x = this.game.player.position.x + Math.sin(g.rotation.y || 0) * 2.4;
    const z = this.game.player.position.z + Math.cos(g.rotation.y || 0) * 2.4;
    inv.removeItem('fridge', 1);
    const geo = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.75), new THREE.MeshStandardMaterial({ color: 0xdfe4df, roughness: 0.5, metalness: 0.2 }));
    body.position.y = 0.9; geo.add(body);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), new THREE.MeshStandardMaterial({ color: 0x8a8f8a }));
    handle.position.set(0.42, 1.2, 0.42); geo.add(handle);
    const inside = new THREE.PointLight(0xbfe6ff, 0, 6, 2);
    inside.position.set(0, 1.1, 0.45); geo.add(inside);
    geo.position.set(x, 0, z);
    this.game.scene.add(geo);
    this.fridges.push({ x, z, group: geo, light: inside, stored: 0 });
    this.toast('Nevera colocada. Con el generador encendido puedes guardar comida.');
  }

  nearestFridge() {
    const p = this.game.player.position;
    let best = null, bd = 3.2;
    for (const f of this.fridges) {
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  powered(fridge) {
    return this.units.some((u) => u.on && this.isNight() && Math.hypot(u.x - fridge.x, u.z - fridge.z) < 8);
  }

  useFridge() {
    const near = this.nearestFridge();
    if (!near) { this.placeFridge(); return; }
    if (!this.powered(near)) { this.toast('La nevera no tiene corriente: acerca un generador encendido de noche.'); return; }
    const inv = this.game.inventory;
    if (inv.count('food') <= 0) { this.toast('No tienes comida que guardar.'); return; }
    inv.removeItem('food', 1);
    inv.addItem('food_conserved', 1);
    near.stored++;
    this.toast(`Comida guardada (${near.stored}). Se conserva y alimenta más.`);
  }

  // ---- colocar
  place() {
    const inv = this.game.inventory;
    if (!inv || inv.count('generator') <= 0) { this.toast('No tienes un generador. Se compra en la tienda o aparece en el botín.'); return; }
    const p = this.game.player.position;
    const dir = this.game.player.model ? Math.sin(this.game.player.group.rotation.y || 0) : 0;
    const x = p.x + Math.sin(this.game.player.group.rotation.y || 0) * 2.2;
    const z = p.z + Math.cos(this.game.player.group.rotation.y || 0) * 2.2;
    inv.removeItem('generator', 1);
    this.spawn(x, z, 60, true);
    this.toast('Generador colocado. Toca GENERADOR para encenderlo o apagarlo.');
  }

  spawn(x, z, fuel, on) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.8), new THREE.MeshStandardMaterial({ color: 0x8a3f24, roughness: 0.7, metalness: 0.25 }));
    body.position.y = 0.38; g.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.6), new THREE.MeshStandardMaterial({ color: 0x2b2b2b }));
    top.position.y = 0.82; g.add(top);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x4a4a4a }));
    pipe.position.set(0.36, 0.9, -0.2); g.add(pipe);
    const light = new THREE.PointLight(0xffd7a0, 0, 26, 1.4);
    light.position.set(0, 1.3, 0); g.add(light);
    g.position.set(x, 0, z);
    this.game.scene.add(g);
    const unit = { x, z, fuel: Number(fuel) || 0, on: !!on, group: g, light, noise: 0 };
    this.units.push(unit);
    this._save();
    return unit;
  }

  nearest() {
    const p = this.game.player.position;
    let best = null, bd = 3.4;
    for (const u of this.units) {
      const d = Math.hypot(u.x - p.x, u.z - p.z);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }

  toggleNearest() {
    const u = this.nearest();
    if (!u) { this.place(); return; }
    if (!u.on && u.fuel <= 0) {
      const inv = this.game.inventory;
      if (inv.count('fuel_can') > 0) { inv.removeItem('fuel_can', 1); u.fuel = 50; this.toast('Bidón cargado: 50 minutos de luz.'); }
      else { this.toast('El generador está seco. Necesitas un bidón.'); return; }
    }
    u.on = !u.on;
    u.light.intensity = u.on ? 2.1 : 0;
    this.toast(u.on ? 'Generador encendido. Hace ruido: los infectados lo oirán.' : 'Generador apagado.');
    this._save();
  }

  update(dt) {
    const g = this.game;
    if (!this.btn) return;
    const u = this.nearest();
    this.btn.style.display = u ? 'block' : 'none';
    if (u) this.btn.textContent = u.on ? (this.isNight() ? 'APAGAR GENERADOR' : 'ENCENDIDO (espera la noche)') : 'ENCENDER GENERADOR';
    const f = this.nearestFridge();
    if (this.fridgeBtn) {
      this.fridgeBtn.style.display = f ? 'block' : 'none';
      if (f) this.fridgeBtn.textContent = this.powered(f) ? `GUARDAR COMIDA (${f.stored})` : 'NEVERA SIN CORRIENTE';
    }
    for (const fr of this.fridges) fr.light.intensity = this.powered(fr) ? 0.5 : 0;
    if (g.state !== 'playing') return;
    const night = this.isNight();
    if (night !== this.nightRun) {
      this.nightRun = night;
      if (!night) this.toast('Amanece: el generador deja de gastar combustible hasta la noche.');
    }
    let anyOn = false;
    for (const unit of this.units) {
      if (!unit.on || !night) { unit.light.intensity = 0; continue; }
      anyOn = true;
      unit.fuel = Math.max(0, unit.fuel - (FUEL_PER_MIN / 60) * dt);
      unit.light.intensity = 1.9 + Math.sin(performance.now() * 0.012) * 0.18;
      if (unit.fuel <= 0) { unit.on = false; unit.light.intensity = 0; this.toast('El generador se quedó sin combustible.'); this._save(); }
    }
    if (!anyOn) { this.noiseTimer = NOISE_EVERY; return; }
    this.noiseTimer -= dt;
    if (this.noiseTimer <= 0) {
      this.noiseTimer = NOISE_EVERY;
      const p = g.player.position;
      const near = this.units.some((x) => x.on && Math.hypot(x.x - p.x, x.z - p.z) < NOISE_RADIUS);
      if (near && g.zombies && g.zombies.startHorde) {
        g.zombies.startHorde(4);
        this.toast('El ruido del generador ha atraído infectados.');
      }
    }
  }
}
