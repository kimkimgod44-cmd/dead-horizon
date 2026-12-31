import './account-scope.js';
import { recommendGraphicsPreset } from './graphics-preset.mjs';
import { activeMap, setActiveMap } from './terrain.js';
import { trackTelemetry } from './telemetry.js';
import { getApiBase } from './api-config.js';
import { getShopState } from './shop-api.mjs';
import { PerfLite } from './perf-lite.js';
import { PerfAdvanced } from './perf-advanced.js';
import { NightDark } from './night-dark.js';
import { DailyMissions } from './daily-missions.js';
import { Revive } from './revive.js';
import { Extras } from './extras.js';
import { Skills } from './skills.js';
import { Sights } from './sights.js';
import { NightCrate } from './night-crate.js';
import { FireModes } from './fire-modes.js';
import { BaseStations } from './base-stations.js';
import { Bosses } from './bosses.js';
import { Achievements } from './achievements.js';
import { Status } from './status.js';
import { Seasons } from './seasons.js';
import { Interiors } from './interiors.js';
import { Professions } from './professions.js';
import { Power } from './power.js';
import { TacticalSystem } from './tactical.js';
import { QuickUse } from './quickuse.js';
import { VoiceChat } from './voice-chat.js';
import { QuickChat } from './quickchat.js';
import { MultiplayerExpansion } from './multiplayer-expansion.js';
import { FireSystem } from './fx-fire.js';
import { startTutorial, isTutorialDone, startPlayableTutorial } from './tutorial.js';
import { initNature } from './ux-nature.js';
import { fillChatLine, avatarChip } from './avatars.js';
import { applyShopLoadout, applyShopToMatch } from './shop-equip.js';
import { initUiAnimations } from './ui-anim.js';
import { initRealism } from './realism.js';
import { hashWord } from './world-settings.js';
import { LobbySystem } from './lobby-system.js';
import { GraphicsGate } from './graphics-gate.js';
import { WorldSettings } from './world-settings.js';
import { SupplyDrops } from './supply-drops.js';
import { DynamicWeatherFx } from './weather-fx.js';
import * as THREE from 'three';
import { CONFIG, CHARACTERS, ZOMBIE_TYPES } from './config.js';
import { Spectator } from './spectator.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { ZombieManager } from './zombie.js';
import { InputManager, modalOpen } from './input.js';
import { AudioSystem } from './audio.js';
import { WeaponSystem } from './weapons.js';
import { SpatialAudio } from './spatial-audio.js';
import { EffectsSystem } from './effects.js';
import { Inventory } from './inventory.js';
import { CraftingSystem } from './crafting.js';
import { InventoryUI } from './inventory-ui.js';
import { LootManager } from './loot.js';
import { FloatingSystem } from './floating.js';
import { EquipmentSystem } from './equipment.js';
import { VehicleManager } from './vehicles.js';
import { EnvironmentSystem } from './environment.js';
import { GameDatabase } from './database.js';
import { SaveSystem } from './save-system.js';
import { SaveUI } from './save-ui.js';
import { ITEMS } from './items.js';
import { MissionManager, MISSIONS } from './missions.js';
import { BaseManager, BUILD_TYPES } from './bases.js';
import { MeleeSystem } from './melee.js';
import { CombatMusic } from './music.js';
import { DepthSystems } from './depth.js';
import { Depth2Systems } from './depth2.js';
import { Depth3Systems } from './depth3.js';
import { Depth4Systems } from './depth4.js';
import { ReflectionSystem } from './reflections.js';
import { Depth5Systems } from './depth5.js';
import { UrbanSystems } from './urban.js';
import { MusicPlayer } from './music-player.js';
import { AuthClient } from './auth-client.js';
import { HudEditor } from './hud-editor.js';
import { preloadGlbProps } from './glb-props.js';
import { preloadZombieModels } from './glb-zombies.js';
import { MultiplayerClient } from './multiplayer-client.js';
import { isTypingTarget } from './chat-ui.js';

// Ajustes de fábrica (v177): todos los gráficos apagados y opciones bajas. Una sola vez se borran los gráficos guardados de versiones anteriores
try {
  if (localStorage.getItem('dh.defaults.v178') !== '1') {
    // v62.1: la resolución al 55% y el filtro apagado dejaban el juego pixelado y saturado
    ['deadHorizon.resScale', 'cloneXit.perfLite.v1', 'cloneXit.perfLite.v2']
      .forEach((k) => localStorage.removeItem(k));
    localStorage.setItem('dh.defaults.v178', '1');
  }
} catch (e) { /* sin almacenamiento */ }

const GRAPHICS_PRESETS = {
  low: { label: 'Bajo', targetH: 480, dprCap: 1.15, maxPixels: 854 * 480, shadows: false, shadowSize: 512, drawDistance: 220, aa: 'FXAA', textures: 'Bajas', veg: 'Baja', reflectMode: 'off', reflect: 0, color: 118, exposure: 1.08, ambient: 1.05, maxZombies: 24, maxParticles: 24, fogMul: 0.85 },
  ultraopt: { label: 'Ultra Optimización', targetH: 320, dprCap: 0.7, maxPixels: 640 * 360, shadows: false, shadowSize: 256, drawDistance: 120, aa: 'off', textures: 'Mínimas', veg: 'Mínima', reflectMode: 'off', reflect: 0, color: 118, exposure: 1.04, ambient: 1.0, maxZombies: 10, maxParticles: 8, fogMul: 0.75 },
  soft: { label: 'Suave', targetH: 480, dprCap: 1, maxPixels: 854 * 480, shadows: false, shadowSize: 512, drawDistance: 260, aa: 'FXAA', textures: 'Medias', veg: 'Media', reflectMode: 'off', reflect: 0.25, color: 118, exposure: 1.03, ambient: 1.0, maxZombies: 32, maxParticles: 36, fogMul: 0.9 },
  medium: { label: 'Medio', targetH: 540, dprCap: 1.1, maxPixels: 960 * 540, shadows: false, shadowSize: 768, drawDistance: 300, aa: 'FXAA', textures: 'Medias', veg: 'Media', reflectMode: 'wet', reflect: 0.45, color: 118, exposure: 1.03, ambient: 1.0, maxZombies: 44, maxParticles: 56, fogMul: 1.0 },
  standard: { label: 'Estándar', targetH: 720, dprCap: 1.25, maxPixels: 1280 * 720, shadows: true, shadowSize: 1024, drawDistance: 180, aa: 'FXAA', textures: 'Altas', veg: 'Media', reflectMode: 'wet', reflect: 0.9, color: 118, exposure: 1.06, ambient: 1.1, maxZombies: 60, maxParticles: 80, fogMul: 1.0 },
  high: { label: 'Alto', targetH: 900, dprCap: 1.5, maxPixels: 1600 * 900, shadows: true, shadowSize: 2048, drawDistance: 420, aa: 'TAA', textures: 'Altas', veg: 'Alta', reflectMode: 'all', reflect: 1.1, color: 118, exposure: 1.1, ambient: 1.2, maxZombies: 80, maxParticles: 120, fogMul: 1.1 },
  max: { label: 'Máximo', targetH: 1080, dprCap: 2, maxPixels: 1920 * 1080, shadows: true, shadowSize: 4096, drawDistance: 520, aa: 'TAA', textures: 'Ultra', veg: 'Ultra', reflectMode: 'rtx', reflect: 1.3, color: 118, exposure: 1.14, ambient: 1.3, maxZombies: 100, maxParticles: 160, fogMul: 1.15 },
  ultra4k: { label: 'Ultra 4K', targetH: 2160, dprCap: 2, maxPixels: 3840 * 2160, shadows: true, shadowSize: 4096, drawDistance: 680, aa: 'TAA HQ', textures: 'Ultra 4K', veg: 'Ultra', reflectMode: 'rtx', reflect: 1.5, color: 118, exposure: 1.18, ambient: 1.4, hdr: true },
  custom: { label: 'Personalizado', targetH: 720, dprCap: 1.5, maxPixels: 1920 * 1080, shadows: true, shadowSize: 2048, drawDistance: 380, aa: 'FXAA', textures: 'Altas', veg: 'Media', reflectMode: 'all', reflect: 1.0, color: 118, exposure: 1.06, ambient: 1.1 }
};

class DeadHorizon {
  constructor() {
    this.appStartedAt = Date.now();
    this._telemetryFirstMatch = false;
    this.matchStartedAt = 0;
    this.canvas = document.getElementById('game-canvas');
    let initialQuality = 'standard';
    try {
      const savedQuality = localStorage.getItem('deadHorizon.graphicsQuality');
      if (savedQuality === 'auto') {
        initialQuality = recommendGraphicsPreset({
          cores: navigator.hardwareConcurrency || 4,
          memory: navigator.deviceMemory || 4,
          mobile: /Android|iPhone|iPad/i.test(navigator.userAgent || '')
        });
      } else if (savedQuality && GRAPHICS_PRESETS[savedQuality]) {
        initialQuality = savedQuality;
      }
    } catch (e) { /* usar calidad baja por defecto */ }
    const initialPreset = GRAPHICS_PRESETS[initialQuality] || GRAPHICS_PRESETS.low;
    // v239 solo pruebas: en GPU por software, antialias/high-performance puede
    // tumbar el arranque y dejar el lobby negro. Reintentos cada vez mas suaves
    // y con lienzo nuevo si el contexto anterior quedo envenenado.
    const isTestHost = location.hostname.indexOf('dead-horizon-web-test') === 0;
    if (isTestHost) {
      const attempts = [
        { antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false, stencil: false },
        { antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false, stencil: false, depth: true },
        { antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false, stencil: false, depth: false, alpha: false }
      ];
      let lastError = null;
      for (const opts of attempts) {
        try { this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, ...opts }); lastError = null; break; }
        catch (e) {
          lastError = e;
          const fresh = this.canvas.cloneNode(false);
          this.canvas.replaceWith(fresh);
          this.canvas = fresh;
        }
      }
      if (!this.renderer) { window.__dhWebglFailed = true; throw lastError || new Error('WebGL no disponible'); }
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        const fb = document.getElementById('lobby-fallback');
        if (fb) { fb.hidden = false; fb.textContent = 'Vista 3D pausada. Esperando recuperar WebGL…'; }
      });
      this.canvas.addEventListener('webglcontextrestored', () => {
        const fb = document.getElementById('lobby-fallback');
        if (fb) fb.hidden = true;
        try { this.renderer.setSize(window.innerWidth, window.innerHeight); } catch (_) {}
      });
      // v240 solo pruebas: liberar el unico contexto al salir/recargar para
      // que una pestana vieja no agote los contextos de la siguiente carga.
      window.addEventListener('pagehide', (e) => {
        if (e.persisted) return;
        try { if (this.lobby && this.lobby.preview) this.lobby.preview.dispose(); } catch (_) {}
        try { this.renderer.dispose(); this.renderer.forceContextLoss(); } catch (_) {}
      });
    } else {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initialPreset.dprCap || 1));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.graphics = initialPreset;
    this.resolutionScale = 100;
    try { const rs = parseInt(localStorage.getItem('deadHorizon.resScale'), 10); if (rs >= 35 && rs <= 100) this.resolutionScale = rs; } catch (e) { /* sin almacenamiento */ }
    this.loadDistPct = (navigator.deviceMemory && navigator.deviceMemory <= 4) ? 40 : 50;
    try { const ld = parseInt(localStorage.getItem('deadHorizon.loadDist'), 10); if (ld >= 40 && ld <= 100) this.loadDistPct = ld; } catch (e) { /* sin almacenamiento */ }
    this.graphicsRatio = 1;
    this.quality = initialQuality;
    this.displayBrightness = 1;
    this.displayGamma = 1;
    this.colorIntensity = 74;
    this.lightIntensity = 1.16;
    this.ambientIntensity = 1.1;
    this.shaderIntensity = 1;
    if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 420);
    this.clock = new THREE.Clock();
    this.state = 'boot';
    this.selectedCharacter = CHARACTERS[0];
    if (window.__DH_TEST_NO_MAPS_MODES) { try { this.selectedCharacter = CHARACTERS.find((c) => c.id === localStorage.getItem('dh.test.character.v1')) || CHARACTERS[0]; } catch (e) {} }
    this.duoAlertSound = true;
    this.duoAlertDist = 60;
    try { const dd = parseInt(localStorage.getItem('deadHorizon.duoAlertDist'), 10); if (dd >= 10 && dd <= 300) this.duoAlertDist = dd; } catch (e) { /* sin almacenamiento */ }
    try { this.duoAlertSound = localStorage.getItem('deadHorizon.duoAlertSound') !== '0'; } catch (e) { /* sin almacenamiento */ }
    this.sensitivity = 2.0;
    try { const sv = parseFloat(localStorage.getItem('cloneXit.sensitivity')); if (sv >= 0.4 && sv <= 5) this.sensitivity = sv; } catch (e) { /* sin almacenamiento */ }
    this.shakeIntensity = 1.2;
    this.panelOpacity = 0.55;
    this.fpsThreshold = 20;
    this._collisionDebugEnabled = false;
    this._collisionDebugTimer = 0;
    this._collisionDebugGroup = null;
    this._collisionDebugHelpers = new Map();
    this.yaw = 0;
    this.pitch = 0.18;
    this.shootCooldown = 0;
    this.reloadTimer = 0;
    this.menuTime = 0;
    this.zombiesKilledAtStart = 0;
    this.mapTimer = 0;
    this.shakeTime = 0;
    this.noiseTimer = 0;
    this.vehicleNoiseTimer = 0;
    this.isCinematic = false;
    this.firstPerson = true; // solo primera persona
    this.flashlightOn = false;
    this.flashlightInfinite = true; // La linterna no gasta batería
    this.flashlight = null;
    this.isExtracting = false;
    this.extractionTimer = 0;
    this.rescuePlane = null;
    this.cinematicTime = 0;
    this.minimap = document.getElementById('minimap');
    this.mapCtx = this.minimap ? this.minimap.getContext('2d') : null;
    this.costaMap = null; // solo web de prueba: lugares/ríos/conexiones de Costa Ceniza en los mapas
    if (activeMap() === 'costa-ceniza') import('./costa-ceniza-places.js').then((m) => { this.costaMap = m; }).catch(() => {});

    this.audio = new AudioSystem();
    this.music = new CombatMusic(this.audio);
    this.radio = new MusicPlayer(this.audio);
    this.multiplayer = null;
    this.depth = new DepthSystems(this);
    this.depth2 = new Depth2Systems(this);
    this.depth3 = new Depth3Systems(this);
    this.depth4 = new Depth4Systems(this);
    this.reflections = new ReflectionSystem(this);
    this.depth5 = new Depth5Systems(this);
    this.auth = new AuthClient((user) => {
      if (!this.multiplayer) {
        // En el modo prueba el cliente existe pero no se conecta a ningún servidor
        this.multiplayer = new MultiplayerClient(this.scene, () => this.player, () => this.auth.user, !!user.isTest);
        this.multiplayer.on('room_started', () => this.onRoomStarted());
        this.spectator?.bind(this.multiplayer);
        this.revive?.bind(this.multiplayer);
        if (this.lobby && this.lobby.net) this.lobby.net.attach(this.multiplayer);
      }
      if (this.saveSystem && !user.isTest) this.saveSystem.syncFromCloud();

      // Recupera desbloqueos comprados en el servidor sin confiar en precios ni saldos locales.
      // Solo aplica concesiones; no revoca desbloqueos locales obtenidos jugando (loot/fabricación).
      if (!user.isTest && this.auth?.token) {
        const sessionToken = this.auth.token;
        const accountId = String(user.id || '');
        getShopState({ apiBase: getApiBase(), token: sessionToken })
          .then((shop) => {
            // Descarta respuestas tardías si la sesión cambió mientras cargaba la tienda.
            if (this.auth?.token !== sessionToken || String(this.auth?.user?.id || '') !== accountId) return;
            const owned = new Set(shop.owned);
            if (owned.has('nv') && this.sights) {
              this.sights.nvUnlocked = true;
              this.sights.paint();
              document.dispatchEvent(new CustomEvent('cx-optic-changed', { detail: 'night' }));
            }
            if (owned.has('sup') && this.fireModes) {
              this.fireModes.unlocked = true;
              this.fireModes.on = true;
              this.fireModes.paint();
            }
          })
          .catch((err) => console.warn('No se pudieron recuperar los desbloqueos de la tienda:', err));
      }

      console.log('Superviviente autenticado:', user.username);
      const userTag = document.querySelector('.menu-status');
      if (userTag) userTag.innerHTML = `<span class="dot"></span> ID: <b>${user.username}</b> · ${user.isTest ? 'MODO PRUEBA LOCAL' : 'NEON CLOUD'}`;
    });
    this.heartbeatTimer = 0;
    this.lastMissionCompleted = 0;
    this.deathCount = 0;
    this.screens = {};
    ['boot', 'menu', 'character', 'settings', 'inventory', 'map', 'saves', 'missions', 'loading', 'gameover', 'pause', 'victory', 'lobby', 'profile', 'leaderboard', 'friends', 'stats', 'rank', 'weapons', 'gfxgate', 'clans', 'shop', 'skills', 'achievements'].forEach((name) => {
      this.screens[name] = document.getElementById(`screen-${name}`);
    });
    this.hud = document.getElementById('hud');
    this.fade = document.getElementById('fade');

    this.world = buildWorld(this.scene);
    this.environment = new EnvironmentSystem(this.scene, this.world, this.audio, this.camera, this);
    this.player = new Player(this.scene, this.world.colliders, {
      gender: this.selectedCharacter.gender,
      hairColor: this.selectedCharacter.hairColor,
      shirt: this.selectedCharacter.shirt,
      pants: this.selectedCharacter.pants,
      skin: this.selectedCharacter.skin,
      accent: this.selectedCharacter.accent
    });
    if (!this.world.platforms) this.world.platforms = [];
    this.player.platforms = this.world.platforms;
    this.zombies = new ZombieManager(this.scene, this.player, this.world.zombieSpawns, this.world.colliders);
    this.urban = new UrbanSystems(this);
    this.lobby = new LobbySystem(this);
    this.spectator = new Spectator(this);
    if (this.multiplayer) this.spectator.bind(this.multiplayer);
    this.revive = new Revive(this);
    if (this.multiplayer) this.revive.bind(this.multiplayer);
    this.worldSettings = new WorldSettings(this);
    this.supplyDrops = new SupplyDrops(this);
    this.gfxGate = new GraphicsGate(this);
    this.weatherFx = new DynamicWeatherFx(this);
    this.turrets = (this.world.landmarks?.turrets || []).map((t) => ({ ...t, shots: 0 }));
    this.jets = (this.world.landmarks?.jets || []).map((j) => ({ ...j }));
    this.pilotingJet = null;
    this._jetSpeed = 0;
    this._jetYaw = 0;
    this._jetPitch = 0;
    this.tracers = [];
    this.zombies.onHurt = (zombie, info) => {
      const rates = { runner: 1.3, brute: 0.72, screamer: 1.5, spitter: 1.12 };
      const rate = (rates[zombie.type] || 1) * (info.dismembered ? 0.85 : 1);
      this.spatial.playZombiePain(zombie, rate);
      const radius = info.dismembered ? 22 : zombie.type === 'screamer' ? 26 : 14;
      this.zombies.emitNoise(zombie.model.position, radius, 1, 'zombie-pain', zombie);
    };
    this.zombies.onDetect = (zombie, distance) => {
      if (this.state !== 'playing') return;
      const dx = zombie.model.position.x - this.player.position.x;
      const dz = zombie.model.position.z - this.player.position.z;
      const pan = distance > 0.1 ? (dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) / distance : 0;
      this.audio.detectAlert(distance, pan, zombie.type, this.computeOcclusion(zombie.model.position.clone().setY(zombie.model.position.y + 1.4)));
      this.music.setIntensity(Math.min(1, this.music.target + 0.1));
    };
    try { applyShopLoadout(); } catch (e) { /* tienda */ }
    this.weapons = new WeaponSystem(this.player, this.audio);
    this.melee = new MeleeSystem(this.player, this.audio);
    this.player.loadGLB('assets/models/survivor.glb').then(() => this.weapons.attachCurrent());
    this.spatial = new SpatialAudio(this.scene, this.camera);
    this.spatial.occlusionFn = (pos) => this.computeOcclusion(pos);
    this.effects = new EffectsSystem(this.scene, this.camera, document.getElementById('damage-layer'));
    this.melee.onHit = (results, heavy) => {
      this.audio.meleeHit(heavy);
      this.showHitMarker(false);
      for (const hit of results) this.effects.bloodBurst(hit.point, heavy);
      if (heavy) this.shakeTime = 0.18;
    };
    this.fx = new FireSystem(this);
    this.vehicles = new VehicleManager(this.scene, this.world.colliders, this.player, this.spatial, this);
    this.drivingVehicle = null;
    this.distanceTravelled = 0;
    this.playTime = 0;
    this.autoSaveTimer = 90;
    this.autoSaving = false;
    this.lastTravelPos = this.player.position.clone();
    this.inventory = new Inventory();
    this.crafting = new CraftingSystem(this.inventory);
    this.equipment = new EquipmentSystem(this.inventory, this.player);
    this.inventoryUI = new InventoryUI(this.inventory, this.crafting, this.equipment, this.weapons, {
      onUse: (id) => this.useItem(id),
      onEquip: (id) => {
        if (this.equipment.equip(id)) {
          this.inventoryUI.showToast(`Equipaste ${ITEMS[id].name}.`);
          return true;
        }
        this.inventoryUI.showToast('No se pudo equipar el objeto.');
        return false;
      },
      onUnequip: (slot) => {
        const id = this.equipment.equipped[slot];
        if (this.equipment.unequip(slot)) this.inventoryUI.showToast(`Guardaste ${ITEMS[id].name} en la mochila.`);
        else this.inventoryUI.showToast('No hay espacio suficiente en la mochila.');
      },
      onInstallMod: (index, slot, modId, weaponId) => {
        if (this.inventory.count(modId) <= 0) return;
        const result = this.weapons.equipMod(index, slot, modId);
        if (!result.ok) {
          this.inventoryUI.showToast('Esta modificación no es compatible con el arma.');
          return;
        }
        this.inventory.removeItem(modId, 1);
        if (result.previous) this.inventory.addItem(result.previous, 1);
        this.inventoryUI.showToast(`Instalaste ${ITEMS[modId].name}.`);
      },
      onRemoveMod: (index, slot) => {
        const weapon = this.weapons.weapons[index];
        const modId = weapon.mods[slot];
        if (!modId) return;
        if (!this.inventory.canAdd(modId, 1)) {
          this.inventoryUI.showToast('No hay espacio para guardar la modificación.');
          return;
        }
        const result = this.weapons.unequipMod(index, slot);
        if (result.ok) {
          this.inventory.addItem(modId, 1);
          this.inventoryUI.showToast(`Retiraste ${ITEMS[modId].name}.`);
        }
      },
      onDrop: (index, id) => {
        this.inventory.removeSlot(index, 1);
        this.inventoryUI.showToast(`Descartaste 1 × ${ITEMS[id].name}`);
      },
      onCraftStart: (recipe) => {
        const ok = this.crafting.start(recipe); if(ok) this.player.playAction('craft',1.2);
        if (!ok) this.inventoryUI.showToast('Faltan materiales o espacio en la mochila.');
        return ok;
      },
      onCraftComplete: (recipe) => {
        this.crafting.finish(recipe);
        this.inventoryUI.showToast(`Fabricaste ${ITEMS[recipe.output.id].name} ×${recipe.output.qty}`);
      }
    });
    this.loot = new LootManager(this.scene, this.inventory, this.player, this.world.chunkSize, (received, type, supply) => {
      if (supply === 'ammo') this.audio.supplyAmmo();
      else if (supply === 'health') this.audio.supplyHealth();
      else if (supply === 'mixed') this.audio.supplyMixed();
    }, (message) => this.inventoryUI.showToast(message));
    this.floating = new FloatingSystem(this.scene, this.world, this.loot, this.audio);
    this.missions = new MissionManager(
      this.inventory,
      () => { this.updateMissionHUD(); this.renderMissions(); },
      (message, duration) => this.inventoryUI.showToast(message, duration)
    );
    this.bases = new BaseManager(
      this.scene, this.world.colliders, this.inventory, this.player,
      (structure, def) => {
        this.audio.buildComplete();
        this.zombies.emitNoise(new THREE.Vector3(structure.x, 0, structure.z), 22, 2, 'construction');
        this.missions.notifyBuild(1);
        this.renderBuildPieces();
      },
      (message) => this.inventoryUI.showToast(message, 2400)
    );
    this.bases.onEnterShelter = (shelter) => {
      this.missions.notifyShelter(shelter.id);
      this.inventoryUI.showToast(`Entraste en ${shelter.name}. Zona segura y de construcción.`, 2600);
    };
    this.bases.onTurretHit = (zombie, damage) => {
      this.zombies.damage(zombie, damage, { zone: 'torso', credit: false });
    };
    this.bases.onMineBlast = (at) => {
      if (this.effects && this.effects.bloodBurst) {
        const p = at.clone(); p.y += 1;
        this.effects.bloodBurst(p, true);
        this.effects.bloodBurst(p.clone().add(new THREE.Vector3(0.4, 0.3, 0)), true);
      }
      if (this.audio && this.audio.crash) this.audio.crash(1.4);
      if (this.audio && this.audio.thunder) this.audio.thunder();
      this.zombies.emitNoise && this.zombies.emitNoise(at.clone(), 45, 3, 'explosion');
    };
    this.lastZombieKills = 0;
    this.missionReturnState = 'menu';
    this.missionCheckTimer = 0;
    this.buildCooldown = 0;
    this.inventoryReturnState = 'menu';
    this.saveReturnState = 'menu';
    this.database = new GameDatabase();
    this.saveSystem = new SaveSystem(this, this.database);
    this.saveSystem.syncFromCloud(); // baja las partidas de la nube al abrir el juego
    this.saveUI = new SaveUI(this.saveSystem, {
      onSave: async (slot) => {
        await this.saveSystem.save(slot, `Ranura ${slot.slice(-1)}`);
        this.inventoryUI.showToast('Partida guardada en la base de datos.');
      },
      onLoad: async (slot) => {
        if (this.saveReturnState === 'playing' && !window.confirm('Cargar esta partida reemplazará el progreso actual. ¿Continuar?')) return;
        const loaded = await this.saveSystem.load(slot);
        if (loaded) {
          this.closeSaves();
          this.inventoryUI.showToast('Partida cargada correctamente.');
        }
      },
      onDelete: async (slot) => {
        if (!window.confirm('¿Eliminar esta partida de la base de datos?')) return;
        await this.saveSystem.delete(slot);
      }
    });
    this.saveUI.bind();
    this.zombies.onHordeStart = (size, wave) => {
      this.audio.hordeHorn();
      this.audio.hordeRoar();
      this.music.combatSting();
      this.music.setHorde(true);
      if (wave > 0 && wave % 5 === 0) {
        if (this.bosses && this.bosses.spawnBoss) this.bosses.spawnBoss();
        this.inventoryUI.showToast(`¡JEFE DE HORDA en la oleada ${wave}!`, 4200);
      } else {
        this.inventoryUI.showToast(`HORDA ${wave} DETECTADA · ${size} infectados aproximándose`, 3600);
      }
    };
    this.zombies.onScream = () => {
      this.inventoryUI.showToast('Un chillador atrajo más infectados.', 2400);
    };
    this.zombies.onHordeEnd = () => {
      this.music.setHorde(false);
      this.audio.uiConfirm();
      this.missions.notifyHordeEnd();
      this.inventoryUI.showToast('Horda superada. El refugio resiste.', 2800);
    };
    this.input = new InputManager(this.canvas);
    this.raycaster = new THREE.Raycaster();

    this.bindUI();
    this.bindAccessibilitySettings();
    this.bindCollisionDebugSetting();
    const promptEl = document.getElementById('interact-prompt');
    if (promptEl) {
      promptEl.addEventListener('click', (e) => {
        e.preventDefault();
        this.input.actions.interact = true;
      });
    }
    this.setupFpsPanel();
    try {
      const storedQuality = localStorage.getItem('deadHorizon.graphicsQuality');
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      const software = location.hostname.indexOf('dead-horizon-web-test') === 0 && /swiftshader|llvmpipe|software/i.test(gpu);
      this.applyGraphicsQuality(software ? 'ultraopt' : (storedQuality || 'standard'));
    } catch (error) {
      this.applyGraphicsQuality('low');
    }
    try {
      const savedTuning = JSON.parse(localStorage.getItem('deadHorizon.visualTuning') || 'null');
      if (savedTuning && this.quality === 'custom') this.applyVisualTuning(savedTuning);
    } catch (error) { /* sin almacenamiento */ }
    try {
      const brightness = parseFloat(localStorage.getItem('deadHorizon.brightness'));
      const gamma = parseFloat(localStorage.getItem('deadHorizon.gamma'));
      this.applyDisplaySettings(Number.isFinite(brightness) ? brightness : 1, Number.isFinite(gamma) ? gamma : 1);
    } catch (error) {
      this.applyDisplaySettings(1, 1);
    }
    try {
      const storedMusic = localStorage.getItem('deadHorizon.musicVolume');
      if (storedMusic !== null) {
        const val = parseFloat(storedMusic);
        this.music?.setVolume(val);
        this.audio?.setMusicVolume(val);
        const slider = document.getElementById('opt-music');
        if (slider) slider.value = storedMusic;
      }
      const storedVol = localStorage.getItem('deadHorizon.volume');
      if (storedVol !== null) {
        const val = parseFloat(storedVol);
        this.audio?.setVolume(val);
        const slider = document.getElementById('opt-volume');
        if (slider) slider.value = storedVol;
      }
      const storedSteps = localStorage.getItem('deadHorizon.stepsVolume');
      if (storedSteps !== null) {
        const val = parseFloat(storedSteps);
        this.audio?.setStepsVolume(val);
        const slider = document.getElementById('opt-steps-volume');
        if (slider) slider.value = storedSteps;
      }
      const storedZombies = localStorage.getItem('deadHorizon.zombiesVolume');
      if (storedZombies !== null) {
        const val = parseFloat(storedZombies);
        this.audio?.setZombiesVolume(val);
        const slider = document.getElementById('opt-zombies-volume');
        if (slider) slider.value = storedZombies;
      }
      const storedRadio = localStorage.getItem('deadHorizon.radioVolume');
      if (storedRadio !== null) {
        const val = parseFloat(storedRadio);
        this.radio?.setVolume(val);
        const slider = document.getElementById('opt-radio-volume');
        if (slider) slider.value = storedRadio;
      }
    } catch (error) { /* sin almacenamiento */ }
    this.applyAccessibilitySettings();
    this.renderCharacterCards();
    this.setupResponsive();
    this.updateHUD();
    this.updateMinimap();
    this.updateMissionHUD();
    this.renderMissions();

    this.camera.position.set(52, 32, 58);
    this.camera.lookAt(0, 6, 0);
    this.bootSequence();
    this._rafId = 0;
    this._visibilityHandler = () => {
      if (document.hidden) {
        if (this._rafId) cancelAnimationFrame(this._rafId);
        this._rafId = 0;
        this.audio?.pauseForBackground?.();
      } else {
        this.clock.getDelta();
        this.audio?.resumeFromBackground?.();
        if (!this._rafId) this._rafId = requestAnimationFrame(() => this.animate());
      }
    };
    document.addEventListener('visibilitychange', this._visibilityHandler);
    this.animate();
  }

  bootSequence() {
    try { this._getMuzzleLight(); } catch (e) { /* sin escena aún */ }
    const fill = document.getElementById('boot-fill');
    const label = document.getElementById('boot-label');
    let progress = 0;
    const steps = [
      [22, 'Compilando shaders PBR…'],
      [48, 'Generando geometría del sector…'],
      [71, 'Cargando iluminación ambiental…'],
      [89, 'Inicializando inteligencia infectada…'],
      [100, 'Listo.']
    ];
    let index = 0;
    const tick = () => {
      const [value, text] = steps[index++];
      fill.style.width = value + '%';
      label.textContent = text;
      if (index < steps.length) setTimeout(tick, 260);
      else setTimeout(() => this.showScreen(this.gfxGate && this.shouldShowGfxGate() ? 'gfxgate' : 'menu'), 360);
    };
    setTimeout(tick, 280);
  }

  // La elección de gráficos sale solo la primera vez, o si el mundo/modo
  // elegido es pesado y los gráficos actuales pueden trabar el celular.
  shouldShowGfxGate() {
    try {
      const choice = localStorage.getItem('cloneXit.gfxChoice');
      if (!choice) return true;
      const map = activeMap();
      const mode = localStorage.getItem('dh.mode') || 'none';
      const mod = localStorage.getItem('dh.mod') || 'none';
      const heavy = map === 'nexterra' || map === 'isla' || mode === 'endless' || mode === 'siege' || mod === 'horde';
      if (!heavy) return false;
      const quality = localStorage.getItem('deadHorizon.graphicsQuality') || 'standard';
      if (!['standard', 'high', 'max', 'ultra4k', 'custom'].includes(quality)) return false;
      const seen = JSON.parse(localStorage.getItem('cloneXit.gfxChoiceFor') || '{}');
      return !seen[`${map}|${mode}|${mod}`];
    } catch (e) { return false; }
  }

  // Al salir de una partida en otro mapa/modo se vuelve al mundo 0 (normal).
  resetToWorldZero() {
    try {
      localStorage.removeItem('dh.mode');
      localStorage.removeItem('dh.mod');
      localStorage.removeItem('dh.endless');
    } catch (e) { /* sin almacenamiento */ }
    this._modeInit = false;
    this._gameMode = 'none';
    const inRoom = !!(this.multiplayer && this.multiplayer.currentRoom);
    // Web de prueba: Costa Ceniza es el único mapa; salir de partida no recarga ni cambia a original.
    const isTest = typeof location !== 'undefined' && location.hostname.indexOf('dead-horizon-web-test') === 0;
    if (!isTest && !inRoom && activeMap() !== 'original') {
      setActiveMap('original');
      setTimeout(() => location.reload(), 250);
      return true;
    }
    return false;
  }

  // Cada partida nueva: empieza de día y con una semilla de mundo distinta
  prepareNewMatch() {
    this.deathCount = 0;
    this.updateDeathHud();
    this.supplyDrops?.reset();
    this.mpHadOthers = false;
    this._lastStandingShown = false;
    if (this.environment) this.environment.time = 8 + Math.random() * 4;
    const ws = this.worldSettings;
    if (!ws) return;
    const room = this.multiplayer && this.multiplayer.currentRoom;
    const inRoom = this.lobby && this.lobby.mode === 'multiplayer' && this.lobby.activeRoom && room;
    // En una sala todos deben ver el mismo mundo: la semilla sale del código de la sala
    const seed = inRoom ? hashWord(String(room)) : 1 + Math.floor(Math.random() * 999998);
    ws.cfg.seed = seed;
    ws.pull();
    ws.apply(true);
    ws.toast('Semilla de esta partida: ' + seed, 3000);
  }

  // Superficie bajo los pies: define el sonido de los pasos
  footSurface() {
    const pos = this.player.position;
    const shelter = this.bases.currentShelter;
    const onSlab = (this.bases.shelters || []).some((s) => s.big && Math.hypot(pos.x - s.x, pos.z - s.z) <= 28);
    let surface = onSlab ? 'concrete' : shelter ? 'wood' : this.world.getSurface(pos.x, pos.z);
    const indoorKind = this.urban ? this.urban.indoorAt(pos.x, pos.z) : null;
    if (indoorKind) {
      surface = indoorKind === 'factory' ? 'metal' : (indoorKind === 'mall' || indoorKind === 'hospital' || indoorKind === 'station') ? 'tile' : 'concrete';
    }
    const rain = this.environment?.rainAmount || 0;
    const wet = (onSlab || shelter || indoorKind) ? 0 : rain;
    if (wet > 0.5 && (surface === 'dirt' || surface === 'grass')) surface = 'mud';
    this.currentSurface = surface;
    return { surface, wet };
  }

  camK() { return (this.camBobLevel ?? 60) / 100 * 1.6; }

  clearMatchHud() {
    // Cerrar overlays evita dejar interfaces de partida activas al volver al menú.
    this.inventoryUI?.close();
    this.screens?.inventory?.classList.remove('active');
    this.screens?.map?.classList.remove('active');
    // Cerrar el editor elimina sus listeners globales de arrastre.
    if (this.hudEditor?.editing) this.hudEditor.close();
    // Salir de un vehículo antes de ocultar el HUD evita dejar controles de conducción flotando.
    if (this.vehicles?.active) this.exitVehicle();
    if (this.input) this.input.enabled = false;
    this.hud?.classList.remove('active', 'driving', 'melee', 'building');
    document.body.classList.remove('driving', 'building', 'hud-editing');
    document.getElementById('interact-prompt')?.classList.remove('show');
    document.getElementById('flight-hud')?.classList.remove('on', 'stall');
    document.getElementById('cinematic-overlay')?.classList.remove('active');
    clearTimeout(this._respawnTimer);
    if (this.input?.actions) {
      this.input.actions.fire = false;
      this.input.actions.interact = false;
      this.input.actions.reload = false;
      this.input.actions.jump = false;
    }
  }

  showScreen(name) {
    Object.values(this.screens).forEach((s) => s.classList.remove('active'));
    if (this.screens[name]) this.screens[name].classList.add('active');
    if (name === 'menu') {
      this.clearMatchHud();
      this.state = 'menu';
    } else {
      this.hud.classList.remove('active');
      if (this.input) this.input.enabled = false;
    }
  }

  bindUI() {
    initUiAnimations();
    initRealism();
    try { const s = localStorage.getItem('cloneXit.camBob'); this.camBobLevel = s === null ? 60 : Math.max(0, Math.min(100, parseInt(s, 10) || 0)); } catch (e) { this.camBobLevel = 60; }
    const camSlider = document.getElementById('opt-cam-bob');
    const camLabel = document.getElementById('opt-cam-bob-val');
    if (camSlider) {
      camSlider.value = String(this.camBobLevel);
      if (camLabel) camLabel.textContent = this.camBobLevel + '%';
      camSlider.addEventListener('input', () => {
        this.camBobLevel = parseInt(camSlider.value, 10) || 0;
        if (camLabel) camLabel.textContent = this.camBobLevel + '%';
        try { localStorage.setItem('cloneXit.camBob', String(this.camBobLevel)); } catch (e) { /* sin almacenamiento */ }
      });
    }
    
    // ----- Extras del lobby -----
    // Reloj local
    const clockPill = document.getElementById('lb-clock-pill');
    const updateClock = () => {
      if (!clockPill) return;
      const d = new Date();
      clockPill.textContent = `● ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    };
    updateClock();
    setInterval(updateClock, 15000);

    // Ping real contra el servidor (si está disponible)
    const pingPill = document.getElementById('lb-ping-pill');
    const measurePing = async () => {
      if (!pingPill) return;
      if (!navigator.onLine) { pingPill.textContent = '● Sin conexión'; return; }
      const t0 = performance.now();
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4000);
        await fetch(getApiBase() + '/', { method: 'HEAD', cache: 'no-store', signal: ctrl.signal });
        clearTimeout(timer);
        pingPill.textContent = `● Ping: ${Math.round(performance.now() - t0)} ms`;
      } catch (e) {
        pingPill.textContent = '● Servidor dormido';
      }
    };
    setTimeout(measurePing, 2500);
    setInterval(measurePing, 45000);

    // Racha de días consecutivos abriendo el juego
    const K_STREAK = 'cloneXit.lobbyStreak.v1';
    const streakPill = document.getElementById('lb-streak-pill');
    let streak = { last: '', days: 0 };
    try { streak = Object.assign(streak, JSON.parse(localStorage.getItem(K_STREAK) || '{}')); } catch (e) { /* sin datos */ }
    const todayKey = new Date().toISOString().slice(0, 10);
    if (streak.last !== todayKey) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      streak.days = streak.last === yesterday ? (streak.days || 0) + 1 : 1;
      streak.last = todayKey;
      try { localStorage.setItem(K_STREAK, JSON.stringify(streak)); } catch (e) { /* sin almacenamiento */ }
    }
    if (streakPill) streakPill.textContent = `● Racha: ${streak.days || 1} día${(streak.days || 1) === 1 ? '' : 's'}`;

    // Ticker de consejos
    const TIPS = [
      '★ El sprint consume resistencia: úsalo para escapar, no para explorar.',
      '★ Las sombras atraen infectados. Apaga la linterna al esconderte.',
      '★ Recoge chatarra: es la moneda para mejorar tus armas.',
      '★ Cierra puertas detrás de ti para ganar segundos vitales.',
      '★ Dispara a la cabeza para ahorrar munición.',
      '★ De noche los infectados son más rápidos. Busca refugio.',
      '★ Reclama tus cofres y misiones diarias antes de medianoche.',
      '★ Juega en dúo: el compañero puede revivirte.',
      '★ Revisa el peso del inventario: ir ligero te hace más veloz.',
      '★ Las trampas de clavos frenan a las hordas perseguidoras.'
    ];
    const tickerEl = document.getElementById('lb-tip-ticker');
    let tipIdx = Math.floor(Math.random() * TIPS.length);
    const paintTip = () => { if (tickerEl) tickerEl.textContent = TIPS[tipIdx % TIPS.length]; tipIdx++; };
    paintTip();
    setInterval(paintTip, 9000);

    // Entrenamiento: partida rápida sin sala
    document.getElementById('btn-training')?.addEventListener('click', () => {
      if (this.depth3?.showToast) this.depth3.showToast('◎ Entrenamiento: prepárate…', 1600);
      this.startGame();
    });

    // Copiar ID al portapapeles
    document.getElementById('btn-copy-id')?.addEventListener('click', async () => {
      const idEl = document.getElementById('lobby-id') || document.getElementById('settings-id');
      const id = (idEl?.textContent || '').trim();
      if (!id) return;
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(id);
        else {
          const ta = document.createElement('textarea');
          ta.value = id; document.body.appendChild(ta); ta.select();
          document.execCommand('copy'); ta.remove();
        }
        this.depth3?.showToast?.(`▣ ID copiado: ${id}`, 2200);
      } catch (e) {
        this.depth3?.showToast?.('No se pudo copiar el ID', 2000);
      }
      if (this.audio?.noiseBurst) this.audio.noiseBurst(0.1, 900, 1.5, 0.14);
    });

    // Silenciar / activar sonido rápido
    const muteBtn = document.getElementById('btn-quick-mute');
    let muted = false;
    try { muted = localStorage.getItem('cloneXit.quickMute.v1') === '1'; } catch (e) { /* sin datos */ }
    const paintMute = () => {
      if (muteBtn) muteBtn.textContent = muted ? '♪ Silenciado' : '♪ Sonido';
      if (this.audio) this.audio.setVolume(muted ? 0 : 0.7);
    };
    paintMute();
    muteBtn?.addEventListener('click', () => {
      muted = !muted;
      try { localStorage.setItem('cloneXit.quickMute.v1', muted ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
      paintMute();
      this.depth3?.showToast?.(muted ? '♪ Sonido silenciado' : '♪ Sonido activado', 1800);
    });

    // Acceso directo a temas de color
    document.getElementById('btn-quick-theme')?.addEventListener('click', () => {
      document.getElementById('btn-settings')?.click();
      setTimeout(() => document.querySelector('.tab[data-tab="ui"]')?.click(), 120);
    });


    // Altura real del viewport (barras del navegador móvil)
    const setVH = () => { document.documentElement.style.setProperty('--vh', `${window.innerHeight * 0.01}px`); };
    setVH();
    window.addEventListener('resize', setVH);
    window.addEventListener('orientationchange', () => setTimeout(setVH, 240));
    // Intentar bloquear la orientación en horizontal cuando el navegador lo permita
    // Se permite jugar tanto en HORIZONTAL como en VERTICAL según la preferencia del usuario
    const checkOrientation = () => {
      const isPortrait = window.innerHeight > window.innerWidth;
      document.body.classList.toggle('portrait', isPortrait);
      document.body.classList.toggle('landscape', !isPortrait);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', () => setTimeout(checkOrientation, 200));

    document.getElementById('btn-play').addEventListener('click', () => this.playPressed());
    // Tras GUARDAR en MODOS se recarga para aplicar: entrar directo a partida, no al lobby.
    try {
      if (sessionStorage.getItem('dh.autoStart') === '1') {
        sessionStorage.removeItem('dh.autoStart');
        setTimeout(() => { if (this.state === 'menu') this.playPressed(); }, 1200);
      }
    } catch (e) { /* sin almacenamiento */ }
    // El botón de chat de partida lo maneja net-ui.js (un solo toggle)
    preloadGlbProps(); // carga los modelos GLB de la calle en segundo plano
    preloadZombieModels(); // modelos de zombis (si no cargan, se usan los de siempre)
    this.hudEditor = new HudEditor(() => this.onHudEditorClosed());
    this.hudEditor.applySaved();
    document.getElementById('btn-hud-editor')?.addEventListener('click', () => this.openHudEditor());
    const refreshTutorialBadge = () => {
      const btn = document.getElementById('btn-show-tutorial');
      if (!btn) return;
      const done = isTutorialDone();
      btn.classList.toggle('done', done);
      btn.innerHTML = done
        ? 'Tutorial <span class="tut-badge tut-done">Completado</span>'
        : 'Tutorial <span class="tut-badge tut-pending">Nuevo</span>';
    };
    document.getElementById('btn-show-tutorial')?.addEventListener('click', () => startTutorial(true));
    window.addEventListener('tutorial:done', refreshTutorialBadge);
    refreshTutorialBadge();
    document.getElementById('btn-pause-hud-editor')?.addEventListener('click', () => this.openHudEditor());
    document.getElementById('btn-character').addEventListener('click', () => this.showScreen('character'));
    document.getElementById('btn-settings').addEventListener('click', () => this.showScreen('settings'));
    document.getElementById('btn-inventory').addEventListener('click', () => this.openInventory(false));
    document.getElementById('btn-missions').addEventListener('click', () => this.openMissions(false));
    document.getElementById('btn-missions-hud').addEventListener('click', () => this.openMissions(true));
    document.getElementById('missions-close').addEventListener('click', () => this.closeMissions());
    document.getElementById('btn-saves').addEventListener('click', () => this.openSaves(false));
    document.getElementById('btn-saves-pause').addEventListener('click', () => this.openSaves(true));
    document.getElementById('saves-close').addEventListener('click', () => this.closeSaves());
    document.getElementById('btn-inventory-hud').addEventListener('click', () => this.openInventory(true));
    document.getElementById('btn-map-hud').addEventListener('click', () => this.openMap());
    document.getElementById('map-close').addEventListener('click', () => this.closeMap());
    document.getElementById('inventory-close').addEventListener('click', () => this.closeInventory());
    document.getElementById('build-exit').addEventListener('click', () => this.exitBuildMode());
    document.getElementById('build-rotate').addEventListener('click', () => this.bases.rotate());
    document.getElementById('build-place').addEventListener('click', () => this.bases.placeStructure());
    document.getElementById('btn-exit-vehicle')?.addEventListener('click', () => this.exitVehicle());
    document.getElementById('btn-car-exit-touch')?.addEventListener('click', () => this.exitVehicle());
    document.getElementById('build-pieces').addEventListener('click', (event) => {
      const card = event.target.closest('[data-build]');
      if (!card) return;
      this.bases.selectType(card.dataset.build);
      this.hud.classList.add('building');
      this.renderBuildPieces();
    });
    this.renderBuildPieces();
    document.getElementById('btn-character-confirm').addEventListener('click', () => {
      if (location.hostname.includes('dead-horizon-web-test')) {
        this.player.setCharacter({ gender: this.selectedCharacter.gender, hairColor: this.selectedCharacter.hairColor,
          shirt: this.selectedCharacter.shirt, pants: this.selectedCharacter.pants,
          skin: this.selectedCharacter.skin, accent: this.selectedCharacter.accent });
        this.showScreen('menu');
        return;
      }
      this.player.setColors({
        shirt: this.selectedCharacter.shirt,
        pants: this.selectedCharacter.pants,
        skin: this.selectedCharacter.skin,
        accent: this.selectedCharacter.accent
      });
      this.showScreen('menu');
    });
    document.querySelectorAll('[data-back="menu"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inMatch = ['playing', 'paused', 'victory', 'extracting'].includes(this.state)
          || document.querySelector('#screen-gameover.active, #screen-victory.active');
        if (inMatch) this.endGame();
        this.showScreen('menu');
      });
    });
    
    // Radio / Walkman Player
    const radioModal = document.getElementById('modal-radio');
    const radioList = document.getElementById('radio-playlist-list');
    if (radioList && this.radio) {
      radioList.innerHTML = this.radio.tracks.map((t, idx) => `
        <div class="radio-playlist-item ${idx === 0 ? 'active' : ''}" data-index="${idx}">
          <span><strong>${idx + 1}.</strong> ${t.title}</span>
          <small>${t.artist}</small>
        </div>
      `).join('');
      radioList.addEventListener('click', (e) => {
        const item = e.target.closest('.radio-playlist-item');
        if (!item) return;
        const idx = parseInt(item.dataset.index, 10);
        this.radio.play(idx);
      });
    }

    document.getElementById('btn-radio-menu')?.addEventListener('click', () => {
      radioModal?.classList.add('show');
      this.radio.updateUI();
    });
    document.getElementById('btn-radio-hud')?.addEventListener('click', () => {
      radioModal?.classList.add('show');
      this.radio.updateUI();
    });
    document.getElementById('btn-radio-close')?.addEventListener('click', () => {
      radioModal?.classList.remove('show');
    });
    document.getElementById('btn-radio-play')?.addEventListener('click', () => {
      this.radio.toggle();
    });
    document.getElementById('btn-radio-prev')?.addEventListener('click', () => {
      this.radio.prev();
    });
    document.getElementById('btn-radio-next')?.addEventListener('click', () => {
      this.radio.next();
    });
    document.getElementById('radio-volume')?.addEventListener('input', (e) => {
      this.radio.setVolume(parseFloat(e.target.value));
    });

    document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-resume').addEventListener('click', () => this.togglePause(false));
    document.querySelectorAll('.weather-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = this.environment.setManualWeather(btn.dataset.weather);
        this.environment.updateHUD();
        this.refreshWeatherButtons();
        this.inventoryUI.showToast(mode === 'auto' ? 'Clima automático' : `Clima fijado: ${this.environment.weatherName}`);
      });
    });
    document.getElementById('btn-retry').addEventListener('click', () => this.startGame());
    {
      const lightBtn = document.createElement('button');
      lightBtn.id = 'btn-flashlight';
      lightBtn.className = 'btn';
      lightBtn.textContent = '●'; lightBtn.title = 'Linterna'; lightBtn.setAttribute('aria-label', 'Linterna');
      lightBtn.style.cssText = 'position:absolute;top:132px;right:12px;z-index:20;pointer-events:auto;padding:6px 10px;font-size:12px';
      lightBtn.addEventListener('click', () => this.toggleFlashlight());
      this.hud.appendChild(lightBtn);
      const crouchBtn = document.createElement('button');
      crouchBtn.id = 'btn-crouch';
      crouchBtn.className = 'btn';
      crouchBtn.textContent = '●●'; crouchBtn.title = 'Agacharse'; crouchBtn.setAttribute('aria-label', 'Agacharse');
      crouchBtn.style.cssText = 'position:absolute;top:168px;right:12px;z-index:20;pointer-events:auto;padding:6px 10px;font-size:12px';
      crouchBtn.addEventListener('click', () => this.toggleCrouch());
      this.hud.appendChild(crouchBtn);
    }
    document.getElementById('btn-victory-restart')?.addEventListener('click', () => this.startGame());
    document.getElementById('btn-last-stand-continue')?.addEventListener('click', () => {
      this._lastStandingShown = false;
      document.getElementById('screen-last-standing')?.classList.remove('active');
      this.state = 'playing';
      if (this.input) this.input.enabled = true;
      this.hud.classList.add('active');
    });
    document.getElementById('btn-last-stand-menu')?.addEventListener('click', () => {
      this._lastStandingShown = false;
      document.getElementById('screen-last-standing')?.classList.remove('active');
      this.showScreen('menu');
      this.state = 'menu';
    });
    document.getElementById('btn-skip-cinematic')?.addEventListener('click', () => this.stopCinematic());
    window.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target)) return;
      if (e.code === 'F8') {
        e.preventDefault();
        this.toggleCollisionDebug();
        try { localStorage.setItem('deadHorizon.collisionDebug', this._collisionDebugEnabled ? '1' : '0'); } catch (_) {}
        const option = document.getElementById('opt-collision-debug');
        if (option) option.checked = this._collisionDebugEnabled;
        return;
      }
      if (e.code === 'F9') {
        e.preventDefault();
        const active = document.body.classList.toggle('diagnostic-mode');
        try { localStorage.setItem('deadHorizon.diagnostics', active ? '1' : '0'); } catch (_) {}
        const option = document.getElementById('opt-diagnostics');
        if (option) option.checked = active;
        this.depth3?.showToast?.(active ? 'Diagnóstico FPS/MEM activado · F9 para ocultar' : 'Diagnóstico FPS/MEM desactivado', 2200);
        return;
      }
      if (this.isCinematic && (e.code === 'Space' || e.code === 'Escape')) {
        this.stopCinematic();
      }
    });

    document.getElementById('opt-quality').addEventListener('change', (e) => {
      this.applyGraphicsQuality(e.target.value);
    });

    // Controles de Shaders y Reflejos desde el Menú de Opciones Principal
    const optReflMode = document.getElementById('opt-reflect-mode');
    if (optReflMode && this.reflections) {
      optReflMode.value = this.reflections.mode || 'wet';
      optReflMode.addEventListener('change', (e) => {
        this.reflections.setMode(e.target.value);
        const intSlider = document.getElementById('opt-reflect-intensity');
        if (intSlider) intSlider.value = String(Math.round(this.reflections.intensity * 100));
      });
    }

    const bindTuning = (id, apply) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => {
        this.quality = 'custom';
        const sel = document.getElementById('opt-quality');
        if (sel) sel.value = 'custom';
        apply(parseFloat(el.value));
        if (this.depth3 && this.depth3.showToast) this.depth3.showToast('Gráficos: configuración personalizada', 1800);
      });
    };
    bindTuning('opt-color', (v) => this.applyVisualTuning({ color: v }));
    bindTuning('opt-light', (v) => this.applyVisualTuning({ exposure: v / 100 }));
    bindTuning('opt-ambient', (v) => this.applyVisualTuning({ ambient: v / 100 }));
    bindTuning('opt-shader', (v) => this.applyVisualTuning({ shader: v / 100 }));
    bindTuning('opt-reflect-intensity', (v) => this.applyVisualTuning({ reflect: v / 100 }));

    const optReflInt = document.getElementById('opt-reflect-intensity');
    if (optReflInt && this.reflections) {
      optReflInt.value = String(Math.round(this.reflections.intensity * 100));
      optReflInt.addEventListener('input', (e) => {
        this.reflections.setIntensity(parseInt(e.target.value, 10) / 100);
      });
    }

    document.getElementById('opt-btn-perf')?.addEventListener('click', () => {
      this.applyGraphicsQuality('low');
      this.optimizePerformance();
      const qSelect = document.getElementById('opt-quality');
      if (qSelect) qSelect.value = 'low';
      const shk = document.getElementById('opt-shadows');
      if (shk) shk.checked = false;
      if (optReflMode) optReflMode.value = 'wet';
      if (optReflInt) optReflInt.value = '50';
    });
    const resSlider = document.getElementById('opt-res-scale');
    const resVal = document.getElementById('opt-res-scale-val');
    if (resSlider) {
      resSlider.value = String(this.resolutionScale);
      if (resVal) resVal.textContent = this.resolutionScale + ' %';
      resSlider.addEventListener('input', () => {
        this.resolutionScale = Math.max(35, Math.min(100, parseInt(resSlider.value, 10) || 100));
        if (resVal) resVal.textContent = this.resolutionScale + ' %';
        this.applyRenderResolution();
        try { localStorage.setItem('deadHorizon.resScale', String(this.resolutionScale)); } catch (err) { /* sin almacenamiento */ }
      });
    }
    const loadSlider = document.getElementById('opt-load-dist');
    const loadVal = document.getElementById('opt-load-dist-val');
    if (loadSlider) {
      loadSlider.value = String(this.loadDistPct);
      if (loadVal) loadVal.textContent = this.loadDistPct + ' %';
      loadSlider.addEventListener('input', () => {
        this.loadDistPct = Math.max(40, Math.min(100, parseInt(loadSlider.value, 10) || 70));
        if (loadVal) loadVal.textContent = this.loadDistPct + ' %';
        this.applyLoadDistance();
        try { localStorage.setItem('deadHorizon.loadDist', String(this.loadDistPct)); } catch (err) { /* sin almacenamiento */ }
      });
    }
    const duoAlertBox = document.getElementById('opt-duo-alert');
    if (duoAlertBox) {
      duoAlertBox.checked = this.duoAlertSound;
      duoAlertBox.addEventListener('change', () => {
        this.duoAlertSound = duoAlertBox.checked;
        try { localStorage.setItem('deadHorizon.duoAlertSound', duoAlertBox.checked ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
        if (this.duoAlertSound) this.audio.duoAlert();
        const dbadge = document.getElementById('duo-muted-badge');
        if (dbadge) dbadge.classList.toggle('show', !this.duoAlertSound);
      });
    }
    document.addEventListener('click', (e) => {
      if (!e.target.closest?.('#duo-mute-btn')) return;
      this.duoAlertSound = !this.duoAlertSound;
      try { localStorage.setItem('deadHorizon.duoAlertSound', this.duoAlertSound ? '1' : '0'); } catch (err) { /* sin almacenamiento */ }
      const box = document.getElementById('opt-duo-alert');
      if (box) box.checked = this.duoAlertSound;
      const btn = document.getElementById('duo-mute-btn');
      if (btn) btn.textContent = this.duoAlertSound ? '♪' : '♪';
      const badge = document.getElementById('duo-muted-badge');
      if (badge) badge.classList.toggle('show', !this.duoAlertSound);
      if (this.duoAlertSound) this.audio.duoAlert();
      this.depth3?.showToast(this.duoAlertSound ? 'Alerta de dúo activada.' : 'Alerta de dúo silenciada.', 2200);
    });
    const startBadge = document.getElementById('duo-muted-badge');
    if (startBadge) startBadge.classList.toggle('show', !this.duoAlertSound);
    const duoDist = document.getElementById('opt-duo-dist');
    const duoDistVal = document.getElementById('opt-duo-dist-val');
    if (duoDist) {
      duoDist.value = String(this.duoAlertDist);
      if (duoDistVal) duoDistVal.textContent = this.duoAlertDist + ' m';
      duoDist.addEventListener('input', () => {
        this.duoAlertDist = Math.max(10, Math.min(300, parseInt(duoDist.value, 10) || 60));
        if (duoDistVal) duoDistVal.textContent = this.duoAlertDist + ' m';
        try { localStorage.setItem('deadHorizon.duoAlertDist', String(this.duoAlertDist)); } catch (e) { /* sin almacenamiento */ }
      });
    }
    const hum = document.getElementById('opt-machine-hum');
    if (hum) {
      let on = true;
      try { on = localStorage.getItem('deadHorizon.machineHum') !== '0'; } catch (e) { /* sin almacenamiento */ }
      hum.checked = on;
      if (this.machineAudio) { if (on) this.machineAudio.unmuteHum(); else this.machineAudio.muteHum(); }
      hum.addEventListener('change', () => {
        if (this.machineAudio) { if (hum.checked) this.machineAudio.unmuteHum(); else this.machineAudio.muteHum(); }
        try { localStorage.setItem('deadHorizon.machineHum', hum.checked ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
      });
    }


    // Indicador de rendimiento: arrastrar y minimizar
    const liveEl = document.getElementById('perf-live');
    if (liveEl) {
      const K_LIVE = 'cloneXit.perfLive.v1';
      let cfg = { x: null, y: null, min: false };
      try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(K_LIVE) || '{}')); } catch (e) { /* sin datos */ }
      try {
        if (!localStorage.getItem('cx.liveCompact.v105')) {
          localStorage.setItem('cx.liveCompact.v105', '1');
          cfg = Object.assign(cfg, { min: true, x: null, y: null });
          localStorage.setItem(K_LIVE, JSON.stringify(cfg));
        }
      } catch (e) { /* sin almacenamiento */ }
      const saveLive = () => { try { localStorage.setItem(K_LIVE, JSON.stringify(cfg)); } catch (e) { /* sin almacenamiento */ } };
      const placeLive = () => {
        if (cfg.x !== null && cfg.y !== null) {
          liveEl.style.left = cfg.x + 'px';
          liveEl.style.top = cfg.y + 'px';
          liveEl.style.right = 'auto';
        }
      };
      liveEl.classList.toggle('min', !!cfg.min);
      placeLive();
      let drag = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0;
      liveEl.addEventListener('pointerdown', (e) => {
        drag = true; moved = false;
        sx = e.clientX; sy = e.clientY;
        const r = liveEl.getBoundingClientRect();
        ox = r.left; oy = r.top;
        liveEl.setPointerCapture(e.pointerId);
        liveEl.classList.add('dragging');
      });
      liveEl.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
        if (!moved) return;
        const x = Math.max(4, Math.min(window.innerWidth - liveEl.offsetWidth - 4, ox + dx));
        const y = Math.max(4, Math.min(window.innerHeight - liveEl.offsetHeight - 4, oy + dy));
        liveEl.style.left = x + 'px'; liveEl.style.top = y + 'px'; liveEl.style.right = 'auto';
      });
      const endLive = (e) => {
        if (!drag) return;
        drag = false;
        liveEl.classList.remove('dragging');
        try { liveEl.releasePointerCapture(e.pointerId); } catch (err) { /* ya liberado */ }
        if (moved) {
          const r = liveEl.getBoundingClientRect();
          cfg.x = Math.round(r.left); cfg.y = Math.round(r.top);
          saveLive();
        } else {
          cfg.min = !cfg.min;
          liveEl.classList.toggle('min', cfg.min);
          saveLive();
        }
      };
      liveEl.addEventListener('pointerup', endLive);
      liveEl.addEventListener('pointercancel', endLive);
      liveEl.addEventListener('dblclick', () => {
        cfg.x = null; cfg.y = null; cfg.min = false;
        liveEl.style.left = ''; liveEl.style.top = ''; liveEl.style.right = '10px';
        liveEl.classList.remove('min');
        saveLive();
      });
    }


    // Personalización del indicador de rendimiento: color y transparencia
    const K_PLV = 'cloneXit.perfLiveStyle.v1';
    let plvCfg = { color: '#c7ff3d', opacity: 82, autohide: 'off' };
    try { plvCfg = Object.assign(plvCfg, JSON.parse(localStorage.getItem(K_PLV) || '{}')); } catch (e) { /* sin datos */ }
    const liveStyleEl = document.getElementById('perf-live');
    const applyPlv = () => {
      if (liveStyleEl) {
        liveStyleEl.style.setProperty('--plv-accent', plvCfg.color);
        liveStyleEl.style.setProperty('--plv-bg-alpha', String((plvCfg.opacity ?? 82) / 100));
      }
      const ov = document.getElementById('plv-opacity');
      const ol = document.getElementById('plv-opacity-val');
      if (ov) ov.value = String(plvCfg.opacity ?? 82);
      if (ol) ol.textContent = `${plvCfg.opacity ?? 82} %`;
      document.querySelectorAll('.plv-color-dot').forEach((b) => {
        b.classList.toggle('active', b.dataset.plvColor.toLowerCase() === String(plvCfg.color).toLowerCase());
      });
      const ah = document.getElementById('plv-autohide');
      if (ah) ah.value = plvCfg.autohide || 'off';
      this.perfLiveAutoHide = plvCfg.autohide || 'off';
    };
    const savePlv = () => { try { localStorage.setItem(K_PLV, JSON.stringify(plvCfg)); } catch (e) { /* sin almacenamiento */ } };
    applyPlv();
    document.querySelectorAll('.plv-color-dot').forEach((b) => {
      b.addEventListener('click', () => {
        plvCfg.color = b.dataset.plvColor;
        applyPlv(); savePlv();
      });
    });
    document.getElementById('plv-color-custom')?.addEventListener('input', (e) => {
      plvCfg.color = e.target.value;
      applyPlv(); savePlv();
    });
    document.getElementById('plv-opacity')?.addEventListener('input', (e) => {
      plvCfg.opacity = parseInt(e.target.value, 10);
      applyPlv();
    });
    document.getElementById('plv-opacity')?.addEventListener('change', () => savePlv());
    document.getElementById('plv-autohide')?.addEventListener('change', (e) => {
      plvCfg.autohide = e.target.value;
      this.perfLiveAutoHide = plvCfg.autohide;
      applyPlv(); savePlv();
      const live = document.getElementById('perf-live');
      if (live) live.classList.remove('autohidden');
    });

    // Modo manual de rendimiento: sin degradaciones automáticas
    const perfAutoEl = document.getElementById('opt-perf-auto');
    let perfAuto = false;
    try { perfAuto = localStorage.getItem('cloneXit.perfAuto.v1') === '1'; } catch (e) { /* sin datos */ }
    this.perfAuto = perfAuto;
    if (perfAutoEl) {
      perfAutoEl.checked = perfAuto;
      perfAutoEl.addEventListener('change', (e) => {
        this.perfAuto = e.target.checked;
        try { localStorage.setItem('cloneXit.perfAuto.v1', this.perfAuto ? '1' : '0'); } catch (err) { /* sin almacenamiento */ }
        this.depth3?.showToast?.(this.perfAuto ? 'Cambios automáticos ACTIVADOS' : 'Modo manual: el juego no cambiará nada solo', 2400);
      });
    }

    // Botón ▲ en partida: apaga los 13 efectos uno por uno sin congelar
    document.getElementById('btn-perf-hud')?.addEventListener('click', () => {
      const perf = this.perfLite;
      if (!perf) return;
      if (this._perfHudRunning) return;
      this._perfHudRunning = true;
      const keys = Object.keys(perf.state || {});
      let i = 0;
      const step = () => {
        if (i >= keys.length) {
          this._perfHudRunning = false;
          this.depth3?.showToast?.('✓ 13/13 efectos apagados', 2600);
          if (this.audio?.playSuccessChime) this.audio.playSuccessChime();
          return;
        }
        const k = keys[i];
        perf.state[k] = false;
        perf.run(k, false);
        i++;
        this.depth3?.showToast?.(`▲ ${i}/${keys.length} apagados`, 700);
        setTimeout(step, 60);
      };
      if (this.audio?.noiseBurst) this.audio.noiseBurst(0.1, 800, 1.5, 0.14);
      step();
    });


    // Nivel de optimización ajustable (1 suave .. 4 máxima)
    const PERF_LEVELS = {
      1: { name: 'Suave', desc: 'Apaga solo lo más pesado: sombras y resolución completa.', keys: ['shadows', 'res'] },
      2: { name: 'Equilibrado', desc: 'Apaga sombras, lluvia, niebla y resolución completa.', keys: ['shadows', 'rain', 'fog', 'res'] },
      3: { name: 'Alto', desc: 'Apaga sombras, lluvia, niebla, reflejos, fuego, detalle y resolución.', keys: ['shadows', 'rain', 'fog', 'reflect', 'fire', 'detail', 'res'] },
      4: { name: 'Máxima', desc: 'Apaga los 13 efectos. El máximo rendimiento posible.', keys: ['gfx', 'shadows', 'reflect', 'filter', 'post', 'rain', 'fog', 'fire', 'world', 'detail', 'camera', 'res', 'ui'] }
    };
    const lvlSlider = document.getElementById('opt-perf-level');
    const lvlVal = document.getElementById('opt-perf-level-val');
    const lvlDesc = document.getElementById('opt-perf-level-desc');
    const K_PERF_LEVEL = 'cloneXit.perfLevel.v1';
    let curLevel = 2;
    try { curLevel = parseInt(localStorage.getItem(K_PERF_LEVEL) || '2', 10); } catch (e) { /* sin datos */ }
    if (!PERF_LEVELS[curLevel]) curLevel = 2;
    const paintLevel = (n) => {
      const L = PERF_LEVELS[n] || PERF_LEVELS[2];
      if (lvlVal) lvlVal.textContent = `${n}/4 · ${L.name}`;
      if (lvlDesc) lvlDesc.textContent = L.desc;
      if (lvlSlider) lvlSlider.value = String(n);
    };
    paintLevel(curLevel);
    lvlSlider?.addEventListener('input', (e) => paintLevel(parseInt(e.target.value, 10)));

    document.getElementById('btn-perf-level-apply')?.addEventListener('click', () => {
      const n = parseInt(lvlSlider?.value || String(curLevel), 10);
      const L = PERF_LEVELS[n] || PERF_LEVELS[2];
      curLevel = n;
      try { localStorage.setItem(K_PERF_LEVEL, String(n)); } catch (e) { /* sin almacenamiento */ }
      paintLevel(n);
      const perf = this.perfLite;
      if (!perf || !perf.set) { this.enablePerformanceMode(); return; }
      let i = 0;
      const step = () => {
        if (i >= L.keys.length) {
          this.depth3?.showToast?.(`✅ Nivel ${n}/4 (${L.name}): ${L.keys.length} efectos apagados`, 3200);
          if (this.audio?.playSuccessChime) this.audio.playSuccessChime();
          return;
        }
        const k = L.keys[i];
        perf.state[k] = false;
        perf.run(k, false);
        i++;
        perf.paint?.();
        setTimeout(step, 55);
      };
      step();
    });

    document.getElementById('btn-perf-level-restore')?.addEventListener('click', () => {
      if (this.perfLite?.restore) this.perfLite.restore();
    });

    document.getElementById('btn-perf-mode')?.addEventListener('click', () => {
      if (this.perfLite?.simple) this.perfLite.simple();
      else this.enablePerformanceMode();
    });
    this.perfLite = new PerfLite(this);
    this.perfAdvanced = new PerfAdvanced(this);
    this.nightDark = new NightDark(this);
    this.dailyMissions = new DailyMissions(this);
    this.skills = new Skills(this);
    this.player.game = this;
    try {
      this.playerFill = new THREE.PointLight('#9fb4c8', 0.9, 7, 1);
      this.playerFill.position.set(0, 2.6, 1.2);
      this.player.group.add(this.playerFill);
    } catch (e) { /* sin luz de relleno */ }
    this.sights = new Sights(this);
    this.nightCrate = new NightCrate(this);
    this.fireModes = new FireModes(this);
    this.baseStations = new BaseStations(this);
    this.bosses = new Bosses(this);
    this.achievements = new Achievements(this);
    this.status = new Status(this);
    this.seasons = new Seasons(this);
    this.interiors = new Interiors(this);
    this.professions = new Professions(this);
    this.power = new Power(this);
    this.tactical = new TacticalSystem(this);
    this.quickUse = new QuickUse(this);
    this.voice = new VoiceChat(this, this.lobby);
    this.quickChat = new QuickChat(this);
    this.mpExp = new MultiplayerExpansion(this, this.multiplayer);
    this.extras = new Extras(this);
    document.getElementById('btn-perf-mode-pause')?.addEventListener('click', () => this.enablePerformanceMode());
    const optSens = document.getElementById('opt-sensitivity');
    optSens.value = String(this.sensitivity);
    optSens.addEventListener('input', (e) => {
      this.sensitivity = parseFloat(e.target.value);
      try { localStorage.setItem('cloneXit.sensitivity', String(this.sensitivity)); } catch (err) { /* sin almacenamiento */ }
    });
    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', (e) => fn(parseFloat(e.target.value)));
    };
    bind('pause-sensitivity', (v) => { this.sensitivity = v; try { localStorage.setItem('cloneXit.sensitivity', String(v)); } catch (err) { /* sin almacenamiento */ } const e = document.getElementById('opt-sensitivity'); if (e) e.value = String(v); });
    bind('pause-shake', (v) => {
      this.shakeIntensity = v;
      const e = document.getElementById('opt-shake'); if (e) e.value = String(v);
      try { localStorage.setItem('deadHorizon.shake', String(v)); } catch (error) { /* sin almacenamiento */ }
    });
    try {
      const savedOpacity = localStorage.getItem('deadHorizon.panelOpacity');
      if (savedOpacity !== null) this.panelOpacity = parseFloat(savedOpacity);
    } catch (error) { /* sin almacenamiento */ }
    try {
      const savedThreshold = localStorage.getItem('deadHorizon.fpsThreshold');
      if (savedThreshold !== null) this.fpsThreshold = parseInt(savedThreshold, 10);
    } catch (error) { /* sin almacenamiento */ }
    const thSlider = document.getElementById('pause-fps-threshold');
    if (thSlider) thSlider.value = String(this.fpsThreshold ?? 20);
    bind('pause-fps-threshold', (v) => {
      this.fpsThreshold = Math.round(v);
      try { localStorage.setItem('deadHorizon.fpsThreshold', String(this.fpsThreshold)); } catch (error) { /* sin almacenamiento */ }
      this.savePanelConfig();
    });
    this.applyPanelOpacity(this.panelOpacity ?? 0.55);
    bind('pause-panel-opacity', (v) => this.applyPanelOpacity(v / 100));
    bind('pause-volume', (v) => {
      this.audio.setVolume(v);
      const e = document.getElementById('opt-volume'); if (e) e.value = String(v);
    });
    document.getElementById('pause-quality')?.addEventListener('change', (e) => {
      this.applyGraphicsQuality(e.target.value);
      const q = document.getElementById('opt-quality');
      if (q) q.value = e.target.value;
      const ps = document.getElementById('pause-shadows');
      if (ps) { ps.checked = !!(this.renderer.shadowMap && this.renderer.shadowMap.enabled); ps.disabled = !(this.graphics && this.graphics.shadows); }
    });
    document.getElementById('pause-shadows')?.addEventListener('change', (e) => {
      this.shadowsEnabled = e.target.checked;
      if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = e.target.checked;
      const s = document.getElementById('opt-shadows');
      if (s) s.checked = e.target.checked;
      this.scene.traverse((o) => { if (o.isMesh && o.material) o.material.needsUpdate = true; });
    });
    const shakeInput = document.getElementById('opt-shake');
    if (shakeInput) {
      try {
        const savedShake = localStorage.getItem('deadHorizon.shake');
        if (savedShake !== null) {
          this.shakeIntensity = parseFloat(savedShake);
          shakeInput.value = String(this.shakeIntensity);
        }
      } catch (error) { /* sin almacenamiento */ }
      shakeInput.addEventListener('input', (e) => {
        this.shakeIntensity = parseFloat(e.target.value);
        try { localStorage.setItem('deadHorizon.shake', e.target.value); } catch (error) { /* sin almacenamiento */ }
      });
    }
    document.getElementById('opt-music')?.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      this.music?.setVolume(val);
      this.audio?.setMusicVolume(val);
      try { localStorage.setItem('deadHorizon.musicVolume', e.target.value); } catch (error) { /* sin almacenamiento */ }
    });
    document.getElementById('opt-steps-volume')?.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      this.audio?.setStepsVolume(val);
      try { localStorage.setItem('deadHorizon.stepsVolume', e.target.value); } catch (error) { /* sin almacenamiento */ }
    });
    document.getElementById('opt-zombies-volume')?.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      this.audio?.setZombiesVolume(val);
      try { localStorage.setItem('deadHorizon.zombiesVolume', e.target.value); } catch (error) { /* sin almacenamiento */ }
    });
    document.getElementById('opt-brightness').addEventListener('input', (e) => {
      this.applyDisplaySettings(parseFloat(e.target.value), this.displayGamma);
    });
    document.getElementById('opt-gamma').addEventListener('input', (e) => {
      this.applyDisplaySettings(this.displayBrightness, parseFloat(e.target.value));
    });
    
    // Cargar estilo de animación de interfaz
    const K_UI_ANIM = 'cloneXit.uiAnimStyle.v1';
    const curAnim = localStorage.getItem(K_UI_ANIM) || 'zoom';
    document.body.classList.add(`anim-style-${curAnim}`);

    // Velocidad ajustable de las animaciones (porcentaje -> factor)
    const K_UI_ANIM_SPEED = 'cloneXit.uiAnimSpeed.v1';
    const speedSlider = document.getElementById('opt-anim-speed');
    const speedLabel = document.getElementById('opt-anim-speed-val');
    const applySpeed = (pct) => {
      const factor = Math.max(0.6, Math.min(2, pct / 100));
      document.body.style.setProperty('--anim-speed', String(factor));
      if (speedLabel) speedLabel.textContent = `${pct} %`;
      if (speedSlider) speedSlider.value = String(pct);
    };
    const savedSpeed = parseInt(localStorage.getItem(K_UI_ANIM_SPEED) || '100', 10);
    applySpeed(Number.isFinite(savedSpeed) ? savedSpeed : 100);
    if (speedSlider) {
      speedSlider.addEventListener('input', (e) => applySpeed(parseInt(e.target.value, 10)));
      speedSlider.addEventListener('change', (e) => {
        const p = parseInt(e.target.value, 10);
        try { localStorage.setItem(K_UI_ANIM_SPEED, String(p)); } catch (err) { /* sin almacenamiento */ }
        if (this.depth3?.showToast) this.depth3.showToast(`⏱ Velocidad de animación: ${p} %`, 1800);
      });
    }

    document.querySelectorAll('.anim-style-card').forEach((card) => {
      const s = card.dataset.animStyle;
      if (s === curAnim) {
        card.style.borderColor = '#c7ff3d';
      } else {
        card.style.borderColor = 'rgba(255,255,255,0.1)';
      }
      card.addEventListener('click', () => {
        document.querySelectorAll('.anim-style-card').forEach((c) => c.style.borderColor = 'rgba(255,255,255,0.1)');
        card.style.borderColor = '#c7ff3d';
        document.body.classList.remove('anim-style-zoom', 'anim-style-slide', 'anim-style-glitch', 'anim-style-flip');
        document.body.classList.add(`anim-style-${s}`);
        localStorage.setItem(K_UI_ANIM, s);
        if (this.depth3?.showToast) this.depth3.showToast(`★ Estilo de animación activado: ${s.toUpperCase()}`, 2500);
        if (this.audio?.noiseBurst) this.audio.noiseBurst(0.12, 1100, 1.8, 0.16);
      });
    });

    
    // Tema de color del lobby
    const K_LB_THEME = 'cloneXit.lobbyTheme.v1';
    const lobbyEl = document.querySelector('.lobby-screen');
    const THEMES = ['acid', 'cyan', 'crimson', 'amber', 'violet', 'ice'];
    const paintTheme = (t) => {
      if (lobbyEl) lobbyEl.dataset.lbTheme = t;
      document.querySelectorAll('.lb-theme-swatch').forEach((b) => {
        b.classList.toggle('active', b.dataset.lbTheme === t);
      });
    };
    let savedTheme = 'acid';
    try { savedTheme = localStorage.getItem(K_LB_THEME) || 'acid'; } catch (e) { /* sin almacenamiento */ }
    if (!THEMES.includes(savedTheme) && !/^custom:#[0-9a-f]{6}$/i.test(savedTheme)) savedTheme = 'acid';
    paintTheme(savedTheme);
    // Temas personalizados
    const K_LB_CUSTOM = 'cloneXit.lobbyThemes.custom.v1';
    let customs = [];
    try { customs = JSON.parse(localStorage.getItem(K_LB_CUSTOM) || '[]'); } catch (e) { customs = []; }
    if (!Array.isArray(customs)) customs = [];

    const hexToRgb = (hex) => {
      const h = hex.replace('#', '');
      const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
      return [parseInt(v.slice(0,2),16), parseInt(v.slice(2,4),16), parseInt(v.slice(4,6),16)];
    };

    const applyCustomTheme = (hex) => {
      if (!lobbyEl) return;
      const [r,g,b] = hexToRgb(hex);
      lobbyEl.dataset.lbTheme = 'custom';
      lobbyEl.style.setProperty('--lb-accent', hex);
      lobbyEl.style.setProperty('--lb-soft', `rgba(${r},${g},${b},0.28)`);
      lobbyEl.style.setProperty('--lb-glow', `rgba(${r},${g},${b},0.42)`);
      document.querySelectorAll('.lb-theme-swatch, .lb-custom-item').forEach((b) => b.classList.remove('active'));
    };

    const clearCustomVars = () => {
      if (!lobbyEl) return;
      lobbyEl.style.removeProperty('--lb-accent');
      lobbyEl.style.removeProperty('--lb-soft');
      lobbyEl.style.removeProperty('--lb-glow');
    };

    const saveCustoms = () => { try { localStorage.setItem(K_LB_CUSTOM, JSON.stringify(customs)); } catch (e) { /* sin almacenamiento */ } };

    const renderCustoms = () => {
      const list = document.getElementById('lb-custom-list');
      const empty = document.getElementById('lb-custom-empty');
      if (!list) return;
      list.innerHTML = customs.map((t, i) => `
        <div class="lb-custom-item" data-idx="${i}" style="--sw:${t.color};position:relative;display:flex;align-items:center;gap:8px;padding:9px 10px;border:1px solid rgba(255,255,255,0.14);border-radius:9px;background:rgba(9,15,14,0.75);cursor:pointer;">
          <span style="width:14px;height:14px;border-radius:50%;background:${t.color};box-shadow:0 0 10px ${t.color};flex:none;"></span>
          <b style="flex:1;font-family:'Barlow Condensed',sans-serif;font-size:12px;letter-spacing:1.1px;color:#cfdacb;text-transform:uppercase;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${t.name}</b>
          <button class="lb-custom-del" data-del="${i}" type="button" style="background:none;border:none;color:#ff6b6b;font-size:14px;padding:0 2px;cursor:pointer;">✕</button>
        </div>`).join('');
      if (empty) empty.style.display = customs.length ? 'none' : 'block';

      list.querySelectorAll('.lb-custom-item').forEach((el) => {
        el.addEventListener('click', (ev) => {
          if (ev.target.closest('.lb-custom-del')) return;
          const t = customs[Number(el.dataset.idx)];
          applyCustomTheme(t.color);
          el.classList.add('active');
          try { localStorage.setItem(K_LB_THEME, 'custom:' + t.color); } catch (e) { /* sin almacenamiento */ }
          if (this.depth3?.showToast) this.depth3.showToast(`● Tema "${t.name}" aplicado`, 2200);
          if (this.audio?.noiseBurst) this.audio.noiseBurst(0.1, 1050, 1.6, 0.14);
        });
        el.querySelector('.lb-custom-del')?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          customs.splice(Number(ev.target.dataset.del), 1);
          saveCustoms();
          renderCustoms();
        });
      });
    };

    document.getElementById('lb-custom-save')?.addEventListener('click', () => {
      const colorEl = document.getElementById('lb-custom-color');
      const nameEl = document.getElementById('lb-custom-name');
      const hex = (colorEl?.value || '#00e5a0').toLowerCase();
      const name = (nameEl?.value || '').trim() || `Tema ${customs.length + 1}`;
      if (customs.some((t) => t.color === hex)) {
        if (this.depth3?.showToast) this.depth3.showToast('Ese color ya existe en tus temas', 2000);
        return;
      }
      customs.push({ name: name.slice(0, 16), color: hex });
      saveCustoms();
      if (nameEl) nameEl.value = '';
      applyCustomTheme(hex);
      try { localStorage.setItem(K_LB_THEME, 'custom:' + hex); } catch (e) { /* sin almacenamiento */ }
      renderCustoms();
      document.querySelectorAll('.lb-custom-item').forEach((el, i) => el.classList.toggle('active', i === customs.length - 1));
      if (this.depth3?.showToast) this.depth3.showToast(`★ Tema "${name.slice(0,16)}" guardado`, 2400);
      if (this.audio?.playSuccessChime) this.audio.playSuccessChime(); else if (this.audio?.noiseBurst) this.audio.noiseBurst(0.18, 1200, 1.8, 0.2);
    });

    document.querySelectorAll('.lb-theme-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.lbTheme;
        clearCustomVars();
        paintTheme(t);
        try { localStorage.setItem(K_LB_THEME, t); } catch (e) { /* sin almacenamiento */ }
        document.querySelectorAll('.lb-custom-item').forEach((el) => el.classList.remove('active'));
        if (this.depth3?.showToast) this.depth3.showToast(`● Tema del lobby: ${t.toUpperCase()}`, 2200);
        if (this.audio?.noiseBurst) this.audio.noiseBurst(0.1, 1000, 1.6, 0.14);
      });
    });

    renderCustoms();
    // Restaurar tema personalizado guardado
    if (typeof savedTheme === 'string' && savedTheme.startsWith('custom:')) {
      const hex = savedTheme.split(':')[1];
      if (/^#[0-9a-f]{6}$/i.test(hex)) {
        applyCustomTheme(hex);
        const idx = customs.findIndex((t) => t.color === hex);
        if (idx >= 0) document.querySelectorAll('.lb-custom-item')[idx]?.classList.add('active');
      }
    }

    document.getElementById('btn-reset-display').addEventListener('click', () => {
      this.applyDisplaySettings(1, 1);
    });
    // Guardar ajustes de audio e imagen al pulsar VOLVER en Ajustes
    document.querySelectorAll('#screen-settings [data-back]').forEach((btn) => {
      btn.addEventListener('click', () => this.saveAllAudioSettings());
    });
    window.addEventListener('beforeunload', () => this.saveAllAudioSettings());
    window.addEventListener('pagehide', () => this.saveAllAudioSettings());

    document.getElementById('opt-volume').addEventListener('input', (e) => {
      this.audio.setVolume(parseFloat(e.target.value));
      try { localStorage.setItem('deadHorizon.volume', e.target.value); } catch (_) {}
    });
    document.getElementById('opt-shadows').addEventListener('change', (e) => {
      const enabled = e.target.checked && this.graphics.shadows;
      if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = enabled;
      this.world.moon.castShadow = enabled;
      this.scene.traverse((obj) => {
        if (obj.material) obj.material.needsUpdate = true;
      });
      this.updateQualityInfo();
    });

    window.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target)) return;
      if (e.code === 'Escape') {
        if (this.hudEditor && this.hudEditor.editing) this.hudEditor.close();
        else if (this.bases.buildMode) this.exitBuildMode();
        else if (this.state === 'inventory') this.closeInventory();
        else if (this.state === 'map') this.closeMap();
        else if (this.state === 'saves') this.closeSaves();
        else if (this.state === 'missions') this.closeMissions();
        else if (this.state === 'playing' || this.state === 'paused') this.togglePause();
      }
      if (e.code === 'KeyV' && this.state === 'playing') this.toggleView();
      if (e.code === 'KeyX' && this.state === 'playing') this.toggleCrouch();
      if (e.code === 'KeyK' && this.state === 'playing') {
        const mode = this.environment.cycleManualWeather();
        this.environment.updateHUD();
        this.inventoryUI.showToast(mode === 'auto' ? 'Clima automático' : `Clima fijado: ${this.environment.weatherName}`);
      }
      if (e.code === 'KeyL' && this.state === 'playing') this.toggleFlashlight();
      if (e.code === 'KeyI') {
        if (this.state === 'playing') this.openInventory(true);
        else if (this.state === 'inventory') this.closeInventory();
      }
      if (e.code === 'KeyM') {
        if (this.state === 'playing') this.openMap();
        else if (this.state === 'map') this.closeMap();
      }
      if (e.code === 'KeyJ') {
        if (this.state === 'playing') this.openMissions(true);
        else if (this.state === 'missions') this.closeMissions();
      }
      if (e.code === 'KeyB' && this.state === 'playing') {
        this.toggleBuildMode();
      }
      if (this.state === 'playing' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
        this.switchWeapon(Number(e.code.slice(-1)) - 1);
      }
      if (this.state === 'playing' && e.code === 'Digit4') this.equipMelee();
      if (this.state === 'playing' && (e.code === 'Digit5' || e.code === 'Digit0')) this.toggleUnarmed();
      if (this.state === 'playing' && e.code === 'KeyC') this.cycleMelee();
      if (this.state === 'playing' && e.code === 'KeyG' && !this.bases.buildMode) {
        if (this.unarmedNow()) this.fistAttack(true); else this.meleeAttack(true);
      }
    });
    document.querySelectorAll('[data-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => this.switchWeapon(Number(btn.dataset.weapon)));
    });
    document.querySelectorAll('[data-melee]').forEach((btn) => {
      btn.addEventListener('click', () => this.equipMelee());
    });
    document.querySelectorAll('[data-unarmed]').forEach((btn) => {
      btn.addEventListener('click', () => this.toggleUnarmed());
    });
    document.getElementById('btn-melee-heavy')?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (this.unarmedNow()) this.fistAttack(true); else this.meleeAttack(true);
    });
    document.addEventListener('pointerdown', (event) => {
      if (event.target.closest('.screen button')) this.audio.uiClick();
    }, { passive: true });
    window.addEventListener('resize', () => this.onResize());
    const unlockAudio = () => {
      this.audio.init();
      this.music.start();
      this.music.setIntensity(0.1);
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
  }

  renderCharacterCards() {
    const grid = document.getElementById('character-grid');
    grid.innerHTML = '';
    CHARACTERS.forEach((character, index) => {
      const card = document.createElement('button');
      card.className = 'char-card' + (character.id === this.selectedCharacter.id ? ' selected' : '');
      card.style.setProperty('--accent', character.accent);
      card.style.setProperty('--shirt', character.shirt);
      card.style.setProperty('--pants', character.pants);
      card.style.setProperty('--skin', character.skin);
      card.style.setProperty('--hair', character.hairColor);
      card.innerHTML = `
        <span class="char-tag">${character.role.toUpperCase()}</span>
        <div class="char-silhouette">
          <i class="pack"></i><i class="head"></i><i class="torso"></i><i class="legs"></i>
        </div>
        <div class="char-info">
          <h3>${character.name}</h3>
          <p>${character.desc}</p>
        </div>`;
      card.addEventListener('click', () => {
        document.querySelectorAll('.char-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        this.selectedCharacter = character;
        if (window.__DH_TEST_NO_MAPS_MODES) { try { localStorage.setItem('dh.test.character.v1', character.id); } catch (e) {} if (this.player && this.player.setCharacter) this.player.setCharacter({ gender: character.gender, hairColor: character.hairColor, shirt: character.shirt, pants: character.pants, skin: character.skin, accent: character.accent }); }
        document.getElementById('character-desc').textContent = character.desc;
      });
      grid.appendChild(card);
    });
    document.getElementById('character-desc').textContent = this.selectedCharacter.desc;
  }

  setupResponsive() {
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('mobile');
    this.onResize();
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.graphics) this.applyRenderResolution();
  }


  // Botón de máximo rendimiento: apaga todo lo caro y baja la resolución
  enablePerformanceMode() {
    this.applyGraphicsQuality('low');
    if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = false;
    if (this.world?.moon) this.world.moon.castShadow = false;
    this.renderer.shadowMap.autoUpdate = false;
    if (this.reflections) {
      this.reflections.setMode('off');
      this.reflections.setIntensity(0);
    }
    if (this.fx) this.fx.quality = 0;
    if (this.machineAudio) this.machineAudio.muteHum();
    if (this.weatherFx) {
      this.weatherFx.enabled = false;
      this.weatherFx.drops = [];
      if (this.weatherFx.ctx && this.weatherFx.canvas) this.weatherFx.ctx.clearRect(0, 0, this.weatherFx.canvas.width, this.weatherFx.canvas.height);
    }
    if (this.environment) { this.environment.rain.visible = false; }
    this.resolutionScale = 55;
    this.graphics.targetH = Math.min(this.graphics.targetH || 360, 360);
    this.applyRenderResolution();
    try { localStorage.setItem('deadHorizon.resScale', '55'); } catch (e) { /* sin almacenamiento */ }
    const rs = document.getElementById('opt-res-scale'); const rv = document.getElementById('opt-res-scale-val');
    if (rs) rs.value = '55';
    if (rv) rv.textContent = '55 %';
    if (this.depth3?.showToast) this.depth3.showToast('RENDIMIENTO: sombras, reflejos, fuego y lluvia apagados · resolución 55 %', 4200);
  }

  optimizePerformance() {
    // 1. Forzar perfil de sombras y calidad a modo estable sin tirones
    this.applyGraphicsQuality('low');

    // 2. Apagar sombras dinámicas
    if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = false;
    if (this.world?.moon) this.world.moon.castShadow = false;

    // 3. Ajustar reflejos a modo ligero
    if (this.reflections) {
      this.reflections.setMode('wet');
      this.reflections.setIntensity(0.5);
    }

    // 4. Purgar caché de texturas y materiales para desahogar memoria
    this.renderer.renderLists?.dispose();

    // 5. Notificar al jugador
    if (this.depth3?.showToast) {
      this.depth3.showToast('● MODO FLUIDO: Sombras OFF, resolución adaptada y shaders optimizados', 4000);
    }
  }

  bindAccessibilitySettings() {
    const read = (key) => { try { return localStorage.getItem(key) === '1'; } catch (_) { return false; } };
    const write = (key, value) => { try { localStorage.setItem(key, value ? '1' : '0'); } catch (_) {} };
    const bindings = [
      ['opt-high-contrast', 'deadHorizon.a11y.highContrast'],
      ['opt-reduce-motion', 'deadHorizon.a11y.reduceMotion'],
      ['opt-reduce-flashes', 'deadHorizon.a11y.reduceFlashes'],
      ['opt-subtitles', 'deadHorizon.a11y.subtitles'],
      ['opt-telemetry', 'deadHorizon.telemetryConsent'],
      ['opt-diagnostics', 'deadHorizon.diagnostics']
    ];
    for (const [id, key] of bindings) {
      const input = document.getElementById(id);
      if (!input) continue;
      input.checked = read(key);
      input.addEventListener('change', () => {
        write(key, input.checked);
        this.applyAccessibilitySettings();
      });
    }
  }

  bindCollisionDebugSetting() {
    const input = document.getElementById('opt-collision-debug');
    if (!input) return;
    let enabled = false;
    try { enabled = localStorage.getItem('deadHorizon.collisionDebug') === '1'; } catch (_) {}
    input.checked = enabled;
    input.addEventListener('change', () => {
      try { localStorage.setItem('deadHorizon.collisionDebug', input.checked ? '1' : '0'); } catch (_) {}
      if (this._collisionDebugEnabled !== input.checked) this.toggleCollisionDebug();
    });
    if (enabled && !this._collisionDebugEnabled) this.toggleCollisionDebug();
  }

  applyAccessibilitySettings() {
    const read = (key) => { try { return localStorage.getItem(key) === '1'; } catch (_) { return false; } };
    const settings = [
      ['deadHorizon.a11y.highContrast', 'a11y-high-contrast'],
      ['deadHorizon.a11y.reduceMotion', 'a11y-reduce-motion'],
      ['deadHorizon.a11y.reduceFlashes', 'a11y-reduce-flashes'],
      ['deadHorizon.a11y.subtitles', 'a11y-subtitles'],
      ['deadHorizon.diagnostics', 'diagnostic-mode']
    ];
    for (const [key, className] of settings) document.body.classList.toggle(className, read(key));
    const reduced = read('deadHorizon.a11y.reduceMotion');
    const shake = document.getElementById('opt-shake');
    if (shake) shake.disabled = reduced;
    this.shakeIntensity = reduced ? 0 : Number(shake?.value ?? this.shakeIntensity ?? 1.2);
  }

  getRecommendedGraphicsPreset() {
    return recommendGraphicsPreset({
      cores: navigator.hardwareConcurrency || 4,
      memory: navigator.deviceMemory || 4,
      mobile: /Android|iPhone|iPad/i.test(navigator.userAgent || '')
    });
  }

  applyGraphicsQuality(value) {
    let key = value === 'auto' ? this.getRecommendedGraphicsPreset() : (GRAPHICS_PRESETS[value] ? value : 'low');
    if (key === 'ultra4k' && !this.supports4K()) {
      key = 'max';
      if (this.depth3 && this.depth3.showToast) this.depth3.showToast('4K no disponible en esta GPU. Se aplicó Máximo.', 4200);
    }
    this.quality = key;
    this.graphics = GRAPHICS_PRESETS[key];
    this.applyRenderResolution();

    this.applyLoadDistance();
    if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = !!(this.graphics && this.graphics.shadows);
    this.world.moon.castShadow = this.graphics.shadows;
    if (this.world.moon.shadow) {
      this.world.moon.shadow.mapSize.set(this.graphics.shadowSize, this.graphics.shadowSize);
      if (this.world.moon.shadow.map) {
        this.world.moon.shadow.map.dispose();
        this.world.moon.shadow.map = null;
      }
    }
    const shadowToggle = document.getElementById('opt-shadows');
    if (shadowToggle) {
      shadowToggle.checked = this.graphics.shadows;
      shadowToggle.disabled = !this.graphics.shadows;
    }
    const select = document.getElementById('opt-quality');
    if (select) select.value = key;
    const pauseSelect = document.getElementById('pause-quality');
    if (pauseSelect) pauseSelect.value = key;
    if (this.reflections) {
      const mode = this.graphics.reflectMode || (this.graphics.shadows ? 'all' : 'off');
      if (this.reflections.mode !== mode) this.reflections.setMode(mode);
      else this.reflections.setIntensity(this.graphics.reflect ?? 1);
    }
    if (this.zombies?.setQualityLimit) this.zombies.setQualityLimit(this.graphics.maxZombies || 60);
    else if (this.zombies) this.zombies.maxHordeAlive = this.graphics.maxZombies || 60;
    if (this.effects) this.effects.maxBursts = this.graphics.maxParticles || 80;
    if (this.environment) this.environment.perfFogMul = this.graphics.fogMul ?? 1;
    this.applyVisualTuning({
      color: this.graphics.color, exposure: this.graphics.exposure,
      ambient: this.graphics.ambient, reflect: this.graphics.reflect,
      shader: (this.graphics.reflect ?? 1) * 1.0
    });
    try { localStorage.setItem('deadHorizon.graphicsQuality', key); } catch (error) { /* sin almacenamiento */ }
    this.scene.traverse((obj) => { if (obj.material) obj.material.needsUpdate = true; });
    const sync = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
    sync('opt-color', Math.round((this.graphics.color ?? 100)));
    sync('opt-light', Math.round((this.graphics.exposure ?? 1.06) * 100));
    sync('opt-ambient', Math.round((this.graphics.ambient ?? 1.1) * 100));
    sync('opt-shader', Math.round((this.graphics.reflect ?? 1) * 100));
    sync('opt-reflect-intensity', Math.round((this.graphics.reflect ?? 1) * 100));
    this.updateQualityInfo();
    this.updateGpuInfo();
  }

  supports4K() {
    if (this._supports4K !== undefined) return this._supports4K;
    let ok = true;
    try {
      const gl = this.renderer.getContext();
      const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      const weak = /adreno (5|6[0-1])|mali-[gt]?[0-9]|powervr|intel hd|uhd 6/i.test(gpu);
      const cores = navigator.hardwareConcurrency || 4;
      const mem = navigator.deviceMemory || 4;
      ok = maxTex >= 8192 && !weak && cores >= 4 && mem >= 4 && !/Android/i.test(navigator.userAgent);
      this._gpuName = gpu || 'GPU integrada';
    } catch (e) { ok = false; this._gpuName = 'GPU desconocida'; }
    this._supports4K = ok;
    return ok;
  }

  updateGpuInfo() {
    const el = document.getElementById('gpu-info');
    if (!el) return;
    const yes = this.supports4K();
    el.innerHTML = `GPU: <strong>${(this._gpuName || 'detectando').slice(0, 46)}</strong> · Ultra 4K ${yes ? 'disponible' : 'bloqueado por hardware'}`;
    const opt = document.querySelector('#opt-quality option[value="ultra4k"]');
    if (opt) opt.disabled = !yes;
  }

  // Zona que carga alrededor del jugador: 100% = como antes, 70% por defecto.
  applyLoadDistance() {
    const pct = Math.max(40, Math.min(100, this.loadDistPct ?? 70));
    const base = (this.graphics && this.graphics.drawDistance) || 300;
    if (this.camera) {
      this.camera.far = Math.round(base * (0.6 + 0.4 * pct / 100));
      this.camera.updateProjectionMatrix();
    }
    const radius = pct >= 85 ? 3 : pct >= 55 ? 2 : 1;
    if (this.world && this.world.streaming && this.world.streaming.setViewRadius) this.world.streaming.setViewRadius(radius);
    if (this.urban) this.urban.loadR = radius;
  }

  applyRenderResolution() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const targetH = this.graphics.targetH || 720;
    const deviceCap = Math.min(window.devicePixelRatio || 1, this.graphics.dprCap || 1.5);
    let ratio = Math.min(deviceCap, targetH / height);
    const pixels = width * height * ratio * ratio;
    if (pixels > this.graphics.maxPixels) {
      ratio = Math.sqrt(this.graphics.maxPixels / (width * height));
    }
    ratio = Math.max(0.45, Math.min(ratio, 2.5)) * ((this.resolutionScale ?? 100) / 100);
    ratio = Math.max(Math.min(1, 420 / height), ratio);
    this.graphicsRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height);
    this.updateQualityInfo();
  }

  applyVisualTuning(values = {}) {
    if (Number.isFinite(values.color)) this.colorIntensity = values.color;
    if (Number.isFinite(values.exposure)) this.lightIntensity = values.exposure;
    if (Number.isFinite(values.ambient)) this.ambientIntensity = values.ambient;
    if (Number.isFinite(values.shader)) this.shaderIntensity = values.shader;
    if (Number.isFinite(values.reflect) && this.reflections) {
      this.reflections.setIntensity(values.reflect);
    }
    this.renderer.toneMappingExposure = this.lightIntensity;
    this.scene.traverse((obj) => {
      if (obj.isHemisphereLight) obj.intensity = 1.15 * this.ambientIntensity;
      if (obj.isAmbientLight) obj.intensity = 0.6 * this.ambientIntensity;
    });
    if (this.world && this.world.moon) this.world.moon.intensity = 2.0 * this.ambientIntensity;
    const vol = this.reflections && this.reflections.volumetric;
    if (vol && vol.sunMesh && vol.sunMesh.material) {
      vol.sunMesh.material.opacity = Math.min(1, 0.45 * (this.shaderIntensity || 1));
    }
    this.applyDisplaySettings(this.displayBrightness, this.displayGamma);
    try {
      localStorage.setItem('deadHorizon.visualTuning', JSON.stringify({
        color: this.colorIntensity, exposure: this.lightIntensity,
        ambient: this.ambientIntensity, shader: this.shaderIntensity
      }));
    } catch (error) { /* sin almacenamiento */ }
  }


  saveAllAudioSettings() {
    try {
      const vol = document.getElementById('opt-volume')?.value;
      if (vol !== undefined) localStorage.setItem('deadHorizon.volume', vol);
      const mus = document.getElementById('opt-music')?.value;
      if (mus !== undefined) localStorage.setItem('deadHorizon.musicVolume', mus);
      const stp = document.getElementById('opt-steps-volume')?.value;
      if (stp !== undefined) localStorage.setItem('deadHorizon.stepsVolume', stp);
      const zmb = document.getElementById('opt-zombies-volume')?.value;
      if (zmb !== undefined) localStorage.setItem('deadHorizon.zombiesVolume', zmb);
      const rad = document.getElementById('opt-radio-volume')?.value;
      if (rad !== undefined) localStorage.setItem('deadHorizon.radioVolume', rad);
    } catch (_) {}
  }

  applyDisplaySettings(brightness, gamma) {
    this.displayBrightness = Math.max(0.6, Math.min(1.6, brightness));
    this.displayGamma = Math.max(0.7, Math.min(1.5, gamma));
    const exponent = 1 / this.displayGamma;
    for (const id of ['gamma-r', 'gamma-g', 'gamma-b']) {
      const func = document.getElementById(id);
      if (func) func.setAttribute('exponent', exponent.toFixed(3));
    }
    this.canvas.style.filter = this.perfNoFilter ? 'none' : `url(#gamma-adjust) brightness(${this.displayBrightness.toFixed(2)}) saturate(${((this.colorIntensity ?? 74) / 100).toFixed(2)}) sepia(0.08) contrast(1.03)`;
    const brightnessSlider = document.getElementById('opt-brightness');
    const gammaSlider = document.getElementById('opt-gamma');
    if (brightnessSlider) brightnessSlider.value = this.displayBrightness.toFixed(2);
    if (gammaSlider) gammaSlider.value = this.displayGamma.toFixed(2);
    try {
      localStorage.setItem('deadHorizon.brightness', this.displayBrightness.toFixed(2));
      localStorage.setItem('deadHorizon.gamma', this.displayGamma.toFixed(2));
    } catch (error) { /* sin almacenamiento */ }
  }

  updateQualityInfo() {
    const info = document.getElementById('quality-info');
    if (!info || !this.renderer) return;
    const canvas = this.renderer.domElement;
    const shadows = (this.renderer.shadowMap && this.renderer.shadowMap.enabled) ? `${this.graphics.shadowSize}px` : 'desactivadas';
    info.innerHTML = `<strong>${canvas.width} × ${canvas.height}</strong> · escala ${Math.round(this.graphicsRatio * 100)} % · sombras ${shadows}`;
  }

  // ---------- editor de HUD ----------
  openHudEditor() {
    if (this.state !== 'playing' && this.state !== 'paused') {
      this.lobby?.toast('Entra a una partida para editar el HUD.');
      return;
    }
    Object.values(this.screens).forEach((s) => s.classList.remove('active'));
    this.hud.classList.add('active');
    this.hudEditor.start();
  }

  onHudEditorClosed() {
    // El HUD solo se restaura cuando la partida continúa activa.
    if (this.state === 'paused') {
      this.hud.classList.add('active');
      Object.values(this.screens).forEach((s) => s.classList.remove('active'));
      this.screens.pause.classList.add('active');
      if (this.input) this.input.enabled = false;
    } else if (this.state === 'playing') {
      this.hud.classList.add('active');
      if (this.input) this.input.enabled = true;
    } else {
      this.hud.classList.remove('active');
      if (this.input) this.input.enabled = false;
    }
    try { this.input.joystick.x = 0; this.input.joystick.y = 0; } catch (e) { /* sin joystick */ }
  }

  // Botón INICIAR PARTIDA: si estás en una sala, avisa a la sala; si no, juegas solo
  playPressed() {
    const inRoom = this.lobby && this.lobby.mode === 'multiplayer' && this.lobby.activeRoom && this.multiplayer && this.multiplayer.currentRoom;
    if (inRoom) {
      this.multiplayer.startRoom();
      return;
    }
    this.startGame();
  }

  // El servidor avisó que la sala empieza: todos los de la sala entran a la partida
  onRoomStarted() {
    if (this._roomStarting) return;
    this._roomStarting = true;
    setTimeout(() => { this._roomStarting = false; }, 8000);
    this.startGame();
  }

  renderLoadDuoPerks() {
    const box = document.getElementById('load-duo-perks');
    if (!box) return;
    const duo = this.lobby?.profileExtra?.duo;
    if (!duo) { box.innerHTML = ''; box.classList.remove('show'); return; }
    const lvl = this.lobby?.duoPerks?.().level || 1;
    box.innerHTML = `<span class="ldp-head">DÚO CON ${String(duo.nick).toUpperCase()} · NIVEL ${lvl}/6</span>
      <span class="ldp-body">${this.lobby.duoPerkText(lvl)}</span>`;
    box.classList.add('show');
  }

  applyDuoPerks() {
    const p = this.lobby?.duoPerks?.() || { health: 0, stamina: 0, resist: 0 };
    if (!this.player) return;
    this.player.bonusHealth = p.health || 0;
    this.player.bonusStamina = p.stamina || 0;
    this.player.damageResist = p.resist || 0;
    this.player.health = Math.min(this.player.health, 100 + (p.health || 0));
    if (p.kit && this.inventory) {
      this.inventory.addItem('medkit', 1);
      this.inventory.addItem('bandage', 2);
    }
    if (p.ammo && this.inventory) {
      this.inventory.addItem('ammo_pistol', 30);
      this.inventory.addItem('ammo_rifle', 30);
    }
  }

  startGame() {
    // En multijugador el tiempo de la sala se detiene mientras se juega
    if (this.multiplayer && this.multiplayer.currentRoom && this.multiplayer.freezeRoomTimer) {
      this.multiplayer.freezeRoomTimer();
    }
    this.audio.init();
    this.lobby?.resetRun();
    this.applyDuoPerks();
    if (this.professions) this.professions.applyTo(this.player, this.inventory);
    this._shopApplied = false; this._statFingerprint = null;
    try { applyShopLoadout(); applyShopToMatch(this); } catch (e) { /* tienda */ }
    if (window.__DH_TEST_NO_MAPS_MODES && this.player && this.player.setCharacter) this.player.setCharacter({ gender: this.selectedCharacter.gender, hairColor: this.selectedCharacter.hairColor, shirt: this.selectedCharacter.shirt, pants: this.selectedCharacter.pants, skin: this.selectedCharacter.skin, accent: this.selectedCharacter.accent });
    this.renderLoadDuoPerks();
    this._profileTimer = 0;
    this.fade.classList.add('on');
    this.showScreen('loading');
    document.getElementById('screen-loading').classList.add('active');
    const fill = document.getElementById('load-fill');
    const label = document.getElementById('load-label');
    const percent = document.getElementById('load-percent');
    const tipEl = document.getElementById('load-tip');
    const tips = [
      'Consejo: la lluvia amortigua el ruido de tus pasos.',
      'Consejo: dispara y muévete; los infectados siguen el sonido.',
      'Consejo: cierra las puertas para frenar una horda.',
      'Consejo: bebe agua antes de que la sed merme tu resistencia.',
      'Consejo: las barandillas del segundo piso detienen caídas.',
      'Consejo: la bocina de la locomotora atrae a todo el sector.',
      'Consejo: en el centro comercial hay comida y mochilas.',
      'Consejo: apaga las luces y espera a que pase la horda.'
    ];
    let tipIndex = Math.floor(Math.random() * tips.length);
    if (tipEl) tipEl.textContent = tips[tipIndex];
    const tipTimer = setInterval(() => {
      tipIndex = (tipIndex + 1) % tips.length;
      if (tipEl) {
        tipEl.style.opacity = '0';
        setTimeout(() => { tipEl.textContent = tips[tipIndex]; tipEl.style.opacity = '1'; }, 180);
      }
    }, 2200);
    fill.style.width = '0%';
    if (percent) percent.textContent = '0%';
    let progress = 0;
    const setP = (p, text) => {
      progress = Math.max(progress, Math.min(100, p * 100));
      fill.style.width = progress + '%';
      if (percent) percent.textContent = Math.floor(progress) + '%';
      if (text) label.textContent = text;
    };
    (async () => {
          const nf = () => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));
          await nf();
          try {
          setP(0.02, 'Preparando la partida…');
          this.prepareNewMatch();
          this.player.reset();
          if (this.drivingVehicle) this.exitVehicle();
          await nf();
          // El mundo elegido se genera ahora, poco a poco (en el login y el lobby no se genera nada)
          // Funciones de partida: se cargan una sola vez, despacio, solo al entrar a jugar (no en el login ni en el lobby)
          if (window.__dhMatchInit) await window.__dhMatchInit((f, text) => setP(0.04 + 0.26 * f, text));
          await nf();
          await this.world.generate((f, text) => setP(0.30 + 0.26 * f, text));
          this.turrets = (this.world.landmarks?.turrets || []).map((t) => ({ ...t, shots: 0 }));
          this.jets = (this.world.landmarks?.jets || []).map((j) => ({ ...j }));
          try { initNature(this); } catch (e) { console.warn('naturaleza:', e); }
          if (window.__diag) window.__diag.step('partida: desplegando infectados');
          setP(0.58, 'Desplegando infectados…');
          this.zombies.reset();
          this.player.inWater = false;
          this.player.riding = null;
          this.player.crouching = false;
          this.player.crouchAmt = 0;
          document.getElementById('btn-crouch')?.classList.remove('active');
          this.underwater = 0;
          if (this.environment) this.environment.day = 1;
          this.isExtracting = false;
          if (this.rescuePlane) {
            this.scene.remove(this.rescuePlane);
            this.rescuePlane = null;
          }
          await nf();
          setP(0.64, 'Preparando armas y misiones…');
          this.weapons.reset();
          this.distanceTravelled = 0;
          this.playTime = 0;
          this.autoSaveTimer = 90;
          this.missions.reset();
          this.bases.reset();
          await nf();
          this.crafting.importData({ level: 1, xp: 0 });
          this.inventoryUI.clearCraftQueue();
          this.melee.importData({ active: false, currentIndex: 1, durability: [] });
          this.melee.weapons.forEach((weapon) => { weapon.durability = weapon.maxDurability; });
          this.hud.classList.remove('melee');
          this.exitBuildMode();
          this.lastZombieKills = 0;
          this.lastTravelPos.copy(this.player.position);
          await nf();
          setP(0.7, 'Cargando audio y clima…');
          this.spatial.init();
          await nf();
          this.zombies.setSpatialAudio(this.spatial);
          this.vehicles.attachAudio();
          this.zombiesKilledAtStart = 0;
          this.yaw = 0;
          this.pitch = 0.18;
          await nf();
          // Construye las celdas del mundo alrededor del jugador durante la barra, no mientras juegas
          try {
            const u = this.urban;
            const need = (u.loadR * 2 + 1) ** 2;
            const t0 = performance.now();
            let guard = 0;
            while (u.cells.size < need && guard++ < 80 && performance.now() - t0 < 6000) {
              const before = u.cells.size;
              u._stream();
              setP(0.74 + 0.14 * (u.cells.size / need), 'Generando la zona… ' + u.cells.size + '/' + need);
              if (u.cells.size === before) break;
              await nf();
            }
          } catch (e) { /* sin mundo previo */ }
          await nf();
          // Compila los materiales del mundo nuevo ANTES de entrar: si no, el primer fotograma
          // compila cientos de shaders de golpe y la pantalla se queda negra (el "congelamiento antes de la cinemática")
          try {
            setP(0.9, 'Compilando gráficos del sector…');
            const _cars = this.vehicles ? this.vehicles.vehicles : [];
            _cars.forEach((v) => { if (v.group.userData.interior) v.group.userData.interior.visible = true; });
            if (this.renderer.compileAsync) await this.renderer.compileAsync(this.scene, this.camera);
            else this.renderer.compile(this.scene, this.camera);
            _cars.forEach((v) => { if (v.group.userData.interior) v.group.userData.interior.visible = false; });
          } catch (e) { /* sin compilación previa */ }
          await nf();
          setP(1, 'Sincronizando controles…');
          Object.values(this.screens).forEach((s) => s.classList.remove('active'));
          this.state = 'playing';
          this.matchStartedAt = Date.now();
          if (!this._telemetryFirstMatch) {
            this._telemetryFirstMatch = true;
            trackTelemetry('first_match_started', { durationMs: this.matchStartedAt - this.appStartedAt });
          }
          this.startCinematic();
          setTimeout(() => startPlayableTutorial(this), 1500);
          await nf();
          this.audio.init();
          this.music.start();
          this.music.setIntensity(0.18);
          if (this.input) this.input.enabled = true;
          this.input.actions.fire = false;
          this.input.actions.reload = false;
          this.fade.classList.remove('on');
          this.audio.growl();
          this.updateHUD();
          } catch (error) {
            this.reportRuntimeError(error);
            Object.values(this.screens).forEach((s) => s.classList.remove('active'));
            this.state = 'playing';
            this.isCinematic = false;
            this.hud.classList.add('active');
            if (this.input) this.input.enabled = true;
          } finally {
            clearInterval(tipTimer);
            this.fade.classList.remove('on');
          }
    })();
  }

  endGame() {
    if (this.state === 'playing' && this.matchStartedAt) {
      trackTelemetry('match_abandoned', { durationMs: Date.now() - this.matchStartedAt, category: 'manual' });
      this.matchStartedAt = 0;
    }
    this.clearMatchHud();
    this.state = 'menu';
    this.resetToWorldZero();
  }

  refreshWeatherButtons() {
    const mode = this.environment.weatherMode;
    document.querySelectorAll('.weather-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.weather === mode);
    });
  }

  // Sala multijugador activa con 2 o más jugadores: no se puede pausar
  isMultiplayerMatchLocked() {
    const mp = this.multiplayer;
    if (!mp || !mp.currentRoom) return false;
    const remotes = mp.remotePlayers ? mp.remotePlayers.size : 0;
    const roster = this.lobby?.activeRoom?.players?.length || 0;
    const total = Math.max(remotes + 1, roster, this.mpPlayerCount || 0);
    return total >= 2;
  }

  togglePause(force) {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    // En multijugador con 2+ jugadores la partida no se detiene para nadie
    if (this.isMultiplayerMatchLocked()) {
      if (this.state === 'playing' && force !== false) {
        this.depth3?.showToast?.('● No puedes pausar: hay otro jugador en la partida', 2600);
        if (this.audio?.noiseBurst) this.audio.noiseBurst(0.12, 220, 1.2, 0.18);
      }
      return;
    }
    const shouldPause = force !== undefined ? force : this.state === 'playing';
    if (shouldPause) {
      this.state = 'paused';
      this.screens.pause.classList.add('active');
      this.refreshWeatherButtons();
      if (this.input) this.input.enabled = false;
      const day = document.getElementById('pause-day');
      const kills = document.getElementById('pause-kills');
      const health = document.getElementById('pause-health');
      if (day) day.textContent = this.environment?.day ?? 1;
      if (kills) kills.textContent = this.zombies?.kills ?? 0;
      if (health) health.textContent = Math.round(this.player.health);
      const ps = document.getElementById('pause-sensitivity');
      const psh = document.getElementById('pause-shake');
      const pv = document.getElementById('pause-volume');
      if (ps) ps.value = String(this.sensitivity);
      if (psh) psh.value = String(this.shakeIntensity ?? 1.2);
      if (pv) pv.value = String(this.audio.volume ?? 0.7);
      const pq = document.getElementById('pause-quality');
      const psh2 = document.getElementById('pause-shadows');
      if (pq) pq.value = this.quality || 'standard';
      if (psh2) { psh2.checked = !!(this.renderer.shadowMap && this.renderer.shadowMap.enabled); psh2.disabled = !(this.graphics && this.graphics.shadows); }
    } else {
      this.state = 'playing';
      this.screens.pause.classList.remove('active');
      this.hud.classList.add('active');
      if (this.input) this.input.enabled = true;
    }
  }

  toggleBuildMode() {
    if (this.bases.buildMode) this.exitBuildMode();
    else {
      this.bases.enterBuildMode();
      this.hud.classList.add('building');
      this.renderBuildPieces();
      this.inventoryUI.showToast('Modo construcción: elige una pieza y colócala dentro de un refugio.', 3000);
    }
  }

  exitBuildMode() {
    this.bases.exitBuildMode();
    this.hud.classList.remove('building');
  }

  renderBuildPieces() {
    const container = document.getElementById('build-pieces');
    if (!container) return;
    container.innerHTML = '';
    for (const [id, def] of Object.entries(BUILD_TYPES)) {
      const cost = Object.entries(def.cost).map(([item, qty]) => `${qty}${ITEMS[item].icon}`).join(' ');
      const can = this.bases.hasCost(id);
      const btn = document.createElement('button');
      btn.className = 'build-piece' + (this.bases.selectedType === id ? ' active' : '') + (can ? '' : ' missing');
      btn.dataset.build = id;
      btn.innerHTML = `<b>${def.icon}</b>${def.name}<br><span style="color:#7f8d83">${cost}</span>`;
      container.appendChild(btn);
    }
  }

  openMissions(fromGame = false) {
    if (this.state === 'dying' || this.state === 'gameover') return;
    this.missionReturnState = fromGame ? 'playing' : 'menu';
    this.state = 'missions';
    if (this.input) this.input.enabled = false;
    const prompt = document.getElementById('interact-prompt');
    if (prompt) prompt.classList.remove('show');
    this.renderMissions();
    this.showScreen('missions');
  }

  closeMissions() {
    this.screens.missions.classList.remove('active');
    if (this.missionReturnState === 'playing' && this.player.alive) {
      this.state = 'playing';
      this.audio.init();
      this.music.start();
      this.music.setIntensity(0.18);
      this.hud.classList.add('active');
      if (this.input) this.input.enabled = true;
    } else {
      this.showScreen('menu');
    }
  }

  updateMissionHUD() {
    const tracker = this.missions?.tracker;
    const title = document.getElementById('mission-title');
    const objective = document.getElementById('mission-objective');
    const bar = document.getElementById('mission-bar');
    const progress = document.getElementById('mission-progress');
    if (!title) return;
    if (!tracker) {
      title.textContent = 'Sector asegurado';
      objective.textContent = 'Todas las misiones completadas';
      if (bar) bar.style.width = '100%';
      if (progress) progress.textContent = `${this.missions.completed.length} / ${MISSIONS.length}`;
      return;
    }
    title.textContent = tracker.title;
    objective.textContent = tracker.objective;
    const percent = Math.min(100, (tracker.progress / tracker.target) * 100);
    if (bar) bar.style.width = percent + '%';
    if (progress) progress.textContent = `${tracker.progress} / ${tracker.target}`;
  }

  renderMissions() {
    const list = document.getElementById('mission-list');
    if (!list) return;
    const sheltersDone = this.bases.shelters.filter((sh) => sh.discovered).length;
    const sig = [this.missions.index, this.missions.progress, this.missions.completed.join(','),
      sheltersDone, this.bases.shelters.length, this.bases.totalBuilt, this.zombies.hordeWave].join('|');
    if (sig !== this._missionsSig) {
      this._missionsSig = sig;
      list.innerHTML = MISSIONS.map((mission, index) => {
        const completed = this.missions.completed.includes(mission.id);
        const active = this.missions.active?.id === mission.id;
        const locked = index > this.missions.index;
        const rewards = mission.rewards.map((r) => `${ITEMS[r.id]?.name || r.id} ×${r.qty}`).join(' · ');
        const percent = active ? Math.min(100, (this.missions.progress / mission.target) * 100) : 0;
        return `<div class="mission-card${active ? ' active' : ''}${completed ? ' completed' : ''}${locked ? ' locked' : ''}">`
          + `<div class="mission-index">${String(index + 1).padStart(2, '0')}</div>`
          + `<div class="mission-text"><strong>${mission.title}</strong><p>${mission.desc}</p>`
          + (active ? `<div class="mission-progress-mini"><i style="width:${percent}%"></i></div>` : '')
          + `</div><div class="mission-reward"><small>${completed ? 'COMPLETADA' : active ? 'EN CURSO' : locked ? 'BLOQUEADA' : 'PENDIENTE'}</small><span>${rewards}</span></div></div>`;
      }).join('');
    }
    const setText = (id, value) => {
      const el = document.getElementById(id);
      const text = String(value);
      if (el && el.textContent !== text) el.textContent = text;
    };
    setText('mission-count', `${this.missions.completed.length} / ${MISSIONS.length}`);
    setText('mission-shelters', `${sheltersDone} / ${this.bases.shelters.length}`);
    setText('mission-built', this.bases.totalBuilt);
    setText('mission-wave', this.zombies.hordeWave);
  }

  updateShelterTag() {
    const tag = document.getElementById('shelter-tag');
    if (!tag) return;
    const shelter = this.bases.currentShelter;
    tag.classList.toggle('show', Boolean(shelter));
    if (shelter) document.getElementById('shelter-status').textContent = shelter.name;
  }

  updateCombatAudio(dt) {
    const weights = { idle: 0.08, alert: 0.4, investigate: 0.55, search: 0.45, chase: 1, attack: 1.5, return: 0.1 };
    let sum = 0;
    let closest = Infinity;
    let chasing = 0;
    for (const zombie of this.zombies.zombies) {
      if (zombie.state === 'dead') continue;
      const distance = zombie.model.position.distanceTo(this.player.position);
      if (distance < closest) closest = distance;
      if (distance > 48) continue;
      const closeness = 1 - distance / 48;
      sum += (weights[zombie.state] ?? 0.1) * (0.25 + closeness * closeness * 0.75);
      if (zombie.state === 'chase' || zombie.state === 'attack') chasing++;
    }
    let threat = 1 - Math.exp(-sum * 0.7);
    // Tensión de supervivientes: cuando quedan pocos jugadores en la sala
    const few = this.fewPlayersLevel || 0;
    if (few > 0) threat = Math.max(threat, 0.35 + few * 0.35);
    if (this.zombies.hordeActive) threat = Math.max(threat, 0.9);
    if (this.player.health < 35) threat = Math.min(1, threat + 0.1);
    if (this.drivingVehicle) threat *= 0.75;
    this.music.setThreat(threat);
    let intensity = 0.1 + threat * 0.78 + Math.min(0.12, chasing * 0.03);
    if (closest < 9) intensity += 0.08;
    if (this.zombies.hordeActive) intensity = 0.95;
    if (this.player.health < 35) intensity += 0.1;
    if (few > 0) intensity = Math.max(intensity, 0.32 + few * 0.3);
    this.music.setIntensity(Math.max(0.08, Math.min(1, intensity)));
    this.music.update(dt, true);

    this.heartbeatTimer -= dt;
    if (this.player.health < 35 && this.heartbeatTimer <= 0) {
      this.heartbeatTimer = this.player.health < 20 ? 0.72 : 1.05;
      this.audio.heartbeat(this.player.health < 20);
    }
  }

  syncMissionProgress(dt) {
    if (this.zombies.kills > this.lastZombieKills) {
      const delta = this.zombies.kills - this.lastZombieKills;
      this.lastZombieKills = this.zombies.kills;
      this.audio.zombieDeath();
      this.quickUse?.onKills(delta);
      if (!this.melee.active && this.weapons.current) {
        const up = this.weapons.addKills(this.weapons.current.id, delta);
        if (up) { this.depth3?.showToast(`⭐ ${this.weapons.current.name}: nivel ${up}`, 3200); this.updateHUD(); }
      }
      this.missions.notifyKill(delta);
    }
    this.missionCheckTimer -= dt;
    if (this.missionCheckTimer <= 0) {
      this.missionCheckTimer = 0.6;
      this.missions.checkInventory();
    }
  }

  openSaves(fromGame = false) {
    if (this.state === 'dying' || this.state === 'gameover') return;
    this.saveReturnState = fromGame ? 'playing' : 'menu';
    this.state = 'saves';
    if (this.input) this.input.enabled = false;
    const prompt = document.getElementById('interact-prompt');
    if (prompt) prompt.classList.remove('show');
    this.showScreen('saves');
    this.saveUI.open(fromGame || this.saveReturnState === 'playing');
  }

  closeSaves() {
    this.saveUI?.close();
    this.screens.saves.classList.remove('active');
    if (this.saveReturnState === 'playing' && this.player.alive) {
      this.state = 'playing';
      this.hud.classList.add('active');
      if (this.input) this.input.enabled = true;
    } else {
      this.showScreen('menu');
    }
  }

  async autoSave() {
    if (this.autoSaving) return;
    this.autoSaving = true;
    try {
      await this.saveSystem.save('auto', 'Autoguardado');
      this.inventoryUI.showToast('Autoguardado completado.', 1600);
    } catch (error) {
      console.warn('No se pudo autoguardar.', error);
    } finally {
      this.autoSaving = false;
    }
  }

  restoreSnapshot(data) {
    if (this.vehicles.active) this.exitVehicle();
    this.saveReturnState = 'playing';
    this.state = 'playing';
    Object.values(this.screens).forEach((screen) => screen.classList.remove('active'));
    this.hud.classList.add('active');
    if (this.input) this.input.enabled = true;
    this.input.actions.fire = false;
    this.input.actions.interact = false;

    const character = (window.__DH_TEST_NO_MAPS_MODES ? this.selectedCharacter : CHARACTERS.find((c) => c.id === data.player?.character)) || this.selectedCharacter;
    this.selectedCharacter = character;
    if (location.hostname.includes('dead-horizon-web-test')) {
      this.player.setCharacter({ gender: character.gender, hairColor: character.hairColor,
        shirt: character.shirt, pants: character.pants, skin: character.skin, accent: character.accent });
    } else {
      this.player.setColors({ shirt: character.shirt, pants: character.pants, skin: character.skin, accent: character.accent });
    }
    try { applyShopToMatch(this); } catch (e) { /* tienda */ }

    const finiteOr = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
    this.deathCount = Math.max(0, Math.floor(finiteOr(data.stats?.deaths, 0)));
    this.updateDeathHud();
    const p = data.player || {};
    this.player.position.set(
      finiteOr(p.x, this.player.position.x),
      finiteOr(p.y, this.player.position.y),
      finiteOr(p.z, this.player.position.z)
    );
    this.player.group.position.copy(this.player.position);
    this.player.group.rotation.y = finiteOr(p.rotation, this.player.group.rotation.y);
    this.player.model.rotation.set(0, 0, 0);
    this.player.health = Math.max(1, Math.min(100, finiteOr(p.health, 100)));
    this.player.stamina = Math.max(0, Math.min(100, finiteOr(p.stamina, 100)));
    this.player.alive = true;
    this.player.inVehicle = false;
    this.player.group.visible = true;
    this.yaw = finiteOr(p.yaw, this.yaw || 0);
    this.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, finiteOr(p.pitch, 0.18)));

    this.inventory.importData(data.inventory);
    this.equipment.importData(data.equipment);
    this.weapons.importData(data.weapons);
    this.melee.importData(data.melee);
    this.hud.classList.toggle('melee', this.melee.active);
    this.vehicles.importData(data.vehicles);
    if (data.worldGen && this.worldSettings) {
      Object.assign(this.worldSettings.cfg, this.worldSettings.sanitize(data.worldGen));
      this.worldSettings.pull();
      this.worldSettings.apply(true);
    }
    this.environment.importData(data.world);
    this.loot.importOpened(data.loot?.opened || []);
    this.zombies.reset();
    // Conserva el día restaurado desde el guardado.
    this.isExtracting = false;
          if (this.rescuePlane) {
            this.scene.remove(this.rescuePlane);
            this.rescuePlane = null;
          }
    this.zombies.kills = Number(data.stats?.kills) || 0;
    this.zombies.hordeTimer = Number(data.horde?.timer) || 120;
    this.zombies.hordeWave = Number(data.horde?.wave) || 0;
    this.lastZombieKills = this.zombies.kills;
    this.exitBuildMode();
    this.bases.importData(data.bases);
    this.missions.importData(data.missions);
    this.crafting.importData(data.crafting);
    this.inventoryUI.clearCraftQueue();
    this.distanceTravelled = Number(data.stats?.distance) || 0;
    this.playTime = Math.max(0, Number(data.playTime) || 0);
    // Al reanudar, el acumulador de esta sesión debe partir del progreso ya
    // contabilizado en el perfil; de lo contrario el siguiente autosave vuelve
    // a sumar las bajas, días, tiempo y distancia anteriores al guardado.
    if (this.lobby) {
      this.lobby.resetRun();
      this.lobby._run = {
        kills: Math.max(0, Number(this.zombies.kills) || 0),
        days: Math.max(1, Number(this.environment?.day) || 1),
        time: Math.floor(this.playTime),
        distance: Math.max(0, Number(this.distanceTravelled) || 0)
      };
    }
    this.autoSaveTimer = 90;
    this.lastTravelPos.copy(this.player.position);
    this.hud.classList.remove('driving');
    document.body.classList.remove('driving');
    this.updateHUD();
    this.updateMinimap();
    this.environment.updateHUD();
  }

  openMap() {
    if (this.state !== 'playing') return;
    this.state = 'map';
    if (this.input) this.input.enabled = false;
    const prompt = document.getElementById('interact-prompt');
    if (prompt) prompt.classList.remove('show');
    this.showScreen('map');
    this.drawWorldMap();
  }

  closeMap() {
    if (this.state !== 'map') return;
    this.screens.map.classList.remove('active');
    this.hud.classList.add('active');
    this.state = 'playing';
    if (this.input) this.input.enabled = true;
  }

  enterVehicle() {
    if (this.bases.buildMode) this.exitBuildMode();
    if (this.melee.active) {
      this.melee.deactivate();
      this.hud.classList.remove('melee');
    }
    if (!this.vehicles.enterNearest()) return;
    this.input.carControls = { steer: 0, throttle: 0, turbo: false };
    this.drivingVehicle = this.vehicles.active; this.player.driving=true; this.player.playAction('interact',0.7);
    if (this.audio && this.audio.startEngine) this.audio.startEngine(this.drivingVehicle.data.style || 'car');
    this.hud.classList.add('driving');
    document.body.classList.add('driving');
    document.getElementById('vehicle-name').textContent = this.drivingVehicle.data.name;
    document.getElementById('vehicle-type').textContent = this.drivingVehicle.data.type;
    this.input.actions.fire = false;
  }

  exitVehicle() {
    const vehicle = this.vehicles.active;
    if (!vehicle || !this.vehicles.exitActive()) return;
    const heading = vehicle.heading;
    if (this.audio && this.audio.stopEngine) this.audio.stopEngine();
    if (this.audio && this.audio.updateSkid) this.audio.updateSkid(0);
    if (this.audio && this.audio.updateWindRush) this.audio.updateWindRush(0, false);
    if (this.audio && this.audio.updateTurbulence) this.audio.updateTurbulence(0, 0);
    this.drivingVehicle = null;
    this.input.carControls = { steer: 0, throttle: 0, turbo: false };
    this.yaw = heading + Math.PI;
    this.hud.classList.remove('driving');
    document.body.classList.remove('driving');
  }

  handleInteractions() {
    const prompt = document.getElementById('interact-prompt');
    const label = prompt?.querySelector('span');
    const loot = this.loot.nearest;
    const vehicle = this.vehicles.nearest;
    let text = '';
    let visible = false;
    const jet = this.nearestJet();
    if (this.pilotingJet) {
      const j = this.pilotingJet.group.position;
      text = j.y < 12 && this._jetSpeed < 30 ? 'Salir del caza' : 'Aterriza para salir';
      visible = true;
    } else if (this.drivingVehicle) {
      text = 'Salir del vehículo';
      visible = true;
    } else if (jet) {
      text = 'Pilotar caza de combate';
      visible = true;
    } else if (vehicle) {
      text = `Conducir ${vehicle.data.name}`;
      visible = true;
    } else if (loot) {
      text = 'Recoger suministros';
      visible = true;
    } else if (this.nightCrate && this.nightCrate.nearby()) {
      text = this.nightCrate.label();
      visible = true;
    } else if (this.bases && this.bases.nearbyAction(this.player.position)) {
      text = this.bases.nearbyAction(this.player.position).label;
      visible = true;
    } else if (this.baseStations && this.baseStations.nearby()) {
      text = this.baseStations.label(this.baseStations.nearby());
      visible = true;
    }
    if (prompt) {
      prompt.classList.toggle('show', visible);
      if (label) label.textContent = text;
    }
    if (!this.input.actions.interact) return;
    this.input.actions.interact = false;
    if (this.pilotingJet) {
      const j = this.pilotingJet.group.position;
      if (j.y < 12 && this._jetSpeed < 30) this.exitJet();
    } else if (this.drivingVehicle) this.exitVehicle();
    else if (jet) this.enterJet();
    else if (vehicle) this.enterVehicle();
    else if (loot) { this.player.pickupAnimTimer=0.6; this.player.playAction('grab',0.6); this.loot.lootNearest(); }
    else if (this.nightCrate && this.nightCrate.nearby()) this.nightCrate.take();
    else if (this.bases && this.bases.nearbyAction(this.player.position)) this.bases.useNearbyAction(this.player.position);
    else if (this.baseStations && this.baseStations.nearby()) this.baseStations.use(this.baseStations.nearby());
  }

  updateVehicleCamera(dt) {
    const vehicle = this.vehicles.active;
    if (!vehicle) return;
    if (this.firstPerson && !this.drivingVehicle) {
      const view = this.vehicles.cabinView(vehicle);
      this.camera.position.copy(view.pos);
      const sway = Math.sin(this.playTime * 9) * 0.004 * Math.min(1, Math.abs(vehicle.speed) / 10);
      this.camera.lookAt(view.pos.clone().addScaledVector(view.dir, 10).add(new THREE.Vector3(0, sway, 0)));
      return;
    }
    const L = vehicle.spec ? vehicle.spec.L : 4.6;
    const forward = new THREE.Vector3(Math.sin(vehicle.heading), 0, Math.cos(vehicle.heading));
    const desired = vehicle.group.position.clone().addScaledVector(forward, -(5.2 + L * 0.65)).add(new THREE.Vector3(0, 3.0 + L * 0.2, 0));
    this.camera.position.lerp(desired, 1 - Math.pow(0.0008, dt));
    const look = vehicle.group.position.clone().addScaledVector(forward, 3.5);
    look.y += 1.2;
    this.camera.lookAt(look);
  }

  drawCostaMap(ctx, toMap, size, labels) {
    const m = this.costaMap; if (!m) return;
    const d = m.COSTA_DATA, byId = new Map(d.lugares.map((p) => [p.id, p]));
    ctx.lineWidth = labels ? 1.6 : 0.7;
    for (const c of d.conexiones) {
      const a = byId.get(c.origen), b = byId.get(c.destino); if (!a || !b) continue;
      const pa = toMap(...m.costaToWorld(a.x_km, a.y_km)), pb = toMap(...m.costaToWorld(b.x_km, b.y_km));
      ctx.strokeStyle = c.tipo === 'ferrocarril' ? 'rgba(190,170,140,.55)' : c.tipo === 'carretera' ? 'rgba(220,210,170,.5)' : 'rgba(170,160,130,.28)';
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(70,170,220,.85)'; ctx.lineWidth = labels ? 3 : 1.4;
    for (const r of d.rios) {
      const pa = toMap(...m.costaToWorld(r.nace[0], r.nace[1])), pb = toMap(...m.costaToWorld(r.desemboca[0], r.desemboca[1]));
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y);
      ctx.quadraticCurveTo((pa.x + pb.x) / 2 + (pb.y - pa.y) * 0.12, (pa.y + pb.y) / 2 - (pb.x - pa.x) * 0.12, pb.x, pb.y); ctx.stroke();
      if (labels) { ctx.fillStyle = '#9fd8f2'; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(r.nombre.toUpperCase(), (pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 4); }
    }
    for (const place of d.lugares) {
      const p = toMap(...m.costaToWorld(place.x_km, place.y_km));
      if (place.tipo === 'región') {
        if (labels) { ctx.fillStyle = 'rgba(235,240,220,.75)'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(place.nombre.toUpperCase(), p.x, p.y); }
        continue;
      }
      ctx.fillStyle = place.peligro >= 8 ? '#ff5a32' : place.peligro >= 5 ? '#ffb21e' : '#7dff8a';
      const r = labels ? (place.tipo === 'ciudad' ? 4.5 : 2.6) : 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      if (labels && (place.tipo === 'ciudad' || place.tipo === 'zona original')) {
        ctx.fillStyle = '#e8f2dc'; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(place.nombre.toUpperCase(), p.x, p.y - 8);
      }
    }
  }

  drawWorldMap() {
    const canvas = document.getElementById('world-map');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const worldSize = this.world.worldSize;
    const scale = size / worldSize;
    const toMap = (x, z) => ({ x: (x + worldSize / 2) * scale, y: (z + worldSize / 2) * scale });
    ctx.fillStyle = '#08100c';
    ctx.fillRect(0, 0, size, size);

    const esCosta = activeMap() === 'costa-ceniza';
    if (!esCosta) {
    ctx.fillStyle = 'rgba(52,72,55,.32)';
    ctx.fillRect(size * 0.18, size * 0.18, size * 0.64, size * 0.64);
    ctx.fillStyle = 'rgba(118,103,55,.18)';
    ctx.fillRect(size * 0.03, size * 0.52, size * 0.32, size * 0.44);
    ctx.fillStyle = 'rgba(38,78,49,.22)';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(197,187,140,.38)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 12; i++) {
      const p = toMap(-960 + i * 160, 0);
      ctx.beginPath(); ctx.moveTo(p.x, 0); ctx.lineTo(p.x, size); ctx.stroke();
      const q = toMap(0, -960 + i * 160);
      ctx.beginPath(); ctx.moveTo(0, q.y); ctx.lineTo(size, q.y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(199,255,61,.25)';
    ctx.lineWidth = 3;
    ctx.strokeRect(size * 0.18, size * 0.18, size * 0.64, size * 0.64);

    ctx.fillStyle = 'rgba(220,230,215,.45)';
    ctx.font = '600 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CENTRO URBANO', size / 2, size / 2 - 9);
    ctx.fillText('DISTRITO INDUSTRIAL', size * 0.18, size * 0.78);
    ctx.fillText('BOSQUE PERIFÉRICO', size * 0.82, size * 0.16);
    } else {
      this.drawCostaMap(ctx, toMap, size, true);
    }

    for (const shelter of this.bases.shelters) {
      const sp = toMap(shelter.x, shelter.z);
      ctx.fillStyle = shelter.discovered ? '#7dff8a' : 'rgba(125,255,138,.45)';
      ctx.fillRect(sp.x - 6, sp.y - 6, 12, 12);
      ctx.strokeStyle = 'rgba(125,255,138,.8)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sp.x - 9, sp.y - 9, 18, 18);
      ctx.fillStyle = '#d4f5d8';
      ctx.font = '600 10px sans-serif';
      ctx.fillText(shelter.name.toUpperCase(), sp.x, sp.y - 14);
    }

    for (const vehicle of this.vehicles.vehicles) {
      const p = toMap(vehicle.group.position.x, vehicle.group.position.z);
      ctx.fillStyle = vehicle.active ? '#c7ff3d' : '#e3a93c';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 5);
      ctx.lineTo(p.x + 4, p.y + 4);
      ctx.lineTo(p.x - 4, p.y + 4);
      ctx.closePath();
      ctx.fill();
    }

    for (const entry of this.loot.crates.values()) {
      for (const crate of entry.group.children) {
        const p = toMap(crate.position.x, crate.position.z);
        ctx.fillStyle = '#6fc1a3';
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
    }

    const p = toMap(this.player.position.x, this.player.position.z);
    ctx.fillStyle = '#c7ff3d';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(199,255,61,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.stroke();

    this.drawDuoMarker(ctx, toMap, size);

    document.getElementById('map-coords').textContent = `X ${Math.round(this.player.position.x)} · Z ${Math.round(this.player.position.z)}`;
    document.getElementById('map-zone').textContent = this.world.getZone(this.player.position.x, this.player.position.z);
    document.getElementById('map-distance').textContent = `${Math.round(this.distanceTravelled)} m`;
    document.getElementById('map-vehicles').textContent = this.vehicles.vehicles.length;
  }

  openInventory(fromGame = false) {
    if (this.state === 'dying' || this.state === 'gameover') return;
    this.inventoryReturnState = fromGame ? 'playing' : 'menu';
    this.state = 'inventory';
    if (this.input) this.input.enabled = false;
    this.input.actions.fire = false;
    const prompt = document.getElementById('interact-prompt');
    if (prompt) prompt.classList.remove('show');
    this.showScreen('inventory');
    this.inventoryUI.open('bag');
  }

  closeInventory() {
    this.inventoryUI.close();
    this.screens.inventory.classList.remove('active');
    if (this.inventoryReturnState === 'playing' && this.player.alive) {
      this.state = 'playing';
      this.hud.classList.add('active');
      if (this.input) this.input.enabled = true;
    } else {
      this.showScreen('menu');
    }
  }

  useItem(id) {
    const def = ITEMS[id];
    if (!def) return;
    if (id === 'bandage' || id === 'medkit') {
      if (this.player.health >= 100) {
        this.inventoryUI.showToast('Tu salud ya está al máximo.');
        return;
      }
      const heal = Math.round((id === 'bandage' ? 35 : 75) * (this.player.healMult || 1));
      this.player.heal(heal); this.player.playAction('heal',1.1);
      if (this.skills) this.skills.onHeal();
      this.audio.heal();
      this.inventory.removeItem(id, 1);
      this.inventoryUI.showToast(`Usaste ${def.name}. +${heal} salud.`);
    } else if (id === 'food' || id === 'food_conserved') {
      const conserved = id === 'food_conserved';
      if (this.skills) this.skills.onEat();
      const heal = conserved ? 28 : 15;
      const stamina = conserved ? 60 : 40;
      this.player.heal(heal); this.player.playAction('eat',1.2);
      this.player.stamina = Math.min(100, this.player.stamina + stamina);
      this.audio.heal();
      this.inventory.removeItem(id, 1);
      this.inventoryUI.showToast(conserved
        ? `Comiste comida conservada. +${heal} salud, +${stamina} resistencia.`
        : `Comiste una ración. +${heal} salud, +${stamina} resistencia.`);
    } else if (id === 'water') {
      if (this.skills) this.skills.onEat();
      this.player.playAction('drink',1.1); this.player.stamina = Math.min(100, this.player.stamina + 50);
      this.inventory.removeItem(id, 1);
      this.inventoryUI.showToast('Bebiste agua. +50 resistencia.');
    } else if (id === 'nv_scope') {
      if (this.sights && this.sights.unlockNight()) {
        this.inventory.removeItem(id, 1);
        this.sights.setOptic('night');
        this.inventoryUI.showToast('Instalaste la mira nocturna. Apunta con ◎ para usarla.');
      } else {
        this.inventoryUI.showToast('Ya tienes la mira nocturna instalada.');
        return;
      }
    } else if (id === 'suppressor_kit') {
      if (this.fireModes && this.fireModes.unlockSuppressor()) {
        this.inventory.removeItem(id, 1);
        this.inventoryUI.showToast('Instalaste el silenciador universal. Actívalo con ♪ (tecla U).');
      } else {
        this.inventoryUI.showToast('Ya tienes el silenciador instalado.');
        return;
      }
    } else if (id === 'fuel_can') {
      const vehicle = this.vehicles.active || this.vehicles.nearest;
      if (!vehicle) {
        this.inventoryUI.showToast('No hay ningún vehículo cerca para reabastecer.');
        return;
      }
      if (vehicle.fuel >= 100) {
        this.inventoryUI.showToast('El depósito ya está lleno.');
        return;
      }
      vehicle.fuel = Math.min(100, vehicle.fuel + 50);
      this.inventory.removeItem(id, 1);
      if (this.achTrack) { this.achTrack.data.refuels += 1; }
      this.inventoryUI.showToast('Reabasteciste 50 puntos de combustible.');
    } else if (id.startsWith('ammo_')) {
      const qty = this.inventory.count(id);
      if (qty <= 0) return;
      this.weapons.addReserve(id, qty);
      this.inventory.removeItem(id, qty);
      this.inventoryUI.showToast(`Transferiste ${qty} × ${def.name} a la reserva.`);
    } else {
      this.inventoryUI.showToast('Este objeto no se puede usar directamente.');
      return;
    }
    this.updateHUD();
  }

  // Sin arma a la mano: ni de fuego ni cuerpo a cuerpo equipada.
  unarmedNow() { return !this.melee.active && this.weapons.holstered; }

  // Guardar el arma a manos vacías y volver a sacarla (botón 5 MANOS,
  // tecla 5/0, o tocar otra vez la ranura del arma que ya llevas).
  toggleUnarmed() {
    if (!this.player.alive || this.drivingVehicle) return;
    if (this.unarmedNow()) {
      this.weapons.drawCurrent();
      this.player.playAction('draw', this.player.weaponPose().draw);
      this.audio.weaponSwitch();
      this.inventoryUI.showToast(`${this.weapons.current.name} en mano.`, 1800);
    } else {
      if (this.melee.active) { this.melee.deactivate(); this.hud.classList.remove('melee'); }
      this.weapons.holster();
      if (this.sights && this.sights.aiming) this.sights.toggleAim(false);
      this.player.playAction('holster', 0.55);
      this.audio.weaponSwitch();
      this.inventoryUI.showToast('Manos vacías. F golpear · G golpe fuerte · Q bloquear · 5 sacar arma.', 2600);
    }
    this.input.actions.fire = false;
    this.updateHUD();
  }

  // Emotes sociales: primero guarda el arma (manos vacías), anima y la vuelve a sacar.
  playEmote(name) {
    if (!this.player.alive || this.drivingVehicle || this._emoteBusy) return;
    const dur = { wave: 1.6, dance: 2.4, pose: 1.8, spin: 1.4 }[name] || 1.6;
    this._emoteBusy = true;
    const wasMelee = this.melee.active;
    const hadWeapon = !this.unarmedNow();
    if (wasMelee) { this.melee.deactivate(); this.hud.classList.remove('melee'); }
    if (hadWeapon) { this.weapons.holster(); this.player.playAction('holster', 0.55); }
    setTimeout(() => {
      if (this.state === 'playing' && this.player.alive) this.player.playAction(name, dur);
      setTimeout(() => {
        this._emoteBusy = false;
        if (hadWeapon && this.state === 'playing' && this.player.alive && !this.drivingVehicle) {
          if (wasMelee) this.equipMelee();
          else { this.weapons.drawCurrent(); this.player.playAction('draw', this.player.weaponPose().draw); }
          this.updateHUD();
        }
      }, dur * 1000 + 60);
    }, hadWeapon ? 580 : 30);
  }

  switchWeapon(index) {
    const wasMelee = this.melee.active;
    // Tocar otra vez la ranura del arma en mano la guarda (manos vacías).
    if (!wasMelee && !this.weapons.holstered && this.weapons.slotIndex(index) === this.weapons.currentIndex) {
      this.toggleUnarmed();
      return;
    }
    if (wasMelee) {
      this.melee.deactivate();
      this.hud.classList.remove('melee');
    }
    const changed = this.weapons.switchTo(this.weapons.slotIndex(index));
    if (wasMelee && !changed) this.weapons.attachCurrent();
    if (changed || wasMelee) {
      this.player.playAction('draw', this.player.weaponPose().draw); this.audio.weaponSwitch();
      this.input.actions.fire = false;
      this.updateHUD();
    }
  }

  equipMelee() {
    if (!this.player.alive || this.drivingVehicle) return;
    this.weapons.holstered = true; // el arma de fuego queda guardada mientras va la de cuerpo a cuerpo
    this.melee.equip(); this.player.playAction('draw',0.65);
    this.audio.weaponSwitch();
    this.hud.classList.add('melee');
    this.input.actions.fire = false;
    this.inventoryUI.showToast(`${this.melee.current.name} equipado. F atacar · G fuerte · Q bloquear.`, 2800);
    this.updateHUD();
  }

  cycleMelee() {
    if (!this.player.alive || this.drivingVehicle) return;
    this.weapons.holstered = true;
    this.melee.cycle();
    this.hud.classList.add('melee');
    this.inventoryUI.showToast(`Arma cuerpo a cuerpo: ${this.melee.current.name}.`, 2000);
    this.updateHUD();
  }

  meleeAttack(heavy = false) {
    if (!this.melee.active || !this.player.alive || this.drivingVehicle) return;
    if (!this.melee.canAttack(heavy)) return;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.player.group.rotation.y = this.yaw + Math.PI;
    const result = this.melee.attack(heavy, this.zombies, forward);
    if (this.weatherFx?.triggerAttackRainSplash) {
      this.weatherFx.triggerAttackRainSplash(this.player.position, forward, heavy);
    }
    if (result) {
      if (!result.results.length) {
        const chest = this.player.position.clone();
        chest.y += 1.1;
        const reach = (this.melee.current.range || 1.6) + 0.7;
        const wall = this.rayWorldHit(chest, forward.clone(), reach);
        if (wall && wall.material !== 'ground') {
          setTimeout(() => {
            this.spatial.playSurfaceImpact(wall.point, wall.material, heavy ? 1 : 0.7);
            this.effects.impactBurst(wall.point, wall.material);
            this.melee.consumeDurability(heavy ? 2 : 1);
            if (heavy) this.shakeTime = Math.max(this.shakeTime, 0.12);
          }, 90);
        }
      }
      this.zombies.emitNoise(this.player.position, heavy ? 16 : 10, 2, 'melee');
      if (this.skills) this.skills.onMelee(result.results.length);
      this.music.setIntensity(Math.min(1, this.music.target + 0.12));
      if (heavy) this.shakeTime = Math.max(this.shakeTime, 0.1);
      this.updateHUD();
    }
  }

  // Puñetazo a manos vacías: mismo combo/bloqueo que cuerpo a cuerpo, sin arma.
  fistAttack(heavy = false) {
    if (!this.unarmedNow() || !this.player.alive || this.drivingVehicle) return;
    const now = performance.now() / 1000;
    if (now < (this._fistCdUntil || 0)) return;
    const cost = heavy ? 14 : 6;
    if (this.player.stamina < cost) return;
    this.player.stamina = Math.max(0, this.player.stamina - cost);
    this._fistCdUntil = now + (heavy ? 0.72 : 0.36);
    this._fistCombo = heavy ? 0 : ((this._fistCombo || 0) + 1) % 3;
    const combo = heavy ? 0 : this._fistCombo;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.player.group.rotation.y = this.yaw + Math.PI;
    this.player.triggerCombatAction(heavy, combo, heavy ? 0.72 : 0.36);
    this.audio?.meleeSwing?.(heavy);
    const range = heavy ? 2.0 : 1.85;
    const damage = (heavy ? 24 : 13) * (1 + combo * 0.16) * (this.player.meleeMult || 1);
    let hitAny = false;
    for (const zombie of this.zombies.zombies) {
      if (zombie.state === 'dead') continue;
      const dx = zombie.model.position.x - this.player.position.x;
      const dz = zombie.model.position.z - this.player.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > range + 0.4) continue;
      const dot = (dx / (distance || 1)) * forward.x + (dz / (distance || 1)) * forward.z;
      if (dot < Math.cos(1.15 / 2)) continue;
      const direction = new THREE.Vector3(dx, 0, dz).normalize();
      this.zombies.damage(zombie, damage, {
        zone: 'torso', direction,
        point: zombie.model.position.clone().setY(1.1),
        stagger: heavy ? 1.0 : 0.4, bleed: 0
      });
      zombie.model.position.addScaledVector(direction, heavy ? 0.3 : 0.12);
      hitAny = true;
      break; // un puño, un infectado
    }
    if (hitAny) { this.showHitMarker(false); this.shakeTime = Math.max(this.shakeTime, heavy ? 0.1 : 0.05); }
    this.updateHUD();
  }

  shoot() {
    this._tutFired = true;
    if (!this.player.alive) return;
    if (this.unarmedNow()) { this.fistAttack(false); return; }
    if (this.input.actions.reload) {
      this.reload();
      return;
    }
    if (this.weapons.isReloading) return;
    if (this.weapons.current.ammo <= 0) {
      this.audio.emptyClick();
      this.reload();
      return;
    }
    const weapon = this.weapons.fire();
    if (!weapon) return;
    this.player.triggerRecoil(0.24);
    const stats = this.weapons.currentStats;

    this.audio.shot();
    const gunNoise = weapon.id === 'rifle' ? 95 : weapon.id === 'shotgun' ? 80 : 65;
    this.zombies.emitNoise(this.player.position, gunNoise * (this.fireModes ? this.fireModes.noiseMult : 1), 4, 'gunshot');
    this.music.setIntensity(Math.min(1, this.music.target + 0.18));
    const shotPos = this.player.position.clone();
    shotPos.y += 1.4;
    this.spatial.playGunshot(shotPos, weapon.id);
    this.pitch = this.firstPerson ? Math.max(-1.1, this.pitch - stats.recoil) : Math.min(1.15, this.pitch + stats.recoil);
    this.yaw += (Math.random() - 0.5) * stats.recoil * 0.7;

    const zoneMultipliers = { head: stats.headshot, torso: 1, limb_arm: 0.62, limb_leg: 0.55 };
    let totalDamage = 0;
    let anyHit = false;
    let critical = false;
    let lastPoint = null;
    let lastZone = 'torso';
    let dismembered = false;
    const wallImpacts = [];

    for (let i = 0; i < stats.pellets; i++) {
      const spread = stats.spread * (this.sights ? this.sights.spreadMult : 1) * (this.fireModes ? this.fireModes.spreadMult : 1);
      const assist = this.sights ? this.sights.assistOffset() : { x: 0, y: 0 };
      const autoAim = window.DHAimAssist ? window.DHAimAssist.offset(this) : { x: 0, y: 0 };
      const ndc = new THREE.Vector2(
        (Math.random() - 0.5) * spread * 2 + assist.x + autoAim.x,
        (Math.random() - 0.5) * spread * 2 + assist.y + autoAim.y
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      this.raycaster.far = 120;
      let hits = this.raycaster.intersectObjects(this.zombies.hitMeshes, false);
      const wallHit = this.rayWorldHit(this.raycaster.ray.origin.clone(), this.raycaster.ray.direction.clone(), 120);
      if (wallHit && hits.length > 0 && hits[0].distance > wallHit.distance) hits = [];
      let tracerEnd;
      if (hits.length === 0 && wallHit) {
        wallImpacts.push(wallHit);
        tracerEnd = wallHit.point;
      } else if (hits.length > 0) {
        const hit = hits[0];
        const entity = hit.object.userData.entity;
        const zone = hit.object.userData.zone || 'torso';
        const isHead = zone === 'head';
        const headMultiplier = isHead && entity.config?.headshot
          ? Math.min(stats.headshot, entity.config.headshot)
          : zoneMultipliers[zone];
        let damage = stats.damage * (headMultiplier || 1) * (this.fireModes ? this.fireModes.damageMult : 1) * (this.player.damageMult || 1);
        if (weapon.id === 'shotgun' && hit.distance < 14) damage *= stats.closeBonus;
        const result = this.zombies.damage(entity, damage, {
          zone,
          object: hit.object,
          point: hit.point,
          direction: this.raycaster.ray.direction.clone(),
          stagger: stats.stagger,
          bleed: stats.bleed
        });
        totalDamage += result.damage;
        lastPoint = hit.point.clone();
        lastZone = zone;
        anyHit = true;
        if (hit.distance > 25 && this.skills) this.skills.onFarHit();
        if (isHead) critical = true;
        if (result.dismembered) dismembered = true;
        tracerEnd = hit.point;
      } else {
        tracerEnd = this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, 75);
      }
      this.spawnTracer(tracerEnd);
    }

    // Sincroniza un único trazador por disparo; el daño sigue siendo local en esta versión.
    if (this.multiplayer?.currentRoom && this.multiplayer.isConnected) {
      this.multiplayer.sendShoot(this.raycaster.ray.origin, this.raycaster.ray.direction, weapon.id);
    }

    if (wallImpacts.length) this.playSurfaceHits(wallImpacts);

    if (anyHit) {
      this.audio.zombieImpact(critical, dismembered);
      this.showHitMarker(critical);
      this.effects.bloodBurst(lastPoint, critical || dismembered);
      this.effects.damageNumber(lastPoint, totalDamage, critical, lastZone);
      this.spatial.playImpact(lastPoint);
    }
    this.updateHUD();
  }

  toggleCollisionDebug() {
    this._collisionDebugEnabled = !this._collisionDebugEnabled;
    if (!this._collisionDebugEnabled) {
      if (this._collisionDebugGroup) this.scene.remove(this._collisionDebugGroup);
      for (const helper of this._collisionDebugHelpers.values()) {
        helper.geometry?.dispose();
        if (Array.isArray(helper.material)) helper.material.forEach(m => m.dispose());
        else helper.material?.dispose();
      }
      this._collisionDebugHelpers.clear();
      this._collisionDebugGroup = null;
      this.depth3?.showToast?.('Depuración de colisiones: desactivada', 2200);
      return;
    }
    this._collisionDebugGroup = new THREE.Group();
    this._collisionDebugGroup.name = 'dead-horizon-collision-debug';
    this.scene.add(this._collisionDebugGroup);
    this.updateCollisionDebug(0, true);
    this.depth3?.showToast?.('Depuración de colisiones: activa · F8 para ocultar', 3200);
  }

  updateCollisionDebug(dt = 0, force = false) {
    if (!this._collisionDebugEnabled || !this._collisionDebugGroup) return;
    this._collisionDebugTimer -= Math.max(0, Number(dt) || 0);
    if (!force && this._collisionDebugTimer > 0) return;
    this._collisionDebugTimer = 0.5;
    const boxes = Array.isArray(this.world?.colliders) ? this.world.colliders : [];
    const live = new Set(boxes);
    for (const [box, helper] of this._collisionDebugHelpers) {
      if (live.has(box)) continue;
      this._collisionDebugGroup.remove(helper);
      helper.geometry?.dispose();
      if (Array.isArray(helper.material)) helper.material.forEach(m => m.dispose());
      else helper.material?.dispose();
      this._collisionDebugHelpers.delete(box);
    }
    for (const box of boxes) {
      if (this._collisionDebugHelpers.has(box)) continue;
      const helper = new THREE.Box3Helper(box, 0xff5548);
      helper.material.depthTest = false;
      helper.material.transparent = true;
      helper.material.opacity = 0.92;
      helper.renderOrder = 999;
      this._collisionDebugGroup.add(helper);
      this._collisionDebugHelpers.set(box, helper);
    }
  }

  classifyCollider(box) {
    const w = box.max.x - box.min.x;
    const d = box.max.z - box.min.z;
    const h = box.max.y - box.min.y;
    const wide = Math.max(w, d);
    if (wide >= 6) return 'concrete';
    if (wide < 0.6) return 'metal';
    if (h < 5) return 'metal';
    return 'wood';
  }

  rayWorldHit(origin, direction, maxDist) {
    const ray = new THREE.Ray(origin, direction);
    const point = new THREE.Vector3();
    let best = null;
    for (const box of this.world.colliders) {
      // Prefiltro barato: fuera de alcance o más lejos que el mejor impacto
      const limit = best ? best.distance : maxDist;
      const dx = origin.x < box.min.x ? box.min.x - origin.x : origin.x > box.max.x ? origin.x - box.max.x : 0;
      if (dx > limit) continue;
      const dz = origin.z < box.min.z ? box.min.z - origin.z : origin.z > box.max.z ? origin.z - box.max.z : 0;
      if (dz > limit || dx * dx + dz * dz > limit * limit) continue;
      if (box.containsPoint(origin)) continue;
      if (ray.intersectBox(box, point)) {
        const dist = origin.distanceTo(point);
        if (dist <= maxDist && (!best || dist < best.distance)) {
          best = { distance: dist, point: point.clone(), material: this.classifyCollider(box) };
        }
      }
    }
    if (direction.y < -0.001) {
      const t = -origin.y / direction.y;
      if (t > 0 && t <= Math.min(maxDist, 70) && (!best || t < best.distance)) {
        best = { distance: t, point: origin.clone().addScaledVector(direction, t), material: 'ground' };
      }
    }
    return best;
  }

  playSurfaceHits(impacts) {
    impacts.sort((a, b) => a.distance - b.distance);
    impacts.slice(0, 3).forEach((hit, idx) => {
      this.spatial.playSurfaceImpact(hit.point, hit.material, idx === 0 ? 1 : 0.6);
    });
    impacts.slice(0, 6).forEach((hit) => this.effects.impactBurst(hit.point, hit.material));
  }

  spawnTracer(end) {
    const start = this.player.position.clone();
    start.y += 1.42;
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    start.addScaledVector(right, 0.25);
    if (!this._tracerPool) {
      this._tracerPool = [];
      this._tracerMat = new THREE.LineBasicMaterial({ color: '#ffd18a', transparent: true, opacity: 0.82 });
      for (let i = 0; i < 16; i++) {
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
        const l = new THREE.Line(geo, this._tracerMat);
        l.visible = false; l.frustumCulled = false;
        this.scene.add(l);
        this._tracerPool.push(l);
      }
      this._tracerIdx = 0;
    }
    const line = this._tracerPool[this._tracerIdx++ % this._tracerPool.length];
    const pos = line.geometry.attributes.position;
    pos.setXYZ(0, start.x, start.y, start.z);
    pos.setXYZ(1, end.x, end.y, end.z);
    pos.needsUpdate = true;
    line.visible = true;
    const light = this._getMuzzleLight();
    light.intensity = this.fireModes && this.fireModes.on ? 0.3 : 1.6;
    light.position.copy(start);
    clearTimeout(line._hideT);
    line._hideT = setTimeout(() => { line.visible = false; }, 55);
    clearTimeout(this._muzzleT);
    this._muzzleT = setTimeout(() => { light.intensity = 0; }, 55);
  }

  // Luz del fogonazo: una sola luz permanente (agregar/quitar luces obliga a recompilar todos los materiales y congela el juego)
  _getMuzzleLight() {
    if (!this._muzzleLight) {
      this._muzzleLight = new THREE.PointLight('#ffcf82', 0, 7, 2);
      this._muzzleLight.name = 'MuzzleLight';
      this.scene.add(this._muzzleLight);
    }
    return this._muzzleLight;
  }

  reload() {
    if (this.unarmedNow()) { this.fistAttack(true); return; } // recargar sin arma = golpe fuerte, sin aire
    if (this.weapons.reload()) {
      this._reloadStage = 0;
      this.updateHUD();
    }
  }

  showHitMarker(headshot = false) {
    const crosshair = document.querySelector('.crosshair');
    crosshair.style.filter = headshot ? 'drop-shadow(0 0 7px #ff4d3d)' : 'drop-shadow(0 0 4px #c7ff3d)';
    crosshair.style.transform = 'translate(-50%,-50%) scale(1.35)';
    setTimeout(() => {
      crosshair.style.filter = '';
      crosshair.style.transform = 'translate(-50%,-50%) scale(1)';
    }, 100);
  }

  showDirectionalDamage() {
    const source = this.player.lastDamageSource;
    const el = document.getElementById('damage-direction');
    if (!source || !el) return;
    const dx = source.x - this.player.position.x;
    const dz = source.z - this.player.position.z;
    const screenX = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
    const screenY = -dx * Math.sin(this.yaw) - dz * Math.cos(this.yaw);
    const angle = Math.atan2(screenX, screenY);
    el.style.transform = `translate(-50%,-50%) rotate(${angle}rad)`;
    el.classList.add('show');
    this.shakeTime = 0.2;
    clearTimeout(this.directionTimer);
    this.directionTimer = setTimeout(() => el.classList.remove('show'), 700);
  }

  showDamageScreen(amount, source = null) {
    const screen = document.getElementById('damage-screen');
    if (!screen) return;
    const ratio = Math.min(1, amount / 45);
    screen.classList.add('on');
    screen.classList.toggle('critical', this.player.health < 30);
    const splats = screen.querySelectorAll('.dmg-splat');
    const rnd = (a, b) => a + Math.random() * (b - a);
    splats.forEach((el, i) => {
      el.style.top = rnd(-18, 70) + '%';
      el.style.left = rnd(-10, 75) + '%';
      el.style.transform = `rotate(${rnd(-40, 40)}deg) scale(${0.7 + ratio * rnd(0.6, 1.3) * (i === 2 ? 0.6 : 1)})`;
      el.style.opacity = String(0.45 + ratio * 0.55);
    });
    this.shake = Math.min(1.0, (this.shake || 0) + (0.26 + ratio * 0.5) * (this.shakeIntensity ?? 1.2));
    if (source) {
      const dir = document.getElementById('dmg-dir');
      if (dir) {
        const ang = Math.atan2(source.x - this.player.position.x, source.z - this.player.position.z);
        dir.style.transform = `rotate(${ang}rad)`;
        dir.style.opacity = '1';
        setTimeout(() => { dir.style.opacity = '0'; }, 150);
      }
    }
    clearTimeout(this._dmgTimer);
    this._dmgTimer = setTimeout(() => {
      screen.classList.remove('on', 'critical');
    }, 520);
  }

  damageFlash() {
    const flash = document.getElementById('damage-flash');
    flash.style.opacity = '0.8';
    setTimeout(() => { flash.style.opacity = '0'; }, 140);
  }

  updateHUD() {
    const nowHud = performance.now();
    if (nowHud - (this._hudAt || 0) < 100) return;
    this._hudAt = nowHud;
    const health = Math.round(this.player.health);
    const stamina = Math.round(this.player.stamina);
    const dayBadge = document.getElementById('day-badge');
    if (dayBadge && this.environment) {
      dayBadge.textContent = `DÍA ${this.environment.day}`;
    }
    document.getElementById('health-text').textContent = health;
    document.getElementById('health-bar').style.width = health + '%';
    document.getElementById('health-bar').style.background = health < 30 ? '#ff4d3d' : '#c7ff3d';
    document.getElementById('stamina-text').textContent = stamina;
    document.getElementById('stamina-bar').style.width = stamina + '%';

    // ASH HUD: hambre, sed y brújula (sincronizados con los sistemas de fisiología)
    const body = this.depth && this.depth.body;
    if (body) {
      const hunger = Math.round(body.hunger);
      const thirst = Math.round(body.thirst);
      const hungerBar = document.getElementById('hunger-bar');
      const thirstBar = document.getElementById('thirst-bar');
      if (hungerBar) {
        hungerBar.style.width = Math.min(100, hunger) + '%';
        document.getElementById('hunger-text').textContent = hunger;
      }
      if (thirstBar) {
        thirstBar.style.width = Math.min(100, thirst) + '%';
        document.getElementById('thirst-text').textContent = thirst;
      }
      const compass = document.getElementById('hud-compass');
      if (compass && this.camera) {
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        let bearing = Math.atan2(dir.x, dir.z) * 180 / Math.PI;
        bearing = (bearing + 360) % 360;
        const track = compass.querySelector('.compass-track');
        if (track) track.style.transform = 'translateX(' + (-bearing / 45 * 30 + 105) + 'px)';
        const heading = compass.querySelector('#compass-heading');
        if (heading) {
          const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
          heading.textContent = dirs[Math.round(bearing / 45) % 8];
        }
      }
    }
    const weapon = this.weapons.current;
    const ammoLabel = document.getElementById('ammo-label');
    if (this.melee.active) {
      const melee = this.melee.current;
      if (ammoLabel) ammoLabel.textContent = 'DURABILIDAD';
      document.getElementById('ammo-text').textContent = Math.ceil(melee.durability);
      document.getElementById('ammo-reserve').textContent = '/ ' + melee.maxDurability;
      document.getElementById('weapon-name').textContent = melee.name;
      document.getElementById('weapon-class').textContent = melee.class;
      const durability = this.melee.durabilityPercent * 100;
      const durBar = document.getElementById('melee-durability-bar');
      if (durBar) {
        durBar.style.width = durability + '%';
        durBar.style.background = durability < 25 ? '#ff5d4a' : '#ffd453';
      }
      const durText = document.getElementById('melee-durability-text');
      if (durText) durText.textContent = `${Math.ceil(melee.durability)} / ${melee.maxDurability}`;
      const combo = document.getElementById('melee-combo');
      if (combo) combo.textContent = this.melee.comboTimer > 0 && this.melee.comboStep > 1 ? `COMBO ×${this.melee.comboStep}` : '';
      document.getElementById('melee-name').textContent = melee.name;
      document.getElementById('melee-class').textContent = this.melee.blocking ? 'GUARDIA ACTIVA' : melee.class.toUpperCase();
    } else if (this.unarmedNow()) {
      if (ammoLabel) ammoLabel.textContent = 'SIN ARMA';
      document.getElementById('ammo-text').textContent = '○';
      document.getElementById('ammo-reserve').textContent = '';
      document.getElementById('weapon-name').textContent = 'Manos vacías';
      document.getElementById('weapon-class').textContent = 'Puños';
    } else {
      if (ammoLabel) ammoLabel.textContent = 'MUNICIÓN';
      document.getElementById('ammo-text').textContent = this.weapons.isReloading ? '···' : weapon.ammo;
      document.getElementById('ammo-reserve').textContent = '/ ' + weapon.reserveAmmo;
      document.getElementById('weapon-name').textContent = weapon.name + (Object.values(weapon.mods).some(Boolean) ? ' · MOD' : '');
      document.getElementById('weapon-class').textContent = weapon.class;
    }
    document.querySelectorAll('[data-weapon]').forEach((btn, index) => {
      const id = this.weapons.loadout[index];
      const w = this.weapons.weapons.find((x) => x.id === id);
      const lvl = w ? this.weapons.levelOf(w.id) : 0;
      const label = w ? `<b>${index + 1}</b> ${w.name}${lvl ? ' <i class="wlv">Nv' + lvl + '</i>' : ''}` : '';
      if (btn.dataset.lbl !== label) { btn.dataset.lbl = label; btn.innerHTML = label; }
      btn.classList.toggle('active', !this.melee.active && !this.weapons.holstered && w && w === this.weapons.current);
    });
    document.querySelectorAll('[data-melee]').forEach((btn) => {
      btn.classList.toggle('active', this.melee.active);
    });
    document.querySelectorAll('[data-unarmed]').forEach((btn) => {
      btn.classList.toggle('active', this.unarmedNow());
    });
    this.hud.classList.toggle('unarmed', this.unarmedNow());
    document.getElementById('kill-text').textContent = this.zombies.kills;
    const alive = this.zombies.aliveCount;
    const tracker = this.missions?.tracker;
    document.getElementById('objective-text').textContent = this.zombies.hordeActive
      ? `HORDA ACTIVA · ${alive} infectados en el sector`
      : (tracker?.objective || (alive > 0 ? `Sobrevive · ${alive} infectados en el sector` : 'Sector despejado · busca suministros'));
    const mission = this.missions?.active;
    const distanceEl = document.getElementById('objective-distance');
    const rewardEl = document.getElementById('objective-reward');
    if (distanceEl) {
      let target = mission?.type === 'reach' ? this.bases?.shelters?.find((s) => s.id === 'alpha') : null;
      if (!target && (mission?.type === 'build' || mission?.type === 'horde')) target = { x: 0, z: 16 };
      if (!target && mission?.type === 'kill') {
        let best = null, bd = 1e9;
        for (const z of (this.zombies?.zombies || [])) {
          if (z.state === 'dead') continue;
          const d = Math.hypot(z.model.position.x - this.player.position.x, z.model.position.z - this.player.position.z);
          if (d < bd) { bd = d; best = z.model.position; }
        }
        target = best;
      }
      if (target) {
        const dx = target.x - this.player.position.x, dz = target.z - this.player.position.z;
        const distance = Math.round(Math.hypot(dx, dz));
        const dir = new THREE.Vector3(); this.camera.getWorldDirection(dir);
        const ang = Math.atan2(dx, dz) - Math.atan2(dir.x, dir.z);
        const arrow = '↑↗→↘↓↙←↖'[((Math.round(((ang % 6.2832) + 6.2832) % 6.2832 / 0.7854)) % 8)];
        distanceEl.textContent = `DISTANCIA ${distance} m ${arrow}`;
      } else {
        distanceEl.textContent = 'DISTANCIA —';
      }
    }
    if (rewardEl) {
      const rewards = mission?.rewards?.map((item) => `${ITEMS[item.id]?.icon || ''}${item.qty}`).join(' ') || '—';
      rewardEl.textContent = `RECOMPENSA ${rewards}`;
    }
    const hordeEl = document.getElementById('horde-hud');
    const hordeTimerEl = document.getElementById('horde-timer');
    if (hordeEl && hordeTimerEl) {
      if (this.zombies.hordeActive) {
        hordeEl.classList.add('active');
        hordeEl.querySelector('small').textContent = 'HORDA ACTIVA';
        hordeTimerEl.textContent = `${this.zombies.hordeQueue} POR LLEGAR`;
      } else {
        hordeEl.classList.remove('active');
        hordeEl.querySelector('small').textContent = 'PRÓXIMA HORDA';
        const total = Math.max(0, Math.floor(this.zombies.hordeTimer));
        // cuenta regresiva sonora los últimos 5 segundos antes de la horda
        if (total <= 5 && total > 0 && this._hordeBeep !== total) { this._hordeBeep = total; this.audio.countdownBeep(false); }
        if (total > 5) this._hordeBeep = null;
        hordeTimerEl.textContent = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
      }
    }
    const zone = this.world.getZone(this.player.position.x, this.player.position.z);
    const zoneEl = document.getElementById('zone-text');
    if (zoneEl && zoneEl.textContent !== zone) zoneEl.textContent = zone;
    const low = document.getElementById('low-health');
    if (low) low.classList.toggle('active', health > 0 && health < 32);
    const vehicle = this.vehicles.active;
    if (vehicle) {
      document.getElementById('vehicle-speed').textContent = Math.round(this.vehicles.speedKmh);
      document.getElementById('vehicle-fuel').style.width = vehicle.fuel + '%';
      document.getElementById('vehicle-health').style.width = vehicle.health + '%';
    }
  }

  // Compañero de dúo (si está en la sala y cerca)
  duoPartner() {
    const duo = this.lobby?.profileExtra?.duo;
    const mp = this.multiplayer;
    if (!duo || !mp || !mp.remotePlayers) return null;
    for (const [, rp] of mp.remotePlayers) {
      if (rp?.data?.username && rp.data.username.toLowerCase() === String(duo.nick).toLowerCase()) return rp;
    }
    return null;
  }

  // Icono flotante sobre el compañero de dúo
  makeDuoIcon() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const x = c.getContext('2d');
    // Rombo cian con dos siluetas enlazadas
    x.save();
    x.translate(64, 64);
    x.rotate(Math.PI / 4);
    const g = x.createLinearGradient(-40, -40, 40, 40);
    g.addColorStop(0, 'rgba(74,216,255,0.95)');
    g.addColorStop(1, 'rgba(20,90,130,0.9)');
    x.fillStyle = g;
    x.beginPath(); x.roundRect(-38, -38, 76, 76, 12); x.fill();
    x.strokeStyle = 'rgba(220,250,255,0.9)'; x.lineWidth = 4; x.stroke();
    x.restore();
    // Dos figuras simples unidas
    x.strokeStyle = '#06202b';
    x.lineWidth = 5;
    x.beginPath(); x.arc(50, 54, 9, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(78, 54, 9, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.moveTo(50, 66); x.lineTo(50, 88); x.stroke();
    x.beginPath(); x.moveTo(78, 66); x.lineTo(78, 88); x.stroke();
    x.beginPath(); x.moveTo(56, 72); x.lineTo(72, 72); x.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
    sprite.scale.set(0.7, 0.7, 1);
    sprite.position.set(0, 2.85, 0);
    return sprite;
  }

  updateDuoIcon() {
    const rp = this.duoPartner();
    const current = rp && rp.mesh ? rp.mesh : null;
    if (this._duoIconOwner && this._duoIconOwner !== current) {
      this._duoIconOwner.remove(this._duoIconSprite);
      this._duoIconOwner = null;
      this._duoIconSprite = null;
    }
    const distEl = document.getElementById('duo-distance');
    if (distEl) {
      const show = !!current && this.state === 'playing';
      distEl.classList.toggle('show', show);
      if (show) {
        const p = this.player.position;
        const dx = current.position.x - p.x;
        const dz = current.position.z - p.z;
        const d = Math.hypot(dx, dz);
        let rel = Math.atan2(dx, dz) - (this.yaw + Math.PI);
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        const name = String(this.lobby?.profileExtra?.duo?.nick || 'DÚO').slice(0, 12);
        distEl.innerHTML = `<span class="duo-arrow" style="transform:rotate(${(rel * 180 / Math.PI).toFixed(1)}deg)">↑</span><b>${name}</b><strong>${d < 10 ? d.toFixed(1) : Math.round(d)} m</strong><button type="button" class="duo-mute" id="duo-mute-btn" aria-label="${this.duoAlertSound ? 'Silenciar alerta' : 'Activar alerta'}">${this.duoAlertSound ? '♪' : '♪'}</button>`;
        distEl.classList.toggle('close', d < 8);
        // Alerta sonora si el dúo se separa demasiado
        const far = d > (this.duoAlertDist || 60);
        this._duoFar = far;
        this._duoAlertTimer = (this._duoAlertTimer || 0) - 0.15;
        if (far && this._duoAlertTimer <= 0) {
          this._duoAlertTimer = d > (this.duoAlertDist || 60) * 1.8 ? 6 : 11;
          if (this.duoAlertSound) this.audio.duoAlert(d > (this.duoAlertDist || 60) * 1.8);
          distEl.classList.add('far');
        const badge = document.getElementById('duo-muted-badge');
        if (badge) badge.classList.toggle('show', !this.duoAlertSound);
        if (!this._duoFarNotified) {
            this._duoFarNotified = true;
            this.depth3?.showToast('TU COMPAÑERO DE DÚO SE ALEJÓ: vuelve hacia él antes de perderlo de vista.', 4200);
          }
        } else if (!far) {
          distEl.classList.remove('far');
          this._duoFarNotified = false;
          this._duoAlertTimer = Math.min(this._duoAlertTimer || 0, 3);
        }
      }
    }
    if (!current) return;
    if (this._duoIconOwner === current && this._duoIconSprite) {
      this._duoIconSprite.position.y = 2.85 + Math.sin(performance.now() * 0.002) * 0.06;
      return;
    }
    this._duoIconSprite = this.makeDuoIcon();
    current.add(this._duoIconSprite);
    this._duoIconOwner = current;
  }

  drawDuoMarker(ctx, toMap, size, small = false) {
    const rp = this.duoPartner();
    if (!rp || !rp.mesh) return;
    const p = toMap(rp.mesh.position.x, rp.mesh.position.z);
    const r = small ? 3.4 : 6;
    ctx.save();
    ctx.strokeStyle = '#4ad8ff';
    ctx.fillStyle = '#4ad8ff';
    ctx.lineWidth = small ? 1.6 : 2.2;
    // Rombo giratorio para distinguirlo del punto propio
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r);
    ctx.lineTo(p.x + r, p.y);
    ctx.lineTo(p.x, p.y + r);
    ctx.lineTo(p.x - r, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(74,216,255,.55)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2, 0, Math.PI * 2);
    ctx.stroke();
    // Nombre en el mapa grande
    if (!small) {
      ctx.fillStyle = '#bfefff';
      ctx.font = '600 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(rp.data.username).toUpperCase(), p.x, p.y - r * 2 - 6);
    }
    ctx.restore();
  }

  updateMinimap() {
    if (!this.mapCtx) return;
    const ctx = this.mapCtx;
    const size = this.minimap.width;
    const worldSize = this.world.worldSize;
    const scale = size / worldSize;
    const toMap = (x, z) => ({ x: (x + worldSize / 2) * scale, y: (z + worldSize / 2) * scale });
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(5,11,10,.85)';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(130,150,125,.14)';
    ctx.lineWidth = 1;
    const step = 160 * scale;
    for (let x = 0; x <= size; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke();
    }
    for (let y = 0; y <= size; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
    }

    ctx.fillStyle = 'rgba(199,255,61,.09)';
    for (const chunk of this.world.streaming.chunks.values()) {
      const c = this.world.streaming.cellCenter(chunk.cx, chunk.cz);
      const p = toMap(c.x - 80, c.z - 80);
      ctx.fillRect(p.x, p.y, step, step);
    }

    if (activeMap() === 'costa-ceniza') {
      this.drawCostaMap(ctx, toMap, size, false);
    } else {
      ctx.strokeStyle = 'rgba(215,205,160,.42)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i <= 12; i++) {
        const p = toMap(-960 + i * 160, 0);
        ctx.beginPath(); ctx.moveTo(p.x, 0); ctx.lineTo(p.x, size); ctx.stroke();
        const q = toMap(0, -960 + i * 160);
        ctx.beginPath(); ctx.moveTo(0, q.y); ctx.lineTo(size, q.y); ctx.stroke();
      }
    }

    // Base y refugios en el minimapa, mismas coordenadas que en partida y mapa grande
    if (this.bases && this.bases.shelters) {
      for (const shelter of this.bases.shelters) {
        const sp = toMap(shelter.x, shelter.z);
        const half = shelter.big ? 4 : 3;
        ctx.fillStyle = '#7ddc4a';
        ctx.fillRect(sp.x - half, sp.y - half, half * 2, half * 2);
        ctx.strokeStyle = '#10230a';
        ctx.lineWidth = 1;
        ctx.strokeRect(sp.x - half, sp.y - half, half * 2, half * 2);
      }
    }

    const playerPos = toMap(this.player.position.x, this.player.position.z);
    ctx.fillStyle = '#c7ff3d';
    ctx.beginPath();
    ctx.arc(playerPos.x, playerPos.y, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(199,255,61,.5)';
    ctx.beginPath();
    ctx.arc(playerPos.x, playerPos.y, 7, 0, Math.PI * 2);
    ctx.stroke();

    this.drawDuoMarker(ctx, toMap, size, true);

    const haze = Math.min(0.45, (1 - (this.environment.sightFactor ?? 1)) * 0.6);
    if (haze > 0.02) {
      ctx.fillStyle = `rgba(150,165,160,${haze.toFixed(3)})`;
      ctx.fillRect(0, 0, size, size);
    }

    ctx.fillStyle = '#ff5a32';
    for (const z of this.zombies.zombies) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.model.position.x - this.player.position.x, z.model.position.z - this.player.position.z);
      if (d > 190 * (0.3 + 0.7 * (this.environment.sightFactor ?? 1))) continue;
      const p = toMap(z.model.position.x, z.model.position.z);
      if (z.type === 'bloater') { ctx.fillStyle = '#ffb21e'; ctx.fillRect(p.x - 2.2, p.y - 2.2, 4.4, 4.4); ctx.fillStyle = '#ff5a32'; }
      else if (z.type === 'climber') { ctx.fillStyle = '#b06bff'; ctx.fillRect(p.x - 1.8, p.y - 1.8, 3.6, 3.6); ctx.fillStyle = '#ff5a32'; }
      else ctx.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4);
    }

    // Aliados del equipo en el minimapa
    if (this.multiplayer && this.multiplayer.remotePlayers) {
      for (const rp of this.multiplayer.remotePlayers.values()) {
        if (!rp.mesh) continue;
        const p = toMap(rp.mesh.position.x, rp.mesh.position.z);
        ctx.fillStyle = '#8fb0aa'; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(143,176,170,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Flecha hacia el centro de la horda activa, con la distancia
    if (this.zombies.hordeActive) {
      let sx = 0, sz = 0, n = 0;
      for (const z of this.zombies.zombies) {
        if (z.state === 'dead' || !z.inHorde) continue;
        sx += z.model.position.x; sz += z.model.position.z; n++;
      }
      if (n > 0) {
        const cx = sx / n, cz = sz / n;
        const dx = cx - this.player.position.x, dz = cz - this.player.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 8) {
          const a = Math.atan2(dz, dx);
          const r = size * 0.36;
          const ax = playerPos.x + Math.cos(a) * r, ay = playerPos.y + Math.sin(a) * r;
          ctx.save();
          ctx.translate(ax, ay); ctx.rotate(a);
          ctx.fillStyle = '#ff2d20'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6); ctx.closePath();
          ctx.stroke(); ctx.fill();
          ctx.restore();
          ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd6cf';
          ctx.fillText('HORDA ' + Math.round(dist) + ' m', size / 2, size - 5);
        }
      }
    }
  }

  updateMenuCamera(dt) {
    this.menuTime += dt;
    const angle = this.menuTime * 0.045 + 0.6;
    const radius = 56;
    this.camera.position.set(Math.cos(angle) * radius, 29 + Math.sin(this.menuTime * 0.2) * 2.5, Math.sin(angle) * radius);
    this.camera.lookAt(0, 7, 0);
  }

  initFlashlight() {
    if (this.flashlight) return;
    const main = new THREE.SpotLight('#fff1cf', 260, 48, 0.42, 0.55, 2);
    const fill = new THREE.SpotLight('#ffe9bd', 55, 7, 1.15, 1, 2);
    for (const l of [main, fill]) {
      l.castShadow = false;
      l.visible = false;
      this.scene.add(l, l.target);
    }
    const beam = this.buildBeamShaft();
    this.scene.add(beam);
    this.flashlight = { main, fill, beam };
  }

  buildBeamShaft() {
    const length = 34;
    const half = 0.3;
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 128;
    const g = canvas.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#d0d0d0');
    grad.addColorStop(0.15, '#a0a0a0');
    grad.addColorStop(1, '#000000');
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
    const alpha = new THREE.CanvasTexture(canvas);
    const geo = new THREE.ConeGeometry(Math.tan(half) * length, length, 28, 1, true);
    geo.translate(0, -length / 2, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: '#fff1cf',
      transparent: true,
      opacity: 0,
      alphaMap: alpha,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.name = 'FlashlightBeam';
    return mesh;
  }

  setZombieFogReveal(zombie, reveal) {
    if (zombie._fogReveal === reveal) return;
    zombie._fogReveal = reveal;
    if (!zombie._fogMats) {
      const set = new Set();
      zombie.model.traverse((child) => {
        if (child.isSprite) return;
        if (child.material) (Array.isArray(child.material) ? child.material : [child.material]).forEach((mt) => set.add(mt));
      });
      zombie._fogMats = [...set];
    }
    for (const mt of zombie._fogMats) {
      mt.fog = !reveal;
      mt.needsUpdate = true;
    }
  }

  clearZombieFogReveal() {
    for (const z of this.zombies.zombies) if (z._fogReveal) this.setZombieFogReveal(z, false);
  }

  nearestJet() {
    let best = null;
    let bestDist = 9;
    for (const jet of this.jets || []) {
      if (jet.phase !== 'idle') continue;
      const p = jet.group.position;
      const d = Math.hypot(p.x - this.player.position.x, p.z - this.player.position.z);
      if (d < bestDist) { best = jet; bestDist = d; }
    }
    return best;
  }

  enterJet() {
    const jet = this.nearestJet();
    if (!jet) return;
    this.pilotingJet = jet;
    jet.phase = 'pilot';
    this._jetSpeed = 0;
    this._jetYaw = jet.group.rotation.y;
    this._jetPitch = 0;
    this.drivingVehicle = null;
    this.player.model.visible = false;
    this.player.visualModel.visible = false;
    this.hud.classList.add('driving');
    document.getElementById('flight-hud')?.classList.add('on');
    document.getElementById('vehicle-name').textContent = 'Caza de combate';
    document.getElementById('vehicle-type').textContent = 'Aéreo';
    this.audio.init();
    this.audio.shot();
  }

  exitJet() {
    const jet = this.pilotingJet;
    if (!jet) return;
    const pos = jet.group.position;
    jet.phase = 'idle';
    jet.group.position.y = 0;
    this.player.position.set(pos.x, 0, pos.z - 6);
    this.pilotingJet = null;
    this.player.model.visible = true;
    this.player.visualModel.visible = true;
    this.hud.classList.remove('driving');
    document.getElementById('flight-hud')?.classList.remove('on');
    this._jetSpeed = 0;
  }

  updateJetFlight(dt) {
    const jet = this.pilotingJet;
    if (!jet) return;
    const g = jet.group;
    const keys = this.input.keys;
    const throttle = keys.has('KeyW') ? 1 : keys.has('KeyS') ? -1 : 0;
    this._jetSpeed = Math.max(0, Math.min(105, this._jetSpeed + throttle * 34 * dt - (throttle === 0 ? 4 * dt : 0)));
    const turn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    this._jetYaw += turn * dt * (0.55 + this._jetSpeed / 130);
    const climb = (keys.has('Space') ? 1 : 0) - (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0);
    const climbRate = this._jetSpeed < 12 ? 0 : 22;
    g.position.y = Math.max(1.6, g.position.y + climb * climbRate * dt);
    if (climb === 0 && g.position.y < 1.7) g.position.y = 1.6;
    if (g.position.y <= 1.7) this._jetSpeed = Math.min(this._jetSpeed, 26);
    this._jetPitch += (climb * -0.22 - this._jetPitch) * Math.min(1, dt * 4);
    const forward = new THREE.Vector3(Math.sin(this._jetYaw), 0, Math.cos(this._jetYaw));
    g.position.addScaledVector(forward, this._jetSpeed * dt);
    g.rotation.set(this._jetPitch, this._jetYaw, -turn * 0.35);
    this.player.position.set(g.position.x, 0, g.position.z);
    this.player.model.position.copy(this.player.position);
    if (this._jetSpeed > 30 && (this.jetNoiseTimer || 0) <= 0) {
      this.jetNoiseTimer = 1.2;
      this.zombies.emitNoise(g.position, 70, 3, 'vehicle');
    }
    this.jetNoiseTimer = (this.jetNoiseTimer || 0) - dt;

    const camBack = 15 + this._jetSpeed * 0.08;
    const desired = g.position.clone().addScaledVector(forward, -camBack).add(new THREE.Vector3(0, 5.5, 0));
    const air = Math.min(1, Math.max(0, (g.position.y - 1.6) / 6));
    desired.y = Math.max(3.2, g.position.y + 5.5 - air * 3);
    this.camera.position.lerp(desired, 1 - Math.pow(0.0015, dt));
    const look = g.position.clone().addScaledVector(forward, 28);
    look.y = g.position.y + 1.5;
    this.camera.lookAt(look);

    if (this.input.actions.fire) {
      if ((this.jetFireTimer || 0) <= 0) {
        this.jetFireTimer = 0.14;
        this.fireJetGuns(forward);
      }
    }
    this.jetFireTimer = (this.jetFireTimer || 0) - dt;

    this.drawFlightMap();
    const spd = document.getElementById('flight-speed');
    const alt = document.getElementById('flight-alt');
    const hdg = document.getElementById('flight-heading');
    const status = document.getElementById('flight-status');
    if (spd) spd.textContent = Math.round(this._jetSpeed * 3.6);
    if (alt) alt.textContent = Math.round(Math.max(0, g.position.y - 1.6));
    if (hdg) {
      const deg = ((THREE.MathUtils.radToDeg(this._jetYaw) % 360) + 360) % 360;
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
      hdg.textContent = dirs[Math.round(deg / 45) % 8] + ' ' + Math.round(deg) + '°';
    }
    if (status) {
      const ground = g.position.y < 2.2;
      const moving = this._jetSpeed > 1;
      status.textContent = ground ? (moving ? 'RODANDO' : 'EN TIERRA') : this._jetSpeed < 25 ? 'PLANEANDO' : 'EN VUELO';
      document.getElementById('flight-hud')?.classList.toggle('stall', !ground && this._jetSpeed < 25);
    }
  }

  drawFlightMap() {
    const canvas = document.getElementById('flight-map');
    if (!canvas || !this.pilotingJet) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const range = 600;
    const jet = this.pilotingJet.group.position;
    const scale = size / (range * 2);
    const px = (x) => size / 2 + (x - jet.x) * scale;
    const py = (z) => size / 2 + (z - jet.z) * scale;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#10171c';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(120, 200, 255, 0.12)';
    ctx.lineWidth = 1;
    const step = 100 * scale;
    for (let i = (size / 2) % step; i < size; i += step) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }

    const zones = [
      { x: 480, z: -520, w: 340, d: 90, color: 'rgba(120, 200, 255, 0.35)' },
      { x: -520, z: 520, w: 230, d: 210, color: 'rgba(190, 220, 120, 0.3)' }
    ];
    for (const zn of zones) {
      ctx.fillStyle = zn.color;
      ctx.fillRect(px(zn.x - zn.w / 2), py(zn.z - zn.d / 2), zn.w * scale, zn.d * scale);
    }

    let nearest = 0;
    for (const z of this.zombies.zombies) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.model.position.x - jet.x, z.model.position.z - jet.z);
      if (d > 260) continue;
      if (!nearest || d < nearest) nearest = d;
      ctx.fillStyle = '#ff5a46';
      ctx.beginPath();
      ctx.arc(px(z.model.position.x), py(z.model.position.z), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const t of this.turrets || []) {
      const p = t.position;
      if (Math.hypot(p.x - jet.x, p.z - jet.z) > 600) continue;
      const tx = px(p.x);
      const ty = py(p.z);
      ctx.fillStyle = t.target ? '#ffd453' : '#7fe0c0';
      ctx.fillRect(tx - 3, ty - 3, 6, 6);
      ctx.strokeStyle = 'rgba(10, 16, 20, 0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx - 3, ty - 3, 6, 6);
    }

    const heading = this._jetYaw;
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(heading);
    ctx.fillStyle = '#eaf6ff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#8fa3ad';
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.fillText('N', size / 2 - 4, 12);
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = '#7fa8b5';
    ctx.fillText(nearest ? `Z ${Math.round(nearest)}m` : 'SIN ZOMBIS', 6, size - 7);
    const active = (this.turrets || []).filter((t) => t.target).length;
    ctx.fillStyle = active ? '#ffd453' : '#7fe0c0';
    ctx.textAlign = 'right';
    ctx.fillText(active ? `T ${active} ACTIVAS` : `T ${(this.turrets || []).length}`, size - 6, size - 7);
    ctx.textAlign = 'left';
  }

  fireJetGuns(forward) {
    const jet = this.pilotingJet;
    const g = jet.group;
    const from = g.position.clone().addScaledVector(forward, -6);
    from.y -= 0.6;
    let aim = null;
    let bestScore = -1;
    for (const z of this.zombies.zombies) {
      if (z.state === 'dead') continue;
      const dx = z.model.position.x - g.position.x;
      const dz = z.model.position.z - g.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 160) continue;
      const dot = (dx * forward.x + dz * forward.z) / (dist || 1);
      if (dot < 0.55) continue;
      const score = dot / (0.3 + dist / 160);
      if (score > bestScore) { bestScore = score; aim = z; }
    }
    const to = aim
      ? new THREE.Vector3(aim.model.position.x, aim.model.position.y + 0.8, aim.model.position.z)
      : g.position.clone().addScaledVector(forward, 65).setY(Math.max(0.3, g.position.y - 25));
    this.spawnTracerLine(from, to);
    this.audio.init();
    this.audio.shot();
    for (const z of this.zombies.zombies) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.model.position.x - to.x, z.model.position.z - to.z);
      if (d < 11) {
        this.zombies.damage(z, 42, { stagger: 0.5, credit: false });
        if (z.state !== 'dead') z.lastKnown = z.model.position.clone();
      }
    }
  }

  updateJets(dt) {
    if (!this.jets || !this.jets.length) return;
    const zombies = this.zombies.zombies;
    for (const jet of this.jets) {
      if (jet.phase === 'pilot') continue;
      const g = jet.group;
      if (jet.phase === 'idle') {
        g.position.copy(jet.home);
        g.rotation.set(0, jet.rot, 0);
        let near = null;
        let nearDist = 85;
        for (const z of zombies) {
          if (z.state === 'dead') continue;
          const d = Math.hypot(z.model.position.x - jet.home.x, z.model.position.z - jet.home.z);
          if (d < nearDist) { near = z; nearDist = d; }
        }
        if (near) {
          jet.phase = 'takeoff';
          jet.timer = 0;
          jet.lift = 0;
          jet.target = near;
          this.audio.init();
          this.audio.shot();
        }
        continue;
      }

      if (jet.phase === 'takeoff') {
        jet.timer += dt;
        jet.lift = Math.min(55, jet.lift + dt * 22);
        g.position.y = jet.lift;
        g.position.z = jet.home.z + jet.timer * 16 * Math.cos(jet.rot);
        g.position.x = jet.home.x + jet.timer * 16 * Math.sin(jet.rot);
        g.rotation.x = -0.18;
        if (jet.timer > 2.2) { jet.phase = 'attack'; jet.timer = 0; }
        continue;
      }

      if (jet.phase === 'attack') {
        jet.timer += dt;
        const tp = jet.target && jet.target.state !== 'dead' ? jet.target.model.position : null;
        const dz = tp || this.player.position;
        const dx = dz.x - g.position.x;
        const dy = 55 - g.position.y;
        const dzz = dz.z - g.position.z;
        const flat = Math.hypot(dx, dzz) || 1;
        g.rotation.y = Math.atan2(dx, dzz);
        g.rotation.z = Math.sin(jet.timer * 1.8) * 0.35;
        g.position.x += (dx / flat) * 48 * dt;
        g.position.z += (dzz / flat) * 48 * dt;
        g.position.y = Math.min(58, g.position.y + dy * dt * 1.5);
        jet.cooldown -= dt;
        if (jet.cooldown <= 0 && flat < 90) {
          jet.cooldown = 0.32;
          const from = g.position.clone();
          const to = new THREE.Vector3(g.position.x + (dx / flat) * 24, Math.max(0.8, g.position.y - 7), g.position.z + (dzz / flat) * 24);
          this.spawnTracerLine(from, to);
          this.audio.shot();
          for (const z of zombies) {
            if (z.state === 'dead') continue;
            const d = Math.hypot(z.model.position.x - to.x, z.model.position.z - to.z);
            if (d < 9) {
              this.zombies.damage(z, 46, { stagger: 0.6, credit: false });
              if (z.state !== 'dead') z.lastKnown = z.model.position.clone();
            }
          }
        }
        if (jet.timer > 5.5) { jet.phase = 'return'; jet.timer = 0; }
        continue;
      }

      if (jet.phase === 'return') {
        jet.timer += dt;
        const k = Math.min(1, dt * 2.4);
        g.position.x += (jet.home.x - g.position.x) * k;
        g.position.z += (jet.home.z - g.position.z) * k;
        g.position.y += (2 - g.position.y) * Math.min(1, dt * 1.4);
        g.rotation.x += (0 - g.rotation.x) * k;
        g.rotation.z += (0 - g.rotation.z) * k;
        const homeAngle = jet.rot;
        const da = Math.atan2(Math.sin(homeAngle - g.rotation.y), Math.cos(homeAngle - g.rotation.y));
        g.rotation.y += da * k * 0.5;
        if (Math.abs(g.position.x - jet.home.x) < 1.2 && Math.abs(g.position.z - jet.home.z) < 1.2 && g.position.y < 3) {
          g.position.copy(jet.home);
          g.position.y = 0;
          g.rotation.set(0, jet.rot, 0);
          jet.phase = 'idle';
          jet.timer = 0;
        }
      }
    }
  }

  updateTurrets(dt) {
    if (!this.turrets || !this.turrets.length) return;
    const zombies = this.zombies.zombies;
    this.turretAlarmTimer = (this.turretAlarmTimer || 0) - dt;
    for (const turret of this.turrets) {
      const base = turret.position;
      let best = null;
      let bestDist = 46;
      for (const z of zombies) {
        if (z.state === 'dead') continue;
        const d = Math.hypot(z.model.position.x - base.x, z.model.position.z - base.z);
        if (d > bestDist) continue;
        const target = new THREE.Vector3(z.model.position.x, z.model.position.y + 1.1, z.model.position.z);
        if (this.computeOcclusion(target, base).mass >= 0.9) continue;
        best = z;
        bestDist = d;
      }
      turret.target = best;
      if (!best) {
        turret.head.rotation.y += dt * 0.25;
        continue;
      }
      const dx = best.model.position.x - base.x;
      const dz = best.model.position.z - base.z;
      const want = Math.atan2(dx, dz) + Math.PI;
      const diff = Math.atan2(Math.sin(want - turret.head.rotation.y), Math.cos(want - turret.head.rotation.y));
      turret.head.rotation.y += diff * Math.min(1, dt * 6);
      turret.sensor.material.color.set('#ff4d3d');
      turret.cooldown -= dt;
      if (turret.cooldown > 0 || Math.abs(diff) > 0.28) continue;
      turret.cooldown = 0.22;
      turret.shots++;
      const from = base.clone();
      const to = new THREE.Vector3(best.model.position.x, best.model.position.y + 1.05, best.model.position.z);
      this.spawnTracerLine(from, to);
      this.zombies.damage(best, 26 + Math.random() * 8, { stagger: 0.18, credit: false });
      if (best.state !== 'dead') best.lastKnown = base.clone();
      this.audio.init();
      this.audio.shot();
      const playerDist = Math.hypot(base.x - this.player.position.x, base.z - this.player.position.z);
      if ((this.turretAlarmTimer || 0) <= 0 && playerDist < 220) {
        this.turretAlarmTimer = 1.1;
        const vol = Math.max(0.15, 1 - playerDist / 240);
        this.audio.turretAlarm(vol, (turret.shots % 4) * 40);
      }
      if (best._fogReveal !== undefined) best.hitFlash = 0.14;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.line.material.opacity = tr.life / 0.08;
      }
    }
  }

  spawnTracerLine(from, to) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 1, fog: false });
    const line = new THREE.Line(geo, mat);
    line.renderOrder = 6;
    this.scene.add(line);
    this.tracers.push({ line, life: 0.08 });
  }

  updateNoiseBar(dt) {
    const fill = document.getElementById('noise-fill');
    const label = document.getElementById('noise-label');
    const wrap = document.getElementById('noise-meter');
    if (!fill || !label) return;
    const n = this.zombies.lastNoise;
    const names = { footstep: 'PASOS', gunshot: 'DISPARO', melee: 'GOLPE', vehicle: 'VEHÍCULO', construction: 'CONSTRUIR', 'zombie-pain': 'GRUÑIDO' };
    let target = 0;
    let text = 'SILENCIO';
    if (n) {
      const age = (performance.now() - n.time) / 1000;
      if (age < 2.2) {
        const level = Math.min(1, n.radius / 50);
        target = level * (1 - Math.max(0, age - 0.25) / 1.95);
        if (target > 0.03) text = `${names[n.type] || 'RUIDO'} · ${Math.round(n.radius)} m`;
      }
    }
    this.noiseLevel = Math.max(target, (this.noiseLevel ?? 0) * 0.88);
    const pct = Math.round(this.noiseLevel * 100);
    fill.style.width = pct + '%';
    fill.style.backgroundColor = pct > 65 ? '#ff4d3d' : pct > 35 ? '#ffd453' : '#5ee08a';
    label.textContent = text;
    if (wrap) wrap.classList.toggle('loud', pct > 65);
  }

  toggleCrouch() {
    if (!this.player.alive || this.drivingVehicle || this.player.inWater) return;
    this.player.crouching = !this.player.crouching;
    const btn = document.getElementById('btn-crouch');
    if (btn) btn.classList.toggle('active', this.player.crouching);
    this.audio.init();
    this.audio.stepSurface(this.currentSurface || 'dirt', { sprint: false, wet: 0, soft: true });
  }

  toggleFlashlight() {
    // Linterna infinita: nunca consume batería
    this.flashlightBattery = Infinity;

    this.initFlashlight();
    this.flashlightOn = !this.flashlightOn;
    const btn = document.getElementById('btn-flashlight');
    if (btn) btn.classList.toggle('active', this.flashlightOn);
    this.audio.init();
    this.audio.flashlightClick(this.flashlightOn);
    if (!this.flashlightOn) this.zombies.onFlashlightOff();
  }

  computeOcclusion(target, originOverride = null) {
    const open = { cutoff: 22000, vol: 1, blocked: false, mass: 0, thickness: 0 };
    const o = originOverride || this.camera.position;
    const dx = target.x - o.x;
    const dy = target.y - o.y;
    const dz = target.z - o.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 2 || len > 45) return open;
    const occKey = Math.round(target.x) + ',' + Math.round(target.z) + ',' + Math.round(o.x) + ',' + Math.round(o.z);
    const nowOcc = performance.now();
    if (this._occCache && this._occCache.key === occKey && nowOcc - this._occCache.at < 150) return this._occCache.value;
    const minX = Math.min(o.x, target.x) - 1, maxX = Math.max(o.x, target.x) + 1;
    const minZ = Math.min(o.z, target.z) - 1, maxZ = Math.max(o.z, target.z) + 1;
    let mass = 0;
    let thickness = 0;
    for (const box of this.world.colliders) {
      if (box.max.x < minX || box.min.x > maxX || box.max.z < minZ || box.min.z > maxZ) continue;
      let tmin = 0;
      let tmax = 1;
      let miss = false;
      const axes = [['x', dx], ['y', dy], ['z', dz]];
      for (const [axis, d] of axes) {
        if (Math.abs(d) < 1e-6) {
          if (o[axis] < box.min[axis] || o[axis] > box.max[axis]) { miss = true; break; }
          continue;
        }
        let t1 = (box.min[axis] - o[axis]) / d;
        let t2 = (box.max[axis] - o[axis]) / d;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) { miss = true; break; }
      }
      if (miss || tmax <= tmin) continue;
      if (box.containsPoint(o)) continue;
      const inside = (tmax - tmin) * len;
      if (inside < 0.05) continue;
      const w = box.max.x - box.min.x;
      const dd = box.max.z - box.min.z;
      const wide = Math.max(w, dd);
      const h = box.max.y - box.min.y;
      if (wide >= 6) { mass += 1; thickness += inside; }
      else if (h < 5) { mass += 0.5; thickness += inside * 0.5; }
      else { mass += 0.18; }
    }
    if (mass <= 0) { this._occCache = { key: occKey, at: nowOcc, value: open }; return open; }
    const occResult = {
      blocked: true,
      mass,
      thickness,
      cutoff: Math.max(450, Math.min(12000, 12000 * Math.exp(-mass * 0.9 - thickness * 0.03))),
      vol: Math.max(0.3, Math.min(1, 1 - mass * 0.28 - thickness * 0.008))
    };
    this._occCache = { key: occKey, at: nowOcc, value: occResult };
    return occResult;
  }

  updateWater(dt) {
    const p = this.player.position;
    const wv = this.environment.windVector;
    this.player.windVec = wv;
    {
      const now = performance.now();
      const trail = this.player.trail || (this.player.trail = []);
      const p = this.player.position;
      const last = trail[trail.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 1.2) {
        trail.push({ x: p.x, z: p.z, t: now });
        if (trail.length > 12) trail.shift();
      }
      while (trail.length && now - trail[0].t > 4000) trail.shift();
      let turn = 0;
      if (trail.length > 2) {
        const a = trail[trail.length - 3], b = trail[trail.length - 1];
        const ang = Math.atan2(p.x - a.x, p.z - a.z) - Math.atan2(b.x - a.x, b.z - a.z);
        turn = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
      }
      this.player.turnedCorner = turn > 1.0;
      this.player.turnTimer = this.player.turnedCorner ? 1.2 : Math.max(0, (this.player.turnTimer || 0) - dt);
      if (this.player.turnTimer <= 0) this.player.turnedCorner = false;
    }
    this.zombies.sightFactor = this.environment.sightFactor * (window.DHZombieVision ? window.DHZombieVision.factor() : 1) * (window.DHStealth ? window.DHStealth.visionFactor() : 1);
    {
      const h = this.environment.time;
      const darkness = h >= 20 || h < 5 ? 1 : h >= 18 ? (h - 18) / 2 : h < 7 ? (7 - h) / 2 : 0;
      this.zombies.darkness = darkness;
      this.updateNoiseBar(dt);
      this.updateTurrets(dt);
      this.updateJets(dt);
      const crouched = this.player.crouching;
      const hidden = (darkness > 0.5 && !this.flashlightOn) || crouched;
      const label = crouched ? (darkness > 0.5 && !this.flashlightOn ? '● SIGILO MÁXIMO' : '● AGACHADO') : '● SIGILO';
      if (this._hidden !== hidden || this._hiddenLabel !== label) {
        this._hidden = hidden;
        this._hiddenLabel = label;
        const tag = document.getElementById('stealth-text');
        if (tag) {
          tag.style.display = hidden ? 'inline' : 'none';
          tag.textContent = label;
        }
      }
    }
    this.floating.wind = wv;
    this.floating.windMag = this.environment.windMag;
    this.world.streaming.windVec = wv;
    this.world.streaming.windMag = this.environment.windMag;
    const lake = this.world.getWater(p.x, p.z);
    const wasIn = this.player.inWater;
    this.player.inWater = Boolean(lake) && p.y < lake.level - 0.2;
    this.player.waterLevel = lake ? lake.level : 0;
    if (this.player.inWater && !wasIn) this.audio.splash(true);
    else if (!this.player.inWater && wasIn && lake) this.audio.splash(false);
    else if (wasIn && !lake) this.audio.splash(false);

    if (lake) {
      const cur = this.world.getCurrent(p.x, p.z);
      if (cur && this.player.inWater) {
        const strength = 1;
        const nx = p.x + cur.x * dt * strength;
        const nz = p.z + cur.z * dt * strength;
        if (this.player.canMoveTo(nx, p.z)) p.x = nx;
        if (this.player.canMoveTo(p.x, nz)) p.z = nz;
        if (p.y + 1.62 >= lake.level - 0.1) {
          const wnx = p.x + wv.x * 0.12 * dt;
          const wnz = p.z + wv.z * 0.12 * dt;
          if (this.player.canMoveTo(wnx, p.z)) p.x = wnx;
          if (this.player.canMoveTo(p.x, wnz)) p.z = wnz;
        }
        this.currentFlow = Math.hypot(cur.x, cur.z);
      }
    } else {
      this.currentFlow = 0;
    }
    this.waterCheckTimer = (this.waterCheckTimer || 0) - dt;
    for (const z of this.zombies.zombies) {
      if (z.state === 'dead') continue;
      const zp = z.model.position;
      if (Math.abs(zp.x - p.x) > 90 || Math.abs(zp.z - p.z) > 90) continue;
      const zc = this.world.getCurrent(zp.x, zp.z);
      if (!zc) continue;
      const zx = zp.x + zc.x * dt * 0.7;
      const zz = zp.z + zc.z * dt * 0.7;
      if (this.zombies.canStand(zx, zp.z)) zp.x = zx;
      if (this.zombies.canStand(zp.x, zz)) zp.z = zz;
    }
    {
      let nearest = Infinity;
      for (const l of this.world.streaming.lakes.values()) {
        const d = Math.hypot(p.x - l.x, p.z - l.z) - l.r;
        if (d < nearest) nearest = d;
      }
      const prox = nearest === Infinity ? 0 : Math.max(0, 1 - Math.max(0, nearest) / 45);
      this.audio.setWaterProximity(prox, this.currentFlow || 0, this.underwater || 0);
    }

    const headUnder = Boolean(lake) && p.y + 1.62 < lake.level;
    const cam = this.camera.position;
    const camLake = this.world.getWater(cam.x, cam.z);
    const camUnder = Boolean(camLake) && cam.y < camLake.level;
    const target = headUnder || camUnder ? 1 : 0;
    this.underwater = (this.underwater || 0) + (target - (this.underwater || 0)) * Math.min(1, dt * 7);
    this.audio.setUnderwater(this.underwater);
    this.spatial.setUnderwater(this.underwater);
    const overlay = document.getElementById('underwater-overlay');
    if (overlay) overlay.classList.toggle('on', camUnder);
    if (headUnder) {
      this.bubbleTimer = (this.bubbleTimer || 0) - dt;
      if (this.bubbleTimer <= 0) {
        this.bubbleTimer = 1.6 + Math.random() * 2.4;
        this.audio.bubbles();
      }
    }
  }

  updateAcoustics(dt) {
    this.acousticTimer = (this.acousticTimer || 0) - dt;
    if (this.acousticTimer > 0) return;
    this.acousticTimer = 0.25;
    const p = this.player.position;
    const origin = new THREE.Vector3(p.x, p.y + 1.5, p.z);
    const near = [];
    for (const box of this.world.colliders) {
      if (box.distanceToPoint(origin) < 42) near.push(box);
    }
    const maxD = 40;
    const rays = 12;
    let sum = 0;
    let blocked = 0;
    const ray = new THREE.Ray(origin, new THREE.Vector3());
    const hit = new THREE.Vector3();
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      ray.direction.set(Math.cos(a), 0, Math.sin(a));
      let best = maxD;
      for (const box of near) {
        if (box.containsPoint(origin)) continue;
        if (ray.intersectBox(box, hit)) {
          const d = origin.distanceTo(hit);
          if (d < best) best = d;
        }
      }
      sum += best;
      if (best < 26) blocked++;
    }
    const meanDist = sum / rays;
    const enclosure = blocked / rays;
    const shelter = Boolean(this.bases.currentShelter);
    let wet;
    let size;
    if (shelter) {
      wet = 0.75;
      size = Math.min(0.6, meanDist / 40);
    } else {
      wet = 0.04 + Math.pow(enclosure, 1.6) * 0.34 * (1 - Math.min(1, meanDist / 45));
      size = Math.min(1, 0.15 + meanDist / 40);
    }
    const rain = this.environment?.rainAmount || 0;
    wet *= 1 - rain * 0.25;
    this.acoustics = { wet, size, enclosure, meanDist, shelter };
    this.audio.reverb?.setParams(wet, size);
    this.spatial.reverb?.setParams(wet, size);
  }

  updateFlashlight() {
    if (!this.flashlight) return;
    // Linterna infinita: la batería nunca baja
    this.flashlightBattery = Infinity;
    const { main, fill } = this.flashlight;
    const on = this.flashlightOn && this.player.alive && this.state === 'playing' && !this.isCinematic;
    main.visible = on;
    fill.visible = on;
    if (!on) {
      this.zombies.setFlashlight(null);
      this.flashlight.beam.visible = false;
      this.clearZombieFogReveal();
      return;
    }
    const fogLevel = Math.min(1, (this.environment.fogAmount || 0) + (this.environment.rainAmount || 0) * 0.3);
    // Decaimiento lineal: cerca no se quema (los infectados no se ven blancos) y lejos sigue alcanzando
    main.decay = 1;
    main.intensity = 62 * (1 + 0.5 * fogLevel);
    main.distance = 48 * (1 + 0.2 * fogLevel);
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const p = this.player.position;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    if (this.firstPerson && !this.drivingVehicle) main.position.copy(this.camera.position);
    else main.position.set(p.x + fx * 0.3, p.y + 1.5, p.z + fz * 0.3);
    main.target.position.copy(main.position).addScaledVector(dir, 10);
    fill.position.set(p.x + fx * 0.1, p.y + 1.75, p.z + fz * 0.1);
    fill.target.position.set(p.x + fx * 0.9, p.y, p.z + fz * 0.9);
    const hour = this.environment?.time ?? 22;
    const strength = hour >= 20 || hour < 5 ? 1 : hour >= 18 || hour < 7 ? 0.65 : 0.25;
    const beam = this.flashlight.beam;
    // Modo RTX-like: el haz de la linterna se ve siempre y con más cuerpo (aproximación, no trazado real)
    const rtxOn = !!(this.reflections && this.reflections.volumetric && this.reflections.volumetric.enabled);
    const baseShaft = Math.max(0, fogLevel - 0.08) * 0.3 * (0.35 + strength * 0.65);
    const shaftOpacity = rtxOn ? Math.min(0.4, baseShaft * 1.8 + 0.06 * strength) : baseShaft;
    beam.visible = shaftOpacity > 0.004;
    if (beam.visible) {
      beam.material.opacity = shaftOpacity;
      const origin = main.position.clone();
      if (this.firstPerson && !this.drivingVehicle) {
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        origin.addScaledVector(right, 0.22).addScaledVector(dir, 0.35);
        origin.y -= 0.22;
      }
      beam.position.copy(origin);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    }

    const reach = main.distance * 0.85;
    for (const z of this.zombies.zombies) {
      if (z.state === 'dead') {
        if (z._fogReveal) this.setZombieFogReveal(z, false);
        continue;
      }
      const zp = z.model.position;
      const vx = zp.x - main.position.x;
      const vy = zp.y + 1.0 - main.position.y;
      const vz = zp.z - main.position.z;
      const dist = Math.hypot(vx, vy, vz) || 1;
      const cos = (vx * dir.x + vy * dir.y + vz * dir.z) / dist;
      const inside = dist < reach && cos > Math.cos(z._fogReveal ? 0.48 : 0.4);
      this.setZombieFogReveal(z, inside && fogLevel > 0.05);
    }

    this.zombies.setFlashlight({
      on: true,
      position: main.position,
      direction: dir,
      range: 30,
      cosCone: Math.cos(0.42),
      strength,
      playerPos: this.player.position,
      glowRadius: 18 * (0.35 + 0.65 * strength) * (1 + 0.35 * (this.environment.fogAmount || 0)) * (1 - 0.4 * this.player.crouchAmt),
      isBlocked: (pos) => {
        const from = this.player.position.clone();
        from.y += 1.4;
        const to = pos.clone();
        to.y += 1.2;
        return this.computeOcclusion(to, from).mass >= 0.9;
      }
    });
  }

  applyViewMode(fp) {
    if (this._viewFp === fp) return;
    this._viewFp = fp;
    const parts = this.player.model?.userData?.parts;
    if (this.player.usingGLB || !parts) {
      this.player.visualModel.visible = !fp;
    } else {
      this.player.model.visible = true;
      for (const key of ['head', 'hair']) if (parts[key]) parts[key].visible = !fp;
      if (parts.torso) parts.torso.visible = true;
      for (const leg of parts.legs) leg.visible = true;
    }
    document.body.classList.toggle('first-person', fp);
    const btn = document.getElementById('btn-view-toggle');
    if (btn) btn.textContent = fp ? '● 1ª PERSONA' : '● 3ª PERSONA';
  }

  toggleView() {
    // Solo primera persona: el botón de cambiar cámara ya no existe
    this.firstPerson = true;
    if (this.firstPerson) this.pitch = THREE.MathUtils.clamp(this.pitch, -1.1, 1.35);
    else this.pitch = THREE.MathUtils.clamp(this.pitch, -0.08, 1.05);
  }

  updateCamera(dt) {
    const shake = this.shake || 0;
    if (shake > 0.0005) {
      this.shake = Math.max(0, shake - dt * 1.25);
      const s = shake * 1.35 * (this.shakeIntensity ?? 1.2);
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.8;
      this.camera.position.z += (Math.random() - 0.5) * s;
      this.camera.rotation.z += (Math.random() - 0.5) * shake * 0.06 * (this.shakeIntensity ?? 1.2);
    }
    if (this.isCinematic) {
      this.updateCinematic(dt);
      return;
    }
    const look = this.input.consumeLook();
    const lm = this.lookMult || 1;
    this.yaw -= look.x * 0.0024 * this.sensitivity * lm;
    this.pitch += look.y * 0.002 * this.sensitivity * lm;
    const fp = this.firstPerson && !this.drivingVehicle && this.player.alive;
    this.applyViewMode(fp);
    if (fp) {
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.1, 1.35);
      this.player.group.rotation.y = this.yaw + Math.PI;
      const cm = this.input.getMove();
      const moving = Math.hypot(cm.x, cm.y) > 0.08 && this.player.grounded && !this.player.inWater;
      const sprinting = moving && this.input.sprinting;
      const bobTarget = moving ? (sprinting ? 1 : 0.55) * (this.player.crouching ? 0.6 : 1) : 0.12;
      this._bobAmp = (this._bobAmp || 0) + (bobTarget - (this._bobAmp || 0)) * Math.min(1, dt * 8);
      const kb = this.camK();
      const ph = this.player.walkTime;
      const bob = Math.sin(ph * 2) * 0.034 * this._bobAmp * kb;
      const sway = Math.sin(ph) * 0.028 * this._bobAmp * kb;
      const roll = Math.sin(ph) * 0.014 * this._bobAmp * kb;
      this._landDip = (this._landDip || 0) * Math.exp(-dt * 7);
      const dip = this._landDip * kb;
      const downLook = THREE.MathUtils.clamp((this.pitch - 0.18) / 1.0, 0, 1);
      const fwd = 0.1 + downLook * 0.14;
      this.camera.rotation.order = 'YXZ';
      this.camera.position.set(
        this.player.position.x - Math.sin(this.yaw) * fwd + Math.cos(this.yaw) * sway,
        this.player.position.y + 1.64 - 0.5 * this.player.crouchAmt + bob - dip,
        this.player.position.z - Math.cos(this.yaw) * fwd - Math.sin(this.yaw) * sway
      );
      this.camera.rotation.set(-(this.pitch - 0.18) - dip * 0.6, this.yaw, roll);
      if (this.shakeTime > 0) {
        this.shakeTime -= dt;
        this.camera.rotation.z += (Math.random() - 0.5) * 0.01;
      }
      return;
    }
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.08, 1.05);

    const dist = 6.2;
    const horizontal = Math.cos(this.pitch) * dist;
    const target = this.player.position;
    const desired = new THREE.Vector3(
      target.x + Math.sin(this.yaw) * horizontal,
      target.y + 2.0 - 0.45 * this.player.crouchAmt + Math.sin(this.pitch) * dist,
      target.z + Math.cos(this.yaw) * horizontal
    );
    // Balanceo realista de cámara (caminar, correr y respiración agitada)
    const move = this.input.getMove();
    const isMoving = Math.hypot(move.x, move.y) > 0.08;
    const isSprinting = this.input.sprinting && isMoving;
    const pulseRate = this.depth?.body?.pulse ? (this.depth.body.pulse / 60) : 1.1;
    const breathBob = Math.sin(this.menuTime * pulseRate * 2.2) * 0.022;
    const stepBob = isMoving ? Math.sin(this.player.walkTime * (isSprinting ? 1.4 : 1.0)) * (isSprinting ? 0.065 : 0.035) : 0;
    const stepSway = isMoving ? Math.cos(this.player.walkTime * 0.5) * (isSprinting ? 0.045 : 0.02) : 0;
    const kb3 = this.camK();
    this._landDip = (this._landDip || 0) * Math.exp(-dt * 7);
    desired.y += breathBob + stepBob * kb3 - this._landDip * kb3;
    desired.x += Math.cos(this.yaw) * stepSway * kb3;
    desired.z -= Math.sin(this.yaw) * stepSway * kb3;

    this.camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
    const lookAt = new THREE.Vector3(target.x, target.y + 1.42 - 0.4 * this.player.crouchAmt + breathBob * 0.5, target.z);
    this.camera.lookAt(lookAt);
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      this.camera.position.x += (Math.random() - 0.5) * 0.18;
      this.camera.position.y += (Math.random() - 0.5) * 0.12;
      this.camera.rotation.z += (Math.random() - 0.5) * 0.008;
    }
  }


  startCinematic() {
    this.isCinematic = true;
    this.cinematicTime = 0;
    this.cinematicDuration = 10.5;
    this.hud.classList.remove('active');
    const overlay = document.getElementById('cinematic-overlay');
    if (overlay) overlay.classList.add('active');
    this.music.combatSting();
  }

  stopCinematic() {
    if (!this.isCinematic) return;
    this.isCinematic = false;
    this.isExtracting = false;
    this.extractionTimer = 0;
    this.rescuePlane = null;
    const overlay = document.getElementById('cinematic-overlay');
    if (overlay) overlay.classList.remove('active');
    this.hud.classList.add('active');
    if (this.input) this.input.enabled = true;
  }

  updateCinematic(dt) {
    this.cinematicTime += dt;
    const t = this.cinematicTime;
    const target = this.player.position;
    const subtitle = document.getElementById('cinematic-subtitle');
    const act = document.getElementById('cinematic-act');

    if (t < 3.5) {
      // Acto 1: Vista aérea alta del horizonte en ruinas
      if (act) act.textContent = 'PROTOCOLO DE CONTENCIÓN · DÍA 72';
      if (subtitle) subtitle.textContent = 'La metrópoli cayó en 72 horas. La niebla de cuarentena cubre las avenidas principales.';
      this.camera.position.set(target.x + Math.cos(t * 0.4) * 48, 28, target.z + Math.sin(t * 0.4) * 48);
      this.camera.lookAt(target.x, 2, target.z);
    } else if (t < 7.0) {
      // Acto 2: Barrido rasante entre los rascacielos y vehículos
      if (act) act.textContent = 'ESTADO MILITAR: FUERA DE LÍNEA';
      if (subtitle) subtitle.textContent = 'Las señales de rescate se han silenciado. Los infectados detectan el sonido de cualquier motor.';
      const prog = (t - 3.5) / 3.5;
      this.camera.position.set(target.x - 18 + prog * 12, 5.5 + Math.sin(prog * Math.PI) * 2, target.z - 22 + prog * 16);
      this.camera.lookAt(target.x, target.y + 1.2, target.z);
    } else if (t < 10.5) {
      // Acto 3: Descenso dramático hacia el superviviente
      if (act) act.textContent = 'OBJETIVO: SUPERVIVENCIA';
      if (subtitle) subtitle.textContent = 'Tu misión: busca suministros, repara un vehículo y llega a la zona de extracción antes del anochecer.';
      const prog = (t - 7.0) / 3.5;
      this.camera.position.set(
        target.x + Math.sin(prog * 2.2) * (14 - prog * 7),
        2.5 + (1 - prog) * 4,
        target.z + Math.cos(prog * 2.2) * (14 - prog * 7)
      );
      this.camera.lookAt(target.x, target.y + 1.2, target.z);
    } else {
      this.stopCinematic();
    }
  }


  buildRescuePlane() {
    const plane = new THREE.Group();
    const camo = new THREE.MeshStandardMaterial({ color: '#2c352d', roughness: 0.7, metalness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: '#161a17', roughness: 0.9 });
    const glass = new THREE.MeshStandardMaterial({ color: '#1a2c38', roughness: 0.2, metalness: 0.8 });

    // Fuselaje principal
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.4, 22, 14), camo);
    body.rotation.x = Math.PI / 2;
    body.castShadow = true;
    plane.add(body);

    // Cabina
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.45, 12, 10), glass);
    cockpit.position.set(0, 0.4, 8.5);
    cockpit.scale.set(0.9, 0.7, 1.3);
    plane.add(cockpit);

    // Alas gigantes
    const wings = new THREE.Mesh(new THREE.BoxGeometry(32, 0.35, 4.2), camo);
    wings.position.set(0, 0.8, 1.2);
    wings.castShadow = true;
    plane.add(wings);

    // Hélices / Motores
    for (const wx of [-10, -5, 5, 10]) {
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.65, 3.2, 10), dark);
      engine.rotation.x = Math.PI / 2;
      engine.position.set(wx, 0.3, 1.8);
      plane.add(engine);

      const prop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.25), dark);
      prop.position.set(wx, 0.3, 3.5);
      prop.name = 'propeller';
      plane.add(prop);
    }

    // Cola y estabilizadores
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.2, 3.5), camo);
    tail.position.set(0, 2.6, -9.5);
    plane.add(tail);

    const hTail = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.25, 2.2), camo);
    hTail.position.set(0, 1.8, -9.5);
    plane.add(hTail);

    plane.position.set(this.player.position.x, 32, this.player.position.z - 120);
    this.scene.add(plane);
    return plane;
  }

  triggerExtraction() {
    if (this.isExtracting) return;
    this.isExtracting = true;
    this.state = 'extracting';
    this.extractionTimer = 0;
    this.hud.classList.remove('active');
    this.rescuePlane = this.buildRescuePlane();
    this.audio.buildComplete();
    this.music.combatSting();
  }

  updateExtraction(dt) {
    this.extractionTimer += dt;
    const t = this.extractionTimer;

    // Rotar hélices
    if (this.rescuePlane) {
      this.rescuePlane.traverse((child) => {
        if (child.name === 'propeller') child.rotation.z += dt * 32;
      });

      // Avión se aproxima, aterriza o vuela bajo, y rescata al superviviente
      const targetX = this.player.position.x;
      const targetZ = this.player.position.z;

      if (t < 5.0) {
        // Descenso hacia el jugador
        const prog = t / 5.0;
        this.rescuePlane.position.x = targetX;
        this.rescuePlane.position.y = 32 - prog * 28;
        this.rescuePlane.position.z = targetZ - 120 + prog * 110;
        this.camera.position.set(targetX + 16, 8, targetZ + 12);
        this.camera.lookAt(this.rescuePlane.position);
      } else if (t < 8.5) {
        // Rescate: la cámara enfoca al avión llevándose al jugador y ascendiendo
        const prog = (t - 5.0) / 3.5;
        this.player.group.position.y = prog * 22;
        this.player.group.visible = prog < 0.6;
        this.rescuePlane.position.y = 4 + prog * 36;
        this.rescuePlane.position.z = targetZ - 10 + prog * 140;
        this.camera.position.set(targetX + 18, 14, targetZ - 20);
        this.camera.lookAt(this.rescuePlane.position);
      } else {
        // Pantalla de victoria con Sobreviviste
        this.lobby?.recordMatchResult(this.zombies?.kills || 0, this.environment?.day || 1, Math.round(this.playTime || 0), { victory: true, distance: this.distanceTravelled });
        this.showVictoryScreen();
      }
    }
  }

  showVictoryScreen() {
    this.state = 'victory';
    this.isExtracting = false;
    Object.values(this.screens).forEach((s) => s.classList.remove('active'));
    this.screens.victory?.classList.add('active');
    const statsEl = document.getElementById('victory-stats');
    if (statsEl) {
      statsEl.textContent = `Infectados eliminados: ${this.zombies.kills} · Días sobrevividos: ${this.environment.day}`;
    }
  }

  update(dt) {
    if (this.player && (!Number.isFinite(this.player.position.x) || !Number.isFinite(this.player.position.y) || !Number.isFinite(this.player.position.z))) {
      this.player.position.set(0, 2, 16);
      if (this.player.group) this.player.group.position.copy(this.player.position);
    }
    this.updateCollisionDebug(dt);
    if (this.state === 'paused') return;
    if (this.state === 'inventory' || this.state === 'map' || this.state === 'saves') {
      this.music.update(dt, false);
      if (this.multiplayer) this.multiplayer.update(dt);
      return;
    }
    if (this.state === 'missions' && this.missionReturnState !== 'playing') {
      // Diario abierto desde el lobby: panel opaco, el mundo espera (igual que menu).
      this.music.setIntensity(0.06);
      this.music.update(dt, false);
      return;
    }
    if (this.state === 'menu') {
      // Lobby: solo se actualiza lo del lobby. El mundo y sus sistemas esperan a que se elija jugar.
      if (this.lobby) this.lobby.tick(dt);
      try { this.audio.updateAmbience(dt, { indoor: 0, wind: 0, gust: 0, night: 0, rain: 0, active: false }); } catch (e) { /* sin audio */ }
      const prompt = document.getElementById('interact-prompt');
      if (prompt) prompt.classList.remove('show');
      this.music.setIntensity(0.08);
      this.music.update(dt, false);
      this.updateMenuCamera(dt);
      return;
    }
    this.player.reloadProgress = this.weapons.reloadProgress;
    this.player.aiming = !!(this.sights && this.sights.aiming) && !this.melee.active && !this.unarmedNow();
    if (this.unarmedNow() && this.sights && this.sights.aiming) this.sights.toggleAim(false);
    {
      const rp = this.weapons.reloadProgress;
      if (rp <= 0) this._reloadStage = 0;
      else {
        const marks = [[0.08, 'out'], [0.5, 'in'], [0.72, 'slap'], [0.84, 'rack'], [0.97, 'done']];
        const idx = this._reloadStage || 0;
        if (idx < marks.length && rp >= marks[idx][0]) {
          this.audio.reloadStage(marks[idx][1], this.weapons.current.id);
          this._reloadStage = idx + 1;
        }
      }
    }
    this.environment.update(dt, this.player.position);
    if (this.nightDark) this.nightDark.update(dt);
    if (this.sights) this.sights.update(dt);
    if (this.skills && this.skills.update) this.skills.update(dt);
    if (this.achievements) this.achievements.update(dt);
    if (this.baseStations) this.baseStations.update(dt);
    if (this.bosses) this.bosses.update(dt);
    if (this.dailyMissions) this.dailyMissions.update(dt);
    if (this.revive) this.revive.update(dt);
    if (this.extras) this.extras.update(dt);
    if (this.status) this.status.update(dt);
    if (this.seasons) this.seasons.update();
    if (this.interiors) this.interiors.update();
    if (this.power) this.power.update(dt);
    if (this.tactical) this.tactical.update(dt);
    if (this.mpExp) this.mpExp.update(dt);
    if (this.drivingVehicle && this.audio && this.audio.updateEngine) {
      const dyn = this.drivingVehicle.dyn || {};
      const sp = Math.abs(dyn.forwardSpeed || this.drivingVehicle.speed || 0);
      const th = Math.min(1, Math.abs((this.input && this.input.carControls && this.input.carControls.throttle) || 0));
      this.audio.updateEngine(sp, th, this.drivingVehicle.data.style || 'car');
      const maxSp = (this.drivingVehicle.spec && this.drivingVehicle.spec.maxSpeed) || 24;
      if (this.audio.updateWindRush) this.audio.updateWindRush(Math.max(0, (sp - maxSp * 0.35) / (maxSp * 0.65)));
      // turbulencias: rachas laterales del viento, más notables a más velocidad
      const ratio = Math.max(0, (sp - maxSp * 0.35) / (maxSp * 0.65));
      const gust = Math.min(1, ((this.environment && this.environment.gust) || 0.5) * 0.6 + ((this.environment && this.environment.windMag) || 0.3));
      if (this.audio.updateTurbulence) this.audio.updateTurbulence(ratio > 0.05 ? gust : 0, ratio);
      this._gustT = Math.max(0, (this._gustT || 0) - dt);
      if (ratio > 0.3 && gust > 0.55 && this._gustT <= 0 && Math.random() < dt * gust * 0.9) {
        this._gustT = 1.6 + Math.random();
        if (this.audio.gustHit) this.audio.gustHit(gust);
        this.shakeTime = Math.max(this.shakeTime || 0, 0.16);
      }
      const lat = Math.abs((this.drivingVehicle.dyn && this.drivingVehicle.dyn.lateralSpeed) || 0);
      // con lluvia el asfalto resbala: el derrape empieza antes y suena más
      const wet = Math.min(1, Math.max(0, (this.environment && this.environment.rainAmount) || 0));
      const skidFloor = 1.6 - wet * 0.9;
      const slip = Math.min(1, Math.max(0, (lat - skidFloor) / (5 - wet * 1.4)));
      if (this.audio.updateSkid) this.audio.updateSkid(sp > 3 ? Math.min(1, slip * (1 + wet * 0.55)) : 0);
      // salpicaduras de las ruedas al cruzar agua o vadear con lluvia fuerte
      this._splashT = Math.max(0, (this._splashT || 0) - dt);
      const vp = this.drivingVehicle.group ? this.drivingVehicle.group.position : this.player.position;
      const lake = this.world && this.world.getWater ? this.world.getWater(vp.x, vp.z) : null;
      const inWater = Boolean(lake) && vp.y < lake.level + 0.15;
      const wading = inWater ? Math.min(1, sp / 10) : 0;
      if (wading > 0.06 && this._splashT <= 0) {
        this._splashT = 0.34 - wading * 0.16;               // más rápido cuanto más rápido vas
        if (this.audio.wheelSplash) this.audio.wheelSplash(0.5 + wading * 0.7);
      } else if (!inWater && wet > 0.35 && sp > 12 && this._splashT <= 0) {
        this._splashT = 0.5;
        if (this.audio.wheelSplash) this.audio.wheelSplash(0.3 + wet * 0.2);  // rocío del asfalto mojado
      }
      const braking = (this.input.carControls && this.input.carControls.throttle < -0.05) || (this.input.carControls && this.input.carControls.turbo === false && sp > 8 && !this.input.carControls.throttle);
      this._brakeT = Math.max(0, (this._brakeT || 0) - dt);
      if (braking && sp > 6 && this._brakeT <= 0) {
        this._brakeT = 0.9;
        if (this.audio.brakeSqueal) this.audio.brakeSqueal(Math.min(1, sp / 18));
      }
    }
    this.depth.update(dt);
    this.depth2.update(dt);
    this.depth3.update(dt);
    this.depth4.update(dt);
    this.reflections.update(dt);
    this.depth5.update(dt);
    if (this.urban) this.urban.update(dt);
    if (this.machineAudio) this.machineAudio.update(dt);
    if (this.multiplayer) {
      this._compassTimer = (this._compassTimer || 0) - dt;
      if (this._compassTimer <= 0) { this._compassTimer = 0.15; this.updatePlayerCompass(); this.updateDuoIcon(); }
      this._fewTimer = (this._fewTimer || 0) - dt;
      if (this._fewTimer <= 0) { this._fewTimer = 0.3; this.updateFewPlayersTension(0.3); }
    }
    if (this.supplyDrops) this.supplyDrops.update(dt);
    if (this.lobby) this.lobby.tick(dt);
    if (this.fx) this.fx.update(dt);
    if (this.weatherFx) this.weatherFx.update(dt);
    {
      const h = this.environment.time;
      const night = h >= 20 || h < 5 ? 1 : h >= 18 ? (h - 18) / 2 : h < 7 ? (7 - h) / 2 : 0;
      this._indoorTimer = (this._indoorTimer || 0) - dt;
      if (this._indoorTimer <= 0) {
        this._indoorTimer = 0.3;
        const pp = this.player.position;
        const inside = !!(this.bases.currentShelter || (this.urban && this.urban.indoorAt(pp.x, pp.z)));
        this._indoorAmt = inside ? 1 : (this.drivingVehicle ? 0.55 : 0);
      }
      this.audio.updateAmbience(dt, {
        indoor: this._indoorAmt || 0,
        wind: this.environment.wind,
        gust: this.environment.gust,
        night,
        rain: this.environment.rainAmount,
        active: this.state === 'playing'
      });
    }
    if (this.state === 'playing' && this.environment.day >= 1000) {
      this.triggerExtraction();
    }
    if (this.isExtracting) {
      this.updateExtraction(dt);
      return;
    }
    if (this.spectator && this.spectator.active) this.spectator.update(dt);
    this.world.update(this.player.position, dt);
    if (this.state === 'menu') {
      const prompt = document.getElementById('interact-prompt');
      if (prompt) prompt.classList.remove('show');
      this.music.setIntensity(0.08);
      this.music.update(dt, false);
      this.updateMenuCamera(dt);
      this.world.dust.rotation.y += dt * 0.002;
      return;
    }
    if (this.state !== 'playing') {
      this.music.setIntensity(0.06);
      this.music.update(dt, false);
      return;
    }

    this.playTime += dt;

    // ===== TANDA 2: MODOS DE JUEGO (Contrarreloj y Asedio a la base) =====
    if (!this._modeInit) {
      this._modeInit = true;
      // Web de prueba sin modos (Yumi): ni almacenamiento ni ?mode= pueden activarlos ahí.
      const isTestModes = typeof location !== 'undefined' && location.hostname.indexOf('dead-horizon-web-test') === 0;
      try { this._gameMode = isTestModes ? 'none' : (localStorage.getItem('dh.mode') || 'none'); } catch (e) { this._gameMode = 'none'; }
      try { const q = new URLSearchParams(location.search).get('mode'); if (!isTestModes && (q === 'timeattack' || q === 'siege')) this._gameMode = q; } catch (e) {}
      this._modeTimer = 180;
      this._modeStartKills = this.zombies?.kills || 0;
      this._modeStartWave = this.zombies?.hordeWave || 0;
      this._modeDone = false;
      if (this._gameMode === 'timeattack') this.inventoryUI?.showToast('⏱ CONTRARRELOJ: elimina todo lo que puedas en 3:00', 4200);
      if (this._gameMode === 'siege') this.inventoryUI?.showToast('◆ ASEDIO: resiste 5 oleadas en la base', 4200);

      // ===== TANDA 3: MODIFICADORES DE DIFICULTAD =====
      try { this._modifier = isTestModes ? 'none' : (localStorage.getItem('dh.mod') || 'none'); } catch (e) { this._modifier = 'none'; }
      try { const qm = new URLSearchParams(location.search).get('mod'); if (!isTestModes && qm) this._modifier = qm; } catch (e) {}
      if (this._modifier === 'weekly') {
        const week = Math.floor(Date.now() / (7 * 86400000));
        this._modifier = ['realistic', 'night', 'horde'][week % 3];
        this.inventoryUI?.showToast(`★ DESAFÍO SEMANAL: ${this._modifier === 'realistic' ? 'Modo Realista' : this._modifier === 'night' ? 'Noche Eterna' : 'Horda x10'}`, 4600);
      }
      if (this._modifier === 'realistic') {
        this.damageMult = 1.6;
        document.body.classList.add('dh-realistic');
        this.inventoryUI?.showToast('● MODO REALISTA: infectados más letales, sin minimapa', 4200);
      } else if (this._modifier === 'night') {
        this._nightEternal = true;
        document.body.classList.add('dh-night-eternal');
        this.inventoryUI?.showToast('● NOCHE ETERNA: usa la mira nocturna', 4200);
      } else if (this._modifier === 'horde') {
        if (this.zombies) { this.zombies.hordeMultiplier = 10; this.zombies.endless = true; }
        this.inventoryUI?.showToast('● HORDA x10: oleadas gigantes sin descanso', 4200);
      }
    }

    // Noche eterna: mantener el mundo en horas nocturnas
    if (this._nightEternal && this.environment) {
      if (this.environment.time < 21 || this.environment.time > 5) this.environment.time = 23;
    }
    if (!this._modeDone && this._gameMode === 'timeattack') {
      this._modeTimer -= dt;
      if (this._modeTimer <= 0) {
        this._modeDone = true;
        const k = (this.zombies?.kills || 0) - this._modeStartKills;
        this.inventoryUI?.showToast(`⏱ TIEMPO AGOTADO · ${k} infectados eliminados`, 6000);
        if (this.zombies) this.zombies.endless = false;
      }
    } else if (!this._modeDone && this._gameMode === 'siege') {
      const waves = (this.zombies?.hordeWave || 0) - this._modeStartWave;
      if (waves >= 5) {
        this._modeDone = true;
        this.inventoryUI?.showToast(`◆ BASE DEFENDIDA · ${waves} oleadas resistidas`, 6000);
      }
    }

    this.autoSaveTimer -= dt;
    if (this.autoSaveTimer <= 0) {
      this.autoSaveTimer = 90;
      this.autoSave();
    }

    const travel = this.player.position.distanceTo(this.lastTravelPos);
    if (travel < 5) this.distanceTravelled += travel;
    this.lastTravelPos.copy(this.player.position);

    // Guardado continuo del progreso en el perfil (cada 20 s)
    this.updateMpPlayerList(dt);
    this._profileTimer = (this._profileTimer || 0) + dt;
    if (this._profileTimer >= 20) {
      this._profileTimer = 0;
      this.lobby?.recordMatchResult(
        this.zombies?.kills || 0,
        this.environment?.day || 1,
        Math.round(this.playTime || 0),
        { distance: this.distanceTravelled }
      );
      // Puntos de dúo por sobrevivir cerca del compañero
      const duo = this.lobby?.profileExtra?.duo;
      const mpd = this.multiplayer;
      if (duo && mpd?.remotePlayers) {
        let near = false;
        mpd.remotePlayers.forEach((rp) => {
          const nick = rp.data?.username;
          if (!nick || nick.toLowerCase() !== duo.nick.toLowerCase()) return;
          const rpPos = rp.group ? rp.group.position : rp.position;
          if (rpPos && rpPos.distanceTo(this.player.position) < 30) near = true;
        });
        if (near) this.lobby.addDuoPoints(6);
      }
    }

    this.weapons.update(dt);
    this.vehicles.updateNearby(this.player.position);
    this.vehicles.update(dt);
    this.bases.update(dt, this.player.position, this.zombies);
    this.syncMissionProgress(dt);
    this.quickUse?.update(dt);
    this.updateShelterTag();

    if (this.drivingVehicle) {
      if (this.bases.buildMode) this.exitBuildMode();
      this.vehicleNoiseTimer -= dt;
      if (this.vehicleNoiseTimer <= 0) {
        this.vehicleNoiseTimer = 0.8;
        this.zombies.emitNoise(this.player.position, 45, 3, 'vehicle');
      }
      this.melee.update(dt, false);
      this.vehicles.updateActive(dt, this.input);
      this.bindMultiplayerZombieSync();
      if (this.multiplayer) this.multiplayer.update(dt);
    if (this.multiplayer && !this._mpBound) {
      this._mpBound = true;
      this.multiplayer.on?.('supply_taken', (msg) => {
        this.depth3?.showToast(`${msg.name || 'Un jugador'} recogió ${msg.taken > 1 ? msg.taken + ' cajas' : 'una caja'} de suministro`, 4200);
      });
      this.multiplayer.on?.('player_shoot', (msg) => {
        const origin = msg.origin;
        const direction = msg.direction;
        if (!origin || !direction) return;
        const from = new THREE.Vector3(origin.x, origin.y, origin.z);
        const dir = new THREE.Vector3(direction.x, direction.y, direction.z);
        if (!Number.isFinite(dir.lengthSq()) || dir.lengthSq() < 0.0001) return;
        dir.normalize();
        const to = from.clone().addScaledVector(dir, 75);
        this.spawnTracerLine(from, to);
      });
    }
    this.zombies.update(dt, this.audio);
      this.updateCombatAudio(dt);
      this.effects.update(dt);
      this.loot.update(this.player.position, dt);
      this.updateVehicleCamera(dt);
      this.handleInteractions();
      this.world.dust.rotation.y += dt * 0.002;
      this.updateHUD();
      this.mapTimer -= dt;
      if (this.mapTimer <= 0) {
        this.mapTimer = 0.25;
        this.updateMinimap();
      }
      return;
    }

    if (this.pilotingJet) {
      this.updateJetFlight(dt);
      this.zombies.update(dt, this.audio);
      this.effects.update(dt);
      this.handleInteractions();
      this.updateHUD();
      this.mapTimer -= dt;
      if (this.mapTimer <= 0) {
        this.mapTimer = 0.25;
        this.updateMinimap();
      }
      return;
    }

    // Con modal abierto (radio/chat/caja fuerte) no se dispara ni se actúa,
    // aunque la tecla o el dedo ya vinieran apretados al abrirlo.
    if (modalOpen()) this.input.clearActions();
    this.buildCooldown = Math.max(0, this.buildCooldown - dt);
    this.melee.update(dt, this.input.actions.block && this.melee.active && !this.bases.buildMode);
    if (this.unarmedNow()) {
      // Bloqueo con los puños en guardia, igual que con arma cuerpo a cuerpo.
      const blocking = Boolean(this.input.actions.block && this.player.alive && this.player.stamina > 0 && !this.bases.buildMode);
      this.player.isBlocking = blocking;
      if (blocking) {
        this.player.stamina = Math.max(0, this.player.stamina - 6 * dt);
        this.player.blockReduction = 0.62;
      } else this.player.blockReduction = 0;
    }
    if (this.bases.buildMode) {
      this.bases.updateGhost(this.player.position, this.player.group.rotation.y);
      if (this.input.actions.reload) {
        this.input.actions.reload = false;
        this.bases.rotate();
      }
      if (this.input.actions.fire && this.buildCooldown <= 0) {
        this.buildCooldown = 0.35;
        this.bases.placeStructure();
        this.renderBuildPieces();
      }
    } else if (this.melee.active) {
      if (this.input.actions.reload) {
        this.input.actions.reload = false;
        this.meleeAttack(true);
      }
      if (this.input.actions.fire && !this.melee.blocking) this.meleeAttack(false);
    } else {
      if (this.fireModes ? this.fireModes.pull(dt, !!this.input.actions.fire) : this.input.actions.fire) this.shoot();
      if (this.input.actions.reload) {
        this.input.actions.reload = false;
        this.reload();
      }
    }

    const healthBefore = this.player.health;
    this.player.update(dt, this.input, this.yaw, () => {
      const pos = this.player.position;
      const foot = this.footSurface();
      let surface = foot.surface;
      const wet = foot.wet;
      if (this.player.riding && this.player.ridingSound) surface = this.player.ridingSound;
      if (this.player.inWater) this.audio.waterStep(this.input.sprinting);
      else this.audio.stepSurface(surface === 'water' ? 'dirt' : surface, { sprint: this.input.sprinting, wet, soft: this.player.crouching });

      // Impacto acústico realista y fatiga al correr
      const sprint = this.input.sprinting && !this.player.crouching;
      const noiseRadius = (sprint ? 24 : (this.player.crouching ? 4 : 12)) * (this.player.stealthMult || 1);
      this.zombies?.emitNoise(pos, noiseRadius, sprint ? 1.5 : 0.8, 'step');
    });
    if (this.player.justJumped) {
      this.player.justJumped = false;
      const fs = this.footSurface();
      this.audio.jumpTakeoff(fs.surface === 'water' ? 'dirt' : fs.surface);
      this.zombies?.emitNoise(this.player.position, 12, 1, 'jump');
    }
    if (this.player.landImpact) {
      const imp = this.player.landImpact;
      this.player.landImpact = 0;
      const fs = this.footSurface();
      this.audio.stepSurface(fs.surface === 'water' ? 'dirt' : fs.surface, { land: true, wet: fs.wet });
      this._landDip = Math.min(0.2, 0.05 + imp * 0.012);
      this.zombies?.emitNoise(this.player.position, 14, 1, 'step');
    }
    this.noiseTimer -= dt;
    if (this.noiseTimer <= 0) {
      const move = this.input.getMove();
      if (Math.hypot(move.x, move.y) > 0.1) {
        const sprinting = this.input.sprinting;
        this.noiseTimer = sprinting ? 0.4 : 0.62;
        this.zombies.emitNoise(this.player.position, sprinting ? 18 : (this.player.crouching ? 2 : 7), 1, 'footstep');
      } else {
        this.noiseTimer = 0.3;
      }
    }
    this.bindMultiplayerZombieSync();
      if (this.multiplayer) this.multiplayer.update(dt);
    this.zombies.update(dt, this.audio);
    this.updateCombatAudio(dt);
    this.effects.update(dt);
    this.loot.update(this.player.position, dt);
    this.handleInteractions();
    if (this.player.health < healthBefore) {
      this.audio.playerHurt();
      this.damageFlash();
      this.showDamageScreen(healthBefore - this.player.health, this.player.lastDamageSource || null);
      this.showDirectionalDamage();
    }
    if (this.state === 'playing') this.floating.update(dt, this.player.position, this.player);
    this.updateCamera(dt);
    this.updateFlashlight();
    if (this.state === 'playing') this.updateAcoustics(dt);
    if (this.state === 'playing') this.updateWater(dt);
    else if (this.underwater > 0.001) {
      this.underwater = 0;
      this.audio.setUnderwater(0);
      this.spatial.setUnderwater(0);
      document.getElementById('underwater-overlay')?.classList.remove('on');
    }
    this.world.dust.rotation.y += dt * 0.002;

    this.updateHUD();
    this.mapTimer -= dt;
    if (this.mapTimer <= 0) {
      this.mapTimer = 0.25;
      this.updateMinimap();
    }
    if (!this.player.alive && this.state === 'playing') {
      this.state = 'dying';
      this.deathCount = (this.deathCount || 0) + 1;
      this.lobby?.recordMatchResult(
        this.zombies?.kills || 0,
        this.environment?.day || 1,
        Math.round(this.playTime || 0),
        { distance: this.distanceTravelled, death: true, deathId: `${this.lobby?._runId || 'run'}:${this.deathCount}` }
      );
      this.updateDeathHud();
      // en una sala con compañeros vivos: observarlos hasta reaparecer
      if (this.spectator && this.spectator.startDead()) {
        if (this.revive) this.revive.onSelfDown(); // los compañeros pueden venir a revivirte
      } else {
        this.showRespawnNotice();
        setTimeout(() => this.respawnAtBase(), 2400);
      }
    }
  }

  // Barra con flechas hacia cada jugador de la sala
  // Pantalla de victoria al quedar como último superviviente de la sala
  showLastStandingScreen() {
    if (this.state === 'victory' || this.state === 'gameover') return;
    this.state = 'victory';
    if (this.input) this.input.enabled = false;
    this.hud.classList.remove('active');
    this.music.combatSting();
    Object.values(this.screens).forEach((s) => s.classList.remove('active'));
    document.getElementById('screen-last-standing')?.classList.add('active');
    const mins = Math.floor((this.playTime || 0) / 60);
    const secs = Math.floor((this.playTime || 0) % 60);
    const el = document.getElementById('last-standing-stats');
    if (el) {
      el.innerHTML = `
        <span>Infectados eliminados<b>${this.zombies?.kills || 0}</b></span>
        <span>Muertes<b>${this.deathCount || 0}</b></span>
        <span>Tiempo en la sala<b>${mins}:${String(secs).padStart(2, '0')}</b></span>
        <span>Día alcanzado<b>${this.environment?.day || 1}</b></span>`;
    }
    this.lobby?.recordMatchResult(this.zombies?.kills || 0, this.environment?.day || 1, Math.round(this.playTime || 0), { victory: true, distance: this.distanceTravelled });
  }

  updateMpPlayerList(dt) {
    const box = document.getElementById('mp-player-list');
    if (!box) return;
    this._mpListTimer = (this._mpListTimer || 0) - (dt || 0.016);
    if (this._mpListTimer > 0) return;
    this._mpListTimer = 0.6;
    const mp = this.multiplayer;
    const inRoom = !!(mp && mp.isConnected && mp.currentRoom);
    if (!inRoom) { box.classList.remove('show'); box.innerHTML = ''; return; }
    const me = this.lobby?.identity?.nick || 'TÚ';
    const duoLvl = (nick) => {
      const prog = this.lobby?.duoProgress?.[String(nick || '').toLowerCase()];
      if (!prog) return 0;
      return this.lobby.duoLevelInfo(prog.points).level;
    };
    const myDuo = this.lobby?.profileExtra?.duo;
    const myLvl = myDuo ? duoLvl(myDuo.nick) : 0;
    const rows = [`<li class="self">${avatarChip(me, 'xs')}<span>${String(me).slice(0, 14)}</span>${myLvl ? `<em>DÚO ${myLvl}</em>` : '<b>TÚ</b>'}</li>`];
    const remotes = mp.remotePlayers ? [...mp.remotePlayers.values()] : [];
    for (const rp of remotes) {
      const name = rp.data?.username || 'Jugador';
      const lvl = duoLvl(name);
      rows.push(`<li>${avatarChip(name, 'xs')}<span>${String(name).slice(0, 14)}</span>${lvl ? `<em>DÚO ${lvl}</em>` : ''}</li>`);
    }
    box.innerHTML = `<div class="mpl-head">SALA · ${rows.length} ${rows.length === 1 ? 'JUGADOR' : 'JUGADORES'}</div><ul>${rows.join('')}</ul>`;
    box.classList.add('show');
  }

  // Música de tensión cuando quedan pocos jugadores en la sala
  updateFewPlayersTension(dt) {
    const mp = this.multiplayer;
    const inRoom = !!(mp && mp.isConnected && mp.currentRoom);
    const count = inRoom ? (mp.remotePlayers ? mp.remotePlayers.size + 1 : 1) : 0;
    const lonely = inRoom && count <= 2;
    // Estuviste con alguien y ya no queda nadie: último en pie
    if (inRoom && mp.remotePlayers && mp.remotePlayers.size > 1) this.mpHadOthers = true;
    if (inRoom && this.mpHadOthers && mp.remotePlayers && mp.remotePlayers.size === 0 && !this._lastStandingShown) {
      this._lastStandingShown = true;
      this.mpHadOthers = false;
      this.showLastStandingScreen();
      return;
    }
    const target = lonely ? 1 : 0;
    const wasActive = this.fewPlayersLevel > 0.05;
    this.fewPlayersLevel = (this.fewPlayersLevel || 0) + (target - (this.fewPlayersLevel || 0)) * Math.min(1, dt * 0.6);
    if (this.fewPlayersLevel < 0.02) this.fewPlayersLevel = 0;
    const active = this.fewPlayersLevel > 0.05;
    if (active && !wasActive) {
      this.depth3?.showToast('QUEDAN POCOS SUPERVIVIENTES: la tensión sube', 4800);
      this.music.setIntensity(Math.max(0.45, this.music.target || 0));
    }
    if (active) {
      this._tensionPingTimer = (this._tensionPingTimer || 0) - dt;
      if (this._tensionPingTimer <= 0) {
        this._tensionPingTimer = 5.5 + Math.random() * 3;
        this.music.stringStab();
      }
    } else this._tensionPingTimer = 0;
    const el = document.getElementById('few-players');
    if (el) {
      const show = active && this.state === 'playing';
      el.classList.toggle('show', show);
      if (show) el.innerHTML = `<b>${count}</b><small>SUPERVIVIENTE${count === 1 ? '' : 'S'} EN LA SALA</small>`;
    }
  }

  updatePlayerCompass() {
    const bar = document.getElementById('mp-compass');
    if (!bar) return;
    const mp = this.multiplayer;
    const inRoom = !!(mp && mp.isConnected && mp.currentRoom && mp.remotePlayers && mp.remotePlayers.size);
    bar.classList.toggle('show', inRoom);
    if (!inRoom) { if (bar.childElementCount) bar.innerHTML = ''; return; }
    const p = this.player.position;
    const camYaw = this.yaw;
    const players = [];
    for (const [, rp] of mp.remotePlayers) {
      if (!rp.mesh) continue;
      const dx = rp.mesh.position.x - p.x;
      const dz = rp.mesh.position.z - p.z;
      const dist = Math.hypot(dx, dz);
      // Ángulo relativo a hacia dónde mira la cámara
      let rel = Math.atan2(dx, dz) - (camYaw + Math.PI);
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      players.push({ name: rp.data?.username || 'Jugador', rel, dist });
    }
    if (!players.length) { bar.innerHTML = ''; return; }
    bar.innerHTML = players.map((pl) => `
      <div class="mp-chip">
        <span class="mp-arrow" style="transform: rotate(${(pl.rel * 180 / Math.PI).toFixed(1)}deg)">↑</span>
        <b>${String(pl.name).slice(0, 10)}</b>
        <small>${Math.round(pl.dist)} m</small>
      </div>`).join('');
  }

  // Infectados cercanos (para quien nos ve en vivo o nos observa tras caer)
  zombieSnapshot() {
    const out = [];
    const pp = this.player.position;
    const keys = Object.keys(ZOMBIE_TYPES);
    for (const z of this.zombies.zombies) {
      if (z.state === 'dead') continue;
      const p = z.model.position;
      const dx = p.x - pp.x; const dz = p.z - pp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 60 * 60) continue;
      out.push([d2, Math.max(0, keys.indexOf(z.type)), +p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1), +z.model.rotation.y.toFixed(2), z.id || null, +z.health.toFixed(1)]);
    }
    out.sort((a, b) => a[0] - b[0]);
    return out.slice(0, 36).map((a) => a.slice(1));
  }

  bindMultiplayerZombieSync() {
    const mp = this.multiplayer;
    if (!mp || !this.zombies || this._mpZombieSyncBound) return;
    this._mpZombieSyncBound = true;
    mp.getZombieSnapshot = () => this.zombieSnapshot();
    const pendingHits = new Map();
    this.zombies.onReplicaHit = (zombie, amount, info) => {
      if (!mp.currentRoom || mp.isRoomHost) return;
      const now = performance.now();
      const prev = pendingHits.get(zombie.id);
      if (prev && now - prev.at < 90) {
        prev.amount += amount;
        prev.head = prev.head || (info && info.zone === 'head');
        return;
      }
      pendingHits.set(zombie.id, { at: now, amount, head: info && info.zone === 'head' });
      setTimeout(() => {
        const p = pendingHits.get(zombie.id);
        pendingHits.delete(zombie.id);
        if (p) mp.sendZombieHit(zombie.id, p.amount, p.head);
      }, 90);
    };
    mp.on('zombie_hit', (hit) => {
      if (!mp.isRoomHost || !hit || !hit.id) return;
      const zombie = this.zombies.zombies.find((z) => z.id === hit.id);
      if (!zombie || zombie.state === 'dead') return;
      this.zombies.damage(zombie, Math.min(4000, Number(hit.amount) || 0), hit.head ? { zone: 'head', credit: false } : { zone: 'torso', credit: false });
    });
    mp.on('horde_state', (data) => {
      if (!data || mp.isRoomHost) return;
      this.zombies.hordeWave = Number(data.wave) || 0;
      this.zombies.hordeActive = !!data.active;
    });
    if (!this._mpHordeTimer) {
      this._mpHordeTimer = setInterval(() => {
        if (!mp.currentRoom || !mp.isRoomHost) return;
        const wave = this.zombies.hordeWave || 0;
        const active = !!this.zombies.hordeActive;
        if (wave === this._mpLastWave && active === this._mpLastWaveActive) return;
        this._mpLastWave = wave;
        this._mpLastWaveActive = active;
        mp.send({ type: 'horde_state', wave, active });
      }, 1000);
    }
    mp.on('room_role', (role) => {
      if (!mp.currentRoom) return;
      this.zombies.setNetworkAuthority(!!role.isHost);
    });
    mp.on('zombie_state', (snapshot) => {
      if (!mp.currentRoom || !Array.isArray(snapshot?.z)) return;
      const isHost = !!mp.isRoomHost;
      // Un anfitrión recién elegido recupera la última instantánea antes de simular.
      if (isHost && !(snapshot.seq > 0)) return;
      this.zombies.applyNetworkSnapshot(snapshot.z);
      if (isHost) this.zombies.setNetworkAuthority(true);
    });
    if (mp.currentRoom) {
      this.zombies.setNetworkAuthority(!!mp.isRoomHost);
      if (mp.lastZombieSnapshot && (!mp.isRoomHost || mp.lastZombieSnapshot.seq > 0)) {
        this.zombies.applyNetworkSnapshot(mp.lastZombieSnapshot.z);
        if (mp.isRoomHost) this.zombies.setNetworkAuthority(true);
      }
    }
  }

  updateDeathHud() {
    const el = document.getElementById('death-count');
    if (el) el.textContent = String(this.deathCount || 0);
  }

  showRespawnNotice() {
    const el = document.getElementById('respawn-notice');
    if (!el) return;
    el.innerHTML = `<b>HAS CAÍDO</b><small>Muertes: ${this.deathCount}</small><span>Volviendo a la Base Central…</span>`;
    el.classList.add('show');
    clearTimeout(this._respawnTimer);
    this._respawnTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  // Reaparecer en la Base Central sin perder el progreso de la partida
  respawnAtBase() {
    if (this.state === 'gameover' || this.state === 'victory') return;
    if (this.revive) this.revive.onSelfUp();
    const shelter = this.bases.shelters.find((s) => s.id === 'spawn') || { x: 0, z: 16 };
    this.player.reset();
    this.player.position.set(shelter.x, (shelter.y || 0) + 0.25, shelter.z + 2);
    this.player.group.position.copy(this.player.position);
    this.player.health = 100;
    this.player.stamina = 100;
    this.player.alive = true;
    this.yaw = Math.PI;
    this.pitch = 0.2;
    this.state = 'playing';
    if (this.input) this.input.enabled = true;
    this.hud.classList.add('active');
    this.screens.gameover.classList.remove('active');
    const notice = document.getElementById('respawn-notice');
    if (notice) notice.classList.remove('show');
    this.depth3?.showToast('Reapareciste en la Base Central. Muertes: ' + this.deathCount, 3200);
  }

  animate() {
    if (document.hidden) { this._rafId = 0; return; }
    this._rafId = requestAnimationFrame(() => this.animate());
    // Con la pantalla de inicio de sesión abierta el mundo 3D queda tapado: no se actualiza ni se dibuja (evita que el teclado y los toques vayan lentos)
    // En el arranque (login y selector de gráficos) el mundo no se actualiza ni se dibuja: antes se construían zonas y se dibujaba detrás del login
    if (this.state === 'boot') { this.clock.getDelta(); return; }
    if (this._authBlock && this.state !== 'playing') { this.clock.getDelta(); return; }
    const dt = Math.min(this.clock.getDelta(), 0.05);
    try {
      this.update(dt);
    } catch (error) {
      this.reportRuntimeError(error);
    }
    // Sin mundo generado (login y lobby) no hay nada que dibujar: se pinta el fondo una sola vez
    if (this.state === 'menu' && this.world && !this.world.generated) {
      this._menuBlank = true; // en el lobby no se dibuja nada en el lienzo principal (evita compilar shaders de golpe)
      this.updateFps(dt);
      return;
    }
    this._menuBlank = false;
    if (this.state === 'missions' || this.state === 'paused' || this.state === 'inventory' || this.state === 'map' || this.state === 'saves') {
      this.updateFps(dt);
      return;
    }
    if (this.state === 'menu' && document.querySelector('.panel-screen.active, #screen-profile2.active')) {
      this.updateFps(dt);
      return;
    }
    if (this.state === 'menu') {
      const nowMenu = performance.now();
      if (nowMenu - (this._menuRenderAt || 0) < 33) { this.updateFps(dt); return; }
      this._menuRenderAt = nowMenu;
    }
    try {
      if (!(this.reflections && this.reflections.render())) this.renderer.render(this.scene, this.camera);
    } catch (error) {
      this.reportRuntimeError(error);
      try { this.renderer.render(this.scene, this.camera); } catch (e2) { /* sin render */ }
    }
    this.updateFps(dt);
  }

  reportRuntimeError(error) {
    const msg = (error && (error.stack || error.message)) ? String(error.stack || error.message) : String(error);
    const key = msg.split('\n').slice(0, 2).join(' | ');
    this._errorCounts = this._errorCounts || new Map();
    const n = (this._errorCounts.get(key) || 0) + 1;
    this._errorCounts.set(key, n);
    if (n === 1) console.error('[CLONE XIT] Error en el bucle de juego:', error);
    const nowErr = performance.now();
    if (n > 1 && nowErr - (this._errPaintAt || 0) < 1000) return;
    this._errPaintAt = nowErr;
    let box = document.getElementById('runtime-error');
    if (!box) {
      box = document.createElement('div');
      box.id = 'runtime-error';
      box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;max-height:38vh;overflow:auto;background:rgba(40,8,8,0.92);color:#ffd6cf;border:1px solid #ff6b57;border-radius:8px;padding:10px 12px;font:11px/1.35 ui-monospace,monospace;pointer-events:auto';
      const text = document.createElement('div');
      text.id = 'runtime-error-text';
      text.style.cssText = 'white-space:pre-wrap';
      text.addEventListener('click', () => { box.style.display = 'none'; });
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.textContent = 'COPIAR ERROR';
      copy.style.cssText = 'margin-top:8px;padding:6px 12px;border-radius:6px;border:1px solid #ff6b57;background:#2a0f0c;color:#ffd6cf;font:700 11px system-ui,sans-serif';
      copy.addEventListener('click', async (e) => {
        e.stopPropagation();
        const t = document.getElementById('runtime-error-text')?.textContent || '';
        try { await navigator.clipboard.writeText(t); copy.textContent = 'COPIADO'; } catch (err) { window.prompt('Copia el error:', t); }
        setTimeout(() => { copy.textContent = 'COPIAR ERROR'; }, 1800);
      });
      box.append(text, copy);
      document.body.appendChild(box);
    }
    box.style.display = 'block';
    document.getElementById('runtime-error-text').textContent = 'ERROR (toca el texto para ocultar) x' + n + '\n' + msg.slice(0, 700);
  }

  applyPanelOpacity(value) {
    this.panelOpacity = Math.max(0.1, Math.min(1, value));
    const el = document.getElementById('fps-counter');
    if (el) {
      const a = this.panelOpacity;
      el.style.background = `rgba(8, 12, 16, ${a})`;
      el.style.borderColor = `rgba(255, 255, 255, ${0.1 + a * 0.12})`;
    }
    const slider = document.getElementById('pause-panel-opacity');
    if (slider) slider.value = String(Math.round(this.panelOpacity * 100));
    try { localStorage.setItem('deadHorizon.panelOpacity', String(this.panelOpacity)); } catch (error) { /* sin almacenamiento */ }
    if (typeof this.savePanelConfig === 'function') this.savePanelConfig();
  }

  savePanelConfig() {
    const el = document.getElementById('fps-counter');
    const data = {
      opacity: this.panelOpacity ?? 0.55,
      threshold: this.fpsThreshold ?? 20,
      min: el ? el.classList.contains('min') : false,
      x: el && el.style.left ? parseInt(el.style.left, 10) : null,
      y: el && el.style.top ? parseInt(el.style.top, 10) : null
    };
    try { localStorage.setItem('deadHorizon.fpsPanel', JSON.stringify(data)); } catch (error) { /* sin almacenamiento */ }
  }

  loadPanelConfig() {
    const el = document.getElementById('fps-counter');
    if (!el) return;
    let data = null;
    try { data = JSON.parse(localStorage.getItem('deadHorizon.fpsPanel') || 'null'); } catch (error) { data = null; }
    // v105: el contador de FPS arranca compacto y en la esquina, una sola vez
    try {
      if (!localStorage.getItem('cx.fpsCompact.v105')) {
        localStorage.setItem('cx.fpsCompact.v105', '1');
        data = Object.assign(data || {}, { min: true, x: null, y: null });
      }
    } catch (error) { /* sin almacenamiento */ }
    if (data) {
      if (typeof data.opacity === 'number') this.panelOpacity = data.opacity;
      if (typeof data.threshold === 'number') this.fpsThreshold = data.threshold;
      if (data.min) el.classList.add('min');
      if (typeof data.x === 'number' && typeof data.y === 'number') {
        const x = Math.max(4, Math.min(window.innerWidth - el.offsetWidth - 4, data.x));
        const y = Math.max(4, Math.min(window.innerHeight - el.offsetHeight - 4, data.y));
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        el.style.right = 'auto';
        el.style.bottom = 'auto';
      }
    }
    this.applyPanelOpacity(this.panelOpacity ?? 0.55);
    const thSlider = document.getElementById('pause-fps-threshold');
    if (thSlider) thSlider.value = String(this.fpsThreshold ?? 20);
  }

  setupFpsPanel() {
    const el = document.getElementById('fps-counter');
    if (!el) return;
    this.loadPanelConfig();
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      const rect = el.getBoundingClientRect();
      originX = rect.left;
      originY = rect.top;
      el.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
    });
    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      const x = Math.max(4, Math.min(window.innerWidth - el.offsetWidth - 4, originX + dx));
      const y = Math.max(4, Math.min(window.innerHeight - el.offsetHeight - 4, originY + dy));
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
    });
    const end = (e) => {
      if (!dragging) return;
      dragging = false;
      el.classList.remove('dragging');
      try { el.releasePointerCapture(e.pointerId); } catch (error) { /* ya liberado */ }
      if (!moved) el.classList.toggle('min');
      this.savePanelConfig();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('dblclick', () => el.classList.remove('min'));
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const step = e.deltaY > 0 ? -0.08 : 0.08;
      this.applyPanelOpacity(this.panelOpacity + step);
    }, { passive: false });
  }

  updateFps(dt) {
    const el = document.getElementById('fps-counter');
    if (!el) return;
    const playing = this.state === 'playing' || this.state === 'paused';
    el.classList.toggle('on', playing);
    const liveEl = document.getElementById('perf-live');
    if (liveEl) liveEl.hidden = !playing;
    if (!playing) return;
    this._fpsTime = (this._fpsTime || 0) + dt;
    this._fpsFrames = (this._fpsFrames || 0) + 1;
    if (this._fpsTime >= 0.5) {
      const fps = Math.round(this._fpsFrames / this._fpsTime);
      const b = el.querySelector('b');
      if (b) b.textContent = String(fps);
      // Indicador de rendimiento en vivo
      const live = document.getElementById('perf-live');
      if (live) {
        const fpsEl = document.getElementById('plv-fps');
        const msEl = document.getElementById('plv-ms');
        if (fpsEl) fpsEl.textContent = String(fps);
        if (msEl) msEl.textContent = fps > 0 ? (1000 / fps).toFixed(1) : '--';
        live.classList.toggle('warn', fps < 45 && fps >= 25);
        live.classList.toggle('bad', fps < 25);
        const totalFx = 13;
        const offFx = this.perfLite ? Object.values(this.perfLite.state || {}).filter((v) => !v).length : 0;
        const effEl = document.getElementById('plv-effects');
        if (effEl) effEl.textContent = offFx ? `${totalFx - offFx}/${totalFx} ON · ${offFx} OFF` : `${totalFx}/${totalFx} ON`;

        // CPU estimada: carga del hilo principal segun el presupuesto de 16.7 ms por fotograma
        const cpuEl = document.getElementById('plv-cpu');
        if (cpuEl) {
          const frameMs = fps > 0 ? 1000 / fps : 0;
          const cpuEst = Math.max(0, Math.min(100, Math.round((frameMs / 16.67) * 100)));
          this._cpuHistory = this._cpuHistory || [];
          this._cpuHistory.push(cpuEst);
          if (this._cpuHistory.length > 8) this._cpuHistory.shift();
          const avgCpu = Math.round(this._cpuHistory.reduce((a, b) => a + b, 0) / this._cpuHistory.length);
          cpuEl.textContent = `${avgCpu}%`;
          cpuEl.style.color = avgCpu > 90 ? '#ff4d5e' : (avgCpu > 65 ? '#ffb020' : '#c7ff3d');
        }

        // Memoria RAM del juego (heap de JavaScript)
        const ramEl = document.getElementById('plv-ram');
        if (ramEl) {
          const mem = performance.memory;
          if (mem && mem.usedJSHeapSize) {
            const usedMb = mem.usedJSHeapSize / 1048576;
            const limitMb = mem.jsHeapSizeLimit ? mem.jsHeapSizeLimit / 1048576 : null;
            ramEl.textContent = limitMb ? `${Math.round(usedMb)}/${Math.round(limitMb)} MB` : `${Math.round(usedMb)} MB`;
            const pct = limitMb ? usedMb / limitMb : 0;
            ramEl.style.color = pct > 0.85 ? '#ff4d5e' : (pct > 0.6 ? '#ffb020' : '#c7ff3d');
          } else {
            ramEl.textContent = 'n/d';
          }
        }
      }
      // ===== Peso de escena (solo diagnóstico) + resolución dinámica =====
      if (document.body.classList.contains('diagnostic-mode')) {
        const info = this.renderer && this.renderer.info ? this.renderer.info.render : null;
        const calls = info ? info.calls : 0;
        const tris = info ? info.triangles : 0;
        const zc = this.zombies && this.zombies.zombies ? this.zombies.zombies.length : 0;
        const cells = this.urban && this.urban.cells ? this.urban.cells.size : 0;
        const weight = Math.round(calls * 1.2 + tris / 18000 + zc * 3 + cells * 6);
        if (!this._plwEls) {
          this._plwEls = {
            calls: document.getElementById('plw-calls'), tris: document.getElementById('plw-tris'),
            zombies: document.getElementById('plw-zombies'), cells: document.getElementById('plw-cells'),
            level: document.getElementById('plw-level')
          };
        }
        const setW = (elW, v) => { if (elW && elW.textContent !== v) elW.textContent = v; };
        setW(this._plwEls.calls, String(calls));
        setW(this._plwEls.tris, tris >= 1000 ? Math.round(tris / 1000) + 'k' : String(tris));
        setW(this._plwEls.zombies, String(zc));
        setW(this._plwEls.cells, String(cells));
        if (this._plwEls.level) {
          const lvl = weight > 900 ? 'PESADO' : weight > 500 ? 'MEDIO' : 'LIGERO';
          setW(this._plwEls.level, lvl + ' · ' + weight);
          this._plwEls.level.style.color = weight > 900 ? '#ff4d5e' : weight > 500 ? '#ffb020' : '#c7ff3d';
        }
      }
      // Resolución dinámica: escala sobre la resolución elegida en Ajustes
      // (graphicsRatio), baja si FPS < 30 dos lecturas seguidas y recupera
      // sobre 52. Al apagarla se restaura la resolución de Ajustes.
      if (this.renderer && this.graphicsRatio) {
        this._dynScale = this._dynScale == null ? 1 : this._dynScale;
        if (this.dynamicResolution === false) {
          this._dynLow = 0;
          if (this._dynScale !== 1) {
            this._dynScale = 1;
            this.renderer.setPixelRatio(this.graphicsRatio);
          }
        } else {
          if (fps < 30) {
            this._dynLow = (this._dynLow || 0) + 1;
            if (this._dynLow >= 2 && this._dynScale > 0.62) {
              this._dynScale = Math.max(0.6, this._dynScale - 0.1);
              this._dynLow = 0;
            }
          } else {
            this._dynLow = 0;
            if (fps > 52 && this._dynScale < 1) this._dynScale = Math.min(1, this._dynScale + 0.05);
          }
          const target = Math.max(0.4, this.graphicsRatio * this._dynScale);
          if (Math.abs(this.renderer.getPixelRatio() - target) > 0.01) this.renderer.setPixelRatio(target);
        }
      }
      el.classList.toggle('warn', fps < 45 && fps >= 25);
      el.classList.toggle('bad', fps < 25);
      const th = this.fpsThreshold ?? 20;
      el.classList.toggle('crit', fps < th);

      // Autoocultado del indicador de rendimiento
      if (liveEl) {
        const mode = this.perfLiveAutoHide || 'off';
        if (mode === 'off') {
          liveEl.classList.remove('autohidden');
          liveEl.classList.add('showing');
        } else if (fps < 45) {
          // Reaparece siempre que el rendimiento baje
          this._plvHideAt = 0;
          liveEl.classList.remove('autohidden');
          liveEl.classList.add('showing');
        } else if (mode === 'smooth') {
          liveEl.classList.add('autohidden');
          liveEl.classList.remove('showing');
        } else if (mode === 'timer') {
          if (!this._plvHideAt) this._plvHideAt = performance.now() + 8000;
          if (performance.now() > this._plvHideAt) {
            liveEl.classList.add('autohidden');
            liveEl.classList.remove('showing');
          } else {
            liveEl.classList.remove('autohidden');
          }
        }
      }
      this.updateFpsAlert(fps);
      this._fpsHistory = this._fpsHistory || [];
      this._fpsHistory.push(fps);
      if (this._fpsHistory.length > 60) this._fpsHistory.shift();
      const mem = performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null;
      this._memHistory = this._memHistory || [];
      if (mem !== null) {
        this._memHistory.push(mem);
        if (this._memHistory.length > 60) this._memHistory.shift();
        const label = document.getElementById('fps-mem');
        if (label) label.textContent = `MEM ${Math.round(mem)} MB`;
      } else {
        const label = document.getElementById('fps-mem');
        if (label) label.textContent = 'MEM n/d';
      }
      this.drawFpsGraph(fps);
      this._fpsTime = 0;
      this._fpsFrames = 0;
    }
  }

  updateFpsAlert(fps) {
    const alert = document.getElementById('fps-alert');
    if (!alert) return;
    const th = this.fpsThreshold ?? 20;
    const recover = th + 7;
    if (fps < th) {
      this._lowFps = (this._lowFps || 0) + 1;
      this._goodFps = 0;
    } else if (fps > recover) {
      this._goodFps = (this._goodFps || 0) + 1;
      this._lowFps = 0;
    }
    if ((this._lowFps || 0) >= 2) alert.classList.add('on');
    const critical = fps < 10;
    alert.classList.toggle('crit', critical);
    const title = alert.querySelector('b');
    if (title) title.textContent = critical ? '▲ RENDIMIENTO CRÍTICO' : '▲ RENDIMIENTO BAJO';
    if ((this._goodFps || 0) >= 3) alert.classList.remove('on');
    const txt = document.getElementById('fps-alert-text');
    if (txt && fps < th) txt.textContent = fps < 10 ? `${fps} FPS · cierre apps o baja a calidad Baja` : `${fps} FPS · umbral ${th} · baja la calidad en Pausa`;
  }

  drawFpsGraph(current) {
    const canvas = document.getElementById('fps-graph');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const hist = this._fpsHistory || [];
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(10, 16, 20, 0.55)';
    ctx.fillRect(0, 0, w, h);
    const max = 70;
    const toY = (v) => h - Math.min(1, v / max) * (h - 4) - 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    for (const target of [30, 60]) {
      const y = toY(target);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    const mem = this._memHistory || [];
    if (mem.length >= 2) {
      const memMax = Math.max(128, ...mem) * 1.1;
      ctx.beginPath();
      mem.forEach((v, i) => {
        const x = (i + 59 - (mem.length - 1)) * (w / 59);
        const y = h - Math.min(1, v / memMax) * (h - 4) - 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#5aa9e6';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    if (hist.length < 2) return;
    const stepX = w / 59;
    const offset = 59 - (hist.length - 1);
    const colorFor = (v) => v < 25 ? '#ff5a46' : v < 45 ? '#ffd453' : '#5ee08a';
    ctx.lineWidth = 1.8;
    for (let i = 1; i < hist.length; i++) {
      const x0 = (i - 1 + offset) * stepX;
      const x1 = (i + offset) * stepX;
      const y0 = toY(hist[i - 1]);
      const y1 = toY(hist[i]);
      ctx.strokeStyle = colorFor((hist[i - 1] + hist[i]) / 2);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      if (hist[i] < 25) {
        ctx.fillStyle = 'rgba(255, 90, 70, 0.22)';
        ctx.fillRect(x0, 0, stepX, h);
      }
    }
    const color = colorFor(current);
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo((0 + offset) * stepX, h);
    hist.forEach((v, i) => ctx.lineTo((i + offset) * stepX, toY(v)));
    ctx.lineTo((hist.length - 1 + offset) * stepX, h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc((hist.length - 1 + offset) * stepX, toY(hist[hist.length - 1]), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

const startDeadHorizon = () => {
  if (window.__cloneXit) return;
  try {
    window.__cloneXit = new DeadHorizon();
  } catch (error) {
    console.error(error);
    const isTestHost = location.hostname.indexOf('dead-horizon-web-test') === 0;
    // v240 solo pruebas: si el contexto no nacio (pestana vieja/GPU software),
    // reintentar con lienzo nuevo tras dejar que el navegador libere el viejo.
    if (isTestHost && window.__dhWebglFailed && (window.__dhWebglRetries || 0) < 2) {
      window.__dhWebglRetries = (window.__dhWebglRetries || 0) + 1;
      window.__dhWebglFailed = false;
      const label = document.getElementById('boot-label');
      if (label) label.textContent = 'Recuperando WebGL…';
      const old = document.getElementById('game-canvas');
      if (old) { const fresh = old.cloneNode(false); old.replaceWith(fresh); }
      setTimeout(startDeadHorizon, 900);
      return;
    }
    if (isTestHost) {
      // Fallback sin 3D: lobby visible y usable para reintentar, sin pantalla
      // negra ni error bloqueante; la version queda visible arriba.
      const boot = document.getElementById('screen-boot');
      if (boot) boot.classList.remove('active');
      const menu = document.getElementById('screen-menu');
      if (menu) menu.classList.add('active');
      const fb = document.getElementById('lobby-fallback');
      if (fb) {
        fb.hidden = false;
        fb.textContent = 'Vista 3D no disponible en este navegador. Cierra otras pestanas del juego y reintenta.';
        if (!document.getElementById('dh-webgl-retry')) {
          const btn = document.createElement('button');
          btn.id = 'dh-webgl-retry'; btn.type = 'button'; btn.textContent = 'REINTENTAR';
          btn.addEventListener('click', () => location.reload());
          fb.appendChild(btn);
        }
      }
      const cv = document.getElementById('lobby-preview');
      if (cv) cv.style.display = 'none';
      // v241: sin esto el overlay de carga nunca se quitaba en el fallback
      // (loading-screen esperaba __cloneXit) y tapaba lobby y SALTAR.
      window.__dhLobbyFallback = true;
      try { if (window.DHLoading) window.DHLoading.hide(0); } catch (_) {}
      const ld = document.getElementById('dh-loading');
      if (ld) { ld.classList.add('out'); setTimeout(() => { ld.style.display = 'none'; }, 750); }
      document.body.classList.add('dh-ready');
      return;
    }
    const label = document.getElementById('boot-label');
    if (label) label.textContent = 'Error al iniciar WebGL. Revisa la consola.';
  }
};

// El cargador de la landing puede importar este módulo después de DOMContentLoaded.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startDeadHorizon, { once: true });
} else {
  // Dejar pintar la pantalla de carga antes del constructor pesado.
  requestAnimationFrame(() => setTimeout(startDeadHorizon, 0));
}
