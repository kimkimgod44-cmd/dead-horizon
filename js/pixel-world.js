/* Dead Horizon — Mundo pixel art en 3D (pedido por Yumi, 2026-12-29; antes 8 bits).
   Todo el mundo de la partida: sombreado facetado, texturas sin suavizar,
   colores vivos en pasos finos y píxeles definidos estilo pixel art. No toca lógica ni guardados. */
(function () {
  'use strict';
  var seen = new WeakSet();
  var q = function (v) { return Math.round(v * 31) / 31; };

  function pixelMaterial(m) {
    if (!m || seen.has(m)) return;
    seen.add(m);
    try {
      if ('flatShading' in m) m.flatShading = true;
      if ('roughness' in m) m.roughness = Math.max(m.roughness || 0, 0.7);
      if ('metalness' in m) m.metalness = 0;
      ['color', 'emissive'].forEach(function (k) {
        var c = m[k];
        if (c && typeof c.r === 'number') { var mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b), boost = mx > mn ? 1.18 : 1; c.setRGB(q(Math.min(1, mn + (c.r - mn) * boost)), q(Math.min(1, mn + (c.g - mn) * boost)), q(Math.min(1, mn + (c.b - mn) * boost))); }
      });
      ['map', 'emissiveMap', 'alphaMap', 'lightMap'].forEach(function (k) {
        var t = m[k];
        if (t) { t.magFilter = 1003; t.minFilter = 1003; t.generateMipmaps = false; t.needsUpdate = true; }
      });
      if (m.normalScale && m.normalScale.set) m.normalScale.set(0.5, 0.5);
      m.needsUpdate = true;
    } catch (e) { /* material especial: se deja como está */ }
  }

  function apply() {
    var g = window.__cloneXit;
    if (!g || !g.scene || !g.renderer) return;
    var canvas = g.renderer.domElement;
    if (canvas) canvas.style.imageRendering = 'pixelated';
    var inMatch = ['playing', 'paused', 'inventory', 'map', 'dying'].indexOf(g.state) >= 0;
    try {
      if (inMatch) {
        if (Math.abs(g.renderer.getPixelRatio() - 0.9) > 0.01) {
          g.renderer.setPixelRatio(0.9);
          g.renderer.setSize(window.innerWidth, window.innerHeight);
        }
      } else if (g.graphicsRatio && Math.abs(g.renderer.getPixelRatio() - g.graphicsRatio) > 0.01) {
        g.renderer.setPixelRatio(g.graphicsRatio);
        g.renderer.setSize(window.innerWidth, window.innerHeight);
      }
    } catch (e) { /* sin render todavía */ }
    if (!inMatch) return;
    var cam = g.camera;
    g.scene.traverse(function (obj) {
      if (!obj.isMesh || !obj.material) return;
      var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (var i = 0; i < mats.length; i++) pixelMaterial(mats[i]);
      // Occlusion/distancia estilo video: lo lejos no se dibuja.
      if (cam && obj.geometry && obj.parent === g.scene) {
        var dx = obj.position.x - cam.position.x, dz = obj.position.z - cam.position.z;
        var far = dx * dx + dz * dz > 160 * 160;
        if (far && obj.visible) { obj.visible = false; obj.userData.dhCulled = true; }
        else if (!far && obj.userData.dhCulled) { obj.visible = true; obj.userData.dhCulled = false; }
      }
    });
  }

  var EMOJI = {'🔥':'✦','💬':'✉','🔦':'☀','🛡️':'⬢','🛡':'⬢','💥':'✸','✋':'✚','🏃':'»','⬆️':'▲','⬆':'▲','🔄':'↻','🎯':'◎','📻':'♪','⚡':'ϟ','📋':'☰','🗺️':'▦','🗺':'▦','🎒':'▣','⏸️':'❚❚','⏸':'❚❚','💊':'✚','🍖':'●','💧':'◆','🏠':'⌂','🔇':'✕','😀':'☺','🧟':'☠','🪙':'●','👑':'★','🌐':'◎'};
  function stripEmoji() {
    document.querySelectorAll('#hud button,#mobile-controls button,.hud-actions button,#btn-match-chat-toggle,#quick-use button').forEach(function (b) {
      b.childNodes.forEach(function (n) {
        if (n.nodeType === 3) { var t = n.textContent; for (var k in EMOJI) t = t.split(k).join(EMOJI[k]); if (t !== n.textContent) n.textContent = t; }
      });
    });
  }
  var zModal = 9000;
  function stackModals() {
    document.querySelectorAll('.modal-backdrop.show').forEach(function (el) {
      if (!el.dataset.zStack) el.dataset.zStack = String(++zModal);
      el.style.setProperty('--z-modal', el.dataset.zStack);
    });
    document.querySelectorAll('.modal-backdrop:not(.show)').forEach(function (el) { delete el.dataset.zStack; });
  }
  setInterval(function () { apply(); stripEmoji(); stackModals(); }, 1200);
  setTimeout(apply, 1200);
})();
