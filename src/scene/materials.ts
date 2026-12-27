import * as THREE from 'three';
import { FRAME_FINISHES } from '../data/tutorialData';
import type { FrameFinish } from '../types/window';
import type { ProceduralTextures } from './textures';

export interface WindowMaterials {
  frame: THREE.MeshPhysicalMaterial;
  sash: THREE.MeshPhysicalMaterial;
  glazingBead: THREE.MeshPhysicalMaterial;
  hingeCap: THREE.MeshPhysicalMaterial;
  steelHardware: THREE.MeshPhysicalMaterial;
  steelDark: THREE.MeshStandardMaterial;
  brassAdjust: THREE.MeshPhysicalMaterial;
  epdmRubber: THREE.MeshStandardMaterial;
  glassOuter: THREE.MeshPhysicalMaterial;
  glassInner: THREE.MeshPhysicalMaterial;
  glassSpacer: THREE.MeshStandardMaterial;
  glassBadgeMat: THREE.MeshBasicMaterial;
  plasterWall: THREE.MeshStandardMaterial;
  brickWall: THREE.MeshStandardMaterial;
  bluestoneSill: THREE.MeshStandardMaterial;
  drainCap: THREE.MeshStandardMaterial;
  gearHighlight: THREE.MeshStandardMaterial;
  dangerLever: THREE.MeshStandardMaterial;
  handleGrip: THREE.MeshPhysicalMaterial;
  screwMetal: THREE.MeshStandardMaterial;
  setFinish: (finish: FrameFinish) => void;
  setXray: (xray: boolean) => void;
  setHighlightPart: (partId: string | null) => void;
  dispose: () => void;
}

export function createWindowMaterials(
  tex: ProceduralTextures,
  isSoftwareGl: boolean,
): WindowMaterials {
  const initial = FRAME_FINISHES[0];

  const frame = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initial.hex),
    roughness: initial.roughness,
    metalness: 0.02,
    clearcoat: initial.clearcoat,
    clearcoatRoughness: 0.35,
    bumpMap: tex.frameMicroMap,
    bumpScale: 0.0008,
  });

  const sash = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initial.hex),
    roughness: initial.roughness - 0.04,
    metalness: 0.02,
    clearcoat: initial.clearcoat,
    clearcoatRoughness: 0.32,
    bumpMap: tex.frameMicroMap,
    bumpScale: 0.0007,
    transparent: false,
    opacity: 1,
  });

  const glazingBead = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initial.hex).offsetHSL(0, 0, -0.025),
    roughness: initial.roughness,
    metalness: 0.02,
    clearcoat: initial.clearcoat * 0.8,
    bumpMap: tex.frameMicroMap,
    bumpScale: 0.0006,
  });

  const hingeCap = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4f2ec'),
    roughness: 0.35,
    metalness: 0.05,
    clearcoat: 0.25,
  });

  // High-contrast brushed galvanized/Roto-style steel hardware
  const steelHardware = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c8ced4'),
    map: tex.brushedSteelMap,
    bumpMap: tex.brushedSteelBump,
    bumpScale: 0.0006,
    metalness: 0.88,
    roughness: 0.26,
    clearcoat: 0.15,
    envMapIntensity: 1.25,
  });

  const steelDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a626b'),
    metalness: 0.82,
    roughness: 0.38,
    envMapIntensity: 1.0,
  });

  // Subtle machined brass for eccentric cams & Allen adjustment screws
  const brassAdjust = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d19c3e'),
    metalness: 0.9,
    roughness: 0.24,
    clearcoat: 0.2,
    envMapIntensity: 1.35,
  });

  // Matte black EPDM rubber weatherseal gaskets
  const epdmRubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1f2328'),
    roughness: 0.88,
    metalness: 0.02,
  });

  // Handle lever (satin brushed anodized aluminum / stainless)
  const handleGrip = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dfe4e9'),
    metalness: 0.86,
    roughness: 0.22,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.35,
  });

  const screwMetal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#aeb6bf'),
    metalness: 0.92,
    roughness: 0.2,
  });

  // HR++ Double Glazing panes (avoid heavy multi-pass transmission on software WebGL)
  const glassCommon: THREE.MeshPhysicalMaterialParameters = {
    color: new THREE.Color('#d9edf0'),
    metalness: 0.04,
    roughness: 0.05,
    transparent: true,
    opacity: isSoftwareGl ? 0.26 : 0.22,
    ior: 1.52,
    reflectivity: 0.85,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.1,
    side: THREE.DoubleSide,
  };
  const glassOuter = new THREE.MeshPhysicalMaterial(glassCommon);
  const glassInner = new THREE.MeshPhysicalMaterial({
    ...glassCommon,
    color: new THREE.Color('#cce4e7'),
    opacity: isSoftwareGl ? 0.2 : 0.16,
  });

  const glassSpacer = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e98a1'),
    metalness: 0.78,
    roughness: 0.34,
  });

  const glassBadgeMat = new THREE.MeshBasicMaterial({
    map: tex.glassBadge,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Architectural surround
  const plasterWall = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#edeae3'),
    map: tex.plasterMap,
    bumpMap: tex.plasterBump,
    bumpScale: 0.002,
    roughness: 0.9,
    metalness: 0.0,
  });

  const brickWall = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: tex.brickMap,
    bumpMap: tex.brickBump,
    bumpScale: 0.006,
    roughness: 0.88,
    metalness: 0.0,
  });

  const bluestoneSill = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6b727c'),
    map: tex.bluestoneMap,
    roughness: 0.48,
    metalness: 0.08,
  });

  const drainCap = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3d434a'),
    roughness: 0.65,
    metalness: 0.05,
  });

  const gearHighlight = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2563eb'),
    metalness: 0.4,
    roughness: 0.35,
  });

  const dangerLever = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b45309'),
    metalness: 0.65,
    roughness: 0.3,
  });

  const allMaterials = [
    frame,
    sash,
    glazingBead,
    hingeCap,
    steelHardware,
    steelDark,
    brassAdjust,
    epdmRubber,
    glassOuter,
    glassInner,
    glassSpacer,
    glassBadgeMat,
    plasterWall,
    brickWall,
    bluestoneSill,
    drainCap,
    gearHighlight,
    dangerLever,
    handleGrip,
    screwMetal,
  ];

  return {
    frame,
    sash,
    glazingBead,
    hingeCap,
    steelHardware,
    steelDark,
    brassAdjust,
    epdmRubber,
    glassOuter,
    glassInner,
    glassSpacer,
    glassBadgeMat,
    plasterWall,
    brickWall,
    bluestoneSill,
    drainCap,
    gearHighlight,
    dangerLever,
    handleGrip,
    screwMetal,
    setFinish(finishId: FrameFinish) {
      const spec = FRAME_FINISHES.find((f) => f.id === finishId) || FRAME_FINISHES[0];
      frame.color.set(spec.hex);
      frame.roughness = spec.roughness;
      frame.clearcoat = spec.clearcoat;
      sash.color.set(spec.hex);
      sash.roughness = Math.max(0.25, spec.roughness - 0.04);
      sash.clearcoat = spec.clearcoat;
      const beadColor = new THREE.Color(spec.hex).offsetHSL(0, 0, finishId === 'ral9010' ? -0.028 : 0.035);
      glazingBead.color.copy(beadColor);
      glazingBead.roughness = spec.roughness;
      glazingBead.clearcoat = spec.clearcoat * 0.8;
      // Match plastic hinge cap subtly
      hingeCap.color.set(finishId === 'ral9010' ? '#f2eee6' : finishId === 'ral7016' ? '#2f353b' : '#1b2d23');
    },
    setXray(xray: boolean) {
      sash.transparent = xray;
      sash.opacity = xray ? 0.24 : 1.0;
      sash.depthWrite = !xray;
      sash.needsUpdate = true;

      glazingBead.transparent = xray;
      glazingBead.opacity = xray ? 0.28 : 1.0;
      glazingBead.depthWrite = !xray;
      glazingBead.needsUpdate = true;
    },
    setHighlightPart(partId: string | null) {
      brassAdjust.emissive.setHex(0x000000);
      brassAdjust.emissiveIntensity = 0;
      dangerLever.emissive.setHex(0x000000);
      dangerLever.emissiveIntensity = 0;
      gearHighlight.emissive.setHex(0x000000);
      gearHighlight.emissiveIntensity = 0;

      if (partId === 'cams' || partId === 'lowerHinge') {
        brassAdjust.emissive.setHex(0xd97706);
        brassAdjust.emissiveIntensity = 0.25;
      } else if (partId === 'mishandling') {
        dangerLever.emissive.setHex(0xd97706);
        dangerLever.emissiveIntensity = 0.32;
      } else if (partId === 'handle') {
        gearHighlight.emissive.setHex(0x1d4ed8);
        gearHighlight.emissiveIntensity = 0.28;
      }
    },
    dispose() {
      for (const m of allMaterials) {
        m.dispose();
      }
    },
  };
}
