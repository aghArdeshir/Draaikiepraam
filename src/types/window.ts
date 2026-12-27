export type Lang = 'en' | 'nl';

export type WindowMode = 'closed' | 'turn' | 'micro' | 'tilt';

export type AppSection =
  | 'explore'
  | 'mechanisms'
  | 'disassemble'
  | 'troubleshoot'
  | 'videos';

export type FrameFinish = 'ral9010' | 'ral7016' | 'ral6009';

export type PartId =
  | 'overview'
  | 'handle'
  | 'scissor'
  | 'lowerHinge'
  | 'cams'
  | 'mishandling'
  | 'glazing';

export type CamSeason = 'summer' | 'winter';

export interface LocalizedText {
  en: string;
  nl: string;
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  openShiftX?: number;
}

export interface DisassemblyStep {
  label: LocalizedText;
  tool: LocalizedText;
  explodeValue: number;
}

export interface PartLesson {
  id: PartId;
  index: string;
  title: LocalizedText;
  shortLabel: LocalizedText;
  tools: LocalizedText;
  spec: LocalizedText;
  recommendedMode: WindowMode;
  recommendedXray?: boolean;
  disassemblySteps: DisassemblyStep[];
}

export interface TroubleStep {
  label: LocalizedText;
  detail: LocalizedText;
  tool: LocalizedText;
  partId: PartId;
  windowMode: WindowMode;
  xray?: boolean;
  explode?: number;
  camSeason?: CamSeason;
  heightScrewAdjust?: number;
  faultActive?: boolean;
  faultStep?: number;
}

export interface TroubleshootingGuide {
  id: string;
  title: LocalizedText;
  partId: PartId;
  tools: LocalizedText;
  steps: TroubleStep[];
}

export interface VideoLink {
  id: string;
  index: string;
  url: string;
  title: LocalizedText;
  partId: PartId;
}

export interface FinishSpec {
  id: FrameFinish;
  name: LocalizedText;
  code: string;
  hex: string;
  roughness: number;
  clearcoat: number;
}
