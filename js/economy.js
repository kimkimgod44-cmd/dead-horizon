// Dead Horizon - Economía de pruebas: una sola Moneda; el oro va aparte y solo llega por correo.
const K = 'cloneXit.eco.v1';
const read = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };

export function initEconomy(game) {
  if (window.__eco) return window.__eco;
  const saved = read();
  const st = { gold: Math.max(0, Math.floor(Number(saved.gold) || 0)) };
  const save = () => { try { localStorage.setItem(K, JSON.stringify(st)); } catch (e) { /* sin almacenamiento */ } };
  const lobby = () => game.lobby;
  const toast = (t, ms = 3200) => { try { game.depth3?.showToast(t, ms); } catch (e) { /* sin toast */ } };
  const token = () => { try { const t = localStorage.getItem('deadHorizon.authToken'); return t === 'test-local' ? null : t; } catch (e) { return null; } };
  const api = () => (lobby() && lobby().apiBase) || 'https://zombi-servidor.onrender.com';
  save(); // limpia saldos viejos de sistemas retirados en pruebas
  const eco = {
    get gold() { return st.gold; },
    matchReward(kills, victory, days) {
      const r = Math.max(10, Math.min(2500, 10 + kills * 12 + (victory ? 400 : 0) + (days || 0) * 20));
      const l = lobby(); if (!l) return;
      const before = l.coins; l.setCoins(before + r);
      const got = l.coins - before;
      if (got > 0) toast(`◉ +${got} por la partida`);
    },
    // Devuelve los datos del correo, o { error: 'nologin' | 'expired' | 'server' | 'network' } para distinguir la causa
    async refreshGold() {
      const t = token(); if (!t) return { error: 'nologin' };
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const r = await fetch(`${api()}/api/mail`, { headers: { Authorization: `Bearer ${t}` } });
          if ([502, 503, 504].includes(r.status) && attempt < 3) { await new Promise((res) => setTimeout(res, 4000)); continue; }
          if (r.status === 401) return { error: 'expired' };
          if (!r.ok) return { error: 'server', status: r.status };
          const d = await r.json(); st.gold = d.gold | 0; save(); paint(); return d;
        } catch (e) {
          if (attempt < 3) { await new Promise((res) => setTimeout(res, 4000)); continue; }
          return { error: 'network' };
        }
      }
      return { error: 'network' };
    },
    pay(price, l) {
      const cost = Math.max(0, Math.floor(Number(price) || 0));
      if (l.coins >= cost) { l.setCoins(l.coins - cost); paint(); return true; }
      toast(`Te faltan Monedas: necesitas ◉ ${cost}.`);
      return false;
    }
  };
  window.__eco = eco;

  const bar = document.createElement('div');
  bar.id = 'eco-bar';
  bar.innerHTML = '<span id="eco-coins"></span><span id="eco-gold"></span><button id="eco-mail" type="button">✉ CORREO</button>';
  document.body.appendChild(bar);
  function paint() {
    const l = lobby();
    bar.querySelector('#eco-coins').innerHTML = `<i class="px-ico coin"></i>${l ? l.coins : 0}`;
    bar.querySelector('#eco-gold').innerHTML = `<i class="px-ico gold"></i>${st.gold}`;
    const menu = !!document.querySelector('#screen-menu.active, #screen-shop.active, #screen-profile.active, #screen-friends.active');
    bar.classList.toggle('show', menu);
  }
  setInterval(paint, 1200); paint();

  const modal = document.createElement('div');
  modal.id = 'eco-mail-modal';
  modal.innerHTML = '<div class="eco-card"><div class="eco-head"><b>✉ CORREO</b><button type="button" id="eco-mail-x">✖</button></div><div id="eco-mail-body"></div></div>';
  document.body.appendChild(modal);
  const body = modal.querySelector('#eco-mail-body');
  const open = async () => {
    modal.classList.add('show');
    if (!token()) { body.innerHTML = '<p>Inicia sesión para usar el correo.</p>'; return; }
    body.innerHTML = '<p>Cargando...</p>';
    const d = await eco.refreshGold();
    if (!d || d.error) {
      const msg = d && d.error === 'expired' ? 'Tu sesión caducó. Cierra sesión y vuelve a entrar.'
        : d && d.error === 'server' ? `El servidor respondió con error (${d.status}). Intenta en un minuto.`
        : 'No se pudo conectar con el servidor.';
      body.innerHTML = `<p>${msg}</p>`; return;
    }
    const rows = (d.mails || []).map((m) => `<div class="eco-mail-row"><div><b>${String(m.subject).replace(/</g, '&lt;')}</b><small><i class="px-ico gold"></i>${m.gold} Oro</small></div>${m.claimed ? '<span>Reclamado ✔</span>' : `<button type="button" data-claim="${m.id}">RECLAMAR</button>`}</div>`).join('');
    body.innerHTML = `<p>Tu saldo: ◉ ${d.gold}</p>` + (d.verified ? '' : '<p>Solo las cuentas verificadas reciben oro por correo.</p>') + (rows || '<p>No tienes correos.</p>');
    body.querySelectorAll('[data-claim]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        const r = await fetch(`${api()}/api/mail/claim`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` }, body: JSON.stringify({ id: Number(b.dataset.claim) }) });
        const j = await r.json().catch(() => ({}));
        toast(r.ok ? `◉ +${j.added} Oro` : (j.error || 'No se pudo reclamar.'));
      } catch (e) { toast('Sin conexión.'); }
      open();
    }));
  };
  bar.querySelector('#eco-mail').addEventListener('click', open);
  modal.querySelector('#eco-mail-x').addEventListener('click', () => modal.classList.remove('show'));
  eco.refreshGold();

  const l0 = lobby();
  if (l0 && l0.recordMatchResult && !l0._ecoWrapped) {
    const orig = l0.recordMatchResult.bind(l0);
    l0.recordMatchResult = (kills, days, secs, extra) => { const out = orig(kills, days, secs, extra); try { eco.matchReward(kills || 0, !!(extra && extra.victory), days || 0); } catch (e) { /* sin premio */ } return out; };
    l0._ecoWrapped = true;
  }
  return eco;
}
