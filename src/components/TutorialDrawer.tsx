import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  RotateCcw,
  Wrench,
  X,
} from 'lucide-react';
import {
  PART_LESSONS,
  TROUBLESHOOTING_GUIDES,
  UI_TEXT,
  VIDEO_LINKS,
  getPartLesson,
  t,
} from '../data/tutorialData';
import type {
  AppSection,
  CamSeason,
  Lang,
  PartId,
} from '../types/window';

interface TutorialDrawerProps {
  lang: Lang;
  open: boolean;
  onClose: () => void;
  section: AppSection;
  onChangeSection: (s: AppSection) => void;
  activePart: PartId;
  onSelectPart: (partId: PartId) => void;
  explode: number;
  onChangeExplode: (v: number) => void;
  camSeason: CamSeason;
  onChangeCamSeason: (season: CamSeason) => void;
  heightScrewAdjust: number;
  onAdjustHeightScrew: (delta: number) => void;
  activeTroubleId: string | null;
  troubleStepIdx: number;
  onSelectTroubleGuide: (id: string) => void;
  onChangeTroubleStep: (stepIdx: number) => void;
  onClearTroubleGuide: () => void;
}

export function TutorialDrawer({
  lang,
  open,
  onClose,
  section,
  onChangeSection,
  activePart,
  onSelectPart,
  explode,
  onChangeExplode,
  camSeason,
  onChangeCamSeason,
  heightScrewAdjust,
  onAdjustHeightScrew,
  activeTroubleId,
  troubleStepIdx,
  onSelectTroubleGuide,
  onChangeTroubleStep,
  onClearTroubleGuide,
}: TutorialDrawerProps) {
  if (!open) return null;

  const lesson = getPartLesson(activePart);
  const disSteps = lesson.disassemblySteps;
  const currentDisIdx = disSteps.reduce((best, step, i) => {
    return Math.abs(explode - step.explodeValue) <
      Math.abs(explode - disSteps[best].explodeValue)
      ? i
      : best;
  }, 0);

  const activeTrouble = TROUBLESHOOTING_GUIDES.find((g) => g.id === activeTroubleId) || null;

  const heading =
    section === 'troubleshoot'
      ? activeTrouble
        ? t(activeTrouble.title, lang)
        : t(UI_TEXT.panelFix, lang)
      : section === 'videos'
      ? t(UI_TEXT.panelVideos, lang)
      : t(lesson.title, lang);

  const kicker =
    section === 'disassemble'
      ? `${lesson.index} · ${t(UI_TEXT.panelDisassemble, lang)}`
      : section === 'troubleshoot'
      ? t(UI_TEXT.panelFix, lang)
      : section === 'videos'
      ? 'HEBO Kozijnen · YouTube'
      : `${lesson.index} · ${t(UI_TEXT.panelParts, lang)}`;

  return (
    <aside
      aria-label="Guide panel"
      className="pointer-events-auto fixed bottom-24 right-4 top-[70px] z-10 flex w-[min(346px,calc(100vw-32px))] flex-col overflow-hidden rounded-lg border border-slate-300/95 bg-[#f8f9fb]/97 shadow-sm"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[10px] text-slate-500">{kicker}</div>
          <div className="mt-1 flex items-center gap-2">
            {section === 'troubleshoot' && activeTrouble && (
              <button
                type="button"
                onClick={onClearTroubleGuide}
                title={t(UI_TEXT.backToProblems, lang)}
                aria-label={t(UI_TEXT.backToProblems, lang)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-900 shadow-sm transition-colors hover:border-blue-600 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-700"
              >
                <ArrowLeft className="h-4 w-4 stroke-[2.4]" />
              </button>
            )}
            <h2 className="truncate text-[15px] font-semibold tracking-tight text-slate-900">
              {heading}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="drawer-scroll flex-1 overflow-y-auto px-4 py-3 text-xs text-slate-700">
        {/* Compact Part Selector for Parts / Disassemble */}
        {(section === 'mechanisms' || section === 'disassemble' || section === 'explore') && (
          <div className="mb-3 flex flex-wrap gap-1 border-b border-slate-200 pb-3">
            {PART_LESSONS.map((p) => {
              const selected = activePart === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPart(p.id)}
                  className={`whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                    selected
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-200/70 text-slate-700 hover:bg-slate-300/70'
                  }`}
                >
                  {t(p.shortLabel, lang)}
                </button>
              );
            })}
          </div>
        )}

        {/* PARTS VIEW (Minimal names + tool + spec only) */}
        {(section === 'mechanisms' || section === 'explore') && (
          <div className="space-y-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 rounded-md border border-slate-200 bg-white p-3">
              <dt className="flex items-center gap-1 font-medium text-slate-500">
                <Wrench className="h-3 w-3" />
                <span>{t(UI_TEXT.tools, lang)}</span>
              </dt>
              <dd className="text-right font-mono text-[11px] text-slate-900">
                {t(lesson.tools, lang)}
              </dd>
              <dt className="font-medium text-slate-500">{t(UI_TEXT.spec, lang)}</dt>
              <dd className="text-right font-mono text-[11px] text-slate-900">
                {t(lesson.spec, lang)}
              </dd>
            </dl>

            {activePart === 'cams' && (
              <div className="rounded-md border border-slate-200 bg-white p-3">
                <div className="text-[11px] font-semibold text-slate-900">
                  {t(UI_TEXT.camMode, lang)}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1 rounded bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => onChangeCamSeason('summer')}
                    className={`rounded py-1.5 text-[11px] font-medium ${
                      camSeason === 'summer'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    {t(UI_TEXT.summer, lang)}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeCamSeason('winter')}
                    className={`rounded py-1.5 text-[11px] font-medium ${
                      camSeason === 'winter'
                        ? 'bg-white text-amber-800 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    {t(UI_TEXT.winter, lang)}
                  </button>
                </div>
              </div>
            )}

            {activePart === 'lowerHinge' && (
              <div className="rounded-md border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-900">
                    {t(UI_TEXT.heightScrew, lang)}
                  </span>
                  <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                    {(heightScrewAdjust * 0.5).toFixed(1)} mm
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onAdjustHeightScrew(-1)}
                    className="rounded border border-slate-300 bg-slate-50 py-1.5 text-[11px] font-medium text-slate-800 hover:bg-slate-100"
                  >
                    {t(UI_TEXT.lower, lang)}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustHeightScrew(1)}
                    className="rounded bg-blue-700 py-1.5 text-[11px] font-medium text-white hover:bg-blue-800"
                  >
                    {t(UI_TEXT.raise, lang)}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => onChangeSection('disassemble')}
              className="flex w-full items-center justify-center gap-1.5 rounded-md bg-blue-700 py-2 text-xs font-medium text-white hover:bg-blue-800"
            >
              <span>{t(UI_TEXT.disassembleBtn, lang)}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* DISASSEMBLE VIEW (Step-by-step minimal labels) */}
        {section === 'disassemble' && (
          <div className="space-y-3">
            <ol className="space-y-1.5">
              {disSteps.map((step, i) => {
                const isCurrent = i === currentDisIdx;
                return (
                  <li key={step.label.en}>
                    <button
                      type="button"
                      onClick={() => onChangeExplode(step.explodeValue)}
                      className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
                        isCurrent
                          ? 'border-blue-700 bg-white font-semibold text-slate-900 shadow-sm'
                          : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                          {i + 1}
                        </span>
                        <span>{t(step.label, lang)}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] font-normal text-slate-500">
                        {t(step.tool, lang)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                disabled={currentDisIdx === 0}
                onClick={() =>
                  onChangeExplode(disSteps[Math.max(0, currentDisIdx - 1)].explodeValue)
                }
                className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t(UI_TEXT.prev, lang)}</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeExplode(0)}
                className="flex items-center gap-1 rounded px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>0%</span>
              </button>

              <button
                type="button"
                disabled={currentDisIdx === disSteps.length - 1}
                onClick={() =>
                  onChangeExplode(
                    disSteps[Math.min(disSteps.length - 1, currentDisIdx + 1)].explodeValue,
                  )
                }
                className="flex items-center gap-1 rounded bg-blue-700 px-2.5 py-1.5 text-[11px] font-medium text-white disabled:opacity-40"
              >
                <span>{t(UI_TEXT.next, lang)}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* TROUBLESHOOT VIEW (Interactive step-by-step zoom walkthroughs!) */}
        {section === 'troubleshoot' && !activeTrouble && (
          <ul className="space-y-2">
            {TROUBLESHOOTING_GUIDES.map((guide) => (
              <li key={guide.id}>
                <button
                  type="button"
                  onClick={() => onSelectTroubleGuide(guide.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-blue-600"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {t(guide.title, lang)}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                      {t(guide.tools, lang)} · {guide.steps.length}×
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {section === 'troubleshoot' && activeTrouble && (
          <div className="space-y-3">
            <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 tabular-nums">
              <span>
                {t(UI_TEXT.stepOf, lang)} {troubleStepIdx + 1} / {activeTrouble.steps.length}
              </span>
              <span>{t(activeTrouble.tools, lang)}</span>
            </div>

            <ol className="space-y-1.5">
              {activeTrouble.steps.map((st, idx) => {
                const active = idx === troubleStepIdx;
                return (
                  <li key={st.label.en}>
                    <button
                      type="button"
                      onClick={() => onChangeTroubleStep(idx)}
                      className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-blue-700 bg-white text-slate-900 shadow-sm'
                          : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`flex items-center gap-2 ${active ? 'font-semibold' : ''}`}>
                          <span className={`font-mono text-[10px] tabular-nums ${active ? 'text-blue-700' : 'text-slate-400'}`}>
                            {idx + 1}
                          </span>
                          <span>{t(st.label, lang)}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] font-normal text-slate-500">
                          {t(st.tool, lang)}
                        </span>
                      </div>
                      {active && (
                        <p className="mt-1.5 pl-4 text-[11.5px] leading-relaxed text-slate-600">
                          {t(st.detail, lang)}
                        </p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                disabled={troubleStepIdx === 0}
                onClick={() => onChangeTroubleStep(Math.max(0, troubleStepIdx - 1))}
                className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t(UI_TEXT.prev, lang)}</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeTroubleStep(0)}
                className="flex items-center gap-1 rounded px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t(UI_TEXT.start, lang)}</span>
              </button>

              <button
                type="button"
                disabled={troubleStepIdx === activeTrouble.steps.length - 1}
                onClick={() =>
                  onChangeTroubleStep(
                    Math.min(activeTrouble.steps.length - 1, troubleStepIdx + 1),
                  )
                }
                className="flex items-center gap-1 rounded bg-blue-700 px-2.5 py-1.5 text-[11px] font-medium text-white disabled:opacity-40"
              >
                <span>{t(UI_TEXT.next, lang)}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* CLEAN YOUTUBE VIDEO LINKS */}
        {section === 'videos' && (
          <ul className="space-y-1.5">
            {VIDEO_LINKS.map((v) => (
              <li key={v.id}>
                <a
                  href={v.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-slate-900 transition-colors hover:border-blue-600 hover:text-blue-700"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {v.index}
                    </span>
                    <span className="truncate font-medium">{t(v.title, lang)}</span>
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
