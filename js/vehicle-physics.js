// CLONE XIT - Física de vehículos: suspensión por rueda + dinámica horizontal (sin dependencias)
const G = 9.81;

export class SuspensionBody {
  constructor(spec) {
    this.R = spec.wheelRadius || 0.38;
    this.wheels = spec.wheels.map((w) => ({ lx: w.lx, lz: w.lz, front: !!w.front, hub: this.R, hubPrev: this.R, comp: 0, contact: true, visualY: this.R }));
    this.restLen = spec.restLen || 0.3;
    this.travel = spec.travel || 0.26;
    this.droop = spec.droop || 0.12;
    const n = this.wheels.length;
    const wn = spec.freq || 1.5;
    const w2 = Math.pow(2 * Math.PI * wn, 2);
    this.kS = w2 / n;
    this.kD = (2 * (spec.damping || 0.55) * Math.sqrt(w2)) / n;
    this.kStop = this.kS * 9;
    this.ry2 = spec.ry2 || 1.7;
    this.rx2 = spec.rx2 || 0.65;
    this.c0 = G / (n * this.kS);
    this.yRest = this.R + this.restLen - this.c0;
    this.y = this.yRest;
    this.vy = 0;
    this.pitch = 0;
    this.roll = 0;
    this.pitchRate = 0;
    this.rollRate = 0;
    this.extPitch = 0;
    this.extRoll = 0;
    this.airborne = false;
  }

  get ride() { return this.y - this.yRest; }

  contactHub(x, z, dirX, dirZ, ground) {
    const R = this.R;
    let best = R;
    const offsets = [0, 0.12, -0.12, 0.24, -0.24, 0.35, -0.35];
    for (const d of offsets) {
      const h = ground(x + dirX * d, z + dirZ * d);
      if (h <= 0.001) continue;
      const hub = h + Math.sqrt(Math.max(0, R * R - d * d));
      if (hub > best) best = hub;
    }
    return best;
  }

  step(dt, px, pz, heading, ground, longAcc = 0, latAcc = 0) {
    const sh = Math.sin(heading), ch = Math.cos(heading);
    for (const w of this.wheels) {
      const wx = px + w.lx * ch + w.lz * sh;
      const wz = pz - w.lx * sh + w.lz * ch;
      w.hubPrev = w.hub;
      w.hub = this.contactHub(wx, wz, sh, ch, ground);
      w.wx = wx; w.wz = wz;
    }
    const sub = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / sub;
    const y0 = this.y, p0 = this.pitch, r0 = this.roll;
    for (let s = 0; s < sub; s++) {
      let accY = -G;
      let pAcc = 0, rAcc = 0;
      let inContact = 0;
      for (const w of this.wheels) {
        const attach = this.y + w.lz * this.pitch + w.lx * this.roll;
        const attachVel = this.vy + w.lz * this.pitchRate + w.lx * this.rollRate;
        const hubVel = Math.max(-6, Math.min(6, (w.hub - w.hubPrev) / Math.max(dt, 1e-4)));
        const L = attach - w.hub;
        const c = this.restLen - L;
        w.comp = c;
        if (c > -this.droop) {
          let F = this.kS * c + this.kD * (hubVel - attachVel);
          if (c > this.travel) F += this.kStop * (c - this.travel);
          if (F < 0) F = 0;
          accY += F;
          pAcc += (F * w.lz) / this.ry2;
          rAcc += (F * w.lx) / this.rx2;
          w.contact = true;
          inContact++;
        } else {
          w.contact = false;
        }
      }
      pAcc += longAcc * 0.16 + this.extPitch;
      rAcc += latAcc * 0.22 + this.extRoll;
      this.vy += accY * h;
      this.y += this.vy * h;
      this.pitchRate += pAcc * h;
      this.rollRate += rAcc * h;
      const damp = inContact ? 0.985 : 0.999;
      this.pitchRate *= damp;
      this.rollRate *= damp;
      this.pitch += this.pitchRate * h;
      this.roll += this.rollRate * h;
      const lim = 0.38;
      if (this.pitch > lim) { this.pitch = lim; this.pitchRate = Math.min(0, this.pitchRate); }
      if (this.pitch < -lim) { this.pitch = -lim; this.pitchRate = Math.max(0, this.pitchRate); }
      if (this.roll > lim) { this.roll = lim; this.rollRate = Math.min(0, this.rollRate); }
      if (this.roll < -lim) { this.roll = -lim; this.rollRate = Math.max(0, this.rollRate); }
      this.airborne = inContact === 0;
    }
    this._quiet = Math.abs(this.y - y0) < 0.0006 && Math.abs(this.pitch - p0) < 0.0004 && Math.abs(this.roll - r0) < 0.0004;
    // posición vertical visual de cada buje relativa al origen del modelo
    for (const w of this.wheels) {
      const attach = this.y + w.lz * this.pitch + w.lx * this.roll;
      const len = Math.max(this.restLen - this.travel - 0.05, Math.min(this.restLen + this.droop, attach - w.hub));
      w.visualY = this.yRest - len;
    }
  }

  // Asentado = ya no se mueve. Antes se exigía ride, pitch y roll cercanos a 0, y en cualquier
  // pendiente o terreno elevado nunca se cumplía: los coches no se dormían y gastaban CPU sin parar.
  settled() {
    return this._quiet === true && Math.abs(this.vy) < 0.02 && Math.abs(this.pitchRate) < 0.02 && Math.abs(this.rollRate) < 0.02;
  }
}

// Dinámica horizontal con agarre lateral, derrape con freno de mano y rozamiento
export class CarDynamics {
  constructor(spec) {
    this.accel = spec.accel || 8.5;
    this.brake = spec.brake || 13;
    this.maxSpeed = spec.maxSpeed || 22;
    this.maxReverse = spec.maxReverse || 7;
    this.grip = spec.grip || 7.5;
    this.wheelBase = spec.wheelBase || 2.7;
    this.maxSteer = spec.maxSteer || 0.55;
    this.drag = spec.drag || 0.045;
    this.mass = spec.mass || 1400;
    this.heading = 0;
    this.vx = 0; this.vz = 0;
    this.yaw = 0;
    this.longAcc = 0; this.latAcc = 0;
    this.boost = 0; // turbo 0..1
  }

  get forwardSpeed() { return this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading); }
  get lateralSpeed() { return this.vx * Math.cos(this.heading) - this.vz * Math.sin(this.heading); }

  step(dt, throttle, steer, handbrake, powered = true, surfaceGrip = 1) {
    dt = Number.isFinite(dt) ? Math.min(0.05, Math.max(0, dt)) : 0;
    throttle = Number.isFinite(throttle) ? Math.max(-1, Math.min(1, throttle)) : 0;
    steer = Number.isFinite(steer) ? Math.max(-1, Math.min(1, steer)) : 0;
    surfaceGrip = Number.isFinite(surfaceGrip) ? Math.max(0.1, Math.min(2, surfaceGrip)) : 1;
    if (!Number.isFinite(this.heading)) this.heading = 0;
    if (!Number.isFinite(this.vx)) this.vx = 0;
    if (!Number.isFinite(this.vz)) this.vz = 0;
    if (!Number.isFinite(this.yaw)) this.yaw = 0;
    if (!Number.isFinite(this.boost)) this.boost = 0;
    const sh = Math.sin(this.heading), ch = Math.cos(this.heading);
    let f = this.forwardSpeed;
    let l = this.lateralSpeed;
    const prevF = f, prevL = l;
    const topSpeed = this.maxSpeed * (1 + 0.55 * this.boost);
    if (powered) {
      if (throttle > 0.05) f += this.accel * (1 + 1.6 * this.boost) * throttle * (1 - Math.max(0, f) / (topSpeed * 1.05)) * dt;
      else if (throttle < -0.05) f += (f > 0.6 ? -this.brake : -this.accel * 0.55) * Math.abs(throttle) * dt;
    }
    // rozamiento: resistencia de rodadura + aerodinámica
    const roll = 0.55 * dt;
    f -= Math.sign(f) * Math.min(Math.abs(f), roll);
    f -= f * Math.abs(f) * this.drag * dt * 0.08;
    if (handbrake) f *= Math.pow(0.12, dt);
    f = Math.max(-this.maxReverse, Math.min(topSpeed, f));
    // agarre lateral
    const grip = this.grip * surfaceGrip * (handbrake ? 0.22 : 1);
    l *= Math.exp(-grip * dt);
    // Giro tipo bicicleta: sin pivote sobre el sitio y con límite ligado a velocidad y agarre.
    const speed = Math.abs(f);
    const speedFactor = 1 / (1 + speed * 0.035);
    const steerAngle = steer * this.maxSteer * 1.3 * speedFactor;
    const gripRatio = Math.max(0.3, Math.min(1.05, grip / Math.max(0.01, this.grip)));
    const yawLimit = Math.min(1.1, 0.12 + speed * 0.065) * gripRatio;
    const rawYaw = speed < 1.3 ? 0 : (f * Math.tan(steerAngle)) / this.wheelBase;
    const yawTarget = Math.max(-yawLimit, Math.min(yawLimit, rawYaw));
    this.yaw += (yawTarget - this.yaw) * Math.min(1, dt * 6.5);
    this.heading += this.yaw * dt;
    // el derrape: una parte del giro se convierte en velocidad lateral
    if (handbrake && Math.abs(f) > 4) l += -this.yaw * f * 0.22 * dt * 3;
    const sh2 = Math.sin(this.heading), ch2 = Math.cos(this.heading);
    this.vx = sh2 * f + ch2 * l;
    this.vz = ch2 * f - sh2 * l;
    this.longAcc = (f - prevF) / Math.max(dt, 1e-4);
    this.latAcc = this.yaw * f;
    if (!Number.isFinite(this.vx) || !Number.isFinite(this.vz) || !Number.isFinite(this.heading)) {
      this.vx = 0; this.vz = 0; this.yaw = 0;
      if (!Number.isFinite(this.heading)) this.heading = 0;
      f = 0; l = 0;
    }
    return { forward: f, lateral: l };
  }
}
