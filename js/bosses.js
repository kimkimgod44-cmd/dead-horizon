// CLONE XIT - Jefe zombi cada 3 noches y botín de cadáveres
import * as THREE from 'three';
const K = 'cloneXit.bosses.v1';
const NAMES = ['EL COLOSO', 'LA PLAGA', 'EL CARNICERO', 'EL ABOMINABLE', 'EL DEVORADOR'];
const CORPSE_LOOT = [['cloth', 1], ['scrap', 2], ['herbs', 1], ['bandage', 1], ['water', 1], ['ammo_pistol', 8], ['ammo_rifle', 10], ['electronics', 1]];
const $ = (id) => document.getElementById(id);

export class Bosses {
  constructor(game) {
    this.game = game;
    this.killed = 0;
    try { this.killed = parseInt(localStorage.getItem(K) || '0', 10) || 0; } catch (e) { /* sin datos */ }
    this.boss = null;
    this.lastDay = 0;
    this.timer = 3;
    const bar = document.createElement('div');
    bar.id = 'boss-bar';
    bar.innerHTML = '<span id="boss-name"></span><div class="boss-track"><i id="boss-fill"></i></div>';
    document.body.appendChild(bar);
  }

  toast(t, ms = 5000) { const g = this.game; if (g.depth3 && g.depth3.showToast) g.depth3.showToast(t, ms); }

  spawnBoss() {
    const g = this.game, zm = g.zombies;
    const c = g.bases && g.bases.shelters ? g.bases.shelters.find((s) => s.id === 'spawn') : null;
    const ref = c ? { x: c.x, z: c.z } : { x: g.player.position.x, z: g.player.position.z };
    const a = Math.random() * Math.PI * 2;
    const pos = new THREE.Vector3(ref.x + Math.cos(a) * 80, 0, ref.z + Math.sin(a) * 80);
    const z = zm.spawn(pos, 'brute');
    if (!z) return;
    const tier = this.killed;
    z.isBoss = true;
    z.bossName = NAMES[tier % NAMES.length];
    z.maxHealth = z.health = 1500 + tier * 400;
    z.damage *= 1.5;
    z.baseSpeed *= 1.12; z.speed = z.baseSpeed;
    z.model.scale.multiplyScalar(1.45);
    z.model.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m.color) m.color.multiplyScalar(0.8).lerp(new THREE.Color('#8a1010'), 0.35);
    });
    z.alertness = 1; z.lastKnown = g.player.position.clone(); z.memoryTimer = 60;
    zm.setState(z, 'chase');
    this.boss = z;
    this.toast(`☠️ ¡JEFE! ${z.bossName} se acerca por la noche. Prepárate.`, 6500);
    for (let i = 0; i < 3; i++) setTimeout(() => { try { g.audio.noiseBurst(0.5, 160 + i * 40, 1.2, 0.4); } catch (e) { /* sin audio */ } }, i * 600);
    if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 500]);
  }

  rewardBoss(z) {
    const g = this.game;
    this.killed++;
    try { localStorage.setItem(K, String(this.killed)); } catch (e) { /* sin almacenamiento */ }
    const coins = 150 + this.killed * 50;
    if (g.lobby && g.lobby.setCoins) g.lobby.setCoins(g.lobby.coins + coins);
    g.inventory.addItem('medkit', 2); g.inventory.addItem('ammo_rifle', 40); g.inventory.addItem('electronics', 3);
    this.toast(`🏆 ¡${z.bossName} derrotado! +${coins} monedas, 2 botiquines, munición y electrónica`, 7000);
    if (g.achievements) g.achievements.check(true);
  }

  update(dt) {
    const g = this.game;
    if (g.state !== 'playing' || !g.zombies || !g.environment) { const b = $('boss-bar'); if (b) b.classList.remove('on'); return; }
    // Botín de cadáveres (7 % + bonus de Carroñero)
    for (const z of g.zombies.zombies) {
      if (z.state === 'dead' && !z._looted) {
        z._looted = true;
        if (z.isBoss) continue;
        const p = 0.07 + (g.player.lootBonus || 0) * 0.5;
        if (Math.random() < p) {
          const row = CORPSE_LOOT[Math.floor(Math.random() * CORPSE_LOOT.length)];
          const n = g.inventory.addItem(row[0], row[1]);
          if (n > 0 && g.inventoryUI) g.inventoryUI.showToast(`Encontraste algo en el cadáver: ×${n} ${row[0]}`, 1800);
        }
      }
    }
    // Aparición del jefe
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 2;
      const env = g.environment;
      if (!this.boss && env.day % 3 === 0 && env.day !== this.lastDay && (env.nightK || 0) > 0.4 && g.player.alive) {
        this.lastDay = env.day;
        this.spawnBoss();
      }
    }
    // Barra y recompensa
    const bar = $('boss-bar');
    const z = this.boss;
    if (z) {
      if (z.state === 'dead') { this.rewardBoss(z); this.boss = null; if (bar) bar.classList.remove('on'); }
      else if (bar) {
        bar.classList.add('on');
        $('boss-name').textContent = `☠ JEFE · ${z.bossName}`;
        $('boss-fill').style.width = Math.max(0, Math.min(100, (z.health / z.maxHealth) * 100)) + '%';
      }
    } else if (bar) bar.classList.remove('on');
  }
}
