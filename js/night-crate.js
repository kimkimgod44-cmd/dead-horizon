// CLONE XIT - Caja de miras nocturnas de la base central (5 unidades por partida)
const LOCAL = { x: 12, z: -10.2 };
export class NightCrate {
  constructor(game) { this.game = game; this.stock = 5; }
  center() {
    const sh = (this.game.bases && this.game.bases.shelters ? this.game.bases.shelters : []).find((s) => s.id === 'spawn');
    return sh ? { x: sh.x + LOCAL.x, z: sh.z + LOCAL.z } : null;
  }
  nearby() {
    const g = this.game, c = this.center();
    if (!c || !g.player || !g.player.alive || g.drivingVehicle) return false;
    return Math.hypot(g.player.position.x - c.x, g.player.position.z - c.z) < 3.2;
  }
  label() { return this.stock > 0 ? `Tomar mira nocturna (${this.stock} en la caja)` : 'Caja de miras nocturnas (vacía)'; }
  take() {
    const g = this.game;
    if (this.stock <= 0) { g.inventoryUI.showToast('La caja está vacía por esta partida.'); return; }
    const added = g.inventory.addItem('nv_scope', 1);
    if (added > 0) {
      this.stock -= 1;
      g.inventoryUI.showToast(`Tomaste una mira nocturna. Quedan ${this.stock}. Úsala desde el inventario para instalarla.`, 3200);
      if (g.updateHUD) g.updateHUD();
    } else g.inventoryUI.showToast('No tienes espacio o peso libre en la mochila.');
  }
}
