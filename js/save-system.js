export class SaveSystem {
  constructor(game, database) {
    this.game = game;
    this.database = database;
  }

  snapshot() {
    const game = this.game;
    const character = game.selectedCharacter;
    return {
      version: 1,
      schema: 'dead-horizon-save',
      updatedAt: new Date().toISOString(),
      playTime: Math.round(game.playTime || 0),
      player: {
        x: game.player.position.x,
        y: game.player.position.y,
        z: game.player.position.z,
        rotation: game.player.group.rotation.y,
        health: game.player.health,
        stamina: game.player.stamina,
        character: character.id,
        yaw: game.yaw,
        pitch: game.pitch
      },
      weapons: game.weapons.exportData(),
      melee: game.melee.exportData(),
      inventory: game.inventory.exportData(),
      equipment: game.equipment.exportData(),
      vehicles: game.vehicles.exportData(),
      world: game.environment.exportData(),
      stats: {
        kills: game.zombies.kills,
        distance: game.distanceTravelled
      },
      loot: {
        opened: game.loot.exportOpened()
      },
      horde: {
        timer: game.zombies.hordeTimer,
        wave: game.zombies.hordeWave
      },
      missions: game.missions.exportData(),
      bases: game.bases.exportData(),
      crafting: game.crafting.exportData()
    };
  }

  async save(slotId, label) {
    const data = this.snapshot();
    data.id = slotId;
    data.label = label;
    data.zone = this.game.world.getZone(this.game.player.position.x, this.game.player.position.z);
    await this.database.put(data);
    return data;
  }

  async load(slotId) {
    const data = await this.database.get(slotId);
    if (!data) return false;
    this.game.restoreSnapshot(data);
    return true;
  }

  async list() {
    const saves = await this.database.getAll();
    return saves.sort((a, b) => {
      if (a.id === 'auto') return -1;
      if (b.id === 'auto') return 1;
      return a.id.localeCompare(b.id);
    });
  }

  async delete(slotId) {
    return this.database.delete(slotId);
  }
}
