// Dead Horizon - Clima detallado: bancos de niebla a ras de suelo, polvo en el aire,
// hojas que arrastra el viento y bruma de pantalla. Se apoya en el clima que ya trae el juego.
import * as THREE from 'three';

const G = () => window.__cloneXit;
const on = () => { try { return localStorage.getItem('dh.clima') !== '0'; } catch (e) { return true; } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function fogTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class WeatherDetails {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.enabled = true;
    this.time = 0;
    const tex = fogTexture();

    // Bancos de niebla: discos horizontales suaves que se arrastran
    this.banks = new THREE.Group();
    this.banks.name = 'dhFogBanks';
    this.bankMeshes = [];
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: '#b3b7b2' });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(16 + Math.random() * 14, 16 + Math.random() * 14), mat.clone());
      m.rotation.x = -Math.PI / 2;
      m.position.set((Math.random() - 0.5) * 90, 0.5 + Math.random() * 1.4, (Math.random() - 0.5) * 90);
      m.userData.spin = (Math.random() - 0.5) * 0.05;
      m.userData.drift = 0.15 + Math.random() * 0.35;
      m.userData.phase = Math.random() * 6.28;
      m.renderOrder = 2;
      this.banks.add(m);
      this.bankMeshes.push(m);
    }
    this.scene.add(this.banks);

    // Polvo y motas flotando cerca de la cámara
    const N = 220;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    this.dustOff = [];
    for (let i = 0; i < N; i++) {
      const p = [Math.random() * 40 - 20, Math.random() * 6 + 0.3, Math.random() * 40 - 20];
      this.dustOff.push(p);
      pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustMat = new THREE.PointsMaterial({ color: '#d9d6c8', size: 0.055, transparent: true, opacity: 0, depthWrite: false });
    this.dust = new THREE.Points(geo, this.dustMat);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);

    // Hojas secas que el viento arrastra
    this.leaves = [];
    const leafGeo = new THREE.PlaneGeometry(0.16, 0.1);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#7a6a45', roughness: 1, side: THREE.DoubleSide });
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(leafGeo, leafMat);
      m.position.set((Math.random() - 0.5) * 30, 0.2 + Math.random() * 2.5, (Math.random() - 0.5) * 30);
      m.userData.spin = new THREE.Vector3(Math.random() * 4, Math.random() * 3, Math.random() * 4);
      m.visible = false;
      this.scene.add(m); this.leaves.push(m);
    }

    // Bruma de pantalla (se tiñe según la niebla real)
    this.haze = document.createElement('div');
    this.haze.id = 'dh-haze';
    document.body.appendChild(this.haze);

    this.acc = 0;
    requestAnimationFrame((t) => this.loop(t));
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000); this.last = now;
    const g = G();
    if (!g || !g.environment || !g.player) return;
    const active = g.state === 'playing' && on();
    const lightMode = document.body.classList.contains('perf-flat') || document.body.classList.contains('dh-lite');
    this.lightMode = lightMode;
    this.banks.visible = active;
    this.dust.visible = active;
    if (this.haze) this.haze.style.opacity = active ? this.hazeOp || 0 : 0;
    if (!active) { for (const l of this.leaves) l.visible = false; return; }
    this.update(dt, g);
  }

  update(dt, g) {
    const env = g.environment;
    this.time += dt;
    const day = clamp(env.daylight ?? 1, 0, 1);
    const fogA = clamp(env.fogAmount ?? 0, 0, 1);
    const rain = clamp(env.rainAmount ?? 0, 0, 1);
    const cloud = clamp(env.cloudAmount ?? 0, 0, 1);
    const night = clamp(env.nightK ?? 0, 0, 1);
    const px = g.player.position.x, pz = g.player.position.z;
    const wx = env.wind ? Math.cos(env.windAngle || 0) * (env.windMag || 1) : 0.4;
    const wz = env.wind ? Math.sin(env.windAngle || 0) * (env.windMag || 1) : 0.2;

    // Bruma: mucha con niebla, algo de noche y con lluvia
    const fogOpacity = clamp(0.10 + fogA * 0.85 + rain * 0.2 + night * 0.22, 0, 0.95);
    for (let i = 0; i < this.bankMeshes.length; i++) {
      const m = this.bankMeshes[i];
      m.visible = !this.lightMode || i < 8;   // en modo ahorro solo la mitad de bancos
      m.material.opacity = fogOpacity * (this.lightMode ? 0.34 : 0.5);
      const drift = m.userData.drift * (0.5 + (env.windMag || 1));
      m.position.x += wx * drift * dt * 2.2;
      m.position.z += wz * drift * dt * 2.2;
      m.rotation.z += m.userData.spin * dt;
      // recentrar alrededor del jugador para que siempre haya niebla cerca
      const dx = m.position.x - px, dz = m.position.z - pz;
      if (dx > 55) m.position.x -= 110; else if (dx < -55) m.position.x += 110;
      if (dz > 55) m.position.z -= 110; else if (dz < -55) m.position.z += 110;
      m.position.y = 0.45 + Math.sin(this.time * 0.3 + m.userData.phase) * 0.18 + fogA * 0.4;
    }
    this.banks.position.y = 0;

    // Polvo: se ve de día, seco y con viento
    const baseDust = clamp((day * (1 - rain) * (0.25 + (env.windMag || 0) * 0.35)) * (1 - fogA * 0.5), 0, 0.5);
    const dustOp = this.lightMode ? baseDust * 0.35 : baseDust;
    this.dustMat.opacity = dustOp;
    if (dustOp > 0.01) {
      const arr = this.dust.geometry.attributes.position.array;
      for (let i = 0; i < this.dustOff.length; i++) {
        const b = this.dustOff[i];
        b[0] += wx * 0.5 * dt + Math.sin(this.time * 0.6 + i) * 0.02;
        b[1] += Math.sin(this.time * 0.9 + i * 1.7) * 0.08 * dt;
        b[2] += wz * 0.5 * dt + Math.cos(this.time * 0.5 + i) * 0.02;
        if (b[0] > 20) b[0] = -20; if (b[0] < -20) b[0] = 20;
        if (b[2] > 20) b[2] = -20; if (b[2] < -20) b[2] = 20;
        if (b[1] < 0.2) b[1] = 5.5; if (b[1] > 6) b[1] = 0.3;
        arr[i * 3] = px + b[0]; arr[i * 3 + 1] = b[1]; arr[i * 3 + 2] = pz + b[2];
      }
      this.dust.geometry.attributes.position.needsUpdate = true;
    }

    // Hojas: solo con viento y sin lluvia fuerte
    const leafOn = (env.windMag || 0) > 0.35 && rain < 0.5 && !this.lightMode;
    const gust = 0.6 + Math.abs(Math.sin(this.time * 0.7));
    for (const l of this.leaves) {
      l.visible = leafOn;
      if (!leafOn) continue;
      l.position.x += wx * 3.4 * gust * dt;
      l.position.z += wz * 3.4 * gust * dt;
      l.position.y += Math.sin(this.time * 3 + l.userData.spin.x) * 0.5 * dt;
      l.rotation.x += l.userData.spin.x * dt;
      l.rotation.y += l.userData.spin.y * dt;
      l.rotation.z += l.userData.spin.z * dt;
      const dx = l.position.x - px, dz = l.position.z - pz;
      if (Math.abs(dx) > 22 || Math.abs(dz) > 22 || l.position.y < 0.05) {
        l.position.set(px - wx * 18 + (Math.random() - 0.5) * 10, 0.3 + Math.random() * 2.4, pz - wz * 18 + (Math.random() - 0.5) * 10);
      }
    }

    // Tinte de la bruma según la hora y el clima
    const tint = night > 0.5 ? '150,160,170' : rain > 0.3 || fogA > 0.3 ? '178,182,180' : '196,190,172';
    this.hazeOp = clamp(fogA * 0.30 + rain * 0.12 + cloud * 0.05 + night * 0.06, 0, 0.4);
    if (this.haze) this.haze.style.background = `radial-gradient(120% 100% at 50% 55%, rgba(${tint},0) 42%, rgba(${tint},${(this.hazeOp).toFixed(2)}) 100%)`;
  }
}

// Arranque: espera a que el juego esté listo
let booted = false;
(function boot() {
  if (booted) return;
  const g = G();
  if (g && g.scene && g.environment && g.player) { booted = true; window.__dhWeatherDetails = new WeatherDetails(g); return; }
  requestAnimationFrame(boot);
})();
