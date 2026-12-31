/**
 * ALUMON — Visual Effects Module (js/effects.js)
 *
 * Landing page (`body[data-page="landing"]`):
 *   - Original Three.js 0.160.0 3D meadow, twin discovery gates, fireflies,
 *     and an original running & waving leaf-sprout explorer creature.
 *   - GSAP 3.12.5 + ScrollTrigger subtle section reveals.
 *   - Lenis 1.1.13 smooth scrolling.
 *
 * Inner pages (excluding calm `admin`):
 *   - Lightweight ambient meadow route canvas.
 *   - Delegated holographic foil tilt on `.alumni-card`.
 *
 * Accessibility & resilience:
 *   - Strictly respects `prefers-reduced-motion: reduce`.
 *   - Pauses rendering when tab is hidden or hero is scrolled off-screen.
 *   - Never crashes if any CDN library fails to load.
 */

import { isLibraryAvailable, showNotice } from "./utils.js";

const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

function prefersReducedMotion() {
  return typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isTwilight() {
  return document.documentElement.getAttribute("data-theme") === "twilight";
}

/* --------------------------------------------------------------------------
 * Delegated Holographic Foil Tilt (.alumni-card)
 * -------------------------------------------------------------------------- */

export function initCardFoilTilt(page) {
  if (page === "admin" || prefersReducedMotion()) return;

  let activeCard = null;

  document.addEventListener("pointermove", (event) => {
    const card = event.target.closest(".alumni-card");
    if (activeCard && activeCard !== card) {
      activeCard.style.transform = "";
      activeCard = null;
    }
    if (!card || card.classList.contains("alumni-card--skeleton")) return;

    const rect = card.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    card.style.setProperty("--bx", `${x * 100}%`);
    card.style.setProperty("--by", `${y * 100}%`);
    card.style.transform = `perspective(800px) rotateX(${(0.5 - y) * 10}deg) rotateY(${(x - 0.5) * 10}deg) translateY(-4px)`;
    activeCard = card;
  });

  document.addEventListener("pointerleave", () => {
    if (activeCard) {
      activeCard.style.transform = "";
      activeCard = null;
    }
  });
}

/* --------------------------------------------------------------------------
 * Lightweight 2D Meadow Canvas (fallback for landing & ambient inner backdrop)
 * -------------------------------------------------------------------------- */

function initAmbientCanvas() {
  if (prefersReducedMotion()) return;
  if (document.getElementById("alumon-world-canvas")) return;

  const canvas = document.createElement("canvas");
  canvas.id = "alumon-world-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const root = document.documentElement;
  let width = 0;
  let height = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let mouseX = 0.5;
  let time = 0;
  let rafId = null;

  const blades = [];
  const sparkles = [];
  const clouds = [];

  const getVar = (name) => getComputedStyle(root).getPropertyValue(name).trim();

  function setupScene() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    blades.length = 0;
    const bladeCount = Math.min(180, Math.floor(width / 8));
    for (let i = 0; i < bladeCount; i += 1) {
      blades.push({
        x: (i / bladeCount) * width + (Math.random() - 0.5) * 14,
        h: 42 + Math.random() * 80,
        w: 4 + Math.random() * 4.5,
        phase: Math.random() * Math.PI * 2,
        speed: 1.0 + Math.random() * 0.85,
        alpha: 0.65 + Math.random() * 0.35
      });
    }

    sparkles.length = 0;
    for (let i = 0; i < 28; i += 1) {
      sparkles.push({
        x: Math.random() * width,
        y: Math.random() * height * 0.9,
        r: 1.4 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -0.18 - Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2
      });
    }

    clouds.length = 0;
    for (let i = 0; i < 5; i += 1) {
      clouds.push({
        x: Math.random() * width,
        y: 40 + Math.random() * (height * 0.32),
        w: 90 + Math.random() * 80,
        h: 28 + Math.random() * 16,
        speed: 0.14 + Math.random() * 0.16
      });
    }
  }

  function drawHill(baseY, amp, freq, shift, color) {
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 24) {
      const y =
        baseY +
        Math.sin(x * freq + shift) * amp +
        Math.cos(x * freq * 0.4 - shift) * (amp * 0.45);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawFrame() {
    if (document.hidden) {
      rafId = null;
      return;
    }

    time += 0.016;

    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, getVar("--world-sky-top"));
    sky.addColorStop(0.58, getVar("--world-sky-mid"));
    sky.addColorStop(1, getVar("--world-sky-horizon"));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = getVar("--world-cloud");
    const night = getVar("--world-is-night") === "1";
    for (const c of clouds) {
      c.x += c.speed;
      if (c.x - c.w > width) c.x = -c.w;
      ctx.globalAlpha = night ? 0.35 : 0.85;
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, c.h, 999);
      ctx.roundRect(c.x + c.w * 0.2, c.y - c.h * 0.45, c.w * 0.52, c.h * 0.9, 999);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const px = (mouseX - 0.5) * 0.5;
    drawHill(height * 0.72, 34, 0.0028, 1.1 + px, getVar("--world-hill-1"));
    drawHill(height * 0.8, 26, 0.0038, 2.6 + px * 1.4, getVar("--world-hill-2"));
    drawHill(height * 0.88, 18, 0.0048, 4.0 + px * 1.8, getVar("--world-hill-3"));

    const cursorX = mouseX * width;
    const gDark = getVar("--world-grass-dark");
    const gMid = getVar("--world-grass-mid");
    const gTip = getVar("--world-grass-tip");
    for (const b of blades) {
      const dist = (b.x - cursorX) / 140;
      const push = Math.abs(dist) < 1.1 ? Math.sign(dist) * (1.1 - Math.abs(dist)) * 24 : 0;
      const sway = Math.sin(time * b.speed + b.phase) * 10 + push;
      const tipX = b.x + sway;
      const tipY = height + 8 - b.h;
      const grad = ctx.createLinearGradient(b.x, height + 8, tipX, tipY);
      grad.addColorStop(0, gDark);
      grad.addColorStop(0.6, gMid);
      grad.addColorStop(1, gTip);
      ctx.beginPath();
      ctx.moveTo(b.x - b.w, height + 8);
      ctx.quadraticCurveTo(b.x + sway * 0.35, height - b.h * 0.5, tipX, tipY);
      ctx.quadraticCurveTo(b.x + sway * 0.35 + b.w * 0.55, height - b.h * 0.42, b.x + b.w, height + 8);
      ctx.closePath();
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const spColor = getVar("--world-sparkle");
    for (const s of sparkles) {
      s.x += s.vx + Math.sin(time + s.phase) * 0.25;
      s.y += s.vy;
      if (s.y < -16) {
        s.y = height + 12;
        s.x = Math.random() * width;
      }
      const pulse = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 2.4 + s.phase));
      const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 5);
      grad.addColorStop(0, spColor);
      grad.addColorStop(1, "transparent");
      ctx.globalAlpha = pulse * 0.8;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    rafId = window.requestAnimationFrame(drawFrame);
  }

  function startLoop() {
    if (rafId === null && !document.hidden) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  }

  window.addEventListener("resize", setupScene);
  window.addEventListener("mousemove", (event) => {
    mouseX = event.clientX / Math.max(window.innerWidth, 1);
  });
  document.addEventListener("visibilitychange", startLoop);

  setupScene();
  startLoop();
}

/* --------------------------------------------------------------------------
 * Three.js 0.160.0 Landing Page 3D Meadow, Gates & Original Creature
 * -------------------------------------------------------------------------- */

async function initLanding3DMeadow() {
  if (prefersReducedMotion()) return;

  let THREE;
  try {
    THREE = await import(THREE_CDN);
  } catch {
    showNotice("3D meadow effects could not load offline — showing lightweight backdrop instead.", "info");
    initAmbientCanvas();
    return;
  }

  const stage = document.createElement("div");
  stage.id = "landing-3d-stage";
  stage.setAttribute("aria-hidden", "true");
  stage.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;overflow:hidden;";
  document.body.prepend(stage);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    stage.remove();
    initAmbientCanvas();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 3.2, 11.5);
  camera.lookAt(0, 1.3, 0);

  // Lights
  const hemiLight = new THREE.HemisphereLight(0xd9f4ff, 0x3b8f48, 1.15);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff6c7, 1.25);
  sunLight.position.set(8, 14, 10);
  scene.add(sunLight);

  // Rolling Meadow Ground
  const groundGeo = new THREE.PlaneGeometry(60, 48, 28, 22);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const wave = Math.sin(x * 0.22) * 0.45 + Math.cos(z * 0.25) * 0.35;
    posAttr.setY(i, wave - 0.6);
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x4dad5b,
    roughness: 0.92,
    flatShading: true
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  scene.add(ground);

  // Helper to build a stylized Discovery Gate
  function buildGate(xPos, zPos, accentColor) {
    const gate = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7, flatShading: true });
    const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.35 });

    const pillarGeo = new THREE.BoxGeometry(0.55, 3.4, 0.55);
    const leftPillar = new THREE.Mesh(pillarGeo, stoneMat);
    leftPillar.position.set(-1.35, 1.2, 0);
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = 1.35;

    const archGeo = new THREE.TorusGeometry(1.35, 0.28, 8, 20, Math.PI);
    const arch = new THREE.Mesh(archGeo, trimMat);
    arch.position.set(0, 2.8, 0);

    const gemGeo = new THREE.OctahedronGeometry(0.32);
    const gem = new THREE.Mesh(
      gemGeo,
      new THREE.MeshStandardMaterial({ color: 0xffcb05, emissive: 0xc98a00, emissiveIntensity: 0.45 })
    );
    gem.position.set(0, 4.15, 0);

    gate.add(leftPillar, rightPillar, arch, gem);
    gate.position.set(xPos, 0, zPos);
    return { gate, gem };
  }

  const leftGate = buildGate(-4.6, -6.5, 0x2a75bb);
  const rightGate = buildGate(4.8, -8.0, 0x8b3dff);
  scene.add(leftGate.gate, rightGate.gate);

  // Original Meadow-Sprout Explorer Creature (100% procedural original design)
  const creature = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, roughness: 0.65 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0x2a75bb, roughness: 0.55 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x22a957, roughness: 0.5, flatShading: true });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1c2333 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 14), bodyMat);
  body.position.y = 0.85;
  body.scale.set(1.0, 1.08, 0.96);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.14, 8, 18), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.45;

  // Cheerful eyes
  const eyeGeo = new THREE.SphereGeometry(0.09, 10, 10);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.24, 1.02, 0.67);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.24;

  // Leaf sprout on head
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.45, 6), leafMat);
  stem.position.set(0, 1.78, 0);
  const leafGeo = new THREE.ConeGeometry(0.22, 0.52, 5);
  const leafA = new THREE.Mesh(leafGeo, leafMat);
  leafA.position.set(-0.22, 2.02, 0);
  leafA.rotation.z = Math.PI / 2.6;
  const leafB = new THREE.Mesh(leafGeo, leafMat);
  leafB.position.set(0.22, 2.02, 0);
  leafB.rotation.z = -Math.PI / 2.6;

  // Waving right arm & steady left arm
  const armGeo = new THREE.CapsuleGeometry(0.14, 0.34, 4, 8);
  const waveArmPivot = new THREE.Group();
  waveArmPivot.position.set(0.68, 0.92, 0.08);
  const rightArm = new THREE.Mesh(armGeo, bodyMat);
  rightArm.position.set(0.16, 0.2, 0);
  waveArmPivot.add(rightArm);

  const leftArm = new THREE.Mesh(armGeo, bodyMat);
  leftArm.position.set(-0.76, 0.8, 0.08);
  leftArm.rotation.z = 0.5;

  // Running feet
  const footGeo = new THREE.SphereGeometry(0.22, 10, 10);
  const footMat = new THREE.MeshStandardMaterial({ color: 0xe3350d, roughness: 0.7 });
  const leftFoot = new THREE.Mesh(footGeo, footMat);
  leftFoot.position.set(-0.28, 0.14, 0);
  const rightFoot = new THREE.Mesh(footGeo, footMat);
  rightFoot.position.set(0.28, 0.14, 0);

  creature.add(body, scarf, leftEye, rightEye, stem, leafA, leafB, waveArmPivot, leftArm, leftFoot, rightFoot);
  creature.position.set(-1.6, 0, 2.2);
  scene.add(creature);

  // Floating Golden Fireflies / Sparkles
  const particleCount = 60;
  const pPositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i += 1) {
    pPositions[i * 3] = (Math.random() - 0.5) * 26;
    pPositions[i * 3 + 1] = 0.5 + Math.random() * 7;
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xffea70, size: 0.2, transparent: true, opacity: 0.85 });
  const sparkles = new THREE.Points(pGeo, pMat);
  scene.add(sparkles);

  function syncThreeTheme() {
    if (isTwilight()) {
      scene.background = new THREE.Color(0x0b1630);
      scene.fog = new THREE.Fog(0x112349, 14, 42);
      groundMat.color.setHex(0x14533e);
      hemiLight.color.setHex(0x67e8f9);
      hemiLight.intensity = 0.75;
      sunLight.intensity = 0.65;
    } else {
      scene.background = new THREE.Color(0x6dcbf2);
      scene.fog = new THREE.Fog(0xc8f1ff, 16, 48);
      groundMat.color.setHex(0x4dad5b);
      hemiLight.color.setHex(0xd9f4ff);
      hemiLight.intensity = 1.15;
      sunLight.intensity = 1.25;
    }
  }

  syncThreeTheme();
  window.addEventListener("alumon:theme-changed", syncThreeTheme);

  let heroVisible = true;
  let rafId = null;
  let clock = 0;
  let targetMouseX = 0;

  const heroEl = document.getElementById("landing-hero");
  if (heroEl && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        heroVisible = entries[0]?.isIntersecting ?? true;
        if (heroVisible) startLoop();
      },
      { threshold: 0.05 }
    );
    observer.observe(heroEl);
  }

  function animate() {
    if (document.hidden || !heroVisible) {
      rafId = null;
      return;
    }

    clock += 0.02;

    // Gentle trot & cheerful wave for our original creature
    creature.position.x = -1.6 + Math.sin(clock * 0.45) * 1.4;
    creature.position.y = Math.abs(Math.sin(clock * 3.2)) * 0.28;
    creature.rotation.y = Math.sin(clock * 0.45) * 0.28 + 0.12;
    waveArmPivot.rotation.z = -0.5 + Math.sin(clock * 5.2) * 0.55;
    leftFoot.position.z = Math.sin(clock * 6.4) * 0.26;
    rightFoot.position.z = -Math.sin(clock * 6.4) * 0.26;

    // Hovering gate gems & gently drifting sparkles
    leftGate.gem.rotation.y += 0.02;
    leftGate.gem.position.y = 4.15 + Math.sin(clock * 1.8) * 0.14;
    rightGate.gem.rotation.y -= 0.02;
    rightGate.gem.position.y = 4.15 + Math.cos(clock * 1.8) * 0.14;
    sparkles.rotation.y = clock * 0.04;

    // Soft camera parallax
    camera.position.x += (targetMouseX * 1.1 - camera.position.x) * 0.04;
    camera.lookAt(0, 1.3, 0);

    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(animate);
  }

  function startLoop() {
    if (rafId === null && !document.hidden && heroVisible) {
      rafId = window.requestAnimationFrame(animate);
    }
  }

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  window.addEventListener("mousemove", (event) => {
    targetMouseX = (event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
  });

  document.addEventListener("visibilitychange", startLoop);
  startLoop();
}

/* --------------------------------------------------------------------------
 * GSAP 3.12.5 + ScrollTrigger & Lenis 1.1.13 (landing page only)
 * -------------------------------------------------------------------------- */

function initSmoothScrollAndReveals() {
  if (prefersReducedMotion()) return;

  if (isLibraryAvailable("Lenis")) {
    try {
      const lenis = new window.Lenis({ smoothWheel: true, duration: 1.05 });
      const raf = (time) => {
        if (!document.hidden) lenis.raf(time);
        window.requestAnimationFrame(raf);
      };
      window.requestAnimationFrame(raf);
    } catch (err) {
      console.warn("[ALUMON effects] Lenis failed to initialize:", err);
    }
  }

  if (isLibraryAvailable("gsap")) {
    const gsap = window.gsap;
    if (isLibraryAvailable("ScrollTrigger")) {
      gsap.registerPlugin(window.ScrollTrigger);
    }

    gsap.from(".hero__content > *", {
      y: 22,
      opacity: 0,
      duration: 0.7,
      stagger: 0.08,
      ease: "power2.out",
      clearProps: "transform,opacity"
    });

    if (isLibraryAvailable("ScrollTrigger")) {
      document.querySelectorAll(".feature-card, .stat-card").forEach((card) => {
        gsap.from(card, {
          y: 24,
          opacity: 0,
          duration: 0.6,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: card,
            start: "top 88%",
            once: true
          }
        });
      });
    }
  }
}

/* --------------------------------------------------------------------------
 * Single Entry Point called by js/app.js
 * -------------------------------------------------------------------------- */

export function initEffects(page) {
  initCardFoilTilt(page);

  if (page === "admin") {
    // Keep admin forms and tables completely calm.
    return;
  }

  if (page === "landing") {
    initLanding3DMeadow();
    initSmoothScrollAndReveals();
    return;
  }

  initAmbientCanvas();
}
