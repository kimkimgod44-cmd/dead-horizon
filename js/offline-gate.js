// Dead Horizon - Sin conexión: solo lo local queda disponible.
// Bloquea con aviso cuenta/amigos/tienda/salas/recompensas/chat/clan/correo/pase/ruleta.
// Deja partida, mapas, modos, ajustes y perfil local.
(function () {
  'use strict';
  var ONLINE_IDS = [
    'btn-friends','btn-shop','btn-clans','btn-open-chat','btn-leaderboard','btn-rank',
    'btn-create-room','btn-join-room','btn-room-start','btn-room-rejoin','btn-room-copy',
    'btn-room-share','btn-clan-create','btn-clan-leave','btn-clan-chat-send','btn-start-clan-war',
    'btn-fr-add','btn-fr-copy','btn-insp-add-friend','btn-insp-invite-duo','btn-match-chat-toggle',
    'btn-shop-daily-claim','btn-claim-squad-reward','btn-crate-claim','btn-sync-stats',
    'btn-save-bio','btn-save-profile','btn-logout','btn-login-web','btn-auth-submit','btn-auth-github',
    'btn-discord','btn-web','dh-pass-btn','dh-extras-btn','dh-hub-btn','dh-squad-btn',
    'lpc-pass','dh-spin','dh-code-btn','dh-pet-btn','btn-adopt-legacy','btn-conflict-cloud'
  ];
  var ONLINE_SEL = ONLINE_IDS.map(function (id) { return '#' + id; }).join(',') +
    ',.btn-shop-buy,.btn-shop-equip,[data-online-only]';
  var toast = null, banner = null, hideTimer = null;

  function isOffline() { return !navigator.onLine; }

  function showToast(msg) {
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'dh-offline-toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = msg || '▲ Sin conexión: esto necesita internet. Puedes jugar partida, mapas y modos sin conexión.';
    toast.classList.add('show');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { toast.classList.remove('show'); }, 3200);
  }

  function paint() {
    var off = isOffline();
    document.body.classList.toggle('dh-offline', off);
    document.querySelectorAll(ONLINE_SEL).forEach(function (el) {
      el.classList.toggle('dh-online-only', off);
      if (off) { el.setAttribute('aria-disabled', 'true'); el.title = 'Necesita internet'; }
      else { el.removeAttribute('aria-disabled'); if (el.title === 'Necesita internet') el.removeAttribute('title'); }
    });
    if (off && !banner) {
      banner = document.createElement('div');
      banner.id = 'dh-offline-banner';
      banner.textContent = '● SIN CONEXIÓN · Solo partida, mapas, modos, ajustes y perfil local';
      document.body.appendChild(banner);
    }
    if (banner) banner.style.display = off ? '' : 'none';
  }

  // Intercepta antes que cualquier otro manejador: el botón no abre nada offline.
  document.addEventListener('click', function (e) {
    if (!isOffline()) return;
    var el = e.target.closest ? e.target.closest(ONLINE_SEL) : null;
    if (!el) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    showToast();
  }, true);
  document.addEventListener('submit', function (e) {
    if (isOffline() && e.target && e.target.id === 'form-auth') {
      e.preventDefault(); e.stopPropagation();
      showToast('▲ Sin conexión: iniciar sesión necesita internet. Si ya tenías sesión guardada, entras directo a jugar.');
    }
  }, true);

  window.addEventListener('offline', function () { paint(); showToast(); });
  window.addEventListener('online', function () { paint(); showToast('● Conexión recuperada: todo disponible otra vez.'); });
  // Botones inyectados después (pase, ruleta, centro, sala): repintar al aparecer.
  var pending = false;
  new MutationObserver(function (muts) {
    if (!isOffline() || pending) return;
    var hit = muts.some(function (m) {
      return Array.prototype.some.call(m.addedNodes, function (n) {
        return n.nodeType === 1 && (n.matches && n.matches(ONLINE_SEL) || n.querySelector && n.querySelector(ONLINE_SEL));
      });
    });
    if (!hit) return;
    pending = true;
    setTimeout(function () { pending = false; paint(); }, 300);
  }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint);
  else paint();
  window.__dhOfflineGate = { paint: paint, isOffline: isOffline };
})();
