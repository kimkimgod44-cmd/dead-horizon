import * as THREE from 'three';

const WEATHER_TYPES = {
  clear: { name: 'Despejado', icon: '☀', rain: 0, clouds: 0.08, fog: 0, wind: 0.3 },
  cloudy: { name: 'Nublado', icon: '☁', rain: 0, clouds: 0.68, fog: 0.15, wind: 1.2 },
  rain: { name: 'Lluvia', icon: '☂', rain: 0.65, clouds: 0.88, fog: 0.35, wind: 2.2 },
  storm: { name: 'Tormenta', icon: '⚡', rain: 1, clouds: 1, fog: 0.55, wind: 4.2 },
  fog: { name: 'Niebla densa', icon: '≋', rain: 0, clouds: 0.72, fog: 1, wind: 0.4 }
};

export class EnvironmentSystem {
  constructor(scene, world, audio, camera, game = null) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.camera = camera;
    this.game = game;
    this.time = 17.35;
    this.day = 1;
    this.dayLength = 240;
    this.dayPhaseSeconds = 120; // 2 minutos de día y 2 de noche
    this.cyclePhase = 'day';
    this.cycleT = 0;
    this.weather = 'clear';
    this.weatherTarget = 'clear';
    this.weatherTimer = 38 + Math.random() * 30;
    this.weatherLocked = false;
    this.rainAmount = 0;
    this.cloudAmount = 0.08;
    this.fogAmount = 0;
    this.fogDensity = 0.0048;
    this.visibility = 360;
    this.sightFactor = 1;
    this.wind = 0.3;
    this.windAngle = Math.atan2(0.4, 1.1);
    this.windTargetAngle = this.windAngle;
    this.windShiftTimer = 25;
    this.gust = 0.5;
    this.windClock = 0;
    this.windVector = { x: Math.cos(this.windAngle) * 0.3, z: Math.sin(this.windAngle) * 0.3 };
    this.windMag = 0.3;
    this.lightningTimer = 4 + Math.random() * 6;
    this.lightningFlash = 0;
    this.hudTimer = 0;
    this.currentHour = -1;
    this.currentWeather = '';
    this.tempDay = new THREE.Color('#9aa8ad');
    this.tempNight = new THREE.Color('#070d12');
    this.tempDusk = new THREE.Color('#b06a43');
    this.tempStorm = new THREE.Color('#30393a');
    this.colorA = new THREE.Color();
    this.colorB = new THREE.Color();
    this.fogColor = new THREE.Color();

    this.scene.add(this.world.moon.target);
    this.createStars();
    this.createRain();
    this.flashEl = document.getElementById('lightning-flash');
  }

  createStars() {
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.08 + Math.random() * 0.92);
      const radius = 285;
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
      positions[i * 3 + 1] = Math.cos(phi) * radius * 0.72 + 40;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starMaterial = new THREE.PointsMaterial({
      color: '#d7e3e7', size: 0.65, transparent: true, opacity: 0,
      depthWrite: false, fog: false
    });
    this.stars = new THREE.Points(geometry, this.starMaterial);
    this.scene.add(this.stars);
  }

  createRain() {
    const count = 2200;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 74;
      positions[i * 3 + 1] = Math.random() * 36;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 74;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainMaterial = new THREE.PointsMaterial({
      color: '#a9c5d2', size: 0.085, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    this.rain = new THREE.Points(geometry, this.rainMaterial);
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  setWeather(type) {
    this.weather = type;
    this.weatherTarget = WEATHER_TYPES[type];
    this.weatherTimer = 55 + Math.random() * 55;
  }

  setManualWeather(type) {
    if (type === 'auto') {
      this.weatherLocked = false;
      this.weatherTimer = 25 + Math.random() * 25;
      return 'auto';
    }
    if (!WEATHER_TYPES[type]) return this.weatherLocked ? this.weather : 'auto';
    this.weatherLocked = true;
    this.setWeather(type);
    this.weatherTimer = 9999;
    if (type === 'storm') this.lightningTimer = Math.min(this.lightningTimer, 2 + Math.random() * 3);
    return type;
  }

  cycleManualWeather() {
    const order = ['auto', 'clear', 'cloudy', 'rain', 'storm', 'fog'];
    const current = this.weatherLocked ? this.weather : 'auto';
    const next = order[(order.indexOf(current) + 1) % order.length];
    return this.setManualWeather(next);
  }

  get weatherMode() {
    return this.weatherLocked ? this.weather : 'auto';
  }

  nextWeather() {
    const roll = Math.random();
    let next = 'clear';
    if (roll > 0.78) next = 'storm';
    else if (roll > 0.52) next = 'rain';
    else if (roll > 0.28) next = 'cloudy';
    else if (roll > 0.16) next = 'fog';
    if (next === this.weather) next = next === 'clear' ? 'cloudy' : 'clear';
    this.setWeather(next);
  }

  update(dt, playerPosition) {
    // Ciclo fijo: 2 minutos de día (6:00 a 18:00) y 2 minutos de noche (18:00 a 6:00)
    this.cycleT = (this.cycleT || 0) + dt;
    if (this.cyclePhase !== 'night' && this.cyclePhase !== 'day') this.cyclePhase = 'day';
    if (this.cyclePhase === 'day') {
      this.time = 6 + (this.cycleT / this.dayPhaseSeconds) * 12;
      if (this.cycleT >= this.dayPhaseSeconds) {
        this.cyclePhase = 'night';
        this.cycleT = 0;
      }
    } else {
      this.time = 18 + (this.cycleT / this.dayPhaseSeconds) * 12;
      if (this.cycleT >= this.dayPhaseSeconds) {
        this.cyclePhase = 'day';
        this.cycleT = 0;
        this.day++; // empieza un nuevo día
      }
    }
    this.time %= 24;

    if (!this.weatherLocked) {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) this.nextWeather();
    }

    const target = WEATHER_TYPES[this.weather];
    const blend = 1 - Math.pow(0.35, dt);
    this.rainAmount += (target.rain - this.rainAmount) * blend;
    this.cloudAmount += (target.clouds - this.cloudAmount) * blend;
    this.fogAmount += (target.fog - this.fogAmount) * blend;
    this.wind += (target.wind - this.wind) * blend;
    this.windClock += dt;
    this.windShiftTimer -= dt;
    if (this.windShiftTimer <= 0) {
      this.windShiftTimer = 20 + Math.random() * 30;
      this.windTargetAngle += (Math.random() - 0.5) * 1.6;
    }
    let dAngle = this.windTargetAngle - this.windAngle;
    this.windAngle += dAngle * Math.min(1, dt * 0.08);
    this.gust = 0.5 + 0.5 * Math.sin(this.windClock * 0.31) * Math.sin(this.windClock * 0.113 + 1.3);
    this.windMag = this.wind * (0.75 + 0.5 * this.gust);
    this.windVector.x = Math.cos(this.windAngle) * this.windMag;
    this.windVector.z = Math.sin(this.windAngle) * this.windMag;

    const sunHeight = Math.sin(((this.time - 6) / 24) * Math.PI * 2);
    const daylight = THREE.MathUtils.smoothstep(sunHeight, -0.16, 0.22);
    this.daylight = daylight; // lo usan los rayos de luz
    const dusk = Math.max(0, 1 - Math.abs(sunHeight) / 0.32) * (1 - this.cloudAmount * 0.65);

    this.colorA.copy(this.tempNight).lerp(this.tempDay, daylight);
    this.colorA.lerp(this.tempDusk, dusk * 0.75);
    this.colorB.copy(this.tempStorm);
    this.colorA.lerp(this.colorB, this.cloudAmount * 0.7);
    this.scene.background.copy(this.colorA);

    const stormDarken = 1 - this.cloudAmount * 0.34;
    const sunIntensity = (0.035 + daylight * 2.05) * stormDarken;
    const lightColor = new THREE.Color('#dce7dc');
    lightColor.lerp(new THREE.Color('#ffb27b'), dusk * 0.85);
    lightColor.lerp(new THREE.Color('#8ea5b8'), 1 - daylight);
    this.world.moon.intensity = sunIntensity;
    this.world.moon.color.copy(lightColor);
    const angle = ((this.time - 6) / 24) * Math.PI * 2;
    this.world.moon.position.set(
      playerPosition.x + Math.cos(angle) * 70,
      Math.max(12, Math.sin(angle) * 78),
      playerPosition.z + 28
    );
    this.world.moon.target.position.set(playerPosition.x, 0, playerPosition.z);
    this.world.hemi.intensity = (0.16 + daylight * 0.95) * (1 - this.cloudAmount * 0.3);

    const fogDensity = 0.0048 + (1 - daylight) * 0.0018 + this.fogAmount * 0.04 + this.rainAmount * 0.0035;
    this.scene.fog.density = fogDensity;
    this.fogDensity = fogDensity;
    this.visibility = Math.max(18, Math.min(600, 1.73 / fogDensity));
    this.sightFactor = Math.max(0.3, Math.min(1, 1 - this.fogAmount * 0.65 - this.rainAmount * 0.1));
    this.fogColor.copy(this.colorA).lerp(new THREE.Color('#5d6665'), this.cloudAmount * 0.35);
    this.scene.fog.color.copy(this.fogColor);

    this.starMaterial.opacity = Math.max(0, (1 - daylight) * (1 - this.cloudAmount) * 0.9);
    this.stars.position.set(playerPosition.x, 0, playerPosition.z);
    this.stars.rotation.y += dt * 0.002;

    this.rain.visible = this.rainAmount > 0.03;
    if (this.rain.visible) {
      this.rainMaterial.opacity = this.rainAmount * 0.72;
      this.rain.position.set(playerPosition.x, 0, playerPosition.z);

      // Inclinación aerodinámica extrema de la lluvia según la velocidad y ráfagas de viento
      const windTiltStrength = Math.min(0.65, this.windMag * 0.08);
      this.rain.rotation.z = -this.windVector.x * windTiltStrength * 0.18;
      this.rain.rotation.x = this.windVector.z * windTiltStrength * 0.18;

      const fallSpeed = (22 + this.rainAmount * 18);
      const positions = this.rain.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        // Desplazamiento horizontal pronunciado por vendaval
        let x = positions.getX(i) + this.windVector.x * dt * 3.4;
        let y = positions.getY(i) - fallSpeed * dt;
        let z = positions.getZ(i) + this.windVector.z * dt * 3.4;

        if (y < 0) {
          y += 36;
          x = (Math.random() - 0.5) * 88;
          z = (Math.random() - 0.5) * 88;
        }
        if (x > 44) x -= 88;
        if (x < -44) x += 88;
        if (z > 44) z -= 88;
        if (z < -44) z += 88;
        positions.setXYZ(i, x, y, z);
      }
      positions.needsUpdate = true;
    }

    if (this.weather === 'storm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5 + Math.random() * 8;
        this.triggerLightning();
      }
    }

    if (this.lightningFlash > 0) {
      this.lightningFlash -= dt * 3.8;
      const value = Math.max(0, this.lightningFlash);
      this.world.hemi.intensity += value * 1.8;
      if (this.flashEl) this.flashEl.style.opacity = String(value * 0.42);
    } else if (this.flashEl) {
      this.flashEl.style.opacity = '0';
    }

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.4;
      this.updateHUD();
    }
  }

  triggerLightning() {
    this.lightningFlash = 1;
    if (this.flashEl) this.flashEl.style.opacity = '0.52';

    // 1. Cálculo posicional del trueno con paneo estéreo
    const angle = Math.random() * Math.PI * 2;
    const distance = 18 + Math.random() * 60;
    const panVal = Math.sin(angle);

    // 2. Sacudida de cámara por onda expansiva acústica
    if (this.game) {
      this.game.shake = Math.min(1.0, 0.45 + (1 - distance / 80) * 0.45);
      this.game.shakeTime = 0.85;
    }

    // 3. Audio posicional con retardo físico y eco en charcos
    const soundDelay = (distance / 340) * 1000;
    setTimeout(() => {
      if (this.audio && this.audio.thunder) {
        this.audio.thunder(panVal, distance);
      }
    }, Math.max(40, soundDelay));

    // 4. Romper cristales de ventanas cercanas por la vibración del trueno
    if (this.game?.urban?.breakWindowsNear && this.game.player) {
      const px = this.game.player.position.x;
      const pz = this.game.player.position.z;
      this.game.urban.breakWindowsNear(px, pz, 32);
    }
  }

  updateHUD() {
    const hour = Math.floor(this.time);
    const minutes = Math.floor((this.time - hour) * 60);
    const timeEl = document.getElementById('time-text');
    const weatherEl = document.getElementById('weather-text');
    if (timeEl) timeEl.textContent = `${String(hour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    const visEl = document.getElementById('vis-text');
    if (visEl) {
      const foggy = this.visibility < 160;
      visEl.style.display = foggy ? 'inline' : 'none';
      if (foggy) visEl.textContent = `👁 ${Math.round(this.visibility / 5) * 5} m`;
    }
    const windEl = document.getElementById('wind-text');
    if (windEl && this.camera) {
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      const fl = Math.hypot(fwd.x, fwd.z) || 1;
      const fx = fwd.x / fl;
      const fz = fwd.z / fl;
      const forwardComp = this.windVector.x * fx + this.windVector.z * fz;
      const rightComp = this.windVector.x * -fz + this.windVector.z * fx;
      const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
      const a = Math.atan2(rightComp, forwardComp);
      const idx = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
      windEl.textContent = `💨 ${this.windMag.toFixed(1)} ${arrows[idx]}`;
    }
    if (weatherEl) {
      const data = WEATHER_TYPES[this.weather];
      weatherEl.textContent = `${data.icon} ${data.name}${this.weatherLocked ? ' 🔒' : ''}`;
      weatherEl.dataset.weather = this.weather;
    }
  }

  exportData() {
    return { time: this.time, weather: this.weather, weatherTimer: this.weatherTimer, weatherLocked: this.weatherLocked };
  }

  importData(data) {
    if (!data) return;
    this.time = Number(data.time) || 0;
    if (data.weather && WEATHER_TYPES[data.weather]) this.setWeather(data.weather);
    this.weatherTimer = Number(data.weatherTimer) || 60;
    this.weatherLocked = Boolean(data.weatherLocked);
    if (this.weatherLocked) this.weatherTimer = 9999;
    this.updateHUD();
  }

  get isNight() {
    return this.cyclePhase === 'night';
  }

  // Cada partida empieza de día (6:00), con el ciclo de 2 min de día y 2 de noche
  resetCycle() {
    this.cyclePhase = 'day';
    this.cycleT = 0;
    this.time = 6;
    this.day = 1;
  }

  get weatherName() {
    return WEATHER_TYPES[this.weather].name;
  }
}
