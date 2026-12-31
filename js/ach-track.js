// Dead Horizon - Seguimiento de acciones para los logros
import { activeMap } from './terrain.js';
const K = 'cloneXit.achTrack.v1';
const SETS = ['weapons', 'zones', 'weather', 'maps'];

export function initAchTrack(game) {
  if (game.achTrack) return game.achTrack;
  let d = {};
  try { d = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { /* sin datos */ }
  const data = Object.assign({ shots: 0, reloads: 0, crates: 0, meleeSwings: 0, moneyEarned: 0, heals: 0, vehicleEnters: 0, swims: 0, crafts: 0, houseLoot: 0, headshots: 0, killsNight: 0, killsRain: 0, killsStorm: 0, killsFog: 0, killsDriving: 0, killsRunner: 0, killsBrute: 0, meleeKills: 0, longKills: 0, multikills: 0, dismember: 0, refuels: 0, bestCombo: 0, structures: 0, traps: 0, mines: 0, maxWave: 0, killsTimeattack: 0, killsSiege: 0, killsEndless: 0, killsRealistic: 0 }, d);
  for (const s of SETS) data[s] = new Set(Array.isArray(d[s]) ? d[s] : []);
  let dirty = false, lastSave = 0;
  const save = (force) => {
    const now = Date.now();
    if (!force && (!dirty || now - lastSave < 4000)) return;
    const out = { ...data }; for (const s of SETS) out[s] = [...data[s]];
    try { localStorage.setItem(K, JSON.stringify(out)); } catch (e) { /* sin almacenamiento */ }
    dirty = false; lastSave = now;
  };
  const inc = (k, n = 1) => { data[k] += n; dirty = true; };
  const wrap = (obj, name, fn) => {
    if (!obj || typeof obj[name] !== 'function' || obj[name]._ach) return;
    const orig = obj[name].bind(obj);
    const w = (...a) => { let r; try { r = fn(orig, a); } catch (e) { r = orig(...a); } return r; };
    w._ach = true; obj[name] = w;
  };

  wrap(game.weapons, 'fire', (o, a) => { const r = o(...a); if (r) inc('shots'); return r; });
  wrap(game.weapons, 'reload', (o, a) => { const r = o(...a); if (r) inc('reloads'); return r; });
  wrap(game.melee, 'attack', (o, a) => { const r = o(...a); if (r) inc('meleeSwings'); return r; });
  wrap(game.loot, 'lootNearest', (o, a) => { const r = o(...a); if (r) inc('crates'); return r; });
  wrap(game.crafting, 'finish', (o, a) => { const r = o(...a); inc('crafts'); return r; });
  wrap(game.vehicles, 'enterNearest', (o, a) => { const r = o(...a); if (r) inc('vehicleEnters'); return r; });
  wrap(game.vehicles, 'refuel', (o, a) => { const r = o(...a); if (r) inc('refuels'); return r; });
  wrap(game.audio, 'splash', (o, a) => { if (a[0] !== false) inc('swims'); return o(...a); });
  wrap(game.interiors, 'openCrate', (o, a) => {
    const id = game.interiors.inside && game.interiors.inside.id;
    const before = id != null ? game.interiors.loot[id] : null;
    const r = o(...a);
    if (id != null && game.interiors.loot[id] !== before) inc('houseLoot');
    return r;
  });
  wrap(game.status, 'treat', (o, a) => {
    const inv = game.inventory; const n = () => inv ? inv.count('bandage') + inv.count('herbs') + inv.count('water') : 0;
    const b = n(); const r = o(...a); if (n() < b) inc('heals'); return r;
  });
  wrap(game.zombies, 'dismember', (o, a) => { const r = o(...a); if (r) inc('dismember'); return r; });
  wrap(game.bases, 'placeStructure', (o, a) => {
    const r = o(...a);
    if (r) {
      inc('structures');
      const t = game.bases.selectedType;
      if (t === 'spikes' || t === 'mine') inc('traps');
    }
    return r;
  });
  wrap(game.bases, 'detonateMine', (o, a) => { inc('mines'); return o(...a); });
  if (window.__eco && !window.__eco._achWrapped) {
    const eco = window.__eco; const orig = eco.addMoney.bind(eco);
    eco.addMoney = (n) => { inc('moneyEarned', Math.max(0, Math.floor(n))); return orig(n); };
    eco._achWrapped = true;
  }

  const modeNow = () => { try { return localStorage.getItem('dh.mode') || (localStorage.getItem('dh.endless') === '1' ? 'endless' : 'none'); } catch (e) { return 'none'; } };
  const realNow = () => { try { return localStorage.getItem('dh.mod') === 'realistic'; } catch (e) { return false; } };
  let recent = [], combo = [];
  wrap(game.zombies, 'kill', (o, a) => {
    const z = a[0]; const head = !!a[1];
    const alive = z && z.state !== 'dead';
    const r = o(...a);
    if (!alive) return r;
    if (head) inc('headshots');
    const env = game.environment || {};
    if (env.isNight) inc('killsNight');
    if (env.weather === 'rain' || env.weather === 'storm') inc('killsRain');
    if (env.weather === 'storm') inc('killsStorm');
    if (env.weather === 'fog') inc('killsFog');
    if (game.drivingVehicle) inc('killsDriving');
    if (z.type === 'runner') inc('killsRunner');
    if (z.type === 'brute') inc('killsBrute');
    const mode = modeNow();
    if (mode === 'timeattack') inc('killsTimeattack');
    else if (mode === 'siege') inc('killsSiege');
    else if (mode === 'endless') inc('killsEndless');
    if (realNow()) inc('killsRealistic');
    if (game.zombies && game.zombies.hordeWave > data.maxWave) { data.maxWave = game.zombies.hordeWave; dirty = true; }
    const m = game.melee;
    if (m && ((m.swingTime || 0) > 0 || (m.cooldown || 0) > 0) && !game.drivingVehicle) inc('meleeKills');
    else if (game.weapons && game.weapons.current && !game.drivingVehicle) { data.weapons.add(game.weapons.current.id); dirty = true; }
    try {
      const p = game.player.position, zp = z.model.position;
      if (Math.hypot(p.x - zp.x, p.z - zp.z) > 40) inc('longKills');
    } catch (e) { /* sin posición */ }
    const now = performance.now();
    recent = recent.filter((t) => now - t < 3000); recent.push(now);
    if (recent.length === 3) { inc('multikills'); recent = []; }
    combo = combo.filter((t) => now - t < 10000); combo.push(now);
    if (combo.length > data.bestCombo) { data.bestCombo = combo.length; dirty = true; }
    return r;
  });

  setInterval(() => {
    if (game.state !== 'playing') { save(false); return; }
    const env = game.environment;
    if (env && env.weather) data.weather.add(env.weather);
    data.maps.add(activeMap());
    if (game.zombies && game.zombies.hordeWave > data.maxWave) { data.maxWave = game.zombies.hordeWave; dirty = true; }
    try { const p = game.player.position; const z = game.world && game.world.getZone && game.world.getZone(p.x, p.z); if (z) data.zones.add(z); } catch (e) { /* sin zona */ }
    dirty = true; save(false);
  }, 2000);
  window.addEventListener('pagehide', () => save(true));
  game.achTrack = { data, save };
  return game.achTrack;
}
