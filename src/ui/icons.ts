import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudSun,
  Compass,
  Droplets,
  Feather,
  Flower2,
  Footprints,
  Info,
  LampDesk,
  Landmark,
  Layers,
  Leaf,
  LocateFixed,
  Map,
  MapPin,
  MessageCircle,
  MoonStar,
  Mountain,
  MoveRight,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  ScrollText,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  SunMedium,
  Sunrise,
  Sunset,
  Trees,
  UsersRound,
  Volume2,
  VolumeX,
  Waves,
  WavesHorizontal,
  Wheat,
  Wind,
  X,
  type IconNode,
} from 'lucide';

/**
 * The project uses Lucide 1.94.0 (ISC) as its single third-party vector icon
 * family. Importing named nodes keeps the production bundle tree-shaken.
 */
const ICON_NODES = {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudSun,
  Compass,
  Droplets,
  Feather,
  Flower2,
  Footprints,
  Info,
  LampDesk,
  Landmark,
  Layers,
  Leaf,
  LocateFixed,
  Map,
  MapPin,
  MessageCircle,
  MoonStar,
  Mountain,
  MoveRight,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  ScrollText,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  SunMedium,
  Sunrise,
  Sunset,
  Trees,
  UsersRound,
  Volume2,
  VolumeX,
  Waves,
  WavesHorizontal,
  Wheat,
  Wind,
  X,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICON_NODES;

function serializeAttributes(attributes: Record<string, string | number | undefined>): string {
  return Object.entries(attributes)
    .filter((entry): entry is [string, string | number] => entry[1] !== undefined)
    .map(([key, value]) => `${key}="${String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"`)
    .join(' ');
}

/**
 * Render a Lucide icon node as an accessible-hidden inline SVG string.
 * @param iconName
 * @param size
 * @param className
 * @returns
 */
export function icon(iconName: IconName, size = 20, className = ''): string {
  const node = ICON_NODES[iconName];
  const children = node
    .map(([tag, attributes]) => `<${tag} ${serializeAttributes(attributes)}></${tag}>`)
    .join('');
  return `<svg class="icon${className ? ` ${className}` : ''}" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" data-icon="${iconName}">${children}</svg>`;
}
