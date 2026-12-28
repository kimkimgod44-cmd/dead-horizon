import * as THREE from 'three';

export class EffectsSystem {
  constructor(scene, camera, layer) {
    this.scene = scene;
    this.camera = camera;
    this.layer = layer;
    this.bursts = [];
    this.decals = [];
    this.labels = [];
    this._labelPool = [];
    this.maxBursts = 160;
    this.maxDecals = 40;
  }

  bloodBurst(position, critical = false) {
    const count = critical ? 46 : 26;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities = [];
    const bright = new THREE.Color('#ff2b1e');
    const dark = new THREE.Color('#6d0f0f');
    for (let i = 0; i < count; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
      const angle = Math.random() * Math.PI * 2;
      const force = 0.6 + Math.random() * (critical ? 3.8 : 2.4);
      velocities.push(new THREE.Vector3(
        Math.cos(angle) * force * (0.4 + Math.random()),
        0.7 + Math.random() * 2.6,
        Math.sin(angle) * force * (0.4 + Math.random())
      ));
      const c = (Math.random() < 0.4 ? bright : dark);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size: critical ? 0.17 : 0.11,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false
    });
    const points = new THREE.Points(geometry, material);
    points.position.copy(position);
    this.scene.add(points);
    this.bursts.push({ points, velocities, life: 1.05, maxLife: 1.05 });

    if (this.bursts.length > 70) return;
    // Niebla de sangre (spray más fino y suspendido)
    const mistCount = critical ? 22 : 12;
    const mistPos = new Float32Array(mistCount * 3);
    const mistVel = [];
    for (let i = 0; i < mistCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const f = 0.3 + Math.random() * 1.2;
      mistVel.push(new THREE.Vector3(Math.cos(a) * f, 0.3 + Math.random() * 1.0, Math.sin(a) * f));
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
    const mistMat = new THREE.PointsMaterial({
      color: '#a01414', size: critical ? 0.45 : 0.32, transparent: true,
      opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const mist = new THREE.Points(mistGeo, mistMat);
    mist.position.copy(position);
    this.scene.add(mist);
    this.bursts.push({ points: mist, velocities: mistVel, life: 0.7, maxLife: 0.7 });

    // Charco de sangre en el suelo que se desvanece
    this.spawnBloodPool(position, critical);
  }

  spawnBloodPool(position, critical = false) {
    if (this.decals.length >= this.maxDecals) {
      const old = this.decals.shift();
      this.scene.remove(old.mesh);
      old.mesh.material.dispose();
    }
    const radius = critical ? 0.55 + Math.random() * 0.3 : 0.35 + Math.random() * 0.2;
    if (!this._poolGeo) this._poolGeo = new THREE.CircleGeometry(1, 14);
    const geo = this._poolGeo;
    const mat = new THREE.MeshBasicMaterial({
      color: '#4a0a0a', transparent: true, opacity: 0.6,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.setScalar(radius);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(position.x, (position.y || 0) + 0.02, position.z);
    this.scene.add(mesh);
    this.decals.push({ mesh, life: 8, maxLife: 8 });
  }

  impactBurst(position, material = 'concrete') {
    const cfg = {
      concrete: { color: '#c9c6bb', size: 0.09, count: 14, speed: 2.4, life: 0.55 },
      metal: { color: '#ffb347', size: 0.08, count: 18, speed: 4.0, life: 0.42 },
      wood: { color: '#8a6238', size: 0.08, count: 12, speed: 2.2, life: 0.5 },
      ground: { color: '#7a6a52', size: 0.1, count: 12, speed: 1.8, life: 0.6 }
    }[material] || { color: '#bbbbbb', size: 0.08, count: 12, speed: 2, life: 0.5 };
    const positions = new Float32Array(cfg.count * 3);
    const velocities = [];
    for (let i = 0; i < cfg.count; i++) {
      const a = Math.random() * Math.PI * 2;
      const f = cfg.speed * (0.3 + Math.random() * 0.9);
      velocities.push(new THREE.Vector3(Math.cos(a) * f, 0.4 + Math.random() * 1.6, Math.sin(a) * f));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pointsMat = new THREE.PointsMaterial({ color: cfg.color, size: cfg.size, transparent: true, opacity: 0.95, depthWrite: false });
    const points = new THREE.Points(geometry, pointsMat);
    points.position.copy(position);
    this.scene.add(points);
    this.bursts.push({ points, velocities, life: cfg.life, maxLife: cfg.life });
  }

  damageNumber(position, damage, critical = false, zone = 'torso') {
    if (!this.layer) return;
    const el = this._labelPool.pop() || document.createElement('div');
    el.className = 'damage-number' + (critical ? ' critical' : '');
    el.textContent = `${critical ? 'CRÍTICO ' : ''}-${Math.round(damage)}`;
    if (zone === 'limb_arm' || zone === 'limb_leg') el.classList.add('limb');
    this.layer.appendChild(el);
    this.labels.push({
      el,
      position: position.clone().add(new THREE.Vector3(0, 0.55, 0)),
      life: critical ? 1.05 : 0.82,
      maxLife: critical ? 1.05 : 0.82
    });
  }

  update(dt) {
    if (this.bursts.length > this.maxBursts) this.bursts.splice(0, this.bursts.length - this.maxBursts);
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i];
      burst.life -= dt;
      const attr = burst.points.geometry.attributes.position;
      for (let j = 0; j < burst.velocities.length; j++) {
        const v = burst.velocities[j];
        v.y -= 7.5 * dt;
        attr.array[j * 3] += v.x * dt;
        attr.array[j * 3 + 1] += v.y * dt;
        attr.array[j * 3 + 2] += v.z * dt;
      }
      attr.needsUpdate = true;
      burst.points.material.opacity = Math.max(0, burst.life / burst.maxLife);
      if (burst.life <= 0) {
        this.scene.remove(burst.points);
        burst.points.geometry.dispose();
        burst.points.material.dispose();
        this.bursts.splice(i, 1);
      }
    }

    for (let i = this.decals.length - 1; i >= 0; i--) {
      const decal = this.decals[i];
      decal.life -= dt;
      decal.mesh.material.opacity = Math.max(0, (decal.life / decal.maxLife) * 0.6);
      if (decal.life <= 0) {
        this.scene.remove(decal.mesh);
        decal.mesh.material.dispose();
        this.decals.splice(i, 1);
      }
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const label = this.labels[i];
      label.life -= dt;
      const ratio = 1 - label.life / label.maxLife;
      const projected = label.position.clone();
      projected.y += ratio * 0.65;
      projected.project(this.camera);
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-projected.y * 0.5 + 0.5) * height;
      label.el.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${1 + ratio * 0.12})`;
      label.el.style.opacity = Math.min(1, label.life * 4);
      if (label.life <= 0) {
        label.el.remove();
        if (this._labelPool.length < 24) this._labelPool.push(label.el);
        this.labels.splice(i, 1);
      }
    }
  }
}
