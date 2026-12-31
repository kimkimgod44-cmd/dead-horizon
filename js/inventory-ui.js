import { ITEMS } from './items.js';
import { modFits } from './weapons.js';
import { RECIPES, STATIONS } from './crafting.js';

export class InventoryUI {
  constructor(inventory, crafting, equipment, weapons, callbacks = {}) {
    this.inventory = inventory;
    this.crafting = crafting;
    this.equipment = equipment;
    this.weapons = weapons;
    this.callbacks = callbacks;
    this.selectedWeaponIndex = 0;
    this.selectedSlot = null;
    this.selectedRecipe = null;
    this.tab = 'bag';
    this.busy = false;
    this.craftInterval = null;
    this.queue = [];
    this.lastCraftResult = null;
    this.filter = 'all';
    this.pendingDrag = null;
    this.dragGhost = null;
    this.suppressClick = false;

    this.screen = document.getElementById('screen-inventory');
    this.grid = document.getElementById('inventory-grid');
    this.detail = document.getElementById('inventory-detail');
    this.recipeList = document.getElementById('recipe-list');
    this.craftDetail = document.getElementById('craft-detail');
    this.bagView = document.getElementById('inventory-view');
    this.craftView = document.getElementById('crafting-view');
    this.arsenalView = document.getElementById('arsenal-view');
    this.equipmentRack = document.getElementById('equipment-rack');
    this.weaponList = document.getElementById('weapon-list');
    this.availableMods = document.getElementById('available-mods');
    this.arsenalDetail = document.getElementById('arsenal-detail');
    this.progressBar = document.getElementById('craft-progress-bar');
    this.craftStatus = document.getElementById('craft-status');
    this.craftStations = document.getElementById('craft-stations');

    document.querySelectorAll('[data-inv-tab]').forEach((btn) => {
      btn.addEventListener('click', () => this.setTab(btn.dataset.invTab));
    });
    document.querySelectorAll('[data-inv-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.filter = btn.dataset.invFilter;
        document.querySelectorAll('[data-inv-filter]').forEach((b) => b.classList.toggle('active', b === btn));
        this.renderBag();
      });
    });
    document.getElementById('inventory-sort')?.addEventListener('click', () => {
      this.inventory.sort();
      this.selectedSlot = null;
      this.renderBag();
      this.showToast('Mochila ordenada por tipo y nombre.');
    });
    this.grid.addEventListener('click', (event) => {
      if (this.suppressClick) return;
      const slot = event.target.closest('[data-slot]');
      if (!slot) return;
      const index = Number(slot.dataset.slot);
      if (!this.inventory.slots[index]) return;
      this.selectedSlot = index;
      this.renderBag();
    });
    this.detail.addEventListener('click', (event) => {
      const actionEl = event.target.closest('[data-item-action]');
      const action = actionEl?.dataset.itemAction;
      if (action === 'claim-pending') {
        const claimed = this.inventory.claimPendingReward(Number(actionEl.dataset.pendingIndex));
        this.showToast(claimed > 0 ? `Recogiste ${claimed} objeto(s) pendiente(s).` : 'No hay espacio suficiente en la mochila.');
        this.selectedSlot = null;
        this.renderBag();
        return;
      }
      if (!action || this.selectedSlot === null) return;
      const slot = this.inventory.slots[this.selectedSlot];
      if (!slot) return;
      if (action === 'use') this.callbacks.onUse?.(slot.id);
      if (action === 'equip') {
        if (this.callbacks.onEquip?.(slot.id)) this.selectedSlot = null;
      }
      if (action === 'arsenal') this.setTab('arsenal');
      if (action === 'salvage') {
        const result = this.crafting.disassemble(slot.id);
        if (!result) this.showToast('No se puede desmontar este objeto.');
        else if (result.error === 'space') this.showToast('No hay espacio para los componentes.');
        else this.showToast(`Desmontado: ${result.yields.map((r) => `${r.qty} × ${ITEMS[r.id].name}`).join(', ')}`);
      }
      if (action === 'drop') this.callbacks.onDrop?.(this.selectedSlot, slot.id);
      if (!this.inventory.slots[this.selectedSlot]) this.selectedSlot = null;
      this.renderBag();
    });
    this.equipmentRack?.addEventListener('click', (event) => {
      if (this.suppressClick) return;
      const slot = event.target.closest('[data-unequip]');
      if (!slot) return;
      this.callbacks.onUnequip?.(slot.dataset.unequip);
      this.renderBag();
    });
    this.weaponList?.addEventListener('click', (event) => {
      const card = event.target.closest('[data-weapon-index]');
      if (!card) return;
      this.selectedWeaponIndex = Number(card.dataset.weaponIndex);
      this.renderArsenal();
    });
    this.arsenalDetail?.addEventListener('click', (event) => {
      const remove = event.target.closest('[data-remove-mod]');
      if (remove) {
        this.callbacks.onRemoveMod?.(this.selectedWeaponIndex, remove.dataset.removeMod);
        this.renderArsenal();
        return;
      }
    });
    this.availableMods?.addEventListener('click', (event) => {
      const card = event.target.closest('[data-install-mod]');
      if (!card) return;
      const weapon = this.weapons.weapons[this.selectedWeaponIndex];
      const modId = card.dataset.installMod;
      const def = ITEMS[modId];
      this.callbacks.onInstallMod?.(this.selectedWeaponIndex, def.modSlot, modId, weapon.id);
      this.renderArsenal();
    });
    this.recipeList.addEventListener('click', (event) => {
      const card = event.target.closest('[data-recipe]');
      if (!card) return;
      this.selectedRecipe = RECIPES.find((r) => r.id === card.dataset.recipe) || null;
      this.renderCrafting();
    });
    this.craftDetail.addEventListener('click', (event) => {
      if (event.target.closest('#craft-button')) this.beginCraft();
    });
    this.grid.addEventListener('pointerdown', (event) => {
      const slotEl = event.target.closest('[data-slot]');
      if (!slotEl) return;
      const index = Number(slotEl.dataset.slot);
      if (!this.inventory.slots[index]) return;
      this.beginDragCandidate(event, { type: 'bag', index }, slotEl);
    });
    this.equipmentRack?.addEventListener('pointerdown', (event) => {
      const el = event.target.closest('[data-equip-slot]');
      if (!el) return;
      const slot = el.dataset.equipSlot;
      if (!this.equipment.equipped[slot]) return;
      this.beginDragCandidate(event, { type: 'equipment', slot }, el);
    });
    this.availableMods?.addEventListener('pointerdown', (event) => {
      const card = event.target.closest('[data-mod-id]');
      if (!card) return;
      this.beginDragCandidate(event, { type: 'mod', id: card.dataset.modId }, card);
    });
    window.addEventListener('pointermove', (event) => this.handlePointerMove(event));
    window.addEventListener('pointerup', (event) => this.handlePointerUp(event));
    window.addEventListener('pointercancel', () => this.cancelDrag());

    this.inventory.onChange(() => {
      if (this.screen?.classList.contains('active')) {
        if (this.tab === 'bag') this.renderBag();
        else this.renderCrafting();
      }
    });
  }

  beginDragCandidate(event, payload, element) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.pendingDrag = {
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      payload,
      element,
      shift: event.shiftKey,
      pointerId: event.pointerId,
      pointerType: event.pointerType
    };
  }

  dragItemDef(payload) {
    if (payload.type === 'bag') {
      const slot = this.inventory.slots[payload.index];
      return slot ? { ...ITEMS[slot.id], id: slot.id, qty: slot.qty } : null;
    }
    if (payload.type === 'equipment') {
      const id = this.equipment.equipped[payload.slot];
      return id ? { ...ITEMS[id], id, qty: 1 } : null;
    }
    if (payload.type === 'mod') return ITEMS[payload.id] ? { ...ITEMS[payload.id], id: payload.id, qty: 1 } : null;
    return null;
  }

  handlePointerMove(event) {
    if (!this.pendingDrag) return;
    this.pendingDrag.x = event.clientX;
    this.pendingDrag.y = event.clientY;
    const distance = Math.hypot(event.clientX - this.pendingDrag.startX, event.clientY - this.pendingDrag.startY);
    const threshold = this.pendingDrag.pointerType === 'touch' ? 16 : 8;
    if (!this.dragGhost && distance < threshold) return;
    if (!this.dragGhost) {
      const def = this.dragItemDef(this.pendingDrag.payload);
      if (!def) return this.cancelDrag();
      this.suppressClick = true;
      this.pendingDrag.element?.classList.add('dragging');
      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.innerHTML = `<span class="icon pixel-item-icon" data-pixel-item="${def.id}">${def.icon}</span><span class="name">${def.name}</span><span class="qty">×${def.qty}</span><span class="hint">${this.pendingDrag.shift ? 'DIVIDIR' : 'SOLTAR'}</span>`;
      document.body.appendChild(ghost);
      this.dragGhost = ghost;
    }
    this.dragGhost.style.left = `${event.clientX}px`;
    this.dragGhost.style.top = `${event.clientY}px`;
    this.updateDragHighlight(event.clientX, event.clientY);
    event.preventDefault();
  }

  getDropTargets(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return {};
    return {
      slotEl: el.closest('[data-slot]'),
      equipEl: el.closest('[data-equip-slot]'),
      modEl: el.closest('[data-mod-target]')
    };
  }

  updateDragHighlight(x, y) {
    document.querySelectorAll('.drop-ok,.drag-target').forEach((el) => el.classList.remove('drop-ok', 'drag-target'));
    const { slotEl, equipEl, modEl } = this.getDropTargets(x, y);
    const payload = this.pendingDrag?.payload;
    if (slotEl) slotEl.classList.add('drop-ok');
    if (equipEl && payload?.type === 'bag') equipEl.classList.add('drop-ok');
    if (modEl && payload?.type === 'mod') modEl.classList.add('drag-target');
    return { slotEl, equipEl, modEl };
  }

  handlePointerUp(event) {
    if (!this.pendingDrag) return;
    if (!this.dragGhost) {
      this.pendingDrag = null;
      return;
    }
    // Un toque con un pequeño temblor del dedo cuenta como toque, no como arrastre: selecciona el objeto
    const moved = Math.hypot(event.clientX - this.pendingDrag.startX, event.clientY - this.pendingDrag.startY);
    if (moved < 24 && this.pendingDrag.payload.type === 'bag') {
      const idx = this.pendingDrag.payload.index;
      this.cancelDrag();
      if (this.inventory.slots[idx]) { this.selectedSlot = idx; this.renderBag(); }
      return;
    }
    const { slotEl, equipEl, modEl } = this.getDropTargets(event.clientX, event.clientY);
    const payload = this.pendingDrag.payload;
    const split = this.pendingDrag.shift;
    let changed = false;

    if (payload.type === 'bag') {
      const source = this.inventory.slots[payload.index];
      if (slotEl) {
        const target = Number(slotEl.dataset.slot);
        changed = this.inventory.moveItem(payload.index, target, split);
        if (changed && this.selectedSlot === payload.index) this.selectedSlot = target;
      } else if (equipEl && source) {
        const def = ITEMS[source.id];
        if (def.type === 'equipment' && def.equipSlot === equipEl.dataset.equipSlot) {
          changed = Boolean(this.callbacks.onEquip?.(source.id));
          if (changed) this.selectedSlot = null;
        }
      }
    } else if (payload.type === 'equipment') {
      if (slotEl) {
        changed = Boolean(this.callbacks.onUnequip?.(payload.slot));
      }
    } else if (payload.type === 'mod') {
      if (modEl) {
        this.callbacks.onInstallMod?.(
          Number(modEl.dataset.weaponTarget),
          modEl.dataset.modTarget,
          payload.id,
          this.weapons.weapons[Number(modEl.dataset.weaponTarget)]?.id
        );
        changed = true;
      }
    }

    if (changed) {
      this.renderBag();
      this.renderArsenal();
      this.renderCrafting();
    }
    this.suppressClick = true;
    setTimeout(() => { this.suppressClick = false; }, 90);
    this.cancelDrag();
  }

  cancelDrag() {
    if (this.dragGhost) {
      this.dragGhost.remove();
      this.dragGhost = null;
    }
    document.querySelectorAll('.dragging,.drop-ok,.drag-target').forEach((el) => {
      el.classList.remove('dragging', 'drop-ok', 'drag-target');
    });
    this.pendingDrag = null;
  }

  open(tab = 'bag') {
    // Renderizar únicamente la pestaña visible evita reconstruir las tres vistas
    // cada vez que se abre el inventario, especialmente costoso en móviles.
    this.setTab(tab, false);
    if (this.tab === 'bag') this.renderBag();
    else if (this.tab === 'craft') this.renderCrafting();
    else this.renderArsenal();
  }

  setTab(tab, render = true) {
    this.tab = tab;
    document.querySelectorAll('[data-inv-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.invTab === tab);
    });
    if (this.bagView) this.bagView.hidden = tab !== 'bag';
    if (this.craftView) this.craftView.hidden = tab !== 'craft';
    if (this.arsenalView) this.arsenalView.hidden = tab !== 'arsenal';
    if (render) {
      if (tab === 'bag') this.renderBag();
      else if (tab === 'craft') this.renderCrafting();
      else this.renderArsenal();
    }
  }

  updateTop() {
    const used = this.inventory.slots.filter(Boolean).length;
    const count = document.getElementById('inventory-count');
    const weight = document.getElementById('inventory-weight');
    if (count) count.textContent = `${used} / ${this.inventory.maxSlots} espacios`;
    if (weight) weight.textContent = `${this.inventory.weight.toFixed(1)} / ${this.inventory.maxWeight} kg`;
  }

  renderBag() {
    if (!this.grid) return;
    this.updateTop();
    this.renderEquipment();
    this.grid.innerHTML = '';
    this.inventory.slots.forEach((slot, index) => {
      const def = slot ? ITEMS[slot.id] : null;
      if (def && this.filter !== 'all' && def.type !== this.filter) return;
      const button = document.createElement('button');
      const rar = def?.rarity || 'common';
      button.className = 'inv-slot' + (!def ? ' empty' : '') + (this.selectedSlot === index ? ' selected' : '') + ' item-rarity-' + rar;
      button.dataset.slot = index;
      if (def) {
        button.dataset.itemId = slot.id;
        button.title = `${def.name} ×${slot.qty}\n${def.desc}\nArrastra para mover · Shift para dividir`;
        button.style.setProperty('--item-color', def.color);
        button.innerHTML = `<span class="slot-type">${def.type.toUpperCase()}</span><span class="drag-grip">⠿</span><span class="icon pixel-item-icon" data-pixel-item="${slot.id}">${def.icon}</span><span class="name">${def.name}</span><span class="qty">${slot.qty}</span>`;
      }
      this.grid.appendChild(button);
    });

    const weightPercent = Math.min(100, (this.inventory.weight / this.inventory.maxWeight) * 100);
    const bar = document.getElementById('weight-bar');
    if (bar) bar.style.width = weightPercent + '%';
    const label = document.getElementById('weight-label');
    if (label) label.textContent = `Peso ${this.inventory.weight.toFixed(1)} / ${this.inventory.maxWeight} kg`;

    const slot = this.selectedSlot !== null ? this.inventory.slots[this.selectedSlot] : null;
    if (!slot) {
      const pending = this.inventory.pendingRewards || [];
      const pendingHtml = pending.length
        ? `<section class="pending-rewards"><h3>RECOMPENSAS PENDIENTES (${pending.length})</h3><p>Algunos objetos no cupieron antes. Siguen guardados aquí.</p>${pending.map((reward, index) => {
            const def = ITEMS[reward.id];
            return `<div class="pending-reward"><span><i class="pixel-item-icon" data-pixel-item="${reward.id}" style="display:inline-block;width:16px;height:16px;vertical-align:middle"></i> ${def.name} ×${reward.qty}</span><button class="btn primary" data-item-action="claim-pending" data-pending-index="${index}">RECOGER</button></div>`;
          }).join('')}</section>`
        : '<p class="detail-empty">Selecciona un objeto para ver sus detalles.</p>';
      this.detail.innerHTML = pendingHtml;
      return;
    }
    const def = ITEMS[slot.id];
    const usable = def.type === 'consumable' || def.type === 'ammo';
    const equipment = def.type === 'equipment';
    const weaponMod = def.type === 'weapon_mod';
    const rarLabels = { common: 'COMÚN', rare: 'RARO', epic: 'ÉPICO', legendary: 'LEGENDARIO' };
    const rarColors = { common: '#a9b4aa', rare: '#6fc1a3', epic: '#a855f7', legendary: '#ffd453' };
    const rKey = def.rarity || 'common';
    this.detail.innerHTML = `
      <div class="detail-icon pixel-item-icon" data-pixel-item="${slot.id}" style="color:${def.color}">${def.icon}</div>
      <div class="detail-type" style="display:flex;justify-content:space-between;align-items:center;">
        <span>${def.type.replace('_', ' ')} · ${def.weight} kg</span>
        <span style="color:${rarColors[rKey]};font-weight:700;letter-spacing:1px;border:1px solid ${rarColors[rKey]};padding:2px 6px;border-radius:4px;font-size:8px;">★ ${rarLabels[rKey]}</span>
      </div>
      <h3 class="detail-name">${def.name}</h3>
      <div class="detail-meta">Cantidad: ${slot.qty} · Peso total: ${(def.weight * slot.qty).toFixed(1)} kg</div>
      <p class="detail-desc">${def.desc}</p>
      <div class="detail-actions">
        ${usable ? '<button class="btn primary" data-item-action="use">USAR OBJETO</button>' : ''}
        ${equipment ? '<button class="btn primary" data-item-action="equip">EQUIPAR</button>' : ''}
        ${weaponMod ? '<button class="btn primary" data-item-action="arsenal">INSTALAR EN ARSENAL</button>' : ''}
        ${this.crafting.canDisassemble(slot.id) ? '<button class="btn" data-item-action="salvage">DESMONTAR 1</button>' : ''}
        <button class="btn" data-item-action="drop">DESCARTAR 1</button>
      </div>`;
  }

  renderEquipment() {
    if (!this.equipmentRack) return;
    const slotLabels = { head: 'CABEZA', torso: 'TORSO', backpack: 'MOCHILA', boots: 'BOTAS' };
    const icons = { head: '◠', torso: '▣', backpack: '▤', boots: '⌄' };
    this.equipmentRack.innerHTML = '';
    for (const slot of ['head', 'torso', 'backpack', 'boots']) {
      const id = this.equipment.equipped[slot];
      const def = id ? ITEMS[id] : null;
      const el = document.createElement('button');
      el.className = 'equip-slot ' + (def ? 'filled draggable-item' : 'empty-slot');
      el.dataset.unequip = slot;
      el.dataset.equipSlot = slot;
      if (def) el.title = `${def.name}\nArrastra a la mochila para desequipar`;
      el.innerHTML = `<span class="eq-icon">${def ? def.icon : icons[slot]}</span><span class="eq-text"><small>${slotLabels[slot]}</small><strong>${def ? def.name : 'Sin equipar'}</strong></span>`;
      this.equipmentRack.appendChild(el);
    }
  }

  renderArsenal() {
    if (!this.weaponList || !this.weapons) return;
    this.weaponList.innerHTML = '';
    const lo = this.weapons.loadout || [];
    const selW = this.weapons.weapons[this.selectedWeaponIndex];
    if (!selW || !lo.includes(selW.id)) this.selectedWeaponIndex = this.weapons.slotIndex(0);
    this.weapons.weapons.forEach((weapon, index) => {
      if (!lo.includes(weapon.id)) return;
      const lvl = this.weapons.levelOf(weapon.id);
      const installed = Object.values(weapon.mods).filter(Boolean).length;
      const card = document.createElement('button');
      card.className = 'weapon-card' + (index === this.selectedWeaponIndex ? ' selected' : '');
      card.dataset.weaponIndex = index;
      card.innerHTML = `<small>${weapon.class}</small><strong>${weapon.name}${lvl ? ' · Nv ' + lvl : ''}</strong><span class="mod-count">${installed} / 4 modificaciones</span>`;
      this.weaponList.appendChild(card);
    });

    const weapon = this.weapons.weapons[this.selectedWeaponIndex];
    const stats = this.weapons.getStats(weapon);
    const slots = [
      ['optic', 'Óptica'], ['magazine', 'Cargador'], ['muzzle', 'Bocacha / cañón'], ['grip', 'Empuñadura']
    ];
    const slotHtml = slots.map(([slot, label]) => {
      const id = weapon.mods[slot];
      return `<div class="mod-slot-row" data-mod-target="${slot}" data-weapon-target="${this.selectedWeaponIndex}"><div><div class="slot-label">${label}</div><div class="slot-item">${id ? ITEMS[id].name : 'Vacío'}</div></div>${id ? `<button data-remove-mod="${slot}">QUITAR</button>` : ''}</div>`;
    }).join('');

    this.arsenalDetail.innerHTML = `
      <div class="detail-type">${weapon.class}</div>
      <h3 class="detail-name">${weapon.name}</h3>
      <div class="weapon-stats">
        <div class="weapon-stat"><span>Daño</span><b>${stats.damage.toFixed(1)}</b></div>
        <div class="weapon-stat"><span>Cadencia</span><b>${stats.fireRate.toFixed(2)} s</b></div>
        <div class="weapon-stat"><span>Cargador</span><b>${stats.magazine}</b></div>
        <div class="weapon-stat"><span>Dispersión</span><b>${(stats.spread * 1000).toFixed(1)}</b></div>
        <div class="weapon-stat"><span>Retroceso</span><b>${(stats.recoil * 100).toFixed(1)}</b></div>
        <div class="weapon-stat"><span>Recarga</span><b>${stats.reloadTime.toFixed(2)} s</b></div>
      </div>
      <div class="requirements">${slotHtml}</div>`;

    const owned = new Map();
    for (const slot of this.inventory.slots) {
      if (slot && ITEMS[slot.id]?.type === 'weapon_mod') owned.set(slot.id, (owned.get(slot.id) || 0) + slot.qty);
    }
    this.availableMods.innerHTML = '';
    for (const [id, qty] of owned) {
      const def = ITEMS[id];
      if (!modFits(def, weapon)) continue;
      const card = document.createElement('button');
      card.className = 'mod-card draggable-item';
      card.dataset.installMod = id;
      card.dataset.modId = id;
      card.title = 'Arrastra al espacio compatible del arma';
      card.innerHTML = `<div class="mod-head"><span class="mod-icon">${def.icon}</span><strong>${def.name}</strong></div><small>${def.modSlot.toUpperCase()} · ×${qty}</small>`;
      this.availableMods.appendChild(card);
    }
    if (!this.availableMods.children.length) {
      this.availableMods.innerHTML = '<p class="detail-empty" style="grid-column:1/-1">No tienes modificaciones compatibles en la mochila.</p>';
    }
  }

  renderCrafting() {
    if (!this.recipeList) return;
    this.updateTop();
    this.renderCraftStations();
    this.recipeList.innerHTML = '';
    for (const recipe of RECIPES) {
      const out = ITEMS[recipe.output.id];
      const can = this.crafting.canCraft(recipe);
      const stationOk = this.crafting.hasStation(recipe);
      const levelOk = this.crafting.isUnlocked(recipe);
      const card = document.createElement('button');
      card.className = 'recipe-card' + (can ? '' : ' locked') + (this.selectedRecipe?.id === recipe.id ? ' selected' : '');
      card.dataset.recipe = recipe.id;
      card.style.setProperty('--acid', out.color);
      const status = can ? '<span class="ready">LISTO</span>'
        : !levelOk ? `<span class="lock-reason">NIVEL ${recipe.tier * 2 - 1}</span>`
        : !stationOk ? `<span class="lock-reason">${STATIONS[recipe.station].icon}</span>` : '';
      card.innerHTML = `<span class="recipe-icon">${out.icon}</span><span><strong>${recipe.name}</strong><small>NIVEL ${recipe.tier} · ${STATIONS[recipe.station].name} · ${this.crafting.craftTime(recipe).toFixed(1)} s</small></span>${status}`;
      this.recipeList.appendChild(card);
    }
    if (!this.selectedRecipe) {
      this.craftDetail.innerHTML = '<p class="detail-empty">Selecciona un plano para fabricar.</p>';
      return;
    }
    const recipe = this.selectedRecipe;
    const out = ITEMS[recipe.output.id];
    const station = STATIONS[recipe.station];
    const stationOk = this.crafting.hasStation(recipe);
    const levelOk = this.crafting.isUnlocked(recipe);
    const queueFull = this.busy ? this.queue.length >= 2 : this.queue.length >= 3;
    const can = this.crafting.canCraft(recipe) && !queueFull;
    const reqHtml = recipe.requirements.map((req) => {
      const has = this.inventory.count(req.id);
      return `<div class="req ${has < req.qty ? 'missing' : ''}"><span>${ITEMS[req.id].icon} ${ITEMS[req.id].name}</span><b>${has} / ${req.qty}</b></div>`;
    }).join('');
    const stationHtml = stationOk
      ? `<span class="craft-tag ok">${station.icon} ${station.name}</span>`
      : `<span class="craft-tag bad">${station.icon} Requiere ${station.name}</span>`;
    const levelHtml = levelOk
      ? `<span class="craft-tag ok">NIVEL ${this.crafting.level}</span>`
      : `<span class="craft-tag bad">REQUIERE NIVEL ${recipe.tier * 2 - 1}</span>`;
    this.craftDetail.innerHTML = `
      <div class="detail-icon" style="color:${out.color}">${out.icon}</div>
      <div class="detail-type">Plano nivel ${recipe.tier} · +${recipe.xp} XP</div>
      <h3 class="detail-name">${recipe.name}</h3>
      <div class="detail-meta">Produce ${recipe.output.qty} × ${out.name} · ${this.crafting.craftTime(recipe).toFixed(1)} s</div>
      <p class="detail-desc">${recipe.desc}</p>
      <div class="craft-tags">${stationHtml}${levelHtml}</div>
      <div class="requirements">${reqHtml}</div>
      <p class="quality-hint">Calidad: común, refinada (+1 unidad) o maestra (+2 unidades). Mejora con el nivel.</p>
      <div class="detail-actions">
        <button id="craft-button" class="btn primary" ${can ? '' : 'disabled'}>${queueFull ? 'COLA LLENA' : `AÑADIR A COLA · ${this.busy ? 1 + this.queue.length : this.queue.length}/3`}</button>
      </div>`;
  }

  renderCraftStations() {
    if (!this.craftStations) return;
    const percent = Math.round(this.crafting.levelProgress * 100);
    const stationHtml = Object.entries(STATIONS).map(([id, station]) => {
      const ok = this.crafting.stations.has(id);
      return `<span class="station-badge ${ok ? 'ok' : ''}">${station.icon} ${station.name}</span>`;
    }).join('');
    this.craftStations.innerHTML = `
      <div class="craft-level">
        <div><small>NIVEL DE FABRICACIÓN</small><strong>${String(this.crafting.level).padStart(2, '0')}</strong></div>
        <div class="craft-xp"><i style="width:${percent}%"></i></div>
        <span>${this.crafting.xp} / ${this.crafting.xpToNext} XP</span>
      </div>
      <div class="craft-station-row">${stationHtml}</div>`;
  }

  enqueueCraft() {
    if (!this.selectedRecipe) return;
    if (this.busy ? this.queue.length >= 2 : this.queue.length >= 3) {
      this.craftStatus.textContent = 'La cola de fabricación está llena.';
      return;
    }
    const recipe = this.selectedRecipe;
    if (!this.callbacks.onCraftStart?.(recipe)) {
      this.craftStatus.textContent = 'Faltan materiales, estación o espacio en la mochila.';
      this.renderCrafting();
      return;
    }
    this.queue.push(recipe);
    this.renderCrafting();
    if (!this.busy) this.startNextCraft();
  }

  startNextCraft() {
    if (this.busy || !this.queue.length) return;
    const recipe = this.queue.shift();
    this.busy = true;
    this.renderCrafting();
    const started = performance.now();
    const duration = this.crafting.craftTime(recipe) * 1000;
    this.progressBar.style.width = '0%';
    this.craftStatus.textContent = `Fabricando ${recipe.name}…${this.queue.length ? ` · ${this.queue.length} en cola` : ''}`;
    clearInterval(this.craftInterval);
    this.craftInterval = setInterval(() => {
      const progress = Math.min(1, (performance.now() - started) / duration);
      this.progressBar.style.width = `${progress * 100}%`;
      if (progress >= 1) {
        clearInterval(this.craftInterval);
        const result = this.callbacks.onCraftComplete?.(recipe);
        this.lastCraftResult = result;
        this.busy = false;
        this.craftStatus.textContent = result
          ? `${recipe.name} · calidad ${result.quality.name} · ${result.added} unidades`
          : `${recipe.name} fabricado, pero la mochila está llena.`;
        this.progressBar.style.width = '0%';
        if (this.queue.length) setTimeout(() => this.startNextCraft(), 260);
        else this.renderCrafting();
      }
    }, 50);
  }

  beginCraft() {
    this.enqueueCraft();
  }

  clearCraftQueue() {
    clearInterval(this.craftInterval);
    this.queue = [];
    this.busy = false;
    this.progressBar.style.width = '0%';
    this.craftStatus.textContent = 'Selecciona un plano para fabricar.';
  }

  close() {
    if (this.screen) this.screen.classList.remove('active');
    if (!this.busy) clearInterval(this.craftInterval);
  }

  showToast(message, duration = 2600) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), duration);
  }
}
