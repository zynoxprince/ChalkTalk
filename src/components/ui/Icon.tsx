import { createElement } from "react";
import {
  ArrowRight,
  ArrowUp,
  AudioLines,
  BookOpen,
  Captions,
  CaptionsOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleHelp,
  Clock,
  CornerDownLeft,
  Download,
  Eraser,
  Gauge,
  GraduationCap,
  Hand,
  Info,
  Layers,
  Lightbulb,
  ListChecks,
  ListOrdered,
  LoaderCircle,
  Maximize2,
  MessageCircle,
  Mic,
  Minimize2,
  Moon,
  MousePointerClick,
  Palette,
  Pause,
  PenLine,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Send,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide";

type Node = [string, Record<string, string | number>][];

const ICONS = {
  arrowRight: ArrowRight,
  arrowUp: ArrowUp,
  sfx: AudioLines,
  book: BookOpen,
  captions: Captions,
  captionsOff: CaptionsOff,
  check: Check,
  chevronDown: ChevronDown,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  alert: CircleAlert,
  help: CircleHelp,
  clock: Clock,
  enter: CornerDownLeft,
  download: Download,
  eraser: Eraser,
  gauge: Gauge,
  grad: GraduationCap,
  hand: Hand,
  info: Info,
  layers: Layers,
  bulb: Lightbulb,
  quiz: ListChecks,
  chapters: ListOrdered,
  loader: LoaderCircle,
  maximize: Maximize2,
  chat: MessageCircle,
  mic: Mic,
  minimize: Minimize2,
  moon: Moon,
  pointer: MousePointerClick,
  palette: Palette,
  pause: Pause,
  pen: PenLine,
  play: Play,
  plus: Plus,
  refresh: RefreshCw,
  restart: RotateCcw,
  forward: RotateCw,
  send: Send,
  share: Share2,
  shuffle: Shuffle,
  skipBack: SkipBack,
  skipForward: SkipForward,
  sliders: SlidersHorizontal,
  sparkles: Sparkles,
  sun: Sun,
  trophy: Trophy,
  volume: Volume2,
  mute: VolumeX,
  x: X,
} as unknown as Record<string, Node>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "size-5", strokeWidth = 2, title }: { name: IconName; className?: string; strokeWidth?: number; title?: string }) {
  const node = ICONS[name];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title && <title>{title}</title>}
      {node?.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}

export function GitHubMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
