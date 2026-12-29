/* Dead Horizon — Mundo 8 bits en 3D (pedido por Yumi, 2026-12-28).
   Todo el mundo de la partida: sombreado facetado, texturas sin suavizar,
   colores en pasos y render en píxeles grandes. No toca lógica ni guardados. */
(function () {
  'use strict';
  var seen = new WeakSet();
  var q = function (v) { return Math.round(v * 15) / 15; };

  function pixelMaterial(m) {
    if (!m || seen.has(m)) return;
    seen.add(m);
    try {
      if ('flatShading' in m) m.flatShading = true;
      if ('roughness' in m) m.roughness = Math.max(m.roughness || 0, 0.85);
      if ('metalness' in m) m.metalness = 0;
      ['color', 'emissive'].forEach(function (k) {
        var c = m[k];
        if (c && typeof c.r === 'number') c.setRGB(q(c.r), q(c.g), q(c.b));
      });
      ['map', 'emissiveMap', 'alphaMap', 'lightMap'].forEach(function (k) {
        var t = m[k];
        if (t) { t.magFilter = 1003; t.minFilter = 1003; t.generateMipmaps = false; t.needsUpdate = true; }
      });
      if (m.normalScale && m.normalScale.set) m.normalScale.set(0.25, 0.25);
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
        if (g.renderer.getPixelRatio() > 0.72) {
          g.renderer.setPixelRatio(0.72);
          g.renderer.setSize(window.innerWidth, window.innerHeight);
        }
      } else if (g.graphicsRatio && Math.abs(g.renderer.getPixelRatio() - g.graphicsRatio) > 0.01) {
        g.renderer.setPixelRatio(g.graphicsRatio);
        g.renderer.setSize(window.innerWidth, window.innerHeight);
      }
    } catch (e) { /* sin render todavía */ }
    if (!inMatch) return;
    g.scene.traverse(function (obj) {
      if (!obj.isMesh || !obj.material) return;
      var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (var i = 0; i < mats.length; i++) pixelMaterial(mats[i]);
    });
  }

  setInterval(apply, 2500);
  setTimeout(apply, 1200);
})();
