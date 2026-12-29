/* DEAD HORIZON — Pixel UI: monedas, oro, banners y objetos pixel art.
   Solo presentación. No escribe saldos, cuentas ni progreso. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const IMG = new Set(['02','03','04','05','07','08','09','10','12','14','15','17','19']);
  const NAMES = { default:'Ceniza', blood:'Sangre', toxic:'Tóxico', night:'Noche', rust:'Óxido', ice:'Escarcha' };

  function bannerUrl(id) {
    if (!id) return '';
    if (NAMES[id]) return id === 'toxic' ? 'assets/banners/img05.jpg' : id === 'ice' ? 'assets/banners/img08.jpg' : '';
    const m = String(id).match(/^img(\d{2})$/);
    if (m && Number(m[1]) <= 19) return `assets/banners/img${m[1]}.${IMG.has(m[1]) ? 'jpg' : 'webp'}`;
    return '';
  }
  function bannerName(id) {
    if (NAMES[id]) return NAMES[id];
    const m = String(id || '').match(/^img(\d{2})$/);
    return m ? 'Horizonte ' + m[1] : 'Banner equipado';
  }
  function equippedBanner() {
    try { return JSON.parse(localStorage.getItem('cloneXit.profileExtra.v1') || '{}').banner || 'default'; } catch (e) { return 'default'; }
  }

  function ensureWallet() {
    const right = $('.lb-top-right');
    if (!right || $('#px-wallet')) return;
    const wrap = document.createElement('div'); wrap.id = 'px-wallet';
    wrap.innerHTML = '<span class="px-cur coin"><i class="ico-coin"></i><b id="px-coins">0</b></span><span class="px-cur gold"><i class="ico-gold"></i><b id="px-gold">0</b></span>';
    right.insertBefore(wrap, right.firstChild);
  }

  function ensureBanner() {
    const menu = $('#screen-menu');
    if (!menu || $('#px-lobby-banner')) return;
    const b = document.createElement('div'); b.id = 'px-lobby-banner';
    b.innerHTML = '<div class="px-banner-art"></div><div class="px-banner-txt"><div><small>BANNER EQUIPADO</small><b id="px-banner-name">Ceniza</b></div><em>LOBBY</em></div>';
    menu.appendChild(b);
  }

  function paintWallet() {
    ensureWallet();
    const g = window.__cloneXit;
    const coins = Number(g?.lobby?.coins ?? 0);
    const gold = Number(window.__eco?.gold ?? 0);
    const c = $('#px-coins'), o = $('#px-gold');
    if (c) c.textContent = coins.toLocaleString('es-MX');
    if (o) o.textContent = gold.toLocaleString('es-MX');
  }

  function paintBanner() {
    ensureBanner();
    const id = equippedBanner();
    const url = bannerUrl(id);
    const art = $('#px-lobby-banner .px-banner-art');
    if (!art) return;
    if (url) {
      art.style.backgroundImage = `url('${url}')`;
      art.style.backgroundColor = '';
    } else {
      const grads = {
        default:'linear-gradient(120deg,#2b3330,#4d5a4f)', blood:'linear-gradient(120deg,#3a0f0f,#8a2b1e)',
        night:'linear-gradient(120deg,#0d1622,#24405e)', rust:'linear-gradient(120deg,#2a1b12,#a05a2c)'
      };
      art.style.backgroundImage = grads[id] || 'linear-gradient(120deg,#17221c,#5c7446)';
      art.style.backgroundColor = '';
    }
    const n = $('#px-banner-name'); if (n) n.textContent = bannerName(id);
  }

  const gearMap = { nv: 'nv_scope', sup: 'suppressor_kit' };
  function paintShop() {
    $$('#shop-gear-grid [data-gear-buy]').forEach((btn) => {
      const card = btn.closest('div[style]');
      const art = card && card.firstElementChild;
      if (!art) return;
      const item = gearMap[btn.dataset.gearBuy];
      art.classList.add('px-shop-pixel');
      if (item) {
        art.dataset.pixelItem = item;
        art.style.fontSize = '0';
        art.style.backgroundImage = `url('assets/pixel-items/${item}.png')`;
        art.style.backgroundSize = '46px 46px';
        art.style.backgroundPosition = 'center';
        art.style.backgroundRepeat = 'no-repeat';
        art.style.imageRendering = 'pixelated';
      }
    });
    $$('#shop-grid .wp-icon').forEach((el) => {
      el.classList.add('px-shop-art');
      if (el.style.backgroundImage.includes('url(')) el.style.backgroundSize = 'cover';
    });
  }

  function tick() {
    paintWallet();
    paintBanner();
    paintShop();
  }

  function boot() {
    ensureWallet(); ensureBanner();
    tick();
    let queued = false;
    const obs = new MutationObserver(() => {
      if (queued) return; queued = true;
      requestAnimationFrame(() => { queued = false; paintShop(); paintBanner(); });
    });
    obs.observe(document.body, { childList: true, subtree: true });
    setInterval(paintWallet, 1000);
    setInterval(paintBanner, 2500);
    window.addEventListener('storage', (e) => { if (e.key === 'cloneXit.profileExtra.v1') paintBanner(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
