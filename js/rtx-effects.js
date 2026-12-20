
import * as THREE from 'three';

export class VolumetricRtx {
  constructor(game) {
    this.game = game;
    this.enabled = false;
    this.time = 0;
    this.rays = null;
    this.sunMesh = null;
    this.ambientProbe = null;
    this._initAssets();
  }

  _initAssets() {
    // Canvas procedural para textura de rayos volumétricos (Godrays)
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, 'rgba(255, 240, 200, 0.85)');
    grad.addColorStop(0.3, 'rgba(255, 210, 140, 0.45)');
    grad.addColorStop(0.7, 'rgba(255, 180, 100, 0.15)');
    grad.addColorStop(1, 'rgba(255, 160, 80, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Ruido suave de haces de luz
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * 256;
      const w = 15 + Math.random() * 40;
      const beam = ctx.createLinearGradient(x, 0, x + w, 0);
      beam.addColorStop(0, 'rgba(255,255,255,0)');
      beam.addColorStop(0.5, 'rgba(255,255,255,0.25)');
      beam.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(x, 0, w, 512);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;

    // Conos/cilindros volumétricos de luz (godrays proyectados desde el sol)
    const rayGeo = new THREE.CylinderGeometry(4, 45, 110, 16, 1, true);
    const rayMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    this.rays = new THREE.Group();
    this.rays.name = 'RtxGodrays';
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(rayGeo, rayMat);
      m.rotation.y = (i * Math.PI) / 4;
      m.rotation.z = 0.08 * (i % 2 === 0 ? 1 : -1);
      this.rays.add(m);
    }
    this.rays.visible = false;
    this.game.scene.add(this.rays);

    // Sol visible con resplandor HDR
    const sunGeo = new THREE.SphereGeometry(14, 16, 16);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xfff5dd,
      transparent: true,
      opacity: 0.95
    });
    this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
    this.sunMesh.visible = false;
    this.game.scene.add(this.sunMesh);

    // Resplandor de corona solar (Atmospheric Corona)
    const coronaCanvas = document.createElement('canvas');
    coronaCanvas.width = 128;
    coronaCanvas.height = 128;
    const cctx = coronaCanvas.getContext('2d');
    const cgrad = cctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    cgrad.addColorStop(0, 'rgba(255, 250, 220, 1.0)');
    cgrad.addColorStop(0.2, 'rgba(255, 215, 130, 0.7)');
    cgrad.addColorStop(0.5, 'rgba(255, 160, 60, 0.25)');
    cgrad.addColorStop(1, 'rgba(255, 100, 20, 0.0)');
    cctx.fillStyle = cgrad;
    cctx.fillRect(0, 0, 128, 128);
    const coronaTex = new THREE.CanvasTexture(coronaCanvas);

    const coronaMat = new THREE.SpriteMaterial({
      map: coronaTex,
      color: 0xffe4a0,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.coronaSprite = new THREE.Sprite(coronaMat);
    this.coronaSprite.scale.set(110, 110, 1);
    this.coronaSprite.visible = false;
    this.game.scene.add(this.coronaSprite);
  }

  update(dt, sunPos, isDay, sunColor, intensity) {
    if (!this.enabled) {
      if (this.rays.visible) this.rays.visible = false;
      if (this.sunMesh.visible) this.sunMesh.visible = false;
      if (this.coronaSprite.visible) this.coronaSprite.visible = false;
      return;
    }

    this.time += dt;
    const p = this.game.player ? this.game.player.position : new THREE.Vector3();

    // Posicionar rayos y sol orientados hacia la luz del mundo
    this.sunMesh.visible = true;
    this.coronaSprite.visible = true;
    this.rays.visible = isDay;

    const sunDir = sunPos.clone().normalize();
    const sunDist = 280;
    this.sunMesh.position.copy(p).addScaledVector(sunDir, sunDist);
    this.coronaSprite.position.copy(this.sunMesh.position);

    // Ajustar color según el atardecer/día
    this.sunMesh.material.color.copy(sunColor);
    this.coronaSprite.material.color.copy(sunColor);

    if (isDay) {
      // Los rayos conectan el sol con el área de juego
      this.rays.position.copy(p).addScaledVector(sunDir, 45);
      this.rays.position.y += 28;
      this.rays.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sunDir);
      this.rays.rotation.y = this.time * 0.08;

      const alpha = Math.min(0.55, 0.2 + intensity * 0.25);
      this.rays.children.forEach((c) => {
        c.material.opacity = alpha;
        c.material.color.copy(sunColor);
      });
    }
  }

  enable() {
    this.enabled = true;
  }

  disable() {
    this.enabled = false;
    this.rays.visible = false;
    this.sunMesh.visible = false;
    this.coronaSprite.visible = false;
  }
}
