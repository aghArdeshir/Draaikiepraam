import * as THREE from 'three';
import type { CamSeason, PartId } from '../types/window';
import type { WindowMaterials } from './materials';
import type { ProceduralTextures } from './textures';

// Core window dimensions in meters (realistic Dutch single bedroom/living tilt-and-turn window)
export const WIN = {
  frameW: 1.04,
  frameH: 1.36,
  frameD: 0.115,
  frameThick: 0.078,
  sashW: 0.90,
  sashH: 1.22,
  sashD: 0.074,
  sashThick: 0.068,
  hingeX: 0.448,
  sashBottomY: -0.605,
};

export interface WindowRig {
  root: THREE.Group;
  wallGroup: THREE.Group;
  frameGroup: THREE.Group;
  turnPivot: THREE.Group;
  tiltPivot: THREE.Group;
  sashGroup: THREE.Group;
  glazingUnit: THREE.Group;
  beadGroup: THREE.Group;
  handleSub: {
    group: THREE.Group;
    leverPivot: THREE.Group;
    rosetteCover: THREE.Group;
    screwTop: THREE.Mesh;
    screwBot: THREE.Mesh;
    spindle: THREE.Mesh;
    gearPinion: THREE.Group;
  };
  rodSub: {
    group: THREE.Group;
    leftBar: THREE.Group;
    topBar: THREE.Group;
    bottomBar: THREE.Group;
    camPivots: THREE.Group[];
    strikerGroup: THREE.Group;
    strikerMeshes: THREE.Group[];
  };
  scissorSub: {
    frameBracket: THREE.Group;
    pinGroup: THREE.Group;
    lockTab: THREE.Mesh;
    armMain: THREE.Group;
    armStrut: THREE.Group;
    sashTrackAnchor: THREE.Object3D;
    framePivotWorldRef: THREE.Object3D;
    trackRail: THREE.Group;
  };
  lowerHingeSub: {
    frameBracket: THREE.Group;
    coverCap: THREE.Group;
    heightScrew: THREE.Group;
    lateralScrew: THREE.Group;
    pivotPin: THREE.Mesh;
  };
  mishandlingSub: {
    leverPivot: THREE.Group;
    assemblyGroup: THREE.Group;
    frameRamp: THREE.Mesh;
  };
  hotspotAnchors: Record<PartId, THREE.Object3D>;
  hitProxies: THREE.Mesh[];
  updateKinematics: (params: {
    turnAngle: number;
    tiltAngle: number;
    faultRoll: number;
    handleAngle: number;
    rodSlide: number;
    explode: number;
    activePart: PartId;
    camSeason: CamSeason;
    camRotationCurrent: number;
    mishandlingPressed: number;
    heightScrewTurn: number;
  }) => void;
  dispose: () => void;
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function makeHollowFrameGeo(
  outerW: number,
  outerH: number,
  border: number,
  depth: number,
  bevel = 0.004,
): THREE.ExtrudeGeometry {
  const shape = makeRoundedRectShape(outerW, outerH, 0.004);
  const hole = new THREE.Path();
  const iw = outerW / 2 - border;
  const ih = outerH / 2 - border;
  hole.moveTo(-iw, -ih);
  hole.lineTo(iw, -ih);
  hole.lineTo(iw, ih);
  hole.lineTo(-iw, ih);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.translate(0, 0, -(depth - bevel * 2) / 2);
  geo.computeVertexNormals();
  return geo;
}

// Reusable scratch vectors for zero-GC kinematic updates
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _vZ = new THREE.Vector3(0, 0, 1);
const _quat = new THREE.Quaternion();

export function buildWindowAssembly(
  mats: WindowMaterials,
  tex: ProceduralTextures,
): WindowRig {
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const root = new THREE.Group();
  root.name = 'DraaikiepraamRoot';

  // Helper to attach invisible click hitboxes on raycast Layer 1
  const hitProxies: THREE.Mesh[] = [];
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const addProxy = (
    parent: THREE.Object3D,
    partId: PartId,
    size: [number, number, number],
    pos: [number, number, number],
  ) => {
    const geo = track(new THREE.BoxGeometry(size[0], size[1], size[2]));
    const mesh = new THREE.Mesh(geo, proxyMat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.userData.partId = partId;
    mesh.layers.set(1);
    parent.add(mesh);
    hitProxies.push(mesh);
  };

  // =========================================================================
  // 1. ARCHITECTURAL WALL SECTION (Interior Plaster + Exterior Dutch Brick)
  // =========================================================================
  const wallGroup = new THREE.Group();
  const wallOuterW = 1.68;
  const wallOuterH = 1.96;
  const wallOpenW = WIN.frameW + 0.008;
  const wallOpenH = WIN.frameH + 0.008;

  // Interior plaster wall shell (+Z half)
  const plasterShape = new THREE.Shape();
  plasterShape.moveTo(-wallOuterW / 2, -wallOuterH / 2);
  plasterShape.lineTo(wallOuterW / 2, -wallOuterH / 2);
  plasterShape.lineTo(wallOuterW / 2, wallOuterH / 2);
  plasterShape.lineTo(-wallOuterW / 2, wallOuterH / 2);
  plasterShape.closePath();
  const pHole = new THREE.Path();
  pHole.moveTo(-wallOpenW / 2, -wallOpenH / 2);
  pHole.lineTo(wallOpenW / 2, -wallOpenH / 2);
  pHole.lineTo(wallOpenW / 2, wallOpenH / 2);
  pHole.lineTo(-wallOpenW / 2, wallOpenH / 2);
  pHole.closePath();
  plasterShape.holes.push(pHole);

  const plasterGeo = track(
    new THREE.ExtrudeGeometry(plasterShape, { depth: 0.14, bevelEnabled: false }),
  );
  // Scale UVs slightly so textures map cleanly
  const plasterUv = plasterGeo.attributes.uv;
  for (let i = 0; i < plasterUv.count; i++) {
    plasterUv.setXY(i, plasterUv.getX(i) * 0.65, plasterUv.getY(i) * 0.65);
  }
  const plasterMesh = new THREE.Mesh(plasterGeo, mats.plasterWall);
  plasterMesh.position.z = 0.0;
  plasterMesh.castShadow = true;
  plasterMesh.receiveShadow = true;
  wallGroup.add(plasterMesh);

  // Exterior Dutch brickwork facade shell (-Z half)
  const brickGeo = track(
    new THREE.ExtrudeGeometry(plasterShape, { depth: 0.13, bevelEnabled: false }),
  );
  const brickUv = brickGeo.attributes.uv;
  for (let i = 0; i < brickUv.count; i++) {
    brickUv.setXY(i, brickUv.getX(i) * 0.85, brickUv.getY(i) * 0.85);
  }
  const brickMesh = new THREE.Mesh(brickGeo, mats.brickWall);
  brickMesh.position.z = -0.13;
  brickMesh.castShadow = true;
  brickMesh.receiveShadow = true;
  wallGroup.add(brickMesh);

  // Interior Belgian Bluestone Window Sill (Vensterbank)
  const sillGeo = track(new THREE.BoxGeometry(WIN.frameW + 0.24, 0.036, 0.21));
  const sillMesh = new THREE.Mesh(sillGeo, mats.bluestoneSill);
  sillMesh.position.set(0, -WIN.frameH / 2 + 0.012, 0.095);
  sillMesh.castShadow = true;
  sillMesh.receiveShadow = true;
  wallGroup.add(sillMesh);

  // Exterior slanted brick/stone drip sill (Raamdorpel)
  const extSillGeo = track(new THREE.BoxGeometry(WIN.frameW + 0.14, 0.044, 0.16));
  const extSillMesh = new THREE.Mesh(extSillGeo, mats.bluestoneSill);
  extSillMesh.position.set(0, -WIN.frameH / 2 + 0.002, -0.12);
  extSillMesh.rotation.x = -0.12;
  extSillMesh.castShadow = true;
  extSillMesh.receiveShadow = true;
  wallGroup.add(extSillMesh);

  // Floor contact shadow plane directly beneath the wall cutaway
  const floorShadowGeo = track(new THREE.PlaneGeometry(2.6, 1.8));
  const floorShadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadow,
    transparent: true,
    depthWrite: false,
  });
  const floorShadow = new THREE.Mesh(floorShadowGeo, floorShadowMat);
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.set(0, -wallOuterH / 2 - 0.01, 0.05);
  wallGroup.add(floorShadow);

  root.add(wallGroup);

  // =========================================================================
  // 2. OUTER WINDOW FRAME (Kozijn) + EPDM Weatherseal + Drainage Caps
  // =========================================================================
  const frameGroup = new THREE.Group();
  const outerFrameGeo = track(
    makeHollowFrameGeo(WIN.frameW, WIN.frameH, WIN.frameThick, WIN.frameD, 0.005),
  );
  const outerFrameMesh = new THREE.Mesh(outerFrameGeo, mats.frame);
  outerFrameMesh.castShadow = true;
  outerFrameMesh.receiveShadow = true;
  frameGroup.add(outerFrameMesh);

  // Inner rabbet lip (sponning) where sash compresses against weatherseal
  const rabbetGeo = track(
    makeHollowFrameGeo(
      WIN.frameW - WIN.frameThick * 0.9,
      WIN.frameH - WIN.frameThick * 0.9,
      0.036,
      0.034,
      0.002,
    ),
  );
  const rabbetMesh = new THREE.Mesh(rabbetGeo, mats.frame);
  rabbetMesh.position.z = -0.022;
  rabbetMesh.receiveShadow = true;
  frameGroup.add(rabbetMesh);

  // Continuous black EPDM outer frame compression gasket
  const frameGasketGeo = track(
    makeHollowFrameGeo(WIN.sashW + 0.024, WIN.sashH + 0.024, 0.012, 0.009, 0.002),
  );
  const frameGasket = new THREE.Mesh(frameGasketGeo, mats.epdmRubber);
  frameGasket.position.z = -0.004;
  frameGroup.add(frameGasket);

  // Exterior bottom drainage / weep slots (ontwateringsgaten) with protective plastic caps
  const drainGroup = new THREE.Group();
  for (const dx of [-0.34, 0.0, 0.34]) {
    const capBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.036, 0.016, 0.014)),
      mats.drainCap,
    );
    capBody.position.set(dx, -WIN.frameH / 2 + 0.044, -WIN.frameD / 2 - 0.005);
    drainGroup.add(capBody);

    const slotCut = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.026, 0.005, 0.006)),
      mats.epdmRubber,
    );
    slotCut.position.set(dx, -WIN.frameH / 2 + 0.038, -WIN.frameD / 2 - 0.011);
    drainGroup.add(slotCut);

    // Interior rebate drainage hole indicator
    const inSlot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.024, 0.004, 0.012)),
      mats.epdmRubber,
    );
    inSlot.position.set(dx, -WIN.frameH / 2 + WIN.frameThick + 0.002, -0.002);
    drainGroup.add(inSlot);
  }
  frameGroup.add(drainGroup);
  addProxy(frameGroup, 'glazing', [0.85, 0.14, 0.14], [0, -WIN.frameH / 2 + 0.05, -0.06]);

  // -------------------------------------------------------------------------
  // Striker Plates (Sluitplaten) mounted inside outer frame rabbet
  // -------------------------------------------------------------------------
  const strikerGroup = new THREE.Group();
  const strikerMeshes: THREE.Group[] = [];
  const innerWallX = -(WIN.frameW / 2 - WIN.frameThick); // -0.442
  const innerWallTopY = WIN.frameH / 2 - WIN.frameThick; // +0.602
  const innerWallBotY = -(WIN.frameH / 2 - WIN.frameThick); // -0.602
  const strikerPositions: Array<{
    x: number;
    y: number;
    rotZ: number;
    nx: number;
    ny: number;
  }> = [
    { x: innerWallX + 0.006, y: 0.26, rotZ: 0, nx: 1, ny: 0 }, // Left upper (featured!)
    { x: innerWallX + 0.006, y: -0.34, rotZ: 0, nx: 1, ny: 0 }, // Left lower
    { x: 0.0, y: innerWallTopY - 0.006, rotZ: -Math.PI / 2, nx: 0, ny: -1 }, // Top center
    { x: -0.24, y: innerWallTopY - 0.006, rotZ: -Math.PI / 2, nx: 0, ny: -1 }, // Top left
    { x: -0.18, y: innerWallBotY + 0.006, rotZ: Math.PI / 2, nx: 0, ny: 1 }, // Bottom left
    { x: 0.18, y: innerWallBotY + 0.006, rotZ: Math.PI / 2, nx: 0, ny: 1 }, // Bottom right
  ];

  for (const sp of strikerPositions) {
    const g = new THREE.Group();
    g.position.set(sp.x, sp.y, 0.012);
    g.rotation.z = sp.rotZ;
    g.userData.baseX = sp.x;
    g.userData.baseY = sp.y;
    g.userData.baseZ = 0.012;
    g.userData.nx = sp.nx;
    g.userData.ny = sp.ny;

    // Steel keeper plate body mounted flush against frame inner wall
    const plate = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.012, 0.072, 0.022)),
      mats.steelHardware,
    );
    plate.castShadow = true;
    g.add(plate);

    // Recessed dark keeper slot facing opening (+X in local space)
    const keeper = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.008, 0.032, 0.014)),
      mats.steelDark,
    );
    keeper.position.set(0.003, 0, 0);
    g.add(keeper);

    // Two Torx T15 frame mounting screws facing opening (+X in local space)
    for (const sy of [-0.024, 0.024]) {
      const screw = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0032, 0.0032, 0.016, 10)),
        mats.screwMetal,
      );
      screw.rotation.z = Math.PI / 2;
      screw.position.set(0.001, sy, 0);
      g.add(screw);
    }

    strikerGroup.add(g);
    strikerMeshes.push(g);
  }
  frameGroup.add(strikerGroup);
  addProxy(frameGroup, 'cams', [0.09, 0.16, 0.09], [innerWallX + 0.02, 0.26, 0.02]);

  // Opposing Frame Ramp Block mounted flush on inner face of left jamb
  const frameRampBaseX = innerWallX + 0.007;
  const frameRamp = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.052, 0.024)),
    mats.steelDark,
  );
  frameRamp.position.set(frameRampBaseX, -0.22, 0.026);
  frameGroup.add(frameRamp);

  // =========================================================================
  // 3. LOWER LOAD-BEARING CORNER HINGE (Onderlager) — Right Bottom Corner
  // =========================================================================
  const lowerFrameBracket = new THREE.Group();
  lowerFrameBracket.position.set(WIN.hingeX, WIN.sashBottomY, 0.044);

  const lBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.068, 0.072, 0.022)),
    mats.steelHardware,
  );
  lBase.position.set(0.022, -0.028, 0.008);
  lBase.castShadow = true;
  lowerFrameBracket.add(lBase);

  // Heavy lower hinge knuckle barrel
  const lBarrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.014, 0.014, 0.062, 18)),
    mats.steelHardware,
  );
  lBarrel.position.set(0, -0.012, 0.026);
  lBarrel.castShadow = true;
  lowerFrameBracket.add(lBarrel);

  // Steel vertical pivot pin (lifts out on disassembly)
  const lPivotPin = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0072, 0.0072, 0.088, 16)),
    mats.steelDark,
  );
  lPivotPin.position.set(0, 0.008, 0.026);
  lowerFrameBracket.add(lPivotPin);

  // Brass TOP VERTICAL Height Adjustment Allen Screw (+Y face)
  const heightScrew = new THREE.Group();
  heightScrew.position.set(0, 0.024, 0.026);
  const hHead = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 16)),
    mats.brassAdjust,
  );
  heightScrew.add(hHead);
  const hHex = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0046, 0.0046, 0.014, 6)),
    mats.epdmRubber,
  );
  hHex.position.y = 0.002;
  heightScrew.add(hHex);
  lowerFrameBracket.add(heightScrew);

  // Brass HORIZONTAL Lateral Adjustment Allen Screw (side face)
  const lateralScrew = new THREE.Group();
  lateralScrew.position.set(-0.014, -0.006, 0.026);
  lateralScrew.rotation.z = Math.PI / 2;
  const latHead = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.007, 0.007, 0.01, 14)),
    mats.brassAdjust,
  );
  lateralScrew.add(latHead);
  const latHex = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0036, 0.0036, 0.012, 6)),
    mats.epdmRubber,
  );
  latHex.position.y = 0.001;
  lateralScrew.add(latHex);
  lowerFrameBracket.add(lateralScrew);

  // Snap-on Decorative Plastic Cover Cap
  const lowerCoverCap = new THREE.Group();
  lowerCoverCap.position.set(0.004, -0.012, 0.026);
  const capBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0175, 0.0175, 0.088, 20)),
    mats.hingeCap,
  );
  capBody.castShadow = true;
  lowerCoverCap.add(capBody);
  const capBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.032, 0.088, 0.018)),
    mats.hingeCap,
  );
  capBack.position.set(0.012, 0, -0.008);
  lowerCoverCap.add(capBack);
  lowerFrameBracket.add(lowerCoverCap);

  frameGroup.add(lowerFrameBracket);
  addProxy(lowerFrameBracket, 'lowerHinge', [0.14, 0.16, 0.12], [0.01, 0, 0.025]);

  // =========================================================================
  // 4. TOP SCISSOR STAY BRACKET & HINGE PIN (Frame Side)
  // =========================================================================
  const scissorFrameBracket = new THREE.Group();
  scissorFrameBracket.position.set(WIN.hingeX, WIN.sashH / 2 - 0.005, 0.044);

  const tBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.068, 0.056, 0.022)),
    mats.steelHardware,
  );
  tBase.position.set(0.022, 0.018, 0.008);
  tBase.castShadow = true;
  scissorFrameBracket.add(tBase);

  const tKnuckle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.013, 0.013, 0.052, 16)),
    mats.steelHardware,
  );
  tKnuckle.position.set(0, 0.01, 0.026);
  tKnuckle.castShadow = true;
  scissorFrameBracket.add(tKnuckle);

  // Frame pivot reference point where the scissor arm attaches
  const framePivotWorldRef = new THREE.Object3D();
  framePivotWorldRef.position.set(0, 0.012, 0.026);
  scissorFrameBracket.add(framePivotWorldRef);

  // Vertical Scissor Pin + Pull-down Retention Tab
  const scissorPinGroup = new THREE.Group();
  const sPin = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0062, 0.0062, 0.095, 14)),
    mats.steelDark,
  );
  sPin.position.set(0, 0.008, 0.026);
  scissorPinGroup.add(sPin);

  const lockTab = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.016, 0.012, 0.018)),
    mats.brassAdjust,
  );
  lockTab.position.set(-0.008, -0.036, 0.03);
  scissorPinGroup.add(lockTab);
  scissorFrameBracket.add(scissorPinGroup);

  frameGroup.add(scissorFrameBracket);

  // Articulated Scissor Stay Arms (updated every frame in world/frameGroup coords!)
  const armMain = new THREE.Group();
  const armMainMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.022, 1.0, 0.009)),
    mats.steelHardware,
  );
  armMain.add(armMainMesh);
  // Brass lateral adjustment screw collar near hinge end
  const scBrass = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.006, 0.006, 0.016, 12)),
    mats.brassAdjust,
  );
  scBrass.rotation.x = Math.PI / 2;
  scBrass.position.set(0, -0.35, 0.003);
  armMain.add(scBrass);
  frameGroup.add(armMain);

  const armStrut = new THREE.Group();
  const armStrutMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 1.0, 0.006)),
    mats.steelDark,
  );
  armStrut.add(armStrutMesh);
  frameGroup.add(armStrut);

  addProxy(frameGroup, 'scissor', [0.36, 0.14, 0.14], [0.28, WIN.sashH / 2 + 0.01, 0.05]);

  root.add(frameGroup);

  // =========================================================================
  // 5. TWO-AXIS KINEMATIC PIVOTS (Turn Pivot -> Tilt Pivot -> Sash)
  // =========================================================================
  const turnPivot = new THREE.Group();
  turnPivot.position.set(WIN.hingeX, 0, 0.056);
  root.add(turnPivot);

  const tiltPivot = new THREE.Group();
  tiltPivot.position.set(0, WIN.sashBottomY, 0);
  turnPivot.add(tiltPivot);

  // Sash coordinate system centered inside tiltPivot
  const sashGroup = new THREE.Group();
  sashGroup.position.set(-WIN.hingeX, -WIN.sashBottomY, -0.028);
  tiltPivot.add(sashGroup);

  // Sash main body (4 extruded beveled frame members with real hollow cutout)
  const sashFrameGeo = track(
    makeHollowFrameGeo(WIN.sashW, WIN.sashH, WIN.sashThick, WIN.sashD, 0.004),
  );
  const sashMesh = new THREE.Mesh(sashFrameGeo, mats.sash);
  sashMesh.castShadow = true;
  sashMesh.receiveShadow = true;
  sashGroup.add(sashMesh);

  // Sash lower-right bearing strap connected visually to bottom hinge
  const sashCornerStrap = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.048, 0.056, 0.018)),
    mats.steelHardware,
  );
  sashCornerStrap.position.set(WIN.sashW / 2 - 0.016, -WIN.sashH / 2 + 0.028, WIN.sashD / 2 + 0.002);
  sashGroup.add(sashCornerStrap);

  // Sash interior EPDM gasket ring
  const sashGasketGeo = track(
    makeHollowFrameGeo(
      WIN.sashW - WIN.sashThick * 1.9,
      WIN.sashH - WIN.sashThick * 1.9,
      0.009,
      0.008,
      0.001,
    ),
  );
  const sashGasket = new THREE.Mesh(sashGasketGeo, mats.epdmRubber);
  sashGasket.position.z = 0.022;
  sashGroup.add(sashGasket);

  // Removable Interior Glazing Bead (Glaslat)
  const beadGroup = new THREE.Group();
  const beadGeo = track(
    makeHollowFrameGeo(
      WIN.sashW - WIN.sashThick * 1.85,
      WIN.sashH - WIN.sashThick * 1.85,
      0.018,
      0.022,
      0.002,
    ),
  );
  const beadMesh = new THREE.Mesh(beadGeo, mats.glazingBead);
  beadMesh.position.z = WIN.sashD / 2 - 0.008;
  beadMesh.castShadow = true;
  beadGroup.add(beadMesh);
  sashGroup.add(beadGroup);

  // HR++ Insulated Double Glazing Unit
  const glazingUnit = new THREE.Group();
  const glassW = WIN.sashW - WIN.sashThick * 2.0 + 0.012;
  const glassH = WIN.sashH - WIN.sashThick * 2.0 + 0.012;

  const paneGeo = track(new THREE.PlaneGeometry(glassW, glassH));
  const glassOuterMesh = new THREE.Mesh(paneGeo, mats.glassOuter);
  glassOuterMesh.position.z = -0.014;
  glassOuterMesh.renderOrder = 1;
  glazingUnit.add(glassOuterMesh);

  const glassInnerMesh = new THREE.Mesh(paneGeo, mats.glassInner);
  glassInnerMesh.position.z = 0.012;
  glassInnerMesh.renderOrder = 2;
  glazingUnit.add(glassInnerMesh);

  // Warm-edge aluminum spacer frame between the two panes
  const spacerGeo = track(makeHollowFrameGeo(glassW, glassH, 0.012, 0.024, 0.001));
  const spacerMesh = new THREE.Mesh(spacerGeo, mats.glassSpacer);
  spacerMesh.position.z = -0.001;
  glazingUnit.add(spacerMesh);

  // Subtle etched HR++ ARGON 1.1 stamp near bottom corner
  const badgeMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.16, 0.04)),
    mats.glassBadgeMat,
  );
  badgeMesh.position.set(glassW / 2 - 0.11, -glassH / 2 + 0.045, 0.013);
  badgeMesh.renderOrder = 3;
  glazingUnit.add(badgeMesh);

  sashGroup.add(glazingUnit);

  // Top Euro-groove scissor track rail + dynamic sash anchor
  const trackRail = new THREE.Group();
  const railBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.008, 0.018)),
    mats.steelHardware,
  );
  railBar.position.set(WIN.sashW / 2 - 0.18, WIN.sashH / 2 + 0.004, 0.002);
  trackRail.add(railBar);

  const sashTrackAnchor = new THREE.Object3D();
  sashTrackAnchor.position.set(WIN.sashW / 2 - 0.24, WIN.sashH / 2 + 0.008, 0.012);
  trackRail.add(sashTrackAnchor);

  sashGroup.add(trackRail);

  // =========================================================================
  // 6. PERIMETER ESPAGNOLETTE ROD, CORNER DRIVES & 6 ECCENTRIC CAMS
  // =========================================================================
  const rodGroup = new THREE.Group();

  // Left vertical sliding bar (Euro-groove)
  const leftBar = new THREE.Group();
  const leftStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.006, WIN.sashH - 0.06, 0.018)),
    mats.steelHardware,
  );
  leftStrip.position.set(-WIN.sashW / 2 - 0.002, 0, 0.004);
  leftBar.add(leftStrip);

  // Top horizontal sliding bar
  const topBar = new THREE.Group();
  const topStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(WIN.sashW - 0.16, 0.006, 0.018)),
    mats.steelHardware,
  );
  topStrip.position.set(-0.04, WIN.sashH / 2 + 0.002, 0.004);
  topBar.add(topStrip);

  // Bottom horizontal sliding bar
  const bottomBar = new THREE.Group();
  const bottomStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(WIN.sashW - 0.16, 0.006, 0.018)),
    mats.steelHardware,
  );
  bottomStrip.position.set(-0.04, -WIN.sashH / 2 - 0.002, 0.004);
  bottomBar.add(bottomStrip);

  // Corner drive cassettes (hoekoverbrengingen)
  const cornerGeo = track(new THREE.BoxGeometry(0.022, 0.058, 0.022));
  for (const cy of [WIN.sashH / 2 - 0.02, -WIN.sashH / 2 + 0.02]) {
    const corner = new THREE.Mesh(cornerGeo, mats.steelDark);
    corner.position.set(-WIN.sashW / 2 + 0.002, cy, 0.004);
    rodGroup.add(corner);
  }

  // Helper to build a detailed Eccentric Mushroom Cam (Paddestoelnok)
  const camPivots: THREE.Group[] = [];
  const makeCam = (parent: THREE.Object3D, pos: [number, number, number], rotZ: number) => {
    const holder = new THREE.Group();
    holder.position.set(pos[0], pos[1], pos[2]);
    holder.rotation.z = rotZ;

    // Rotation pivot for Summer (0) ↔ Winter (PI) adjustment
    const pivot = new THREE.Group();
    // Base stem
    const stem = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0052, 0.0052, 0.012, 14)),
      mats.steelDark,
    );
    stem.rotation.z = Math.PI / 2;
    stem.position.x = -0.004;
    pivot.add(stem);

    // Eccentric brass mushroom head (shifted slightly off center to visualize compression cam!)
    const head = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0085, 0.0072, 0.008, 18)),
      mats.brassAdjust,
    );
    head.rotation.z = Math.PI / 2;
    head.position.set(-0.011, 0, 0.0022); // Eccentric Z offset!
    pivot.add(head);

    // Dark indicator dot mark on the thick side (faces IN/OUT for Winter/Summer!)
    const dot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.004, 0.004, 0.004)),
      mats.epdmRubber,
    );
    dot.position.set(-0.0145, 0, 0.0068);
    pivot.add(dot);

    // Hex Allen socket center
    const hex = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0032, 0.0032, 0.004, 6)),
      mats.epdmRubber,
    );
    hex.rotation.z = Math.PI / 2;
    hex.position.set(-0.0145, 0, 0.0022);
    pivot.add(hex);

    holder.add(pivot);
    parent.add(holder);
    camPivots.push(pivot);
  };

  makeCam(leftBar, [-WIN.sashW / 2 - 0.002, 0.26, 0.004], 0);
  makeCam(leftBar, [-WIN.sashW / 2 - 0.002, -0.34, 0.004], 0);
  makeCam(topBar, [0.0, WIN.sashH / 2 + 0.002, 0.004], -Math.PI / 2);
  makeCam(topBar, [-0.24, WIN.sashH / 2 + 0.002, 0.004], -Math.PI / 2);
  makeCam(bottomBar, [-0.18, -WIN.sashH / 2 - 0.002, 0.004], Math.PI / 2);
  makeCam(bottomBar, [0.18, -WIN.sashH / 2 - 0.002, 0.004], Math.PI / 2);

  rodGroup.add(leftBar, topBar, bottomBar);
  sashGroup.add(rodGroup);

  // =========================================================================
  // 7. HANDLE, ROSETTE, M5 SCREWS, SPINDLE & INTERNAL GEARBOX
  // =========================================================================
  const handleX = -WIN.sashW / 2 + 0.036;
  const handleY = -0.02;
  const handleGroup = new THREE.Group();
  handleGroup.position.set(handleX, handleY, WIN.sashD / 2);

  // Internal Gearbox Cassette (sits inside the sash, revealed in X-Ray / Disassembly!)
  const gearboxBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.038, 0.14, 0.034)),
    mats.steelDark,
  );
  gearboxBox.position.set(-0.014, 0, -0.036);
  handleGroup.add(gearboxBox);

  const gearPinion = new THREE.Group();
  gearPinion.position.set(0, 0, -0.036);
  const gWheel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 12)),
    mats.gearHighlight,
  );
  gWheel.rotation.x = Math.PI / 2;
  gearPinion.add(gWheel);
  const gHub = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.009, 0.009, 0.018)),
    mats.brassAdjust,
  );
  gearPinion.add(gHub);
  handleGroup.add(gearPinion);

  // Handle Chassis Baseplate (attached directly to sash face)
  const basePlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.034, 0.072, 0.012)),
    mats.steelDark,
  );
  basePlate.position.set(0, 0, 0.005);
  handleGroup.add(basePlate);

  // Two M5×40 concealed machine screws (slide outward during disassembly)
  const makeM5Screw = (yPos: number) => {
    const g = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0046, 0.0028, 0.034, 14)),
      mats.screwMetal,
    );
    g.rotation.x = Math.PI / 2;
    g.position.set(0, yPos, -0.002);
    // Cross slot indicator
    const slot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.0055, 0.0012, 0.002)),
      mats.epdmRubber,
    );
    slot.rotation.x = -Math.PI / 2;
    slot.position.set(0, 0.017, 0);
    g.add(slot);
    return g;
  };
  const screwTop = makeM5Screw(0.0215);
  const screwBot = makeM5Screw(-0.0215);
  handleGroup.add(screwTop, screwBot);

  // Concealed Rotatable Rosette Cover Plate (rotates 90° during disassembly!)
  const rosetteCover = new THREE.Group();
  rosetteCover.position.set(0, 0, 0.011);
  const rosShape = makeRoundedRectShape(0.036, 0.074, 0.01);
  const rosGeo = track(
    new THREE.ExtrudeGeometry(rosShape, {
      depth: 0.007,
      bevelEnabled: true,
      bevelSize: 0.0015,
      bevelThickness: 0.0015,
      bevelSegments: 2,
    }),
  );
  const rosMesh = new THREE.Mesh(rosGeo, mats.handleGrip);
  rosMesh.castShadow = true;
  rosetteCover.add(rosMesh);
  handleGroup.add(rosetteCover);

  // 7 mm Square Steel Spindle (Stift)
  const spindle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.0075, 0.0075, 0.068)),
    mats.steelHardware,
  );
  spindle.position.set(0, 0, -0.012);
  handleGroup.add(spindle);

  // Ergonomic L-shaped Handle Lever (rotates around Z axis: 0 = down, +90° = right, +180° = up)
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0, 0, 0.022);

  // Collar neck
  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.013, 0.028, 18)),
    mats.handleGrip,
  );
  neck.rotation.x = Math.PI / 2;
  neck.position.set(0, 0, 0.012);
  neck.castShadow = true;
  leverPivot.add(neck);

  // Curved grip lever pointing DOWN (-Y) at 0° closed
  const gripShape = makeRoundedRectShape(0.022, 0.145, 0.008);
  const gripGeo = track(
    new THREE.ExtrudeGeometry(gripShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.0025,
      bevelSegments: 3,
    }),
  );
  const gripMesh = new THREE.Mesh(gripGeo, mats.handleGrip);
  gripMesh.position.set(0, -0.06, 0.022);
  gripMesh.castShadow = true;
  leverPivot.add(gripMesh);

  handleGroup.add(leverPivot);
  sashGroup.add(handleGroup);
  addProxy(handleGroup, 'handle', [0.09, 0.22, 0.14], [0, -0.03, 0.04]);

  // =========================================================================
  // 8. MISHANDLING DEVICE (Foutbedieningsbeveiliging)
  // =========================================================================
  const mishandlingGroup = new THREE.Group();
  mishandlingGroup.position.set(-WIN.sashW / 2 - 0.004, -0.22, 0.022);

  const mPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.008, 0.068, 0.018)),
    mats.steelHardware,
  );
  mishandlingGroup.add(mPlate);

  const mLeverPivot = new THREE.Group();
  mLeverPivot.position.set(-0.002, 0.022, 0);
  const mBlade = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.006, 0.046, 0.012)),
    mats.dangerLever,
  );
  mBlade.position.set(-0.006, -0.022, 0);
  mBlade.castShadow = true;
  mLeverPivot.add(mBlade);
  mishandlingGroup.add(mLeverPivot);

  sashGroup.add(mishandlingGroup);
  addProxy(mishandlingGroup, 'mishandling', [0.09, 0.12, 0.11], [-0.01, 0, 0]);

  // =========================================================================
  // 9. HOTSPOT ANCHORS (projected into 2D screen overlay markers)
  // =========================================================================
  const makeAnchor = (parent: THREE.Object3D, pos: [number, number, number]) => {
    const o = new THREE.Object3D();
    o.position.set(pos[0], pos[1], pos[2]);
    parent.add(o);
    return o;
  };

  const hotspotAnchors: Record<PartId, THREE.Object3D> = {
    overview: makeAnchor(root, [0, 0, 0]),
    handle: makeAnchor(handleGroup, [0, -0.03, 0.06]),
    scissor: makeAnchor(frameGroup, [0.30, WIN.sashH / 2 + 0.02, 0.06]),
    lowerHinge: makeAnchor(lowerFrameBracket, [0.01, 0.0, 0.055]),
    cams: makeAnchor(leftBar, [-WIN.sashW / 2 - 0.02, 0.26, 0.03]),
    mishandling: makeAnchor(mishandlingGroup, [-0.012, 0.0, 0.03]),
    glazing: makeAnchor(frameGroup, [0.0, -WIN.frameH / 2 + 0.06, -0.09]),
  };

  // =========================================================================
  // 10. REAL-TIME KINEMATICS & DISASSEMBLY UPDATE FUNCTION
  // =========================================================================
  const updateKinematics: WindowRig['updateKinematics'] = ({
    turnAngle,
    tiltAngle,
    faultRoll,
    handleAngle,
    rodSlide,
    explode,
    activePart,
    camRotationCurrent,
    mishandlingPressed,
    heightScrewTurn,
  }) => {
    // 1. Sash dual-axis pivot motion + classic fault diagonal hang
    turnPivot.rotation.y = turnAngle;
    tiltPivot.rotation.x = tiltAngle;
    sashGroup.rotation.z = faultRoll;

    // 2. Handle & internal gear pinion rotation (0=down, PI/2=right, PI=up)
    leverPivot.rotation.z = handleAngle;
    gearPinion.rotation.z = handleAngle;

    // 3. Sliding perimeter espagnolette bars (linear translation from gearbox)
    leftBar.position.y = rodSlide;
    topBar.position.x = -rodSlide * 0.7;
    bottomBar.position.x = rodSlide * 0.7;

    // 4. Eccentric cam Summer ↔ Winter rotation
    for (let i = 0; i < camPivots.length; i++) {
      camPivots[i].rotation.x = camRotationCurrent;
    }

    // 5. Mishandling device lever pops out when sash opens or pressed during fault reset
    const sashIsOpen = Math.min(1, turnAngle * 6 + tiltAngle * 6);
    const leverAngle = sashIsOpen * (1 - mishandlingPressed) * 0.42;
    mLeverPivot.rotation.z = -leverAngle;

    // 6. Height adjustment screw visual spin
    heightScrew.rotation.y = heightScrewTurn;

    // 7. Reset exploded offsets to baseline before applying contextual disassembly
    wallGroup.position.set(0, 0, 0);
    frameGroup.position.set(0, 0, 0);
    glazingUnit.position.set(0, 0, 0);
    beadGroup.position.set(0, 0, 0);
    rodGroup.position.set(0, 0, 0);
    strikerGroup.position.set(0, 0, 0);
    rosetteCover.rotation.z = 0;
    rosetteCover.position.z = 0.011;
    screwTop.position.z = -0.002;
    screwBot.position.z = -0.002;
    spindle.position.z = -0.012;
    leverPivot.position.z = 0.022;
    handleGroup.position.z = WIN.sashD / 2;
    lowerCoverCap.position.y = -0.012;
    lPivotPin.position.y = 0.008;
    heightScrew.position.y = 0.024;
    lateralScrew.position.x = -0.014;
    scissorPinGroup.position.y = 0;
    lockTab.position.x = -0.008;
    mishandlingGroup.position.x = -WIN.sashW / 2 - 0.004;
    frameRamp.position.x = frameRampBaseX;
    for (const sMesh of strikerMeshes) {
      sMesh.position.set(
        sMesh.userData.baseX as number,
        sMesh.userData.baseY as number,
        sMesh.userData.baseZ as number,
      );
    }
    trackRail.position.y = 0;

    if (explode > 0.001) {
      if (activePart === 'handle') {
        // Step-by-step Handle Disassembly:
        // 0->0.34: rotate rosette 90° | 0.34->0.68: extract M5 screws | 0.68->1: pull handle & spindle
        const tRos = THREE.MathUtils.smoothstep(explode, 0.05, 0.36);
        const tScr = THREE.MathUtils.smoothstep(explode, 0.32, 0.68);
        const tPul = THREE.MathUtils.smoothstep(explode, 0.62, 1.0);
        rosetteCover.rotation.z = tRos * (Math.PI / 2);
        rosetteCover.position.z = 0.011 + tRos * 0.016 + tPul * 0.032;
        screwTop.position.z = -0.002 + tScr * 0.058 + tPul * 0.02;
        screwBot.position.z = -0.002 + tScr * 0.058 + tPul * 0.02;
        leverPivot.position.z = 0.022 + tPul * 0.088;
        spindle.position.z = -0.012 + tPul * 0.088;
      } else if (activePart === 'lowerHinge') {
        // Lift plastic cap up, back out screws subtly, reveal vertical pin
        const tCap = THREE.MathUtils.smoothstep(explode, 0.05, 0.45);
        const tScr = THREE.MathUtils.smoothstep(explode, 0.40, 0.78);
        const tPin = THREE.MathUtils.smoothstep(explode, 0.72, 1.0);
        lowerCoverCap.position.y = -0.012 + tCap * 0.13;
        heightScrew.position.y = 0.024 + tScr * 0.018;
        lateralScrew.position.x = -0.014 - tScr * 0.018;
        lPivotPin.position.y = 0.008 + tPin * 0.068;
      } else if (activePart === 'scissor') {
        // Push retention tab down, withdraw hinge pin straight down, lift track rail
        const tTab = THREE.MathUtils.smoothstep(explode, 0.05, 0.40);
        const tPin = THREE.MathUtils.smoothstep(explode, 0.35, 0.72);
        const tTrk = THREE.MathUtils.smoothstep(explode, 0.68, 1.0);
        lockTab.position.x = -0.008 - tTab * 0.014;
        scissorPinGroup.position.y = -tPin * 0.068;
        trackRail.position.y = tTrk * 0.032;
      } else if (activePart === 'cams') {
        // Pull striker plates strictly inward along their surface normal away from the frame wall
        const tStr = THREE.MathUtils.smoothstep(explode, 0.55, 1.0);
        for (const sMesh of strikerMeshes) {
          sMesh.position.x = (sMesh.userData.baseX as number) + (sMesh.userData.nx as number) * tStr * 0.048;
          sMesh.position.y = (sMesh.userData.baseY as number) + (sMesh.userData.ny as number) * tStr * 0.048;
          sMesh.position.z = sMesh.userData.baseZ as number;
        }
        rodGroup.position.x = -tStr * 0.018;
      } else if (activePart === 'mishandling') {
        const tSep = THREE.MathUtils.smoothstep(explode, 0.3, 1.0);
        mishandlingGroup.position.x = -WIN.sashW / 2 - 0.004 - tSep * 0.042;
        frameRamp.position.x = frameRampBaseX + tSep * 0.032;
      } else if (activePart === 'glazing') {
        // Glazing bead pops inward, HR++ unit pulls forward toward interior
        const tBead = THREE.MathUtils.smoothstep(explode, 0.1, 0.48);
        const tGlass = THREE.MathUtils.smoothstep(explode, 0.55, 1.0);
        beadGroup.position.z = tBead * 0.095;
        glazingUnit.position.z = tGlass * 0.16;
      } else {
        // Full Overview Exploded Layer Stack along Z
        wallGroup.position.z = -explode * 0.38;
        frameGroup.position.z = -explode * 0.08;
        strikerGroup.position.z = explode * 0.05;
        rodGroup.position.z = explode * 0.08;
        glazingUnit.position.z = explode * 0.24;
        beadGroup.position.z = explode * 0.36;
        handleGroup.position.z = WIN.sashD / 2 + explode * 0.28;
        lowerCoverCap.position.y = -0.012 + explode * 0.09;
      }
    }

    // 8. Articulated Scissor Stay Linkage (aligned cleanly in frameGroup space!)
    root.updateMatrixWorld(true);
    framePivotWorldRef.getWorldPosition(_vA);
    sashTrackAnchor.getWorldPosition(_vB);
    frameGroup.worldToLocal(_vA);
    frameGroup.worldToLocal(_vB);

    _vDir.subVectors(_vB, _vA);
    const len = Math.max(0.08, _vDir.length());
    _vMid.addVectors(_vA, _vB).multiplyScalar(0.5);
    armMain.position.copy(_vMid);
    _quat.setFromUnitVectors(_vUp, _vDir.clone().normalize());
    armMain.quaternion.copy(_quat);
    armMainMesh.scale.y = len;

    // Secondary folding scissor strut connects mid-arm to a point slightly lower on frame top
    _vA.y -= 0.018;
    _vA.x -= 0.045;
    _vDir.subVectors(_vMid, _vA);
    const sLen = Math.max(0.04, _vDir.length());
    armStrut.position.addVectors(_vA, _vMid).multiplyScalar(0.5);
    _quat.setFromUnitVectors(_vUp, _vDir.normalize());
    armStrut.quaternion.copy(_quat);
    armStrutMesh.scale.y = sLen;
    // Suppress unused _vZ warning if not needed
    void _vZ;
  };

  return {
    root,
    wallGroup,
    frameGroup,
    turnPivot,
    tiltPivot,
    sashGroup,
    glazingUnit,
    beadGroup,
    handleSub: {
      group: handleGroup,
      leverPivot,
      rosetteCover,
      screwTop,
      screwBot,
      spindle,
      gearPinion,
    },
    rodSub: {
      group: rodGroup,
      leftBar,
      topBar,
      bottomBar,
      camPivots,
      strikerGroup,
      strikerMeshes,
    },
    scissorSub: {
      frameBracket: scissorFrameBracket,
      pinGroup: scissorPinGroup,
      lockTab,
      armMain,
      armStrut,
      sashTrackAnchor,
      framePivotWorldRef,
      trackRail,
    },
    lowerHingeSub: {
      frameBracket: lowerFrameBracket,
      coverCap: lowerCoverCap,
      heightScrew,
      lateralScrew,
      pivotPin: lPivotPin,
    },
    mishandlingSub: {
      leverPivot: mLeverPivot,
      assemblyGroup: mishandlingGroup,
      frameRamp,
    },
    hotspotAnchors,
    hitProxies,
    updateKinematics,
    dispose: () => {
      for (const g of geometries) g.dispose();
      proxyMat.dispose();
      floorShadowMat.dispose();
    },
  };
}
