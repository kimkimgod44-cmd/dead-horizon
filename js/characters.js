import * as THREE from 'three';
import { ZOMBIE_TYPES } from './config.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...extra });

// Textura procedural para músculos / piel realista
function createSkinTexture(baseHex, shadeHex) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = shadeHex;
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Textura procedural para piel podrida y carne putrefacta de zombi
function createZombieSkinTexture(baseHex) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  // Manchas de sangre seca y venas necrosadas
  ctx.fillStyle = 'rgba(110, 20, 15, 0.45)';
  for (let i = 0; i < 28; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Venas oscuras
  ctx.strokeStyle = 'rgba(25, 35, 20, 0.6)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * 128, Math.random() * 128);
    ctx.lineTo(Math.random() * 128, Math.random() * 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSurvivor(colors = {}) {
  const gender = colors.gender || 'male_athletic';
  const group = new THREE.Group();

  const skinColor = colors.skin || '#e0a986';
  const hairColor = colors.hairColor || '#241a14';
  const shirtColor = colors.shirt || '#c42b2b';
  const pantsColor = colors.pants || '#b82424';
  const accentColor = colors.accent || '#ffffff';

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.58,
    metalness: 0.02
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.88,
    metalness: 0.02
  });
  const shirtMat = mat(shirtColor, { roughness: 0.85 });
  const pantsMat = mat(pantsColor, { roughness: 0.85 });
  const accentMat = mat(accentColor, { roughness: 0.5, metalness: 0.1 });
  const darkMat = mat('#121512', { roughness: 0.75 });
  const sockMat = mat('#f2f4ec', { roughness: 0.85 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#16110e' });

  let torso, head, hair;
  const arms = [];
  const legs = [];
  let pack = null;

  if (gender === 'female_student') {
    // ========================================================
    // MODELO FEMENINO ANIME: AOI (Camiseta amarilla, falda plisada verde, calcetas altas)
    // Exacta a la imagen de referencia (Chica anime castaña)
    // ========================================================
    torso = new THREE.Group();

    // Pecho y busto femenino con camiseta amarilla ceñida
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.38, 14), shirtMat);
    chest.position.y = 1.25;
    chest.castShadow = true;
    torso.add(chest);

    // Busto estilizado anime
    const bustGroup = new THREE.Group();
    bustGroup.position.set(0, 1.28, 0.11);
    const bustL = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), shirtMat);
    bustL.position.set(-0.075, 0, 0);
    bustL.scale.set(1, 0.9, 1.15);
    bustGroup.add(bustL);

    const bustR = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), shirtMat);
    bustR.position.set(0.075, 0, 0);
    bustR.scale.set(1, 0.9, 1.15);
    bustGroup.add(bustR);
    torso.add(bustGroup);

    // Cintura estrecha y caderas
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 12), shirtMat);
    waist.position.y = 1.02;
    waist.castShadow = true;
    torso.add(waist);

    // Falda verde plisada con vuelo escolar
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.33, 0.32, 16), pantsMat);
    skirt.position.y = 0.86;
    skirt.castShadow = true;
    torso.add(skirt);
    group.add(torso);

    // Cabeza anime esculpida
    head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), skinMat);
    head.position.y = 1.62;
    head.scale.set(0.92, 1.05, 0.94);
    head.castShadow = true;
    group.add(head);

    // Ojos anime castaños oscuros
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.055), eyeMat);
      eye.position.set(s * 0.065, 1.62, 0.175);
      head.add(eye);
    }

    // Cabello largo castaño oscuro con flequillo y melena hasta la cintura
    hair = new THREE.Group();
    const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat);
    hairBase.position.set(0, 1.64, -0.01);
    hair.add(hairBase);

    // Melena larga por la espalda
    const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 0.72, 12), hairMat);
    hairBack.position.set(0, 1.30, -0.12);
    hairBack.rotation.x = 0.12;
    hair.add(hairBack);

    // Mechones laterales anime que caen al frente
    for (const s of [-1, 1]) {
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 0.48, 8), hairMat);
      strand.position.set(s * 0.16, 1.44, 0.09);
      hair.add(strand);
    }
    group.add(hair);

    // Brazos esbeltos con mangas amarillas y piel
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.24, 1.38, 0);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.22, 10), shirtMat);
      sleeve.position.y = -0.11;
      sleeve.castShadow = true;
      pivot.add(sleeve);
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.38, 10), skinMat);
      forearm.position.y = -0.38;
      forearm.castShadow = true;
      pivot.add(forearm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
      hand.position.y = -0.58;
      pivot.add(hand);
      group.add(pivot);
      arms.push(pivot);
    }

    // Piernas con calcetas altas blancas hasta la rodilla y mocasines azules
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.11, 0.76, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.065, 0.34, 10), skinMat);
      thigh.position.y = -0.17;
      thigh.castShadow = true;
      pivot.add(thigh);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.44, 10), sockMat);
      shin.position.y = -0.52;
      shin.castShadow = true;
      pivot.add(shin);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.25), mat('#24335c'));
      shoe.position.set(0, -0.74, 0.04);
      shoe.castShadow = true;
      pivot.add(shoe);
      group.add(pivot);
      legs.push(pivot);
    }

  } else {
    // ========================================================
    // MODELO MASCULINO LUCHADOR ANIME: REN (Físico atlético en V, abdomen marcado, vendas de boxeo)
    // Exacto a la imagen de referencia (Luchador de boxeo anime)
    // ========================================================
    torso = new THREE.Group();

    // Espalda ancha en V y pectorales marcados
    const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.23, 0.44, 14), skinMat);
    upperTorso.position.y = 1.34;
    upperTorso.castShadow = true;
    torso.add(upperTorso);

    // Pectorales esculpidos con suspensión física
    const pecsGroup = new THREE.Group();
    pecsGroup.position.set(0, 1.42, 0.17);
    for (const s of [-1, 1]) {
      const pec = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.08), skinMat);
      pec.position.set(s * 0.095, 0, 0);
      pec.rotation.z = s * -0.08;
      pecsGroup.add(pec);
    }
    torso.add(pecsGroup); if (false) {
    }

    // Abdomen definido de 6 paquetes (Six-pack)
    const abs = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.20, 0.32, 12), skinMat);
    abs.position.y = 1.02;
    abs.castShadow = true;
    torso.add(abs);

    for (let r = 0; r < 3; r++) {
      for (const s of [-1, 1]) {
        const ab = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.07, 0.04), skinMat);
        ab.position.set(s * 0.05, 1.14 - r * 0.08, 0.175);
        torso.add(ab);
      }
    }

    // Shorts rojos de boxeo con cordón blanco y elástico
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.34, 14), pantsMat);
    shorts.position.y = 0.81;
    shorts.castShadow = true;
    torso.add(shorts);

    // Franjas laterales blancas características de los shorts de boxeo
    for (const s of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.30, 0.14), accentMat);
      stripe.position.set(s * 0.24, 0.81, 0);
      torso.add(stripe);
    }
    // Cordón blanco en la cintura
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), accentMat);
    cord.position.set(0, 0.94, 0.22);
    torso.add(cord);

    group.add(torso);

    // Cabeza anime masculina definida
    head = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 14), skinMat);
    head.position.y = 1.68;
    head.castShadow = true;
    group.add(head);

    // Ojos anime
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.038), eyeMat);
      eye.position.set(s * 0.07, 1.68, 0.195);
      head.add(eye);
    }

    // Cabello anime alborotado con puntas marcadas (como en la foto)
    hair = new THREE.Group();
    const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hairBase.position.y = 1.71;
    hair.add(hairBase);
    for (let i = 0; i < 9; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.16, 6), hairMat);
      const ang = (i / 9) * Math.PI * 2;
      spike.position.set(Math.cos(ang) * 0.19, 1.83, Math.sin(ang) * 0.19);
      spike.rotation.set(Math.sin(ang) * 0.45, 0, -Math.cos(ang) * 0.45);
      hair.add(spike);
    }
    group.add(hair);

    // Brazos musculosos con deltoides, bíceps y vendas de boxeo blancas en los puños
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.35, 1.48, 0);

      // Deltoides
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), skinMat);
      pivot.add(shoulder);

      // Bíceps
      const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.075, 0.34, 12), skinMat);
      bicep.position.y = -0.18;
      bicep.castShadow = true;
      pivot.add(bicep);

      // Antebrazo
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.32, 12), skinMat);
      forearm.position.y = -0.46;
      forearm.castShadow = true;
      pivot.add(forearm);

      // Vendas de boxeo blancas en muñecas y manos (como en la foto)
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.22, 12), accentMat);
      wrap.position.y = -0.58;
      wrap.castShadow = true;
      pivot.add(wrap);

      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.13, 0.12), accentMat);
      fist.position.y = -0.70;
      fist.castShadow = true;
      pivot.add(fist);

      group.add(pivot);
      arms.push(pivot);
    }

    // Piernas musculosas atléticas, calcetines negros altos y tenis de entrenamiento
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.14, 0.74, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.086, 0.38, 12), skinMat);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      pivot.add(thigh);

      // Calcetas deportivas negras altas
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.068, 0.42, 12), darkMat);
      calf.position.y = -0.52;
      calf.castShadow = true;
      pivot.add(calf);

      // Tenis negros
      const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.12, 0.33), darkMat);
      sneaker.position.set(0, -0.74, 0.06);
      sneaker.castShadow = true;
      pivot.add(sneaker);

      group.add(pivot);
      legs.push(pivot);
    }
  }

  group.userData.parts = { torso, head, hair, arms, legs, pack, pecs: typeof pecsGroup !== 'undefined' ? pecsGroup : null, gender: 'male_athletic' };
  return group;
}

export function setSurvivorColors(character, colors) {
  const parts = character.userData.parts;
  if (!parts) return;
  if (colors.shirt && parts.torso) {
    parts.torso.traverse((child) => {
      if (child.isMesh && child.material && child.material.color) {
        child.material.color.set(colors.shirt);
      }
    });
  }
}

// ========================================================
// ZOMBIES REALISTAS (Heridas, ojos infectados, mandíbula abierta, sangre)
// ========================================================
export function createZombie(type = 'walker') {
  const config = ZOMBIE_TYPES[type] || ZOMBIE_TYPES.walker;
  const group = new THREE.Group();
  group.scale.setScalar(config.scale);

  const skinTexture = createZombieSkinTexture(config.skin);
  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skin,
    map: skinTexture,
    roughness: 0.92,
    metalness: 0.08
  });

  const clothMat = new THREE.MeshStandardMaterial({
    color: config.cloth,
    roughness: 0.96,
    metalness: 0.02
  });

  const bloodMat = new THREE.MeshStandardMaterial({
    color: '#5c120e',
    roughness: 0.45,
    metalness: 0.15
  });

  const infectedEyeMat = new THREE.MeshBasicMaterial({
    color: config.eye || '#ff3b1f'
  });

  const lean = type === 'runner' ? 0.85 : 1;
  const broad = type === 'brute' ? 1.34 : 1;

  // Torso descompuesto con ropa desgarrada
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26 * broad, 0.60, 6, 10), clothMat);
  torso.position.y = 1.08;
  torso.scale.x = lean;
  torso.rotation.z = (Math.random() - 0.5) * 0.18;
  torso.castShadow = true;
  torso.name = 'torso';
  torso.userData.zone = 'torso';
  group.add(torso);

  // Costillas / herida expuesta sangrante en el pecho
  const wound = new THREE.Mesh(new THREE.BoxGeometry(0.18 * broad, 0.22, 0.06), bloodMat);
  wound.position.set(0.04, 1.14, 0.24);
  wound.rotation.z = -0.15;
  group.add(wound);

  // Cabeza con mandíbula desarticulada y ojos brillantes de infección
  const head = new THREE.Mesh(new THREE.SphereGeometry(type === 'screamer' ? 0.235 : 0.21, 12, 10), skinMat);
  head.position.set(0, 1.63, 0.02);
  head.rotation.z = (Math.random() - 0.5) * 0.25;
  head.castShadow = true;
  head.name = 'head';
  head.userData.isHead = true;
  group.add(head);

  // Ojos infectados brillantes
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), infectedEyeMat);
    eye.position.set(s * 0.072, 1.65, 0.185);
    group.add(eye);
  }

  // Mandíbula desencajada / boca ensangrentada
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.12), bloodMat);
  jaw.position.set(0, 1.50, 0.12);
  jaw.rotation.x = 0.25;
  group.add(jaw);

  // Brazos cadavéricos con manos ensangrentadas y garras
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.32 * broad, 1.38, 0);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.054, 0.54, 8), clothMat);
    arm.position.y = -0.27;
    arm.rotation.z = (Math.random() - 0.5) * 0.15;
    arm.castShadow = true;
    pivot.add(arm);

    // Mano zombi sangrienta
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.11), bloodMat);
    claw.position.y = -0.58;
    claw.castShadow = true;
    pivot.add(claw);

    group.add(pivot);
    arms.push(pivot);
  }

  // Piernas con pantalones rotos y paso claudicante
  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.13 * broad, 0.76, 0);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.076, 0.74, 8), clothMat);
    leg.position.y = -0.37;
    leg.castShadow = true;
    pivot.add(leg);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.28), bloodMat);
    foot.position.set(0, -0.76, 0.05);
    foot.castShadow = true;
    pivot.add(foot);

    group.add(pivot);
    legs.push(pivot);
  }

  group.userData.parts = { torso, head, arms, legs };
  return group;
}
