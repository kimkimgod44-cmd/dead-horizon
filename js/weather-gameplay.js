// Dead Horizon - El clima afecta el juego: la niebla quita puntería, la lluvia apaga el ruido
// y el viento desvía los tiros largos.
import * as THREE from 'three';

const G = () => window.__cloneXit;
const on = () => { try { return localStorage.getItem('dh.climaJuego') !== '0'; } catch (e) { return true; } };
const wrap = (obj, name, fn) => {
  if (!obj || typeof obj[name] !== 'function' || obj[name]._dhw) return;
  const orig = obj[name].bind(obj);
  const w = (...a) => { try { return fn(orig, a); } catch (e) { return orig(...a); } };
  w._dhw = true; obj[name] = w;
};

function state() {
  const g = G();
  if (!g || !on() || !g.environment) return null;
  const e = g.environment;
  return {
    fog: Math.max(0, Math.min(1, e.fogAmount || 0)),
    rain: Math.max(0, Math.min(1, e.rainAmount || 0)),
    wind: Math.max(0, e.windMag || 0),
    angle: e.windAngle || 0,
    night: Math.max(0, Math.min(1, e.nightK || 0))
  };
}

let installed = false;
export function installWeatherGameplay() {
  if (installed) return;
  const g = G();
  if (!g || !g.weapons || !g.zombies) return;
  installed = true;

  // Puntería: con niebla densa el arma se abre; de noche empeora un poco
  const statsDesc = Object.getOwnPropertyDescriptor(g.weapons, 'currentStats');
  wrap(g.weapons, 'fire', (orig, a) => {
    const w = orig(...a);
    const s = state();
    if (s && g.weapons.currentStats) {
      const pen = 1 + s.fog * 0.85 + s.night * 0.25;
      if (pen > 1.01) {
        const st = g.weapons.currentStats;
        if (Number.isFinite(st.spread)) st.spread *= pen;
      }
    }
    return w;
  });

  // Viento: desvía el proyectil de forma lateral, más en tiros largos
  wrap(g, 'shoot', (orig, a) => {
    const s = state();
    if (s && s.wind > 0.55 && g.weapons && g.weapons.currentStats) {
      const drift = (s.wind - 0.55) * 0.02;
      try { g.yaw += Math.cos(s.angle) * drift; g.pitch += Math.sin(s.angle) * drift * 0.4; } catch (e) { /* sin cámara */ }
    }
    return orig(...a);
  });

  // Ruido: la lluvia y el viento tapan el sonido hacia los infectados
  wrap(g.zombies, 'emitNoise', (orig, a) => {
    const s = state();
    if (s && a.length > 1 && Number.isFinite(a[1])) {
      const muffled = 1 - (s.rain * 0.45 + Math.min(0.25, s.wind * 0.12));
      a = [a[0], a[1] * Math.max(0.35, muffled), ...a.slice(2)];
    }
    return orig(...a);
  });
}

let booted = false;
(function boot() {
  if (booted) return;
  const g = G();
  if (g && g.weapons && g.zombies && g.environment) { booted = true; installWeatherGameplay(); return; }
  requestAnimationFrame(boot);
})();
window.__dhClimaJuego = { state };
