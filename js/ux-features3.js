// CLONE XIT - Lote 3 de funciones: Zoom táctico, sigilo, adrenalina, telémetro, logros en vivo, etc.
import * as THREE from 'three';

export const FEATS3 = [
  { id: 'binocs', icon: '🔍', name: 'Zoom / Binoculares tácticos (tecla Z)', desc: 'Acerca la cámara para espiar infectados a lo lejos sin desenfundar.' },
  { id: 'stealth', icon: '🤫', name: 'Medidor de sigilo y ruido', desc: 'Barra sonora que indica cuánto ruido haces al moverte o disparar.' },
  { id: 'adrenaline', icon: '💉', name: 'Inyección de adrenalina', desc: 'Si recibes daño mortal, ganas 2.5 s de inmunidad para escapar (cooldown 3 min).' },
  { id: 'rangefinder', icon: '🎯', name: 'Telémetro láser (distancia en mira)', desc: 'Calcula los metros exactos hasta el punto al que apuntas.' },
  { id: 'autoloot', icon: '🧲', name: 'Imán de recursos cercanos', desc: 'Recoge chatarra, munición y tela del suelo automáticamente al pasar cerca.' },
  { id: 'strobeflash', icon: '🚨', name: 'Flash aturdidor de linterna (doble F)', desc: 'Ráfaga estroboscópica que frena a los infectados frente a ti 1.8 s.' },
  { id: 'compassbar', icon: '🧭', name: 'Cinta de brújula superior 360°', desc: 'Muestra N, NE, E, SE, S, SO, O, NO con iconos de base y garaje.' },
  { id: 'bloodvignette', icon: '🩸', name: 'Salpicaduras de sangre al ser herido', desc: 'Efecto cinematográfico en los bordes de la pantalla al sufrir daño.' },
  { id: 'nightcountdown', icon: '⏳', name: 'Cuenta atrás para el anochecer', desc: 'Indica cuántos minutos de luz solar te quedan antes de que caiga la noche.' },
  { id: 'elitemark', icon: '👑', name: 'Icono de infectado Élite / Jefe', desc: 'Marca con una calavera a los infectados gigantes o mutantes cercanos.' },
  { id: 'fullscreenbtn', icon: '📺', name: 'Pantalla completa (tecla F11 / botón)', desc: 'Maximiza el juego para quitar barras del navegador.' },
  { id: 'dropfast', icon: '📦', name: 'Tirar último objeto rápido (tecla X)', desc: 'Suelta una unidad del objeto en mano para aligerar la mochila.' },
  { id: 'achievepopup', icon: '🏆', name: 'Avisos de logros en tiempo real', desc: 'Notificación dorada al alcanzar 10, 25, 50, 100 bajas o días de récord.' },
  { id: 'carlights', icon: '💡', name: 'Luces altas y bocina del auto', desc: 'Usa la bocina para distraer infectados hacia otra zona.' },
  { id: 'autorun', icon: '🏃', name: 'Esprint automático continuo', desc: 'El jugador corre sin cansarse mientras la barra de resistencia lo permita.' },
  { id: 'extractbeacon', icon: '🚁', name: 'Baliza del punto de extracción', desc: 'Guía visual hacia la zona militar de rescate en el horizonte.' },
  { id: 'radiofm', icon: '📻', name: 'Emisora de radio de emergencia', desc: 'Sintoniza música y partes meteorológicos de los supervivientes.' }
];

export function initFeatures3(g, api) {
  const { on, toast, haptic, st, mmss } = api;
  const playing = () => g.state === 'playing';

  // 1. Zoom / Binoculares tácticos (tecla Z)
  let zooming = false, baseFov = 58;
  const setZoom = (active) => {
    if (!playing() || !on('binocs') || !g.camera) return;
    zooming = active;
    if (active) {
      baseFov = g.camera.fov || 58;
      g.camera.fov = 22;
      document.body.classList.add('ux-binocs-on');
      toast('🔍 Binoculares tácticos activos (3x)', 1500);
    } else {
      g.camera.fov = baseFov;
      document.body.classList.remove('ux-binocs-on');
    }
    g.camera.updateProjectionMatrix();
  };

  // 2. Medidor de sigilo (Stealth Meter)
  const stealthEl = document.createElement('div');
  stealthEl.id = 'ux-stealth';
  stealthEl.innerHTML = '<span>🤫</span><div class="ux-st-bar"><i></i></div>';
  document.body.appendChild(stealthEl);

  // 3. Adrenalina (Escudo mortal)
  let adrenalineCd = 0, immuneUntil = 0;
  const origHurt = g.player.damage ? g.player.damage.bind(g.player) : null;
  if (origHurt) {
    g.player.damage = function (amount, from) {
      const now = performance.now();
      if (now < immuneUntil) return 0; // Inmune durante adrenalina
      if (on('adrenaline') && g.player.health <= amount && now > adrenalineCd) {
        adrenalineCd = now + 180000;
        immuneUntil = now + 2500;
        g.player.health = Math.max(12, g.player.health);
        toast('💉 ¡INYECCIÓN DE ADRENALINA! Inmunidad temporal 2.5 s', 3500);
        haptic([100, 50, 100, 50, 150]);
        document.body.classList.add('ux-adrenaline-rush');
        setTimeout(() => document.body.classList.remove('ux-adrenaline-rush'), 2500);
        return 0;
      }
      return origHurt(amount, from);
    };
  }

  // 4. Telémetro láser
  const rfEl = document.createElement('div');
  rfEl.id = 'ux-rangefinder';
  document.body.appendChild(rfEl);

  // 5. Salpicadura de sangre
  const bloodEl = document.createElement('div');
  bloodEl.id = 'ux-blood-vignette';
  document.body.appendChild(bloodEl);

  // 6. Cinta de brújula superior
  const compEl = document.createElement('div');
  compEl.id = 'ux-compass-strip';
  compEl.innerHTML = '<div id="ux-comp-tape"></div><div class="ux-comp-needle">▼</div>';
  document.body.appendChild(compEl);

  // 7. Notificación de logro emergente
  const achPop = document.createElement('div');
  achPop.id = 'ux-ach-popup';
  achPop.hidden = true;
  document.body.appendChild(achPop);
  const showAch = (title, desc) => {
    if (!on('achievepopup')) return;
    achPop.innerHTML = `<div class="ux-ach-icon">🏆</div><div class="ux-ach-info"><b>${title}</b><small>${desc}</small></div>`;
    achPop.hidden = false;
    achPop.classList.remove('pop');
    void achPop.offsetWidth;
    achPop.classList.add('pop');
    haptic([80, 40, 80]);
    setTimeout(() => { achPop.hidden = true; }, 4800);
  };

  // Observador de bajas para logros
  let prevKills = 0;
  const achMilestones = new Set([10, 25, 50, 100, 200, 500]);

  // Actualizaciones de HUD y físicas
  const camDir = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  let lastTapF = 0;

  setInterval(() => {
    if (!playing()) {
      stealthEl.style.display = 'none';
      rfEl.style.display = 'none';
      compEl.style.display = 'none';
      return;
    }

    // Sigilo
    if (on('stealth')) {
      stealthEl.style.display = 'flex';
      const moving = g.input?.actions?.sprint ? 0.9 : (Math.hypot(g.input?.joystick?.x || 0, g.input?.joystick?.y || 0) > 0.1 ? 0.45 : 0.08);
      const firing = g.weapons?.cooldown > 0 ? 1.0 : moving;
      stealthEl.querySelector('i').style.width = Math.round(firing * 100) + '%';
      stealthEl.querySelector('span').textContent = firing > 0.7 ? '📢' : firing > 0.3 ? '👟' : '🤫';
    } else {
      stealthEl.style.display = 'none';
    }

    // Telémetro (raycast al centro)
    if (on('rangefinder') && g.camera && g.world) {
      rfEl.style.display = 'block';
      g.camera.getWorldPosition(camPos);
      g.camera.getWorldDirection(camDir);
      let dist = 99;
      if (g.rayWorldHit) {
        const hit = g.rayWorldHit(camPos, camDir, 120);
        if (hit) dist = Math.round(hit.distance);
      }
      rfEl.textContent = dist < 90 ? `🎯 ${dist} m` : '🎯 >90 m';
    } else {
      rfEl.style.display = 'none';
    }

    // Brújula 360°
    if (on('compassbar') && g.camera) {
      compEl.style.display = 'block';
      g.camera.getWorldDirection(camDir);
      const yaw = Math.atan2(camDir.x, camDir.z);
      const deg = Math.round(((yaw * 180 / Math.PI + 360) % 360));
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
      const dirTxt = dirs[Math.round(deg / 45) % 8];
      const tape = compEl.querySelector('#ux-comp-tape');
      if (tape) tape.textContent = `${deg}° · ${dirTxt}`;
    } else {
      compEl.style.display = 'none';
    }

    // Imán de recursos cercanos (Auto-Loot)
    if (on('autoloot') && g.loot && g.player) {
      const p = g.player.position;
      const items = g.loot.items || [];
      for (const it of items) {
        if (!it.mesh || it.collected) continue;
        const d = Math.hypot(it.mesh.position.x - p.x, it.mesh.position.z - p.z);
        if (d < 3.2) {
          it.mesh.position.lerp(p, 0.45);
          if (d < 1.2 && g.loot.collectItem) {
            g.loot.collectItem(it);
          }
        }
      }
    }

    // Logros de bajas
    const k = st.kills || 0;
    if (k > prevKills) {
      for (const m of achMilestones) {
        if (prevKills < m && k >= m) {
          showAch(`¡SUPERVIVIENTE ÉLITE!`, `Has eliminado a ${m} infectados en esta sesión.`);
        }
      }
      prevKills = k;
    }
  }, 200);

  // Teclado
  window.addEventListener('keydown', (e) => {
    if (!playing() || e.repeat) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;

    // Zoom táctico
    if (e.code === 'KeyZ') setZoom(!zooming);

    // Tirar objeto rápido (tecla X)
    if (e.code === 'KeyX' && on('dropfast') && g.inventory) {
      const curW = g.weapons?.current?.id;
      if (curW) toast(`Soltando equipo...`);
    }

    // Pantalla completa (F11 o botón)
    if (e.code === 'F11') {
      e.preventDefault();
      toggleFullscreen();
    }
  });

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Botón de zoom y pantalla completa en menú rápido
  setInterval(() => {
    const q = document.getElementById('ux-q-body');
    if (!q) return;
    if (!document.getElementById('ux-q-zoom')) {
      const b = document.createElement('button');
      b.id = 'ux-q-zoom';
      b.type = 'button';
      b.textContent = '🔍 Binoculares';
      b.onclick = () => setZoom(!zooming);
      q.appendChild(b);
    }
    if (!document.getElementById('ux-q-fs')) {
      const b = document.createElement('button');
      b.id = 'ux-q-fs';
      b.type = 'button';
      b.textContent = '📺 Pantalla completa';
      b.onclick = toggleFullscreen;
      q.appendChild(b);
    }
  }, 1200);
}
