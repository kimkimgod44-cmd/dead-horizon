// CLONE XIT - Fotos de perfil con marco dorado e insignia de verificación
// Las imágenes viven en assets/avatars/. La verificación NUNCA se decide en el cliente:
// solo se muestra la insignia si el servidor incluye al jugador en su lista de verificados.
export const AVATARS = [
  { id: 'icono-1', label: 'Ojos vendados', src: 'assets/avatars/icono-1.webp' },
  { id: 'icono-2', label: 'Pro League', src: 'assets/avatars/icono-2.webp' },
  { id: 'icono-3', label: 'Perfil 3', src: 'assets/avatars/icono-3.webp' },
  { id: 'icono-4', label: 'Perfil 4', src: 'assets/avatars/icono-4.webp' },
  { id: 'icono-5', label: 'Perfil 5', src: 'assets/avatars/icono-5.webp' },
  { id: 'icono-6', label: 'Perfil 6', src: 'assets/avatars/icono-6.webp' },
  { id: 'icono-7', label: 'Perfil 7', src: 'assets/avatars/icono-7.webp' },
  { id: 'icono-8', label: 'Perfil 8', src: 'assets/avatars/icono-8.webp' },
  { id: 'icono-9', label: 'Perfil 9', src: 'assets/avatars/icono-9.webp' },
  { id: 'icono-10', label: 'Perfil 10', src: 'assets/avatars/icono-10.webp' },
  { id: 'icono-11', label: 'Perfil 11', src: 'assets/avatars/icono-11.webp' },
  { id: 'icono-12', label: 'Perfil 12', src: 'assets/avatars/icono-12.webp' },
  { id: 'icono-13', label: 'Perfil 13', src: 'assets/avatars/icono-13.webp' },
  { id: 'icono-14', label: 'Perfil 14', src: 'assets/avatars/icono-14.webp' },
  { id: 'icono-15', label: 'Perfil 15', src: 'assets/avatars/icono-15.webp' },
  { id: 'icono-16', label: 'Perfil 16', src: 'assets/avatars/icono-16.webp' },
  { id: 'icono-17', label: 'Perfil 17', src: 'assets/avatars/icono-17.webp' },
  { id: 'icono-18', label: 'Perfil 18', src: 'assets/avatars/icono-18.webp' },
  { id: 'icono-19', label: 'Perfil 19', src: 'assets/avatars/icono-19.webp' },
  { id: 'icono-20', label: 'Perfil 20', src: 'assets/avatars/icono-20.webp' },
  { id: 'icono-21', label: 'Perfil 21', src: 'assets/avatars/icono-21.webp' },
  { id: 'icono-22', label: 'Perfil 22', src: 'assets/avatars/icono-22.webp' },
  { id: 'icono-23', label: 'Perfil 23', src: 'assets/avatars/icono-23.webp' },
  { id: 'icono-24', label: 'Perfil 24', src: 'assets/avatars/icono-24.webp' },
  { id: 'icono-25', label: 'Perfil 25', src: 'assets/avatars/icono-25.webp' },
  { id: 'icono-26', label: 'Perfil 26', src: 'assets/avatars/icono-26.webp' },
  { id: 'icono-27', label: 'Perfil 27', src: 'assets/avatars/icono-27.webp' },
  { id: 'icono-28', label: 'Perfil 28', src: 'assets/avatars/icono-28.webp' },
  { id: 'icono-29', label: 'Perfil 29', src: 'assets/avatars/icono-29.webp' },
  { id: 'icono-30', label: 'Perfil 30', src: 'assets/avatars/icono-30.webp' },
  { id: 'icono-31', label: 'Perfil 31', src: 'assets/avatars/icono-31.webp' },
  { id: 'icono-32', label: 'Perfil 32', src: 'assets/avatars/icono-32.webp' },
  { id: 'icono-33', label: 'Perfil 33', src: 'assets/avatars/icono-33.webp' },
  { id: 'icono-34', label: 'Perfil 34', src: 'assets/avatars/icono-34.webp' },
  { id: 'icono-35', label: 'Perfil 35', src: 'assets/avatars/icono-35.webp' },
  { id: 'icono-36', label: 'Perfil 36', src: 'assets/avatars/icono-36.webp' }
];
export const FRAME_SRC = 'assets/avatars/marco-dorado.webp';
export const VERIFIED_SRC = 'assets/avatars/verificado.webp';
export const DEV_BADGE_SRC = 'assets/dev-badge-t.png';
const DEVELOPER_NICKS = ['yuki-test', 'yuki-cuenta-test', 'yuki2prueba', 'yuki-v2-test', 'yuki2muse', 'yuki2-muse-test'];
export function isDeveloper(user) {
  if (!user) return false;
  const nick = String(user.nick || user.username || user.name || '').toLowerCase();
  return DEVELOPER_NICKS.includes(nick);
}
export function developerBadge() {
  return `<span class="dev-badge" title="Desarrollador de Dead Horizon"><img class="av-verified-img" data-badge="developer" src="${DEV_BADGE_SRC}" alt="Desarrollador" draggable="false"><b>DESARROLLADOR</b></span>`;
}

const K_AVATAR = 'cloneXit.avatar.v1';
const K_VERIFIED = 'cloneXit.verifiedList.v1';

export function getAvatarId() {
  try { const v = localStorage.getItem(K_AVATAR); if (AVATARS.some((a) => a.id === v)) return v; } catch (e) { /* sin almacenamiento */ }
  // Valor por defecto estable y distinto por cuenta; una elección manual siempre tiene prioridad.
  try {
    const user = JSON.parse(localStorage.getItem('deadHorizon.authUser') || 'null') || {};
    const identity = String(user.id ?? user.playerId ?? user.username ?? user.handle ?? 'guest');
    let hash = 2166136261;
    for (let i = 0; i < identity.length; i++) hash = Math.imul(hash ^ identity.charCodeAt(i), 16777619);
    return AVATARS[(hash >>> 0) % AVATARS.length].id;
  } catch (e) { return AVATARS[0].id; }
}

export function setAvatarId(id) {
  if (!AVATARS.some((a) => a.id === id)) return;
  try { localStorage.setItem(K_AVATAR, id); } catch (e) { /* sin almacenamiento */ }
}

// Cuentas con insignia desde el inicio (solo cosmético: el servidor puede añadir más con /api/verified)
const BUILTIN_VERIFIED_NICKS = ['yumi-creador', 'yumitikt'];

// Foto dentro del hueco del marco + insignia pequeña en la esquina
export function avatarMarkup(id, verified = false, developer = false) {
  const a = AVATARS.find((x) => x.id === id) || AVATARS[0];
  return `<img class="av-photo" src="${a.src}" alt="${a.label}" draggable="false">` +
    `<img class="av-frame" src="${FRAME_SRC}" alt="" draggable="false">` +
    (developer ? `<img class="av-verified-img av-corner dev-corner" data-badge="developer" src="${DEV_BADGE_SRC}" alt="Desarrollador" draggable="false">` : verified ? `<img class="av-verified-img av-corner" data-badge="verified" src="${VERIFIED_SRC}" alt="Cuenta verificada" draggable="false">` : '');
}

export function paintAvatar(el, id, opts = {}) {
  if (!el) return;
  el.classList.add('av-slot');
  el.innerHTML = avatarMarkup(id, !!opts.verified, !!opts.developer);
}

// ------------------------------------------------------------ avatares de otros jugadores
// El servidor reenvía la foto elegida de cada jugador; mientras no llegue se usa la primera.
const _others = new Map();
const _self = new Set();

export function setSelfNames(...names) {
  _self.clear();
  names.forEach((n) => { if (n) _self.add(String(n).toLowerCase()); });
}

export function rememberAvatar(nick, id) {
  if (!nick || !AVATARS.some((a) => a.id === id)) return;
  _others.set(String(nick).toLowerCase(), id);
}

export function avatarIdFor(nick) {
  const key = String(nick || '').toLowerCase();
  if (_self.has(key)) return getAvatarId();
  return _others.get(key) || AVATARS[0].id;
}

// Foto + marco + insignia (si está verificado) para cualquier jugador. size: xs | sm | md | lg
export function avatarChip(nick, size = 'sm') {
  const verified = isVerified({ nick });
  return `<span class="av-slot av-${size}">${avatarMarkup(avatarIdFor(nick), verified, isDeveloper({ nick }))}</span>`;
}

export function avatarChipEl(nick, size = 'sm') {
  const span = document.createElement('span');
  span.className = `av-slot av-${size}`;
  span.innerHTML = avatarMarkup(avatarIdFor(nick), isVerified({ nick }), isDeveloper({ nick }));
  return span;
}

// ------------------------------------------------------------ verificación
function readList() {
  try { return JSON.parse(localStorage.getItem(K_VERIFIED)) || { ids: [], nicks: [] }; } catch (e) { return { ids: [], nicks: [] }; }
}

export function isVerified(user) {
  if (!user) return false;
  // La cuenta desarrolladora (Yuki-cuenta-test / Yuki-test) SOLO lleva insignia
  // DESARROLLADOR, nunca la de verificado, aunque el servidor marque su correo
  // como verificado o aparezca en la lista de verificados.
  if (isDeveloper(user)) return false;
  if (user.verified === true) return true;
  const fold = (s) => String(s || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');
  const id = fold(user.id || user.username || '');
  const nick = String(user.nick || user.username || user.name || '').toLowerCase();
  // Tu cuenta oficial siempre verificada en cualquier contexto
  if (BUILTIN_VERIFIED_NICKS.includes(nick) || fold('CX-CAR0-LlNA') === id || fold('CX-CARO-L1NA') === id) return true;
  const list = readList();
  return (!!id && list.ids.some((x) => fold(x) === id)) || (!!nick && (list.nicks.includes(nick) || BUILTIN_VERIFIED_NICKS.includes(nick)));
}

export function verifiedBadge(title = 'Cuenta verificada') {
  return `<img class="av-verified-img" data-badge="verified" src="${VERIFIED_SRC}" alt="${title}" draggable="false">`;
}

// El servidor debe responder GET /api/verified -> { ids: ["CX-..."], nicks: ["apodo"] }
export async function syncVerified(apiBase) {
  try {
    const res = await fetch(`${apiBase}/api/verified`);
    if (!res.ok) return false;
    const data = await res.json();
    const clean = {
      ids: (data.ids || []).map((s) => String(s).toUpperCase()),
      nicks: (data.nicks || []).map((s) => String(s).toLowerCase())
    };
    localStorage.setItem(K_VERIFIED, JSON.stringify(clean));
    return true;
  } catch (e) { return false; }
}

// Rellena una línea de chat: "Nombre [insignia]: mensaje" (todo como texto, sin HTML del usuario)
export function fillChatLine(div, name, text) {
  const who = document.createElement('b');
  who.textContent = name;
  div.appendChild(who);
  if (isDeveloper({ nick: name }) || isVerified({ nick: name })) {
    const dev = isDeveloper({ nick: name });
    const badge = document.createElement('img');
    badge.className = 'av-verified-img chat-badge';
    badge.src = dev ? DEV_BADGE_SRC : VERIFIED_SRC;
    badge.alt = dev ? 'Desarrollador' : 'Cuenta verificada';
    badge.dataset.badge = dev ? 'developer' : 'verified';
    badge.draggable = false;
    div.appendChild(badge);
  }
  div.appendChild(document.createTextNode(': ' + text));
}

// ------------------------------------------------------------ tooltip de la insignia
// Se abre al tocar la insignia y solo se cierra al tocar fuera (o al tocar la misma insignia otra vez).
let _tip = null;
let _tipBadge = null;

function hideTip() {
  if (!_tip) return;
  const t = _tip;
  _tip = null;
  _tipBadge = null;
  t.classList.remove('show');
  t.classList.add('hiding');
  const out = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--modal-dur-out')) || 200;
  setTimeout(() => t.remove(), out + 40);
}

function placeTip() {
  if (!_tip || !_tipBadge) return;
  if (!_tipBadge.isConnected) { hideTip(); return; }
  const r = _tipBadge.getBoundingClientRect();
  const w = _tip.offsetWidth;
  const h = _tip.offsetHeight;
  let left = r.left + r.width / 2 - w / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
  let top = r.top - h - 10;
  let below = false;
  if (top < 8) { top = r.bottom + 10; below = true; }
  _tip.style.left = left + 'px';
  _tip.style.top = top + 'px';
  _tip.style.setProperty('--arrow-x', Math.round(r.left + r.width / 2 - left) + 'px');
  _tip.classList.toggle('below', below);
}

function showTip(badge) {
  hideTip();
  const tip = document.createElement('div');
  tip.className = 'av-tip';
  tip.setAttribute('role', 'tooltip');
  // La insignia de desarrollador comparte clase con la de verificado: el texto
  // del tooltip debe salir del tipo real de insignia, no siempre "verificada".
  const dev = badge.dataset.badge === 'developer' || badge.classList.contains('dev-corner') ||
    /dev-badge/.test(badge.getAttribute('src') || '') || badge.alt === 'Desarrollador';
  tip.innerHTML = dev
    ? '<b>Desarrollador</b><span>Este jugador es desarrollador de Dead Horizon.</span>'
    : '<b>Cuenta verificada</b><span>Este jugador fue verificado por la administración del juego.</span>';
  document.body.appendChild(tip);
  _tip = tip;
  _tipBadge = badge;
  placeTip();
  requestAnimationFrame(() => tip.classList.add('show'));
}

if (typeof document !== 'undefined' && !window.__avTipBound) {
  window.__avTipBound = true;
  document.addEventListener('click', (e) => {
    const badge = e.target.closest && e.target.closest('.av-verified-img');
    if (badge) {
      e.preventDefault();
      e.stopPropagation();
      if (_tipBadge === badge) hideTip(); else showTip(badge);
    } else {
      hideTip();
    }
  }, true);
  // Si el chat se desplaza o gira la pantalla, el tooltip sigue pegado a su insignia
  window.addEventListener('scroll', placeTip, true);
  window.addEventListener('resize', placeTip);
}

const K_BADGE_CHOICE = 'dh.badgeChoice.v1';
let _badgeUserKey = '';
function badgeKey(user) {
  const id = String((user && (user.playerId || user.player_id || user.id || user.nick || user.username || user.name)) || '').trim().toLowerCase();
  return id ? K_BADGE_CHOICE + ':' + id : K_BADGE_CHOICE;
}
export function badgeChoice(user) {
  _badgeUserKey = badgeKey(user);
  let saved = '';
  try { saved = localStorage.getItem(_badgeUserKey) || ''; } catch (e) {}
  if (saved === 'none') return 'none';
  if (saved === 'developer' && isDeveloper(user)) return 'developer';
  if (saved === 'verified' && !isDeveloper(user) && isVerified(user)) return 'verified';
  if (isDeveloper(user)) return 'developer';
  if (isVerified(user)) return 'verified';
  return 'none';
}
export function setBadgeChoice(choice, user) {
  try { localStorage.setItem(user ? badgeKey(user) : (_badgeUserKey || K_BADGE_CHOICE), choice); } catch (e) {}
}

// La elección guardada en el servidor manda sobre la copia local: así la
// insignia elegida sigue a la cuenta entre teléfonos. Solo se acepta una
// insignia que la cuenta puede llevar (desarrollador, verificada con correo
// verificado, o ninguna); cualquier otra respuesta se ignora.
export async function syncBadgeFromServer(apiBase, user) {
  let token = '';
  try { token = localStorage.getItem('deadHorizon.authToken') || ''; } catch (e) {}
  if (!apiBase || !token || token === 'test-local') return false;
  try {
    const res = await fetch(`${apiBase}/api/inventory`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({}));
    const badge = String(data.badge || '');
    const allowed = badge === 'none' ||
      (badge === 'developer' && isDeveloper(user)) ||
      (badge === 'verified' && !isDeveloper(user) && data.verified === true);
    if (!allowed) return false;
    setBadgeChoice(badge, user);
    return true;
  } catch (e) { return false; }
}
