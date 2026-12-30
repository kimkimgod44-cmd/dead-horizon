import { terrainH } from './terrain.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from './config.js';
import { createSurvivor, setSurvivorColors } from './characters.js';
import { fixMaterials } from './detail-pack.js';

export class Player {
  constructor(scene, colliders, colors) {
    this.scene = scene;
    this.colliders = colliders;
    this.colors = colors;
    this.group = new THREE.Group();
    this.model = createSurvivor(colors);
    this.group.add(this.model);
    scene.add(this.group);

    this.position = new THREE.Vector3(0, 0, 16);
    this.group.position.copy(this.position);
    this.velocityY = 0;
    this.grounded = true;
    this.health = CONFIG.maxHealth + (this.bonusHealth || 0);
    this.stamina = CONFIG.maxStamina + (this.bonusStamina || 0);
    this.alive = true;
    this.walkTime = 0;
    this.stepTimer = 0;
    this.hurtCooldown = 0;
    this.radius = CONFIG.playerRadius;
    this.usingGLB = false;
    this.mixer = null;
    this.actions = {};
    this.activeAnimation = null;
    this.weaponMount = new THREE.Group();
    this.weaponMount.name = 'WeaponMountFallback';
    const _parts=this.model.userData.parts;
    if(_parts.handR){this.weaponMount.position.set(0,-0.10,0.06);this.weaponMount.rotation.set(-Math.PI/2,0,0);this.weaponMount.scale.setScalar(2.5);_parts.handR.add(this.weaponMount);}
    else{this.weaponMount.position.set(0.05,-0.72,0.10);this.weaponMount.rotation.set(0,0,0);_parts.arms[1].add(this.weaponMount);}
    this.visualModel = this.model;
    this.armor = 0;
    this.sprintMultiplier = 1;
    this.staminaDrain = 22;
    this.equipmentVisual = new THREE.Group();
    this.equipmentVisual.name = 'EquipmentVisual';
    this.group.add(this.equipmentVisual);
    this.recoilKick = 0;
    this.inWater = false;
    this.waterLevel = 0;
    this.windVec = null;
    this.crouching = false;
    this.crouchAmt = 0;
    this.reloadProgress = 0; this.pickupAnimTimer=0; this.grabAnimTimer=0; this.aiming=false;
    this.attackAnimTimer = 0;
    this.attackAnimDuration = 0;
    this.attackHeavy = false;
    this.attackCombo = 0;
    this.isBlocking = false; this.actionAnim=null; this.driving=false;
    this.currentArmR = new THREE.Vector3();
    this.currentArmL = new THREE.Vector3();
    this.currentTorsoRot = new THREE.Vector3();
  }

  setEquipmentStats({ armor = 0, sprintMultiplier = 1, staminaDrain = 22 } = {}) {
    this.armor = armor;
    this.sprintMultiplier = sprintMultiplier;
    this.staminaDrain = staminaDrain;
  }

  applyEquipmentVisual(equipped) {
    while (this.equipmentVisual.children.length) {
      const child = this.equipmentVisual.children[0];
      this.equipmentVisual.remove(child);
      child.traverse?.((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
    }
    const darkMetal = new THREE.MeshStandardMaterial({ color: '#313a35', roughness: 0.55, metalness: 0.4 });
    const fabric = new THREE.MeshStandardMaterial({ color: '#53614f', roughness: 0.92 });
    const leather = new THREE.MeshStandardMaterial({ color: '#3a2f23', roughness: 0.9 });
    const visor = new THREE.MeshStandardMaterial({ color: '#a7d8c0', roughness: 0.15, metalness: 0.7, transparent: true, opacity: 0.55 });
    if (equipped.head === 'helmet_riot') {
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.275, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), darkMetal);
      helmet.position.y = 1.74;
      helmet.castShadow = true;
      this.equipmentVisual.add(helmet);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.08), visor);
      glass.position.set(0, 1.72, 0.22);
      this.equipmentVisual.add(glass);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.035, 0.055), darkMetal);
      rim.position.set(0, 1.79, 0.22);
      this.equipmentVisual.add(rim);
    }
    if (equipped.torso === 'vest_tactical') {
      const vest = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.74, 0.36), fabric);
      vest.position.set(0, 1.14, 0);
      vest.castShadow = true;
      this.equipmentVisual.add(vest);
      for (const side of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.05), darkMetal);
        plate.position.set(side * 0.18, 1.2, 0.21);
        this.equipmentVisual.add(plate);
      }
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.37), leather);
      strap.position.set(0, 1.2, 0);
      this.equipmentVisual.add(strap);
    }
    if (equipped.backpack === 'backpack_expedition') {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.3), leather);
      pack.position.set(0, 1.17, -0.32);
      pack.castShadow = true;
      this.equipmentVisual.add(pack);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.26), fabric);
      top.position.set(0, 1.49, -0.34);
      this.equipmentVisual.add(top);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8), fabric);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, 1.46, -0.39);
      this.equipmentVisual.add(roll);
    }
    if (equipped.boots === 'boots_reinforced') {
      for (const side of [-1, 1]) {
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.34), leather);
        boot.position.set(side * 0.14, 0.11, 0.03);
        boot.castShadow = true;
        this.equipmentVisual.add(boot);
        const shin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.16), darkMetal);
        shin.position.set(side * 0.14, 0.29, -0.02);
        this.equipmentVisual.add(shin);
      }
    }
  }

  async loadGLB(url) {
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(url);
      const model = gltf.scene;
      model.traverse((child) => {
        if (!child.isMesh) return;
        child.castShadow = true;
        child.receiveShadow = false;
        if (child.material) {
          child.material = child.material.clone();
          const name = child.material.name || '';
          if (name.includes('shirt')) child.material.color.set(this.colors.shirt);
          else if (name.includes('pants')) child.material.color.set(this.colors.pants);
          else if (name.includes('skin')) child.material.color.set(this.colors.skin);
          else if (name.includes('accent')) child.material.color.set(this.colors.accent);
        }
      });

      fixMaterials(model, { layered: true, keepDouble: true });
      const anchor = model.getObjectByName('handR_anchor');
      this.group.remove(this.model);
      this.model = model;
      this.visualModel = model;
      this.group.add(model);
      this.usingGLB = true;
      this.weaponMount = anchor || model;
      this.mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations) {
        this.actions[clip.name] = this.mixer.clipAction(clip);
      }
      this.playAnimation('Idle');
      return true;
    } catch (error) {
      console.warn('No se pudo cargar survivor.glb; se usa el modelo procedural.', error);
      return false;
    }
  }

  playAnimation(name) {
    if (!this.mixer || !this.actions[name] || this.activeAnimation === name) return;
    const next = this.actions[name];
    next.reset().setEffectiveWeight(1).fadeIn(0.18).play();
    if (this.activeAnimation && this.actions[this.activeAnimation]) {
      this.actions[this.activeAnimation].fadeOut(0.18);
    }
    this.activeAnimation = name;
  }

  setColors(colors) {
    this.colors = colors;
    if (!this.usingGLB) {
      setSurvivorColors(this.model, colors);
      return;
    }
    this.model.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const name = child.material.name || '';
      if (name.includes('shirt')) child.material.color.set(colors.shirt);
      else if (name.includes('pants')) child.material.color.set(colors.pants);
      else if (name.includes('skin')) child.material.color.set(colors.skin);
      else if (name.includes('accent')) child.material.color.set(colors.accent);
    });
  }

  attachWeapon(object) {
    if (!this.weaponMount) return;
    while (this.weaponMount.children.length) this.weaponMount.remove(this.weaponMount.children[0]);
    object.position.set(0, 0, 0);
    object.rotation.set(0, 0, 0);
    object.scale.setScalar(1);
    this.weaponMount.add(object);
  }

  reset() {
    this.position.set(0, 0, 16);
    this.group.position.copy(this.position);
    this.health = CONFIG.maxHealth + (this.bonusHealth || 0);
    this.stamina = CONFIG.maxStamina + (this.bonusStamina || 0);
    this.alive = true;
    this.velocityY = 0;
    this.grounded = true;
    this.group.rotation.set(0, 0, 0);
    this.model.rotation.set(0, 0, 0);
    this.model.position.set(0, 0, 0);
    this.playAnimation('Idle');
  }

  

  triggerCombatAction(heavy = false, combo = 0, duration = 0.45) {
    this.attackHeavy = heavy;
    this.attackCombo = combo;
    this.attackAnimDuration = duration;
    this.attackAnimTimer = duration;
    this.triggerRecoil(heavy ? 0.35 : 0.18);
  }

  playAction(name, dur=0.8){ this.actionAnim={name,t:dur,dur}; }
  poseAction(parts,dt){
    const a=this.actionAnim; if(!a) return false;
    a.t-=dt; const p=1-Math.max(0,a.t)/a.dur, k=Math.sin(p*Math.PI), s=Math.sin(p*Math.PI*2);
    const R=parts.arms[1],L=parts.arms[0],T=parts.torso,H=parts.head;
    T.rotation.set(0,0,0); if(H)H.rotation.set(0,0,0);
    const bend=(x)=>{T.rotation.x=x*k; if(H)H.rotation.x=x*0.55*k;};
    if(parts.foreR)parts.foreR.rotation.x=-0.35-0.45*k; if(parts.foreL)parts.foreL.rotation.x=-0.35-0.45*k;
    if(parts.calfL)parts.calfL.rotation.x=0.25*k; if(parts.calfR)parts.calfR.rotation.x=0.25*k;
    switch(a.name){
      case 'mine': case 'placeMine': bend(0.85); R.rotation.set(-0.5-0.9*k,-0.2*k,-0.25); L.rotation.set(-0.45-0.85*k,0.2*k,0.3); parts.legs[0].rotation.x=0.45*k; parts.legs[1].rotation.x=-0.35*k; break;
      case 'build': case 'repair': case 'craft': bend(0.35); R.rotation.x=-1.1+s*0.55; L.rotation.x=-0.9-s*0.35; break;
      case 'heal': bend(0.18); R.rotation.set(-1.9*k,0,-0.55*k); L.rotation.set(-0.7,0,0.45); break;
      case 'eat': R.rotation.set(-2.25*k,0,-0.35*k); L.rotation.set(-0.8,0,0.35); if(H)H.rotation.x=0.18*k; break;
      case 'drink': case 'water': R.rotation.set(-2.5*k,0,-0.25*k); L.rotation.set(-0.6,0,0.3); if(H)H.rotation.x=-0.35*k; break;
      case 'throw': T.rotation.y=-0.5*k+0.7*Math.max(0,p-0.45); R.rotation.x=-2.6*k+2.2*Math.max(0,p-0.45); L.rotation.x=-0.7; break;
      case 'draw': case 'grab': R.rotation.set(-0.4-1.0*k,0,-0.7*k); L.rotation.set(-0.5-0.8*k,0,0.45*k); bend(0.12); break;
      case 'hold': R.rotation.set(-1.25,0,-0.14); L.rotation.set(-1.12,0,0.3); break;
      case 'interact': case 'open': R.rotation.set(-1.35*k,0,-0.2); L.rotation.set(-0.65*k,0,0.25); bend(0.22); break;
      case 'revive': bend(0.95); R.rotation.x=-1.2+0.25*s; L.rotation.x=-1.2-0.25*s; break;
      case 'wave': R.rotation.set(-2.7,0,-0.5+0.45*s); L.rotation.x=-0.25; break;
      case 'dance': T.rotation.z=0.18*s; T.rotation.y=0.35*s; R.rotation.set(-2.2+0.5*s,0,-0.7); L.rotation.set(-2.2-0.5*s,0,0.7); parts.legs[0].rotation.x=0.35*s; parts.legs[1].rotation.x=-0.35*s; break;
      case 'pose': T.rotation.y=-0.35*k; R.rotation.set(-1.45,0,-0.55); L.rotation.set(-0.45,0,0.85); break;
      case 'spin': T.rotation.y=p*Math.PI*2; R.rotation.set(-1.5,0,-1.1); L.rotation.set(-1.5,0,1.1); break;
      case 'bleed': bend(0.45); R.rotation.set(-1.4,0,-0.8); L.rotation.set(-1.2,0,0.75); break;
      case 'shoot': R.rotation.set(-1.5-this.recoilKick,0,-0.12); L.rotation.set(-1.42,0,0.2); if(parts.foreR)parts.foreR.rotation.x=-0.12; if(parts.foreL)parts.foreL.rotation.x=-0.18; break;
      case 'aim': case 'sights': R.rotation.set(-1.52,0,-0.1); L.rotation.set(-1.48,0,0.16); if(H)H.rotation.x=-0.06; if(parts.foreR)parts.foreR.rotation.x=-0.08; if(parts.foreL)parts.foreL.rotation.x=-0.12; break;
      case 'reload': R.rotation.set(-1.15+0.35*k,0,-0.15); L.rotation.set(-1.0-0.7*Math.sin(p*Math.PI*2),0,0.35); if(H)H.rotation.x=0.16*k; break;
      case 'pickup': bend(0.75); R.rotation.set(-0.5-1.0*k,0,-0.25); L.rotation.set(-0.45-0.7*k,0,0.3); break;
      case 'block': R.rotation.set(-1.55,0,-0.45); L.rotation.set(-1.55,0,0.45); if(parts.foreR)parts.foreR.rotation.x=-1.15; if(parts.foreL)parts.foreL.rotation.x=-1.15; break;
      case 'crouch': bend(0.5); parts.legs[0].rotation.x=0.75*k; parts.legs[1].rotation.x=-0.55*k; R.rotation.x=-1.2; L.rotation.x=-1.05; break;
      case 'swim': T.rotation.x=0.55; R.rotation.x=-2.4+1.4*s; L.rotation.x=-2.4-1.4*s; parts.legs[0].rotation.x=0.6*s; parts.legs[1].rotation.x=-0.6*s; break;
      case 'drive': T.rotation.x=0.08; R.rotation.set(-1.05,0,-0.45); L.rotation.set(-1.05,0,0.45); parts.legs[0].rotation.x=0.85; parts.legs[1].rotation.x=0.85; break;
      case 'jump': R.rotation.x=-0.8-0.5*k; L.rotation.x=-0.8+0.3*k; parts.legs[0].rotation.x=0.42*k; parts.legs[1].rotation.x=0.25*k; break;
      default: return false;
    }
    if(a.t<=0)this.actionAnim=null;
    return true;
  }
  triggerRecoil(amount = 0.22) {
    this.recoilKick = Math.min(0.45, this.recoilKick + amount);
  }

  groundHeightAt(x, z) {
    let best = terrainH(x, z);
    const list = this.platforms || [];
    for (const pl of list) {
      if (x >= pl.minX && x <= pl.maxX && z >= pl.minZ && z <= pl.maxZ) {
        if (pl.y <= this.position.y + 0.62 && pl.y > best) best = pl.y;
      }
    }
    return best;
  }

  canMoveTo(x, z) {
    const r = this.radius;
    const feet = this.position.y + 0.15;
    const head = this.position.y + 1.7;
    for (const box of this.colliders) {
      if (head <= box.min.y || feet >= box.max.y) continue;
      if (x + r > box.min.x && x - r < box.max.x && z + r > box.min.z && z - r < box.max.z) return false;
    }
    const limit = CONFIG.worldSize / 2 - 4;
    return x > -limit && x < limit && z > -limit && z < limit;
  }

  update(dt, input, cameraYaw, onStep) {
    if (!this.alive) {
      if (this.mixer) this.mixer.update(dt);
      return;
    }
    this.hurtCooldown = Math.max(0, this.hurtCooldown - dt);
    const move = input.getMove();
    const moving = Math.hypot(move.x, move.y) > 0.08;
    if (this.crouching && input.sprinting && moving) this.crouching = false;
    const wantSprint = input.sprinting && moving && this.stamina > 1 && !this.crouching;
    const waterSlow = this.inWater ? 0.55 : 1;
    const invWeight = this.game?.inventory?.weight || 0;
    const invMax = this.game?.inventory?.maxWeight || 35;
    // Si la mochila va muy cargada (>70%), la velocidad se reduce gradualmente hasta un 18%
    const weightPenalty = invWeight > (invMax * 0.7) ? Math.max(0.82, 1 - ((invWeight - invMax * 0.7) / (invMax * 0.3)) * 0.18) : 1;
    const speed = (wantSprint ? CONFIG.sprintSpeed * this.sprintMultiplier : CONFIG.walkSpeed) * waterSlow * (this.speedMult || 1) * (this.skillSpeed || 1) * (this.crouching ? 0.5 : 1) * weightPenalty;

    if (wantSprint) this.stamina = Math.max(0, this.stamina - this.staminaDrain * dt);
    else this.stamina = Math.min(CONFIG.maxStamina + (this.bonusStamina || 0), this.stamina + 13 * (this.staminaRegenMult || 1) * dt);

    if (moving) {
      const forwardX = -Math.sin(cameraYaw);
      const forwardZ = -Math.cos(cameraYaw);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);
      let dx = forwardX * move.y + rightX * move.x;
      let dz = forwardZ * move.y + rightZ * move.x;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const step = speed * dt;
      const nx = this.position.x + dx * step;
      const nz = this.position.z + dz * step;
      if (this.canMoveTo(nx, this.position.z)) this.position.x = nx;
      if (this.canMoveTo(this.position.x, nz)) this.position.z = nz;
      this.group.rotation.y = Math.atan2(dx, dz);
      this.walkTime += dt * (wantSprint ? 13 : 8.5);
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = wantSprint ? 0.23 : 0.34;
        if (onStep) onStep();
      }
    } else {
      this.walkTime += dt * 2.4;
    }

    if (input.actions.jump && (this.grounded || this.inWater)) {
      this.crouching = false;
      this.velocityY = this.inWater ? 4.8 : (CONFIG.jumpSpeed * (wantSprint ? 1.08 : 1.0));
      this.grounded = false;
      this.justJumped = true;
      input.actions.jump = false;
    }
    const floorY = this.groundHeightAt(this.position.x, this.position.z);
    // Subir escalones y rampas mientras se camina
    if (this.grounded) {
      if (floorY > this.position.y + 0.01 && floorY - this.position.y <= 0.62) {
        this.position.y = floorY;
      } else if (floorY < this.position.y - 0.08) {
        if (this.position.y - floorY <= 0.45) {
          this.position.y = floorY; // bajar pendientes sin "caer" a cada paso
        } else {
          this.grounded = false;
          this.velocityY = 0;
        }
      }
    }
    if (!this.grounded) {
      if (this.inWater) {
        this.velocityY -= 6 * dt;
        this.velocityY *= Math.max(0, 1 - 1.6 * dt);
      } else {
        this.velocityY -= 18.5 * dt;
      }
      this.position.y += this.velocityY * dt;
      if (!this.inWater && this.windVec) {
        const k = 0.22 * dt;
        const wx = this.position.x + this.windVec.x * k;
        const wz = this.position.z + this.windVec.z * k;
        if (this.canMoveTo(wx, this.position.z)) this.position.x = wx;
        if (this.canMoveTo(this.position.x, wz)) this.position.z = wz;
      }
      if (this.inWater && this.waterLevel && this.position.y > this.waterLevel - 0.7) {
        this.position.y = this.waterLevel - 0.7;
        this.velocityY = Math.min(this.velocityY, 0);
      }
      const fallFloor = this.groundHeightAt(this.position.x, this.position.z);
      if (this.position.y <= fallFloor) {
        if (!this.inWater && this.velocityY < -3) this.landImpact = -this.velocityY;
        this.position.y = fallFloor;
        this.velocityY = 0;
        this.grounded = true;
      }
    }

    this.group.position.copy(this.position);
    this.animate(dt, moving, wantSprint);
    this.crouchAmt += ((this.crouching ? 1 : 0) - this.crouchAmt) * Math.min(1, dt * 9);
    if (this.crouchAmt < 0.002) this.crouchAmt = 0;
    if (this.crouchAmt > 0 || this._crouchApplied) {
      const body = this.visualModel || this.model;
      body.scale.y = 1 - 0.28 * this.crouchAmt;
      body.rotation.x = 0.12 * this.crouchAmt;
      this._crouchApplied = this.crouchAmt > 0;
    }
  }

  animate(dt, moving, sprinting) {
    if (this.mixer) {
      this.playAnimation(moving ? (sprinting ? 'Run' : 'Walk') : 'Idle');
      this.mixer.update(dt);
      return;
    }

    const parts = this.model.userData.parts;
    if (!parts) return;

    // Reducir retroceso del disparo gradualmente
    this.recoilKick = Math.max(0, this.recoilKick - dt * 2.8);

    // Estado en el aire (salto / caída)
    if (!this.grounded) {
      parts.legs[0].rotation.x = 0.42;
      parts.legs[1].rotation.x = 0.25;
      parts.arms[0].rotation.x = -0.8;
      parts.arms[0].rotation.z = 0.35;
      parts.arms[1].rotation.x = -1.1 - this.recoilKick;
      parts.arms[1].rotation.z = -0.2;
      parts.torso.rotation.x = 0.08;
      return;
    }

    const smoothRate = Math.min(1, dt * 11);
    if(this.driving){parts.torso.rotation.x=0.08;parts.arms[1].rotation.set(-1.05,0,-0.45);parts.arms[0].rotation.set(-1.05,0,0.45);parts.legs[0].rotation.x=0.85;parts.legs[1].rotation.x=0.85;return;}
    if(this.inWater){const sw=Math.sin(this.walkTime*1.7);parts.torso.rotation.x=0.55;parts.arms[1].rotation.x=-2.4+sw*1.5;parts.arms[0].rotation.x=-2.4-sw*1.5;parts.legs[0].rotation.x=sw*0.65;parts.legs[1].rotation.x=-sw*0.65;this.model.position.y=Math.sin(this.walkTime*1.7)*0.05;return;}
    if(this.poseAction(parts,dt)) return;


    // ========================================================
    // ANIMACIÓN DE COMBATE Y ATAQUE (Animaciones marciales diferenciadas)
    // ========================================================
    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
      const progress = 1 - (this.attackAnimTimer / (this.attackAnimDuration || 1));
      const swing = Math.sin(progress * Math.PI);
      const isFemale = parts.gender === 'female_student';

      if (this.attackHeavy) {
        // === ATAQUE FUERTE ===
        if (isFemale) {
          // Aoi: Corte descendente con impulso corporal y rotación
          parts.torso.rotation.x = -0.15 + swing * 0.42;
          parts.torso.rotation.y = swing * 0.35;
          parts.arms[1].rotation.x = -1.8 + swing * 2.2; // Brazo derecho azota con fuerza
          parts.arms[1].rotation.z = -0.25 - swing * 0.35;
          parts.arms[0].rotation.x = -0.9 + swing * 1.1; // Brazo de apoyo equilibra
          parts.legs[0].rotation.x = 0.25;
          parts.legs[1].rotation.x = -0.38;
        } else {
          // Ren: Gancho de demolición / Uppercut de boxeo con torsión de cadera
          parts.torso.rotation.y = -0.3 + swing * 0.65; // Torsión explosiva de tronco
          parts.torso.rotation.x = 0.12 - swing * 0.22;
          parts.arms[1].rotation.x = -0.8 + swing * 1.8; // Gancho ascendente
          parts.arms[1].rotation.z = -0.45 - swing * 0.4;
          parts.arms[0].rotation.x = -1.45; // Guardia de boxeo alta en brazo izquierdo
          parts.arms[0].rotation.z = 0.55;
          parts.legs[0].rotation.x = -0.22 + swing * 0.35; // Impulso en las piernas
          parts.legs[1].rotation.x = 0.28;
        }
      } else {
        // === COMBO DE GOLPES RÁPIDOS ===
        const combo = this.attackCombo % 2;
        if (isFemale) {
          // Aoi: Estocada / tajo horizontal ágil
          parts.torso.rotation.y = (combo === 0 ? 1 : -1) * swing * 0.25;
          parts.arms[1].rotation.x = -1.3 + swing * 1.35;
          parts.arms[1].rotation.z = (combo === 0 ? -0.5 : 0.2) * swing;
          parts.arms[0].rotation.x = -1.05;
          parts.arms[0].rotation.z = 0.35;
        } else {
          // Ren: Jab directo y cruzado de boxeo con puños vendados
          if (combo === 0) {
            // Directo de derecha
            parts.torso.rotation.y = -swing * 0.28;
            parts.arms[1].rotation.x = -1.45 + swing * 1.6; // Puñetazo recto
            parts.arms[1].rotation.z = -0.15;
            parts.arms[0].rotation.x = -1.5; // Guardia cubre mentón
            parts.arms[0].rotation.z = 0.45;
          } else {
            // Crochet veloz
            parts.torso.rotation.y = swing * 0.32;
            parts.arms[1].rotation.x = -1.2 + swing * 1.4;
            parts.arms[1].rotation.z = -swing * 0.6;
            parts.arms[0].rotation.x = -1.35;
            parts.arms[0].rotation.z = 0.4;
          }
        }
      }
      return;
    }

    // === POSTURA DE BLOQUEO / DEFENSA MARCIAL ===
    if (this.isBlocking) {
      parts.arms[1].rotation.x += (-1.55 - parts.arms[1].rotation.x) * smoothRate;
      parts.arms[1].rotation.z += (-0.45 - parts.arms[1].rotation.z) * smoothRate;
      parts.arms[0].rotation.x += (-1.55 - parts.arms[0].rotation.x) * smoothRate;
      parts.arms[0].rotation.z += (0.45 - parts.arms[0].rotation.z) * smoothRate;
      parts.torso.rotation.x += (0.12 - parts.torso.rotation.x) * smoothRate;
      return;
    }

    if(this.pickupAnimTimer>0||this.grabAnimTimer>0){const t=Math.max(this.pickupAnimTimer,this.grabAnimTimer);this.pickupAnimTimer=Math.max(0,this.pickupAnimTimer-dt);this.grabAnimTimer=Math.max(0,this.grabAnimTimer-dt);const k=Math.sin(Math.min(1,t/0.6)*Math.PI);parts.torso.rotation.x=k*0.55;parts.arms[1].rotation.x=-0.4-k*0.9;parts.arms[0].rotation.x=-0.3-k*0.5;if(parts.head)parts.head.rotation.x=k*0.3;return;}
    if(this.aiming){parts.arms[1].rotation.x=-1.5-this.recoilKick;parts.arms[0].rotation.x=-1.45;parts.arms[0].rotation.z=0.18;parts.head.rotation.x=-0.05;parts.torso.rotation.y=-0.12;if(parts.foreR)parts.foreR.rotation.x=-0.08;if(parts.foreL)parts.foreL.rotation.x=-0.14;return;}
    if (this.reloadProgress > 0 && this.reloadProgress < 1) {
      const r = this.reloadProgress;
      const ease = (x) => x * x * (3 - 2 * x);
      const seg = (a, b) => ease(Math.min(1, Math.max(0, (r - a) / (b - a))));
      const down = seg(0, 0.2) - seg(0.8, 1);
      const mag = seg(0.2, 0.45) - seg(0.45, 0.7);
      const slap = Math.sin(Math.min(1, Math.max(0, (r - 0.7) / 0.12)) * Math.PI);
      const rack = Math.sin(Math.min(1, Math.max(0, (r - 0.82) / 0.14)) * Math.PI);
      parts.arms[1].rotation.x = -1.28 + down * 0.45 + slap * 0.1;
      parts.arms[1].rotation.z = -0.12 - down * 0.18;
      parts.arms[0].rotation.x = -1.15 + down * 0.3 - mag * 0.75 + slap * 0.5 - rack * 0.25;
      parts.arms[0].rotation.z = 0.32 - mag * 0.35;
      parts.torso.rotation.x += (0.07 * down - parts.torso.rotation.x) * smoothRate;
      if (parts.head) parts.head.rotation.x = 0.1 * down;
      if(parts.foreR)parts.foreR.rotation.x=-0.25-0.4*down; if(parts.foreL)parts.foreL.rotation.x=-0.3-0.9*mag+0.5*slap;
      if (moving) {
        const stride = Math.sin(this.walkTime);
        parts.legs[0].rotation.x = stride * 0.35;
        parts.legs[1].rotation.x = -stride * 0.35;
      }
      this.model.position.y = moving ? Math.abs(Math.sin(this.walkTime)) * 0.02 : 0;
      return;
    }

    if (!moving) {
      // === ANIMACIÓN IDLE: Respiración fluida y postura táctica lista para disparar ===
      const breathe = Math.sin(this.walkTime * 0.85);

      // Torso respira y se expande levemente
      parts.torso.rotation.x += (-breathe * 0.018 - parts.torso.rotation.x) * smoothRate;
      parts.torso.rotation.z += (Math.sin(this.walkTime * 0.42) * 0.015 - parts.torso.rotation.z) * smoothRate;

      // Piernas firmes en postura de combate con una pierna ligeramente retrasada
      parts.legs[0].rotation.x += (0.08 - parts.legs[0].rotation.x) * smoothRate;
      parts.legs[1].rotation.x += (-0.08 - parts.legs[1].rotation.x) * smoothRate;
      parts.legs[0].rotation.z = 0.04;
      parts.legs[1].rotation.z = -0.04;

      // Brazo derecho: apunta al frente sosteniendo el arma con estabilidad + retroceso
      const targetArmR_X = -1.28 - breathe * 0.02 - this.recoilKick * 1.2;
      const targetArmR_Z = -0.12 - this.recoilKick * 0.2;
      parts.arms[1].rotation.x += (targetArmR_X - parts.arms[1].rotation.x) * smoothRate;
      parts.arms[1].rotation.z += (targetArmR_Z - parts.arms[1].rotation.z) * smoothRate;

      // Brazo izquierdo: mano de apoyo en guardamanos o empuñadura táctica
      const targetArmL_X = -1.15 + breathe * 0.015;
      const targetArmL_Z = 0.32;
      parts.arms[0].rotation.x += (targetArmL_X - parts.arms[0].rotation.x) * smoothRate;
      parts.arms[0].rotation.z += (targetArmL_Z - parts.arms[0].rotation.z) * smoothRate;

      // Cabeza atenta al frente
      if (parts.head) {
        parts.head.rotation.y = Math.sin(this.walkTime * 0.3) * 0.05;
        parts.head.rotation.x = 0.02;
      }

      this.model.position.y = Math.sin(this.walkTime * 0.85) * 0.012;

    } else if (sprinting) {
      // === ANIMACIÓN SPRINT / CORRER: Zancada atlética, torso inclinado y braceo enérgico ===
      const stride = Math.sin(this.walkTime);

      // Piernas: flexión pronunciada de rodillas y zancada amplia
      parts.legs[0].rotation.x = stride * 0.88;
      parts.legs[1].rotation.x = -stride * 0.88;
      parts.legs[0].rotation.z = 0.02;
      parts.legs[1].rotation.z = -0.02;

      // Torso inclinado atléticamente hacia adelante al esprintar
      parts.torso.rotation.x += (0.16 - parts.torso.rotation.x) * smoothRate;
      parts.torso.rotation.z = Math.sin(this.walkTime * 0.5) * 0.04;

      // Brazo izquierdo bracea dinámicamente con el paso
      parts.arms[0].rotation.x = -stride * 0.82 - 0.45;
      parts.arms[0].rotation.z = 0.28;

      // Brazo derecho sujeta firmemente el arma cerca del pecho en carrera táctica
      parts.arms[1].rotation.x = -0.92 + stride * 0.22 - this.recoilKick;
      parts.arms[1].rotation.z = -0.18;

      // Rebote vertical rítmico del cuerpo al correr
      this.model.position.y = Math.abs(Math.sin(this.walkTime)) * 0.048;

    } else {
      // === ANIMACIÓN WALK / CAMINATA: Paso táctico suave con arma lista ===
      const stride = Math.sin(this.walkTime);

      // Zancada fluida de piernas
      parts.legs[0].rotation.x = stride * 0.52;
      parts.legs[1].rotation.x = -stride * 0.52;
      parts.legs[0].rotation.z = 0.02;
      parts.legs[1].rotation.z = -0.02;

      // Ligero balanceo de hombros y torso
      parts.torso.rotation.x += (0.05 - parts.torso.rotation.x) * smoothRate;
      parts.torso.rotation.z = Math.sin(this.walkTime * 0.5) * 0.025;

      // Brazo izquierdo acompaña suavemente la marcha
      parts.arms[0].rotation.x = -stride * 0.45 - 0.55;
      parts.arms[0].rotation.z = 0.22;

      // Brazo derecho mantiene encare del arma hacia el punto de mira
      parts.arms[1].rotation.x = -1.22 + stride * 0.12 - this.recoilKick;
      parts.arms[1].rotation.z = -0.12;


      this.model.position.y = Math.abs(Math.sin(this.walkTime)) * 0.026;
    }

    // ========================================================
    // FÍSICAS DE SUSPENSIÓN Y JIGGLE (Pechos, Pectorales, Falda y Pelo)
    // ========================================================
    if (!this._jiggleVel) {
      this._jiggleVel = { y: 0, z: 0 };
      this._jigglePos = { y: 0, z: 0 };
    }

    // Masa-resorte amortiguado activado por impacto de pisadas, salto y velocidad
    const targetImpulseY = moving ? (sprinting ? Math.sin(this.walkTime * 2.2) * 0.045 : Math.sin(this.walkTime * 1.8) * 0.025) : 0;
    const recoilImpulse = this.recoilKick * 0.08;
    const forceY = (targetImpulseY - this._jigglePos.y) * 48 - this._jiggleVel.y * 14;
    this._jiggleVel.y += forceY * dt;
    this._jigglePos.y += this._jiggleVel.y * dt;

    const forceZ = (recoilImpulse - this._jigglePos.z) * 52 - this._jiggleVel.z * 16;
    this._jiggleVel.z += forceZ * dt;
    this._jigglePos.z += this._jiggleVel.z * dt;

    // Física en busto femenino
    if (parts.bust) {
      parts.bust.position.y = 1.28 + this._jigglePos.y * 0.7;
      parts.bust.position.z = 0.11 + this._jigglePos.z * 0.5;
      parts.bust.rotation.x = this._jiggleVel.y * 0.8;
    }

    // Física de suspensión en pectorales masculinos (flexión muscular en impacto)
    if (parts.pecs) {
      parts.pecs.position.y = 1.42 + this._jigglePos.y * 0.4;
      parts.pecs.position.z = 0.17 + this._jigglePos.z * 0.3;
      parts.pecs.scale.y = 1.0 + Math.abs(this._jigglePos.y) * 2.2;
    }

    // Suspensión inercial en cabello largo femenino
    if (parts.hairBack) {
      parts.hairBack.rotation.x = 0.12 - this._jigglePos.y * 2.2 + (sprinting ? 0.35 : (moving ? 0.18 : 0));
      parts.hairBack.rotation.z = Math.sin(this.walkTime * 0.9) * (moving ? 0.08 : 0.02);
    }

    // Vuelo dinámico en la falda con el movimiento
    if (parts.skirt) {
      parts.skirt.rotation.x = (moving ? (sprinting ? 0.22 : 0.11) : 0) + this._jigglePos.y * 0.6;
      parts.skirt.rotation.z = Math.sin(this.walkTime * 0.9) * (moving ? 0.06 : 0);
    }

  }

  heal(amount) {
    this.health = Math.min(CONFIG.maxHealth + (this.bonusHealth || 0), this.health + amount * (this.healMult || 1));
  }

  damage(amount, sourcePosition = null) {
    if (!this.alive || this.hurtCooldown > 0 || this.inVehicle) return false;
    const guarded = amount * (1 - Math.min(0.9, this.blockReduction || 0));
    const mitigated = guarded * (1 - this.armor) * (1 - Math.min(0.5, this.damageResist || 0));
    this.health = Math.max(0, this.health - mitigated);
    this.hurtCooldown = 0.45;
    try { window.dispatchEvent(new CustomEvent('cx:hurt', { detail: mitigated })); } catch (e) { /* sin eventos */ }
    this.lastDamageSource = sourcePosition ? sourcePosition.clone() : null;
    if (this.health <= 0) {
      this.alive = false;
      this.model.rotation.z = -Math.PI / 2;
    }
    return true;
  }
}
