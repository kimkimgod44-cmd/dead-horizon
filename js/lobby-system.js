import { xpFromStats, levelFromXp } from './xp-table.mjs';
import { RANK_STEPS, RP_START, rankFromRp, applyDelta } from './rank-system.mjs';
import { SerialTaskQueue } from './serial-task-queue.mjs';
import { accountScope } from './account-scope.js';
import { ID_ALPHABET, ID_ANY_RE } from './player-id.mjs';
import { createSessionGuard } from './session-scope-guard.mjs';
import { getApiBase } from './api-config.js';
import { setWalletCoins, getRewardWallet } from './reward-wallet.mjs';
import { getShopState, getShopCatalog, buyShopItem, equipShopBanner, claimDailyShopCoins } from './shop-api.mjs';
import { claimMatchReward, claimRunDeath, claimRunCompletion } from './match-reward-guard.mjs';
import { normalizeStats } from './stats-normalizer.mjs';
import { createMatchLedger, mergeMatchLedgers, aggregateMatchLedger } from './match-ledger.mjs';
import { normalizeLeaderboardSubmission, isBetterLeaderboardSubmission, sameLeaderboardSubmission } from './global-leaderboard.mjs';
// CLONE XIT - Lobby: identidad única, perfil, amigos, estadísticas, rango, armas, ajustes y sala
import { WEAPONS, CHARACTERS } from './config.js';
import { LobbyPreview } from './lobby-preview.js';
import { MELEE_WEAPONS } from './melee.js';
import { NetUI } from './net-ui.js';
import { ITEMS } from './items.js';
import { openWeaponPreview, mountWeaponViewer } from './weapon-preview.js';
import { OPTICS } from './sights.js';
import { weaponKind, killsForLevel, levelFromKills, levelBonus, MAX_WEAPON_LEVEL } from './weapons.js';
import { AVATARS, getAvatarId, setAvatarId, paintAvatar, fillChatLine, isVerified, verifiedBadge, isDeveloper, developerBadge, badgeChoice, syncVerified, syncBadgeFromServer, avatarChip, setSelfNames } from './avatars.js';

const K_IDENTITY = 'cloneXit.identity.v1';
const K_STATS = 'cloneXit.stats.v1';
const K_RANK_PTS = 'cloneXit.rankPts.v1';
const K_STATS_UPDATED = 'cloneXit.statsUpdatedAt.v1';
const K_MATCH_LEDGER = 'cloneXit.matchLedger.v1';
const K_WEAPONS = 'cloneXit.weaponsSeen.v1';
const K_ARMORY = 'cloneXit.armory.v1';
const STARTER_WEAPONS = ['m1911', 'ar_15', 'm870'];
const K_FRIENDS = 'cloneXit.friends.v1';
const K_LEADER = 'cloneXit.leaderboard.v2';
const K_GLOBAL_LEADER_PENDING = 'cloneXit.globalLeaderboardPending.v1';
const K_SQUAD_LEADER = 'cloneXit.squadLeader.v1';
const K_STREAKS = 'cloneXit.streaks.v1';
const K_ACH = 'cloneXit.achievements.v1';
const K_PEERS = 'cloneXit.peerAchievements.v1';
const K_EXTRA = 'cloneXit.profileExtra.v1';
const K_DUO = 'cloneXit.duoProgress.v1';
const DUO_LEVELS = [0, 100, 250, 500, 900, 1500]; // puntos para cada nivel (6 en total)
const BANNERS = [
  { id: 'default', name: 'Ceniza', css: 'linear-gradient(120deg,#2b3330,#4d5a4f)' },
  { id: 'blood', name: 'Sangre', css: 'linear-gradient(120deg,#3a0f0f,#8a2b1e)' },
  { id: 'toxic', name: 'Tóxico', css: 'linear-gradient(120deg,#10240f,#3f7a2e)', img: 'assets/pins/62f0f4049e8541b89cb4fca127b2c4cc.webp' },
  { id: 'night', name: 'Noche', css: 'linear-gradient(120deg,#0d1622,#24405e)' },
  { id: 'rust', name: 'Óxido', css: 'linear-gradient(120deg,#2a1b12,#a05a2c)' },
  { id: 'ice', name: 'Escarcha', css: 'linear-gradient(120deg,#0b2232,#6fa9d8)', img: 'assets/pins/6854cbb93e60d58277a69cbfc9b0ddf8.webp' },
  { id: 'img01', name: 'Pulso Animado', css: 'linear-gradient(120deg,#071a1b,#146b70,#a0d7c8)', img: 'assets/banners/img01.webp' },
  { id: 'img02', name: 'Horizonte 02', css: 'linear-gradient(120deg,#10233b,#3b6b9c,#b8d8e8)', img: 'assets/banners/img02.jpg' },
  { id: 'img03', name: 'Horizonte 03', css: 'linear-gradient(120deg,#26100e,#9b3e27,#e6a16d)', img: 'assets/banners/img03.jpg' },
  { id: 'img04', name: 'Horizonte 04', css: 'linear-gradient(120deg,#101d18,#365d47,#91b08a)', img: 'assets/banners/img04.jpg' },
  { id: 'img05', name: 'Horizonte 05', css: 'linear-gradient(120deg,#161c28,#536277,#c4d0d9)', img: 'assets/banners/img05.jpg' },
  { id: 'img06', name: 'Animado Épico', css: 'linear-gradient(120deg,#101746,#315db4,#a4a4ed)', img: 'assets/banners/img06.webp' },
  { id: 'img07', name: 'Panorámico 07', css: 'linear-gradient(120deg,#24190d,#94612c,#e5c17c)', img: 'assets/banners/img07.jpg' },
  { id: 'img08', name: 'Horizonte 08', css: 'linear-gradient(120deg,#101b24,#3e6073,#a7c6d2)', img: 'assets/banners/img08.jpg' },
  { id: 'img09', name: 'Horizonte 09', css: 'linear-gradient(120deg,#200d13,#872334,#d76d6c)', img: 'assets/banners/img09.jpg' },
  { id: 'img10', name: 'Panorámico 10', css: 'linear-gradient(120deg,#0c1833,#2764a0,#9cc6e4)', img: 'assets/banners/img10.jpg' },
  { id: 'img11', name: 'Animado 11', css: 'linear-gradient(120deg,#1c102d,#653d83,#c5a1d9)', img: 'assets/banners/img11.webp' },
  { id: 'img12', name: 'Panorámico 12', css: 'linear-gradient(120deg,#121a1b,#465451,#a9b7ae)', img: 'assets/banners/img12.jpg' },
  { id: 'img13', name: 'Animado 13', css: 'linear-gradient(120deg,#082431,#0f7c91,#85d6d6)', img: 'assets/banners/img13.webp' },
  { id: 'img14', name: 'Panorámico 14', css: 'linear-gradient(120deg,#24170f,#775033,#d2aa75)', img: 'assets/banners/img14.jpg' },
  { id: 'img15', name: 'Horizonte 15', css: 'linear-gradient(120deg,#1a2114,#63713a,#b8b58a)', img: 'assets/banners/img15.jpg' },
  { id: 'img16', name: 'Animado 16', css: 'linear-gradient(120deg,#1b1334,#674caa,#b9a6ed)', img: 'assets/banners/img16.webp' },
  { id: 'img17', name: 'Horizonte 17', css: 'linear-gradient(120deg,#17191e,#5e6269,#c7cbd0)', img: 'assets/banners/img17.jpg' },
  { id: 'img18', name: 'Animado 18', css: 'linear-gradient(120deg,#0a1d35,#2e5f91,#94c6e5)', img: 'assets/banners/img18.webp' },
  { id: 'img19', name: 'Horizonte 19', css: 'linear-gradient(120deg,#1c1010,#76322a,#d18a66)', img: 'assets/banners/img19.jpg' },
  { id: 'img20', name: 'Ojo Carmesí', css: 'linear-gradient(120deg,#120a12,#9e1b32,#d74b50)', img: 'assets/banners/043173c99049c4001f6eeb2d59ff7bb7.webp' },
  { id: 'img21', name: 'Cielo Ártico', css: 'linear-gradient(120deg,#d9f0ff,#6fa9d8,#183b64)', img: 'assets/banners/096ce6773d3cd152bf89579fef0f1e31.webp' },
  { id: 'img22', name: 'Corte Escarlata', css: 'linear-gradient(120deg,#170a12,#8f1025,#f05b5b)', img: 'assets/banners/16183a4c0d460702a8fe20815e673602.webp' },
  { id: 'img23', name: 'Mirada Rosa', css: 'linear-gradient(120deg,#f6c6e8,#a34f91,#3b1a48)', img: 'assets/banners/18303ddb424b4be3dc1ee46bdfc052ae.webp' },
  { id: 'img24', name: 'Manga Doble', css: 'linear-gradient(120deg,#120d1b,#a64d9a,#f0d5ef)', img: 'assets/banners/3725393b5d7e6d6bfccbf1f2a0eef82e.webp' },
  { id: 'img25', name: 'Ojos de Neón', css: 'linear-gradient(120deg,#251044,#a75bd4,#f4a8df)', img: 'assets/banners/4a6b1b0660c069ac8a4197bd4e2f55fe.webp' },
  { id: 'img26', name: 'Sombra del Cuervo', css: 'linear-gradient(120deg,#090d0e,#24312c,#5e252b)', img: 'assets/banners/71d2b62a980bd82ef377c4a7eb94d213.webp' },
  { id: 'img27', name: 'Espada Silenciosa', css: 'linear-gradient(120deg,#090a10,#25232b,#69252d)', img: 'assets/banners/7cba4998eeb298609e66e08f5aef35d6.webp' },
  { id: 'img28', name: 'Ojo Rojo', css: 'linear-gradient(120deg,#111018,#5b1822,#d14a50)', img: 'assets/banners/91ccfe69e28806ea4c2921019deb8e5e.webp' },
  { id: 'img29', name: 'Aurora Azul', css: 'linear-gradient(120deg,#071b38,#1463a0,#8ac8ee)', img: 'assets/banners/b7c0461aa54e43b828555d808c7ce908.webp' },
  { id: 'img30', name: 'Ciudad Helada', css: 'linear-gradient(120deg,#071a2a,#12618c,#a9e6f5)', img: 'assets/banners/c150321cd8c27063d79a40d8b020aee6.webp' },
  { id: 'img31', name: 'Gatos Nocturnos', css: 'linear-gradient(120deg,#d5eaff,#8cb8d7,#355b83)', img: 'assets/banners/d3fd6235343053cd6cc8d76806f0f698.webp' },
  { id: 'img32', name: 'Bosque Glacial', css: 'linear-gradient(120deg,#0b2232,#174f6c,#83b8c5)', img: 'assets/banners/dd2e2e46c87549f1de41f022d674bc20.webp' },
  { id: 'img33', name: 'Ecos de Acero', css: 'linear-gradient(120deg,#101216,#555a60,#d5d7d9)', img: 'assets/banners/f595688479cf14043641680a32aacb66.webp' },
  { id: 'img34', name: 'Noche Sumergida', css: 'linear-gradient(120deg,#080b12,#202c38,#59646b)', img: 'assets/pins/04186fe77ac17ee679e4408b4db207ef.webp' },
  { id: 'img35', name: 'Pulso Carmesí', css: 'linear-gradient(120deg,#16080b,#7c111d,#ed4b48)', img: 'assets/pins/0e24347a50e8f89a1b9a165b867edc72.webp' },
  { id: 'img36', name: 'Sombra Carmesí', css: 'linear-gradient(120deg,#090b11,#3a111a,#9c2734)', img: 'assets/pins/15ce58fe2936da9697804865893b75f5.webp' },
  { id: 'img37', name: 'Llama Azul', css: 'linear-gradient(120deg,#061a48,#0875c4,#78d7ff)', img: 'assets/pins/188fb711bfdfec8b7b924ee7b6943da8.webp' },
  { id: 'img38', name: 'Cuervo de Ceniza', css: 'linear-gradient(120deg,#090a0d,#292b31,#aeb4bd)', img: 'assets/pins/272e0fdb1a64de9493fe71bdb78837bf.webp' },
  { id: 'img39', name: 'Niebla Monocroma', css: 'linear-gradient(120deg,#090a0c,#555a62,#d0d2d4)', img: 'assets/pins/2e57cbe5353f6731a8debf3f958e07c2.webp' },
  { id: 'img40', name: 'Horizonte en Llamas', css: 'linear-gradient(120deg,#26110a,#a33d17,#ffc15b)', img: 'assets/pins/39a623a20b97d94188c6c4540fe14ecd.webp' },
  { id: 'img41', name: 'Energía Azul', css: 'linear-gradient(120deg,#031b44,#075ec4,#83efff)', img: 'assets/pins/61963e49454608599dad68759d4ead84.webp' }
];
export const PROFILE_BANNERS = BANNERS;

// Logros por rachas largas de victorias
const STREAK_ACHIEVEMENTS = [
  { id: 'streak3', need: 3, name: 'En racha', desc: 'Gana 3 partidas seguidas', icon: '▲',
    reward: { ammo_pistol: 40, bandage: 2, scrap: 10 } },
  { id: 'streak5', need: 5, name: 'Imparable', desc: 'Gana 5 partidas seguidas', icon: '▲',
    reward: { ammo_rifle: 60, medkit: 1, electronics: 6, cloth: 8 } },
  { id: 'streak10', need: 10, name: 'Leyenda urbana', desc: 'Gana 10 partidas seguidas', icon: '☠',
    reward: { ammo_rifle: 120, ammo_shotgun: 30, medkit: 2, scrap: 30, fuel_can: 1 } },
  { id: 'streak25', need: 25, name: 'Intocable', desc: 'Gana 25 partidas seguidas', icon: '★',
    reward: { ammo_rifle: 200, ammo_pistol: 150, ammo_shotgun: 60, medkit: 4, vest_tactical: 1, backpack_expedition: 1 } }
];
const K_MODE = 'deadHorizon.gameMode.v1';
const K_SHOWFPS = 'cloneXit.showFps';

const NICK_RE = /^[A-Za-z0-9_.-]{3,16}$/;
const NAME_RE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ._-]{2,19}$/;
const RESERVED = ['admin', 'administrador', 'moderador', 'mod', 'soporte', 'sistema', 'system', 'clonexit', 'clone_xit', 'server', 'servidor', 'null', 'undefined', 'user'];

export const RANKS = RANK_STEPS;

const CLASS_ICON = { Pistola: '⚔', Subfusil: '⚔', Fusil: '⚔', Escopeta: '⚔', Francotirador: '◎', Ametralladora: '●', 'Cuerpo a cuerpo': '●' };

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* sin datos */ }
  return fallback;
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
}
function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min ${s} s`;
}
function generateId() {
  const bytes = new Uint8Array(8);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  const chars = Array.from(bytes, (b) => ID_ALPHABET[b % ID_ALPHABET.length]).join('');
  return `CX-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

export class LobbySystem {
  constructor(game) {
    this.game = game;
    this._serverShopState = null;
    this._serverShopToken = null;
    this._serverShopStatePromise = null;
    this._statsSaveQueue = new SerialTaskQueue();
    this._globalLeaderboardSyncPromises = new Map();
    this.mode = localStorage.getItem(K_MODE) || 'solo';
    this.apiBase = getApiBase();
    this.identity = this._loadIdentity();
    this.stats = this._loadStats();
    this._matchLedgerScope = accountScope();
    this._statsMemoryScope = this._matchLedgerScope;
    this.matchLedger = this._loadMatchLedger();
    this._bindStatsPersistence();
    this.weaponsSeen = readJSON(K_WEAPONS, {});
    this.armory = readJSON(K_ARMORY, { owned: {} }) || { owned: {} };
    if (!this.armory.owned) this.armory.owned = {};
    // La lista de amistades nunca se hidrata desde localStorage: el servidor es la fuente de verdad.
    this.friends = [];
    this.incomingRequests = [];
    this.outgoingRequests = [];
    this._friendsTab = 'amigos';
    this._friendsSyncedOnce = false;
    try { localStorage.removeItem(K_FRIENDS); } catch (_) {}
    this._searchCache = new Map();
    this.leaderboard = this._loadLeaderboard();
    this.streaks = readJSON(K_STREAKS, []) || [];
    this.achievements = readJSON(K_ACH, {}) || {};
    this.peerAchievements = readJSON(K_PEERS, {}) || {};
    this.profileExtra = readJSON(K_EXTRA, {}) || { banner: 'default', bio: '', duo: null };
    this.duoProgress = readJSON(K_DUO, {}) || {};
    this._cloudLoadExtra();
    setTimeout(() => this.syncFriends(), 2500);
    setInterval(() => { if (!document.hidden && !this._inMatch()) this.syncFriends(); }, 25000);
    this.syncStreaksCloud();
    this.syncStatsCloud();
    window.addEventListener('online', () => { this.syncStatsCloud(); this._syncGlobalLeaderboardPending(); });
    setTimeout(() => this._syncGlobalLeaderboardPending(), 2800);
    const mp0 = this._mp && this._mp();
    if (mp0 && !this._peerBound) {
      mp0.on('player_joined', (msg) => {
        const u = msg.player?.username;
        if (u && this.friends.some((f) => f.nick && f.nick.toLowerCase() === u.toLowerCase())) {
          this.game.depth3?.showToast(`● ¡Tu amigo ${u} se ha conectado!`, 4500);
          if (this.game.audio?.noiseBurst) this.game.audio.noiseBurst(0.12, 1200, 1.8, 0.15);
        }
      });
      this._peerBound = true;
      mp0.on('presence', (msg) => {
        if (msg.online && msg.nick && this.friends.some((f) => f.nick && f.nick.toLowerCase() === String(msg.nick).toLowerCase())) {
          this.game.depth3?.showToast('● ' + msg.nick + ' se conectó a Dead Horizon', 4000);
        }
        this._paintPresence?.();
      });
      mp0.on('peer_achievements', (msg) => this.receiveAchievements(msg));
      mp0.on('duo_invite_error', (msg) => {
        const pending = this.pendingDuoInvite;
        const pendingCurrent = pending && pending.token === this._token() && pending.scope === accountScope();
        if (pendingCurrent && pending.accepting) {
          pending.accepting = false;
          clearTimeout(this._duoAcceptTimer);
          this._duoAcceptTimer = null;
          if (/venció|no existe/i.test(String(msg.error || ''))) this.pendingDuoInvite = null;
          this.renderDuo();
        } else {
          const last = this._lastDuoInvite;
          if (last && last.token === this._token() && last.scope === accountScope()) this._lastDuoInvite = null;
        }
        this.game.depth3?.showToast(msg.error || 'No se pudo enviar la invitación.', 4000);
      });
      mp0.on('duo_invite_sent', (msg) => {
        const last = this._lastDuoInvite;
        if (!last || last.token !== this._token() || last.scope !== accountScope() ||
            Date.now() - last.at > 60_000 ||
            String(last.nick).toLowerCase() !== String(msg.to || '').toLowerCase()) return;
        this.game.depth3?.showToast(`Invitación de dúo enviada a ${msg.to || 'tu amigo'}.`, 3400);
      });
      mp0.on('duo_invite_accepted', (msg) => {
        const pending = this.pendingDuoInvite;
        if (!pending || pending.token !== this._token() || pending.scope !== accountScope() ||
            !pending.accepting ||
            String(pending.from).toLowerCase() !== String(msg.from || '').toLowerCase()) return;
        clearTimeout(this._duoAcceptTimer);
        this._duoAcceptTimer = null;
        this.profileExtra.duo = { nick: msg.from, id: null, since: Date.now() };
        this.duoData(msg.from);
        writeJSON(K_EXTRA, this.profileExtra); this._cloudSaveExtra();
        this.saveDuoProgress();
        this.pendingDuoInvite = null;
        this.renderDuo();
        this.game.depth3?.showToast(`DÚO DINÁMICO FORMADO CON ${msg.from}.`, 4000);
      });
      mp0.on('duo_invite', (msg) => {
        if (msg.accepted) {
          const last = this._lastDuoInvite;
          if (!last || last.token !== this._token() || last.scope !== accountScope() ||
              Date.now() - last.at > 60_000 ||
              String(last.nick).toLowerCase() !== String(msg.from || '').toLowerCase()) return;
          this._lastDuoInvite = null;
          this.profileExtra.duo = { nick: msg.from, id: null, since: Date.now() };
          this.duoData(msg.from);
          writeJSON(K_EXTRA, this.profileExtra); this._cloudSaveExtra();
          this.saveDuoProgress();
          this.renderDuo();
          this.game.depth3?.showToast(`${msg.from} aceptó tu invitación de dúo.`, 4000);
          return;
        }
        this.receiveDuoInvite(msg);
      });
    }
    document.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-claim]');
      if (btn) this.claimAchievement(btn.dataset.claim);
      const cmp = e.target.closest?.('[data-compare]');
      if (cmp) this.renderComparison(cmp.dataset.compare);
      const ban = e.target.closest?.('[data-banner]');
      if (ban) {
        this.profileExtra.banner = ban.dataset.banner;
        writeJSON(K_EXTRA, this.profileExtra); this._cloudSaveExtra();
        this.renderProfileExtra();
      }
    });
    this.activeRoom = null;
    window.addEventListener('pagehide', () => this.saveDuoProgress());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.saveDuoProgress();
    });
    this._wpFilter = 'Todas';
    this._tickTimer = 0;

    this._patchShowScreen();
    this._bindEvents();
    this.net = new NetUI(game, this);
    if (game.multiplayer) this.net.attach(game.multiplayer);
    this._bindSettings();
    this.renderLobby();
    this.renderSettingsAccount();
    // El contador solo se muestra cuando el usuario lo activa como diagnóstico.
    this.applyShowFps(localStorage.getItem(K_SHOWFPS) === '1');
    this._renderModeState();
    try {
      this.preview = new LobbyPreview(game, document.getElementById('lobby-preview'), document.getElementById('lobby-fallback'));
    } catch (error) {
      console.warn('Vista previa 3D no disponible:', error);
      const fb = document.getElementById('lobby-fallback');
      if (fb) fb.hidden = false;
    }
    setTimeout(() => this.verifyPending(), 2500);
    Promise.allSettled([syncVerified(this.apiBase), syncBadgeFromServer(this.apiBase, { nick: this._accountName() || (this.identity && this.identity.nick) })]).then(() => { if (this.built !== false) this.renderAvatars(); });
  }

  // ------------------------------------------------------------------ datos
  _loadIdentity() {
    let data = readJSON(K_IDENTITY, null);
    // ID personalizado: abre el juego una vez con ?id=CX-XXXX-XXXX en la dirección
    const forced = new URLSearchParams(window.location.search).get('id');
    if (forced && ID_ANY_RE.test(forced) && (!data || data.id !== forced)) {
      data = Object.assign(data || {
        name: 'Superviviente', nick: 'USER' + String(Math.floor(1000 + Math.random() * 9000)),
        createdAt: Date.now(), pending: { name: true, nick: true }
      }, { id: forced });
      writeJSON(K_IDENTITY, data);
    }
    if (!data || !ID_ANY_RE.test(data.id || '')) {
      const old = readJSON('deadHorizon.userProfile.v1', null);
      data = {
        id: generateId(),
        name: old && NAME_RE.test(old.name || '') ? old.name : 'Superviviente',
        nick: 'USER' + String(Math.floor(1000 + Math.random() * 9000)),
        createdAt: Date.now(),
        pending: { name: true, nick: true }
      };
      writeJSON(K_IDENTITY, data);
    }
    // El servidor manda: el ID de jugador de la cuenta es el que dice el servidor, nunca uno suelto del dispositivo
    try {
      // Un perfil cacheado sin JWT no debe reemplazar la identidad local del invitado.
      const u = this._token() ? (JSON.parse(localStorage.getItem('deadHorizon.authUser')) || null) : null;
      if (u) {
        let changed = false;
        if (u.playerId && ID_ANY_RE.test(u.playerId) && data.id !== u.playerId) { data.id = u.playerId; changed = true; }
        if (data.pending && data.pending.nick && u.username && NAME_RE.test(u.username)) { data.nick = u.username; data.pending.nick = false; changed = true; }
        if (data.pending && data.pending.name && u.handle && NAME_RE.test(u.handle)) { data.name = u.handle; data.pending.name = false; changed = true; }
        if (changed) writeJSON(K_IDENTITY, data);
      }
    } catch (e) { /* sin sesión */ }
    return data;
  }


  // Guardado blindado de estadísticas: al salir, al ocultar la app y cada 20 s
  _bindStatsPersistence() {
    if (this._statsBound) return;
    this._statsBound = true;
    // Antes de persistir, sincroniza la memoria con la cuenta activa.
    // Así el listener puede seguir funcionando tras A -> B sin escribir datos cruzados.
    const flush = () => {
      const scope = accountScope();
      this._loadMatchLedger();
      if (this._statsMemoryScope !== scope) return;
      try { writeJSON(K_STATS, this.stats); } catch (e) { /* sin almacenamiento */ }
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    setInterval(flush, 20000);
  }

  flushStats() {
    try { writeJSON(K_STATS, this.stats); } catch (e) { /* sin almacenamiento */ }
  }

  _loadStats() {
    const base = { matches: 0, deaths: 0, victories: 0, kills: 0, days: 0, maxDays: 1, bestKills: 0, timeTotal: 0, maxTime: 0, distance: 0 };
    let s = readJSON(K_STATS, null);
    if (!s) {
      const old = readJSON('deadHorizon.userProfile.v1', null);
      s = { ...base };
      if (old) {
        s.kills = old.totalKills || 0;
        s.maxDays = old.maxDays || 1;
        s.maxTime = old.maxTimeSeconds || 0;
        s.timeTotal = old.maxTimeSeconds || 0;
        s.matches = old.matchesPlayed || 0;
      }
      writeJSON(K_STATS, s);
    }
    return normalizeStats(s, { ...base, bestStreak: 0, victoryStreak: 0 });
  }

  _loadLeaderboard() {
    // Solo jugadores reales: se descartan los datos de demostración que pudieran haberse guardado
    const saved = readJSON(K_LEADER, null);
    if (Array.isArray(saved)) return saved.filter((e) => e && !e.demo);
    return [];
  }

  get xp() {
    // Solo partidas: bajas, días, tiempo y victorias. No hay XP por misiones, cofres ni bonos.
    return xpFromStats(this.stats);
  }


  // Nivel de cuenta 1 a 100 con la tabla de XP por nivel
  get levelInfo() {
    return levelFromXp(this.xp);
  }

  checkRankUp() {
    const K_LAST_RANK = 'cloneXit.lastRankSeen';
    const curRank = this.rank.id;
    const last = localStorage.getItem(K_LAST_RANK);
    if (last && last !== curRank) {
      this.showRankUpModal(this.rank);
    }
    localStorage.setItem(K_LAST_RANK, curRank);
  }

  showRankUpModal(rank) {
    const modal = document.getElementById('rankup-modal');
    if (!modal) return;
    document.getElementById('rkup-icon').textContent = rank.icon || '★';
    document.getElementById('rkup-title').textContent = (rank.name || 'SUPERVIVIENTE').toUpperCase();
    document.getElementById('rkup-level').textContent = `NIVEL DE CUENTA: ${this.levelInfo.level}`;
    modal.style.display = 'flex';
    if (this.game?.audio?.noiseBurst) this.game.audio.noiseBurst(0.4, 880, 2.2, 0.35);

    document.getElementById('btn-rkup-close').onclick = () => {
      modal.style.display = 'none';
    };
  }

  // Puntos de rango (PR): suben o bajan solo al terminar una partida
  get rp() {
    const raw = Number(readJSON(K_RANK_PTS, null)?.rp);
    return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : RP_START;
  }

  get rank() {
    return rankFromRp(this.rp);
  }

  addRankPoints(delta) {
    const before = this.rp;
    const after = applyDelta(before, delta);
    const rankBefore = rankFromRp(before);
    const rankAfter = rankFromRp(after);
    writeJSON(K_RANK_PTS, { rp: after, updatedAt: Date.now() });
    try { this.renderLobby(); this.renderRank(); } catch (e) { /* pantalla no lista */ }
    return { before, after, rankBefore, rankAfter };
  }

  getId() { return this.identity.id; }

  // ------------------------------------------------------------------ pantallas
  _patchShowScreen() {
    const original = this.game.showScreen.bind(this.game);
    this.game.showScreen = (name) => {
      original(name);
      this.onScreen(name);
    };
  }

  onScreen(name) {
    if (name === 'menu') this.renderLobby();
    else if (name === 'profile') {
      this.renderProfile();
      if (!this._pendingConflict) document.getElementById('pf-sync-conflict')?.classList.remove('show');
      let pending = false;
      try { pending = localStorage.getItem('deadHorizon.cloudPending') === '1'; } catch (e) { /* sin almacenamiento */ }
      if (!this._token()) this._setSyncStatus('guest');
      else if (pending) this._setSyncStatus('pending');
      else this._setSyncStatus('ok');
    }
    else if (name === 'friends') this.renderFriends();
    else if (name === 'stats') { this.renderStats(); this.syncStatsCloud(); }
    else if (name === 'rank') this.renderRank();
    else if (name === 'weapons') this.renderWeapons();
    else if (name === 'leaderboard') { this._renderLeaderboard(); this._loadGlobalLeaderboard(); this._syncGlobalLeaderboardPending(); this._renderSquadLeaderboard(); this._renderStreaks(); this._renderAchievements(); this.syncStreaksCloud(); }
    else if (name === 'lobby') { this._renderModeState(); if (this.net) this.net.onLobbyOpen(); }
    else if (name === 'settings') this.renderSettingsAccount();
    else if (name === 'friends') this.syncPublicStats();
    else if (name === 'clans') this.renderClans();
    else if (name === 'shop') this.renderShop();
  }

  _bindEvents() {
    const open = (btn, screen) => document.getElementById(btn)?.addEventListener('click', () => this.game.showScreen(screen));
    open('btn-friends', 'friends');
    // Al pulsar el nombre de un jugador en tablas de clasificación, amigos o escuadrones, abrir su perfil
    document.addEventListener('click', (e) => {
      const target = e.target.closest('.lead-name, .fr-info, [data-inspect-nick]');
      if (!target) return;
      const b = target.querySelector('b, strong');
      const nick = target.dataset.inspectNick || (b ? b.textContent.replace(/^[⚔◆●\s]+/, '').split(' ')[0] : null);
      if (nick && !nick.includes(this.identity.nick)) {
        this.inspectPlayer(nick);
      }
    });

    open('btn-clans', 'clans');
    open('btn-shop', 'shop');
    this._bindClanChat();
    open('btn-profile', 'profile');
    open('btn-stats', 'stats');
    open('btn-rank', 'rank');
    open('btn-weapons', 'weapons');
    open('btn-leaderboard', 'leaderboard');
    open('btn-lobby', 'lobby');
    open('btn-settings-profile', 'profile');

    document.getElementById('btn-save-profile')?.addEventListener('click', () => this.saveProfile());
    document.getElementById('btn-conflict-cloud')?.addEventListener('click', () => this._resolveConflict(true));
    document.getElementById('btn-conflict-local')?.addEventListener('click', () => this._resolveConflict(false));
    document.getElementById('btn-sync-stats')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-sync-stats');
      const msg = document.getElementById('pf-sync-msg');
      if (!this._token()) {
        if (msg) { msg.textContent = 'Inicia sesión para sincronizar con la nube.'; msg.className = 'pf-msg error'; }
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = 'SINCRONIZANDO…'; }
      this._setSyncStatus('syncing');
      if (msg) { msg.textContent = ''; msg.className = 'pf-msg'; }
      try {
        const synced = await this.syncStatsCloud();
        if (!synced) {
          if (msg) { msg.textContent = 'No se pudo completar la sincronización. El progreso sigue guardado en este dispositivo.'; msg.className = 'pf-msg error'; }
          return;
        }
        await this.syncStreaksCloud();
        await this._cloudSaveStreaks();
        this.renderStats();
        const now = Date.now();
        try { localStorage.setItem('deadHorizon.lastSyncAt', String(now)); localStorage.removeItem('deadHorizon.cloudPending'); } catch (e) { /* sin almacenamiento */ }
        this._setSyncStatus('ok', now);
        if (msg) { msg.textContent = 'Estadísticas sincronizadas con la nube.'; msg.className = 'pf-msg ok'; }
        this.game.audio?.uiConfirm?.();
      } catch (e) {
        if (msg) { msg.textContent = 'No se pudo sincronizar. Revisa tu conexión.'; msg.className = 'pf-msg error'; }
        this._setSyncStatus('pending');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'SINCRONIZAR AHORA'; }
      }
    });
    document.getElementById('btn-save-bio')?.addEventListener('click', () => this.saveProfileExtra());
    document.getElementById('btn-copy-id')?.addEventListener('click', () => this.copyId('pf-save-msg'));
    document.getElementById('btn-copy-id-profile')?.addEventListener('click', () => this.copyId('pf-save-msg'));
    document.getElementById('btn-fr-copy')?.addEventListener('click', () => this.copyId('fr-msg'));
    document.getElementById('btn-fr-add')?.addEventListener('click', () => this.addFriend());
    document.getElementById('fr-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.addFriend(); });
    // Precarga inteligente en segundo plano mientras el usuario escribe (búsqueda inmediata al pulsar Añadir)
    let _frPrefetchTimer = null;
    document.getElementById('fr-input')?.addEventListener('input', (e) => {
      clearTimeout(_frPrefetchTimer);
      const val = (e.target.value || '').trim();
      if (val.length < 3) return;
      _frPrefetchTimer = setTimeout(async () => {
        const k = val.toLowerCase();
        const token = this._token();
        const scope = accountScope();
        const sessionKey = `${scope}:${token || 'guest'}`;
        if (this._searchCacheSessionKey !== sessionKey) {
          this._searchCache?.clear();
          this._searchCacheSessionKey = sessionKey;
        }
        if (this._searchCache && this._searchCache.has(k)) return;
        try {
          const res = await fetch(`${this.apiBase}/api/users/search?q=${encodeURIComponent(val)}`);
          if (token !== this._token() || scope !== accountScope()) return;
          if (res.ok) {
            const d = await res.json();
            if (token !== this._token() || scope !== accountScope()) return;
            this._searchCache.set(k, d);
          }
        } catch (_) {}
      }, 350);
    });
    document.getElementById('fr-recent')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-recent-add]');
      if (!btn) return;
      const input = document.getElementById('fr-input');
      if (input) input.value = btn.dataset.recentAdd;
      this.addFriend();
    });
    document.getElementById('fr-list')?.addEventListener('click', (e) => {
      const invite = e.target.closest('[data-invite]');
      if (invite) {
        const mp = this.game?.multiplayer;
        if (!mp || !mp.isConnected) { this.toast('Conectando con el servidor… inténtalo en unos segundos.'); return; }
        const st = mp.presenceOf ? mp.presenceOf(invite.dataset.invite) : 'offline';
        if (st === 'offline') { this.toast(invite.dataset.invite + ' no está conectado ahora.'); return; }
        mp.inviteFriend(invite.dataset.invite);
        this.toast('✉ Invitación enviada a ' + invite.dataset.invite);
        return;
      }
      const gift = e.target.closest('[data-gift]');
      if (gift) {
        const nick = gift.dataset.gift;
        const amount = Number(prompt('¿Cuántas monedas regalas a ' + nick + '? Máximo 150', '50'));
        if (!amount) return;
        if (!Number.isInteger(amount) || amount < 1 || amount > 150) { this.toast('Regala una cantidad entera entre 1 y 150 monedas.', 3500); return; }
        const token = this.game?.auth?.token || localStorage.getItem('deadHorizon.authToken');
        fetch(this.apiBase + '/api/coins/gift', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ to: nick, amount }) })
          .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'No se pudo regalar.'); this.setCoins(d.coins); this.toast('Regalaste ' + d.sent + ' monedas a ' + nick); })
          .catch((err) => this.toast(err.message, 3500));
        return;
      }
      const watch = e.target.closest('[data-watch]');
      if (watch) { this.game.spectator?.watchFriend(watch.dataset.watch); return; }
      const btn = e.target.closest('[data-remove]');
      if (btn) this.removeFriend(btn.dataset.remove);
    });
    document.getElementById('wp-grid')?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-wp-id]');
      if (card && !e.target.closest('[data-preview]')) { this._wpSelected = card.dataset.wpId; this._wpStage(); this._markWpSelected(); return; }
      const btn = e.target.closest('[data-preview]');
      if (!btn) return;
      const id = btn.dataset.preview;
      const all = [...WEAPONS, ...MELEE_WEAPONS];
      const w = all.find((x) => x.id === id);
      if (w) openWeaponPreview(w);
    });

    document.getElementById('wp-tabs')?.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-class]');
      if (!tab) return;
      this._wpFilter = tab.dataset.class;
      this.renderWeapons();
    });

    // No se conceden recompensas de escuadrón desde el cliente; falta validación de resultados en servidor.

    document.getElementById('btn-start-clan-war')?.addEventListener('click', () => {
      const select = document.getElementById('clan-war-rival-select');
      const rivalName = select ? select.options[select.selectedIndex].text : 'Clan rival';
      const status = document.getElementById('clan-war-status');
      const g = this.game;

      if (status) { status.textContent = `GUERRA DECLARADA contra ${rivalName}. ¡Ingresando a la Zona de Combate!`; status.style.color = '#ff6b6b'; }
      if (g?.audio?.hordeHorn) g.audio.hordeHorn();
      if (g?.depth3?.showToast) g.depth3.showToast(`⚔ ¡Guerra territorial iniciada contra ${rivalName}!`, 4000);

      // Notificar al servidor multijugador si está conectado
      if (g?.multiplayer && g.multiplayer.isConnected) {
        g.multiplayer.send({ type: 'clan_war_start', rival: rivalName, user: this.identity.nick });
      }

      setTimeout(() => {
        if (confirm(`¿Comenzar la escaramuza de clan ahora contra ${rivalName} en el Sector Cero?`)) {
          g.startGame?.();
        }
      }, 500);
    });

    document.querySelectorAll('.btn-lead-filter').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.btn-lead-filter').forEach((b) => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this._renderLeaderboard(e.currentTarget.dataset.sort);
      });
    });
    document.querySelectorAll('.btn-mode-select').forEach((btn) => {
      btn.addEventListener('click', (e) => this.setGameMode(e.currentTarget.dataset.mode));
    });
  }

  // ------------------------------------------------------------ salas-mundo y chat
  _mp() {
    return this.game && this.game.multiplayer ? this.game.multiplayer : null;
  }

  _myName() {
    try {
      const u = JSON.parse(localStorage.getItem('deadHorizon.authUser')) || {};
      if (u.username) return u.username;
    } catch (e) { /* sin sesión */ }
    return this.identity ? this.identity.nick : '';
  }

  toast(text, ms = 3200) {
    const d3 = this.game.depth3;
    if (d3 && d3.showToast) d3.showToast(text, ms);
  }

  // ------------------------------------------------------------------ lobby
  renderLobby() {
    const id = this.identity;
    const set = (el, text) => { const n = document.getElementById(el); if (n) n.textContent = text; };
    set('lobby-nick', id.nick);
    set('lobby-name', id.name);
    set('lobby-id', id.id);
    this.renderAvatars();
    const rank = this.rank;
    set('lobby-rank-chip', `NV. ${this.levelInfo.level} · ${rank.icon} ${rank.name.toUpperCase()}`);
    this.checkRankUp();
    const badge = document.getElementById('friends-badge');
    if (badge) {
      const total = (this.incomingRequests || []).length;
      badge.textContent = String(total);
      badge.hidden = total === 0;
    }
    this._renderModeState();
  }

  setGameMode(mode) {
    const changed = this.mode !== mode;
    this.mode = mode;
    try { localStorage.setItem(K_MODE, mode); } catch (e) { /* sin almacenamiento */ }
    this._renderModeState();
    if (changed) this.toast(mode === 'multiplayer' ? 'Modo Multijugador Cooperativo seleccionado' : 'Modo Solitario seleccionado');
  }

  _renderModeState() {
    document.querySelectorAll('.btn-mode-select').forEach((b) => b.classList.toggle('active', b.dataset.mode === this.mode));
    const indicator = document.getElementById('menu-mode-indicator');
    if (indicator) {
      indicator.textContent = this.mode === 'multiplayer' ? '● MODO MULTIJUGADOR' : '● MODO SOLITARIO';
      indicator.className = 'mode-badge ' + this.mode;
    }
    const multiBox = document.getElementById('lobby-multi-box');
    if (multiBox) multiBox.style.display = this.mode === 'multiplayer' ? 'block' : 'none';
  }

  _renderLobbyState() {
    this._renderModeState();
    if (this.net) this.net.renderRoom();
  }

  // ------------------------------------------------------------------ identidad
  validateField(field, value) {
    value = String(value || '').trim();
    if (field === 'nick') {
      if (!NICK_RE.test(value)) return 'El apodo debe tener 3-16 caracteres: letras, números, _ . -';
    } else if (!NAME_RE.test(value)) {
      return 'El nombre debe tener 3-20 caracteres (letras, números, espacios, . _ -)';
    }
    const plain = value.toLowerCase().replace(/[\s._-]/g, '');
    if (RESERVED.some((r) => plain === r.replace(/[\s._-]/g, ''))) return 'Ese texto está reservado';
    return '';
  }

  async checkAvailable(field, value) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 4000);
    try {
      const url = `${this.apiBase}/api/identity/check?field=${encodeURIComponent(field)}&value=${encodeURIComponent(value)}&id=${encodeURIComponent(this.identity.id)}`;
      const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      return { available: !!json.available, offline: false };
    } catch (error) {
      return { available: true, offline: true };
    } finally {
      clearTimeout(timer);
    }
  }

  async saveProfile() {
    const sessionToken = this._token();
    const sessionScope = accountScope();
    const isCurrentSession = () => sessionToken === this._token() && sessionScope === accountScope();
    const identityAtStart = { ...this.identity };
    const nickInput = document.getElementById('pf-nick-input');
    const nameInput = document.getElementById('pf-name-input');
    const msg = document.getElementById('pf-save-msg');
    const nickMsg = document.getElementById('pf-nick-msg');
    const nameMsg = document.getElementById('pf-name-msg');
    const btn = document.getElementById('btn-save-profile');
    const show = (el, text, bad) => { if (el) { el.textContent = text; el.classList.toggle('bad', !!bad); el.classList.toggle('ok', !bad && !!text); } };
    show(msg, ''); show(nickMsg, ''); show(nameMsg, '');

    const next = { nick: nickInput.value.trim(), name: nameInput.value.trim() };
    let invalid = false;
    for (const field of ['nick', 'name']) {
      const err = this.validateField(field, next[field]);
      if (err) { show(field === 'nick' ? nickMsg : nameMsg, err, true); invalid = true; }
    }
    if (invalid) return;

    if (!isCurrentSession()) return;
    const changed = ['nick', 'name'].filter((f) => next[f].toLowerCase() !== identityAtStart[f].toLowerCase() || next[f] !== identityAtStart[f]);
    if (!changed.length) { show(msg, 'No hay cambios que guardar.'); return; }

    if (btn) btn.disabled = true;
    show(msg, 'Comprobando disponibilidad…');
    let offline = false;
    for (const field of changed) {
      if (next[field].toLowerCase() === this.identity[field].toLowerCase()) continue;
      const result = await this.checkAvailable(field, next[field]);
      if (!isCurrentSession()) { if (btn) btn.disabled = false; return; }
      if (result.offline) offline = true;
      else if (!result.available) {
        show(field === 'nick' ? nickMsg : nameMsg, field === 'nick' ? 'Ese apodo ya está en uso.' : 'Ese nombre ya está en uso.', true);
        show(msg, '');
        if (btn) btn.disabled = false;
        return;
      }
    }
    if (!isCurrentSession()) { if (btn) btn.disabled = false; return; }
    for (const field of changed) {
      this.identity[field] = next[field];
      this.identity.pending = { ...(this.identity.pending || {}), [field]: offline };
    }
    writeJSON(K_IDENTITY, this.identity);
    this.claimIdentity();
    this.renderLobby();
    this.renderProfile();
    show(document.getElementById('pf-save-msg'), offline
      ? 'Guardado. Se verificará que sea único cuando haya conexión con el servidor.'
      : 'Perfil actualizado.', false);
    if (btn) btn.disabled = false;
  }

  claimIdentity() {
    try {
      // Las reclamaciones deben ir ligadas a la sesión autenticada; nunca confiar
      // en un player ID enviado por el navegador.
      const token = this._token();
      if (!token) return;
      fetch(`${this.apiBase}/api/identity/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: this.identity.name, nick: this.identity.nick })
      }).catch(() => {});
    } catch (e) { /* sin red */ }
  }

  async verifyPending() {
    if (!this._token()) return;
    const p = this.identity.pending || {};
    for (const field of ['nick', 'name']) {
      if (!p[field]) continue;
      const result = await this.checkAvailable(field, this.identity[field]);
      if (result.offline) return;
      if (!result.available) {
        this.toast(`Tu ${field === 'nick' ? 'apodo' : 'nombre'} ya lo usa otro jugador. Cámbialo en Perfil.`, 6000);
        this.identity.pending[field] = false;
        this.identity[field] = field === 'nick' ? 'USER' + Math.floor(1000 + Math.random() * 9000) : 'Superviviente';
        writeJSON(K_IDENTITY, this.identity);
        this.renderLobby();
      } else {
        this.identity.pending[field] = false;
        writeJSON(K_IDENTITY, this.identity);
      }
    }
    if (!(p.nick || p.name)) return;
    this.claimIdentity();
  }

  // Resumen público de logros que se comparte con la sala
  publicAchievements() {
    const unlocked = STREAK_ACHIEVEMENTS.filter((a) => this.achievements[a.id]).map((a) => a.id);
    return {
      nick: this.identity.nick,
      unlocked,
      total: unlocked.length,
      best: this.stats.bestStreak || 0,
      updatedAt: Date.now()
    };
  }

  shareAchievements() {
    const mp = this._mp && this._mp();
    if (!mp || !mp.currentRoom) return;
    mp.send({ type: 'achievements', payload: this.publicAchievements() });
  }

  receiveAchievements(msg) {
    const p = msg?.payload;
    if (!p || !p.nick) return;
    this.peerAchievements[String(p.nick).toLowerCase()] = p;
    writeJSON(K_PEERS, this.peerAchievements);
    this.renderPeerAchievements();
  }

  // Comparación lado a lado de logros con otro jugador
  renderComparison(nick) {
    const box = document.getElementById('pf-compare');
    if (!box) return;
    const p = this.peerAchievements[String(nick).toLowerCase()];
    if (!p) { box.innerHTML = ''; box.classList.remove('show'); return; }
    const mine = this.achievements || {};
    const theirs = p.unlocked || [];
    const rows = STREAK_ACHIEVEMENTS.map((a) => {
      const me = !!mine[a.id];
      const you = theirs.includes(a.id);
      const mark = (ok) => `<span class="${ok ? 'cmp-ok' : 'cmp-no'}">${ok ? '✔' : '✘'}</span>`;
      return `<div class="cmp-row ${me && you ? 'both' : ''}">
        <span class="cmp-name">${a.icon} ${a.name}<small>${a.desc}</small></span>
        ${mark(me)}${mark(you)}
      </div>`;
    }).join('');
    const dif = (p.total || 0) - Object.keys(mine).length;
    const verdict = dif === 0 ? 'Van empatados'
      : dif > 0 ? `${esc(nick)} va adelante por ${dif} logro${dif === 1 ? '' : 's'}`
      : `Vas adelante por ${-dif} logro${dif === -1 ? '' : 's'}`;
    box.innerHTML = `
      <div class="cmp-head">
        <div><b>TÚ</b><small>Mejor racha: ${this.stats.bestStreak || 0}</small></div>
        <div class="cmp-title">COMPARACIÓN<br><small>${verdict}</small></div>
        <div><b>${esc(nick)}</b><small>Mejor racha: ${p.best || 0}</small></div>
      </div>
      <div class="cmp-grid">
        <div class="cmp-col-head"></div><div class="cmp-col-head">TÚ</div><div class="cmp-col-head">${esc(nick)}</div>
        ${rows}
      </div>
      <button class="btn" type="button" id="btn-cmp-close" style="margin-top:8px;width:100%;">CERRAR COMPARACIÓN</button>`;
    box.classList.add('show');
    document.getElementById('btn-cmp-close')?.addEventListener('click', () => {
      box.classList.remove('show'); box.innerHTML = '';
    });
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  renderProfileExtra() {
    const ex = this.profileExtra;
    const banner = BANNERS.find((b) => b.id === ex.banner) || BANNERS[0];
    const bEl = document.getElementById('pf-banner');
    if (bEl) bEl.style.background = banner.img ? `url('${banner.img}') center/cover no-repeat #111` : banner.css;
    const desc = document.getElementById('pf-bio');
    if (desc && document.activeElement !== desc) desc.value = ex.bio || '';
    const picker = document.getElementById('pf-banner-picker');
    if (picker) {
      picker.innerHTML = BANNERS.map((b) => `<button type="button" class="banner-opt${b.id === ex.banner ? ' sel' : ''}" data-banner="${b.id}" style="background:${b.css};overflow:hidden;padding:0" title="${b.name}">${b.img ? `<img src="${b.img}" alt="" loading="lazy" decoding="async" style="display:block;width:100%;height:100%;object-fit:cover" onerror="this.style.display='none'">` : ''}</button>`).join('');
      picker.querySelectorAll('img').forEach((img) => img.addEventListener('error', () => img.remove(), { once: true }));
    }
    const total = Object.keys(this.achievements || {}).length;
    const totalEl = document.getElementById('pf-ach-total');
    if (totalEl) totalEl.textContent = `${total} / ${STREAK_ACHIEVEMENTS.length}`;
    // Logros separados: desbloqueados y pendientes
    const unlocked = STREAK_ACHIEVEMENTS.filter((a) => this.achievements[a.id]);
    const pending = STREAK_ACHIEVEMENTS.filter((a) => !this.achievements[a.id]);
    const uEl = document.getElementById('pf-ach-unlocked');
    const pEl = document.getElementById('pf-ach-pending');
    if (uEl) uEl.innerHTML = unlocked.length ? unlocked.map((a) => `<span class="ach-pill">${a.icon} ${a.name}</span>`).join('') : '<small>Ninguno todavía</small>';
    if (pEl) pEl.innerHTML = pending.length ? pending.map((a) => `<span class="ach-pill locked">${a.icon} ${a.name} · ${this.stats.bestStreak || 0}/${a.need}</span>`).join('') : '<small>Todos desbloqueados</small>';
    this.renderDuo();
  }

  saveProfileExtra() {
    const desc = document.getElementById('pf-bio');
    if (desc) this.profileExtra.bio = String(desc.value || '').slice(0, 140);
    writeJSON(K_EXTRA, this.profileExtra); this._cloudSaveExtra();
    this.game.depth3?.showToast('Perfil actualizado: banner y descripción guardados.', 3200);
  }

  // Dúo dinámico: emparejarse con un jugador de la sala
  duoKey(nick) { return String(nick || '').toLowerCase(); }

  duoData(nick) {
    const k = this.duoKey(nick);
    if (!this.duoProgress[k]) this.duoProgress[k] = { points: 0, level: 1, since: Date.now() };
    return this.duoProgress[k];
  }

  duoLevelInfo(points) {
    let lvl = 1;
    for (let i = 0; i < DUO_LEVELS.length; i++) if (points >= DUO_LEVELS[i]) lvl = i + 1;
    const isMax = lvl >= 6;
    const cur = DUO_LEVELS[lvl - 1] || 0;
    const next = isMax ? cur : DUO_LEVELS[lvl];
    const pct = isMax ? 100 : Math.max(0, Math.min(100, ((points - cur) / (next - cur)) * 100));
    return { level: lvl, isMax, cur, next, pct, need: isMax ? 0 : next - points };
  }

  addDuoPoints(amount) {
    const duo = this.profileExtra.duo;
    if (!duo || !duo.nick) return;
    const d = this.duoData(duo.nick);
    const before = this.duoLevelInfo(d.points).level;
    d.points += Math.max(0, Math.round(amount));
    d.updatedAt = Date.now();
    const info = this.duoLevelInfo(d.points);
    d.level = info.level;
    writeJSON(K_DUO, this.duoProgress);
    if (info.level > before) {
      this.game.depth3?.showToast(`DÚO NIVEL ${info.level} con ${duo.nick}: ${this.duoLevelName(info.level)}`, 5200);
      this.showDuoLevelUp(info.level, duo.nick);
      this.game.audio?.duoLevelUp?.();
    }
    this.renderDuo();
  }

  showDuoLevelUp(level, nick) {
    const box = document.getElementById('duo-levelup');
    if (!box) return;
    const lvl = document.getElementById('dlu-level');
    const name = document.getElementById('dlu-name');
    const perk = document.getElementById('dlu-perk');
    if (lvl) lvl.textContent = `NIVEL ${level}`;
    if (name) name.textContent = `Con ${nick} · ${this.duoLevelName(level)}`;
    if (perk) {
      const text = this.duoPerkText(level);
      perk.textContent = text !== 'ninguno todavía' ? 'Bono: ' + text : '';
    }
    box.classList.remove('show');
    void box.offsetWidth;
    box.classList.add('show');
    clearTimeout(this._duoLevelTimer);
    this._duoLevelTimer = setTimeout(() => box.classList.remove('show'), 1800);
  }

  saveDuoProgress() {
    try {
      writeJSON(K_DUO, this.duoProgress);
      writeJSON(K_EXTRA, this.profileExtra); this._cloudSaveExtra();
    } catch (e) { /* sin almacenamiento */ }
  }

  duoPerkText(lvl) {
    const p = [];
    if (lvl >= 2) p.push('+' + [0, 0, 15, 25, 35, 50][lvl - 1] + ' vida');
    if (lvl >= 3) p.push('+' + [0, 0, 0, 20, 30, 40][lvl - 1] + ' estamina');
    if (lvl >= 4) p.push('-' + Math.round([0, 0, 0, 0.08, 0.12, 0.18][lvl - 1] * 100) + '% daño recibido');
    if (lvl >= 5) p.push('botiquín y venda al empezar');
    if (lvl >= 6) p.push('munición extra al empezar');
    return p.length ? p.join(' · ') : 'ninguno todavía';
  }

  duoPerks() {
    const duo = this.profileExtra.duo;
    const lvl = duo ? this.duoLevelInfo(this.duoData(duo.nick).points).level : 1;
    return {
      level: lvl,
      health: [0, 0, 15, 25, 35, 50][lvl - 1],
      stamina: [0, 0, 0, 20, 30, 40][lvl - 1],
      resist: [0, 0, 0, 0.08, 0.12, 0.18][lvl - 1],
      kit: lvl >= 5,
      ammo: lvl >= 6
    };
  }

  duoLevelName(lvl) {
    return ['Conocidos', 'Compañeros', 'De confianza', 'Sincronizados', 'Inseparables', 'Leyenda'][lvl - 1] || 'Conocidos';
  }

  renderDuo() {
    const box = document.getElementById('pf-duo');
    if (!box) return;
    const duo = this.profileExtra.duo;
    if (duo) {
      const d = this.duoData(duo.nick);
      const info = this.duoLevelInfo(d.points);
      const since = duo.since || Date.now();
      const daysTogether = Math.max(1, Math.floor((Date.now() - since) / (24 * 3600 * 1000)) + 1);
      box.innerHTML = `<div class="duo-card active" style="border-color:#c7ff3d;">
        <div>
          <small style="color:#c7ff3d;">❤ DÚO DINÁMICO · NIVEL ${info.level}/6 · ▣ ${daysTogether} DÍAS JUNTOS</small>
          <b style="font-size:16px;">${esc(duo.nick)}</b>
          <small>${this.duoLevelName(info.level)} · ${d.points} pts · Formado el ${new Date(since).toLocaleDateString('es-MX')}</small>
        </div>
        <button class="btn" type="button" id="btn-duo-leave" style="color:#ff6b6b;border-color:rgba(255,107,107,0.4);">DISOLVER DÚO</button>
        <div class="duo-level">
          <div class="duo-bar"><i style="width:${info.pct.toFixed(1)}%"></i></div>
          <small>${info.isMax ? 'Nivel máximo alcanzado' : info.need + ' pts para el nivel ' + (info.level + 1)}</small>
          <small class="duo-perks">Bonos: ${this.duoPerkText(info.level)}</small>
        </div>
      </div>`;
      document.getElementById('btn-duo-leave')?.addEventListener('click', () => {
        if (!confirm('¿Deseas disolver el dúo dinámico con ' + duo.nick + '?')) return;
        this.profileExtra.duo = null;
        writeJSON(K_EXTRA, this.profileExtra); this._cloudSaveExtra();
        this.renderDuo();
        this.game.depth3?.showToast('Dúo dinámico disuelto.', 2800);
      });
      return;
    }

    const friends = (this.friends || []).filter((f) => f.nick && f.status === 'aceptada').map((f) => f.nick);
    const hasFriends = friends.length > 0;
    const rawPending = this.pendingDuoInvite;
    const pendingSessionMatches = rawPending && rawPending.token === this._token() && rawPending.scope === accountScope();
    const pending = pendingSessionMatches && Date.now() - rawPending.at <= 60_000 ? rawPending : null;
    if (pendingSessionMatches && !pending) {
      this.pendingDuoInvite = null;
      clearTimeout(this._duoAcceptTimer);
      this._duoAcceptTimer = null;
    }
    const pendingHtml = pending ? `<div class="duo-card" style="border-color:#c7ff3d;margin-bottom:8px;">
      <div>
        <small style="color:#c7ff3d;">INVITACIÓN DE DÚO RECIBIDA</small>
        <b>${esc(pending.from)}</b>
        <small>${pending.accepting ? 'Esperando confirmación del servidor…' : 'Te invitó a formar un dúo dinámico.'}</small>
      </div>
      <button class="btn primary" type="button" id="btn-duo-accept" ${pending.accepting ? 'disabled' : ''}>${pending.accepting ? 'CONFIRMANDO…' : 'ACEPTAR INVITACIÓN'}</button>
    </div>` : '';

    box.innerHTML = `${pendingHtml}<div class="duo-card">
      <div>
        <small>❤ DÚO DINÁMICO ENTRE AMIGOS</small>
        <b>${hasFriends ? 'Selecciona a un amigo de tu lista' : 'Agrega amigos primero'}</b>
        <small>Elige a uno de tus amigos agregados para formar un dúo dinámico permanente y acumular días de supervivencia juntos.</small>
      </div>
    </div>
    ${hasFriends ? `<div class="duo-invite" style="margin-top:8px;">
      <small style="color:#c7ff3d;">ELEGIR AMIGO PARA DÚO DINÁMICO</small>
      <div class="duo-invite-row">
        <select id="pf-duo-select" style="flex:1;background:#111814;border:1px solid rgba(199,255,61,0.4);color:#f1f5ee;padding:6px 10px;border-radius:8px;font-size:11px;">
          ${friends.map((n) => `<option value="${esc(n)}">● ${esc(n)}</option>`).join('')}
        </select>
        <button class="btn primary" type="button" id="btn-duo-invite" style="font-weight:700;">DÚO DINÁMICO (vínculo permanente)</button>
      </div>
    </div>` : '<div style="padding:6px 10px;color:#8c9d8c;font-size:11px;">Ve a la pestaña Amigos para agregar compañeros a tu lista.</div>'}`;

    document.getElementById('btn-duo-accept')?.addEventListener('click', () => this.acceptDuoInvite());
    document.getElementById('btn-duo-invite')?.addEventListener('click', () => {
      const nick = document.getElementById('pf-duo-select')?.value;
      if (nick) this.inviteDuo(nick);
    });
  }

  // Invitar a un jugador concreto de la sala
  inviteDuo(nick) {
    const mp = this._mp && this._mp();
    if (this.profileExtra.duo) {
      this.game.depth3?.showToast('Ya tienes un dúo dinámico activo. Disuélvelo antes de formar otro.', 3200);
      return;
    }
    if (!mp || !mp.currentRoom || !mp.isConnected) { this.game.depth3?.showToast('Para invitar a un dúo, ambos deben estar conectados en la misma sala.', 3200); return; }
    if (!nick) return;
    this._lastDuoInvite = { nick, at: Date.now(), token: this._token(), scope: accountScope() };
    mp.send?.({ type: 'duo_invite', to: nick });
  }

  receiveDuoInvite(msg) {
    const from = msg?.from;
    if (!from || this.profileExtra.duo) return;
    this.pendingDuoInvite = { from, at: Date.now(), token: this._token(), scope: accountScope() };
    this.game.depth3?.showToast(`${from} te invita a un dúo dinámico. Acéptalo en tu perfil.`, 5000);
    this.renderDuo();
  }

  acceptDuoInvite() {
    const p = this.pendingDuoInvite;
    const mp = this._mp && this._mp();
    if (!p) return;
    if (p.token !== this._token() || p.scope !== accountScope()) {
      this.pendingDuoInvite = null;
      this.renderDuo();
      return;
    }
    if (p.accepting) return;
    if (Date.now() - p.at > 60_000) {
      this.pendingDuoInvite = null;
      this.renderDuo();
      this.game.depth3?.showToast('La invitación de dúo venció. Pide una nueva invitación.', 3200);
      return;
    }
    if (!mp || !mp.currentRoom || !mp.isConnected) {
      this.game.depth3?.showToast('Entra a la misma sala que tu amigo para aceptar la invitación.', 3200);
      return;
    }
    p.accepting = true;
    this.renderDuo();
    clearTimeout(this._duoAcceptTimer);
    this._duoAcceptTimer = setTimeout(() => {
      if (this.pendingDuoInvite !== p || !p.accepting ||
          p.token !== this._token() || p.scope !== accountScope()) return;
      p.accepting = false;
      this.renderDuo();
      this.game.depth3?.showToast('No llegó confirmación del servidor. Comprueba la conexión e inténtalo otra vez.', 3500);
    }, 5000);
    mp.send?.({ type: 'duo_invite', to: p.from, accepted: true });
  }

  createDuo() {
    const mp = this._mp && this._mp();
    const list = mp && mp.remotePlayers ? [...mp.remotePlayers.values()] : [];
    if (!mp || !mp.currentRoom || !mp.isConnected || !list.length) {
      this.game.depth3?.showToast('No hay compañeros conectados en tu sala para invitar a un dúo.', 3000);
      return;
    }
    if (this.profileExtra.duo) {
      this.game.depth3?.showToast('Ya tienes un dúo dinámico activo.', 3000);
      return;
    }
    const position = this.game.player?.position;
    let best = null, bestDistance = Infinity;
    for (const remote of list) {
      if (!remote.mesh || !position) continue;
      const distance = Math.hypot(remote.mesh.position.x - position.x, remote.mesh.position.z - position.z);
      if (distance < bestDistance) { bestDistance = distance; best = remote; }
    }
    const nick = best?.data?.username;
    if (!nick) {
      this.game.depth3?.showToast('No se pudo identificar al compañero más cercano.', 3000);
      return;
    }
    this.inviteDuo(nick);
  }

  renderPeerAchievements() {
    const box = document.getElementById('pf-peer-achievements');
    if (!box) return;
    const friends = (this.friends || []).map((f) => f.nick).filter(Boolean);
    const names = new Set([...friends, ...Object.values(this.peerAchievements).map((p) => p.nick)]);
    const rows = [...names].map((nick) => {
      const p = this.peerAchievements[nick.toLowerCase()];
      const achs = p ? STREAK_ACHIEVEMENTS.filter((a) => (p.unlocked || []).includes(a.id)) : [];
      const icons = achs.length ? achs.map((a) => `<span title="${a.name}">${a.icon}</span>`).join(' ') : '';
      return `<div class="peer-ach-row">
        <div class="peer-ach-name"><b>${esc(nick)}</b><small>${p ? (p.total ? p.total + '/4 logros · mejor racha ' + p.best : 'Sin logros todavía') : 'Sin datos: juega con él en una sala'}</small></div>
        <div class="peer-ach-icons">${icons || '<span class="dim">—</span>'}</div>
        ${p ? `<button class="ach-claim" style="background:linear-gradient(180deg,#9fd8ff,#4a9fd8);color:#04121c;" data-compare="${esc(nick)}">COMPARAR</button>` : ''}
      </div>`;
    });
    box.innerHTML = rows.length ? rows.join('') : '<div class="peer-ach-row"><small>Agrega amigos o juega en una sala para ver sus logros.</small></div>';
  }

  renderProfile() {
    const id = this.identity;
    const set = (el, text) => { const n = document.getElementById(el); if (n) n.textContent = text; };
    set('pf-nick', id.nick);
    set('pf-id', id.id);
    set('pf-rank', `${this.rank.icon} ${this.rank.name}`);
    const nick = document.getElementById('pf-nick-input');
    const name = document.getElementById('pf-name-input');
    if (nick && document.activeElement !== nick) nick.value = id.nick;
    if (name && document.activeElement !== name) name.value = id.name;
    const pending = id.pending || {};
    const nm = document.getElementById('pf-nick-msg');
    const nmm = document.getElementById('pf-name-msg');
    if (nm && !nm.classList.contains('bad')) { nm.textContent = pending.nick ? 'Pendiente de verificar con el servidor' : ''; nm.classList.remove('ok'); }
    if (nmm && !nmm.classList.contains('bad')) { nmm.textContent = pending.name ? 'Pendiente de verificar con el servidor' : ''; nmm.classList.remove('ok'); }
    this.renderAvatars();
    this.renderProfileExtra();
    this.shareAchievements();
    this.renderPeerAchievements();
  }

  _accountName() {
    try { return (JSON.parse(localStorage.getItem('deadHorizon.authUser')) || {}).username || ''; } catch (e) { return ''; }
  }

  renderAvatars() {
    const cur = getAvatarId();
    const ok = isVerified(this.identity);
    const choice = badgeChoice({ nick: this._accountName() || (this.identity && this.identity.nick), verified: ok });
    const dev = choice === 'developer';
    setSelfNames(this.identity && this.identity.nick, this.identity && this.identity.name, this._accountName && this._accountName());
    paintAvatar(document.getElementById('pf-avatar'), cur, { verified: choice === 'verified', developer: dev });
    paintAvatar(document.getElementById('lobby-avatar'), cur, { verified: choice === 'verified', developer: dev });
    for (const elId of ['pf-verified', 'lobby-verified']) {
      const b = document.getElementById(elId);
      if (!b) continue;
      b.hidden = choice === 'none';
      b.innerHTML = dev ? developerBadge() : choice === 'verified' ? verifiedBadge() : '';
    }
    const picker = document.getElementById('pf-avatar-picker');
    if (picker) {
      picker.innerHTML = AVATARS.map((a) => `<button type="button" class="av-opt${a.id === cur ? ' sel' : ''}" data-avatar="${a.id}" aria-label="${a.label}"><span class="av-slot av-md"></span></button>`).join('');
      picker.querySelectorAll('.av-opt').forEach((btn) => {
        paintAvatar(btn.querySelector('.av-slot'), btn.dataset.avatar);
        btn.addEventListener('click', () => { setAvatarId(btn.dataset.avatar); this.renderAvatars(); this.game?.multiplayer?.sendProfile?.(); });
      });
    }
  }

  async copyId(msgId) {
    const msg = document.getElementById(msgId);
    try {
      await navigator.clipboard.writeText(this.identity.id);
      if (msg) { msg.textContent = 'ID copiado al portapapeles.'; msg.classList.remove('bad'); msg.classList.add('ok'); }
    } catch (e) {
      window.prompt('Copia tu ID:', this.identity.id);
    }
  }

  renderSettingsAccount() {
    const el = document.getElementById('settings-id');
    if (el) el.textContent = this.identity.id;
  }

  // ------------------------------------------------------------------ amigos
  async addFriend() {
    const input = document.getElementById('fr-input');
    const msg = document.getElementById('fr-msg');
    const say = (t, bad) => { if (msg) { msg.textContent = t; msg.classList.toggle('bad', !!bad); msg.classList.toggle('ok', !bad && !!t); } };
    const raw = (input.value || '').trim();
    if (!raw) { say('Escribe un ID (CX-XXXX-XXXX) o un apodo.', true); return; }
    const asId = raw.toUpperCase();
    const isId = ID_ANY_RE.test(asId);
    if (!isId && !NICK_RE.test(raw)) { say('Formato no válido. Usa un ID CX-XXXX-XXXX o un apodo de 3-16 caracteres.', true); return; }
    if ((isId && asId === this.identity.id) || (!isId && raw.toLowerCase() === this.identity.nick.toLowerCase())) { say('No puedes añadirte a ti mismo.', true); return; }

    const token = this._token();
    if (!token) { say('Inicia sesión con tu cuenta para enviar solicitudes.', true); return; }
    let realNick = raw;
    let realId = isId ? asId : '';
    const scope = accountScope();
    const sessionKey = `${scope}:${token}`;
    if (!this._searchCache) this._searchCache = new Map();
    if (this._searchCacheSessionKey !== sessionKey) {
      this._searchCache.clear();
      this._searchCacheSessionKey = sessionKey;
    }
    const cacheKey = raw.toLowerCase();
    let data = this._searchCache.get(cacheKey);
    if (!data) {
      say('Buscando cuenta...', false);
      try {
        const ctl = new AbortController();
        const timeout = setTimeout(() => ctl.abort(), 7000);
        const res = await fetch(`${this.apiBase}/api/users/search?q=${encodeURIComponent(raw)}`, { signal: ctl.signal });
        clearTimeout(timeout);
        if (!res.ok) throw new Error('search');
        data = await res.json();
        if (token !== this._token() || scope !== accountScope()) return;
        this._searchCache.set(cacheKey, data);
        setTimeout(() => this._searchCache.delete(cacheKey), 45000);
      } catch (_) {
        say('No se pudo verificar la cuenta. Revisa tu conexión e inténtalo de nuevo.', true);
        return;
      }
    }
    if (token !== this._token() || scope !== accountScope()) return;
    if (!data || data.found !== true || !data.user) {
      say('Esa cuenta no existe en el servidor. Verifica el nombre o ID.', true);
      return;
    }
    if (data.user.nick) realNick = data.user.nick;
    if (data.user.id) realId = data.user.id;
    if (realNick.toLowerCase() === String(this.identity.nick || '').toLowerCase()) { say('No puedes añadirte a ti mismo.', true); return; }

    const key = realNick.toLowerCase();
    const existing = [...this.friends, ...(this.outgoingRequests || []), ...(this.incomingRequests || []).map((nick) => ({ key: String(nick).toLowerCase(), nick, status: 'recibida' }))].find((f) => f.key === key || (realId && f.id === realId));
    if (existing) {
      const stateMsg = {
        aceptada: 'Ya son amigos. No hace falta enviar otra solicitud.',
        enviada: 'Solicitud ya enviada. Espera a que la acepte o rechace.',
        pendiente: 'Solicitud pendiente de envío. Se reintentará sola.',
        rechazada: 'Ese jugador rechazó tu solicitud. Pulsa «Reintentar» si quieres intentarlo otra vez.'
      };
      say(stateMsg[existing.status] || 'Ya está en tu lista.', true);
      return;
    }

    say('Enviando solicitud...', false);
    try {
      const r = await fetch(`${this.apiBase}/api/friends/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ to: realNick })
      });
      const result = await r.json().catch(() => ({}));
      if (token !== this._token() || scope !== accountScope()) return;
      if (!r.ok || result.success !== true) {
        say(result.error || `No se pudo enviar la solicitud (HTTP ${r.status}).`, true);
        return;
      }
    } catch (error) {
      if (token === this._token() && scope === accountScope()) say(error?.message || 'No se pudo enviar la solicitud. Revisa tu conexión.', true);
      return;
    }
    if (token !== this._token() || scope !== accountScope()) return;
    input.value = '';
    await this.syncFriends();
    say('✓ Solicitud enviada. Queda pendiente hasta que la acepte.', false);
    this.renderLobby();
  }

  async removeFriend(key) {
    const f = [...(this.friends || []), ...(this.outgoingRequests || [])].find((x) => x.key === key);
    const token = this._token();
    const scope = accountScope();
    if (!f || !token) { this.toast('Inicia sesión para eliminar.'); return; }
    try {
      const r = await fetch(`${this.apiBase}/api/friends/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: f.nick || f.key })
      });
      const data = await r.json().catch(() => ({}));
      if (token !== this._token() || scope !== accountScope()) return;
      if (!r.ok || data.success !== true) throw new Error(data.error || `No se pudo eliminar (HTTP ${r.status}).`);
    } catch (e) {
      if (token === this._token() && scope === accountScope()) this.toast(e.message || 'No se pudo eliminar. Inténtalo de nuevo.');
      return;
    }
    if (token !== this._token() || scope !== accountScope()) return;
    await this.syncFriends();
    if (this.game?.multiplayer?.syncFriends) this.game.multiplayer.syncFriends();
    this.renderLobby();
  }

  // En partida el lobby no trabaja: nada de consultas ni repintados mientras se juega
  _inMatch() { const s = this.game && this.game.state; return s === 'playing' || s === 'paused' || s === 'dying' || s === 'extracting'; }

  async syncFriends() {
    const token = this._token();
    if (!token) {
      this.friends = []; this.incomingRequests = []; this.outgoingRequests = [];
      try { localStorage.removeItem(K_FRIENDS); } catch (_) {}
      this.renderFriends(); this.renderIncoming(); this.renderOutgoing();
      return;
    }
    const scope = accountScope();
    if (this._syncingFr && this._syncingFrScope === scope) return;
    this._syncingFr = true;
    this._syncingFrScope = scope;
    const H = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    const fetchRows = async () => {
      const res = await fetch(`${this.apiBase}/api/friends`, { headers: H });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `No se pudieron cargar los amigos (HTTP ${res.status}).`);
      return Array.isArray(data.friends) ? data.friends : [];
    };
    const buildState = (rows, myName) => {
      const latest = new Map(), provisional = /^CX-0000-[A-Z0-9]{4}$/i;
      for (const row of rows) {
        const from = String(row.from_name || '').trim(), to = String(row.to_name || '').trim();
        const mine = from.toLowerCase() === myName, other = mine ? to : from;
        const otherId = String(mine ? row.to_id || '' : row.from_id || '').trim();
        if (!other) continue;
        const key = other.toLowerCase();
        if (!latest.has(key)) latest.set(key, { key, nick: other, id: otherId, status: String(row.status || ''), mine });
      }
      const values = [...latest.values()];
      return {
        friends: values.filter(x => x.status === 'aceptada').map(({key,nick,id}) => ({key,nick,id,status:'aceptada'})),
        outgoing: values.filter(x => x.mine && x.status === 'enviada').map(({key,nick,id}) => ({key,nick,id,status:'enviada'})),
        incoming: values.filter(x => !x.mine && x.status === 'enviada').map(x => x.nick)
      };
    };
    try {
      let rows = await fetchRows();
      if (token !== this._token() || scope !== accountScope()) return;
      let myName = '';
      try { myName = (JSON.parse(localStorage.getItem('deadHorizon.authUser')) || {}).username || ''; } catch (_) {}
      myName = String(myName || this.identity.nick || '').toLowerCase();
      let state = buildState(rows, myName);
      if (this._autoAcceptOn() && state.incoming.length) {
        for (const nick of state.incoming) {
          if (token !== this._token() || scope !== accountScope()) return;
          const response = await fetch(`${this.apiBase}/api/friends/respond`, {
            method: 'POST', headers: H, body: JSON.stringify({ from: nick, accept: true })
          });
          if (token !== this._token() || scope !== accountScope()) return;
          if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            if (token !== this._token() || scope !== accountScope()) return;
            if (!(response.status === 404 && /no hay solicitud pendiente/i.test(error.error || ''))) this.toast(error.error || `No se pudo aceptar a ${nick} (HTTP ${response.status}).`);
          }
        }
        rows = await fetchRows();
        if (token !== this._token() || scope !== accountScope()) return;
        state = buildState(rows, myName);
      }
      if (token !== this._token() || scope !== accountScope()) return;
      const prevIncoming = new Set((this.incomingRequests || []).map((n) => String(n).toLowerCase()));
      const prevOutgoing = new Set((this.outgoingRequests || []).map((f) => String(f.nick || '').toLowerCase()));
      const prevFriends = new Set((this.friends || []).map((f) => String(f.nick || '').toLowerCase()));
      this.friends = state.friends; this.outgoingRequests = state.outgoing; this.incomingRequests = state.incoming;
      const newIncoming = state.incoming.filter((n) => !prevIncoming.has(String(n).toLowerCase()));
      if (newIncoming.length && !this._inMatch()) {
        this.toast(newIncoming.length === 1 ? `● ${newIncoming[0]} te envió una solicitud de amistad.` : `● Tienes ${newIncoming.length} solicitudes de amistad nuevas.`, 6000);
      }
      const acceptedNow = state.friends.filter((f) => prevOutgoing.has(String(f.nick || '').toLowerCase()) && !prevFriends.has(String(f.nick || '').toLowerCase()));
      if (acceptedNow.length && this._friendsSyncedOnce && !this._inMatch()) {
        this.toast(`✓ ${acceptedNow[0].nick} aceptó tu solicitud. Ya son amigos.`, 6000);
      }
      this._friendsSyncedOnce = true;
      try {
        localStorage.setItem(K_FRIENDS, JSON.stringify((state.friends || []).map((f) => ({ nick: f.nick || f.name || f, status: 'aceptada' }))));
      } catch (_) {}
      try { this.game?.multiplayer?.syncFriends?.(); } catch (_) {}
      this.renderFriends(); this.renderIncoming(); this.renderOutgoing(); this._applyFriendsTab(); this.renderLobby();
    } catch (e) {
      if (token === this._token() && scope === accountScope()) this.toast(e.message || 'No se pudo sincronizar la lista de amigos.');
    } finally {
      if (this._syncingFrScope === scope) {
        this._syncingFr = false;
        this._syncingFrScope = null;
      }
    }
  }

  _autoAcceptKey() { return 'cloneXit.autoAccept.v1'; }

  _autoAcceptOn() { try { return localStorage.getItem(this._autoAcceptKey()) === '1'; } catch (e) { return false; } }

  _renderAutoAccept(list) {
    let sw = document.getElementById('fr-auto');
    if (!sw) {
      const label = document.createElement('label');
      label.className = 'fr-auto-row'; label.style.cssText = 'display:flex;gap:8px;align-items:center;margin:6px 0;font-size:12px;color:#c3d2c0;cursor:pointer;';
      label.innerHTML = '<input id="fr-auto" type="checkbox"><span>Aceptar automáticamente las solicitudes que me lleguen</span>';
      list.parentNode.insertBefore(label, list);
      sw = label.querySelector('input');
      sw.addEventListener('change', () => {
        try { localStorage.setItem(this._autoAcceptKey(), sw.checked ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
        if (sw.checked) this.syncFriends();
      });
    }
    sw.checked = this._autoAcceptOn();
  }

  renderIncoming() {
    const list = document.getElementById('fr-list');
    if (!list) return;
    let box = document.getElementById('fr-incoming');
    if (!box) { box = document.createElement('div'); box.id = 'fr-incoming'; list.parentNode.insertBefore(box, list); }
    const inc = this.incomingRequests || [];
    box.innerHTML = inc.length ? `<p class="fr-request-title">SOLICITUDES RECIBIDAS (${inc.length})</p>` + inc.map((n) => `
      <div class="fr-row"><div class="fr-info"><b>${esc(n)}</b><small>quiere ser tu amigo</small></div>
      <button class="btn primary" data-fr-ans="1" data-from="${esc(n)}" type="button">ACEPTAR</button>
      <button class="btn" data-fr-ans="0" data-from="${esc(n)}" type="button">RECHAZAR</button></div>`).join('') : '';
    box.querySelectorAll('[data-fr-ans]').forEach((btn) => btn.addEventListener('click', async () => {
      const token = this._token(); if (!token) return;
      const scope = accountScope();
      const row = btn.closest('.fr-row');
      const buttons = row ? [...row.querySelectorAll('[data-fr-ans]')] : [btn];
      if (buttons.some((b) => b.disabled)) return;
      buttons.forEach((b) => { b.disabled = true; b.setAttribute('aria-busy', 'true'); });
      try {
        const r = await fetch(`${this.apiBase}/api/friends/respond`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ from: btn.dataset.from, accept: btn.dataset.frAns === '1' }) });
        if (token !== this._token() || scope !== accountScope()) return;
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          if (token !== this._token() || scope !== accountScope()) return;
          // La solicitud pudo resolverse por aceptación automática o desde otra pestaña.
          // En ese caso, recargar el estado real sin mostrar un falso error.
          if (r.status !== 404 || !/no hay solicitud pendiente/i.test(err.error || '')) {
            this.toast(err.error || ('No se pudo responder (error ' + r.status + ')'));
          }
        }
      } catch (e) {
        if (token === this._token() && scope === accountScope()) this.toast('Sin conexión con el servidor.');
      } finally {
        buttons.forEach((b) => { b.disabled = false; b.removeAttribute('aria-busy'); });
      }
      if (token !== this._token() || scope !== accountScope()) return;
      await this.syncFriends();
    }));
  }

  // Lista las cuentas creadas más recientemente (solo nombres) para añadirlas como amigos
  async loadRecentAccounts() {
    const box = document.getElementById('fr-recent');
    if (!box) return;
    let token = null;
    try { token = localStorage.getItem('deadHorizon.authToken'); if (token === 'test-local') token = null; } catch (e) { /* sin almacenamiento */ }
    if (!token) {
      box.innerHTML = '<p class="fr-empty">Inicia sesión para ver las cuentas recientes.</p>';
      return;
    }
    box.innerHTML = '<p class="fr-empty">Cargando cuentas...</p>';
    try {
      const scope = accountScope();
      const res = await fetch(`${this.apiBase}/api/users/recent`, { headers: { Authorization: `Bearer ${token}` } });
      if (token !== this._token() || scope !== accountScope()) return;
      const data = await res.json().catch(() => ({}));
      if (token !== this._token() || scope !== accountScope()) return;
      if (!res.ok) throw new Error(data.error || 'No se pudieron cargar las cuentas.');
      const me = (this.identity && this.identity.nick ? this.identity.nick : '').toLowerCase();
      let myName = '';
      try { myName = (JSON.parse(localStorage.getItem('deadHorizon.authUser')) || {}).username || ''; } catch (e) { /* sin datos */ }
      const allRelations = [...(this.friends || []), ...(this.outgoingRequests || [])];
      const friendNicks = new Set(allRelations.map((f) => String(f.nick || '').toLowerCase()).filter(Boolean));
      const friendIds = new Set(allRelations.map((f) => String(f.id || '').toLowerCase()).filter(Boolean));
      const others = (data.users || []).filter((u) => u.nick && u.nick.toLowerCase() !== myName.toLowerCase() && u.nick.toLowerCase() !== me
        && !friendNicks.has(u.nick.toLowerCase()) && !(u.id && friendIds.has(String(u.id).toLowerCase())));
      if (!others.length) {
        box.innerHTML = '<p class="fr-empty">No hay otras cuentas creadas todavía.</p>';
        return;
      }
      this._paintPresenceSoon = true;
      box.innerHTML = '<p class="fr-recent-title">Cuentas recientes</p>' + others.map((u) => `
        <div class="fr-row">
          <div style="position:relative;display:inline-block;">${avatarChip(u.nick, 'md')}<span class="status-dot" data-presence-nick="${esc(u.nick)}"></span></div>
          <div class="fr-info"><b>${esc(u.nick)}</b><small>Creada ${esc(new Date(u.createdAt).toLocaleDateString('es-MX'))}</small></div>
          <button class="btn" data-recent-add="${esc(u.nick)}" type="button">AÑADIR</button>
        </div>`).join('');
      this._paintPresence();
    } catch (err) {
      if (token === this._token()) box.innerHTML = `<p class="fr-empty">${esc(err.message)}</p>`;
    }
  }


  inspectPlayer(nick) {
    if (!nick) return;
    const modal = document.getElementById('player-inspect-modal');
    if (!modal) return;
    const nameEl = document.getElementById('insp-fullname');
    const nickEl = document.getElementById('insp-nick');
    const idEl = document.getElementById('insp-id');
    const rkEl = document.getElementById('insp-rank');
    const statsGrid = document.getElementById('insp-stats-grid');

    if (nameEl) nameEl.textContent = nick;
    if (nickEl) nickEl.textContent = nick.toUpperCase();

    const own = nick.toLowerCase() === String(this.identity.nick || '').toLowerCase();
    const st = own ? this.stats : null;
    const dash = '—';
    const kills = st ? st.kills : dash;
    const matches = st ? st.matches : dash;
    const kd = st ? (st.kills / Math.max(1, st.deaths || 1)).toFixed(1) : dash;
    if (idEl) idEl.textContent = own ? 'ID: ' + this.identity.id : 'ID: ' + dash;
    if (rkEl) rkEl.textContent = own ? `★ NV. ${this.levelInfo.level} · ${this.rank.name.toUpperCase()}` : '★ SUPERVIVIENTE';
    if (statsGrid) {
      statsGrid.innerHTML = `
        <div class="st-card"><small>Bajas confirmadas</small><strong>☠ ${kills}</strong></div>
        <div class="st-card"><small>Partidas jugadas</small><strong>▶ ${matches}</strong></div>
        <div class="st-card"><small>Bajas por muerte</small><strong>● ${kd}</strong></div>
        <div class="st-card"><small>Mejor racha</small><strong>▲ ${st ? (st.bestStreak || 0) : dash}</strong></div>
      ` + (own ? '' : '<p data-insp-state style="grid-column:1/-1;font-size:11px;opacity:.7;margin:4px 0 0">Cargando perfil…</p>');
    }

    modal.style.display = 'flex';

    if (!own) {
      const stateEl = statsGrid ? statsGrid.querySelector('[data-insp-state]') : null;
      const fail = (msg) => {
        if (modal.style.display === 'none') return;
        if (idEl) idEl.textContent = 'ID: ' + dash;
        if (stateEl) stateEl.textContent = msg;
      };
      const t = this._token();
      if (!t || !this.apiBase) {
        fail('Inicia sesión para ver el perfil de este jugador.');
      } else {
        fetch(`${this.apiBase}/api/users/profile?nick=${encodeURIComponent(nick)}`, { headers: { Authorization: `Bearer ${t}` }, cache: 'no-store' })
          .then(async (r) => {
            const data = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(data.error || 'No se pudo cargar el perfil.');
            return data;
          })
          .then((data) => {
            const prof = data && data.profile;
            if (!prof) throw new Error('No se pudo cargar el perfil.');
            if (modal.style.display === 'none') return;
            if (idEl) idEl.textContent = 'ID: ' + (prof.id || dash);
            const s = prof.stats;
            if (s && statsGrid) {
              const kd2 = (s.kills / Math.max(1, s.deaths || 1)).toFixed(1);
              statsGrid.innerHTML = `
                <div class="st-card"><small>Bajas confirmadas</small><strong>☠ ${s.kills}</strong></div>
                <div class="st-card"><small>Partidas jugadas</small><strong>▶ ${s.matches}</strong></div>
                <div class="st-card"><small>Bajas por muerte</small><strong>● ${kd2}</strong></div>
                <div class="st-card"><small>Mejor racha</small><strong>▲ ${s.bestStreak || 0}</strong></div>`;
            } else if (stateEl) {
              stateEl.textContent = 'Este jugador aún no sincroniza sus partidas.';
            }
          })
          .catch((err) => fail(err && err.message ? err.message : 'No se pudo cargar el perfil.'));
      }
    }

    document.getElementById('btn-insp-close').onclick = () => { modal.style.display = 'none'; };
    document.getElementById('btn-insp-add-friend').onclick = () => {
      const inp = document.getElementById('fr-input');
      if (inp) inp.value = nick;
      this.addFriend();
      modal.style.display = 'none';
      if (this.game?.depth3?.showToast) this.game.depth3.showToast(`Solicitud enviada a ${nick}.`, 3000);
    };
    document.getElementById('btn-insp-invite-duo').onclick = () => {
      modal.style.display = 'none';
      this.inviteDuo(nick);
    };
  }

  // Pinta ● conectado / ▶ jugando / ● desconectado en la esquina inferior izquierda de cada icono
  _paintPresence() {
    const mp = this.game && this.game.multiplayer;
    document.querySelectorAll('.status-dot[data-presence-nick]').forEach((el) => {
      const st = mp && mp.presenceOf ? mp.presenceOf(el.dataset.presenceNick) : 'offline';
      el.textContent = st === 'playing' ? '▶' : st === 'online' ? '●' : '●';
      el.title = st === 'playing' ? 'Jugando' : st === 'online' ? 'Conectado' : 'Desconectado';
    });
  }

  _applyFriendsTab() {
    const tab = this._friendsTab || 'amigos';
    const list = document.getElementById('fr-list');
    const inc = document.getElementById('fr-incoming');
    const out = document.getElementById('fr-outgoing');
    const auto = document.querySelector('.fr-auto-row');
    const badge = document.getElementById('fr-requests-badge');
    const pending = (this.incomingRequests || []).length;
    if (badge) { badge.textContent = String(pending); badge.hidden = pending === 0; }
    const bf = document.getElementById('fr-tab-friends');
    const br = document.getElementById('fr-tab-requests');
    if (bf) bf.onclick = () => { this._friendsTab = 'amigos'; this._applyFriendsTab(); };
    if (br) br.onclick = () => { this.renderIncoming(); this.renderOutgoing(); this._friendsTab = 'solicitudes'; this._applyFriendsTab(); };
    if (bf) bf.classList.toggle('active', tab === 'amigos');
    if (br) br.classList.toggle('active', tab === 'solicitudes');
    if (list) list.style.display = tab === 'amigos' ? '' : 'none';
    if (inc) inc.style.display = tab === 'solicitudes' ? '' : 'none';
    if (out) out.style.display = tab === 'solicitudes' ? '' : 'none';
    if (auto) auto.style.display = tab === 'solicitudes' ? 'flex' : 'none';
    if (tab === 'solicitudes' && inc && !inc.innerHTML && out && !out.innerHTML) {
      inc.innerHTML = '<p class="fr-empty">No tienes solicitudes pendientes.</p>';
    }
  }

  renderFriends() {
    if (!this._presenceTimer) this._presenceTimer = setInterval(() => { if (!this._inMatch()) this._paintPresence(); }, 2500);
    const set = (id, text) => { const n = document.getElementById(id); if (n) n.textContent = text; };
    set('fr-my-id', this.identity.id);
    const list = document.getElementById('fr-list'); if (!list) return;
    this.loadRecentAccounts();
    const accepted = (this.friends || []).filter(f => f.status === 'aceptada' && f.nick);
    const row = f => `
      <div class="fr-row"><div style="position:relative;display:inline-block;">${avatarChip(f.nick || f.id, 'md')}<span class="status-dot" data-presence-nick="${esc(f.nick || '')}"></span></div>
      <div class="fr-info"><b>${esc(f.nick || 'Jugador')}</b><small>${esc(f.id || 'Cuenta vinculada')}</small></div>
      <span class="fr-status st-aceptada">Amigos</span>
      <button class="btn" data-invite="${esc(f.nick)}" type="button">INVITAR</button>
      <button class="btn" data-watch="${esc(f.nick)}" type="button">VER EN VIVO</button>
      <button class="btn" data-gift="${esc(f.nick)}" type="button">REGALAR ●</button>
      <button class="btn" data-remove="${esc(f.key)}" type="button" style="color:#ff6b6b;border-color:rgba(255,107,107,0.4);">ELIMINAR</button></div>`;
    list.innerHTML = accepted.length ? accepted.map(row).join('') : '<p class="fr-empty">Aún no tienes amigos aceptados. Comparte tu ID o añade el de un compañero.</p>';
    this._renderAutoAccept(list);
    this._paintPresence();
    this._applyFriendsTab();
  }

  renderOutgoing() {
    const list = document.getElementById('fr-list'); if (!list) return;
    let box = document.getElementById('fr-outgoing');
    if (!box) { box = document.createElement('div'); box.id = 'fr-outgoing'; list.parentNode.insertBefore(box, list.nextSibling); }
    const rows = (this.outgoingRequests || []).filter(f => f.nick);
    box.innerHTML = rows.length ? `<p class="fr-request-title">SOLICITUDES ENVIADAS (${rows.length})</p>` + rows.map(f => `
      <div class="fr-row"><div class="fr-info"><b>${esc(f.nick)}</b><small>${esc(f.id || 'Cuenta vinculada')}</small></div>
      <span class="fr-status st-enviada">Solicitud enviada</span><button class="btn" data-remove="${esc(f.key)}" type="button">CANCELAR</button></div>`).join('') : '';
    box.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', () => this.removeFriend(btn.dataset.remove)));
  }

  resendFriend(key) {
    const f = (this.outgoingRequests || []).find(x => x.key === key);
    if (!f) return;
    this.toast('La solicitud ya está registrada en el servidor.');
    this.syncFriends();
  }

  // ---------- estadísticas y rango
  renderStats() {
    const s = this.stats;
    const kd = s.deaths > 0 ? (s.kills / s.deaths).toFixed(1) : String(s.kills);
    const cards = [
      ['☠', 'Bajas totales', s.kills],
      ['●', 'Mejor partida (bajas)', s.bestKills],
      ['▣', 'Días máximos', s.maxDays],
      ['⏱', 'Mayor tiempo vivo', fmtTime(s.maxTime)],
      ['●', 'Tiempo total jugado', fmtTime(s.timeTotal)],
      ['▶', 'Partidas jugadas', s.matches],
      ['☠', 'Muertes', s.deaths],
      ['●', 'Extracciones', s.victories],
      ['●', 'Bajas por muerte', kd],
      ['●', 'Distancia recorrida', (s.distance / 1000).toFixed(1) + ' km'],
      ['⚔', 'Armas conseguidas', `${this.ownedCount()} / ${this.allWeapons().length}`],
      ['★', 'XP total', this.xp],
      ['●', 'Rango', `${this.rank.icon} ${this.rank.name} · ${this.rp} PR`]
    ];
    document.getElementById('stats-grid').innerHTML = cards.map(([icon, label, value]) => `
      <div class="st-card"><span class="st-icon">${icon}</span><small>${label}</small><strong>${esc(value)}</strong></div>`).join('');
    this._paintStatsSource(s);
  }

  // Aviso de origen: estas cifras salen solo de partidas jugadas, nunca de valores inventados
  _paintStatsSource(s) {
    const grid = document.getElementById('stats-grid');
    if (!grid) return;
    let note = document.getElementById('stats-source');
    if (!note) {
      note = document.createElement('p');
      note.id = 'stats-source';
      note.style.cssText = 'grid-column:1/-1;font-size:11px;opacity:.75;margin:10px 0 0;line-height:1.5;';
      grid.insertAdjacentElement('afterend', note);
    }
    let last = 0;
    try { last = Number(localStorage.getItem('deadHorizon.lastSyncAt')) || 0; } catch (e) { /* sin datos */ }
    const when = last ? new Date(last).toLocaleString('es-MX') : 'nunca';
    const issues = [];
    if (s.bestKills > s.kills) issues.push('las bajas de la mejor partida superan las bajas totales');
    if (s.maxTime > s.timeTotal) issues.push('el mayor tiempo vivo supera el tiempo total jugado');
    if (s.matches === 0 && (s.kills > 0 || s.timeTotal > 0)) issues.push('hay bajas o tiempo sin partidas registradas');
    note.textContent = 'Datos reales de tus partidas, guardados en este dispositivo. Última sincronización con la nube: ' + when + '.' +
      (issues.length ? ' Atención: ' + issues.join('; ') + '. Pulsa SINCRONIZAR AHORA en el perfil.' : '');
    note.style.color = issues.length ? '#ffb347' : '';
  }

  renderRank() {
    const r = this.rank;
    const rp = this.rp;
    const set = (id, text) => { const n = document.getElementById(id); if (n) n.textContent = text; };
    set('rk-emblem', r.icon);
    set('rk-name', r.name);
    set('rk-xp', `${rp} PR`);
    const fill = document.getElementById('rk-fill');
    if (r.next) {
      const span = r.next.rp - r.rp;
      const pct = Math.max(0, Math.min(100, ((rp - r.rp) / span) * 100));
      if (fill) fill.style.width = pct + '%';
      set('rk-next', `Faltan ${r.next.rp - rp} PR para ${r.next.name}`);
    } else {
      if (fill) fill.style.width = '100%';
      set('rk-next', 'Has alcanzado el rango máximo.');
    }
    const ladder = document.getElementById('rk-ladder');
    if (ladder) ladder.innerHTML = RANK_STEPS.map((k, i) => `
      <div class="rk-step ${i < r.index ? 'done' : ''} ${i === r.index ? 'now' : ''}">
        <span class="rk-ico">${k.icon}</span>
        <div><b>${esc(k.name)}</b><small>${k.rp} PR</small></div>
        <span class="rk-state">${i < r.index ? '✔' : i === r.index ? 'ACTUAL' : '◆'}</span>
      </div>`).join('');
  }

  // ------------------------------------------------------------------ armas
  allWeapons() {
    const list = (WEAPONS || []).map((w) => ({ id: w.id, name: w.name, cls: w.class, damage: w.damage, rate: w.fireRate, mag: w.magazine, melee: false }));
    for (const m of MELEE_WEAPONS) list.push({ id: 'melee:' + m.id, name: m.name, cls: 'Cuerpo a cuerpo', damage: m.damage, rate: m.speed, mag: 0, melee: true });
    return list;
  }

  isOwned(id) {
    return STARTER_WEAPONS.includes(id) || id === 'melee:knife' || !!this.weaponsSeen[id] || !!(this.armory && this.armory.owned[id]) || !!(this._serverShopState && this._serverShopState.owned && this._serverShopState.owned.includes('wpn:' + id));
  }

  // Precio en monedas según el poder del arma (daño, cadencia y cargador)
  weaponPrice(id) {
    const cat = this._serverShopCatalog;
    if (Array.isArray(cat)) {
      const it = cat.find((x) => x.id === 'wpn:' + id);
      if (it && Number.isFinite(it.price)) return it.price;
    }
    if (!this._priceTable) {
      const power = (w) => w.damage * w.pellets * Math.pow(Math.min(1 / Math.max(w.fireRate, 0.05), 9), 0.5) * Math.pow(w.magazine, 0.12);
      const ps = WEAPONS.map(power);
      const lo = Math.min(...ps), hi = Math.max(...ps);
      this._priceTable = {};
      WEAPONS.forEach((w, i) => {
        const t = (ps[i] - lo) / ((hi - lo) || 1);
        this._priceTable[w.id] = Math.round((150 + Math.pow(t, 1.15) * 1650) / 10) * 10;
      });
    }
    return this._priceTable[id] || 0;
  }

  async buyWeapon(id) {
    const w = this.allWeapons().find((x) => x.id === id);
    if (!w || w.melee || this.isOwned(id)) return;
    const token = this.game?.auth?.token || localStorage.getItem('deadHorizon.authToken');
    if (!token) { this.toast('Inicia sesion para comprar armas.', 3000); return; }
    try {
      const result = await buyShopItem('wpn:' + id, { apiBase: this.apiBase, token });
      this.armory.owned[id] = true;
      writeJSON(K_ARMORY, this.armory);
      if (this._serverShopState) this._serverShopState = { ...this._serverShopState, coins: result.coins, owned: [...new Set([...(this._serverShopState.owned || []), 'wpn:' + id])] };
      this.setCoins(result.coins);
      this.toast(`Compraste ${w.name}. Equipala en una ranura.`, 3600);
    } catch (err) {
      this.toast(err.message || 'No se pudo comprar el arma.', 3500);
    }
    this.renderWeapons();
    try { this._renderShopView(); } catch (e) { /* tienda no abierta */ }
  }

  equipWeaponSlot(slot, id) {
    const ws = this.game.weapons;
    if (!ws || !this.isOwned(id)) return;
    if (ws.setLoadout(slot, id)) {
      const w = this.allWeapons().find((x) => x.id === id);
      this.toast(`${w ? w.name : id} en la ranura ${slot + 1}.`, 2400);
      try { this.game.updateHUD(); } catch (e) { /* sin HUD */ }
      this.renderWeapons();
    }
  }

  ownedCount() {
    return this.allWeapons().filter((w) => this.isOwned(w.id)).length;
  }

  currentWeaponId() {
    const g = this.game;
    if (g.melee && g.melee.active && g.melee.current) return 'melee:' + g.melee.current.id;
    return g.weapons && g.weapons.current ? g.weapons.current.id : null;
  }

  markWeapon(id) {
    if (!id) return;
    const entry = this.weaponsSeen[id];
    if (!entry) {
      this.weaponsSeen[id] = { first: Date.now(), uses: 1 };
      if (id !== 'm1911' && id !== 'melee:knife') {
        const w = this.allWeapons().find((x) => x.id === id);
        this.toast('Arma conseguida: ' + (w ? w.name : id), 3500);
      }
    } else entry.uses += 1;
    writeJSON(K_WEAPONS, this.weaponsSeen);
  }


  // ------------------------------------------------------------------ CLANES / HERMANDADES
  _loadClans() {
    return Array.isArray(this._serverClans) ? this._serverClans : [];
  }

  async _clanApi(path, { method = 'GET', body, token = this._token() } = {}) {
    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${this.apiBase}${path}`, {
      method, cache: 'no-store', headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : `Error de clanes (HTTP ${response.status}).`);
    return data;
  }

  _invalidateClanCache() {
    this._serverClans = null;
    this._serverMyClan = null;
    this._serverClansToken = null;
    this._serverClansScope = null;
    this._renderClanChatMessages?.();
  }

  async _syncClans(force = false) {
    const token = this._token();
    const scope = accountScope();
    const cacheToken = token || 'guest';
    const isCurrentSession = () => token === this._token() && scope === accountScope();
    const sameSession = this._serverClansToken === cacheToken && this._serverClansScope === scope;
    if (!force && sameSession && Array.isArray(this._serverClans)) {
      return { clans: this._serverClans, clan: this._serverMyClan || null };
    }
    if (!force && this._clanLoadPromise && this._clanLoadToken === cacheToken && this._clanLoadScope === scope) {
      return this._clanLoadPromise;
    }
    this._clanLoadToken = cacheToken;
    this._clanLoadScope = scope;
    const promise = (async () => {
      const list = await this._clanApi('/api/clans', { token: null });
      const mine = token ? await this._clanApi('/api/clans/mine', { token }) : { clan: null };
      if (!isCurrentSession()) return null;
      this._serverClans = Array.isArray(list.clans) ? list.clans : [];
      this._serverMyClan = mine.clan || null;
      this._serverClansToken = cacheToken;
      this._serverClansScope = scope;
      this._clanLoadError = null;
      return { clans: this._serverClans, clan: this._serverMyClan };
    })().catch((error) => {
      if (isCurrentSession()) this._clanLoadError = error;
      throw error;
    }).finally(() => {
      if (this._clanLoadPromise === promise) this._clanLoadPromise = null;
    });
    this._clanLoadPromise = promise;
    return promise;
  }


  _bindClanChat() {
    const K_CLAN_MSGS = 'cloneXit.clanChat.v1';
    const box = document.getElementById('clan-chat-messages');
    const input = document.getElementById('clan-chat-input');
    const sendBtn = document.getElementById('btn-clan-chat-send');

    const clanSessionCurrent = () =>
      this._serverClansToken === (this._token() || 'guest') &&
      this._serverClansScope === accountScope();
    const activeClanKey = () => clanSessionCurrent() && this._serverMyClan
      ? String(this._serverMyClan.id) : null;
    const readClanMessages = () => {
      const key = activeClanKey();
      if (!key) return [];
      const all = readJSON(K_CLAN_MSGS, {});
      return all && !Array.isArray(all) && Array.isArray(all[key]) ? all[key] : [];
    };
    const writeClanMessages = (messages) => {
      const key = activeClanKey();
      if (!key) return;
      const stored = readJSON(K_CLAN_MSGS, {});
      const all = stored && !Array.isArray(stored) ? stored : {};
      all[key] = messages.slice(-40);
      writeJSON(K_CLAN_MSGS, all);
    };
    const renderMsgs = () => {
      if (!box) return;
      const msgs = readClanMessages();
      box.innerHTML = msgs.map((m) => `
        <div style="padding:3px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
          <strong style="color:#7fe0c0;">[${esc(m.tag || 'CLAN')}] ${esc(m.from)}</strong> <span style="font-size:9px;color:#8c9d8c;">${esc(m.time || '')}</span>
          <div style="color:#e6efe2;margin-top:2px;">${esc(m.text)}</div>
        </div>
      `).join('') || '<small style="color:#829083;">Los mensajes de este clan aparecerán aquí.</small>';
      box.scrollTop = box.scrollHeight;
    };
    this._renderClanChatMessages = renderMsgs;

    let clanChatPending = false;
    let pendingClanText = '';
    let clanChatTimeout = null;
    const resetClanChatPending = () => {
      clanChatPending = false;
      pendingClanText = '';
      if (clanChatTimeout) clearTimeout(clanChatTimeout);
      clanChatTimeout = null;
      if (sendBtn) {
        sendBtn.disabled = false;
        sendBtn.textContent = 'ENVIAR';
      }
    };
    const send = () => {
      if (!input || clanChatPending) return;
      const text = input.value.trim().slice(0, 240);
      if (!text) return;
      const myClan = clanSessionCurrent() ? (this._serverMyClan || null) : null;
      if (!myClan) {
        this.game?.depth3?.showToast?.('Debes pertenecer a un clan sincronizado para usar este chat.', 3200);
        return;
      }
      if (!this.game?.multiplayer?.isConnected) {
        this.game?.depth3?.showToast?.('Conéctate al servidor para enviar mensajes del clan.', 3200);
        return;
      }
      clanChatPending = true;
      pendingClanText = text;
      input.value = '';
      if (sendBtn) {
        sendBtn.disabled = true;
        sendBtn.textContent = 'ENVIANDO…';
      }
      this.game.multiplayer.send({ type: 'clan_chat', text });
      clanChatTimeout = setTimeout(() => {
        if (!clanChatPending) return;
        resetClanChatPending();
        if (clanSessionCurrent()) {
          input.value = pendingClanText || text;
          this.game?.depth3?.showToast?.('No llegó confirmación del servidor. Inténtalo de nuevo.', 3200);
        }
      }, 5000);
    };

    sendBtn?.addEventListener('click', send);
    input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });

    // Escuchar mensajes de clan entrantes del WebSocket
    if (this.game?.multiplayer) {
      this.game.multiplayer.on('clan_chat', (d) => {
        if (!clanSessionCurrent() || !this._serverMyClan || !d || typeof d.text !== 'string') return;
        const msgs = readClanMessages();
        msgs.push({ from: d.from, tag: this._serverMyClan.tag || 'CLAN', text: d.text.slice(0, 240), time: 'Ahora' });
        writeClanMessages(msgs);
        renderMsgs();
      });
      this.game.multiplayer.on('clan_chat_sent', (d) => {
        if (!clanSessionCurrent() || !this._serverMyClan || !d || typeof d.text !== 'string') return;
        resetClanChatPending();
        const now = new Date();
        const time = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        const msgs = readClanMessages();
        msgs.push({ from: d.from || this.identity?.nick || 'Jugador', tag: this._serverMyClan.tag || 'CLAN', text: d.text.slice(0, 240), time });
        writeClanMessages(msgs);
        renderMsgs();
        this.game?.audio?.noiseBurst?.(0.08, 900, 1.5, 0.12);
      });
      this.game.multiplayer.on('clan_chat_error', (d) => {
        if (!clanSessionCurrent()) return;
        const retryText = pendingClanText;
        resetClanChatPending();
        if (retryText && input && !input.value) input.value = retryText;
        this.game?.depth3?.showToast?.(d?.error || 'No se pudo enviar el mensaje del clan.', 3200);
      });
      this.game.multiplayer.on('clan_war_error', (d) => {
        if (!clanSessionCurrent()) return;
        this.game?.depth3?.showToast?.(d?.error || 'No se pudo iniciar el aviso de guerra del clan.', 3200);
      });
    }

    renderMsgs();
  }


  // ------------------------------------------------------------------ TIENDA Y MONEDAS
  get coins() {
    return getRewardWallet().coins;
  }

  setCoins(val) {
    const c = Math.max(0, Math.floor(val));
    if (!setWalletCoins(c)) {
      this.game?.depth3?.showToast?.('No se pudieron guardar las monedas. Inténtalo de nuevo.', 3000);
      return false;
    }
    const el = document.getElementById('shop-coins-val');
    if (el) el.innerHTML = `<i class="px-ico coin"></i>${c} MONEDAS`;
    return true;
  }

  _paintServerShopBalance(coins, status = 'SYNC') {
    const el = document.getElementById('shop-server-coins-val');
    if (!el) return;
    if (Number.isSafeInteger(coins) && coins >= 0) el.innerHTML = `<i class="px-ico coin"></i>${coins} · ${esc(status)}`; else el.textContent = status;
  }

  async _ensureServerShopState(token, force = false) {
    if (!token || token === 'test-local') throw new Error('Inicia sesión para comprar equipo sincronizado.');
    const scope = accountScope();
    const isCurrentSession = createSessionGuard(() => this._token(), accountScope, token, scope);
    if (!isCurrentSession()) throw new Error('La sesión cambió durante la consulta.');
    const sameSession = this._serverShopToken === token && this._serverShopScope === scope;
    if (!force && this._serverShopState && sameSession) return this._serverShopState;
    if (!force && this._serverShopStatePromise && sameSession) return this._serverShopStatePromise;

    this._serverShopToken = token;
    this._serverShopScope = scope;
    this._serverShopState = null;
    const promise = getShopState({ apiBase: this.apiBase, token }).then((state) => {
      if (!isCurrentSession()) throw new Error('La sesión cambió durante la consulta.');
      this._serverShopState = state;
      this._paintServerShopBalance(state.coins);
      if (state.banner && state.banner !== 'default' && this.profileExtra?.banner !== state.banner) {
        this.profileExtra.banner = state.banner;
        writeJSON('cloneXit.profileExtra.v1', this.profileExtra);
      }
      return state;
    }).finally(() => {
      if (this._serverShopStatePromise === promise) this._serverShopStatePromise = null;
    });
    this._serverShopStatePromise = promise;
    return promise;
  }

  async _ensureServerShopCatalog(token, force = false) {
    const scope = accountScope();
    const isCurrentSession = createSessionGuard(() => this._token(), accountScope, token, scope);
    if (!isCurrentSession()) throw new Error('La sesión cambió durante la consulta.');
    const sameSession = this._serverShopCatalogToken === token && this._serverShopCatalogScope === scope;
    if (!force && this._serverShopCatalog && sameSession) return this._serverShopCatalog;
    if (!force && this._serverShopCatalogPromise && sameSession) return this._serverShopCatalogPromise;
    this._serverShopCatalogToken = token;
    this._serverShopCatalogScope = scope;
    const promise = getShopCatalog({ apiBase: this.apiBase, token }).then((catalog) => {
      if (!isCurrentSession()) throw new Error('La sesión cambió durante la consulta.');
      this._serverShopCatalog = catalog;
      return catalog;
    }).finally(() => {
      if (this._serverShopCatalogPromise === promise) this._serverShopCatalogPromise = null;
    });
    this._serverShopCatalogPromise = promise;
    return promise;
  }

  _renderGear() {
    const grid = document.getElementById('shop-gear-grid');
    if (!grid) return;
    const auth = this.game?.auth;
    const token = auth?.token;
    const user = auth?.user;
    const validSession = !!token && token !== 'test-local' && !user?.isTest;
    if (!validSession) this._paintServerShopBalance(null, 'INICIA SESIÓN');
    else if (this._serverShopToken !== token || !this._serverShopState) this._paintServerShopBalance(null, 'CARGANDO');
    const sights = this.game.sights, fm = this.game.fireModes;
    const state = validSession && this._serverShopToken === token ? this._serverShopState : null;
    const loading = validSession && !state;
    const GEAR = [
      { id: 'nv', icon: '◉', color: '#39ff6b', bg: 'radial-gradient(circle,#0f3a1c,#030a05)', name: 'Mira nocturna 3×', price: 350, owned: !!(sights && sights.nvUnlocked) || !!state?.owned.includes('nv'),
        desc: 'Visión nocturna: ves a los infectados en la oscuridad. También se encuentra en cajas militares e industriales, se fabrica en la mesa de trabajo y hay 5 en la caja de la base.',
        activate: () => { if (sights && !sights.nvUnlocked) sights.unlockNight(); return !!sights?.nvUnlocked; }, msg: '¡Mira nocturna desbloqueada! Elígela en el botón de zoom en partida.' },
      { id: 'sup', icon: '▬', color: '#9fb4bd', bg: 'radial-gradient(circle,#26323a,#080b0d)', name: 'Silenciador universal', price: 250, owned: !!(fm && fm.unlocked) || !!state?.owned.includes('sup'),
        desc: 'Sirve para todas las armas de fuego. Activo: el ruido de los disparos baja un 70 % y el daño un 8 %. También se encuentra en cajas y se fabrica en la mesa de trabajo.',
        activate: () => { if (fm && !fm.unlocked) fm.unlockSuppressor(); return !!fm?.unlocked; }, msg: '¡Silenciador instalado! Actívalo con el botón ♪ en partida.' }
    ];

    if (validSession && !state && !this._serverShopStatePromise) {
      this._ensureServerShopState(token).then(() => this._renderGear()).catch((err) => {
        console.warn('No se pudo cargar el estado de la tienda:', err);
        if (this.game?.auth?.token === token) {
          this._paintServerShopBalance(null, 'SIN CONEXIÓN');
          grid.innerHTML = '<p style="color:#c9a9a0;font-size:12px;">No se pudo conectar con la tienda. Comprueba tu conexión e inténtalo de nuevo.</p><button type="button" class="btn" data-shop-retry>REINTENTAR</button>';
          grid.querySelector('[data-shop-retry]')?.addEventListener('click', () => {
            this._ensureServerShopState(token, true).then(() => this._renderGear()).catch(() => this._renderGear());
          });
        }
      });
    }

    const canBuy = validSession && !!state;
    grid.innerHTML = GEAR.map((it) => {
      const owned = it.owned;
      const label = owned ? 'DESBLOQUEADO ✓' : loading ? 'CARGANDO…' : !validSession ? 'INICIA SESIÓN' : !state ? 'NO DISPONIBLE' : 'COMPRAR';
      return `<div style="background:#131c18;border:1px solid ${owned ? '#c7ff3d' : 'rgba(255,255,255,0.1)'};border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;">
      <div style="height:55px;border-radius:8px;background:${it.bg};border:1px solid ${it.color}55;display:grid;place-items:center;font-size:26px;color:${it.color};">${it.icon}</div>
      <div><strong style="color:#f1f5ee;font-size:13px;display:block;">${it.name}</strong>
      <small style="color:#8c9d8c;font-size:10px;">${it.desc}</small></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;">
        <span style="color:#ffd453;font-size:12px;font-weight:700;">◉ ${it.price}</span>
        <button class="btn primary" data-gear-buy="${it.id}" type="button" style="font-size:10px;padding:5px 12px;" ${owned || !canBuy ? 'disabled' : ''}>${label}</button>
      </div></div>`;
    }).join('');

    grid.querySelectorAll('[data-gear-buy]').forEach((btn) => btn.addEventListener('click', async () => {
      const it = GEAR.find((x) => x.id === btn.dataset.gearBuy);
      if (!it || it.owned || btn.disabled || btn.dataset.pending === '1') return;
      const purchaseToken = this.game?.auth?.token;
      if (!purchaseToken || purchaseToken !== token || !this._serverShopState) {
        this.game?.depth3?.showToast?.('La tienda no está sincronizada. Vuelve a intentarlo.', 3000);
        return;
      }
      btn.dataset.pending = '1';
      btn.disabled = true;
      btn.textContent = 'PROCESANDO…';
      try {
        // El servidor decide precio, saldo y propiedad; el cliente solo envía el ID del artículo.
        const result = await buyShopItem(it.id, { apiBase: this.apiBase, token: purchaseToken });
        if (this.game?.auth?.token !== purchaseToken) return;
        this._serverShopState = { ...this._serverShopState, coins: result.coins, owned: [...new Set([...this._serverShopState.owned, result.itemId])] };
        this._paintServerShopBalance(result.coins);
        if (!it.activate()) throw new Error('Compra confirmada, pero el equipo no pudo activarse localmente. Vuelve a abrir el inventario.');
        this._renderGear(); this._renderShopView();
        this.game?.depth3?.showToast?.(it.msg, 4000);
      } catch (err) {
        if (this.game?.auth?.token === purchaseToken) {
          this.game?.depth3?.showToast?.(err.message || 'No se pudo completar la compra.', 3500);
          this._renderGear();
        }
      }
    }));
  }

  renderShop() {
    this._renderShopLegacy();
    try { this._renderShopView(); } catch (err) { console.warn('Vista de tienda no disponible', err); }
  }

  // Catálogo con la misma interfaz que Armas: vista previa a la izquierda y tarjetas a la derecha
  _renderShopView() {
    const grid = document.getElementById('shop-grid');
    if (!grid) return;
    const items = [];
    const txt = (el, sel) => { const n = el.querySelector(sel); return n ? n.textContent.trim() : ''; };
    // Cofres
    document.querySelectorAll('#shop-legacy .btn-open-crate').forEach((btn) => {
      const card = btn.closest('div[style*="background:#131c18"]');
      if (!card) return;
      items.push({
        key: 'crate:' + btn.dataset.crate, cat: 'cofres', icon: card.firstElementChild ? card.firstElementChild.textContent.trim() : '▣', art: null,
        name: txt(card, 'strong'), desc: txt(card, 'small'), price: parseInt(btn.dataset.price, 10), label: 'ABRIR', state: 'buy', btn
      });
    });
    // Banners de perfil
    document.querySelectorAll('#shop-legacy #shop-items-grid > div').forEach((card) => {
      const btn = card.querySelector('button');
      const art = card.firstElementChild && card.firstElementChild.style ? card.firstElementChild.style.background : '';
      const priceTxt = txt(card, 'span');
      const price = parseInt((priceTxt.match(/\d+/) || ['0'])[0], 10);
      const lbl = btn ? btn.textContent.trim() : '';
      items.push({
        key: 'banner:' + (btn ? btn.dataset.bannerId : txt(card, 'strong')), cat: 'banners', icon: '●', art,
        name: txt(card, 'strong'), desc: txt(card, 'small'), price, label: lbl || 'COMPRAR',
        state: btn && btn.classList.contains('btn-shop-equip') ? (/EQUIPADO/.test(lbl) ? 'equipped' : 'owned') : 'buy', btn
      });
    });
    // Equipo táctico
    document.querySelectorAll('#shop-legacy #shop-gear-grid > div').forEach((card) => {
      const btn = card.querySelector('button');
      const artEl = card.firstElementChild;
      const price = parseInt((txt(card, 'span').match(/\d+/) || ['0'])[0], 10);
      items.push({
        key: 'gear:' + (btn ? btn.dataset.gearBuy : txt(card, 'strong')), cat: 'equipo', icon: artEl ? artEl.textContent.trim() : '◉', art: artEl ? artEl.style.background : '',
        pixel: ({ nv: 'nv_scope', sup: 'suppressor_kit' })[btn ? btn.dataset.gearBuy : ''] || null,
        color: artEl ? artEl.style.color : '', name: txt(card, 'strong'), desc: txt(card, 'small'), price,
        label: btn ? btn.textContent.trim() : 'COMPRAR', state: btn && btn.disabled ? 'owned' : 'buy', btn
      });
    });
    // Armas: las 132 del arsenal, compra por servidor con la moneda única
    for (const w of this.allWeapons()) {
      if (w.melee) continue;
      const own = this.isOwned(w.id);
      const slot = this.game.weapons && this.game.weapons.loadout ? this.game.weapons.loadout.indexOf(w.id) : -1;
      items.push({
        key: 'wpn:' + w.id, cat: 'armas', icon: '⚔', art: null, weaponId: w.id,
        name: w.name, desc: `${w.cls} · Daño ${w.damage} · Cargador ${w.mag}`,
        price: this.weaponPrice(w.id),
        label: slot >= 0 ? 'EN RANURA ' + (slot + 1) : own ? 'EQUIPAR' : 'COMPRAR',
        state: slot >= 0 ? 'equipped' : own ? 'owned' : 'buy', btn: null
      });
    }
    const TABS = [['armas', 'Armas'], ['cofres', 'Cofres'], ['banners', 'Banners'], ['equipo', 'Equipo']];
    this._shopTab = (!this._shopTab || this._shopTab === 'todo') ? 'armas' : this._shopTab;
    document.getElementById('shop-tabs').innerHTML = TABS.map(([k, n]) => `<button class="tab ${k === this._shopTab ? 'active' : ''}" data-shop-tab="${k}" type="button">${n}</button>`).join('');
    const list = items.filter((i) => this._shopTab === 'todo' || i.cat === this._shopTab);
    if (!this._shopSel || !list.some((i) => i.key === this._shopSel)) this._shopSel = (list[0] || {}).key;
    const stateTxt = (i) => i.state === 'equipped' ? 'EQUIPADO' : i.state === 'owned' ? (i.cat === 'banners' ? 'TUYO' : 'DESBLOQUEADO') : `<i class="px-ico coin"></i>${i.price}`;
    grid.innerHTML = list.length ? list.map((i) => `<div class="wp-card ${i.state !== 'buy' ? 'owned' : ''} ${i.key === this._shopSel ? 'selected' : ''}" data-shop-key="${esc(i.key)}">
      <span class="wp-icon wp-3d${i.pixel ? ' pixel-item-icon' : ''}" ${i.pixel ? 'data-pixel-item="' + esc(i.pixel) + '"' : ''} style="${i.art && !i.pixel ? 'background:' + i.art + ';' : ''}${i.color ? 'color:' + i.color + ';' : ''}font-size:16px;">${(i.art && i.cat === 'banners') || i.pixel ? '' : esc(i.icon)}</span>
      <div class="wp-info"><b>${esc(i.name)}</b><small>${i.cat === 'armas' ? esc(i.desc) : i.cat === 'cofres' ? 'Cofre' : i.cat === 'banners' ? 'Banner de perfil' : 'Equipo táctico'}</small></div>
      <span class="wp-state">${stateTxt(i)}</span></div>`).join('')
      : `<p style="color:#9da99e;font-size:12px;padding:12px;">${this._shopTab === 'banners' ? 'Cargando banners…' : 'No hay artículos en esta sección.'}</p>`;
    const sel = list.find((i) => i.key === this._shopSel);
    const art = document.getElementById('shop-stage-art');
    if (sel) {
      art.style.background = sel.pixel ? 'radial-gradient(circle at 50% 40%, rgba(60,90,70,0.45), rgba(8,12,10,0.4))' : (sel.art || 'radial-gradient(circle at 50% 40%, rgba(60,90,70,0.45), rgba(8,12,10,0.4))');
      art.style.color = sel.color || '';
      art.classList.toggle('pixel-item-icon', !!sel.pixel);
      if (sel.pixel) art.dataset.pixelItem = sel.pixel; else delete art.dataset.pixelItem;
      art.textContent = (sel.art && sel.cat === 'banners') || sel.pixel ? '' : sel.icon;
      document.getElementById('shop-stage-name').textContent = sel.name;
      document.getElementById('shop-stage-desc').textContent = sel.desc;
      document.getElementById('shop-stage-price').innerHTML = sel.state === 'buy' ? `<i class="px-ico coin"></i>${Number(sel.price) || 0}` : (sel.state === 'equipped' ? 'EQUIPADO ✓' : 'YA LO TIENES ✓');
      const b = document.getElementById('shop-stage-btn');
      b.textContent = sel.label;
      b.disabled = sel.state === 'equipped' || (sel.cat === 'equipo' && sel.state === 'owned');
      b.onclick = () => {
        if (b.disabled) return;
        if (sel.cat === 'armas') {
          if (sel.state === 'buy') { b.disabled = true; b.textContent = 'PROCESANDO…'; this.buyWeapon(sel.weaponId); }
          else if (sel.state === 'owned') {
            const w = this.allWeapons().find((x) => x.id === sel.weaponId);
            const slot = w && w.cls === 'Pistola' ? 0 : w && w.cls === 'Escopeta' ? 2 : 1;
            this.equipWeaponSlot(slot, sel.weaponId); this._renderShopView();
          }
          return;
        }
        if (sel.btn) sel.btn.click();
      };
    } else {
      art.style.background = 'radial-gradient(circle at 50% 40%, rgba(60,90,70,0.45), rgba(8,12,10,0.4))';
      art.classList.remove('pixel-item-icon');
      delete art.dataset.pixelItem;
      art.textContent = '◉';
      document.getElementById('shop-stage-name').textContent = this._shopTab === 'banners' ? 'Banners' : 'Tienda';
      document.getElementById('shop-stage-desc').textContent = this._shopTab === 'banners' ? 'Sincronizando con el servidor…' : '';
      document.getElementById('shop-stage-price').textContent = '';
      const b = document.getElementById('shop-stage-btn');
      b.textContent = 'CARGANDO…';
      b.disabled = true;
      b.onclick = null;
    }
    document.getElementById('shop-tabs').onclick = (e) => {
      const t = e.target.closest('[data-shop-tab]'); if (!t) return;
      this._shopTab = t.dataset.shopTab; this._shopSel = null; this._renderShopView();
    };
    grid.onclick = (e) => {
      const c = e.target.closest('[data-shop-key]'); if (!c) return;
      this._shopSel = c.dataset.shopKey; this._renderShopView();
    };
  }

  _renderShopLegacy() {
    this._renderGear();
    const el = document.getElementById('shop-coins-val');
    if (el) el.innerHTML = `<i class="px-ico coin"></i>${this.coins} · COFRES Y ARMAS`;

    const K_UNLOCKED_BANNERS = 'cloneXit.unlockedBanners.v1';
    const fallbackCatalog = [
      { id: 'neon', name: 'Cyberpunk Neón', price: 200, category: 'banner', css: 'url(assets/banners/img02.jpg) center/cover no-repeat', description: 'Estilo nocturno de alta tecnología para tu perfil.' },
      { id: 'gold', name: 'Oro de Élite', price: 350, category: 'banner', css: 'url(assets/banners/img03.jpg) center/cover no-repeat', description: 'Brillo metálico dorado para supervivientes legendarios.' },
      { id: 'crimson', name: 'Carmesí Radioactivo', price: 250, category: 'banner', css: 'url(assets/banners/img04.jpg) center/cover no-repeat', description: 'Rojo vivo con textura de advertencia biológica.' },
      { id: 'toxic', name: 'Zona Biohazard', price: 180, category: 'banner', css: 'url(assets/banners/img05.jpg) center/cover no-repeat', description: 'Verde militar con residuos tóxicos.' },
      { id: 'void', name: 'Vacío Cósmico', price: 400, category: 'banner', css: 'url(assets/banners/img07.jpg) center/cover no-repeat', description: 'Fondo oscuro con gradiente nebulosa profunda.' },
      { id: 'ice', name: 'Escarcha Polar', price: 180, category: 'banner', css: 'url(assets/banners/img08.jpg) center/cover no-repeat', description: 'Hielo glacial para un perfil gélido y táctico.' },
      { id: 'pin01', name: 'Pin 01', price: 150, category: 'banner', css: 'url(assets/pins/04186fe77ac17ee679e4408b4db207ef.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (01).' },
      { id: 'pin02', name: 'Pin 02', price: 180, category: 'banner', css: 'url(assets/pins/0e24347a50e8f89a1b9a165b867edc72.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (02).' },
      { id: 'pin03', name: 'Pin 03', price: 200, category: 'banner', css: 'url(assets/pins/15ce58fe2936da9697804865893b75f5.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (03).' },
      { id: 'pin04', name: 'Pin 04', price: 220, category: 'banner', css: 'url(assets/pins/188fb711bfdfec8b7b924ee7b6943da8.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (04).' },
      { id: 'pin05', name: 'Pin 05', price: 150, category: 'banner', css: 'url(assets/pins/272e0fdb1a64de9493fe71bdb78837bf.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (05).' },
      { id: 'pin06', name: 'Pin 06', price: 180, category: 'banner', css: 'url(assets/pins/2e57cbe5353f6731a8debf3f958e07c2.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (06).' },
      { id: 'pin07', name: 'Pin 07', price: 200, category: 'banner', css: 'url(assets/pins/39a623a20b97d94188c6c4540fe14ecd.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (07).' },
      { id: 'pin08', name: 'Pin 08', price: 220, category: 'banner', css: 'url(assets/pins/61963e49454608599dad68759d4ead84.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (08).' },
      { id: 'pin09', name: 'Pin 09', price: 150, category: 'banner', css: 'url(assets/pins/62f0f4049e8541b89cb4fca127b2c4cc.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (09).' },
      { id: 'pin10', name: 'Pin 10', price: 180, category: 'banner', css: 'url(assets/pins/6854cbb93e60d58277a69cbfc9b0ddf8.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (10).' },
      { id: 'pin11', name: 'Pin 11', price: 200, category: 'banner', css: 'url(assets/pins/9861e5cf14604a192bba92662cd65b31.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (11).' },
      { id: 'pin12', name: 'Pin 12', price: 220, category: 'banner', css: 'url(assets/pins/ac56e261c51596e1cf2eac3c9cb27a4b.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (12).' },
      { id: 'pin13', name: 'Pin 13', price: 150, category: 'banner', css: 'url(assets/pins/b165441bc299788a9801e77d1940b97f.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (13).' },
      { id: 'pin14', name: 'Pin 14', price: 180, category: 'banner', css: 'url(assets/pins/da0b1f969afd7e454317e41857b8607b.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (14).' },
      { id: 'pin15', name: 'Pin 15', price: 200, category: 'banner', css: 'url(assets/pins/e7a47cc5be7b4b60c2210a5036cbc26c.webp) center/cover no-repeat', description: 'Diseño exclusivo pin para tu perfil (15).' },
      { id: 'bnr01', name: 'Banner 01', price: 200, category: 'banner', css: 'url(assets/banners/043173c99049c4001f6eeb2d59ff7bb7.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (01).' },
      { id: 'bnr02', name: 'Banner 02', price: 240, category: 'banner', css: 'url(assets/banners/096ce6773d3cd152bf89579fef0f1e31.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (02).' },
      { id: 'bnr03', name: 'Banner 03', price: 280, category: 'banner', css: 'url(assets/banners/16183a4c0d460702a8fe20815e673602.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (03).' },
      { id: 'bnr04', name: 'Banner 04', price: 320, category: 'banner', css: 'url(assets/banners/18303ddb424b4be3dc1ee46bdfc052ae.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (04).' },
      { id: 'bnr05', name: 'Banner 05', price: 350, category: 'banner', css: 'url(assets/banners/3725393b5d7e6d6bfccbf1f2a0eef82e.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (05).' },
      { id: 'bnr06', name: 'Banner 06', price: 200, category: 'banner', css: 'url(assets/banners/4a6b1b0660c069ac8a4197bd4e2f55fe.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (06).' },
      { id: 'bnr07', name: 'Banner 07', price: 240, category: 'banner', css: 'url(assets/banners/71d2b62a980bd82ef377c4a7eb94d213.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (07).' },
      { id: 'bnr08', name: 'Banner 08', price: 280, category: 'banner', css: 'url(assets/banners/7cba4998eeb298609e66e08f5aef35d6.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (08).' },
      { id: 'bnr09', name: 'Banner 09', price: 320, category: 'banner', css: 'url(assets/banners/91ccfe69e28806ea4c2921019deb8e5e.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (09).' },
      { id: 'bnr10', name: 'Banner 10', price: 350, category: 'banner', css: 'url(assets/banners/b7c0461aa54e43b828555d808c7ce908.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (10).' },
      { id: 'bnr11', name: 'Banner 11', price: 200, category: 'banner', css: 'url(assets/banners/c150321cd8c27063d79a40d8b020aee6.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (11).' },
      { id: 'bnr12', name: 'Banner 12', price: 240, category: 'banner', css: 'url(assets/banners/d3fd6235343053cd6cc8d76806f0f698.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (12).' },
      { id: 'bnr13', name: 'Banner 13', price: 280, category: 'banner', css: 'url(assets/banners/dd2e2e46c87549f1de41f022d674bc20.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (13).' },
      { id: 'bnr14', name: 'Banner 14', price: 320, category: 'banner', css: 'url(assets/banners/f595688479cf14043641680a32aacb66.webp) center/cover no-repeat', description: 'Diseño exclusivo banner para tu perfil (14).' },
    ];
    const grid = document.getElementById('shop-items-grid');
    if (!grid) return;

    const auth = this.game?.auth;
    const token = auth?.token;
    const validSession = !!token && token !== 'test-local' && !auth?.user?.isTest;
    const scope = accountScope();
    const currentState = validSession && this._serverShopToken === token && this._serverShopScope === scope
      ? this._serverShopState : null;
    const currentCatalog = validSession && this._serverShopCatalogToken === token && this._serverShopCatalogScope === scope
      ? this._serverShopCatalog : null;
    const catalog = (currentCatalog || fallbackCatalog).filter((item) => item.category === 'banner');

    if (validSession && (!currentState || !currentCatalog)) {
      grid.innerHTML = '<p style="color:#9da99e;font-size:12px;">Sincronizando banners y saldo con el servidor…</p>';
      Promise.all([this._ensureServerShopState(token), this._ensureServerShopCatalog(token)]).then(() => {
        if (this._token() !== token || accountScope() !== scope) return;
        this._renderShopLegacy();
        this._renderShopView();
      }).catch((err) => {
        if (this._token() !== token || accountScope() !== scope) return;
        grid.innerHTML = '<p style="color:#c9a9a0;font-size:12px;">No se pudo cargar la tienda sincronizada. Revisa tu conexión e inténtalo de nuevo.</p><button type="button" class="btn" data-banner-retry>REINTENTAR</button>';
        grid.querySelector('[data-banner-retry]')?.addEventListener('click', () => {
          Promise.all([this._ensureServerShopState(token, true), this._ensureServerShopCatalog(token, true)])
            .then(() => { if (this._token() === token && accountScope() === scope) { this._renderShopLegacy(); this._renderShopView(); } })
            .catch(() => {});
        });
      });
      return;
    }

    const owned = new Set(currentState?.owned || []);
    const equipped = currentState?.banner || 'default';
    grid.innerHTML = catalog.map((item) => {
      const isOwned = owned.has(item.id);
      const isEquipped = equipped === item.id;
      const canAct = validSession && !!currentState;
      const button = isOwned
        ? `<button class="btn ${isEquipped ? 'primary' : ''} btn-shop-equip" data-banner-id="${esc(item.id)}" type="button" style="font-size:10px;padding:5px 12px;" ${!canAct || isEquipped ? 'disabled' : ''}>${isEquipped ? 'EQUIPADO ✓' : 'EQUIPAR'}</button>`
        : `<button class="btn primary btn-shop-buy" data-banner-id="${esc(item.id)}" data-price="${item.price}" type="button" style="font-size:10px;padding:5px 12px;" ${!canAct ? 'disabled' : ''}>${validSession ? 'COMPRAR' : 'INICIA SESIÓN'}</button>`;
      return `
        <div style="background:#131c18;border:1px solid ${isEquipped ? '#c7ff3d' : 'rgba(255,255,255,0.1)'};border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;">
          <div style="height:55px;border-radius:8px;background:${esc(item.css || 'linear-gradient(120deg,#18221d,#39483e)')};border:1px solid rgba(255,255,255,0.2);"></div>
          <div><strong style="color:#f1f5ee;font-size:13px;display:block;">${esc(item.name)}</strong>
            <small style="color:#8c9d8c;font-size:10px;">${esc(item.description || '')}</small></div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;">
            <span style="color:#ffd453;font-size:12px;font-weight:700;">◉ ${item.price}</span>
            ${button}
          </div>
        </div>`;
    }).join('');

    grid.querySelectorAll('.btn-shop-buy').forEach((btn) => btn.addEventListener('click', async (event) => {
      const id = event.currentTarget.dataset.bannerId;
      const purchaseToken = this.game?.auth?.token;
      const purchaseScope = accountScope();
      const isCurrentSession = createSessionGuard(() => this._token(), accountScope, purchaseToken, purchaseScope);
      if (!isCurrentSession() || !this._serverShopState || event.currentTarget.disabled) return;
      event.currentTarget.disabled = true;
      event.currentTarget.textContent = 'PROCESANDO…';
      try {
        const result = await buyShopItem(id, { apiBase: this.apiBase, token: purchaseToken });
        if (!isCurrentSession()) return;
        this._serverShopState = {
          ...this._serverShopState,
          coins: result.coins,
          owned: [...new Set([...this._serverShopState.owned, result.itemId])]
        };
        this._paintServerShopBalance(result.coins);
        try {
          const equippedResult = await equipShopBanner(id, { apiBase: this.apiBase, token: purchaseToken });
          if (!isCurrentSession()) return;
          this._serverShopState = { ...this._serverShopState, banner: equippedResult.banner };
          this.profileExtra.banner = equippedResult.banner;
          writeJSON('cloneXit.profileExtra.v1', this.profileExtra);
          const unlocked = [...new Set(['default', ...this._serverShopState.owned.filter((itemId) => itemId !== 'nv' && itemId !== 'sup')])];
          writeJSON(K_UNLOCKED_BANNERS, unlocked);
          this.game?.depth3?.showToast?.(`¡Banner ${id} comprado y equipado!`, 4000);
        } catch (equipError) {
          this.game?.depth3?.showToast?.('Compra confirmada. El banner quedó en tu colección, pero no se pudo equipar.', 4000);
        }
        this._renderShopLegacy();
        this._renderShopView();
        this.renderProfileExtra();
      } catch (err) {
        if (isCurrentSession()) this.game?.depth3?.showToast?.(err.message || 'No se pudo comprar el banner.', 3500);
        if (isCurrentSession()) { this._renderShopLegacy(); this._renderShopView(); }
      }
    }));

    grid.querySelectorAll('.btn-shop-equip').forEach((btn) => btn.addEventListener('click', async (event) => {
      const id = event.currentTarget.dataset.bannerId;
      const equipToken = this.game?.auth?.token;
      const equipScope = accountScope();
      const isCurrentSession = createSessionGuard(() => this._token(), accountScope, equipToken, equipScope);
      if (!isCurrentSession() || event.currentTarget.disabled) return;
      event.currentTarget.disabled = true;
      try {
        const result = await equipShopBanner(id, { apiBase: this.apiBase, token: equipToken });
        if (!isCurrentSession()) return;
        this._serverShopState = { ...this._serverShopState, banner: result.banner };
        this.profileExtra.banner = result.banner;
        writeJSON('cloneXit.profileExtra.v1', this.profileExtra);
        this._renderShopLegacy();
        this._renderShopView();
        this.renderProfileExtra();
        this.game?.depth3?.showToast?.('Banner equipado en tu perfil.', 2500);
      } catch (err) {
        if (isCurrentSession()) this.game?.depth3?.showToast?.(err.message || 'No se pudo equipar el banner.', 3500);
        if (isCurrentSession()) { this._renderShopLegacy(); this._renderShopView(); }
      }
    }));

    // Apertura interactiva de cofres sorpresa
    document.querySelectorAll('.btn-open-crate').forEach((btn) => {
      btn.onclick = async (e) => {
        const type = e.currentTarget.dataset.crate;
        const price = parseInt(e.currentTarget.dataset.price, 10);
        const inv = this.game?.inventory;
        if (!inv || typeof inv.addItemsOnce !== 'function') {
          this.game?.depth3?.showToast?.('El inventario no está disponible. No se realizó el cobro.', 3000);
          return;
        }
        const balance = this.coins;
        if (balance < price) {
          this.game?.depth3?.showToast(`Necesitas ${price} monedas para abrir este cofre.`, 3000);
          return;
        }
        const crateReceipt = `crate:${globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
        let rewards = [];
        try {
          const token = this.game?.auth?.token || localStorage.getItem('deadHorizon.authToken');
          const r = await fetch(this.apiBase + '/api/chests/open', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ type }) });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.error || 'No se pudo abrir el cofre.');
          crateItems.push(...d.items);
          rewards = d.items.map((i) => `+${i.qty} ${i.id}`);
          if (titleEl) titleEl.textContent = type === 'common' ? 'CAJA DE SUMINISTROS' : type === 'military' ? 'COFRE MILITAR ELITE' : 'COFRE LEGENDARIO';
          this.setCoins(d.coins);
        } catch (err) {
          this.game?.depth3?.showToast?.(err.message, 3500);
          return;
        }
        if (!inv.addItemsOnce(crateItems, crateReceipt)) {
          this.game?.depth3?.showToast?.('El cofre se cobro en servidor pero el botin no se guardo localmente. Contacta con soporte.', 4500);
          return;
        }

        if (modal) modal.style.display = 'flex';

        // Aplicar clase de rareza al contenedor de la tarjeta
        const card = modal?.querySelector('.crate-card');
        if (card) {
          card.classList.remove('rarity-common', 'rarity-military', 'rarity-legendary');
          card.classList.add(`rarity-${type}`);
        }

        // Fase 1: Cofre cerrado temblando con chasquido de cerrojo
        const chestIco = document.getElementById('crate-anim-icon');
        const rays = document.getElementById('crate-rays');
        const phaseLbl = document.getElementById('crate-phase-label');
        const descEl = document.getElementById('crate-reward-desc');
        const claimBtn = document.getElementById('btn-crate-claim');

        // Iconos de caja cerrada diferenciados por rareza
        const closedIcon = type === 'legendary' ? '◉' : (type === 'military' ? '●' : '▣');
        const rarityBadge = type === 'legendary' ? '★ LEGENDARIO MÍTICO' : (type === 'military' ? '★ ÉLITE MILITAR' : '● COMÚN TÁCTICO');
        const rarityColor = type === 'legendary' ? '#ffd453' : (type === 'military' ? '#c7ff3d' : '#7fe0c0');

        if (chestIco) {
          chestIco.textContent = closedIcon;
          chestIco.className = 'crate-chest crate-shaking';
        }
        if (phaseLbl) {
          phaseLbl.textContent = `FORZANDO CERROJO · ${rarityBadge}`;
          phaseLbl.style.color = rarityColor;
        }
        if (rays) rays.style.display = 'none';
        if (phaseLbl) phaseLbl.textContent = 'FORZANDO CERROJO…';
        if (descEl) descEl.textContent = 'Rompiendo precintos de seguridad militar…';
        if (itemsEl) itemsEl.style.display = 'none';
        if (claimBtn) claimBtn.style.display = 'none';

        // Sonido de fricción / clic de cerrojo
        if (this.game?.audio?.noiseBurst) {
          this.game.audio.noiseBurst(0.12, 600, 1.8, 0.2);
          setTimeout(() => this.game?.audio?.noiseBurst(0.14, 900, 1.8, 0.22), 350);
        }

        // Fase 2: Apertura triunfal a los 900 ms con destello dorado
        setTimeout(() => {
          if (chestIco) {
            chestIco.textContent = type === 'legendary' ? '★' : (type === 'military' ? '★' : '★');
            chestIco.className = 'crate-chest crate-burst-anim';
          }
          if (rays) rays.style.display = 'block';
          if (phaseLbl) phaseLbl.textContent = '¡BOTÍN DESBLOQUEADO!';
          if (descEl) descEl.textContent = 'Suministros transferidos a tu mochila:';
          if (itemsEl) {
            itemsEl.innerHTML = rewards.map((r) => `<div>✓ ${esc(r)}</div>`).join('');
            itemsEl.style.display = 'flex';
          }
          if (claimBtn) claimBtn.style.display = 'inline-block';

          // Fanfarria sonora de apertura
          if (this.game?.audio?.noiseBurst) {
            this.game.audio.noiseBurst(0.38, 1400, 2.2, 0.35);
          }
        }, 900);

        document.getElementById('btn-crate-claim').onclick = () => {
          if (modal) modal.style.display = 'none';
        };
      };
    });

    // Recompensa diaria de monedas: el servidor controla el día y el saldo.
    const claimBtn = document.getElementById('btn-shop-daily-claim');
    if (claimBtn) {
      const canClaim = validSession && !!currentState && !currentState.dailyClaimedToday;
      claimBtn.disabled = !canClaim;
      claimBtn.style.opacity = canClaim ? '1' : '0.5';
      claimBtn.textContent = !validSession ? 'INICIA SESIÓN' : !currentState ? 'CARGANDO…' :
        currentState.dailyClaimedToday ? 'RECLAMADO HOY ✓' : 'RECLAMAR +100 ◉';
      claimBtn.onclick = async () => {
        const claimToken = this.game?.auth?.token;
        const claimScope = accountScope();
        const isCurrentSession = createSessionGuard(() => this._token(), accountScope, claimToken, claimScope);
        if (!isCurrentSession() || !this._serverShopState || this._serverShopState.dailyClaimedToday) return;
        claimBtn.disabled = true;
        claimBtn.textContent = 'PROCESANDO…';
        try {
          const result = await claimDailyShopCoins({ apiBase: this.apiBase, token: claimToken });
          if (!isCurrentSession()) return;
          this._serverShopState = {
            ...this._serverShopState,
            coins: result.coins,
            dailyClaimedToday: true
          };
          this._paintServerShopBalance(result.coins);
          this.renderShop();
          this.game?.depth3?.showToast?.(`◉ ¡Reclamaste +${result.added} monedas diarias!`, 3500);
          this.game?.audio?.noiseBurst?.(0.25, 1200, 1.8, 0.28);
        } catch (err) {
          if (isCurrentSession()) this.game?.depth3?.showToast?.(err.message || 'No se pudo reclamar la recompensa diaria.', 3500);
          if (isCurrentSession()) this.renderShop();
        }
      };
    }
  }

  renderClans() {
    const token = this._token();
    const scope = accountScope();
    const cacheToken = token || 'guest';
    const hasCurrentData = this._serverClansToken === cacheToken &&
      this._serverClansScope === scope && Array.isArray(this._serverClans);
    const nameEl = document.getElementById('clan-my-name');
    const tagEl = document.getElementById('clan-my-tag');
    const descEl = document.getElementById('clan-my-desc');
    const lvlEl = document.getElementById('clan-my-level');
    const memEl = document.getElementById('clan-my-members');
    const buffEl = document.getElementById('clan-my-buff');
    const leaveBtn = document.getElementById('btn-clan-leave');
    const rows = document.getElementById('clan-list-rows');
    const createBtn = document.getElementById('btn-clan-create');

    if (!hasCurrentData) {
      if (nameEl) nameEl.textContent = 'TU CLAN: SINCRONIZANDO…';
      if (descEl) descEl.textContent = 'Consultando membresía y clanes del servidor.';
      if (rows) rows.innerHTML = '<small>Conectando con los clanes…</small>';
      if (leaveBtn) leaveBtn.style.display = 'none';
      if (createBtn) createBtn.disabled = !token;
      this._syncClans().then(() => {
        if (token === this._token() && scope === accountScope()) this.renderClans();
      }).catch((error) => {
        if (token !== this._token() || scope !== accountScope()) return;
        if (nameEl) nameEl.textContent = 'TU CLAN: NO DISPONIBLE';
        if (descEl) descEl.textContent = error.message || 'No se pudo sincronizar la información de clanes.';
        if (rows) rows.innerHTML = '<button type="button" class="btn" data-clan-retry>REINTENTAR</button>';
        rows?.querySelector('[data-clan-retry]')?.addEventListener('click', () => {
          this._syncClans(true).then(() => this.renderClans()).catch(() => {});
        });
      });
      return;
    }

    const clans = this._serverClans;
    const myClan = this._serverMyClan || null;
    const legacyClanId = localStorage.getItem('cloneXit.myClan.v1') || '';
    const legacyClans = readJSON('cloneXit.clans.v1', []);
    const legacyClan = !myClan && Array.isArray(legacyClans)
      ? legacyClans.find((clan) => String(clan.id) === legacyClanId) || null : null;
    this._renderClanChatMessages?.();
    const canManage = !!token;
    if (myClan) {
      if (nameEl) nameEl.textContent = 'TU CLAN: ' + myClan.name;
      if (tagEl) tagEl.textContent = '[' + myClan.tag + ']';
      if (descEl) descEl.textContent = myClan.desc || 'Hermandad de supervivientes.';
      if (lvlEl) lvlEl.textContent = 'NIVEL ' + (Number(myClan.level) || 1);
      if (memEl) memEl.textContent = 'Miembros: ' + (Number(myClan.count) || 1) + '/' + (Number(myClan.max) || 10);
      if (buffEl) buffEl.textContent = '★ ' + (myClan.buff || 'Sin ventaja activa');
      if (leaveBtn) leaveBtn.style.display = 'inline-block';
    } else {
      if (nameEl) nameEl.textContent = 'TU CLAN: NINGUNO';
      if (tagEl) tagEl.textContent = '[---]';
      if (descEl) descEl.textContent = legacyClan
        ? `Detectamos el clan antiguo [${legacyClan.tag}] ${legacyClan.name}, guardado solo en este dispositivo. No se migró automáticamente; revisa los datos y vuelve a fundarlo para sincronizarlo.`
        : token
          ? 'No perteneces a ningún clan. Puedes unirte a uno o fundar tu hermandad.'
          : 'Inicia sesión para unirte o fundar una hermandad.';
      if (legacyClan) {
        const legacyNameInput = document.getElementById('clan-input-name');
        const legacyTagInput = document.getElementById('clan-input-tag');
        if (legacyNameInput && !legacyNameInput.value) legacyNameInput.value = String(legacyClan.name || '').slice(0, 40);
        if (legacyTagInput && !legacyTagInput.value) legacyTagInput.value = String(legacyClan.tag || '').slice(0, 6);
      }
      if (lvlEl) lvlEl.textContent = 'NIVEL -';
      if (memEl) memEl.textContent = 'Miembros: 0/0';
      if (buffEl) buffEl.textContent = 'Sin ventaja activa';
      if (leaveBtn) leaveBtn.style.display = 'none';
    }

    if (createBtn) {
      createBtn.disabled = !canManage || !!myClan;
      createBtn.textContent = legacyClan ? 'RECREAR CLAN LOCAL' : 'CREAR CLAN';
    }
    if (rows) {
      rows.innerHTML = clans.map((clan, index) => {
        const count = Number(clan.count ?? clan.members?.length ?? 0);
        const max = Number(clan.max) || 10;
        const isMine = !!myClan && String(clan.id) === String(myClan.id);
        const full = count >= max;
        const disabled = !canManage || !!myClan || full || isMine;
        const label = isMine ? 'MIEMBRO ✓' : !canManage ? 'INICIA SESIÓN' :
          myClan ? 'YA ESTÁS EN UN CLAN' : full ? 'LLENO' : 'UNIRSE';
        return `
          <div class="lead-row ${isMine ? 'me' : ''}">
            <span class="lead-rank">#${index + 1}</span>
            <span class="lead-name">
              <strong>◆ [${esc(clan.tag)}] ${esc(clan.name)}</strong>
              <small>${esc(clan.desc || '')} · <em>${esc(clan.buff || '')}</em></small>
            </span>
            <span class="lead-val" style="color:#c7ff3d;">NV. ${Number(clan.level) || 1}</span>
            <span class="lead-val">● ${count}/${max}</span>
            <button class="btn btn-clan-join" data-clan-id="${esc(clan.id)}" type="button" style="margin-left:8px;font-size:10px;padding:4px 10px;" ${disabled ? 'disabled' : ''}>${label}</button>
          </div>`;
      }).join('') || '<small>No hay clanes disponibles todavía.</small>';

      rows.querySelectorAll('.btn-clan-join').forEach((button) => {
        button.addEventListener('click', async (event) => {
          const clanId = Number(event.currentTarget.dataset.clanId);
          const joinToken = this._token();
          const joinScope = accountScope();
          const isCurrentSession = createSessionGuard(() => this._token(), accountScope, joinToken, joinScope);
          if (!isCurrentSession() || !Number.isSafeInteger(clanId) || clanId <= 0 || event.currentTarget.disabled) return;
          event.currentTarget.disabled = true;
          event.currentTarget.textContent = 'UNIÉNDOSE…';
          let joined = false;
          try {
            await this._clanApi('/api/clans/join', { method: 'POST', token: joinToken, body: { clanId } });
            joined = true;
            if (!isCurrentSession()) return;
            this._invalidateClanCache();
            await this._syncClans(true);
            if (isCurrentSession()) {
              this.renderClans();
              this.game?.depth3?.showToast?.('Te has unido al clan con éxito.', 3000);
            }
          } catch (error) {
            if (isCurrentSession()) {
              this.game?.depth3?.showToast?.(joined
                ? 'Te uniste al clan, pero no se pudo actualizar la lista. Reintenta la sincronización.'
                : (error.message || 'No se pudo unir al clan.'), 3500);
              this.renderClans();
            }
          }
        });
      });
    }

    if (leaveBtn) leaveBtn.onclick = async () => {
      const leaveToken = this._token();
      const leaveScope = accountScope();
      const isCurrentSession = createSessionGuard(() => this._token(), accountScope, leaveToken, leaveScope);
      if (!isCurrentSession() || !this._serverMyClan) return;
      leaveBtn.disabled = true;
      let left = false;
      try {
        await this._clanApi('/api/clans/leave', { method: 'POST', token: leaveToken, body: {} });
        left = true;
        if (!isCurrentSession()) return;
        this._invalidateClanCache();
        await this._syncClans(true);
        if (isCurrentSession()) {
          this.renderClans();
          this.game?.depth3?.showToast?.('Has abandonado el clan.', 2500);
        }
      } catch (error) {
        if (isCurrentSession()) {
          this.game?.depth3?.showToast?.(left
            ? 'Saliste del clan, pero no se pudo actualizar la lista. Reintenta la sincronización.'
            : (error.message || 'No se pudo salir del clan.'), 3500);
          this.renderClans();
        }
      } finally {
        if (isCurrentSession()) leaveBtn.disabled = false;
      }
    };

    if (createBtn) createBtn.onclick = async () => {
      const name = (document.getElementById('clan-input-name')?.value || '').trim();
      const tag = (document.getElementById('clan-input-tag')?.value || '').trim().toUpperCase();
      if (!/^[A-Za-z0-9_ -]{3,40}$/.test(name)) {
        this.game?.depth3?.showToast?.('El nombre del clan debe tener de 3 a 40 caracteres.', 3200);
        return;
      }
      if (!/^[A-Za-z0-9]{2,6}$/.test(tag)) {
        this.game?.depth3?.showToast?.('La etiqueta debe tener de 2 a 6 letras o números.', 3200);
        return;
      }
      const createToken = this._token();
      const createScope = accountScope();
      const isCurrentSession = createSessionGuard(() => this._token(), accountScope, createToken, createScope);
      if (!isCurrentSession() || this._serverMyClan || createBtn.disabled) return;
      const inventory = this.game?.inventory;
      if (!inventory || typeof inventory.count !== 'function' || inventory.count('scrap') < 100) {
        this.game?.depth3?.showToast?.('Necesitas 100 piezas de chatarra para fundar un clan.', 3200);
        return;
      }
      if (typeof inventory.removeItem !== 'function') {
        this.game?.depth3?.showToast?.('No se pudo reservar la chatarra para fundar el clan.', 3200);
        return;
      }
      const reservedScrap = inventory.removeItem('scrap', 100);
      if (reservedScrap !== 100) {
        if (reservedScrap > 0) inventory.addItem?.('scrap', reservedScrap);
        this.game?.depth3?.showToast?.('No se pudo reservar toda la chatarra para fundar el clan.', 3200);
        return;
      }
      createBtn.disabled = true;
      let created = false;
      try {
        await this._clanApi('/api/clans', { method: 'POST', token: createToken, body: { name, tag, desc: 'Hermandad fundada recientemente.' } });
        created = true;
        if (!isCurrentSession()) return;
        this._invalidateClanCache();
        await this._syncClans(true);
        if (isCurrentSession()) {
          this.renderClans();
          this.game?.depth3?.showToast?.(`◆ ¡Clan [${tag}] ${name} fundado con éxito!`, 4000);
        }
      } catch (error) {
        // Nunca devolver recursos usando el inventario de una cuenta distinta ni reembolsar una creación confirmada.
        if (isCurrentSession()) {
          if (!created) inventory.addItem?.('scrap', 100);
          this.game?.depth3?.showToast?.(created
            ? 'Clan creado, pero no se pudo actualizar la lista. Pulsa reintentar.'
            : (error.message || 'No se pudo fundar el clan.'), 3500);
          this.renderClans();
        }
      } finally {
        if (isCurrentSession()) createBtn.disabled = false;
      }
    };
  }
  renderWeapons() {
    const all = this.allWeapons();
    const classes = ['Todas', ...Array.from(new Set(all.map((w) => w.cls)))];
    const cur = this.currentWeaponId();
    const tabs = document.getElementById('wp-tabs');
    tabs.innerHTML = classes.map((c) => `<button class="tab ${c === this._wpFilter ? 'active' : ''}" data-class="${esc(c)}" type="button">${esc(c)}</button>`).join('');
    const list = all.filter((w) => this._wpFilter === 'Todas' || w.cls === this._wpFilter);
    const owned = all.filter((w) => this.isOwned(w.id)).length;
    document.getElementById('wp-count').textContent = `${owned} / ${all.length} conseguidas · ◉ ${this.coins}`;
    const eq = all.find((w) => w.id === cur);
    document.getElementById('wp-equipped').textContent = 'Equipada: ' + (eq ? eq.name : 'ninguna en partida');
    document.getElementById('wp-grid').innerHTML = list.map((w) => {
      const own = this.isOwned(w.id);
      const ws = this.game.weapons;
      const slot = ws && ws.loadout ? ws.loadout.indexOf(w.id) : -1;
      const lvl = ws && ws.levelOf && !w.melee ? ws.levelOf(w.id) : 0;
      const state = slot >= 0 ? 'equipped' : own ? 'owned' : 'locked';
      const label = slot >= 0 ? `RANURA ${slot + 1}${lvl ? ' · Nv ' + lvl : ''}` : own ? `CONSEGUIDA${lvl ? ' · Nv ' + lvl : ''}` : (w.melee ? 'SIN CONSEGUIR' : `◉ ${this.weaponPrice(w.id)}`);
      const uses = this.weaponsSeen[w.id] ? this.weaponsSeen[w.id].uses : 0;
      return `<div class="wp-card ${state}" data-wp-id="${esc(w.id)}">
        <span class="wp-icon wp-3d" data-kind="${esc(w.cls)}">3D</span>
        <div class="wp-info"><b>${esc(w.name)}</b><small>${esc(w.cls)}${own && w.damage ? ' · Daño ' + w.damage : ''}${own && w.mag ? ' · Cargador ' + w.mag : ''}${uses > 1 ? ' · ' + uses + ' usos' : ''}</small></div>
        <span class="wp-state">${label}</span>
        <button class="wp-preview-btn" type="button" data-preview="${esc(w.id)}" title="Vista previa 3D">Ver</button>
      </div>`;
    }).join('');
    if (!this._wpSelected || !all.some((w) => w.id === this._wpSelected)) this._wpSelected = cur && all.some((w) => w.id === cur) ? cur : (list[0] ? list[0].id : all[0].id);
    this._markWpSelected();
    this._wpStage();
  }

  // Compra, ranuras y nivel del arma seleccionada
  _wpArmory(w) {
    const box = document.getElementById('wp-armory');
    if (!box) return;
    const ws = this.game.weapons;
    if (w.melee || !ws) { box.innerHTML = '<small class="wpa-note">Las armas cuerpo a cuerpo se consiguen en el mundo.</small>'; box.onclick = null; return; }
    const own = this.isOwned(w.id);
    if (!own) {
      const price = this.weaponPrice(w.id);
      const can = this.coins >= price;
      box.innerHTML = `<div class="wpa-row"><span class="wpa-price">◉ ${price}</span><button type="button" class="btn primary" data-wpa-buy="${esc(w.id)}">${can ? 'COMPRAR' : 'FALTAN ' + (price - this.coins)}</button></div>
        <small class="wpa-note">Tienes ◉ ${this.coins}. Al comprarla podrás ponerla en una ranura.</small>`;
    } else {
      const kills = ws.killsOf(w.id), lvl = ws.levelOf(w.id), maxed = lvl >= MAX_WEAPON_LEVEL;
      const from = killsForLevel(lvl), to = maxed ? from : killsForLevel(lvl + 1);
      const pct = maxed ? 100 : Math.round(((kills - from) / Math.max(1, to - from)) * 100);
      const b = levelBonus(lvl);
      const slot = ws.loadout.indexOf(w.id);
      box.innerHTML = `<div class="wpa-lvl"><b>NIVEL ${lvl}${maxed ? ' · MÁX' : ''}</b><span>${kills} bajas${maxed ? '' : ' · siguiente: ' + to}</span></div>
        <div class="wpa-bar"><div style="width:${pct}%"></div></div>
        <small class="wpa-note">+${Math.round((b.damage - 1) * 100)}% daño · +${Math.round((b.magazine - 1) * 100)}% cargador · −${Math.round((1 - b.spread) * 100)}% dispersión y retroceso</small>
        <div class="wpa-slots">${[0, 1, 2].map((i) => `<button type="button" class="btn${slot === i ? ' primary' : ''}" data-wpa-slot="${i}" data-wpa-id="${esc(w.id)}">${slot === i ? '✓ ' : ''}RANURA ${i + 1}</button>`).join('')}</div>`;
    }
    box.onclick = (e) => {
      const buy = e.target.closest('[data-wpa-buy]');
      if (buy) { this.buyWeapon(buy.dataset.wpaBuy); return; }
      const s = e.target.closest('[data-wpa-slot]');
      if (s) this.equipWeaponSlot(Number(s.dataset.wpaSlot), s.dataset.wpaId);
    };
  }

  _markWpSelected() {
    document.querySelectorAll('#wp-grid .wp-card').forEach((c) => c.classList.toggle('selected', c.dataset.wpId === this._wpSelected));
  }

  // Visor 3D fijo en la pantalla de Armas: gira y cambia al tocar cada arma
  _wpStage() {
    const canvas = document.getElementById('wp-inline-canvas');
    if (!canvas) return;
    const all = this.allWeapons();
    const w = all.find((x) => x.id === this._wpSelected) || all[0];
    if (!w) return;
    const sights = this.game.sights;
    const optic = sights && !w.melee ? sights.optic : null;
    if (!this._wpViewer) {
      try { this._wpViewer = mountWeaponViewer(canvas, w.cls, optic, w.melee ? null : w); } catch (err) { console.warn('Visor 3D no disponible', err); return; }
      document.addEventListener('cx-optic-changed', () => this._wpStage());
    } else this._wpViewer.setWeapon(w.cls, optic, w.melee ? null : w);
    const nm = document.getElementById('wp-stage-name'); if (nm) nm.textContent = w.name;
    this._wpArmory(w);
    const st = document.getElementById('wp-stage-stats');
    if (st) st.textContent = [w.cls, w.damage ? 'Daño ' + w.damage : '', w.mag ? 'Cargador ' + w.mag : '', this.isOwned(w.id) ? 'Conseguida' : 'Sin conseguir'].filter(Boolean).join(' · ');
    const box = document.getElementById('wp-stage-optics');
    if (box) {
      box.style.display = w.melee ? 'none' : '';
      box.innerHTML = Object.entries(OPTICS).map(([id, o]) => `<button type="button" class="wp-optic ${sights && sights.optic === id ? 'active' : ''} ${sights && sights.isLocked(id) ? 'locked' : ''}" data-wp-optic="${id}">${sights && sights.isLocked(id) ? '◆ ' : ''}${esc(o.name)}<small>${o.zoom}×</small></button>`).join('');
      box.onclick = (e) => {
        const b = e.target.closest('[data-wp-optic]');
        if (b && sights) sights.setOptic(b.dataset.wpOptic);
      };
    }
  }

  // ------------------------------------------------------------------ ajustes
  _bindSettings() {
    const tabs = document.getElementById('settings-tabs');
    tabs?.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-tab]');
      if (!tab) return;
      tabs.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.querySelectorAll('#screen-settings .tab-pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === tab.dataset.tab));
      const list = document.querySelector('#screen-settings .settings-list');
      if (list) list.scrollTop = 0;
    });
    const g = this.game;
    const radioVol = document.getElementById('opt-radio-volume');
    if (radioVol && g.radio) {
      radioVol.value = String(g.radio.volume);
      radioVol.addEventListener('input', () => {
        g.radio.setVolume(parseFloat(radioVol.value)); try { localStorage.setItem('deadHorizon.radioVolume', radioVol.value); } catch (_) {}
        const modalVol = document.getElementById('radio-volume');
        if (modalVol) modalVol.value = radioVol.value;
      });
    }
    const op = document.getElementById('opt-panel-opacity');
    if (op) {
      op.value = String(Math.round((g.panelOpacity ?? 0.55) * 100));
      op.addEventListener('input', () => g.applyPanelOpacity(parseInt(op.value, 10) / 100));
    }
    const th = document.getElementById('opt-fps-threshold');
    if (th) {
      th.value = String(g.fpsThreshold ?? 20);
      th.addEventListener('input', () => {
        g.fpsThreshold = parseInt(th.value, 10);
        try { localStorage.setItem('deadHorizon.fpsThreshold', String(g.fpsThreshold)); } catch (e) { /* sin almacenamiento */ }
        if (typeof g.savePanelConfig === 'function') g.savePanelConfig();
      });
    }
    const showFps = document.getElementById('opt-show-fps');
    if (showFps) {
      showFps.checked = localStorage.getItem(K_SHOWFPS) === '1';
      showFps.addEventListener('change', () => this.applyShowFps(showFps.checked));
    }
    document.getElementById('btn-logout')?.addEventListener('click', () => {
      if (!window.confirm('¿Cerrar sesión? Tendrás que volver a iniciar sesión.')) return;
      try {
        localStorage.removeItem('deadHorizon.authToken');
        localStorage.removeItem('deadHorizon.authUser');
      } catch (e) { /* sin almacenamiento */ }
      location.reload();
    });
  }

  applyShowFps(show) {
    document.body.classList.toggle('fps-hidden', !show);
    try { localStorage.setItem(K_SHOWFPS, show ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
  }

  // ------------------------------------------------------------------ bucle de juego
  tick(dt) {
    this._tickTimer += dt;
    if (this._tickTimer < 1) return;
    this._tickTimer = 0;
    if (this.game.state === 'playing') this.markWeapon(this.currentWeaponId());
  }

  // Reinicia el seguimiento de la partida actual (se llama al empezar)
  resetRun(baseline = {}) {
    // Al reanudar una partida, los contadores actuales son el punto de partida,
    // no progreso nuevo que deba volver a sumarse al registro.
    this._run = {
      kills: Math.max(0, Math.floor(Number(baseline.kills) || 0)),
      days: Math.max(0, Math.floor(Number(baseline.days) || 0)),
      time: Math.max(0, Math.floor(Number(baseline.time) || 0)),
      distance: Math.max(0, Math.floor(Number(baseline.distance) || 0))
    };
    this._runId = globalThis.crypto?.randomUUID?.() || `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    this._runScope = accountScope();
    // Un segmento nuevo empieza en cero, incluso al reanudar una partida guardada.
    // _run conserva el baseline del juego para calcular solo el progreso posterior.
    this._ledgerRun = { kills: 0, days: 0, timeSeconds: 0, distance: 0, deathIds: new Set(), completed: false, victory: false, endedAt: 0 };
    this._xpAtRunStart = this.xp;
    this._runCounted = false;
    this._runVictory = false;
    this._runRewarded = false;
    this._runDeathRecorded = false;
    this._runDeathIds = new Set();
  }

  recordMatchResult(kills, days, timeSeconds, extra = {}) {
    if (!this._run) this.resetRun();
    if (this._runScope !== accountScope()) return;
    const r = this._run;
    kills = Math.max(0, Math.floor(kills || 0));
    days = Math.max(1, Math.floor(days || 1));
    timeSeconds = Math.max(0, Math.floor(timeSeconds || 0));
    const dist = Math.max(0, Math.floor(extra.distance || 0));

    // La XP de partida se entrega una sola vez al terminar; los guardados periódicos no son victorias.
    const isFinalResult = !!extra.victory;
    claimMatchReward(this, isFinalResult, () =>
      this.game?.daily?.rewardMatchXP(
        kills,
        Math.floor(timeSeconds / 60),
        !!extra.victory,
        `match:${this._runId || 'unknown'}:xp`
      ) === true
    );

    // Solo se suma lo nuevo desde la última vez: evitar dobles conteos
    const dKills = Math.max(0, kills - r.kills);
    const dDays = Math.max(0, days - r.days);
    const dTime = Math.max(0, timeSeconds - r.time);
    const dDist = Math.max(0, dist - r.distance);
    r.kills = Math.max(r.kills, kills);
    r.days = Math.max(r.days, days);
    r.time = Math.max(r.time, timeSeconds);
    r.distance = Math.max(r.distance, dist);
    if (!this._ledgerRun) this._ledgerRun = { kills: 0, days: 0, timeSeconds: 0, distance: 0, deathIds: new Set(), completed: false, victory: false, endedAt: 0 };
    this._ledgerRun.kills += dKills;
    this._ledgerRun.days += dDays;
    this._ledgerRun.timeSeconds += dTime;
    this._ledgerRun.distance += dDist;

    const s = this.stats;
    s.kills += dKills;
    s.days += dDays;
    s.timeTotal += dTime;
    s.distance += dDist;
    s.bestKills = Math.max(s.bestKills, kills);
    s.maxDays = Math.max(s.maxDays, days);
    s.maxTime = Math.max(s.maxTime, timeSeconds);

    const firstFinalResult = claimRunCompletion(this, isFinalResult);
    if (firstFinalResult) s.matches += 1;

    let countedDeath = false;
    if (extra.victory && !this._runVictory) {
      s.victories += 1;
      s.victoryStreak = (s.victoryStreak || 0) + 1;
      s.bestStreak = Math.max(s.bestStreak || 0, s.victoryStreak);
      this._streakUpdatedAt = Date.now();
      this._streakEventId = `${this._runId}:victory`;
      this._runVictory = true;
    } else if (claimRunDeath(this, !!extra.death, extra.deathId)) {
      s.deaths += 1;
      s.victoryStreak = 0;
      this._streakUpdatedAt = Date.now();
      this._streakEventId = typeof extra.deathId === 'string' ? extra.deathId : `${this._runId}:death`;
      countedDeath = true;
    }
    if (countedDeath) {
      const deathId = typeof extra.deathId === 'string' && extra.deathId.length
        ? extra.deathId
        : `${this._runId}:death-${this._ledgerRun.deathIds.size + 1}`;
      this._ledgerRun.deathIds.add(deathId);
    }
    if (firstFinalResult) this._ledgerRun.completed = true;
    if (extra.victory) {
      this._ledgerRun.completed = true;
      this._ledgerRun.victory = true;
      this._ledgerRun.endedAt = Date.now();
    }

    this._recordMatchLedger();
    writeJSON(K_STATS, s);
    if (extra.victory || countedDeath) {
      try {
        const gained = Math.max(0, this.xp - (this._xpAtRunStart ?? this.xp));
        this._xpAtRunStart = this.xp;
        this.game?.depth3?.showToast?.(`▶ Fin de partida: +${gained.toLocaleString('es-MX')} XP · Nivel ${this.levelInfo.level}`, 4200);
      } catch (e) { /* sin aviso */ }
    }
    try { localStorage.setItem(K_STATS_UPDATED, String(Date.now())); } catch (e) { /* sin almacenamiento */ }
    this._recordStreak();
    this.syncMatchLedgerCloud();

    if (firstFinalResult) {
      this.leaderboard.push({
        name: this.identity.nick, kills, days,
        time: `${Math.floor(timeSeconds / 60)}m ${timeSeconds % 60}s`, timeSec: timeSeconds,
        date: new Date().toLocaleDateString(), self: true
      });
      writeJSON(K_LEADER, this.leaderboard);
      this._queueGlobalLeaderboardResult(kills, days, timeSeconds);
    }
    this.renderLobby();
  }

  // Racha actual y mejor racha por jugador
  _recordStreak() {
    this._loadMatchLedger();
    const id = this.getId();
    const s = this.stats;
    let row = this.streaks.find((r) => r.id === id);
    const next = {
      id,
      name: this.identity.nick,
      victories: s.victories || 0,
      current: s.victoryStreak || 0,
      best: Math.max(row?.best || 0, s.bestStreak || 0),
      updatedAt: row?.updatedAt || Date.now()
    };
    const changed = !row || row.name !== next.name ||
      Number(row.victories || 0) !== next.victories ||
      Number(row.current || 0) !== next.current ||
      Number(row.best || 0) !== next.best;
    if (changed) {
      next.updatedAt = Date.now();
      if (row) Object.assign(row, next);
      else this.streaks.push(next);
      writeJSON(K_STREAKS, this.streaks);
    }
    this._checkStreakAchievements();
    this._renderStreaks();
    this._renderAchievements();
    // Los guardados periódicos no deben hacer que una racha antigua parezca nueva.
    if (changed) this._cloudSaveStreaks();
  }

  _checkStreakAchievements() {
    const best = this.stats.bestStreak || 0;
    let unlockedNow = null;
    for (const a of STREAK_ACHIEVEMENTS) {
      if (best >= a.need && !this.achievements[a.id]) {
        this.achievements[a.id] = { unlockedAt: Date.now(), best };
        unlockedNow = a;
      }
    }
    if (unlockedNow) {
      writeJSON(K_ACH, this.achievements);
      this.game.depth3?.showToast(`LOGRO DESBLOQUEADO: ${unlockedNow.name} · ${unlockedNow.desc}`, 5200);
      this.game.audio?.uiConfirm?.();
    }
  }

  claimAchievement(id) {
    const a = STREAK_ACHIEVEMENTS.find((x) => x.id === id);
    const st = this.achievements[id];
    if (!a || !st) { this.game.depth3?.showToast('Ese logro todavía no está desbloqueado.', 2800); return; }
    if (st.claimed) { this.game.depth3?.showToast('Ya reclamaste esta recompensa.', 2600); return; }
    const inv = this.game.inventory;
    if (!inv) return;
    const got = [];
    for (const [itemId, qty] of Object.entries(a.reward || {})) {
      const added = inv.addItem(itemId, qty);
      if (added > 0) got.push(`${ITEMS[itemId]?.name || itemId} ×${added}`);
    }
    st.claimed = true;
    st.claimedAt = Date.now();
    this.achievements[id] = st;
    writeJSON(K_ACH, this.achievements);
    this._cloudSaveStreaks();
    this._renderAchievements();
    this.game.audio?.uiConfirm?.();
    this.game.depth3?.showToast(`RECOMPENSA DE «${a.name}»: ${got.join(' · ')}`, 5000);
    this.game.updateMissionHUD?.();
  }

  _renderAchievements() {
    const box = document.getElementById('streak-achievements');
    if (!box) return;
    const best = this.stats.bestStreak || 0;
    box.innerHTML = STREAK_ACHIEVEMENTS.map((a) => {
      const got = !!this.achievements[a.id];
      const claimed = got && this.achievements[a.id]?.claimed;
      const state = !got ? `${best}/${a.need}` : claimed ? 'RECLAMADO' : 'RECLAMAR';
      return `<div class="ach-card ${got ? 'unlocked' : ''} ${claimed ? 'claimed' : ''}">
        <span class="ach-icon">${a.icon}</span>
        <div class="ach-info"><b>${a.name}</b><small>${a.desc}</small></div>
        ${got && !claimed
          ? `<button class="ach-claim" data-claim="${a.id}">${state}</button>`
          : `<span class="ach-state">${state}</span>`}
      </div>`;
    }).join('');
  }

  // ---- rachas en la nube (usa el mismo guardado en la nube de las partidas) ----
  _apiBase() { return getApiBase(); }
  async _cloudSaveExtra() {
    this._loadMatchLedger();
    const t = this._token();
    const scope = accountScope();
    if (!t || !scope) return;
    const isCurrentSession = createSessionGuard(() => this._token(), accountScope, t, scope);
    if (!isCurrentSession()) return;
    const value = JSON.stringify({ value: this.profileExtra });
    try {
      if (!isCurrentSession()) return;
      await fetch(`${this.apiBase}/api/data/cloneXit.profileExtra.v1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: value
      });
      // La respuesta de una sesión anterior nunca debe desencadenar más trabajo local.
      if (!isCurrentSession()) return;
    } catch (e) { /* sin red */ }
  }

  async _cloudLoadExtra() {
    this._loadMatchLedger();
    const t = this._token();
    const scope = accountScope();
    if (!t) return;
    const isCurrentSession = createSessionGuard(() => this._token(), accountScope, t, scope);
    try {
      const r = await fetch(`${this.apiBase}/api/data/cloneXit.profileExtra.v1`, { headers: { Authorization: `Bearer ${t}` } });
      if (!r.ok || !isCurrentSession()) return;
      const v = (await r.json()).value;
      if (!isCurrentSession()) return;
      if (v && typeof v === 'object') {
        if (v.duo && !this.profileExtra.duo) this.profileExtra.duo = v.duo;
        if (v.banner && (!this.profileExtra.banner || this.profileExtra.banner === 'default')) this.profileExtra.banner = v.banner;
        if (v.bio && !this.profileExtra.bio) this.profileExtra.bio = v.bio;
        writeJSON(K_EXTRA, this.profileExtra);
        this.renderDuo && this.renderDuo();
      } else if (this.profileExtra.duo) this._cloudSaveExtra();
    } catch (e) { /* sin red */ }
  }

  _token() { try { const t = localStorage.getItem('deadHorizon.authToken'); return t === 'test-local' ? null : t; } catch (e) { return null; } }

  _showConflict(cloud, cloudTime) {
    const box = document.getElementById('pf-sync-conflict');
    const txt = document.getElementById('pf-conflict-text');
    if (!box) return;
    this._pendingConflict = { cloud, cloudTime, scope: accountScope(), token: this._token() };
    if (txt) {
      const f = (n) => Number(n || 0).toLocaleString('es-ES');
      txt.textContent = `Teléfono: ${f(this.stats.kills)} bajas, ${f(this.stats.victories)} extracciones. Nube: ${f(cloud.kills)} bajas, ${f(cloud.victories)} extracciones. Elige qué progreso conservar.`;
    }
    box.classList.add('show');
    this._setSyncStatus('pending');
  }

  _resolveConflict(useCloud) {
    if (!this._pendingConflict) return;
    const pending = this._pendingConflict;
    if (pending.scope !== accountScope() || pending.token !== this._token()) {
      this._pendingConflict = null;
      document.getElementById('pf-sync-conflict')?.classList.remove('show');
      this._setSyncStatus('pending');
      return;
    }
    const { cloud } = pending;
    if (useCloud) {
      const base = { ...this.stats };
      for (const [k, v] of Object.entries(cloud)) if (typeof v === 'number') base[k] = v;
      this.stats = normalizeStats(base, { ...base });
      try {
        writeJSON(K_STATS, this.stats);
        localStorage.setItem(K_STATS_UPDATED, String(this._pendingConflict.cloudTime || Date.now()));
      } catch (e) { /* sin almacenamiento */ }
    }
    this._pendingConflict = null;
    this._conflictResolvedAt = Date.now();
    document.getElementById('pf-sync-conflict')?.classList.remove('show');
    const msg = document.getElementById('pf-conflict-msg');
    if (msg) { msg.textContent = useCloud ? 'Se conservó el progreso de la nube.' : 'Se conservó el progreso del teléfono.'; msg.className = 'pf-msg ok'; }
    this.renderStats();
    this.renderProfile();
    this.syncMatchLedgerCloud();
    const now = Date.now();
    try { localStorage.setItem('deadHorizon.lastSyncAt', String(now)); } catch (e) { /* sin almacenamiento */ }
    this._setSyncStatus('ok', now);
  }

  _setSyncStatus(state, time) {
    const box = document.getElementById('pf-sync-status');
    const txt = document.getElementById('pf-sync-text');
    const last = time || (() => { try { return parseInt(localStorage.getItem('deadHorizon.lastSyncAt'), 10) || 0; } catch (e) { return 0; } })();
    const label = {
      ok: last ? 'Sincronizado · ' + new Date(last).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Sincronizado',
      syncing: 'Sincronizando…',
      pending: 'Cambios pendientes de subir',
      offline: 'Sin conexión a la nube',
      guest: 'Inicia sesión para sincronizar'
    }[state] || 'Sin sincronizar todavía';
    if (txt) txt.textContent = label;
    if (box) box.className = 'sync-status ' + (state === 'idle' ? '' : state);
  }

  // Petición con reintentos automáticos ante fallos de red o servidor
  async _cloudFetch(url, options = {}, tries = 3, isCurrentSession = () => true) {
    let wait = 1200;
    for (let i = 0; i < tries; i++) {
      // Una sincronización antigua no debe reintentar ni cambiar el estado de otra cuenta.
      if (!isCurrentSession()) return null;
      try {
        const res = await fetch(url, options);
        if (!isCurrentSession()) return null;
        if (res.ok || (res.status < 500 && res.status !== 429)) return res;
      } catch (e) {
        if (!isCurrentSession()) return null;
        /* red caída: se reintenta */
      }
      if (i < tries - 1) {
        await new Promise((r) => setTimeout(r, wait));
        if (!isCurrentSession()) return null;
      }
      wait *= 2;
    }
    if (!isCurrentSession()) return null;
    try { localStorage.setItem('deadHorizon.cloudPending', '1'); } catch (e) { /* sin almacenamiento */ }
    this._setSyncStatus('pending');
    return null;
  }

  _loadMatchLedger() {
    const scope = accountScope();
    if (this._matchLedgerScope !== scope) {
      // Cambio de cuenta en la misma pestaña: descartar toda la memoria privada
      // antes de leer o enviar datos. Las claves ya están aisladas por account-scope.
      this._matchLedgerScope = scope;
      this._statsMemoryScope = scope;
      this.identity = this._loadIdentity();
      this.stats = this._loadStats();
      this.matchLedger = null;
      this._streakUpdatedAt = 0;
      this._streakEventId = '';
      this.streaks = readJSON(K_STREAKS, []) || [];
      this.achievements = readJSON(K_ACH, {}) || {};
      this.peerAchievements = readJSON(K_PEERS, {}) || {};
      this.profileExtra = readJSON(K_EXTRA, {}) || { banner: 'default', bio: '', duo: null };
      this.duoProgress = readJSON(K_DUO, {}) || {};
      this.leaderboard = this._loadLeaderboard();
      this.weaponsSeen = readJSON(K_WEAPONS, {});
      this.armory = readJSON(K_ARMORY, { owned: {} }) || { owned: {} };
      if (!this.armory.owned) this.armory.owned = {};
      this.friends = [];
      this.incomingRequests = [];
      this.outgoingRequests = [];
      this._searchCache?.clear();
      this._searchCacheSessionKey = '';
      this._pendingConflict = null;
      this._run = null;
      this._runScope = '';
      this._ledgerRun = null;
    }
    if (this.matchLedger) return this.matchLedger;
    const stored = readJSON(K_MATCH_LEDGER, null);
    if (stored) {
      try {
        this.matchLedger = mergeMatchLedgers(createMatchLedger(), stored);
        this._streakUpdatedAt = this.matchLedger.streakUpdatedAt;
        this._streakEventId = this.matchLedger.streakEventId;
      } catch (err) {
        this._setSyncStatus('pending');
        return null; // No reemplazar un registro local dañado sin recuperar sus datos.
      }
    } else {
      this.matchLedger = createMatchLedger(this.stats);
      this._streakUpdatedAt = 0;
      this._streakEventId = '';
      if (!writeJSON(K_MATCH_LEDGER, this.matchLedger)) this._setSyncStatus('pending');
    }
    return this.matchLedger;
  }

  _recordMatchLedger() {
    if (this._runScope !== accountScope() || !this._runId || !this._ledgerRun) return false;
    const ledger = this._loadMatchLedger();
    if (!ledger) return false;
    const run = {
      runId: this._runId,
      kills: this._ledgerRun.kills,
      days: this._ledgerRun.days,
      timeSeconds: this._ledgerRun.timeSeconds,
      distance: this._ledgerRun.distance,
      deathIds: [...this._ledgerRun.deathIds],
      completed: this._ledgerRun.completed,
      victory: this._ledgerRun.victory,
      endedAt: this._ledgerRun.endedAt
    };
    try {
      this.matchLedger = mergeMatchLedgers(ledger, {
        version: 1,
        legacy: {
          bestKills: this.stats.bestKills || 0,
          maxDays: this.stats.maxDays || 0,
          maxTime: this.stats.maxTime || 0,
          bestStreak: this.stats.bestStreak || 0,
          victoryStreak: this.stats.victoryStreak || 0
        },
        streakUpdatedAt: this._streakUpdatedAt || 0,
        streakEventId: this._streakEventId || '',
        runs: { [this._runId]: run }
      });
      const saved = writeJSON(K_MATCH_LEDGER, this.matchLedger);
      if (!saved) this._setSyncStatus('pending');
      return saved;
    } catch (err) {
      this._setSyncStatus('pending');
      return false;
    }
  }

  // Resumen público para que otros vean tus estadísticas en tu perfil,
  // aunque tus partidas sean anteriores al registro por partidas.
  async syncPublicStats() {
    const t = this._token();
    if (!t || !this.stats) return;
    const s = this.stats;
    const value = {
      kills: s.kills || 0, matches: s.matches || 0, deaths: s.deaths || 0,
      bestStreak: s.bestStreak || 0, victories: s.victories || 0,
      days: s.days || 0, timeSeconds: s.timeSeconds || 0
    };
    try {
      await fetch(`${this.apiBase}/api/data/cloneXit.stats.v1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ value })
      });
    } catch (e) { /* sin red */ }
  }

  async syncMatchLedgerCloud() {
    this.syncPublicStats();
    const token = this._token();
    const scope = accountScope();
    if (!token) return false;
    const isCurrentSession = createSessionGuard(() => this._token(), accountScope, token, scope);
    return this._statsSaveQueue.enqueue(async () => {
      if (!isCurrentSession()) return false;
      const local = this._loadMatchLedger();
      if (!local) return false;
      const res = await this._cloudFetch(`${this._apiBase()}/api/saves/match-ledger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ledger: local })
      }, 3, isCurrentSession);
      if (!isCurrentSession()) return false;
      if (!res || !res.ok) {
        this._setSyncStatus('pending');
        return false;
      }
      try {
        const data = await res.json();
        if (!isCurrentSession() || !data?.success || !data?.ledger) return false;
        // El progreso puede cambiar mientras la petición está en vuelo.
        // Fusionar la respuesta con el registro local más reciente evita que una
        // respuesta antigua borre progreso creado durante la sincronización.
        const latestLocal = this._loadMatchLedger();
        if (!latestLocal || !isCurrentSession()) return false;
        const merged = mergeMatchLedgers(latestLocal, data.ledger);
        this.matchLedger = merged;
        writeJSON(K_MATCH_LEDGER, merged);
        this._streakUpdatedAt = merged.streakUpdatedAt;
        this._streakEventId = merged.streakEventId;
        const currentBestStreak = this.stats.bestStreak || 0;
        const aggregate = aggregateMatchLedger(merged);
        this.stats = normalizeStats({
          ...aggregate,
          bestStreak: Math.max(currentBestStreak, aggregate.bestStreak || 0)
        }, { ...this.stats });
        writeJSON(K_STATS, this.stats);
        const now = Date.now();
        try {
          localStorage.setItem('deadHorizon.lastSyncAt', String(now));
          localStorage.removeItem('deadHorizon.cloudPending');
        } catch (e) { /* sin almacenamiento */ }
        this._setSyncStatus('ok', now);
        if (this.game.state === 'menu' || this.game.state === 'profile' || this.game.state === 'stats') this.renderStats();
        return true;
      } catch (err) {
        this._setSyncStatus('pending');
        return false;
      }
    });
  }

  async syncStatsCloud() {
    return this.syncMatchLedgerCloud();
  }

  async _cloudSaveStreaks() {
    this._loadMatchLedger();
    const token = this._token();
    const scope = accountScope();
    if (!token || !scope) return;
    const isCurrentSession = createSessionGuard(() => this._token(), accountScope, token, scope);
    const payload = {
      id: 'streaks', label: 'Rachas y logros', updatedAt: new Date().toISOString(),
      streaks: this.streaks, achievements: this.achievements,
      identity: this.identity?.id || this.getId()
    };
    try {
      if (!isCurrentSession()) return;
      await fetch(`${this._apiBase()}/api/saves/cloud-save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slot: 'streaks', saveData: payload })
      });
      if (!isCurrentSession()) return;
    } catch (e) { /* sin conexión: queda solo en el dispositivo */ }
  }

  async syncStreaksCloud() {
    this._loadMatchLedger();
    const token = this._token();
    const scope = accountScope();
    if (!token) return;
    const isCurrentSession = createSessionGuard(() => this._token(), accountScope, token, scope);
    try {
      const res = await fetch(`${this._apiBase()}/api/saves/cloud-all`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok || !isCurrentSession()) return;
      const { saves } = await res.json();
      if (!isCurrentSession()) return;
      const row = (saves || []).find((s) => s.save_data && s.save_data.id === 'streaks');
      if (!row) { this._renderAchievements(); return; }
      const cloud = row.save_data;
      for (const remote of cloud.streaks || []) {
        if (!remote || !remote.id) continue;
        const idx = this.streaks.findIndex((local) => local.id === remote.id);
        if (idx === -1) {
          this.streaks.push(remote);
          continue;
        }
        const local = this.streaks[idx];
        const remoteTime = Date.parse(remote.updatedAt || 0) || 0;
        const localTime = Date.parse(local.updatedAt || 0) || 0;
        const latest = remoteTime > localTime ? remote : local;
        this.streaks[idx] = {
          ...local,
          ...latest,
          // Best/victory totals never decrease; current streak follows the newest event,
          // so a reset after a loss can propagate to another device.
          best: Math.max(Number(local.best) || 0, Number(remote.best) || 0),
          victories: Math.max(Number(local.victories) || 0, Number(remote.victories) || 0)
        };
      }
      this.achievements = { ...(cloud.achievements || {}), ...this.achievements };
      writeJSON(K_STREAKS, this.streaks);
      writeJSON(K_ACH, this.achievements);
      this._renderStreaks();
      this._renderAchievements();
    } catch (e) { /* sin conexión */ }
  }

  _renderStreaks() {
    const body = document.getElementById('streak-rows');
    if (!body) return;
    const list = [...this.streaks].filter((r) => r && !r.demo).sort((a, b) => (b.best || 0) - (a.best || 0) || (b.victories || 0) - (a.victories || 0));
    if (!list.length) {
      body.innerHTML = '<div class="lead-row empty"><span class="lead-rank">—</span><span class="lead-name"><strong>Sin rachas todavía</strong><small>Gana una partida para empezar tu racha</small></span><span class="lead-val">0</span><span class="lead-val">0</span><span class="lead-val">0</span></div>';
      return;
    }
    body.innerHTML = list.slice(0, 25).map((r, idx) => `
      <div class="lead-row ${idx === 0 ? 'first' : ''} ${r.id === this.getId() ? 'me' : ''}">
        <span class="lead-rank">#${idx + 1}</span>
        ${avatarChip(r.name, 'sm')}<span class="lead-name"><strong>${esc(r.name)}</strong><small>${r.current > 0 ? 'Racha activa: ' + r.current : 'Sin racha activa'}</small></span>
        <span class="lead-val kills">${r.victories || 0}</span>
        <span class="lead-val streak">▲ ${r.best || 0}</span>
        <span class="lead-val">${r.current || 0}</span>
      </div>`).join('');
  }


  _loadSquadLeaderboard() {
    // No se inventan equipos: el ranking de escuadrones aún no tiene API validada.
    return [];
  }

  _renderSquadLeaderboard() {
    const container = document.getElementById('squad-leaderboard-rows');
    if (!container) return;
    container.innerHTML = '<div class="lead-empty">El ranking de escuadrones todavía no está disponible. Se mostrará cuando el servidor pueda validar sus resultados.</div>';
  }

  _queueGlobalLeaderboardResult(kills, waveReached, survivedTime) {
    this._loadMatchLedger();
    const next = normalizeLeaderboardSubmission({
      kills, wave_reached: waveReached, survived_time: survivedTime
    });
    if (!next) return false;
    const pending = readJSON(K_GLOBAL_LEADER_PENDING, null);
    if (!isBetterLeaderboardSubmission(next, pending)) return false;
    if (!writeJSON(K_GLOBAL_LEADER_PENDING, next)) return false;
    this._syncGlobalLeaderboardPending();
    return true;
  }

  async _syncGlobalLeaderboardPending() {
    this._loadMatchLedger();
    const token = this._token();
    const scope = accountScope();
    const pending = readJSON(K_GLOBAL_LEADER_PENDING, null);
    if (!token || !scope || !normalizeLeaderboardSubmission(pending)) return false;
    const existing = this._globalLeaderboardSyncPromises.get(scope);
    if (existing) return existing;

    const isCurrentSession = createSessionGuard(() => this._token(), accountScope, token, scope);
    const task = (async () => {
      let wait = 1000;
      for (let attempt = 0; attempt < 3; attempt++) {
        if (!isCurrentSession()) return false;
        let response = null;
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeout = controller ? setTimeout(() => controller.abort(), 9000) : null;
        try {
          response = await fetch(`${this._apiBase()}/api/leaderboard/submit`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(pending),
            signal: controller ? controller.signal : undefined
          });
        } catch (_) {
          // El resultado permanece en almacenamiento local para reintentar al volver la conexión.
        } finally {
          if (timeout) clearTimeout(timeout);
        }
        if (!isCurrentSession()) return false;
        if (response?.ok) {
          let data = null;
          try { data = await response.json(); } catch (_) { return false; }
          if (!isCurrentSession()) return false;
          // El servidor rechaza de forma explícita las puntuaciones no verificadas.
          // Se descarta solo la cola de envío; el ledger local de la partida se conserva.
          if (response.status === 202 && data?.pendingServerValidation === true) {
            const latest = readJSON(K_GLOBAL_LEADER_PENDING, null);
            if (sameLeaderboardSubmission(latest, pending)) {
              try { localStorage.removeItem(K_GLOBAL_LEADER_PENDING); } catch (_) {}
            }
            const status = document.getElementById('global-leaderboard-status');
            if (status) status.textContent = 'Tu puntuación queda pendiente de validación del servidor.';
            return true;
          }
          if (data?.success !== true) return false;
          const latest = readJSON(K_GLOBAL_LEADER_PENDING, null);
          if (sameLeaderboardSubmission(latest, pending)) {
            try { localStorage.removeItem(K_GLOBAL_LEADER_PENDING); } catch (_) {}
          }
          if (this.game.state === 'leaderboard') this._loadGlobalLeaderboard();
          return true;
        }
        if (response && response.status < 500 && response.status !== 429) return false;
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, wait));
          if (!isCurrentSession()) return false;
          wait *= 2;
        }
      }
      return false;
    })();
    this._globalLeaderboardSyncPromises.set(scope, task);
    try {
      return await task;
    } finally {
      if (this._globalLeaderboardSyncPromises.get(scope) === task) {
        this._globalLeaderboardSyncPromises.delete(scope);
      }
    }
  }

  async _loadGlobalLeaderboard() {
    const container = document.getElementById('global-leaderboard-rows');
    const status = document.getElementById('global-leaderboard-status');
    if (!container) return;
    const requestId = (this._globalLeaderboardRequestId || 0) + 1;
    this._globalLeaderboardRequestId = requestId;
    if (status) status.textContent = 'Conectando con el servidor…';
    container.innerHTML = '<div class="lead-empty">Cargando clasificación global…</div>';
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), 9000) : null;
    try {
      const response = await fetch(`${this._apiBase()}/api/leaderboard`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (requestId !== this._globalLeaderboardRequestId) return;
      const rows = Array.isArray(payload?.leaderboard) ? payload.leaderboard : [];
      const safeRows = rows.filter((row) =>
        row && typeof row.username === 'string' &&
        Number.isSafeInteger(Number(row.kills)) && Number(row.kills) >= 0 &&
        Number.isSafeInteger(Number(row.wave_reached)) && Number(row.wave_reached) >= 1 &&
        Number.isSafeInteger(Number(row.survived_time)) && Number(row.survived_time) >= 0
      ).slice(0, 25);
      if (payload?.pendingServerValidation === true) {
        container.innerHTML = '<div class="lead-empty">El ranking competitivo está temporalmente oculto hasta que el servidor pueda verificar las partidas. Tu progreso personal sigue guardado.</div>';
      } else if (!safeRows.length) {
        container.innerHTML = '<div class="lead-empty">Todavía no hay resultados globales registrados.</div>';
      } else {
        container.innerHTML = safeRows.map((row, index) => {
          const seconds = Number(row.survived_time);
          const duration = seconds >= 3600
            ? `${Math.floor(seconds / 3600)} h ${Math.floor((seconds % 3600) / 60)} min`
            : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
          return `<div class="lead-row ${index === 0 ? 'first' : ''}">
            <span class="lead-rank">#${index + 1}</span>
            <span class="lead-name"><strong>${esc(row.username)}</strong><small>Registro recibido por el servidor · No verificado</small></span>
            <span class="lead-val kills">☠ ${Number(row.kills).toLocaleString('es-MX')}</span>
            <span class="lead-val days">● Ola ${Number(row.wave_reached).toLocaleString('es-MX')}</span>
            <span class="lead-val time">⏱ ${esc(duration)}</span>
          </div>`;
        }).join('');
      }
      if (status) status.textContent = payload?.pendingServerValidation === true
        ? 'Clasificación pausada · Se conservan los datos personales.'
        : 'Datos del servidor · Los resultados aún no tienen verificación antitrampas.';
    } catch (error) {
      if (requestId !== this._globalLeaderboardRequestId) return;
      container.innerHTML = '<div class="lead-empty">No se pudo conectar al ranking global. Tu progreso local no se modificó.</div>';
      if (status) status.textContent = 'Servidor no disponible. Intenta de nuevo al volver a abrir esta pantalla.';
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  _renderLeaderboard(sortBy = 'kills') {
    const list = [...this.leaderboard];
    if (sortBy === 'days') list.sort((a, b) => b.days - a.days);
    else if (sortBy === 'time') list.sort((a, b) => (b.timeSec || 0) - (a.timeSec || 0));
    else list.sort((a, b) => b.kills - a.kills);
    const container = document.getElementById('leaderboard-rows');
    if (!container) return;
    container.innerHTML = list.slice(0, 50).map((item, idx) => `
      <div class="lead-row ${idx === 0 ? 'first' : ''} ${item.self && item.name === this.identity.nick ? 'me' : ''}">
        <span class="lead-rank">#${idx + 1}</span>
        ${avatarChip(item.name, 'sm')}<span class="lead-name"><strong>${esc(item.name)}</strong><small>${item.demo ? 'DEMO · ' : ''}${esc(item.date || 'Sector 07')}</small></span>
        <span class="lead-val kills">☠ ${item.kills}</span>
        <span class="lead-val days">▣ ${item.days} d</span>
        <span class="lead-val time">⏱ ${esc(item.time)}</span>
      </div>`).join('');
  }
}
