import {
  DIALOGUE,
  FUNCTION_ENTRIES,
  HOTSPOT_ORDER,
  HOTSPOTS,
  PLACE_ORDER,
  PLACES,
  TIPS_BY_ROUTE,
  type HotspotId,
  type PlaceId,
} from './content';
import { icon, type IconName } from './icons';
import {
  LAYER_DEFINITIONS,
  ROUTE_DEFINITIONS,
  defaultLayers,
  isLayerId,
  parseRoute,
  routeHref,
} from './router.js';

type RouteId = 'start' | 'mainMap' | 'insideMap' | 'dialogMap';
type LayerId = 'tipsPanel' | 'personDialog' | 'infoFloat' | 'functionFloat' | 'miniMapFloat';
type ThemeId = 'dark' | 'light';
type SheetId = 'tokens' | 'layers';

interface AppState {
  route: RouteId;
  theme: ThemeId;
  layers: Record<LayerId, boolean>;
  sheets: Record<SheetId, boolean>;
  selectedPlace: PlaceId;
  selectedHotspot: HotspotId;
  selectedChoice: string | null;
  activeFunction: string;
}

const THEMES: ThemeId[] = ['dark', 'light'];
const THEME_STORAGE_KEY = 'gvg.ui.mockup.theme';
const ASSET_BASE = `${import.meta.env.BASE_URL}images/ui/`;

const TOKEN_SWATCHES = [
  { token: '--accent-primary', name: '鎏金 · 主强调', usage: '描边 / 选中 / 标题' },
  { token: '--accent-cinnabar', name: '朱砂 · 印记', usage: '警示 / 落款 / 对话' },
  { token: '--accent-jade', name: '青黛 · 辅助', usage: '辅助信息 / 植物色' },
  { token: '--text-primary', name: '墨字 · 主文字', usage: '正文 / 标题' },
  { token: '--surface-panel-solid', name: '漆面 · 浮层底', usage: '面板 / 对话框' },
  { token: '--surface-canvas', name: '卷底 · 画布', usage: '最底层背景' },
  { token: '--line-strong', name: '描线 · 浮层边', usage: '面板 / 控件边' },
  { token: '--focus-ring', name: '焦点 · 键盘环', usage: '键盘可见焦点' },
] as const;

const TOKEN_GEOMETRY = [
  '--radius-xs',
  '--radius-sm',
  '--bevel-md',
  '--stroke-1',
  '--stroke-2',
  '--space-2',
  '--space-4',
  '--space-6',
  '--space-8',
] as const;

function isThemeId(value: unknown): value is ThemeId {
  return value === 'dark' || value === 'light';
}

function readInitialTheme(): ThemeId {
  const query = new URLSearchParams(window.location.search).get('theme');
  if (isThemeId(query)) return query;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemeId(stored)) return stored;
  } catch {
    // Storage can be unavailable in hardened webviews; the mockup still works.
  }
  return 'dark';
}

function persistTheme(theme: ThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore unavailable local storage.
  }
}

function applyTheme(theme: ThemeId): void {
  document.documentElement.dataset.theme = theme;
}

function sceneArt(kind: 'start' | 'garden-map' | 'xiaoxiang', theme: ThemeId): string {
  return `${ASSET_BASE}${kind}-${theme}.webp`;
}

function cornerFrame(): string {
  return '<span class="corner-frame" aria-hidden="true"></span>';
}

function renderPrototypeBar(state: AppState): string {
  const visibleLayers = Object.values(state.layers).filter(Boolean).length;
  return `<header class="prototype-bar">
    <a class="prototype-brand" href="${routeHref('start')}" aria-label="返回大观园界面原型卷首">
      <span class="brand-seal" aria-hidden="true">观</span>
      <span class="brand-copy">
        <span class="brand-name">大观园</span>
        <span class="brand-caption">界面原型 · UI MOCKUP</span>
      </span>
    </a>
    <nav class="prototype-routes" aria-label="原型路由">
      ${ROUTE_DEFINITIONS.map(
        (route, index) => `<a class="route-tab${state.route === route.id ? ' is-active' : ''}" href="${routeHref(route.id)}"${state.route === route.id ? ' aria-current="page"' : ''} title="${route.note}">
          <span class="route-tab__number" aria-hidden="true">0${index + 1}</span>
          <span class="route-tab__copy">
            <span class="route-tab__label">${route.label}</span>
            <span class="route-tab__id">${route.id}</span>
          </span>
        </a>`,
      ).join('')}
    </nav>
    <div class="prototype-actions">
      <div class="theme-switch" role="group" aria-label="明暗主题切换">
        <button class="theme-option${state.theme === 'dark' ? ' is-active' : ''}" type="button" data-action="set-theme" data-theme="dark" aria-pressed="${state.theme === 'dark'}" title="切换到玄夜暗色主题">${icon('MoonStar', 14)}<span>玄夜</span></button>
        <button class="theme-option${state.theme === 'light' ? ' is-active' : ''}" type="button" data-action="set-theme" data-theme="light" aria-pressed="${state.theme === 'light'}" title="切换到晨笺明色主题">${icon('SunMedium', 14)}<span>晨笺</span></button>
      </div>
      <button class="prototype-action${state.sheets.tokens ? ' is-active' : ''}" type="button" data-action="toggle-tokens" aria-expanded="${state.sheets.tokens}" aria-controls="token-sheet" title="查看设计令牌">${icon('Palette', 16)}<span>令牌</span></button>
      <button class="prototype-action${state.sheets.layers ? ' is-active' : ''}" type="button" data-action="toggle-layers" aria-expanded="${state.sheets.layers}" aria-controls="layer-sheet" title="切换原型图层显隐">${icon('Layers', 16)}<span>图层</span><span class="prototype-action__count" aria-label="${visibleLayers} 个可见图层">${visibleLayers}</span></button>
    </div>
  </header>`;
}

function renderStartScreen(state: AppState): string {
  return `<main class="screen start-screen" data-route="start" data-component="start" aria-labelledby="start-title">
    <img class="scene-art scene-art--start" src="${sceneArt('start', state.theme)}" alt="" draggable="false" />
    <div class="start-wash" aria-hidden="true"></div>
    <div class="start-content">
      <p class="start-kicker">
        <span class="start-kicker__rule" aria-hidden="true"></span>
        <span>红楼梦 · 大观园</span>
        <span class="start-kicker__index">卷首 / 01</span>
      </p>
      <div class="start-title-row">
        <h1 class="start-title" id="start-title">大观园</h1>
        <span class="start-seal" aria-hidden="true"><span>梦</span><span>境</span></span>
      </div>
      <p class="start-tagline"><span>一园入梦</span><span class="start-tagline__bead" aria-hidden="true"></span><span>万象生辉</span></p>
      <p class="start-lead">循着满园竹影与灯火，走进《红楼梦》笔下的大观园。在亭台水榭之间，重访一段未尽的风月。</p>
      <div class="start-actions">
        <a class="button button--primary button--xl" href="${routeHref('mainMap')}"><span>启卷入园</span>${icon('ArrowRight', 19)}</a>
        <a class="button button--quiet" href="${routeHref('insideMap')}">${icon('Footprints', 18)}<span>先览潇湘一院</span></a>
      </div>
      <div class="start-footnote">
        <span class="start-footnote__seal" aria-hidden="true">观</span>
        <span>大观园图卷 · 春暮</span>
        <span class="start-footnote__rule" aria-hidden="true"></span>
        <span>一园风月 · 四时清景</span>
      </div>
    </div>
    <div class="start-inscription" aria-hidden="true">
      <span class="start-inscription__text">一园风月入梦来</span>
      <span class="start-inscription__seal">幻境</span>
    </div>
    <div class="start-meta">
      <span>界面原型 · 壹</span>
      <span class="start-meta__dot" aria-hidden="true"></span>
      <span>${state.theme === 'dark' ? '玄夜' : '晨笺'}主题</span>
    </div>
  </main>`;
}

function renderHud(state: AppState): string {
  const { route, theme } = state;
  const isMain = route === 'mainMap';
  const isDialog = route === 'dialogMap';
  const title = isMain ? '游园图' : isDialog ? '对谈图' : '潇湘馆';
  const subtitle = isMain ? '观其布局 · 择一院而入' : isDialog ? '问竹听风 · 与园中人语' : '千竿修竹 · 一径清幽';
  const volume = isMain ? '卷之二' : isDialog ? '卷之四' : '卷之三';
  const timeLabel = theme === 'dark' ? '暮春 · 月夜' : '暮春 · 晨光';
  const progress = isMain ? '四院 · 一图' : '潇湘一折';
  return `<header class="hud-top" data-component="main">
    <div class="hud-identity">
      <span class="brand-seal brand-seal--small" aria-hidden="true">观</span>
      <div class="hud-identity__copy">
        <span class="hud-identity__palace">大观园</span>
        <span class="hud-identity__time">${icon(theme === 'dark' ? 'MoonStar' : 'CloudSun', 14)}<span>${timeLabel}</span></span>
      </div>
    </div>
    <div class="hud-title">
      <span class="hud-title__volume">${volume}</span>
      <h1 class="hud-title__name" id="hud-title">${title}</h1>
      <span class="hud-title__subtitle">${subtitle}</span>
    </div>
    <div class="hud-status">
      <span class="hud-status__caption">园志 · ${progress}</span>
      <span class="hud-status__mark" aria-hidden="true">${isMain ? '览' : '听'}</span>
    </div>
  </header>`;
}

function renderTipsPanel(route: 'mainMap' | 'insideMap'): string {
  const tips = TIPS_BY_ROUTE[route];
  return `<aside class="tips-panel float-panel panel-frame" data-component="tipsPanel" aria-labelledby="tips-title">
    ${cornerFrame()}
    <header class="tips-panel__head">
      <div>
        <p class="panel-kicker">${icon('Footprints', 13)}<span>${tips.kicker}</span></p>
        <h2 class="tips-panel__title" id="tips-title">${tips.title}</h2>
      </div>
      <button class="icon-button" type="button" data-action="hide-layer" data-layer="tipsPanel" aria-label="收起游园提示" title="收起游园提示">${icon('X', 16)}</button>
    </header>
    <div class="ornate-rule" aria-hidden="true"><span></span><i></i><span></span></div>
    <p class="tips-panel__lead">${tips.lead}</p>
    <ol class="tips-panel__steps">
      ${tips.steps
        .map(
          (step, index) => `<li class="${index === 0 ? 'is-current' : ''}">
            <span class="tips-panel__numeral" aria-hidden="true">${['一', '二', '三'][index]}</span>
            <span>${step}</span>
          </li>`,
        )
        .join('')}
    </ol>
    <footer class="tips-panel__foot">
      <span class="tips-panel__dots" aria-hidden="true"><i class="is-active"></i><i></i><i></i></span>
      <span>${tips.progress}</span>
    </footer>
  </aside>`;
}

function renderMiniMapFloat(state: AppState): string {
  const overview = state.route === 'mainMap';
  const zone = overview ? '全园总览' : '潇湘馆';
  const note = overview ? '四院 · 曲径通幽' : '竹庭 · 廊下听风';
  const markerStyle = overview ? ' style="left:35.1%;top:22.6%"' : '';
  return `<aside class="mini-map-float float-panel panel-frame" data-component="miniMapFloat" aria-label="方位小图：${zone}">
    ${cornerFrame()}
    <header class="mini-map__head">
      <p class="panel-kicker">${icon('Compass', 13)}<span>方位 · 小图</span></p>
      <span class="mini-map__zone">${zone}</span>
      <button class="icon-button icon-button--small" type="button" data-action="hide-layer" data-layer="miniMapFloat" aria-label="收起方位小图" title="收起方位小图">${icon('X', 14)}</button>
    </header>
    <div class="mini-map__chart${overview ? ' mini-map__chart--overview' : ''}">
      <img class="mini-map__image" src="${sceneArt('garden-map', state.theme)}" alt="" draggable="false" />
      <span class="mini-map__shade" aria-hidden="true"></span>
      <span class="mini-map__north" aria-hidden="true"><i></i><span>北</span></span>
      <span class="mini-map__player"${markerStyle} aria-hidden="true"><i></i></span>
    </div>
    <footer class="mini-map__foot">
      <span>${note}</span>
      ${overview ? `<span class="mini-map__legend">${icon('MapPin', 13)} 点选金印</span>` : `<a class="mini-map__link" href="${routeHref('mainMap')}"><span>回游园图</span>${icon('ArrowUpRight', 13)}</a>`}
    </footer>
  </aside>`;
}

function renderFunctionFloat(state: AppState): string {
  return `<aside class="function-float" data-component="functionFloat" aria-label="功能入口">
    <div class="function-float__axis" aria-hidden="true"></div>
    ${FUNCTION_ENTRIES.map(
      (entry, index) => `<button class="function-orb${state.activeFunction === entry.id ? ' is-active' : ''}" type="button" data-action="set-function" data-function="${entry.id}" aria-pressed="${state.activeFunction === entry.id}" title="${entry.label}">
        <span class="function-orb__ring"><span class="function-orb__glyph">${icon(entry.icon, 20)}</span></span>
        <span class="function-orb__label">${entry.label}</span>
        <span class="function-orb__index" aria-hidden="true">0${index + 1}</span>
      </button>`,
    ).join('')}
  </aside>`;
}

function renderMapPins(state: AppState): string {
  return `<div class="map-pins" aria-label="院落地标">
    ${PLACE_ORDER.map((placeId) => {
      const place = PLACES[placeId];
      const selected = state.selectedPlace === placeId;
      return `<button class="map-pin${selected ? ' is-selected' : ''}" type="button" style="left:${place.position.x}%;top:${place.position.y}%" data-action="select-place" data-place="${placeId}" aria-pressed="${selected}" aria-label="${place.name}，${place.epithet}">
        <span class="map-pin__halo" aria-hidden="true"></span>
        <span class="map-pin__seal">${icon(place.icon, 17)}</span>
        <span class="map-pin__label"><span class="map-pin__name">${place.name}</span><span class="map-pin__epithet">${place.epithet}</span></span>
      </button>`;
    }).join('')}
  </div>`;
}

function renderHotspots(state: AppState): string {
  return `<div class="hotspots" aria-label="院中风物标记">
    ${HOTSPOT_ORDER.map((hotspotId) => {
      const hotspot = HOTSPOTS[hotspotId];
      const selected = state.selectedHotspot === hotspotId;
      return `<button class="hotspot${selected ? ' is-selected' : ''}" type="button" style="left:${hotspot.position.x}%;top:${hotspot.position.y}%" data-action="select-hotspot" data-hotspot="${hotspotId}" aria-pressed="${selected}" aria-label="查看${hotspot.title}：${hotspot.kicker}">
        <span class="hotspot__pulse" aria-hidden="true"></span>
        <span class="hotspot__dot">${icon('Sparkles', 14)}</span>
        <span class="hotspot__tag"><span class="hotspot__title">${hotspot.title}</span><span class="hotspot__kicker">${hotspot.kicker}</span></span>
      </button>`;
    }).join('')}
  </div>`;
}

function renderMapInfo(state: AppState): string {
  const place = PLACES[state.selectedPlace];
  return `<article class="info-float float-panel panel-frame" data-component="infoFloat" aria-live="polite" aria-atomic="true" aria-label="${place.name}院记">
    ${cornerFrame()}
    <div class="info-float__crest" aria-hidden="true">
      <span class="info-float__orbit"></span>
      <span class="info-float__glyph">${icon(place.icon, 34)}</span>
      <span class="info-float__numeral">${place.numeral}</span>
    </div>
    <div class="info-float__body">
      <div class="info-float__eyebrow">
        <span class="panel-kicker">院记 · ${place.numeral}</span>
        <span class="info-float__rule" aria-hidden="true"></span>
        <span class="info-float__kicker">${place.kicker}</span>
        <button class="icon-button icon-button--small info-float__close" type="button" data-action="hide-layer" data-layer="infoFloat" aria-label="收起院落信息" title="收起院落信息">${icon('X', 14)}</button>
      </div>
      <h2 class="info-float__title">${place.name}<span class="info-float__epithet">${place.epithet}</span></h2>
      <p class="info-float__blurb">${place.blurb}</p>
      <div class="info-float__tags">${place.tags.map((tag) => `<span>${tag}</span>`).join('')}</div>
    </div>
    <div class="info-float__action">
      <a class="button button--seal" href="${routeHref('insideMap')}"><span>步入此间</span>${icon('ArrowUpRight', 16)}</a>
    </div>
  </article>`;
}

function renderHotspotInfo(state: AppState): string {
  const hotspot = HOTSPOTS[state.selectedHotspot];
  return `<article class="info-float float-panel panel-frame" data-component="infoFloat" aria-live="polite" aria-atomic="true" aria-label="${hotspot.title}风物记">
    ${cornerFrame()}
    <div class="info-float__crest info-float__crest--jade" aria-hidden="true">
      <span class="info-float__orbit"></span>
      <span class="info-float__glyph">${icon(hotspot.icon, 34)}</span>
      <span class="info-float__numeral">${hotspot.numeral}</span>
    </div>
    <div class="info-float__body">
      <div class="info-float__eyebrow">
        <span class="panel-kicker">风物记 · ${hotspot.numeral}</span>
        <span class="info-float__rule" aria-hidden="true"></span>
        <span class="info-float__kicker">${hotspot.kicker}</span>
        <button class="icon-button icon-button--small info-float__close" type="button" data-action="hide-layer" data-layer="infoFloat" aria-label="收起风物信息" title="收起风物信息">${icon('X', 14)}</button>
      </div>
      <h2 class="info-float__title">${hotspot.title}<span class="info-float__epithet">${hotspot.kicker}</span></h2>
      <p class="info-float__blurb">${hotspot.blurb}</p>
      <div class="info-float__tags">${hotspot.tags.map((tag) => `<span>${tag}</span>`).join('')}</div>
    </div>
    <div class="info-float__action">
      <button class="button button--seal" type="button" data-action="open-dialog"><span>询问园中人</span>${icon('MessageCircle', 16)}</button>
    </div>
  </article>`;
}

function renderPersonDialog(state: AppState): string {
  const chosen = DIALOGUE.choices.find((choice) => choice.id === state.selectedChoice);
  const speech = chosen ? chosen.response : DIALOGUE.greeting;
  return `<section class="person-dialog" role="dialog" aria-labelledby="person-dialog-title" data-component="personDialog">
    <div class="person-dialog__panel panel-frame">
      ${cornerFrame()}
      <div class="person-dialog__portrait">
        <span class="person-dialog__portrait-orbit" aria-hidden="true"></span>
        <img src="${ASSET_BASE}daiyu-portrait.webp" alt="林黛玉水墨风格肖像（原型插画）" draggable="false" />
        <span class="person-dialog__portrait-seal" aria-hidden="true">${DIALOGUE.seal}</span>
      </div>
      <div class="person-dialog__content">
        <header class="person-dialog__head">
          <div>
            <p class="panel-kicker">对谈 · ${DIALOGUE.residence}</p>
            <h2 class="person-dialog__name" id="person-dialog-title">${DIALOGUE.name}<span class="person-dialog__courtesy">${DIALOGUE.courtesy}</span></h2>
          </div>
          <span class="person-dialog__chapter" aria-hidden="true">第 <b>${DIALOGUE.chapter}</b> 折</span>
          <button class="icon-button person-dialog__close" type="button" data-action="close-dialog" aria-label="结束对谈" title="结束对谈（Esc）">${icon('X', 17)}</button>
        </header>
        <div class="ornate-rule" aria-hidden="true"><span></span><i></i><span></span></div>
        <p class="person-dialog__speech" aria-live="polite">${speech}</p>
        <div class="person-dialog__choices" role="group" aria-label="回应选择">
          ${DIALOGUE.choices
            .map(
              (choice, index) => `<button class="dialogue-choice${state.selectedChoice === choice.id ? ' is-selected' : ''}" type="button" data-action="select-choice" data-choice="${choice.id}" aria-pressed="${state.selectedChoice === choice.id}">
                <span class="dialogue-choice__numeral" aria-hidden="true">${['一', '二', '三'][index]}</span>
                <span class="dialogue-choice__icon" aria-hidden="true">${icon(choice.icon, 17)}</span>
                <span class="dialogue-choice__label">${choice.label}</span>
                <span class="dialogue-choice__arrow" aria-hidden="true">${icon('ChevronRight', 15)}</span>
              </button>`,
            )
            .join('')}
        </div>
        <footer class="person-dialog__foot">
          <span class="key-hint"><kbd>1</kbd><span>—</span><kbd>3</kbd><span>选择</span></span>
          <span class="key-hint"><kbd>Esc</kbd><span>离开</span></span>
          <span class="person-dialog__footnote">潇湘馆 · 竹影入帘</span>
        </footer>
      </div>
    </div>
  </section>`;
}

function renderDialogVoid(): string {
  return `<div class="dialog-void panel-frame">
    ${cornerFrame()}
    <p class="panel-kicker">${icon('MessageCircle', 13)}<span>对谈已收起</span></p>
    <p class="dialog-void__text">竹声还在，壶中的茶尚温。若要续话，可重新请出园中人。</p>
    <button class="button button--primary" type="button" data-action="open-dialog"><span>重开对谈</span>${icon('MessageCircle', 16)}</button>
  </div>`;
}

function renderLayerSheet(state: AppState): string {
  return `<aside class="sheet layer-sheet panel-frame" id="layer-sheet" role="dialog" aria-labelledby="layer-sheet-title" data-component="layerSheet">
    ${cornerFrame()}
    <header class="sheet__head">
      <div>
        <p class="panel-kicker">${icon('Layers', 13)}<span>原型图层 · LAYERS</span></p>
        <h2 class="sheet__title" id="layer-sheet-title">评审浮层</h2>
      </div>
      <button class="icon-button" type="button" data-action="close-sheets" aria-label="关闭原型图层面板" title="关闭（Esc）">${icon('X', 17)}</button>
    </header>
    <div class="ornate-rule" aria-hidden="true"><span></span><i></i><span></span></div>
    <p class="sheet__lead">仅用于评审：逐个显示或隐藏界面组件。路由、主题与当前选中项保持不变。</p>
    <div class="layer-toggles">
      ${LAYER_DEFINITIONS.map(
        (layer) => `<label class="layer-toggle">
          <input type="checkbox" data-layer-toggle value="${layer.id}"${state.layers[layer.id] ? ' checked' : ''} />
          <span class="layer-toggle__control" aria-hidden="true">${icon('Check', 13)}</span>
          <span class="layer-toggle__copy">
            <span class="layer-toggle__label">${layer.label}</span>
            <span class="layer-toggle__id">${layer.id} · ${layer.caption}</span>
          </span>
          <span class="layer-toggle__status" aria-hidden="true">${state.layers[layer.id] ? '显现' : '隐藏'}</span>
        </label>`,
      ).join('')}
    </div>
    <footer class="sheet__foot">
      <span class="sheet__note-mark" aria-hidden="true">${icon('Info', 14)}</span>
      <p>提示：<kbd>Esc</kbd> 也可依次关闭面板与对谈。</p>
    </footer>
  </aside>`;
}

function renderTokenSheet(state: AppState): string {
  const themeName = state.theme === 'dark' ? '玄夜' : '晨笺';
  return `<aside class="sheet token-sheet panel-frame" id="token-sheet" role="dialog" aria-labelledby="token-sheet-title" data-component="tokenSheet">
    ${cornerFrame()}
    <header class="sheet__head">
      <div>
        <p class="panel-kicker">${icon('Palette', 13)}<span>设计令牌 · DESIGN TOKENS</span></p>
        <h2 class="sheet__title" id="token-sheet-title">两套主题，一组语义</h2>
      </div>
      <button class="icon-button" type="button" data-action="close-sheets" aria-label="关闭设计令牌面板" title="关闭（Esc）">${icon('X', 17)}</button>
    </header>
    <div class="ornate-rule" aria-hidden="true"><span></span><i></i><span></span></div>
    <p class="sheet__lead">当前为「${themeName}」主题。色值、描线、阴影、插画调色全部来自语义令牌；切换主题不改动一处页面结构。</p>

    <section class="token-section" aria-labelledby="token-colors-title">
      <header class="token-section__head"><h3 id="token-colors-title">主题语义色</h3><span>SEMANTIC COLOR</span></header>
      <div class="swatch-grid">
        ${TOKEN_SWATCHES.map(
          (swatch) => `<div class="swatch">
            <span class="swatch__chip" style="background:var(${swatch.token})" aria-hidden="true"></span>
            <div class="swatch__copy">
              <span class="swatch__name">${swatch.name}</span>
              <code class="swatch__token">${swatch.token}</code>
              <span class="swatch__value" data-token-value="${swatch.token.slice(2)}"></span>
              <span class="swatch__usage">${swatch.usage}</span>
            </div>
          </div>`,
        ).join('')}
      </div>
    </section>

    <section class="token-section" aria-labelledby="token-type-title">
      <header class="token-section__head"><h3 id="token-type-title">字阶与笔意</h3><span>TYPE SCALE</span></header>
      <div class="type-scale">
        <div class="type-scale__row type-scale__row--display"><span class="type-scale__sample">观</span><div><span>卷首大字</span><code>--font-brush · --text-display</code></div></div>
        <div class="type-scale__row"><span class="type-scale__sample type-scale__sample--title">大观园</span><div><span>界面题名</span><code>--font-display · --text-title-md</code></div></div>
        <div class="type-scale__row"><span class="type-scale__sample type-scale__sample--lead">一园入梦，万象生辉。</span><div><span>引文</span><code>--font-body · --text-lead</code></div></div>
        <div class="type-scale__row"><span class="type-scale__sample type-scale__sample--small">竹影深处，点选金印。</span><div><span>说明</span><code>--font-body · --text-small</code></div></div>
        <div class="type-scale__row"><span class="type-scale__sample type-scale__mono">mainMap / --accent-primary</span><div><span>技术标识</span><code>--font-mono · --text-caption</code></div></div>
      </div>
    </section>

    <section class="token-section" aria-labelledby="token-geometry-title">
      <header class="token-section__head"><h3 id="token-geometry-title">形态与空间</h3><span>GEOMETRY</span></header>
      <div class="geometry-chips">
        ${TOKEN_GEOMETRY.map(
          (token) => `<span class="geometry-chip"><code>${token}</code><b data-token-value="${token.slice(2)}"></b></span>`,
        ).join('')}
      </div>
      <div class="ornament-specimen" aria-label="角饰与分隔线样式">
        <div class="ornament-specimen__corner">${cornerFrame()}<span>四角回纹</span></div>
        <div class="ornament-specimen__rule"><span class="ornate-rule" aria-hidden="true"><span></span><i></i><span></span></span><span>菱形金线</span></div>
        <div class="ornament-specimen__seal"><span class="brand-seal brand-seal--small" aria-hidden="true">观</span><span>朱砂印</span></div>
      </div>
    </section>

    <section class="token-section" aria-labelledby="token-motion-title">
      <header class="token-section__head"><h3 id="token-motion-title">动效</h3><span>MOTION</span></header>
      <dl class="motion-grid">
        <div><dt><code>--duration-fast</code></dt><dd data-token-value="duration-fast"></dd><p>悬停、按钮与焦点反馈</p></div>
        <div><dt><code>--duration-base</code></dt><dd data-token-value="duration-base"></dd><p>面板与主题过渡</p></div>
        <div><dt><code>--duration-enter</code></dt><dd data-token-value="duration-enter"></dd><p>卷首与浮层入场</p></div>
        <div><dt><code>--ease-silk</code></dt><dd><span data-token-value="ease-silk"></span></dd><p>克制、流畅的缓出曲线</p></div>
      </dl>
    </section>

    <section class="token-section" aria-labelledby="token-icons-title">
      <header class="token-section__head"><h3 id="token-icons-title">图标家族</h3><span>VECTOR ICONS</span></header>
      <div class="icon-lineup" aria-label="Lucide 图标样例">
        ${(['Compass', 'Map', 'Footprints', 'BookOpenText', 'MessageCircle', 'MoonStar', 'SunMedium', 'Feather', 'Flower2', 'Leaf', 'Wheat', 'Wind'] satisfies IconName[])
          .map((name) => `<span class="icon-lineup__item">${icon(name, 19)}</span>`)
          .join('')}
      </div>
      <p class="token-credit">Lucide <b>1.94.0</b> · ISC License · 线性矢量图标，颜色继承自所在组件。正式界面不使用 emoji。</p>
    </section>

    <footer class="sheet__foot token-sheet__foot">
      <span class="sheet__note-mark" aria-hidden="true">${icon('Info', 14)}</span>
      <p>这是评审工具面板，不属于游戏内界面。完整规则见 <code>docs/ui-mockup.md</code> 与 <code>AGENTS.md</code>。</p>
    </footer>
  </aside>`;
}

function renderSheets(state: AppState): string {
  const showTokens = state.sheets.tokens;
  const showLayers = state.sheets.layers;
  if (!showTokens && !showLayers) return '';
  return `<button class="sheet-scrim" type="button" data-action="close-sheets" aria-label="关闭评审面板" tabindex="-1"></button>
    ${showTokens ? renderTokenSheet(state) : ''}${showLayers ? renderLayerSheet(state) : ''}`;
}

function renderMainMapScreen(state: AppState): string {
  return `<main class="screen map-screen" data-route="mainMap" aria-labelledby="hud-title">
    <img class="scene-art scene-art--map" src="${sceneArt('garden-map', state.theme)}" alt="" draggable="false" />
    <div class="screen-vignette" aria-hidden="true"></div>
    <div class="screen-scrim" aria-hidden="true"></div>
    ${renderHud(state)}
    ${renderMapPins(state)}
    ${state.layers.tipsPanel ? renderTipsPanel('mainMap') : ''}
    ${state.layers.miniMapFloat ? renderMiniMapFloat(state) : ''}
    ${state.layers.functionFloat ? renderFunctionFloat(state) : ''}
    ${state.layers.infoFloat ? renderMapInfo(state) : ''}
    ${state.layers.personDialog ? renderPersonDialog(state) : ''}
    <div class="map-instruction" aria-hidden="true"><span class="map-instruction__rule"></span><span>点选院落 · 细观其景</span><span class="map-instruction__rule"></span></div>
    ${renderSheets(state)}
  </main>`;
}

function renderInsideMapScreen(state: AppState): string {
  return `<main class="screen scene-screen" data-route="insideMap" aria-labelledby="hud-title">
    <img class="scene-art scene-art--inside" src="${sceneArt('xiaoxiang', state.theme)}" alt="" draggable="false" />
    <div class="screen-vignette" aria-hidden="true"></div>
    <div class="screen-scrim" aria-hidden="true"></div>
    ${renderHud(state)}
    ${renderHotspots(state)}
    ${state.layers.tipsPanel ? renderTipsPanel('insideMap') : ''}
    ${state.layers.miniMapFloat ? renderMiniMapFloat(state) : ''}
    ${state.layers.functionFloat ? renderFunctionFloat(state) : ''}
    ${state.layers.infoFloat ? renderHotspotInfo(state) : ''}
    <div class="scene-vertical-title" aria-hidden="true"><span class="scene-vertical-title__text">潇湘馆</span><span class="scene-vertical-title__seal">清影</span></div>
    ${state.layers.personDialog ? renderPersonDialog(state) : ''}
    ${renderSheets(state)}
  </main>`;
}

function renderDialogMapScreen(state: AppState): string {
  return `<main class="screen scene-screen dialog-screen" data-route="dialogMap" aria-labelledby="hud-title">
    <img class="scene-art scene-art--dialog" src="${sceneArt('xiaoxiang', state.theme)}" alt="" draggable="false" />
    <div class="screen-vignette" aria-hidden="true"></div>
    <div class="dialog-map-scrim" aria-hidden="true"></div>
    <div class="dialog-map__wash" aria-hidden="true"></div>
    ${renderHud(state)}
    ${state.layers.miniMapFloat ? renderMiniMapFloat(state) : ''}
    ${state.layers.functionFloat ? renderFunctionFloat(state) : ''}
    ${state.layers.tipsPanel ? renderTipsPanel('insideMap') : ''}
    ${state.layers.infoFloat ? renderHotspotInfo(state) : ''}
    <div class="dialog-map__label" aria-hidden="true"><span>问竹</span><i></i><span>听风</span></div>
    ${state.layers.personDialog ? renderPersonDialog(state) : renderDialogVoid()}
    ${renderSheets(state)}
  </main>`;
}

function renderScreen(state: AppState): string {
  switch (state.route) {
    case 'start':
      return renderStartScreen(state);
    case 'mainMap':
      return renderMainMapScreen(state);
    case 'insideMap':
      return renderInsideMapScreen(state);
    case 'dialogMap':
      return renderDialogMapScreen(state);
  }
}

function renderApp(state: AppState): string {
  return `<div class="app-shell" data-theme-view="${state.theme}" data-route-view="${state.route}">
    ${renderPrototypeBar(state)}
    <div class="stage" data-stage-route="${state.route}">
      ${renderScreen(state)}
    </div>
  </div>`;
}

/**
 * Mount the interactive UI mockup. Returning a cleanup callback keeps Vite HMR
 * and repeated mounts deterministic.
 */
export function mountMockup(root: HTMLElement): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const initialRoute = parseRoute(window.location.hash);
  const state: AppState = {
    route: initialRoute,
    theme: readInitialTheme(),
    layers: defaultLayers(initialRoute),
    sheets: { tokens: false, layers: false },
    selectedPlace: 'xiaoxiang',
    selectedHotspot: 'bamboo',
    selectedChoice: null,
    activeFunction: 'people',
  };
  let pendingFocus: string | null = null;

  const hydrateTokenValues = (): void => {
    const rootStyles = getComputedStyle(document.documentElement);
    for (const element of root.querySelectorAll<HTMLElement>('[data-token-value]')) {
      const token = element.dataset.tokenValue;
      if (!token) continue;
      const value = rootStyles.getPropertyValue(`--${token}`).trim();
      element.textContent = value || '—';
    }
  };

  const render = (): void => {
    applyTheme(state.theme);
    root.innerHTML = renderApp(state);
    hydrateTokenValues();
    if (pendingFocus) {
      const selector = pendingFocus;
      pendingFocus = null;
      const element = root.querySelector<HTMLElement>(selector);
      element?.focus({ preventScroll: true });
    }
  };

  const closeSheets = (): void => {
    const wasTokens = state.sheets.tokens;
    const wasLayers = state.sheets.layers;
    state.sheets.tokens = false;
    state.sheets.layers = false;
    if (wasTokens) pendingFocus = '[data-action="toggle-tokens"]';
    else if (wasLayers) pendingFocus = '[data-action="toggle-layers"]';
    render();
  };

  const closeDialog = (): void => {
    state.layers.personDialog = false;
    pendingFocus = root.querySelector('[data-action="open-dialog"]') ? '[data-action="open-dialog"]' : '[data-action="toggle-layers"]';
    render();
  };

  root.addEventListener(
    'click',
    (event) => {
      const target = (event.target as Element | null)?.closest<HTMLElement>('[data-action]');
      if (!target || !root.contains(target)) return;
      const action = target.dataset.action;
      if (!action) return;

      if (action === 'set-theme') {
        const nextTheme = target.dataset.theme;
        if (!isThemeId(nextTheme) || nextTheme === state.theme) return;
        state.theme = nextTheme;
        persistTheme(nextTheme);
        pendingFocus = `[data-action="set-theme"][data-theme="${nextTheme}"]`;
        render();
      } else if (action === 'toggle-tokens') {
        state.sheets.tokens = !state.sheets.tokens;
        state.sheets.layers = false;
        pendingFocus = state.sheets.tokens ? '[data-component="tokenSheet"] [data-action="close-sheets"]' : '[data-action="toggle-tokens"]';
        render();
      } else if (action === 'toggle-layers') {
        state.sheets.layers = !state.sheets.layers;
        state.sheets.tokens = false;
        pendingFocus = state.sheets.layers ? '[data-component="layerSheet"] [data-action="close-sheets"]' : '[data-action="toggle-layers"]';
        render();
      } else if (action === 'close-sheets') {
        closeSheets();
      } else if (action === 'hide-layer') {
        const layer = target.dataset.layer;
        if (!layer || !isLayerId(layer)) return;
        state.layers[layer] = false;
        pendingFocus = root.querySelector('[data-action="toggle-layers"]') ? '[data-action="toggle-layers"]' : null;
        render();
      } else if (action === 'open-dialog') {
        state.layers.personDialog = true;
        state.sheets.tokens = false;
        state.sheets.layers = false;
        state.selectedChoice = null;
        pendingFocus = '[data-component="personDialog"] [data-action="close-dialog"]';
        render();
      } else if (action === 'close-dialog') {
        closeDialog();
      } else if (action === 'select-choice') {
        const choice = target.dataset.choice;
        if (!choice || !DIALOGUE.choices.some((entry) => entry.id === choice)) return;
        state.selectedChoice = choice;
        pendingFocus = `[data-action="select-choice"][data-choice="${choice}"]`;
        render();
      } else if (action === 'select-place') {
        const place = target.dataset.place;
        if (!place || !(place in PLACES)) return;
        state.selectedPlace = place as PlaceId;
        pendingFocus = `[data-action="select-place"][data-place="${place}"]`;
        render();
      } else if (action === 'select-hotspot') {
        const hotspot = target.dataset.hotspot;
        if (!hotspot || !(hotspot in HOTSPOTS)) return;
        state.selectedHotspot = hotspot as HotspotId;
        pendingFocus = `[data-action="select-hotspot"][data-hotspot="${hotspot}"]`;
        render();
      } else if (action === 'set-function') {
        const entry = FUNCTION_ENTRIES.find((item) => item.id === target.dataset.function);
        if (!entry) return;
        state.activeFunction = entry.id;
        pendingFocus = `[data-action="set-function"][data-function="${entry.id}"]`;
        render();
      }
    },
    { signal },
  );

  root.addEventListener(
    'change',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || !target.matches('[data-layer-toggle]')) return;
      const layer = target.value;
      if (!isLayerId(layer)) return;
      state.layers[layer] = target.checked;
      pendingFocus = `[data-layer-toggle][value="${layer}"]`;
      render();
    },
    { signal },
  );

  window.addEventListener(
    'hashchange',
    () => {
      const nextRoute = parseRoute(window.location.hash);
      if (nextRoute === state.route) return;
      state.route = nextRoute;
      state.layers = defaultLayers(nextRoute);
      state.sheets.tokens = false;
      state.sheets.layers = false;
      state.selectedChoice = null;
      pendingFocus = null;
      render();
    },
    { signal },
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') {
        if (state.sheets.tokens || state.sheets.layers) {
          event.preventDefault();
          closeSheets();
          return;
        }
        if (state.layers.personDialog) {
          event.preventDefault();
          closeDialog();
          return;
        }
      }
      if (state.route === 'start' || !state.layers.personDialog) return;
      if (state.sheets.tokens || state.sheets.layers) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const index = ['1', '2', '3'].indexOf(event.key);
      if (index === -1) return;
      const choice = DIALOGUE.choices[index];
      if (!choice) return;
      event.preventDefault();
      state.selectedChoice = choice.id;
      pendingFocus = `[data-action="select-choice"][data-choice="${choice.id}"]`;
      render();
    },
    { signal },
  );

  if (!window.location.hash) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${routeHref(initialRoute)}`);
  }
  render();

  return () => {
    controller.abort();
    root.replaceChildren();
  };
}

// Keep the list of accepted themes available to tooling without exposing state.
export { THEMES };
