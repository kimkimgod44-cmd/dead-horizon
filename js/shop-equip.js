// Conecta lo comprado en la tienda con la partida: armas al loadout y skins al personaje.
import { WEAPONS } from './config.js';

const OWN_KEY = 'dh.shopOwned';
const LOADOUT_KEY = 'cloneXit.loadout.v1';
const DEFAULT_LOADOUT = ['m1911', 'ar_15', 'm870'];

const WEAPON_MAP = {
  w_pistol: 'm1911',
  w_shotgun: 'm870',
  w_rifle: 'm4a1_carbine',
  w_smg: 'mp5a3'
};

export const SKIN_COLORS = {
  s_surv: { shirt: '#3a4a3a', pants: '#2b332b', skin: '#c49a78', accent: '#8fb42d' },
  s_mil: { shirt: '#4a5238', pants: '#3a4030', skin: '#b98a63', accent: '#c9a227' },
  s_zombie: { shirt: '#586048', pants: '#3a4032', skin: '#7b805b', accent: '#9eff48' },
  s_legend: { shirt: '#4a2a2a', pants: '#2a2020', skin: '#c9a97d', accent: '#ffd453' }
};
const SKIN_PRIORITY = ['s_legend', 's_zombie', 's_mil', 's_surv'];

export function getOwned() {
  try { return JSON.parse(localStorage.getItem(OWN_KEY) || '[]'); } catch (e) { return []; }
}

// Escribe el loadout con las armas compradas en las 3 ranuras disponibles.
export function applyShopLoadout() {
  const owned = getOwned();
  const validIds = new Set(WEAPONS.map((w) => w.id));
  const purchased = owned
    .map((id) => WEAPON_MAP[id] || (validIds.has(id) ? id : null))
    .filter(Boolean);
  if (!purchased.length) return;
  let loadout = DEFAULT_LOADOUT.slice();
  try {
    const saved = JSON.parse(localStorage.getItem(LOADOUT_KEY) || 'null');
    if (Array.isArray(saved) && saved.length === 3) loadout = saved.slice();
  } catch (e) { /* sin datos */ }
  let slot = 0;
  for (const w of purchased) {
    if (slot >= 3) break;
    loadout[slot] = w;
    slot++;
  }
  try { localStorage.setItem(LOADOUT_KEY, JSON.stringify(loadout.slice(0, 3))); } catch (e) { /* sin almacenamiento */ }
}

// Mejoras de estadísticas por niveles (guardadas en dh.statLevels)
const STAT_KEY = 'dh.statLevels';
const STAT_DEFS = {
  vida: { per: 5 },
  velocidad: { per: 0.02 },
  dano: { per: 0.03 },
  resistencia: { per: 0.02 },
  municion: { per: 0.10 },
  estamina: { per: 5 }
};
function getStatLevels() {
  try { return JSON.parse(localStorage.getItem(STAT_KEY) || '{}'); } catch (e) { return {}; }
}
export function applyStats(game) {
  if (!game || !game.player) return;
  const levels = getStatLevels();
  const fingerprint = JSON.stringify(levels);
  if (game._statFingerprint === fingerprint) return; // no aplicar dos veces lo mismo
  game._statFingerprint = fingerprint;
  const p = game.player;
  const lv = (k) => Math.max(0, Math.min(10, levels[k] || 0));
  const vida = lv('vida');
  if (vida) { p.bonusHealth = (p.bonusHealth || 0) + vida * STAT_DEFS.vida.per; p.health += vida * STAT_DEFS.vida.per; }
  const vel = lv('velocidad');
  if (vel) p.speedMult = (p.speedMult || 1) * (1 + vel * STAT_DEFS.velocidad.per);
  const dano = lv('dano');
  if (dano) p.damageMult = (p.damageMult || 1) * (1 + dano * STAT_DEFS.dano.per);
  const res = lv('resistencia');
  if (res) p.damageResist = Math.min(0.5, (p.damageResist || 0) + res * STAT_DEFS.resistencia.per);
  const mun = lv('municion');
  if (mun && game.inventory) {
    const extra = Math.round(30 * (1 + mun * STAT_DEFS.municion.per));
    game.inventory.addItem('ammo_pistol', extra);
    game.inventory.addItem('ammo_rifle', extra);
  }
  const est = lv('estamina');
  if (est) p.bonusStamina = (p.bonusStamina || 0) + est * STAT_DEFS.estamina.per;
}

// Aplica skin comprada y mejoras al jugador al empezar la partida.
export function applyShopToMatch(game) {
  const owned = getOwned();
  if (!game || !game.player) return;
  const skin = (typeof window !== 'undefined' && window.__DH_TEST_NO_MAPS_MODES) ? null : SKIN_PRIORITY.find((s) => owned.includes(s));
  if (skin && game.player.setColors) {
    game.player.setColors(SKIN_COLORS[skin]);
  }
  applyStats(game);
  // Mejoras compradas (se aplican una sola vez por partida)
  if (game._shopApplied) return;
  game._shopApplied = true;
  if (owned.includes('u_hp')) {
    game.player.bonusHealth = (game.player.bonusHealth || 0) + 25;
    game.player.health += 25;
  }
  if (owned.includes('u_spd')) {
    game.player.speedMult = (game.player.speedMult || 1) * 1.15;
  }
  if (owned.includes('u_mag') && game.inventory) {
    game.inventory.addItem('ammo_pistol', 30);
    game.inventory.addItem('ammo_rifle', 30);
  }
  if (owned.includes('u_dmg')) {
    game.player.damageMult = (game.player.damageMult || 1) * 1.10;
  }
}
