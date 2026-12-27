import * as THREE from 'three';

export interface ProceduralTextures {
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  bluestoneMap: THREE.CanvasTexture;
  brushedSteelMap: THREE.CanvasTexture;
  brushedSteelBump: THREE.CanvasTexture;
  frameMicroMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glassBadge: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

// Deterministic pseudo-random so textures look consistent across renders
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const setupTex = (canvas: HTMLCanvasElement, isColor: boolean, rx = 1, ry = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  // 1. Warm Dutch facade brickwork (Waalformaat-inspired proportions)
  const [brickC, bCtx] = makeCanvas(512, 512);
  const [brickBC, bbCtx] = makeCanvas(512, 512);
  const randBrick = mulberry32(421);

  bCtx.fillStyle = '#c4bbb0'; // mortar
  bCtx.fillRect(0, 0, 512, 512);
  bbCtx.fillStyle = '#404040';
  bbCtx.fillRect(0, 0, 512, 512);

  const rows = 12;
  const cols = 4;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  const mortar = 5;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW / 2;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + mortar / 2;
      const y = r * rowH + mortar / 2;
      const w = colW - mortar;
      const h = rowH - mortar;

      const tone = randBrick();
      const baseR = Math.floor(148 + tone * 34);
      const baseG = Math.floor(82 + tone * 26);
      const baseB = Math.floor(62 + tone * 20);
      bCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      bCtx.fillRect(x, y, w, h);

      // Subtle mineral flecks on brick
      for (let i = 0; i < 24; i++) {
        const fx = x + randBrick() * w;
        const fy = y + randBrick() * h;
        const shade = randBrick() > 0.5 ? 'rgba(255,235,220,0.09)' : 'rgba(55,25,18,0.14)';
        bCtx.fillStyle = shade;
        bCtx.fillRect(fx, fy, 2 + randBrick() * 5, 1 + randBrick() * 3);
      }

      const bVal = Math.floor(195 + randBrick() * 45);
      bbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bbCtx.fillRect(x, y, w, h);
    }
  }

  // 2. Dutch interior matte plaster wall
  const [plasterC, pCtx] = makeCanvas(512, 512);
  const [plasterBC, pbCtx] = makeCanvas(512, 512);
  const randP = mulberry32(912);
  pCtx.fillStyle = '#ece9e3';
  pCtx.fillRect(0, 0, 512, 512);
  pbCtx.fillStyle = '#808080';
  pbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3800; i++) {
    const px = randP() * 512;
    const py = randP() * 512;
    const s = 1 + randP() * 2.5;
    const delta = randP() > 0.5 ? 255 : 195;
    pCtx.fillStyle = `rgba(${delta},${delta - 2},${delta - 5},0.05)`;
    pCtx.fillRect(px, py, s, s);
    const bv = Math.floor(110 + randP() * 45);
    pbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    pbCtx.fillRect(px, py, s, s);
  }

  // 3. Belgian Bluestone (Hardsteen) interior window sill
  const [stoneC, sCtx] = makeCanvas(512, 256);
  const randS = mulberry32(319);
  sCtx.fillStyle = '#535860';
  sCtx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2400; i++) {
    const sx = randS() * 512;
    const sy = randS() * 256;
    const w = 1 + randS() * 4;
    const h = 1 + randS() * 2;
    const light = randS() > 0.88;
    sCtx.fillStyle = light ? 'rgba(205,212,220,0.16)' : 'rgba(30,34,40,0.14)';
    sCtx.fillRect(sx, sy, w, h);
  }
  // Subtle natural mineral vein
  sCtx.strokeStyle = 'rgba(215,220,226,0.14)';
  sCtx.lineWidth = 1.2;
  sCtx.beginPath();
  sCtx.moveTo(0, 96);
  for (let x = 0; x <= 512; x += 24) {
    sCtx.lineTo(x, 96 + Math.sin(x * 0.03) * 14 + (randS() - 0.5) * 6);
  }
  sCtx.stroke();

  // 4. Brushed Roto / GU zinc steel hardware
  const [steelC, stCtx] = makeCanvas(256, 256);
  const [steelBC, stbCtx] = makeCanvas(256, 256);
  const randSt = mulberry32(77);
  stCtx.fillStyle = '#c8cdd3';
  stCtx.fillRect(0, 0, 256, 256);
  stbCtx.fillStyle = '#808080';
  stbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = Math.floor(192 + (randSt() - 0.5) * 26);
    stCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    stCtx.fillRect(0, y, 256, 1);
    const bv = Math.floor(118 + (randSt() - 0.5) * 40);
    stbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    stbCtx.fillRect(0, y, 256, 1);
  }

  // 5. Subtle satin micro-grain for uPVC / painted timber frame
  const [microC, mCtx] = makeCanvas(256, 256);
  const randM = mulberry32(55);
  mCtx.fillStyle = '#808080';
  mCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = Math.floor(115 + randM() * 30);
    mCtx.fillStyle = `rgb(${v},${v},${v})`;
    mCtx.fillRect(randM() * 256, randM() * 256, 2, 1);
  }

  // 6. Ground contact shadow (soft radial ellipse)
  const [shC, shCtx] = makeCanvas(256, 256);
  const grad = shCtx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 7. Crisp HR++ spacer engraving stamp on glass edge
  const [badgeC, bdCtx] = makeCanvas(256, 64);
  bdCtx.clearRect(0, 0, 256, 64);
  bdCtx.fillStyle = 'rgba(20, 32, 46, 0.52)';
  bdCtx.font = '600 18px "IBM Plex Mono", monospace';
  bdCtx.textAlign = 'center';
  bdCtx.textBaseline = 'middle';
  bdCtx.fillText('HR++  ARGON  1.1', 128, 32);
  const glassBadge = new THREE.CanvasTexture(badgeC);
  glassBadge.colorSpace = THREE.SRGBColorSpace;
  glassBadge.anisotropy = maxAnisotropy;
  glassBadge.needsUpdate = true;

  const brickMap = setupTex(brickC, true, 1.4, 1.6);
  const brickBump = setupTex(brickBC, false, 1.4, 1.6);
  const plasterMap = setupTex(plasterC, true, 1.5, 1.5);
  const plasterBump = setupTex(plasterBC, false, 1.5, 1.5);
  const bluestoneMap = setupTex(stoneC, true, 1.2, 0.6);
  const brushedSteelMap = setupTex(steelC, true, 1, 2);
  const brushedSteelBump = setupTex(steelBC, false, 1, 2);
  const frameMicroMap = setupTex(microC, false, 2, 2);

  return {
    brickMap,
    brickBump,
    plasterMap,
    plasterBump,
    bluestoneMap,
    brushedSteelMap,
    brushedSteelBump,
    frameMicroMap,
    contactShadow,
    glassBadge,
    dispose: () => {
      brickMap.dispose();
      brickBump.dispose();
      plasterMap.dispose();
      plasterBump.dispose();
      bluestoneMap.dispose();
      brushedSteelMap.dispose();
      brushedSteelBump.dispose();
      frameMicroMap.dispose();
      contactShadow.dispose();
      glassBadge.dispose();
    },
  };
}
