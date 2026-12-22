export const ITEMS = {
  suppressor_kit: { rarity: 'epic', name: 'Silenciador universal', icon: '▬', type: 'consumable', weight: 0.45, stack: 5, color: '#8fa0a8', desc: 'Se instala una vez y sirve para todas las armas de fuego. Activo: el ruido de los disparos baja un 70 % y el daño un 8 %.' },
  nv_scope: { rarity: 'legendary', name: 'Mira nocturna', icon: '◉', type: 'consumable', weight: 0.5, stack: 5, color: '#39ff6b', desc: 'Óptica de visión nocturna 3×. Úsala para instalarla: desbloquea la mira nocturna para siempre.' },
  scrap: { rarity: 'common', name: 'Chatarra', icon: '⚙', type: 'material', weight: 0.5, stack: 30, color: '#9aa69b', desc: 'Piezas metálicas oxidadas. Base para armas, munición y reparaciones.' },
  cloth: { rarity: 'common', name: 'Tela', icon: '▧', type: 'material', weight: 0.2, stack: 40, color: '#c9c0a3', desc: 'Retales limpios para vendajes, correas y equipo médico.' },
  wood: { rarity: 'common', name: 'Madera', icon: '▤', type: 'material', weight: 0.7, stack: 30, color: '#9b7750', desc: 'Fragmentos secos de mobiliario y construcciones.' },
  electronics: { rarity: 'rare', name: 'Electrónica', icon: '⌁', type: 'material', weight: 0.35, stack: 20, color: '#6cc3b0', desc: 'Circuitos y componentes recuperados de vehículos.' },
  chemicals: { rarity: 'rare', name: 'Químicos', icon: '⚗', type: 'material', weight: 0.45, stack: 20, color: '#b9d45e', desc: 'Compuestos inestables usados para fabricar munición.' },
  herbs: { rarity: 'common', name: 'Hierbas', icon: '❧', type: 'material', weight: 0.15, stack: 30, color: '#87b774', desc: 'Plantas medicinales recogidas en los bosques periféricos.' },
  food: { rarity: 'common', name: 'Comida enlatada', icon: '▣', type: 'consumable', weight: 0.55, stack: 10, color: '#d2a55e', desc: 'Restaura 15 de salud y 40 de resistencia.' },
  water: { rarity: 'common', name: 'Agua purificada', icon: '◒', type: 'consumable', weight: 0.65, stack: 10, color: '#70b9d6', desc: 'Restaura 50 de resistencia.' },
  bandage: { rarity: 'common', name: 'Vendaje', icon: '✚', type: 'consumable', weight: 0.2, stack: 10, color: '#e5e7dc', desc: 'Restaura 35 puntos de salud.' },
  medkit: { rarity: 'epic', name: 'Kit médico', icon: '✚+', type: 'consumable', weight: 0.8, stack: 5, color: '#ff6a5b', desc: 'Restaura 75 puntos de salud.' },
  ammo_pistol: { rarity: 'common', name: 'Munición 9 mm', icon: '•', type: 'ammo', weight: 0.02, stack: 120, color: '#d9c777', desc: 'Cartuchos compatibles con la M1911. Úsalos para transferirlos a la reserva.' },
  ammo_rifle: { rarity: 'rare', name: 'Munición 5.56', icon: '▮', type: 'ammo', weight: 0.025, stack: 180, color: '#b7c98a', desc: 'Cartuchos de fusil AR-15. Úsalos para transferirlos a la reserva.' },
  generator: { rarity: 'epic', name: 'Generador portátil', icon: '⚡', type: 'deployable', weight: 12, stack: 1, color: '#c7ff3d', desc: 'Da luz a la base. Gasta un bidón cada 50 minutos y hace ruido que atrae infectados. Colócalo con el botón GENERADOR.' },
  fridge: { rarity: 'epic', name: 'Nevera portátil', icon: '▤', type: 'deployable', weight: 18, stack: 1, color: '#8fd3ff', desc: 'Conserva la comida si tiene corriente cerca. Colócala con el botón NEVERA.' },
  food_conserved: { rarity: 'legendary', name: 'Comida conservada', icon: '▣', type: 'consumable', weight: 0.3, stack: 8, color: '#c7ff3d', desc: 'Guardada en la nevera: alimenta más y no se echa a perder.' },
  fuel_can: { rarity: 'rare', name: 'Bidón de combustible', icon: '◫', type: 'consumable', weight: 3.6, stack: 3, color: '#dc6b3f', desc: 'Reabastece 50 puntos de combustible al vehículo activo o al más cercano.' },
  ammo_shotgun: { rarity: 'rare', name: 'Cartuchos 12 G', icon: '◉', type: 'ammo', weight: 0.04, stack: 60, color: '#d18a58', desc: 'Cartuchos de escopeta M870. Úsalos para transferirlos a la reserva.' }
};

export const ITEM_ORDER = Object.keys(ITEMS);

Object.assign(ITEMS, {
  helmet_riot: { rarity: 'rare', name: 'Casco antidisturbios', icon: '◠', type: 'equipment', equipSlot: 'head', armor: 0.08, weight: 1.8, stack: 1, color: '#a6b1a4', desc: 'Casco reforzado con visor. Reduce el daño recibido un 8 %. Se equipa en la cabeza.' },
  vest_tactical: { rarity: 'epic', name: 'Chaleco táctico', icon: '▣', type: 'equipment', equipSlot: 'torso', armor: 0.16, weight: 4.2, stack: 1, color: '#71836d', desc: 'Placas cerámicas y bolsillos modulares. Reduce el daño recibido un 16 %.' },
  backpack_expedition: { rarity: 'legendary', name: 'Mochila de expedición', icon: '▤', type: 'equipment', equipSlot: 'backpack', weightBonus: 10, weight: 2.1, stack: 1, color: '#85704e', desc: 'Estructura externa de gran capacidad. Aumenta el límite de carga en 10 kg.' },
  boots_reinforced: { rarity: 'epic', name: 'Botas reforzadas', icon: '⌄', type: 'equipment', equipSlot: 'boots', sprint: 1.1, staminaDrain: 18, weight: 1.3, stack: 1, color: '#534637', desc: 'Suela de agarre y tobillo reforzado. Mejora la velocidad al correr y reduce el consumo de resistencia.' },

  red_dot: { rarity: 'rare', name: 'Mira de punto rojo', icon: '◎', type: 'weapon_mod', modSlot: 'optic', compatible: ['pistol', 'rifle', 'shotgun'], weight: 0.25, stack: 5, color: '#e05b46', modifiers: { spread: 0.72 }, desc: 'Retícula luminosa que mejora la precisión un 28 %. Compatible con todas las armas.' },
  scope_4x: { rarity: 'legendary', name: 'Óptica 4×', icon: '⌖', type: 'weapon_mod', modSlot: 'optic', compatible: ['rifle'], weight: 0.55, stack: 5, color: '#6fc1a3', modifiers: { spread: 0.55 }, desc: 'Óptica de aumento para el AR-15. Reduce la dispersión un 45 %.' },
  extended_mag: { rarity: 'epic', name: 'Cargador extendido', icon: '▥', type: 'weapon_mod', modSlot: 'magazine', compatible: ['pistol', 'rifle', 'shotgun'], weight: 0.4, stack: 5, color: '#c7a65c', modifiers: { magazine: 1.5 }, desc: 'Aumenta la capacidad del cargador un 50 %.' },
  suppressor: { name: 'Silenciador', icon: '▬', type: 'weapon_mod', modSlot: 'muzzle', compatible: ['pistol', 'rifle'], weight: 0.45, stack: 5, color: '#59625d', modifiers: { recoil: 0.78, spread: 0.94 }, desc: 'Reduce el retroceso y la firma sonora. No compatible con la escopeta.' },
  foregrip: { name: 'Empuñadura frontal', icon: '⊓', type: 'weapon_mod', modSlot: 'grip', compatible: ['rifle', 'shotgun'], weight: 0.3, stack: 5, color: '#3f4a43', modifiers: { recoil: 0.62 }, desc: 'Mejora el control vertical. Reduce el retroceso un 38 %.' },
  heavy_barrel: { name: 'Cañón pesado', icon: '═', type: 'weapon_mod', modSlot: 'muzzle', compatible: ['rifle', 'shotgun'], weight: 0.75, stack: 5, color: '#4d5652', modifiers: { damage: 1.14, spread: 0.9, recoil: 1.08 }, desc: 'Cañón de mayor calibre: +14 % de daño y −10 % de dispersión, a cambio de más retroceso.' }
});
