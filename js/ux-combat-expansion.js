// CLONE XIT - Expansión de Combate: Takedowns silenciosos, trampas, pings, háptica, rotación suave y cámara mejorada
import * as THREE from 'three';
import { terrainH } from './terrain.js';

export function initCombatExpansion(game) {
  const scene = game.scene;
  const camera = game.camera;
  const player = game.player;
  const zm = game.zombies;

  // -------------------------------------------------------------
  // 1. ELIMINAR CÁMARA 3 RÍGIDA Y FIJAR PRIMERA PERSONA / HOMBRO TÁCTICO
  // -------------------------------------------------------------
  game.firstPerson = true; // Por defecto primera persona inmersiva

  // Reemplazar la tercera persona lejana por una cámara al hombro táctica y cercana
  const origUpdateCamera = game.updateCamera.bind(game);
  game.updateCamera = (dt) => {
    // Si no está en primera persona, usar cámara al hombro cinematográfica (distancia corta, no cenital)
    if (!game.firstPerson && !game.drivingVehicle && player.alive) {
      game.pitch = THREE.MathUtils.clamp(game.pitch, -0.6, 0.85);
      const dist = 2.15; // Cerca del cuerpo, estilo Gears of War / Resident Evil
      const horizontal = Math.cos(game.pitch) * dist;
      const rightOffset = 0.48; // Ligeramente a la derecha del hombro

      const px = player.position.x + Math.sin(game.yaw) * horizontal + Math.cos(game.yaw) * rightOffset;
      const py = player.position.y + 1.58 - 0.4 * player.crouchAmt + Math.sin(game.pitch) * (dist * 0.7);
      const pz = player.position.z + Math.cos(game.yaw) * horizontal - Math.sin(game.yaw) * rightOffset;

      camera.position.lerp(new THREE.Vector3(px, py, pz), 1 - Math.pow(0.0001, dt));
      const lookTarget = new THREE.Vector3(
        player.position.x - Math.sin(game.yaw) * 12 + Math.cos(game.yaw) * (rightOffset * 0.5),
        player.position.y + 1.45 - Math.sin(game.pitch) * 10,
        player.position.z - Math.cos(game.yaw) * 12 - Math.sin(game.yaw) * (rightOffset * 0.5)
      );
      camera.lookAt(lookTarget);
      return;
    }
    origUpdateCamera(dt);
  };

  // -------------------------------------------------------------
  // 2. ROTACIÓN SUAVE DEL PERSONAJE (SLERP / LERP DE ÁNGULO)
  // -------------------------------------------------------------
  let currentTargetYaw = 0;
  const origApplyViewMode = game.applyViewMode ? game.applyViewMode.bind(game) : null;

  const angleDiff = (a, b) => {
    let diff = (a - b) % (Math.PI * 2);
    if (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > Math.PI) diff -= Math.PI * 2;
    return diff;
  };

  // -------------------------------------------------------------
  // 3. EJECUCIONES SILENCIOSAS POR LA ESPALDA (STEALTH TAKEDOWN)
  // -------------------------------------------------------------
  const tdPrompt = document.createElement('div');
  tdPrompt.id = 'takedown-prompt';
  tdPrompt.innerHTML = '<b>●</b><span>EJECUTAR EN SILENCIO</span>';
  document.body.appendChild(tdPrompt);

  let nearVictim = null;

  const performTakedown = () => {
    if (!nearVictim || !player.alive) return;
    const z = nearVictim;
    nearVictim = null;
    tdPrompt.classList.remove('active');

    // Sonido de cuchillada visceral
    if (game.audio) {
      try {
        if (!game.audio.ctx) game.audio.init && game.audio.init();
        const c = game.audio.ctx;
        if (c) {
          const t = c.currentTime;
          const osc = c.createOscillator(); const g = c.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(650, t);
          osc.frequency.exponentialRampToValueAtTime(120, t + 0.16);
          g.gain.setValueAtTime(0.25, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
          osc.connect(g).connect(game.audio.master || c.destination);
          osc.start(); osc.stop(t + 0.2);
        }
      } catch (_) {}
    }

    // Vibración táctil fuerte
    if (navigator.vibrate) navigator.vibrate([60, 40, 80]);

    // Eliminar zombi
    if (zm && zm.damage) {
      const p = z.model.position.clone();
      p.y += 1.4;
      zm.damage(z, 999, { zone: 'head', object: z.model, point: p, direction: camera.getWorldDirection(new THREE.Vector3()), stagger: true });
      if (game.effects && game.effects.bloodBurst) game.effects.bloodBurst(p, true);
    }
    if (game.depth3?.showToast) game.depth3.showToast('● ¡Eliminación silenciosa!', 2200);
  };

  tdPrompt.addEventListener('pointerdown', (e) => { e.preventDefault(); performTakedown(); });
  window.addEventListener('keydown', (e) => { if ((e.code === 'KeyE' || e.code === 'KeyF') && nearVictim) performTakedown(); });

  // -------------------------------------------------------------
  // 4. TRAMPAS DEFENSIVAS DESPLEGABLES (MINAS EXPLOSIVAS)
  // -------------------------------------------------------------
  const traps = [];
  const mineGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.08, 12);
  const mineMat = new THREE.MeshStandardMaterial({ color: '#2c332d', metalness: 0.8, roughness: 0.3 });
  let mineStock = 3;

  const placeTrap = () => {
    if (mineStock <= 0 || !player.alive) {
      if (game.depth3?.showToast) game.depth3.showToast('Sin minas disponibles.', 2000);
      return;
    }
    mineStock--; if(player.playAction)player.playAction('mine',1.1);
    const mesh = new THREE.Mesh(mineGeo, mineMat);
    const pp = player.position;
    mesh.position.set(pp.x, terrainH(pp.x, pp.z) + 0.04, pp.z);
    mesh.receiveShadow = true;
    scene.add(mesh);

    // Luz led parpadeante de la mina
    const led = new THREE.PointLight('#ff3b30', 0.8, 2.5);
    led.position.set(0, 0.08, 0);
    mesh.add(led);

    traps.push({ mesh, led, pos: mesh.position.clone(), active: true, armT: 1.5 });
    if (navigator.vibrate) navigator.vibrate(35);
    if (game.depth3?.showToast) game.depth3.showToast(`● Mina colocada. Restantes: ${mineStock}`, 2400);
  };

  const trapBtn = document.querySelector('.icon-btn-action[data-action="trap"], button[data-action="trap"], #btn-trap');
  if (trapBtn) trapBtn.addEventListener('click', placeTrap);
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyG' && !e.repeat && !player.inVehicle) placeTrap(); });

  // -------------------------------------------------------------
  // 5. MARCADOR TÁCTICO EN EL SUELO (TACTICAL PING)
  // -------------------------------------------------------------
  let currentPingMesh = null;
  const pingRingGeo = new THREE.RingGeometry(0.3, 0.5, 24);
  const pingRingMat = new THREE.MeshBasicMaterial({ color: '#c7ff3d', side: THREE.DoubleSide, transparent: true, opacity: 0.85 });

  const sendPing = () => {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hits = ray.intersectObjects(scene.children, true);
    const valid = hits.find(h => h.point && h.distance < 60);
    if (!valid) return;

    if (currentPingMesh) scene.remove(currentPingMesh);
    const ring = new THREE.Mesh(pingRingGeo, pingRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(valid.point.x, valid.point.y + 0.05, valid.point.z);
    scene.add(ring);
    currentPingMesh = ring;

    if (navigator.vibrate) navigator.vibrate(25);
    if (game.depth3?.showToast) game.depth3.showToast('● Marcador colocado', 2000);
    setTimeout(() => { if (currentPingMesh === ring) { scene.remove(ring); currentPingMesh = null; } }, 7000);
  };

  const markBtn = document.querySelector('.icon-btn-action[data-action="mark"], button[data-action="mark"], #btn-mark');
  if (markBtn) markBtn.addEventListener('click', sendPing);

  // -------------------------------------------------------------
  // 6. VIBRACIÓN HÁPTICA AL DISPARAR Y RECIBIR DAÑO
  // -------------------------------------------------------------
  const origFire = game.weapons?.fire?.bind(game.weapons);
  if (origFire) {
    game.weapons.fire = () => {
      const w = origFire();
      if (w && navigator.vibrate && performance.now() - (window.__dhVibeAt || 0) > 110) { window.__dhVibeAt = performance.now(); navigator.vibrate(18); }
      return w;
    };
  }

  // -------------------------------------------------------------
  // BUCLE DE ACTUALIZACIÓN (Takedowns, Minas y Rotación)
  // -------------------------------------------------------------
  let tickT = 0;
  const loop = () => {
    requestAnimationFrame(loop);
    if (game.state !== 'playing' || !player.alive) {
      tdPrompt.classList.remove('active');
      return;
    }

    const dt = 0.016;
    const pp = player.position;

    // A. Detección de víctima para ejecución silenciosa
    nearVictim = null;
    if (zm && zm.zombies) {
      for (const z of zm.zombies) {
        if (!z || z.state === 'dead' || !z.model) continue;
        const zp = z.model.position;
        const dist = Math.hypot(pp.x - zp.x, pp.z - zp.z);
        if (dist < 1.75) {
          // Verificar que estamos detrás del zombi (ángulo de visión de su espalda)
          const zDir = new THREE.Vector3(0, 0, 1).applyEuler(z.model.rotation);
          const toPlayer = new THREE.Vector3(pp.x - zp.x, 0, pp.z - zp.z).normalize();
          const dot = zDir.dot(toPlayer); // -1 = frente, +1 = espalda
          if (dot < -0.2 && z.state !== 'chase' && z.state !== 'attack') {
            nearVictim = z;
            break;
          }
        }
      }
    }
    tdPrompt.classList.toggle('active', !!nearVictim);

    // B. Lógica de minas explosivas
    for (let i = traps.length - 1; i >= 0; i--) {
      const t = traps[i];
      if (t.armT > 0) {
        t.armT -= dt;
        continue;
      }
      if (zm && zm.zombies) {
        for (const z of zm.zombies) {
          if (!z || z.state === 'dead' || !z.model) continue;
          const d = Math.hypot(z.model.position.x - t.pos.x, z.model.position.z - t.pos.z);
          if (d < 1.4) {
            // Detonar mina
            scene.remove(t.mesh);
            traps.splice(i, 1);
            if (game.effects && game.effects.explosion) game.effects.explosion(t.pos, 3.5);
            if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
            // Dañar zombis en área
            for (const other of zm.zombies) {
              if (!other || other.state === 'dead' || !other.model) continue;
              const od = Math.hypot(other.model.position.x - t.pos.x, other.model.position.z - t.pos.z);
              if (od < 5.5 && zm.damage) {
                zm.damage(other, 220 * (1 - od / 5.5), { zone: 'torso', object: other.model, point: other.model.position, direction: new THREE.Vector3(0, 1, 0), stagger: true });
              }
            }
            break;
          }
        }
      }
    }

    // C. Suavizado de giro del personaje en tercera persona al hombro
    if (!game.firstPerson && player.group) {
      const move = game.input.getMove();
      if (Math.hypot(move.x, move.y) > 0.1) {
        const moveAngle = Math.atan2(move.x, move.y);
        const targetAngle = game.yaw + Math.PI + moveAngle;
        const diff = angleDiff(targetAngle, player.group.rotation.y);
        player.group.rotation.y += diff * Math.min(1, dt * 11);
      } else {
        const diff = angleDiff(game.yaw + Math.PI, player.group.rotation.y);
        player.group.rotation.y += diff * Math.min(1, dt * 7);
      }
    }
  };
  loop();
}
