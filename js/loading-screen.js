// Dead Horizon - Pantalla de carga única: arranque del juego y carga de cada partida
const $ = (id) => document.getElementById(id);
const STEPS = [
  'Preparando el terreno…',
  'Cargando el motor 3D…',
  'Colocando edificios y refugios…',
  'Repartiendo suministros…',
  'Afuera ya hay infectados…'
];
const TIPS = [
  'La <b>linterna</b> no gasta batería. Úsala de noche.',
  'El <b>radar</b> marca por dónde vienen los infectados.',
  'Con la vida baja oirás <b>latidos</b>: busca refugio.',
  'Los <b>refugios</b> tienen torretas automáticas y luces de emergencia.',
  'Dispara a la <b>cabeza</b> para ahorrar balas.',
  'De noche solo ves lo que ilumina el <b>fuego</b>.',
  'La <b>alarma</b> avisa cuando una horda se acerca.',
  'Recarga detrás de una <b>barricada</b>, no al aire libre.'
];

const el = $('dh-loading'), fill = $('dh-load-fill'), step = $('dh-load-step'), tip = $('dh-load-tip'), perks = $('dh-load-perks');
let mode = 'boot';            // 'boot' = arranque · 'match' = cargando una partida
let idx = 0, pct = 8, bootDone = false, errorShown = false, hideTimer = null;
const t0 = performance.now();

const randomTip = () => { if (tip) tip.innerHTML = TIPS[Math.floor(Math.random() * TIPS.length)]; };
const setBar = (p) => { if (fill) fill.style.width = Math.max(0, Math.min(100, p)).toFixed(0) + '%'; };

// ---------- arranque del juego
function paintBoot() { setBar(pct); if (step && !errorShown) step.textContent = STEPS[Math.min(idx, STEPS.length - 1)]; }
randomTip();
paintBoot();

const stepTimer = setInterval(() => {
  if (mode === 'boot' && !bootDone && idx < STEPS.length - 1) { idx++; pct = Math.max(pct, 18 + idx * 17); paintBoot(); }
}, 900);

const tick = () => {
  if (bootDone) return;
  if (mode === 'boot') { pct = Math.min(94, pct + 0.55); paintBoot(); }
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);

function hide(delay = 380) {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (!el) return;
    el.classList.add('out');
    document.body.classList.add('dh-ready');
    setTimeout(() => { if (el.classList.contains('out')) el.style.display = 'none'; }, location.hostname.indexOf('dead-horizon-web-test')===0 ? 350 : 700);
  }, delay);
}

function show() {
  if (!el) return;
  const testHost = location.hostname.indexOf('dead-horizon-web-test') === 0;
  if (!testHost) el.style.animation = 'none';
  else { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = 'dhTestLoadHide .35s ease 8s forwards'; setTimeout(() => { if (mode === 'match') hide(0); }, 8000); } // v249: salida CSS a 8 s aunque el hilo este bloqueado
  clearTimeout(hideTimer);
  el.style.display = '';
  void el.offsetWidth;
  el.classList.remove('out');
}

function finishBoot() {
  // v241: si el lobby ya esta activo (incluido el fallback sin 3D de la web
  // de pruebas) la carga se quita aunque hubiera error de arranque; antes
  // errorShown + falta de __cloneXit dejaban el overlay tapando el lobby.
  const menuOn = !!document.querySelector('#screen-menu.active');
  if (bootDone || (errorShown && !menuOn)) return;
  bootDone = true;
  clearInterval(stepTimer);
  if (step) step.textContent = 'Listo.';
  setBar(100);
  hide(380);
}

// El arranque termina cuando el juego ya salió de su estado de inicio y la pantalla vieja ya no está activa
let tries = 0;
const wait = setInterval(() => {
  tries++;
  const g = window.__cloneXit;
  const act = document.querySelector('.screen.active');
  // Listo cuando el juego ya mostró otra pantalla (menú, verificación gráfica…) y la de inicio dejó de estar activa
  const menuOn = !!document.querySelector('#screen-menu.active');
  const authOn = !!document.querySelector('#modal-auth:not(.hidden)');
  const testHost = location.hostname.indexOf('dead-horizon-web-test') === 0;
  const ready = menuOn || (testHost && authOn) || (!!g && ((g.state && g.state !== 'boot') || (!!act && act.id !== 'screen-boot')));
  const minWait = menuOn || (performance.now() - t0) > 500;
  if (ready && minWait) { clearInterval(wait); finishBoot(); }
  else if (testHost && tries > 30 && !bootDone) { clearInterval(wait); bootDone = true; hide(0); }
  else if (tries > 120 && !errorShown && !bootDone) {
    if (step) step.textContent = 'Está tardando más de lo normal… recarga la página';
  }
}, 100);

// Si el arranque falla, el error se ve aquí y la carga no se cierra sola
const bootLabel = $('boot-label');
if (bootLabel && window.MutationObserver) {
  new MutationObserver(() => {
    const t = (bootLabel.textContent || '').trim();
    if (/^Error/i.test(t) && mode === 'boot' && !bootDone) {
      errorShown = true;
      if (step) step.textContent = t;
    }
  }).observe(bootLabel, { childList: true, characterData: true, subtree: true });
}

// ---------- carga de una partida (sustituye a la pantalla antigua)
const old = $('screen-loading');
function paintMatch() {
  const f = $('load-fill'), l = $('load-label'), p = $('load-percent'), t = $('load-tip'), k = $('load-duo-perks');
  const width = f && f.style.width ? parseFloat(f.style.width) || 0 : 0;
  setBar(width);
  const label = l ? l.textContent.trim() : '';
  if (step) step.textContent = (label ? label : 'Cargando…') + (p && p.textContent ? ' · ' + p.textContent.trim() : '');
  if (tip && t && t.textContent) tip.textContent = t.textContent;
  if (perks) perks.innerHTML = k ? k.innerHTML : '';
}
function startMatch() {
  mode = 'match';
  bootDone = true;
  clearInterval(stepTimer);
  show();
  paintMatch();
}
function endMatch() {
  if (mode !== 'match') return;
  mode = 'boot';
  const f = $('load-fill'); if (f) setBar(100);
  if (step) step.textContent = 'Listo.';
  hide(300);
}

if (old && window.MutationObserver) {
  const sync = () => {
    const active = old.classList.contains('active');
    if (active && mode !== 'match') startMatch();
    else if (active && mode === 'match') paintMatch();
    else if (!active && mode === 'match') endMatch();
  };
  new MutationObserver(sync).observe(old, { attributes: true, attributeFilter: ['class'] });
  const watch = new MutationObserver(() => { if (mode === 'match') paintMatch(); });
  ['load-fill', 'load-label', 'load-percent', 'load-tip', 'load-duo-perks'].forEach((id) => {
    const n = $(id);
    if (n) watch.observe(n, { attributes: true, childList: true, characterData: true, subtree: true });
  });
  if (old.classList.contains('active')) startMatch();
}

window.DHLoading = { show, hide, get mode() { return mode; } };
