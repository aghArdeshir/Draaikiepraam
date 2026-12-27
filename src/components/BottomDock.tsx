import { ChevronDown, ChevronUp, Eye } from 'lucide-react';
import { FRAME_FINISHES, UI_TEXT, t } from '../data/tutorialData';
import type { FrameFinish, Lang, WindowMode } from '../types/window';

interface BottomDockProps {
  lang: Lang;
  collapsed: boolean;
  onToggleCollapse: () => void;
  windowMode: WindowMode;
  onChangeMode: (mode: WindowMode) => void;
  xray: boolean;
  onToggleXray: () => void;
  explode: number;
  onChangeExplode: (value: number) => void;
  finish: FrameFinish;
  onChangeFinish: (finish: FrameFinish) => void;
  showHotspots: boolean;
  onToggleHotspots: () => void;
  faultActive: boolean;
}

const MODES: Array<{ id: WindowMode; angle: string }> = [
  { id: 'closed', angle: '0°' },
  { id: 'turn', angle: '90°' },
  { id: 'micro', angle: '135°' },
  { id: 'tilt', angle: '180°' },
];

export function BottomDock({
  lang,
  collapsed,
  onToggleCollapse,
  windowMode,
  onChangeMode,
  xray,
  onToggleXray,
  explode,
  onChangeExplode,
  finish,
  onChangeFinish,
  showHotspots,
  onToggleHotspots,
  faultActive,
}: BottomDockProps) {
  return (
    <div
      className="pointer-events-none fixed bottom-4 left-1/2 z-20 flex w-[min(860px,95vw)] flex-col items-center"
      style={{
        transform: collapsed
          ? 'translate(-50%, calc(100% - 34px))'
          : 'translate(-50%, 0)',
        transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 flex items-center gap-1 rounded-t-md border border-b-0 border-slate-300 bg-[#f7f8fa]/95 px-3 py-1 text-[11px] font-medium text-slate-700 hover:bg-white hover:text-slate-900"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>{t(UI_TEXT.showControls, lang)}</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>{t(UI_TEXT.hideControls, lang)}</span>
          </>
        )}
      </button>

      <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-slate-300/90 bg-[#f8f9fb]/96 px-4 py-2 shadow-sm">
        {/* Handle Mode selector */}
        <div className="flex items-center gap-1 rounded-md bg-slate-200/75 p-0.5">
          {MODES.map((m) => {
            const active = !faultActive && windowMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMode(m.id)}
                className={`flex items-center gap-1 whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <span>{t(UI_TEXT.modes[m.id], lang)}</span>
                <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                  {m.angle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Explode slider */}
        <div className="flex min-w-[155px] flex-1 items-center gap-2.5 max-w-[210px]">
          <label
            htmlFor="explode-slider"
            className="whitespace-nowrap shrink-0 text-xs font-medium text-slate-700"
          >
            {t(UI_TEXT.disassemble, lang)}
          </label>
          <input
            id="explode-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(explode * 100)}
            onChange={(e) => onChangeExplode(Number(e.target.value) / 100)}
            className="workshop-slider w-full"
          />
          <span className="w-8 text-right font-mono text-[11px] text-slate-600 tabular-nums">
            {Math.round(explode * 100)}%
          </span>
        </div>

        {/* Utilities (no sound button!) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleXray}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              xray
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-900'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{t(UI_TEXT.xray, lang)}</span>
          </button>

          <button
            type="button"
            onClick={onToggleHotspots}
            className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              showHotspots
                ? 'border-slate-400 bg-slate-100 text-slate-900'
                : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(UI_TEXT.labels, lang)}
          </button>

          <div
            className="flex items-center gap-1.5 border-l border-slate-300 pl-2"
            role="group"
            aria-label="Finish"
          >
            {FRAME_FINISHES.map((spec) => {
              const active = finish === spec.id;
              return (
                <button
                  key={spec.id}
                  type="button"
                  title={`${t(spec.name, lang)} (${spec.code})`}
                  aria-label={`${t(spec.name, lang)} (${spec.code})`}
                  onClick={() => onChangeFinish(spec.id)}
                  className={`h-5 w-5 rounded-full border transition-transform ${
                    active
                      ? 'scale-110 border-blue-700 ring-2 ring-blue-200'
                      : 'border-slate-400 hover:scale-105'
                  }`}
                  style={{ backgroundColor: spec.hex }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
