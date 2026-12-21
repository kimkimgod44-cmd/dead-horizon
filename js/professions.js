// CLONE XIT - Oficios: la clase con la que empiezas la partida
const K = 'cloneXit.profession.v1';

export const PROFESSIONS = {
  medico: {
    name: 'Médico', icon: '✚',
    desc: 'Curas un 40 % más con cada venda o hierba. Empiezas con 20 de vida extra y botiquín.',
    apply(p, inv) { p.bonusHealth = (p.bonusHealth || 0) + 20; p.healMult = 1.4; inv.addItem('bandage', 3); inv.addItem('herbs', 2); }
  },
  mecanico: {
    name: 'Mecánico', icon: '⚙',
    desc: 'Los vehículos aceleran un 12 % más y arrancan sin llave. Empiezas con bidón y chatarra.',
    apply(p, inv) { p.vehicleBoost = 0.12; p.hotwire = true; inv.addItem('fuel_can', 1); inv.addItem('scrap', 4); }
  },
  carpintero: {
    name: 'Carpintero', icon: '⌂',
    desc: 'Aguantas más: 15 de aguante extra y el aliento se recupera un 25 % más rápido.',
    apply(p, inv) { p.bonusStamina = (p.bonusStamina || 0) + 15; p.staminaRegenMult = (p.staminaRegenMult || 1) * 1.25; inv.addItem('cloth', 4); inv.addItem('scrap', 2); }
  },
  explorador: {
    name: 'Explorador', icon: '➤',
    desc: 'Te mueves un 6 % más rápido y llegas más lejos: empiezas con agua y comida.',
    apply(p, inv) { p.speedMult = 1.06; inv.addItem('water', 2); inv.addItem('food', 2); }
  }
};

export class Professions {
  constructor(game) {
    this.game = game;
    this.current = null;
    try { this.current = localStorage.getItem(K) || null; } catch (e) { /* sin datos */ }
    this.render();
  }

  choose(id) {
    if (!PROFESSIONS[id]) return;
    this.current = id;
    try { localStorage.setItem(K, id); } catch (e) { /* sin datos */ }
    this.render();
    const d3 = this.game.depth3;
    if (d3 && d3.showToast) d3.showToast(`Oficio: ${PROFESSIONS[id].name}. Se aplica al empezar la próxima partida.`, 4200);
  }

  // Se llama al empezar la partida
  applyTo(player, inventory) {
    const def = PROFESSIONS[this.current];
    if (!def || !player || !inventory) return;
    def.apply(player, inventory);
    player.health = Math.min(100 + (player.bonusHealth || 0), player.health + 20);
  }

  render() {
    const box = document.getElementById('prof-list');
    if (!box) return;
    box.innerHTML = Object.entries(PROFESSIONS).map(([id, p]) => `
      <button type="button" class="prof-card${this.current === id ? ' on' : ''}" data-prof="${id}">
        <span class="prof-icon">${p.icon}</span>
        <strong>${p.name}</strong>
        <small>${p.desc}</small>
      </button>`).join('');
    box.querySelectorAll('[data-prof]').forEach((b) => b.addEventListener('click', () => this.choose(b.dataset.prof)));
  }
}
