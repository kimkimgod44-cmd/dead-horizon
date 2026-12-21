// CLONE XIT - Estaciones del año: cambian la duración del día, la luz y el clima
export const SEASONS = [
  { id: 'primavera', name: 'Primavera', days: 7, dayLength: 420, light: '#b8c7b2', fog: 0.0042, rain: 0.42, temp: '#ffffff' },
  { id: 'verano', name: 'Verano', days: 7, dayLength: 480, light: '#d8cba6', fog: 0.0032, rain: 0.16, temp: '#fff1cc' },
  { id: 'otono', name: 'Otoño', days: 7, dayLength: 380, light: '#c0a68c', fog: 0.0056, rain: 0.34, temp: '#ffe3c4' },
  { id: 'invierno', name: 'Invierno', days: 7, dayLength: 330, light: '#9fb0c4', fog: 0.0068, rain: 0.2, temp: '#dfe9ff' }
];
const DAYS_PER = 7;

export function seasonForDay(day) {
  const idx = Math.floor(((Math.max(1, day) - 1) % (SEASONS.length * DAYS_PER)) / DAYS_PER);
  const inSeason = ((Math.max(1, day) - 1) % DAYS_PER) + 1;
  return { ...SEASONS[idx], inSeason };
}

export class Seasons {
  constructor(game) {
    this.game = game;
    this.current = '';
    this.apply(true);
  }

  apply(force = false) {
    const env = this.game.environment;
    if (!env) return;
    const s = seasonForDay(env.day || 1);
    if (s.id === this.current && !force) return;
    this.current = s.id;
    env.dayLength = s.dayLength;
    env.seasonFog = s.fog;
    env.seasonLight = s.light;
    this.game.seasonTint = s.temp;
    const d3 = this.game.depth3;
    if (d3 && d3.showToast && !force) d3.showToast(`Ha llegado el ${s.name.toLowerCase()} (día ${s.inSeason} de ${DAYS_PER}). El día dura ${Math.round(s.dayLength / 60)} min.`, 4600);
    this.syncHud(s);
  }

  syncHud(s) {
    const el = document.getElementById('season-chip');
    if (!el) return;
    el.textContent = `${s.name} · día ${s.inSeason}/${DAYS_PER}`;
    el.style.color = s.temp;
  }

  update() { this.apply(false); }
}
