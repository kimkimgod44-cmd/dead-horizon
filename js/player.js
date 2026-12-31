import { terrainH, activeMap } from './terrain.js';
const spawnY = () => (activeMap() === 'costa-ceniza' ? terrainH(0, 16) : 0);
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from './config.js';
import { createSurvivor, setSurvivorColors } from './characters.js';
import { updateV7Physics } from './personajes-v7.js';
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

    this.position = new THREE.Vector3(0, spawnY(), 16);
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
    // El arma se construye con el cañón hacia +Z y la mano cuelga hacia -Y:
    // el ancla gira +90° en X para que el cañón apunte al frente y el arma
    // quede derecha (con -90° apuntaba hacia atrás y boca abajo).
    // Escala: personajes v7 van a 0.4, así que 2.5 deja el arma a tamaño real;
    // el resto de modelos va a escala 1 y el arma también.
    if(_parts.handR){this.weaponMount.position.set(0,-0.10,0.06);this.weaponMount.rotation.set(Math.PI/2,0,0);this.weaponMount.scale.setScalar(_parts.v7?2.5:1);_parts.handR.add(this.weaponMount);}
    else{this.weaponMount.position.set(0.05,-0.72,0.10);this.weaponMount.rotation.set(Math.PI/2,0,0);_parts.arms[1].add(this.weaponMount);}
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
    this.reloadProgress = 0; this.pickupAnimTimer=0; this.grabAnimTimer=0; this.aiming=false; this.weaponClass='Fusil'; this.weaponId=''; this.cycleTimer=0; this.cycleDur=0;
    this.unarmed = false; // true = manos vacías, sin arma equipada a la mano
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
    // Leo/Kai/Aria/Elfa (v7) se quedan con su modelo y sus animaciones por
    // arma y sin arma: el GLB genérico solo trae Idle/Walk/Run y dejaba el
    // arma colgando de la mano sin agarre ni poses.
    if (this.model?.userData?.parts?.v7) return false;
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

  // Solo web de prueba: cambiar de personaje reconstruye el modelo
  // (antes solo cambiaban los colores y en partida siempre eras Leo).
  setCharacter(colors) {
    this.colors = colors;
    const old = this.model;
    const mount = this.weaponMount;
    if (mount && mount.parent) mount.parent.remove(mount);
    const model = createSurvivor(colors);
    this.group.remove(old);
    this.model = model;
    this.visualModel = model;
    this.group.add(model);
    const parts = model.userData.parts;
    if (parts && parts.handR) {
      mount.position.set(0, -0.10, 0.06);
      mount.rotation.set(Math.PI / 2, 0, 0);
      mount.scale.setScalar(parts.v7 ? 2.5 : 1);
      parts.handR.add(mount);
    } else if (parts && parts.arms && parts.arms[1]) {
      mount.position.set(0.05, -0.72, 0.10);
      mount.rotation.set(Math.PI / 2, 0, 0);
      mount.scale.setScalar(1);
      parts.arms[1].add(mount);
    }
    this.setWeaponClass(this.weaponClass, this.weaponId);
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
    this.unarmed = false;
    while (this.weaponMount.children.length) this.weaponMount.remove(this.weaponMount.children[0]);
    object.position.set(0, 0, 0);
    object.rotation.set(0, 0, 0);
    object.scale.setScalar(1);
    this.weaponMount.add(object);
  }

  // Manos vacías: sin arma visible en mano ni espalda, dedos relajados y
  // las mismas animaciones funcionando sin agarrar aire.
  setUnarmed(on) {
    this.unarmed = !!on;
    if (this.unarmed) {
      if (this.weaponMount) while (this.weaponMount.children.length) this.weaponMount.remove(this.weaponMount.children[0]);
      this.weaponParts = null;
      this.weaponBox = null;
      this.aiming = false;
      this.reloadProgress = 0;
      this.cycleTimer = 0;
      const parts = this.model?.userData?.parts;
      if (parts) this.relaxFingers(parts);
    }
    return this.unarmed;
  }

  relaxFingers(parts, curl = 0.12) {
    [parts.handR, parts.handL].forEach((hand) => {
      if (!hand?.userData?.fingers) return;
      hand.userData.fingers.forEach(([a, b], i) => {
        const v = 1 + 0.06 * (i - 1.5);
        a.rotation.x = -(0.10 + curl * 1.15) * v;
        b.rotation.x = -(0.10 + curl * 1.25) * v;
      });
      if (hand.userData.thumb) hand.userData.thumb.rotation.x = -0.35 - curl * 0.5;
    });
  }

  reset() {
    this.position.set(0, spawnY(), 16);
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
    if(this.unarmed) this.relaxFingers(parts, a.name==='block'?1:0.35);
    if(parts.calfL)parts.calfL.rotation.x=0.25*k; if(parts.calfR)parts.calfR.rotation.x=0.25*k;
    switch(a.name){
      case 'mine': case 'placeMine': bend(0.85); R.rotation.set(-0.5-0.9*k,-0.2*k,-0.25); L.rotation.set(-0.45-0.85*k,0.2*k,0.3); parts.legs[0].rotation.x=0.45*k; parts.legs[1].rotation.x=-0.35*k; break;
      case 'build': case 'repair': case 'craft': bend(0.35); R.rotation.x=-1.1+s*0.55; L.rotation.x=-0.9-s*0.35; break;
      case 'heal': bend(0.18); R.rotation.set(-1.9*k,0,-0.55*k); L.rotation.set(-0.7,0,0.45); break;
      case 'eat': R.rotation.set(-2.25*k,0,-0.35*k); L.rotation.set(-0.8,0,0.35); if(H)H.rotation.x=0.18*k; break;
      case 'drink': case 'water': R.rotation.set(-2.5*k,0,-0.25*k); L.rotation.set(-0.6,0,0.3); if(H)H.rotation.x=-0.35*k; break;
      case 'throw': T.rotation.y=-0.5*k+0.7*Math.max(0,p-0.45); R.rotation.x=-2.6*k+2.2*Math.max(0,p-0.45); L.rotation.x=-0.7; break;
      case 'draw': case 'grab': {
        if (this.unarmed && a.name === 'draw') { this.applyUnarmedPose(parts,0,0,false,false); break; }
        const pose=this.weaponPose(); const fromHip=this.weaponClass==='Pistola'; const heavy=this.weaponClass==='Ametralladora'||this.weaponClass==='Francotirador';
        // Pistola sale de la cadera; armas largas bajan del hombro/espalda; las pesadas a dos manos.
        R.rotation.set((fromHip?-0.25:-2.15)*(1-k)+pose.holdR[0]*k,(pose.yawR||0)*k,(fromHip?-0.85:-0.35)*(1-k)+pose.holdR[1]*k);
        L.rotation.set((heavy?-1.9:-0.45)*(1-k)+pose.holdL[0]*k,(pose.yawL||0)*k,0.55*(1-k)+pose.holdL[1]*k);
        if(parts.foreR)parts.foreR.rotation.x=-0.9*(1-k)+pose.foreR*k;
        if(parts.foreL)parts.foreL.rotation.x=-0.9*(1-k)+pose.foreL*k;
        T.rotation.y=pose.torsoY*k-0.3*Math.sin(p*Math.PI); bend(heavy?0.22:0.10); break; }
      case 'holster': { // guardar el arma: brazos bajan a relajados, manos vacías
        const pose=this.weaponPose();
        R.rotation.set(pose.holdR[0]*(1-k)-0.08*k,(pose.yawR||0)*(1-k),pose.holdR[1]*(1-k)-0.14*k);
        L.rotation.set(pose.holdL[0]*(1-k)-0.08*k,(pose.yawL||0)*(1-k),pose.holdL[1]*(1-k)+0.14*k);
        if(parts.foreR)parts.foreR.rotation.x=pose.foreR*(1-k)-0.28*k;
        if(parts.foreL)parts.foreL.rotation.x=pose.foreL*(1-k)-0.28*k;
        T.rotation.y=pose.torsoY*(1-k); bend(0.06); this.relaxFingers(parts,0.12+0.5*(1-k)); break; }
      case 'hold': if (this.unarmed) this.applyUnarmedPose(parts,0,0,false,false); else this.applyHoldPose(parts,0,0,0,false); break;
      case 'interact': case 'open': R.rotation.set(-1.35*k,0,-0.2); L.rotation.set(-0.65*k,0,0.25); bend(0.22); break;
      case 'revive': bend(0.95); R.rotation.x=-1.2+0.25*s; L.rotation.x=-1.2-0.25*s; break;
      case 'wave': R.rotation.set(-2.7,0,-0.5+0.45*s); L.rotation.x=-0.25; break;
      case 'dance': T.rotation.z=0.18*s; T.rotation.y=0.35*s; R.rotation.set(-2.2+0.5*s,0,-0.7); L.rotation.set(-2.2-0.5*s,0,0.7); parts.legs[0].rotation.x=0.35*s; parts.legs[1].rotation.x=-0.35*s; break;
      case 'pose': T.rotation.y=-0.35*k; R.rotation.set(-1.45,0,-0.55); L.rotation.set(-0.45,0,0.85); break;
      case 'spin': T.rotation.y=p*Math.PI*2; R.rotation.set(-1.5,0,-1.1); L.rotation.set(-1.5,0,1.1); break;
      case 'bleed': bend(0.45); R.rotation.set(-1.4,0,-0.8); L.rotation.set(-1.2,0,0.75); break;
      case 'shoot': if (this.unarmed) this.applyFistGuard(parts); else this.applyHoldPose(parts,0.65,0,0,false); break;
      case 'aim': case 'sights': if (this.unarmed) this.applyFistGuard(parts); else this.applyHoldPose(parts,1,0,0,false); break;
      case 'reload': if (this.unarmed) this.applyFistGuard(parts); else this.applyReloadPose(parts,p,false); break;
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

  // ===== Animaciones por tipo de arma (Leo/Kai/Aria/Elfa y resto) =====
  // Cada clase se sostiene distinto: pistola a dos manos al centro, subfusil
  // compacto al hombro, fusil con mano en guardamanos, escopeta en la bomba,
  // francotirador con mejilla en la culata y ametralladora baja desde la cadera.
  // Poses medidas sobre Leo/Kai/Aria/Elfa: mano derecha en la empuñadura
  // (0.01-0.03 m) y mano izquierda en guardamanos/bomba/brocal o envolviendo
  // la pistola (0.04-0.11 m), cañón al frente y arma derecha, sin flotar.
  // holdR/holdL = [rotX, rotZ], yawR/yawL cruzan los brazos al centro y
  // torsoY gira el tronco en postura de tiro (hombro izquierdo al frente).
  static WEAPON_POSES = {
    'Pistola':        { holdR:[-0.81,-0.62], holdL:[-0.87,0.07], yawR:0.10, yawL:0.42, foreR:-0.65, foreL:-0.70, torsoY:0.35, headZ:0,    recoil:0.75, draw:0.45, mount:[0,-0.24,0.23] },
    'Subfusil':       { holdR:[-0.80,-0.69], holdL:[-1.45,0.00], yawR:-0.10, yawL:0.11, foreR:-0.73, foreL:-0.01, torsoY:0.55, headZ:0.04, recoil:0.55, draw:0.55, mount:[0,-0.31,0.28] },
    'Fusil':          { holdR:[-0.81,-0.70], holdL:[-1.43,0.04], yawR:-0.09, yawL:0.07, foreR:-0.73, foreL:-0.08, torsoY:0.55, headZ:0.05, recoil:1.0,  draw:0.70, mount:[0,-0.29,0.28] },
    'Escopeta':       { holdR:[-0.81,-0.69], holdL:[-1.47,0.07], yawR:-0.12, yawL:-0.03, foreR:-0.73, foreL:0.02, torsoY:0.55, headZ:0.05, recoil:1.55, draw:0.75, mount:[0,-0.31,0.26] },
    'Francotirador':  { holdR:[-0.80,-0.70], holdL:[-1.43,0.06], yawR:-0.09, yawL:0.03, foreR:-0.73, foreL:-0.11, torsoY:0.55, headZ:0.14, recoil:1.8,  draw:0.90, mount:[0,-0.31,0.30] },
    'Ametralladora':  { holdR:[-0.84,-0.68], holdL:[-1.48,0.04], yawR:-0.09, yawL:0.06, foreR:-0.70, foreL:-0.02, torsoY:0.55, headZ:0.03, recoil:0.9,  draw:1.0,  mount:[0,-0.26,0.27] },
    'Cuerpo a cuerpo':{ holdR:[-0.96,0.00], holdL:[-0.85,0.35], yawR:-0.35, yawL:0.00, foreR:-0.61, foreL:-0.60, torsoY:0.10, headZ:0,    recoil:0.4,  draw:0.5,  mount:[0,-0.07,0.11] },
  };
  weaponPose() { return Player.WEAPON_POSES[this.weaponClass] || Player.WEAPON_POSES['Fusil']; }
  setWeaponClass(cls, id) {
    if (cls) this.weaponClass = cls;
    if (id !== undefined) this.weaponId = id;
    const pose = this.weaponPose();
    if (this.weaponMount && this.model?.userData?.parts?.handR) {
      this.weaponMount.position.set(pose.mount[0], pose.mount[1], pose.mount[2]);
    }
    return pose.draw;
  }
  // Pose de sostener/apuntar según clase. aimAmt 0=cadera/lista, 1=mira.
  applyHoldPose(parts, aimAmt, breathe, stride, sprinting) {
    const pose = this.weaponPose();
    const aim = aimAmt;
    const lift = aim * (this.weaponClass === 'Ametralladora' ? 0.30 : 0.20);
    const sway = sprinting ? stride * 0.20 : stride * 0.10;
    const bob = breathe * 0.02 * (1 - aim * 0.75);
    parts.arms[1].rotation.x = pose.holdR[0] - lift - bob - this.recoilKick * 1.15 + (sprinting ? 0.34 + sway : sway * 0.4);
    parts.arms[1].rotation.z = pose.holdR[1] - this.recoilKick * 0.18 - aim * 0.03;
    parts.arms[1].rotation.y = (pose.yawR || 0) - aim * 0.06;
    if (sprinting && this.weaponClass !== 'Pistola') {
      // Corriendo el arma va al pecho/cadera, mano izquierda bracea.
      parts.arms[0].rotation.x = -stride * 0.82 - 0.45;
      parts.arms[0].rotation.z = 0.28;
      parts.arms[0].rotation.y = 0;
      if (parts.foreL) parts.foreL.rotation.x = -0.7;
    } else {
      parts.arms[0].rotation.x = pose.holdL[0] - lift * 0.7 + bob + sway * 0.3;
      parts.arms[0].rotation.z = pose.holdL[1] - aim * (this.weaponClass === 'Pistola' ? 0.02 : 0.08);
      parts.arms[0].rotation.y = (pose.yawL || 0) + aim * 0.05;
      // Al apuntar sube el hombro y el codo compensa: el cañón no se levanta.
      if (parts.foreL) parts.foreL.rotation.x = pose.foreL + lift * 0.55 - aim * 0.08;
    }
    if (parts.foreR) parts.foreR.rotation.x = pose.foreR + lift * 0.8 - aim * 0.10 + this.recoilKick * 0.35;
    if (this.cycleTimer > 0) {
      const cp = 1 - this.cycleTimer / (this.cycleDur || 1);
      const cyc = Math.sin(Math.min(1, Math.max(0, cp)) * Math.PI);
      if (this.weaponClass === 'Escopeta') { // bomba: mano izquierda va y viene
        parts.arms[0].rotation.x += cyc * 0.38;
        if (parts.foreL) parts.foreL.rotation.x += cyc * 0.55;
      } else if (this.weaponClass === 'Francotirador') { // cerrojo con la derecha
        parts.arms[1].rotation.x += cyc * 0.42;
        parts.arms[1].rotation.z -= cyc * 0.28;
        if (parts.foreR) parts.foreR.rotation.x -= cyc * 0.85;
      } else if (this.weaponClass === 'Pistola') { // corredera: sacudida corta
        parts.arms[1].rotation.x += cyc * 0.10;
        if (parts.foreR) parts.foreR.rotation.x -= cyc * 0.22;
      }
    }
    if (aim > 0) {
      const swayT = this.walkTime * 1.35;
      const swayAmp = (this.weaponClass === 'Francotirador' ? 0.016 : 0.010) * aim;
      parts.arms[1].rotation.x += Math.sin(swayT) * swayAmp;
      parts.arms[1].rotation.z += Math.sin(swayT * 0.5) * swayAmp * 0.8;
      parts.arms[0].rotation.x += Math.sin(swayT) * swayAmp * 0.8;
    }
    this.curlFingers(parts);
    parts.torso.rotation.y = pose.torsoY * (sprinting ? 0.45 : 1);
    if (parts.head) {
      parts.head.rotation.z = pose.headZ * aim;
      parts.head.rotation.x = 0.02 - aim * 0.07 + this.recoilKick * 0.10;
      parts.head.rotation.y = -parts.torso.rotation.y * (0.55 + aim * 0.4);
    }
  }
  // Sin arma: brazos relajados a los lados, balanceo natural al caminar y
  // braceo con codos doblados al correr. Nada de agarrar aire.
  applyUnarmedPose(parts, breathe, stride, sprinting, moving) {
    const swing = moving ? stride : 0;
    const amp = sprinting ? 0.85 : 0.5;
    parts.arms[1].rotation.x = (moving ? swing * amp : breathe * 0.03) - (sprinting ? 0.25 : 0.06);
    parts.arms[0].rotation.x = (moving ? -swing * amp : -breathe * 0.03) - (sprinting ? 0.25 : 0.06);
    parts.arms[1].rotation.z = -0.14;
    parts.arms[0].rotation.z = 0.14;
    parts.arms[1].rotation.y = 0;
    parts.arms[0].rotation.y = 0;
    if (parts.foreR) parts.foreR.rotation.x = sprinting ? -1.05 : -0.28;
    if (parts.foreL) parts.foreL.rotation.x = sprinting ? -1.05 : -0.28;
    parts.torso.rotation.y = moving ? swing * (sprinting ? 0.16 : 0.09) : breathe * 0.02;
    if (parts.head) {
      parts.head.rotation.z = 0;
      parts.head.rotation.x = sprinting ? 0.06 : 0.02;
      parts.head.rotation.y = -parts.torso.rotation.y * 0.6;
    }
    this.relaxFingers(parts, sprinting ? 0.45 : 0.12);
  }
  // Guardia de puños (apuntar/disparar sin arma: gesto natural, sin arma invisible)
  applyFistGuard(parts) {
    parts.arms[1].rotation.set(-1.35, -0.15, -0.35);
    parts.arms[0].rotation.set(-1.35, 0.15, 0.35);
    if (parts.foreR) parts.foreR.rotation.x = -0.85;
    if (parts.foreL) parts.foreL.rotation.x = -0.85;
    parts.torso.rotation.y = 0.28;
    if (parts.head) { parts.head.rotation.y = -0.16; parts.head.rotation.x = 0.05; parts.head.rotation.z = 0; }
    this.relaxFingers(parts, 1);
  }
  // Recarga según clase: pistola cargador+corredera, escopeta cartucho a
  // cartucho+bomba, francotirador cargador+cerrojo, ametralladora caja/cinta,
  // subfusil/fusil cargador+palanca.
  applyReloadPose(parts, r, moving) {
    const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    const seg = (a, b) => ease((r - a) / (b - a));
    const pulse = (a, b) => Math.sin(Math.min(1, Math.max(0, (r - a) / (b - a))) * Math.PI);
    const pose = this.weaponPose();
    const down = seg(0, 0.16) - seg(0.86, 1);
    let armLx, armLz, foreL, armRx = pose.holdR[0] + down * 0.42, foreR = pose.foreR - 0.35 * down;
    switch (this.weaponClass) {
      case 'Pistola': {
        const mag = seg(0.14, 0.38) - seg(0.42, 0.62);
        const rack = pulse(0.70, 0.94);
        armLx = pose.holdL[0] + down * 0.25 - mag * 0.85 + rack * 0.55;
        armLz = 0.30 - mag * 0.22;
        foreL = -0.25 - 0.95 * mag + 0.75 * rack;
        armRx += rack * 0.12; foreR -= rack * 0.2;
        break;
      }
      case 'Escopeta': {
        // Cartucho a cartucho: la mano izquierda va y viene bajo el receptor.
        const shells = Math.abs(Math.sin(Math.min(1, Math.max(0, (r - 0.12) / 0.58)) * Math.PI * 3));
        const pump = pulse(0.78, 0.98);
        armLx = pose.holdL[0] + down * 0.35 - shells * 0.62 + pump * 0.30;
        armLz = 0.36 - shells * 0.18;
        foreL = -0.15 - 0.85 * shells + 0.55 * pump;
        armRx += pump * 0.18;
        break;
      }
      case 'Francotirador': {
        const mag = seg(0.12, 0.36) - seg(0.40, 0.60);
        const bolt = pulse(0.66, 0.96);
        armLx = pose.holdL[0] + down * 0.2 - mag * 0.7;
        armLz = 0.30 - mag * 0.15;
        foreL = pose.foreL - 0.7 * mag;
        // La derecha suelta la empuñadura y trabaja el cerrojo.
        armRx += bolt * 0.55; foreR = pose.foreR - 1.05 * bolt;
        parts.arms[1].rotation.z = pose.holdR[1] - bolt * 0.35;
        break;
      }
      case 'Ametralladora': {
        const box_ = seg(0.12, 0.42) - seg(0.48, 0.78);
        const cover = pulse(0.78, 0.97);
        armLx = pose.holdL[0] + down * 0.45 - box_ * 0.55 + cover * 0.65;
        armLz = 0.42 - box_ * 0.25;
        foreL = -0.3 - 0.8 * box_ + 0.6 * cover;
        armRx += down * 0.25; foreR -= 0.3 * down;
        break;
      }
      default: { // Fusil y Subfusil
        const mag = seg(0.16, 0.42) - seg(0.46, 0.68);
        const slap = pulse(0.68, 0.82);
        const rack = pulse(0.82, 0.97);
        armLx = pose.holdL[0] + down * 0.3 - mag * 0.78 + slap * 0.5 - rack * 0.3;
        armLz = 0.34 - mag * 0.3;
        foreL = -0.3 - 0.9 * mag + 0.55 * slap;
        armRx += slap * 0.08;
      }
    }
    parts.arms[1].rotation.x = armRx;
    if (this.weaponClass !== 'Francotirador') parts.arms[1].rotation.z = pose.holdR[1] - down * 0.16;
    parts.arms[1].rotation.y = pose.yawR || 0;
    parts.arms[0].rotation.x = armLx;
    parts.arms[0].rotation.z = armLz;
    parts.arms[0].rotation.y = pose.yawL || 0;
    this.curlFingers(parts);
    if (parts.foreR) parts.foreR.rotation.x = foreR;
    if (parts.foreL) parts.foreL.rotation.x = foreL;
    parts.torso.rotation.x = 0.08 * down;
    parts.torso.rotation.y = pose.torsoY * 0.6;
    if (parts.head) { parts.head.rotation.x = 0.14 * down; parts.head.rotation.z = 0; }
    if (moving) {
      const stride = Math.sin(this.walkTime);
      parts.legs[0].rotation.x = stride * 0.35;
      parts.legs[1].rotation.x = -stride * 0.35;
    }
    this.model.position.y = moving ? Math.abs(Math.sin(this.walkTime)) * 0.02 : 0;
  }

  curlFingers(parts) {
    const grip = { 'Pistola': [1, 0.95], 'Ametralladora': [1, 0.8], 'Francotirador': [0.95, 0.55] }[this.weaponClass] || [1, 0.85];
    [[parts.handR, grip[0]], [parts.handL, grip[1]]].forEach(([hand, c]) => {
      if (!hand?.userData?.fingers) return;
      hand.userData.fingers.forEach(([a, b], i) => {
        const v = 1 + 0.06 * (i - 1.5);
        a.rotation.x = -(0.10 + c * 1.15) * v;
        b.rotation.x = -(0.10 + c * 1.25) * v;
      });
      if (hand.userData.thumb) hand.userData.thumb.rotation.x = -0.35 - c * 0.5;
    });
  }
  // Piezas reales del arma: corredera, bomba, cerrojo, palanca, cargador,
  // cinta y casquillo expulsado, sincronizadas con disparo y recarga.
  animateWeaponParts() {
    const parts = this.weaponParts; if (!parts) return;
    const box = this.weaponBox || { L: 0.5, H: 0.15, W: 0.06 };
    const cycP = this.cycleTimer > 0 ? 1 - this.cycleTimer / (this.cycleDur || 1) : 0;
    const cyc = Math.sin(Math.min(1, Math.max(0, cycP)) * Math.PI);
    const kick = Math.min(1, this.recoilKick * 2.2);
    const r = this.reloadProgress;
    const seg = (a, b) => { const x = Math.min(1, Math.max(0, (r - a) / (b - a))); return x * x * (3 - 2 * x); };
    const set = (o, dx, dy, dz, rz = 0) => { if (!o) return; const b = o.userData.base; if (box.axisX) o.position.set(b.x + dz, b.y + dy, b.z - dx); else o.position.set(b.x + dx, b.y + dy, b.z + dz); if (rz) o.rotation.z = rz; };
    // Corredera/palanca retroceden al disparar y al montar en recarga
    const rack = r > 0 ? Math.sin(Math.min(1, Math.max(0, (r - 0.78) / 0.18)) * Math.PI) : 0;
    set(parts.slide, 0, 0, -box.L * 0.09 * Math.max(kick, rack));
    // Minigun (solo prueba): los cañones giran al disparar y frenan al soltar
    if (parts.slide && typeof location !== 'undefined' && location.hostname.includes('dead-horizon-web-test')
        && /minigun/i.test(String(this.weaponId || ''))) {
      const now = performance.now();
      const dt = Math.min(0.05, (now - (this._spinT || now)) / 1000); this._spinT = now;
      this._spinV = (this._spinV || 0) + ((kick > 0.05 ? 42 : 0) - (this._spinV || 0)) * Math.min(1, dt * 6);
      parts.slide.rotation.x = (parts.slide.rotation.x || 0) + this._spinV * dt;
    }
    set(parts.charge, 0, 0, -box.L * 0.07 * Math.max(kick * 0.8, rack));
    // Bomba de escopeta tras el disparo y al final de recargar
    const pumpAmt = this.weaponClass === 'Escopeta' ? Math.max(cyc, r > 0 ? Math.sin(Math.min(1, Math.max(0, (r - 0.8) / 0.18)) * Math.PI) : 0) : 0;
    set(parts.pump, 0, 0, -box.L * 0.11 * pumpAmt);
    // Cerrojo: sube, retrocede y vuelve
    if (parts.bolt) {
      const boltAmt = Math.max(cyc, r > 0 ? Math.sin(Math.min(1, Math.max(0, (r - 0.66) / 0.3)) * Math.PI) : 0);
      set(parts.bolt, box.W * 0.1 * boltAmt, box.H * 0.08 * boltAmt, -box.L * 0.1 * boltAmt, -0.7 * boltAmt);
    }
    // Cargador sale y entra en la recarga (no escopeta)
    if (parts.magazine) {
      const magOut = r > 0 ? seg(0.14, 0.4) - seg(0.46, 0.7) : 0;
      set(parts.magazine, 0, -box.H * 0.85 * magOut, -box.L * 0.02 * magOut);
      parts.magazine.visible = magOut < 0.92;
    }
    // Cinta de ametralladora avanza al disparar y se recoloca al recargar
    if (parts.belt) {
      const feed = kick * 0.5 + (r > 0 ? Math.sin(Math.min(1, Math.max(0, (r - 0.5) / 0.35)) * Math.PI) * 0.6 : 0);
      set(parts.belt, -box.W * 0.12 * feed, -box.H * 0.1 * feed, box.L * 0.03 * feed);
    }
    if (parts.drum) { parts.drum.rotation.x = (parts.drum.userData.baseRotX || 0) + kick * 1.05 + (r > 0 ? Math.sin(Math.min(1, r) * Math.PI) * 0.9 : 0); }
    // Casquillo expulsado con arco y giro
    if (parts.shell) {
      const sp = this.cycleTimer > 0 ? cycP : (kick > 0.25 ? 1 - kick : 1);
      if (sp < 0.85 && (this.cycleTimer > 0 || kick > 0.25)) {
        parts.shell.visible = true;
        const b = parts.shell.userData.base;
        if (box.axisX) parts.shell.position.set(b.x - box.L * 0.05 * sp, b.y + box.H * (1.1 * sp - 1.7 * sp * sp), b.z + box.W * 1.6 * sp); else parts.shell.position.set(b.x + box.W * 1.6 * sp, b.y + box.H * (1.1 * sp - 1.7 * sp * sp), b.z - box.L * 0.05 * sp);
        parts.shell.rotation.set(sp * 9, 0, sp * 6);
      } else parts.shell.visible = false;
    }
  }
  triggerRecoil(amount = 0.22) {
    if (this.unarmed) return; // sin arma no hay retroceso ni ciclo
    amount *= this.weaponPose().recoil;
    const cyc = { 'Escopeta': 0.5, 'Francotirador': 0.85, 'Pistola': 0.22 }[this.weaponClass];
    if (cyc) { this.cycleDur = cyc; this.cycleTimer = cyc; }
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
    this._physT=(this._physT||0)+dt; const _by=this.model.position.y; this.model.position.copy(this.position); this.model.position.y+=_by; this.model.rotation.y=this.group.rotation.y; updateV7Physics(this.model,dt,this._physT); this.model.position.set(0,_by,0); this.model.rotation.y=0;
    this.animateWeaponParts();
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
    this.cycleTimer = Math.max(0, this.cycleTimer - dt);

    // Estado en el aire (salto / caída): con arma la sostiene, sin arma
    // brazos de equilibrio con manos abiertas.
    if (!this.grounded) {
      parts.legs[0].rotation.x = 0.42;
      parts.legs[1].rotation.x = 0.25;
      if (this.unarmed) {
        const flail = Math.sin(this.walkTime * 2.2) * 0.25;
        parts.arms[0].rotation.set(-0.9 + flail, 0, 0.55);
        parts.arms[1].rotation.set(-0.9 - flail, 0, -0.55);
        if (parts.foreL) parts.foreL.rotation.x = -0.35;
        if (parts.foreR) parts.foreR.rotation.x = -0.35;
        this.relaxFingers(parts, 0.08);
      } else {
        parts.arms[0].rotation.x = -0.8;
        parts.arms[0].rotation.z = 0.35;
        parts.arms[1].rotation.x = -1.1 - this.recoilKick;
        parts.arms[1].rotation.z = -0.2;
        this.curlFingers(parts);
      }
      parts.torso.rotation.x = 0.08;
      return;
    }

    const smoothRate = Math.min(1, dt * 11);
    if(this.driving){parts.torso.rotation.x=0.08;parts.arms[1].rotation.set(-1.05,0,-0.45);parts.arms[0].rotation.set(-1.05,0,0.45);if(parts.foreR)parts.foreR.rotation.x=-0.35;if(parts.foreL)parts.foreL.rotation.x=-0.35;parts.legs[0].rotation.x=0.85;parts.legs[1].rotation.x=0.85;this.relaxFingers(parts,0.75);return;}
    if(this.inWater){const sw=Math.sin(this.walkTime*1.7);parts.torso.rotation.x=0.55;parts.arms[1].rotation.x=-2.4+sw*1.5;parts.arms[0].rotation.x=-2.4-sw*1.5;parts.legs[0].rotation.x=sw*0.65;parts.legs[1].rotation.x=-sw*0.65;this.model.position.y=Math.sin(this.walkTime*1.7)*0.05;if(this.unarmed)this.relaxFingers(parts,0.15);else this.curlFingers(parts);return;}
    if(this.poseAction(parts,dt)) return;


    // ========================================================
    // ANIMACIÓN DE COMBATE Y ATAQUE (Animaciones marciales diferenciadas)
    // ========================================================
    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
      const progress = 1 - (this.attackAnimTimer / (this.attackAnimDuration || 1));
      const swing = Math.sin(progress * Math.PI);
      const isFemale = parts.gender === 'female_student';
      if (this.unarmed) this.relaxFingers(parts, 1); else this.curlFingers(parts);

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
      if (parts.foreR) parts.foreR.rotation.x = -1.15;
      if (parts.foreL) parts.foreL.rotation.x = -1.15;
      parts.torso.rotation.x += (0.12 - parts.torso.rotation.x) * smoothRate;
      if (this.unarmed) this.relaxFingers(parts, 1); else this.curlFingers(parts);
      return;
    }

    if(this.pickupAnimTimer>0||this.grabAnimTimer>0){const t=Math.max(this.pickupAnimTimer,this.grabAnimTimer);this.pickupAnimTimer=Math.max(0,this.pickupAnimTimer-dt);this.grabAnimTimer=Math.max(0,this.grabAnimTimer-dt);const k=Math.sin(Math.min(1,t/0.6)*Math.PI);parts.torso.rotation.x=k*0.55;parts.arms[1].rotation.x=-0.4-k*0.9;parts.arms[0].rotation.x=-0.3-k*0.5;if(parts.head)parts.head.rotation.x=k*0.3;return;}
    if(this.aiming && !this.unarmed){this.applyHoldPose(parts,1,Math.sin(this.walkTime*0.85),moving?Math.sin(this.walkTime):0,false);
      if(moving){const stride=Math.sin(this.walkTime);parts.legs[0].rotation.x=stride*0.38;parts.legs[1].rotation.x=-stride*0.38;this.model.position.y=Math.abs(Math.sin(this.walkTime))*0.016;}
      return;}
    if (this.reloadProgress > 0 && this.reloadProgress < 1 && !this.unarmed) { this.applyReloadPose(parts, this.reloadProgress, moving); return; }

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

      if (this.unarmed) {
        this.applyUnarmedPose(parts, breathe, 0, false, false);
        if (this.crouching) { // agachado sin arma: manos bajas al frente, listas para apoyarse
          parts.arms[1].rotation.x = -0.55; parts.arms[0].rotation.x = -0.55;
          if (parts.foreR) parts.foreR.rotation.x = -0.45;
          if (parts.foreL) parts.foreL.rotation.x = -0.45;
        }
      } else this.applyHoldPose(parts, 0, breathe, 0, false);

      this.model.position.y = Math.sin(this.walkTime * 0.85) * 0.012;

    } else if (sprinting) {
      // === ANIMACIÓN SPRINT / CORRER: Zancada atlética, torso inclinado y braceo enérgico ===
      const stride = Math.sin(this.walkTime);

      // Piernas: flexión pronunciada de rodillas y zancada amplia
      parts.legs[0].rotation.x = stride * 0.88;
      parts.legs[1].rotation.x = -stride * 0.88;
      if (typeof location !== 'undefined' && location.hostname.includes('dead-horizon-web-test')) {
        // Rodillas que flexionan al recoger la pierna (sin patinar ni flotar)
        const bendL = Math.max(0, -stride), bendR = Math.max(0, stride);
        if (parts.calfL) parts.calfL.rotation.x = 0.15 + bendL * 1.25;
        if (parts.calfR) parts.calfR.rotation.x = 0.15 + bendR * 1.25;
      }
      parts.legs[0].rotation.z = 0.02;
      parts.legs[1].rotation.z = -0.02;

      // Torso inclinado atléticamente hacia adelante al esprintar
      parts.torso.rotation.x += (0.16 - parts.torso.rotation.x) * smoothRate;
      parts.torso.rotation.z = Math.sin(this.walkTime * 0.5) * 0.04;

      if (this.unarmed) this.applyUnarmedPose(parts, 0, stride, true, true);
      else this.applyHoldPose(parts, 0, 0, stride, true);

      // Rebote vertical rítmico del cuerpo al correr
      this.model.position.y = Math.abs(Math.sin(this.walkTime)) * 0.048;

    } else {
      // === ANIMACIÓN WALK / CAMINATA: Paso táctico suave con arma lista ===
      const stride = Math.sin(this.walkTime);

      // Zancada fluida de piernas
      parts.legs[0].rotation.x = stride * 0.52;
      parts.legs[1].rotation.x = -stride * 0.52;
      if (typeof location !== 'undefined' && location.hostname.includes('dead-horizon-web-test')) {
        const bendL = Math.max(0, -stride), bendR = Math.max(0, stride);
        if (parts.calfL) parts.calfL.rotation.x = 0.08 + bendL * 0.85;
        if (parts.calfR) parts.calfR.rotation.x = 0.08 + bendR * 0.85;
      }
      parts.legs[0].rotation.z = 0.02;
      parts.legs[1].rotation.z = -0.02;

      // Ligero balanceo de hombros y torso
      parts.torso.rotation.x += (0.05 - parts.torso.rotation.x) * smoothRate;
      parts.torso.rotation.z = Math.sin(this.walkTime * 0.5) * 0.025;

      if (this.unarmed) this.applyUnarmedPose(parts, 0, stride, false, true);
      else this.applyHoldPose(parts, 0, 0, stride, false);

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
