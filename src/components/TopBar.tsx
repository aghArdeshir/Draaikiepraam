import { UI_TEXT, t } from '../data/tutorialData';
import type { AppSection, Lang } from '../types/window';

interface TopBarProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  section: AppSection;
  onChangeSection: (s: AppSection) => void;
  onResetView: () => void;
}

const NAV_IDS: AppSection[] = [
  'explore',
  'mechanisms',
  'disassemble',
  'troubleshoot',
  'videos',
];

export function TopBar({
  lang,
  onChangeLang,
  section,
  onChangeSection,
  onResetView,
}: TopBarProps) {
  return (
    <header className="pointer-events-auto fixed left-0 right-0 top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-300/85 bg-[#f7f8fa]/95 px-4 md:gap-8 md:px-7">
      {/* Zone 1: Wordmark */}
      <button
        type="button"
        onClick={() => onChangeSection('explore')}
        className="whitespace-nowrap shrink-0 text-[16px] font-semibold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-700"
      >
        {t(UI_TEXT.brand, lang)}
      </button>

      {/* Zone 2: 5 concise single-line nav links */}
      <nav
        aria-label="Sections"
        className="flex items-center gap-3 overflow-x-auto md:gap-6"
      >
        {NAV_IDS.map((id) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeSection(id)}
              className={`relative h-14 whitespace-nowrap shrink-0 text-[12px] md:text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 ${
                active ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t(UI_TEXT.nav[id], lang)}
              {active && (
                <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-700" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Compact EN/NL toggle + Reset */}
      <div className="flex shrink-0 items-center gap-2">
        <div
          role="group"
          aria-label="Language"
          className="flex items-center rounded border border-slate-300 bg-slate-100 p-0.5 text-[11px] font-medium"
        >
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`rounded-sm px-1.5 py-0.5 transition-colors ${
              lang === 'en'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('nl')}
            className={`rounded-sm px-1.5 py-0.5 transition-colors ${
              lang === 'nl'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            NL
          </button>
        </div>

        <button
          type="button"
          onClick={onResetView}
          className="whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          {t(UI_TEXT.resetView, lang)}
        </button>
      </div>
    </header>
  );
}
