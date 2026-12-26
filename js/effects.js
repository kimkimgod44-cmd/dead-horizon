import * as THREE from 'three';

export class EffectsSystem {
  constructor(scene, camera, layer) {
    this.scene = scene;
    this.camera = camera;
    this.layer = layer;
    this.bursts = [];
    this.labels = [];
    this.maxBursts = 100;
  }

  bloodBurst(position, critical = false) {
    const count = critical ? 34 : 20;
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
      const angle = Math.random() * Math.PI * 2;
      const force = 0.6 + Math.random() * (critical ? 3.4 : 2.1);
      velocities.push(new THREE.Vector3(
        Math.cos(angle) * force * (0.4 + Math.random()),
        0.7 + Math.random() * 2.2,
        Math.sin(angle) * force * (0.4 + Math.random())
      ));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: critical ? '#ff3b2e' : '#8f1717',
      size: critical ? 0.14 : 0.1,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    });
    const points = new THREE.Points(geometry, material);
    points.position.copy(position);
    this.scene.add(points);
    this.bursts.push({ points, velocities, life: 0.9, maxLife: 0.9 });
  }

  impactBurst(position, material = 'concrete') {
    const cfg = {
      concrete: { color: '#b9b6ab', size: 0.09, count: 12, speed: 2.2, life: 0.55 },
      metal: { color: '#ffb347', size: 0.07, count: 14, speed: 3.6, life: 0.4 },
      wood: { color: '#8a6238', size: 0.08, count: 10, speed: 2.0, life: 0.5 },
      ground: { color: '#7a6a52', size: 0.1, count: 10, speed: 1.6, life: 0.6 }
    }[material] || { color: '#bbbbbb', size: 0.08, count: 10, speed: 2, life: 0.5 };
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
    const el = document.createElement('div');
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
        this.labels.splice(i, 1);
      }
    }
  }
}
