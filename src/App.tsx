import { useCallback, useEffect, useState } from 'react';
import { BottomDock } from './components/BottomDock';
import { TopBar } from './components/TopBar';
import { TutorialDrawer } from './components/TutorialDrawer';
import {
  TROUBLESHOOTING_GUIDES,
  UI_TEXT,
  getPartLesson,
  t,
} from './data/tutorialData';
import { WindowViewport } from './scene/WindowViewport';
import type {
  AppSection,
  CamSeason,
  FrameFinish,
  Lang,
  PartId,
  WindowMode,
} from './types/window';

export default function App() {
  const [lang, setLang] = useState<Lang>('en');
  const [section, setSection] = useState<AppSection>('explore');
  const [activePart, setActivePart] = useState<PartId>('overview');
  const [windowMode, setWindowMode] = useState<WindowMode>('closed');
  const [xray, setXray] = useState(false);
  const [explode, setExplode] = useState(0);
  const [finish, setFinish] = useState<FrameFinish>('ral9010');
  const [camSeason, setCamSeason] = useState<CamSeason>('summer');
  const [heightScrewAdjust, setHeightScrewAdjust] = useState(0);
  const [faultActive, setFaultActive] = useState(false);
  const [faultStep, setFaultStep] = useState(0);
  const [activeTroubleId, setActiveTroubleId] = useState<string | null>(null);
  const [troubleStepIdx, setTroubleStepIdx] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showHotspots, setShowHotspots] = useState(true);
  const [cameraRequestId, setCameraRequestId] = useState(0);

  // H key hides/shows bottom dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const bumpCamera = useCallback(() => {
    setCameraRequestId((n) => n + 1);
  }, []);

  const applyTroubleStep = useCallback(
    (guideId: string, idx: number) => {
      const guide = TROUBLESHOOTING_GUIDES.find((g) => g.id === guideId);
      if (!guide) return;
      const step = guide.steps[Math.max(0, Math.min(idx, guide.steps.length - 1))];
      setActiveTroubleId(guideId);
      setTroubleStepIdx(idx);
      setActivePart(step.partId);
      setWindowMode(step.windowMode);
      setXray(Boolean(step.xray));
      setExplode(step.explode ?? 0);
      if (step.camSeason) setCamSeason(step.camSeason);
      if (typeof step.heightScrewAdjust === 'number') {
        setHeightScrewAdjust(step.heightScrewAdjust);
      }
      setFaultActive(Boolean(step.faultActive));
      setFaultStep(step.faultStep ?? 0);
      setDrawerOpen(true);
      bumpCamera();
    },
    [bumpCamera],
  );

  // Always reset disassembly to 0% when switching parts!
  const handleSelectPart = useCallback(
    (partId: PartId) => {
      const lesson = getPartLesson(partId);
      setActiveTroubleId(null);
      setTroubleStepIdx(0);
      setFaultActive(false);
      setFaultStep(0);
      setExplode(0); // Always start from scratch (assembled)
      setActivePart(partId);
      setWindowMode(lesson.recommendedMode);
      setXray(Boolean(lesson.recommendedXray));
      setDrawerOpen(true);
      if (section === 'explore' || section === 'troubleshoot' || section === 'videos') {
        setSection('mechanisms');
      }
      bumpCamera();
    },
    [section, bumpCamera],
  );

  const handleChangeSection = useCallback(
    (next: AppSection) => {
      setSection(next);
      setFaultActive(false);
      setFaultStep(0);
      setActiveTroubleId(null);
      setTroubleStepIdx(0);

      if (next === 'explore') {
        setActivePart('overview');
        setDrawerOpen(false);
        setExplode(0);
        setXray(false);
        setWindowMode('closed');
        bumpCamera();
      } else if (next === 'mechanisms') {
        const targetPart: PartId = activePart === 'overview' ? 'handle' : activePart;
        const lesson = getPartLesson(targetPart);
        setActivePart(targetPart);
        setExplode(0);
        setWindowMode(lesson.recommendedMode);
        setXray(Boolean(lesson.recommendedXray));
        setDrawerOpen(true);
        bumpCamera();
      } else if (next === 'disassemble') {
        const targetPart: PartId = activePart === 'overview' ? 'handle' : activePart;
        const lesson = getPartLesson(targetPart);
        setActivePart(targetPart);
        setExplode(0); // Always start assembled when entering Disassemble
        setWindowMode(lesson.recommendedMode);
        setXray(false);
        setDrawerOpen(true);
        bumpCamera();
      } else if (next === 'troubleshoot') {
        setExplode(0);
        setXray(false);
        setDrawerOpen(true);
        setActivePart('overview');
        setWindowMode('closed');
        bumpCamera();
      } else if (next === 'videos') {
        setExplode(0);
        setDrawerOpen(true);
      }
    },
    [activePart, bumpCamera],
  );

  const handleChangeMode = useCallback(
    (mode: WindowMode) => {
      setFaultActive(false);
      setFaultStep(0);
      setWindowMode(mode);
      if (activePart === 'cams' || activePart === 'handle' || activePart === 'mishandling') {
        bumpCamera();
      }
    },
    [activePart, bumpCamera],
  );

  const handleResetView = useCallback(() => {
    setFaultActive(false);
    setFaultStep(0);
    setActiveTroubleId(null);
    setTroubleStepIdx(0);
    setExplode(0);
    setXray(false);
    setWindowMode('closed');
    setActivePart('overview');
    setSection('explore');
    setDrawerOpen(false);
    bumpCamera();
  }, [bumpCamera]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#e6eaef] text-slate-900">
      <TopBar
        lang={lang}
        onChangeLang={setLang}
        section={section}
        onChangeSection={handleChangeSection}
        onResetView={handleResetView}
      />

      <main className="h-full w-full pt-14">
        <WindowViewport
          lang={lang}
          windowMode={windowMode}
          activePart={activePart}
          xray={xray}
          explode={explode}
          finish={finish}
          camSeason={camSeason}
          faultActive={faultActive}
          faultStep={faultStep}
          heightScrewAdjust={heightScrewAdjust}
          drawerOpen={drawerOpen}
          showHotspots={showHotspots}
          cameraRequestId={cameraRequestId}
          onSelectPart={handleSelectPart}
        />
      </main>

      {/* Minimal top-left title when unobstructed */}
      {!drawerOpen && (
        <div className="pointer-events-none fixed left-5 top-[70px] z-10 md:left-7">
          <h1 className="text-base font-semibold tracking-tight text-slate-900">
            {t(UI_TEXT.subtitle, lang)}
          </h1>
        </div>
      )}

      <TutorialDrawer
        lang={lang}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        section={section}
        onChangeSection={handleChangeSection}
        activePart={activePart}
        onSelectPart={handleSelectPart}
        explode={explode}
        onChangeExplode={setExplode}
        camSeason={camSeason}
        onChangeCamSeason={setCamSeason}
        heightScrewAdjust={heightScrewAdjust}
        onAdjustHeightScrew={(delta) =>
          setHeightScrewAdjust((prev) => Math.max(-4, Math.min(6, prev + delta)))
        }
        activeTroubleId={activeTroubleId}
        troubleStepIdx={troubleStepIdx}
        onSelectTroubleGuide={(id) => applyTroubleStep(id, 0)}
        onChangeTroubleStep={(idx) => {
          if (activeTroubleId) applyTroubleStep(activeTroubleId, idx);
        }}
        onClearTroubleGuide={() => {
          setActiveTroubleId(null);
          setTroubleStepIdx(0);
          setFaultActive(false);
          setFaultStep(0);
          setExplode(0);
          setActivePart('overview');
          setWindowMode('closed');
          bumpCamera();
        }}
      />

      <BottomDock
        lang={lang}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        windowMode={windowMode}
        onChangeMode={handleChangeMode}
        xray={xray}
        onToggleXray={() => setXray((x) => !x)}
        explode={explode}
        onChangeExplode={setExplode}
        finish={finish}
        onChangeFinish={setFinish}
        showHotspots={showHotspots}
        onToggleHotspots={() => setShowHotspots((s) => !s)}
        faultActive={faultActive}
      />
    </div>
  );
}
