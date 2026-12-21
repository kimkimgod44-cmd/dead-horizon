// CLONE XIT - Fotos de perfil con marco dorado e insignia de verificación
// Las imágenes viven en assets/avatars/. La verificación NUNCA se decide en el cliente:
// solo se muestra la insignia si el servidor incluye al jugador en su lista de verificados.
export const AVATARS = [
  { id: 'icono-1', label: 'Ojos vendados', src: 'assets/avatars/icono-1.jpg' },
  { id: 'icono-2', label: 'Pro League', src: 'assets/avatars/icono-2.jpg' }
];
export const FRAME_SRC = 'assets/avatars/marco-dorado.png';
export const VERIFIED_SRC = 'assets/avatars/verificado.png';

const K_AVATAR = 'cloneXit.avatar.v1';
const K_VERIFIED = 'cloneXit.verifiedList.v1';

export function getAvatarId() {
  try { const v = localStorage.getItem(K_AVATAR); if (AVATARS.some((a) => a.id === v)) return v; } catch (e) { /* sin almacenamiento */ }
  return AVATARS[0].id;
}

export function setAvatarId(id) {
  if (!AVATARS.some((a) => a.id === id)) return;
  try { localStorage.setItem(K_AVATAR, id); } catch (e) { /* sin almacenamiento */ }
}

// Foto cuadrada colocada exactamente dentro del hueco del marco
export function avatarMarkup(id) {
  const a = AVATARS.find((x) => x.id === id) || AVATARS[0];
  return `<img class="av-photo" src="${a.src}" alt="${a.label}" draggable="false">` +
    `<img class="av-frame" src="${FRAME_SRC}" alt="" draggable="false">`;
}

export function paintAvatar(el, id) {
  if (!el) return;
  el.classList.add('av-slot');
  el.innerHTML = avatarMarkup(id);
}

// ------------------------------------------------------------ verificación
function readList() {
  try { return JSON.parse(localStorage.getItem(K_VERIFIED)) || { ids: [], nicks: [] }; } catch (e) { return { ids: [], nicks: [] }; }
}

export function isVerified(user) {
  if (!user) return false;
  if (user.verified === true) return true;
  const list = readList();
  const id = String(user.id || '').toUpperCase();
  const nick = String(user.nick || '').toLowerCase();
  return (!!id && list.ids.includes(id)) || (!!nick && list.nicks.includes(nick));
}

export function verifiedBadge(title = 'Cuenta verificada') {
  return `<img class="av-verified-img" src="${VERIFIED_SRC}" alt="${title}" draggable="false">`;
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
  if (isVerified({ nick: name })) {
    const badge = document.createElement('img');
    badge.className = 'av-verified-img chat-badge';
    badge.src = VERIFIED_SRC;
    badge.alt = 'Cuenta verificada';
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
  tip.innerHTML = '<b>Cuenta verificada</b><span>Este jugador fue verificado por la administración del juego.</span>';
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
