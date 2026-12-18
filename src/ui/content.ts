import type { IconName } from './icons';

export interface ScenePoint {
  x: number;
  y: number;
}

export interface Place {
  id: PlaceId;
  name: string;
  epithet: string;
  kicker: string;
  blurb: string;
  tags: string[];
  icon: IconName;
  numeral: string;
  position: ScenePoint;
}

export type PlaceId = 'xiaoxiang' | 'yihong' | 'hengwu' | 'daoxiang';

export const PLACE_ORDER: PlaceId[] = ['xiaoxiang', 'yihong', 'hengwu', 'daoxiang'];

export const PLACES: Record<PlaceId, Place> = {
  xiaoxiang: {
    id: 'xiaoxiang',
    name: '潇湘馆',
    epithet: '竹影 · 听风',
    kicker: '竹影深处',
    blurb: '千竿修竹，一径清幽。风过回廊，窗纱也染上翠色；静坐片刻，似能听见卷页轻响。',
    tags: ['清幽', '竹影', '听风'],
    icon: 'Feather',
    numeral: '壹',
    position: { x: 35.1, y: 22.6 },
  },
  yihong: {
    id: 'yihong',
    name: '怡红院',
    epithet: '海棠 · 暖灯',
    kicker: '芳菲院落',
    blurb: '海棠映着廊灯，芳菲与笑语都藏进层层院落。转过花障，便是一处热闹温柔乡。',
    tags: ['芳菲', '灯火', '宴集'],
    icon: 'Flower2',
    numeral: '贰',
    position: { x: 55.5, y: 26.2 },
  },
  hengwu: {
    id: 'hengwu',
    name: '蘅芜苑',
    epithet: '冷香 · 石壁',
    kicker: '苔痕入画',
    blurb: '石壁藤萝，异草纷垂。行过曲折游廊，淡香若有若无，满院清冷皆入画来。',
    tags: ['冷香', '藤石', '幽居'],
    icon: 'Leaf',
    numeral: '叁',
    position: { x: 68.3, y: 39.4 },
  },
  daoxiang: {
    id: 'daoxiang',
    name: '稻香村',
    epithet: '茅舍 · 桑榆',
    kicker: '禾风拂野',
    blurb: '黄泥矮墙，茅屋数楹，桑榆稻畦在望。这里没有人间喧闹，只有一阵带着泥土气的风。',
    tags: ['田舍', '桑榆', '质朴'],
    icon: 'Wheat',
    numeral: '肆',
    position: { x: 78.0, y: 67.5 },
  },
};

export type HotspotId = 'moon' | 'bamboo' | 'window';

export interface Hotspot {
  id: HotspotId;
  title: string;
  kicker: string;
  blurb: string;
  tags: string[];
  icon: IconName;
  numeral: string;
  position: ScenePoint;
}

export const HOTSPOT_ORDER: HotspotId[] = ['moon', 'bamboo', 'window'];

export const HOTSPOTS: Record<HotspotId, Hotspot> = {
  moon: {
    id: 'moon',
    title: '疏月',
    kicker: '月上竹梢',
    blurb: '月色穿过层叠的竹叶，在雾里化成柔和的清辉。廊下未点灯的地方，反倒亮了起来。',
    tags: ['清辉', '竹雾', '夜静'],
    icon: 'MoonStar',
    numeral: '壹',
    position: { x: 34.5, y: 18.5 },
  },
  bamboo: {
    id: 'bamboo',
    title: '修竹',
    kicker: '风过竹梢',
    blurb: '竹梢筛下碎月，叶影落在粉墙。风一来，清响便从回廊这头，一直走到那头。',
    tags: ['风过竹梢', '筛月', '清响'],
    icon: 'Wind',
    numeral: '贰',
    position: { x: 38.5, y: 34.0 },
  },
  window: {
    id: 'window',
    title: '花窗',
    kicker: '灯透棂格',
    blurb: '木棂把一室灯火裁成细碎的暖色，与院中的冷月遥遥相对。窗内有人，正翻过一页书。',
    tags: ['暖灯', '棂格', '书页'],
    icon: 'LampDesk',
    numeral: '叁',
    position: { x: 69.5, y: 47.5 },
  },
};

export interface DialogueChoice {
  id: string;
  label: string;
  icon: IconName;
  response: string;
}

export const DIALOGUE = {
  name: '林黛玉',
  courtesy: '字颦儿',
  residence: '潇湘馆',
  seal: '问竹',
  chapter: '叁',
  greeting: '你来得正好。风起时，满院竹声，像有人在远处翻书。可愿同我坐一会儿？',
  closing: '那就先不言语。你听——',
  choices: [
    {
      id: 'listen',
      label: '静立片刻，听这阵竹风',
      icon: 'Wind',
      response: '那就先不言语。你听——竹叶擦过檐角，是这园子最轻的回声。',
    },
    {
      id: 'book',
      label: '问她在读哪一卷书',
      icon: 'BookOpenText',
      response: '不过随手翻到一页旧诗。字句被竹影遮去一半，倒比全读完了更有余味。',
    },
    {
      id: 'lamp',
      label: '提起怡红院里的灯火',
      icon: 'LampDesk',
      response: '那里的灯火自然明亮。只是夜深时，我更喜欢这一院清光——它不催人，也不问归处。',
    },
  ] satisfies DialogueChoice[],
};

export interface FunctionEntry {
  id: string;
  label: string;
  icon: IconName;
}

export const FUNCTION_ENTRIES: FunctionEntry[] = [
  { id: 'people', label: '人物', icon: 'UsersRound' },
  { id: 'journal', label: '图志', icon: 'ScrollText' },
  { id: 'pack', label: '行囊', icon: 'BookOpenText' },
  { id: 'settings', label: '设置', icon: 'Settings2' },
];

export const TIPS_BY_ROUTE = {
  mainMap: {
    kicker: '游园提示 · 之一',
    title: '择一处，慢些走',
    lead: '暮色将合，园中灯火初上。与其遍览，不如先入一院，看尽其中风物。',
    steps: ['点选园中院落，细观其名与景', '循卷签步入此间，望一望院中', '若遇园中人，可以停步一问'],
    progress: '阅图 · 一 / 三',
  },
  insideMap: {
    kicker: '游园提示 · 之二',
    title: '竹声里的微光',
    lead: '风过时，竹叶与窗纱一同作响。留意画中金色标记，它们藏着这一院的细节。',
    steps: ['点选金色标记，读一段风物记', '下方卷签会记下你此刻所见', '向园中人问询，可续一折对谈'],
    progress: '入园 · 二 / 三',
  },
} as const;
