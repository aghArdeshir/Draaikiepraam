import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PART_LESSONS, t } from '../data/tutorialData';
import type {
  CamSeason,
  FrameFinish,
  Lang,
  PartId,
  WindowMode,
} from '../types/window';
import { buildWindowAssembly, WIN, type WindowRig } from './buildWindow';
import { createWindowMaterials, type WindowMaterials } from './materials';
import { createProceduralTextures, type ProceduralTextures } from './textures';

interface WindowViewportProps {
  lang: Lang;
  windowMode: WindowMode;
  activePart: PartId;
  xray: boolean;
  explode: number;
  finish: FrameFinish;
  camSeason: CamSeason;
  faultActive: boolean;
  faultStep: number;
  heightScrewAdjust: number;
  drawerOpen: boolean;
  showHotspots: boolean;
  cameraRequestId: number;
  onSelectPart: (partId: PartId) => void;
}

// Reusable scratch objects (zero GC in animation loop)
const _proj = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _tmpP = new THREE.Vector3();
const _tmpO = new THREE.Vector3();
const _eZ = new THREE.Euler(0, 0, 0);
const _eX = new THREE.Euler(0, 0, 0);
const _eY = new THREE.Euler(0, 0, 0);

function getWindowTargets(mode: WindowMode, faultActive: boolean, faultStep: number) {
  if (faultActive) {
    if (faultStep === 0 || faultStep === 1) {
      return {
        turn: 0.24,
        tilt: 0.21,
        roll: 0.048,
        handle: Math.PI,
        rod: 0.022,
        mishandlingPressed: faultStep === 1 ? 1 : 0,
      };
    }
    if (faultStep === 2) {
      return {
        turn: 0.02,
        tilt: 0.04,
        roll: 0.0,
        handle: Math.PI,
        rod: 0.022,
        mishandlingPressed: 1,
      };
    }
  }
  switch (mode) {
    case 'turn':
      return { turn: 0.72, tilt: 0, roll: 0, handle: Math.PI / 2, rod: 0.011, mishandlingPressed: 0 };
    case 'micro':
      return { turn: 0, tilt: 0.052, roll: 0, handle: Math.PI * 0.75, rod: 0.017, mishandlingPressed: 0 };
    case 'tilt':
      return { turn: 0, tilt: 0.24, roll: 0, handle: Math.PI, rod: 0.022, mishandlingPressed: 0 };
    case 'closed':
    default:
      return { turn: 0, tilt: 0, roll: 0, handle: 0, rod: 0, mishandlingPressed: 0 };
  }
}

// Transform a sash-local point & camera offset through the EXACT Two-Axis pivot hierarchy
function transformSashVector(
  localPoint: [number, number, number],
  localOffset: [number, number, number],
  turn: number,
  tilt: number,
  roll: number,
  outTarget: THREE.Vector3,
  outCamPos: THREE.Vector3,
) {
  _eZ.set(0, 0, roll);
  _eX.set(tilt, 0, 0);
  _eY.set(0, turn, 0);

  // Target world position
  _tmpP.set(localPoint[0], localPoint[1], localPoint[2]);
  _tmpP.applyEuler(_eZ);
  _tmpP.x += -WIN.hingeX;
  _tmpP.y += -WIN.sashBottomY;
  _tmpP.z += -0.028;
  _tmpP.applyEuler(_eX);
  _tmpP.y += WIN.sashBottomY;
  _tmpP.applyEuler(_eY);
  _tmpP.x += WIN.hingeX;
  _tmpP.z += 0.056;
  outTarget.copy(_tmpP);

  // Offset direction rotated cleanly with sash
  _tmpO.set(localOffset[0], localOffset[1], localOffset[2]);
  _tmpO.applyEuler(_eZ);
  _tmpO.applyEuler(_eX);
  _tmpO.applyEuler(_eY);
  outCamPos.copy(outTarget).add(_tmpO);
}

// Compute rock-solid camera target & position for any part in any window state
function computePartCamera(
  partId: PartId,
  mode: WindowMode,
  faultActive: boolean,
  faultStep: number,
  drawerOpen: boolean,
  containerWidth: number,
  outPos: THREE.Vector3,
  outLook: THREE.Vector3,
) {
  const tw = getWindowTargets(mode, faultActive, faultStep);
  const isOpen = tw.turn > 0.1 || tw.tilt > 0.1;

  switch (partId) {
    case 'handle': {
      // Frame handle lever, rosette, M5 screws, spindle & gearbox cleanly
      const offset: [number, number, number] = isOpen ? [0.16, 0.05, 0.44] : [0.18, 0.05, 0.48];
      transformSashVector(
        [-WIN.sashW / 2 + 0.036, -0.02, WIN.sashD / 2 + 0.02],
        offset,
        tw.turn,
        tw.tilt,
        tw.roll,
        outLook,
        outPos,
      );
      break;
    }
    case 'cams': {
      if (tw.turn > 0.15) {
        // Sash swung open: stand on the exposed left side looking straight at the brass mushroom cam & dot!
        transformSashVector(
          [-WIN.sashW / 2 - 0.008, 0.26, 0.008],
          [-0.28, 0.05, 0.26],
          tw.turn,
          tw.tilt,
          tw.roll,
          outLook,
          outPos,
        );
      } else {
        // Closed: inspect cam/striker seam from clean interior 3/4
        outLook.set(-WIN.sashW / 2 - 0.005, 0.26, 0.02);
        outPos.set(-0.22, 0.30, 0.42);
      }
      break;
    }
    case 'mishandling': {
      if (tw.turn > 0.15 || faultActive) {
        // Directly frame the amber spring-loaded safety lever on the open sash edge
        transformSashVector(
          [-WIN.sashW / 2 - 0.006, -0.22, 0.022],
          [-0.30, 0.05, 0.26],
          tw.turn,
          tw.tilt,
          tw.roll,
          outLook,
          outPos,
        );
      } else {
        outLook.set(-WIN.sashW / 2 - 0.005, -0.22, 0.025);
        outPos.set(-0.18, -0.18, 0.44);
      }
      break;
    }
    case 'scissor': {
      outLook.set(0.28, WIN.sashH / 2 - 0.01, 0.05);
      outPos.set(-0.08, 0.90, 0.66);
      break;
    }
    case 'lowerHinge': {
      outLook.set(WIN.hingeX, WIN.sashBottomY + 0.01, 0.06);
      outPos.set(WIN.hingeX + 0.28, WIN.sashBottomY + 0.24, 0.46);
      break;
    }
    case 'glazing': {
      // Exterior (-Z) view framing bottom weep drainage slots & HR++ edge
      outLook.set(0, -WIN.frameH / 2 + 0.10, -0.06);
      outPos.set(-0.42, -0.28, -1.16);
      break;
    }
    case 'overview':
    default: {
      outLook.set(0, 0.01, 0);
      outPos.set(1.18, 0.22, 2.38);
      break;
    }
  }

  // View-aligned horizontal shift when the right drawer is open on desktop
  // so the zoomed-in part always lands dead-center in the visible canvas!
  if (drawerOpen && containerWidth >= 860) {
    _fwd.subVectors(outLook, outPos);
    const dist = _fwd.length();
    _fwd.normalize();
    _right.crossVectors(_fwd, _upVec).normalize();
    // Slight shift toward camera-right moves the subject toward screen-left
    const shift = dist * 0.17;
    outPos.addScaledVector(_right, shift);
    outLook.addScaledVector(_right, shift);
  }
}

export function WindowViewport({
  lang,
  windowMode,
  activePart,
  xray,
  explode,
  finish,
  camSeason,
  faultActive,
  faultStep,
  heightScrewAdjust,
  drawerOpen,
  showHotspots,
  cameraRequestId,
  onSelectPart,
}: WindowViewportProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const hotspotRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [webglError, setWebglError] = useState(false);

  const stateRef = useRef({
    windowMode,
    activePart,
    xray,
    explode,
    finish,
    camSeason,
    faultActive,
    faultStep,
    heightScrewAdjust,
    drawerOpen,
    showHotspots,
    onSelectPart,
  });
  stateRef.current = {
    windowMode,
    activePart,
    xray,
    explode,
    finish,
    camSeason,
    faultActive,
    faultStep,
    heightScrewAdjust,
    drawerOpen,
    showHotspots,
    onSelectPart,
  };

  const engineApiRef = useRef<{
    triggerCamera: () => void;
    requestRender: () => void;
    applyFinish: (f: FrameFinish) => void;
    applyXray: (x: boolean) => void;
    applyHighlight: (p: PartId) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e6eaef');
    scene.fog = new THREE.Fog('#e6eaef', 6.5, 16);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.04,
      30,
    );
    camera.position.set(1.18, 0.22, 2.38);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.26;
    controls.maxDistance = 5.4;
    controls.maxPolarAngle = Math.PI * 0.88;
    controls.minPolarAngle = Math.PI * 0.12;
    controls.target.set(0, 0.01, 0);

    const hemi = new THREE.HemisphereLight('#f4f8ff', '#cbd2d9', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff6e9', 2.0);
    keyLight.position.set(2.8, 3.6, 3.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    const d = 1.8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#dcebff', 1.15);
    fillLight.position.set(-2.6, 2.2, -3.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#ffffff', 0.65);
    rimLight.position.set(-2.2, 1.5, 2.5);
    scene.add(rimLight);

    const floorGeo = new THREE.PlaneGeometry(24, 24);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#dde2e8',
      roughness: 0.94,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.99;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures: ProceduralTextures = createProceduralTextures(maxAniso);
    const materials: WindowMaterials = createWindowMaterials(textures, isSoftwareGl);
    const rig: WindowRig = buildWindowAssembly(materials, textures);
    scene.add(rig.root);

    materials.setFinish(stateRef.current.finish);
    materials.setXray(stateRef.current.xray);
    materials.setHighlightPart(stateRef.current.activePart);

    const anim = {
      turn: 0,
      tilt: 0,
      roll: 0,
      handle: 0,
      rod: 0,
      explode: 0,
      camRot: 0,
      mishandlingPressed: 0,
      heightScrewTurn: 0,
      cameraTransitionActive: false,
    };

    const triggerCamera = () => {
      const s = stateRef.current;
      computePartCamera(
        s.activePart,
        s.windowMode,
        s.faultActive,
        s.faultStep,
        s.drawerOpen,
        container.clientWidth,
        _targetPos,
        _targetLook,
      );
      anim.cameraTransitionActive = true;
      requestRender();
    };

    const onControlStart = () => {
      anim.cameraTransitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const updateHotspotDom = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const show = stateRef.current.showHotspots && stateRef.current.explode < 0.75;
      rig.root.updateMatrixWorld(true);

      for (const lesson of PART_LESSONS) {
        if (lesson.id === 'overview') continue;
        const el = hotspotRefs.current[lesson.id];
        if (!el) continue;
        if (!show) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const anchor = rig.hotspotAnchors[lesson.id];
        anchor.getWorldPosition(_proj);
        _proj.project(camera);

        const inFront = _proj.z >= -1 && _proj.z <= 1;
        const sx = (_proj.x * 0.5 + 0.5) * w;
        const sy = (-_proj.y * 0.5 + 0.5) * h;
        const onScreen = sx > 24 && sx < w - 24 && sy > 70 && sy < h - 85;

        if (inFront && onScreen) {
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          el.style.opacity = stateRef.current.activePart === lesson.id ? '1' : '0.9';
          el.style.pointerEvents = 'auto';
        } else {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        }
      }
    };

    const tickFrame = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = stateRef.current;
      const targetWin = getWindowTargets(s.windowMode, s.faultActive, s.faultStep);
      const targetCamRot = s.camSeason === 'winter' ? Math.PI : 0;
      const targetHeightScrew = s.heightScrewAdjust * Math.PI;
      const lambda = isSoftwareGl ? 18 : 7.5;

      anim.turn = THREE.MathUtils.damp(anim.turn, targetWin.turn, lambda, dt);
      anim.tilt = THREE.MathUtils.damp(anim.tilt, targetWin.tilt, lambda, dt);
      anim.roll = THREE.MathUtils.damp(anim.roll, targetWin.roll, lambda, dt);
      anim.handle = THREE.MathUtils.damp(anim.handle, targetWin.handle, lambda * 1.3, dt);
      anim.rod = THREE.MathUtils.damp(anim.rod, targetWin.rod, lambda * 1.3, dt);
      anim.explode = THREE.MathUtils.damp(anim.explode, s.explode, lambda, dt);
      anim.camRot = THREE.MathUtils.damp(anim.camRot, targetCamRot, lambda * 1.1, dt);
      anim.mishandlingPressed = THREE.MathUtils.damp(
        anim.mishandlingPressed,
        targetWin.mishandlingPressed,
        lambda * 1.4,
        dt,
      );
      anim.heightScrewTurn = THREE.MathUtils.damp(
        anim.heightScrewTurn,
        targetHeightScrew,
        lambda,
        dt,
      );

      rig.updateKinematics({
        turnAngle: anim.turn,
        tiltAngle: anim.tilt,
        faultRoll: anim.roll,
        handleAngle: anim.handle,
        rodSlide: anim.rod,
        explode: anim.explode,
        activePart: s.activePart,
        camSeason: s.camSeason,
        camRotationCurrent: anim.camRot,
        mishandlingPressed: anim.mishandlingPressed,
        heightScrewTurn: anim.heightScrewTurn,
      });

      let needsMore = false;
      if (
        Math.abs(anim.turn - targetWin.turn) > 0.001 ||
        Math.abs(anim.tilt - targetWin.tilt) > 0.001 ||
        Math.abs(anim.roll - targetWin.roll) > 0.001 ||
        Math.abs(anim.handle - targetWin.handle) > 0.002 ||
        Math.abs(anim.rod - targetWin.rod) > 0.0002 ||
        Math.abs(anim.explode - s.explode) > 0.001 ||
        Math.abs(anim.camRot - targetCamRot) > 0.004 ||
        Math.abs(anim.mishandlingPressed - targetWin.mishandlingPressed) > 0.005 ||
        Math.abs(anim.heightScrewTurn - targetHeightScrew) > 0.004
      ) {
        needsMore = true;
      }

      if (anim.cameraTransitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 6.4, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 6.4, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 6.4, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6.4, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6.4, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6.4, dt);

        if (
          camera.position.distanceTo(_targetPos) < 0.006 &&
          controls.target.distanceTo(_targetLook) < 0.005
        ) {
          anim.cameraTransitionActive = false;
        } else {
          needsMore = true;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      updateHotspotDom();

      const done = () => {
        renderBusy = false;
        if (renderDirty || needsMore) {
          requestRender();
        }
      };
      if (isSoftwareGl) afterDraw(done);
      else done();
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      renderDirty = false;
      frameId = requestAnimationFrame(tickFrame);
    };

    controls.addEventListener('change', requestRender);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rig.hitProxies, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as PartId;
        if (partId) {
          stateRef.current.onSelectPart(partId);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    engineApiRef.current = {
      triggerCamera,
      requestRender,
      applyFinish: (f) => {
        materials.setFinish(f);
        requestRender();
      },
      applyXray: (x) => {
        materials.setXray(x);
        requestRender();
      },
      applyHighlight: (p) => {
        materials.setHighlightPart(p);
        requestRender();
      },
    };

    triggerCamera();
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      rig.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      materials.dispose();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    engineApiRef.current?.requestRender();
  }, [windowMode, explode, camSeason, faultActive, faultStep, heightScrewAdjust, showHotspots]);

  useEffect(() => {
    engineApiRef.current?.applyFinish(finish);
  }, [finish]);

  useEffect(() => {
    engineApiRef.current?.applyXray(xray);
  }, [xray]);

  useEffect(() => {
    engineApiRef.current?.applyHighlight(activePart);
    engineApiRef.current?.triggerCamera();
  }, [activePart, drawerOpen, cameraRequestId]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#e6eaef] p-8 text-center">
        <div className="rounded-lg border border-slate-300 bg-white px-6 py-4 text-sm text-slate-800 shadow-sm">
          WebGL unavailable
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#e6eaef]">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {PART_LESSONS.filter((l) => l.id !== 'overview').map((lesson) => {
          const isActive = activePart === lesson.id;
          return (
            <button
              key={lesson.id}
              type="button"
              ref={(el) => {
                hotspotRefs.current[lesson.id] = el;
              }}
              onClick={() => onSelectPart(lesson.id)}
              style={{
                opacity: 0,
                transition: 'opacity 180ms ease, background-color 180ms ease, border-color 180ms ease',
              }}
              className={`absolute left-0 top-0 flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium shadow-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-600 ${
                isActive
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-300 bg-white/95 text-slate-900 hover:border-blue-600 hover:text-blue-700'
              }`}
            >
              <span className={`font-mono text-[10px] tabular-nums ${isActive ? 'text-blue-100' : 'text-slate-500'}`}>
                {lesson.index}
              </span>
              <span>{t(lesson.shortLabel, lang)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
