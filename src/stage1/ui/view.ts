/**
 * Stage 1 presentational view.
 *
 * Pure, DOM-free rendering for the persistent #stage1-ui overlay. The
 * controller owns state, focus, input contexts and event handling; this module
 * only maps a Stage1ViewModel to escaped, accessible markup.
 */

export const STAGE1_TEST_LABEL = '功能验证环境 · 非正式内容';
export const STAGE1_START_TITLE = '大观园';

export interface Stage1GuideEntry {
  keys: string;
  label: string;
}

export type ModalKind = 'info' | 'dialogue' | 'pause' | 'help' | 'settings';

export type ModalView =
  | { kind: 'info'; title: string; body: string }
  | {
      kind: 'dialogue';
      speakerName: string;
      line: string;
      lineIndex: number;
      lineCount: number;
      placeholder: boolean;
    }
  | { kind: 'pause' }
  | { kind: 'help'; guide: ReadonlyArray<Stage1GuideEntry> }
  | {
      kind: 'settings';
      mouseSensitivity: number;
      min: number;
      max: number;
      step: number;
      notice: string | null;
    };

export interface WorldFocusView {
  interactionId: string;
  label: string;
  prompt: string;
  actionLabel: string;
  xPct: number;
  yPct: number;
}

export interface WorldRoadListView {
  id: string;
  label: string;
  sceneId: string;
  anchorId: string;
}

export interface WorldView {
  sceneTitle: string;
  isMain: boolean;
  testLabel: string;
  roadList: WorldRoadListView[];
  focus: WorldFocusView | null;
  pauseAvailable: boolean;
}

export interface LoadingView {
  title: string;
  message: string;
  hint?: string;
}

export interface ErrorView {
  title: string;
  message: string;
  details: string[];
  retryLabel: string;
  returnLabel: string | null;
}

export interface Stage1ViewModel {
  screen: 'loading' | 'start' | 'error' | 'roaming';
  loading: LoadingView | null;
  error: ErrorView | null;
  world: WorldView | null;
  modal: ModalView | null;
  notice: string | null;
  testLabel: string;
}

type Stage1Screen = Stage1ViewModel['screen'];

const FALLBACK_LOADING: LoadingView = {
  title: '正在进入大观园',
  message: '正在载入功能验证环境，请稍候。',
};

const FALLBACK_ERROR: ErrorView = {
  title: '加载失败',
  message: '无法打开功能验证环境。请重试，或返回开始页后再进入。',
  details: [],
  retryLabel: '重试',
  returnLabel: '返回开始页',
};

const FALLBACK_WORLD_ERROR: ErrorView = {
  title: '游历界面暂时不可用',
  message: '缺少当前场景信息，无法显示漫游界面。请重试加载，或返回开始页。',
  details: [],
  retryLabel: '重试加载',
  returnLabel: '返回开始页',
};

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape a value for HTML text and for double-quoted attribute positions. */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}

function textOr(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim().length > 0) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clampNumber(value: number, lower: number, upper: number): number {
  return Math.min(upper, Math.max(lower, value));
}

function formatPercent(value: unknown): string {
  const safe = clampNumber(finiteNumber(value, 50), 0, 100);
  return String(Math.round(safe * 100) / 100);
}

function normalizeScreen(screen: unknown): Stage1Screen {
  if (screen === 'loading' || screen === 'start' || screen === 'error' || screen === 'roaming') {
    return screen;
  }
  return 'error';
}

function resolveTestLabel(model: Partial<Stage1ViewModel>): string {
  return textOr(model.testLabel, STAGE1_TEST_LABEL);
}

function renderNotice(notice: string | null | undefined): string {
  if (typeof notice !== 'string' || notice.length === 0) return '';
  return `<p class="stage1-notice" role="status" aria-live="polite">${escapeHtml(notice)}</p>`;
}

function renderTestLabel(testLabel: string): string {
  return `<p class="stage1-test-label" data-test-label>${escapeHtml(testLabel)}</p>`;
}

function renderLoadingScreen(loading: LoadingView | null | undefined, testLabel: string): string {
  const title = textOr(loading?.title, FALLBACK_LOADING.title);
  const message = textOr(loading?.message, FALLBACK_LOADING.message);
  const hint =
    loading && typeof loading.hint === 'string' && loading.hint.trim().length > 0
      ? `<p class="stage1-loading__hint">${escapeHtml(loading.hint)}</p>`
      : '';
  return `<div class="stage1-screen stage1-screen--loading">
  <div class="stage1-loading">
    <div class="stage1-loading__mark" aria-hidden="true"></div>
    <h1 class="stage1-loading__title">${escapeHtml(title)}</h1>
    <p class="stage1-loading__message">${escapeHtml(message)}</p>
    ${hint}
    ${renderTestLabel(testLabel)}
  </div>
</div>`;
}

function renderErrorScreen(error: ErrorView | null | undefined, testLabel: string): string {
  const source = error ?? FALLBACK_ERROR;
  const title = textOr(source.title, FALLBACK_ERROR.title);
  const message = textOr(source.message, FALLBACK_ERROR.message);
  const rawDetails: unknown = source.details;
  const details = Array.isArray(rawDetails)
    ? rawDetails.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
    : [];
  const detailMarkup =
    details.length > 0
      ? `<ul class="stage1-error__details" aria-label="错误详情">${details
          .map((entry) => `<li>${escapeHtml(entry)}</li>`)
          .join('')}</ul>`
      : '';
  const retryLabel = textOr(source.retryLabel, FALLBACK_ERROR.retryLabel);
  const returnLabel =
    typeof source.returnLabel === 'string' && source.returnLabel.trim().length > 0 ? source.returnLabel : null;
  const returnMarkup = returnLabel
    ? `<button type="button" class="stage1-button stage1-button--secondary" data-action="return-start">${escapeHtml(returnLabel)}</button>`
    : '';
  return `<div class="stage1-screen stage1-screen--error">
  <div class="stage1-error">
    <h1 class="stage1-error__title">${escapeHtml(title)}</h1>
    <p class="stage1-error__message">${escapeHtml(message)}</p>
    ${detailMarkup}
    <div class="stage1-modal__actions stage1-error__actions">
      <button type="button" class="stage1-button stage1-button--primary" data-action="retry-load" data-autofocus>${escapeHtml(retryLabel)}</button>
      ${returnMarkup}
    </div>
    ${renderTestLabel(testLabel)}
  </div>
</div>`;
}

function renderStartScreen(testLabel: string, notice: string | null): string {
  return `<div class="stage1-screen stage1-screen--start">
  <section class="stage1-start" aria-labelledby="stage1-start-title">
    <p class="stage1-start__eyebrow">第一人称漫游 · 功能验证</p>
    <h1 class="stage1-start__title" id="stage1-start-title">${STAGE1_START_TITLE}</h1>
    ${renderTestLabel(testLabel)}
    <p class="stage1-start__lede">当前仅开放漫游入口。RPG 与动画仍在准备中，尚不可进入。</p>
    <ul class="stage1-entries" aria-label="功能入口">
      <li class="stage1-entries__item">
        <button type="button" class="stage1-entry stage1-entry--primary" data-action="start-roam" data-autofocus><span class="stage1-entry__name">漫游</span></button>
      </li>
      <li class="stage1-entries__item">
        <button type="button" class="stage1-entry stage1-entry--disabled" data-action="start-rpg" data-entry="rpg" disabled aria-label="RPG" aria-describedby="stage1-rpg-description"><span class="stage1-entry__name">RPG</span><span class="stage1-entry__status">尚未开放</span></button>
        <span class="stage1-visually-hidden" id="stage1-rpg-description">RPG 入口尚未开放，当前只能选择漫游。</span>
      </li>
      <li class="stage1-entries__item">
        <button type="button" class="stage1-entry stage1-entry--disabled" data-action="start-animation" data-entry="animation" disabled aria-label="动画" aria-describedby="stage1-animation-description"><span class="stage1-entry__name">动画</span><span class="stage1-entry__status">尚未开放</span></button>
        <span class="stage1-visually-hidden" id="stage1-animation-description">动画入口尚未开放，当前只能选择漫游。</span>
      </li>
    </ul>
    ${renderNotice(notice)}
  </section>
</div>`;
}

function renderRoadList(world: WorldView): string {
  if (world.isMain !== true || !Array.isArray(world.roadList) || world.roadList.length === 0) return '';
  const items = world.roadList
    .map((entry) => {
      const label = typeof entry.label === 'string' ? entry.label : '';
      const safeLabel = escapeHtml(label);
      return `<li class="stage1-roadlist__item"><button type="button" class="stage1-roadlist__button" data-action="travel" data-scene-id="${escapeHtml(entry.sceneId)}" data-anchor-id="${escapeHtml(entry.anchorId)}" data-road-id="${escapeHtml(entry.id)}" aria-label="经路线列表前往${safeLabel}"><span class="stage1-roadlist__label">${safeLabel}</span><span class="stage1-roadlist__hint" aria-hidden="true">前往</span></button></li>`;
    })
    .join('\n      ');
  return `<section class="stage1-roadlist" aria-labelledby="stage1-roadlist-title">
    <h2 class="stage1-roadlist__title" id="stage1-roadlist-title">路线列表</h2>
    <ul class="stage1-roadlist__list">
      ${items}
    </ul>
  </section>`;
}

export function renderFocusPrompt(focus: WorldView['focus'] | null | undefined): string {
  if (!focus || typeof focus !== 'object') return '';
  return `<button type="button" class="stage1-focus" data-action="activate-interaction" data-interaction-id="${escapeHtml(focus.interactionId)}" style="left:${formatPercent(focus.xPct)}%;top:${formatPercent(focus.yPct)}%">
      <span class="stage1-focus__action">${escapeHtml(focus.actionLabel)}</span>
      <span class="stage1-focus__label">${escapeHtml(focus.label)}</span>
      <span class="stage1-focus__prompt">${escapeHtml(focus.prompt)}</span>
    </button>`;
}

function renderRoamingScreen(
  world: WorldView,
  hasModal: boolean,
  notice: string | null,
  fallbackTestLabel: string,
): string {
  const testLabel = textOr(world.testLabel, fallbackTestLabel);
  const sceneTitle = textOr(world.sceneTitle, '未命名场景');
  const pauseDisabled = world.pauseAvailable === false ? ' disabled' : '';
  const hudAttributes = hasModal ? ' inert aria-hidden="true"' : '';
  return `<div class="stage1-hud" data-hud-wrapper${hudAttributes}>
  <header class="stage1-hud__top">
    <div class="stage1-hud__identity">
      ${renderTestLabel(testLabel)}
      <h1 class="stage1-hud__title">${escapeHtml(sceneTitle)}</h1>
    </div>
    <button type="button" class="stage1-hud__pause" data-action="open-pause" aria-label="打开暂停菜单"${pauseDisabled}>暂停</button>
  </header>
  ${renderRoadList(world)}
  <div class="stage1-focus-layer" data-focus-layer aria-live="polite">${renderFocusPrompt(world.focus)}</div>
  ${renderNotice(notice)}
</div>`;
}

function renderInfoBody(modal: Extract<ModalView, { kind: 'info' }>): string {
  const title = textOr(modal.title, '介绍');
  const body = textOr(modal.body, '暂无介绍内容。');
  return `<header class="stage1-modal__header">
      <p class="stage1-modal__eyebrow">物品介绍</p>
      <h2 class="stage1-modal__title" id="stage1-info-title">${escapeHtml(title)}</h2>
    </header>
    <p class="stage1-modal__body">${escapeHtml(body)}</p>
    <div class="stage1-modal__actions">
      <button type="button" class="stage1-button stage1-button--primary" data-action="close-info" data-autofocus>关闭</button>
    </div>`;
}

function renderDialogueBody(modal: Extract<ModalView, { kind: 'dialogue' }>): string {
  const lineCount = Math.max(1, Math.floor(finiteNumber(modal.lineCount, 1)));
  const lineIndex = clampNumber(Math.floor(finiteNumber(modal.lineIndex, 0)), 0, lineCount - 1);
  const isLast = lineIndex >= lineCount - 1;
  const speaker = textOr(modal.speakerName, '对白');
  const placeholder =
    modal.placeholder === true
      ? '<span class="stage1-badge" data-placeholder-badge>占位对白</span>'
      : '';
  return `<header class="stage1-dialogue__head">
      <div class="stage1-dialogue__identity">
        <p class="stage1-modal__eyebrow">对白</p>
        <h2 class="stage1-modal__title" id="stage1-dialogue-speaker">${escapeHtml(speaker)}</h2>
      </div>
      ${placeholder}
    </header>
    <p class="stage1-dialogue__line">${escapeHtml(modal.line ?? '')}</p>
    <footer class="stage1-dialogue__footer">
      <p class="stage1-dialogue__counter" aria-label="第 ${lineIndex + 1} 句，共 ${lineCount} 句">${lineIndex + 1}/${lineCount}</p>
      <div class="stage1-modal__actions">
        <button type="button" class="stage1-button stage1-button--quiet" data-action="close-dialogue">关闭对话</button>
        <button type="button" class="stage1-button stage1-button--primary" data-action="dialogue-next" data-autofocus>${isLast ? '结束对白' : '下一句'}</button>
      </div>
    </footer>`;
}

function renderPauseBody(): string {
  return `<header class="stage1-modal__header">
      <p class="stage1-modal__eyebrow">游历暂停</p>
      <h2 class="stage1-modal__title" id="stage1-pause-title">暂停</h2>
    </header>
    <p class="stage1-modal__lede">游历已暂停。可以继续漫游，或查看操作帮助与鼠标灵敏度设置。</p>
    <div class="stage1-modal__menu">
      <button type="button" class="stage1-button stage1-button--primary stage1-button--block" data-action="resume" data-autofocus>继续</button>
      <button type="button" class="stage1-button stage1-button--secondary stage1-button--block" data-action="open-help">帮助</button>
      <button type="button" class="stage1-button stage1-button--secondary stage1-button--block" data-action="open-settings">设置</button>
      <button type="button" class="stage1-button stage1-button--quiet stage1-button--block stage1-button--end" data-action="end-journey">结束本次游历</button>
    </div>`;
}

function renderHelpBody(modal: Extract<ModalView, { kind: 'help' }>): string {
  const guide = Array.isArray(modal.guide) ? modal.guide : [];
  const rows = guide
    .map(
      (entry) =>
        `<li class="stage1-guide__item"><span class="stage1-guide__keys">${escapeHtml(entry?.keys ?? '')}</span><span class="stage1-guide__label">${escapeHtml(entry?.label ?? '')}</span></li>`,
    )
    .join('\n        ');
  const intro = rows.length > 0 ? '<p class="stage1-modal__lede">漫游时可使用以下键位与操作：</p>' : '';
  const list =
    rows.length > 0
      ? `<ul class="stage1-guide" aria-label="操作键位">\n        ${rows}\n      </ul>`
      : '<p class="stage1-modal__lede">当前没有可显示的操作说明。</p>';
  return `<header class="stage1-modal__header">
      <p class="stage1-modal__eyebrow">操作说明</p>
      <h2 class="stage1-modal__title" id="stage1-help-title">帮助</h2>
    </header>
    ${intro}
    ${list}
    <div class="stage1-modal__actions">
      <button type="button" class="stage1-button stage1-button--primary" data-action="close-overlay" data-autofocus>返回暂停</button>
    </div>`;
}

function renderSettingsBody(modal: Extract<ModalView, { kind: 'settings' }>): string {
  const rawMin = finiteNumber(modal.min, 0.25);
  const rawMax = finiteNumber(modal.max, 2.5);
  const lower = Math.min(rawMin, rawMax);
  const upper = Math.max(rawMin, rawMax);
  const rawStep = Math.abs(finiteNumber(modal.step, 0.05));
  const step = rawStep > 0 ? rawStep : 0.05;
  const sensitivity = clampNumber(finiteNumber(modal.mouseSensitivity, 1), lower, upper);
  const valueText = `${sensitivity.toFixed(2)}×`;
  const noticeText = typeof modal.notice === 'string' ? modal.notice : '';
  const hasNotice = noticeText.trim().length > 0;
  const noticeMarkup = hasNotice
    ? `<p class="stage1-modal__notice" id="stage1-sensitivity-notice" role="status" aria-live="polite">${escapeHtml(noticeText)}</p>`
    : '';
  const describedBy = hasNotice
    ? 'stage1-sensitivity-help stage1-sensitivity-notice'
    : 'stage1-sensitivity-help';
  return `<header class="stage1-modal__header">
      <p class="stage1-modal__eyebrow">操作偏好</p>
      <h2 class="stage1-modal__title" id="stage1-settings-title">设置</h2>
    </header>
    <div class="stage1-field">
      <div class="stage1-field__head">
        <label class="stage1-field__label" for="stage1-sensitivity">鼠标灵敏度</label>
        <output class="stage1-field__value" id="stage1-sensitivity-value" for="stage1-sensitivity">${valueText}</output>
      </div>
      <input class="stage1-field__range" id="stage1-sensitivity" type="range" data-action="set-sensitivity" data-setting="mouseSensitivity" min="${lower}" max="${upper}" step="${step}" value="${sensitivity.toFixed(2)}" aria-valuetext="${sensitivity.toFixed(2)} 倍" data-autofocus aria-describedby="${describedBy}">
      <p class="stage1-field__help" id="stage1-sensitivity-help">数值越大，转动视角越快。设置会保存在当前浏览器中。</p>
    </div>
    ${noticeMarkup}
    <div class="stage1-modal__actions">
      <button type="button" class="stage1-button stage1-button--quiet" data-action="reset-sensitivity">恢复默认</button>
      <button type="button" class="stage1-button stage1-button--primary" data-action="close-overlay">返回暂停</button>
    </div>`;
}

function renderModal(modal: ModalView | null | undefined): string {
  if (!modal || typeof modal !== 'object') return '';
  let kind: ModalKind;
  let labelledBy: string;
  let body: string;
  switch (modal.kind) {
    case 'info':
      kind = 'info';
      labelledBy = 'stage1-info-title';
      body = renderInfoBody(modal);
      break;
    case 'dialogue':
      kind = 'dialogue';
      labelledBy = 'stage1-dialogue-speaker';
      body = renderDialogueBody(modal);
      break;
    case 'pause':
      kind = 'pause';
      labelledBy = 'stage1-pause-title';
      body = renderPauseBody();
      break;
    case 'help':
      kind = 'help';
      labelledBy = 'stage1-help-title';
      body = renderHelpBody(modal);
      break;
    case 'settings':
      kind = 'settings';
      labelledBy = 'stage1-settings-title';
      body = renderSettingsBody(modal);
      break;
    default:
      return '';
  }
  return `<div class="stage1-modal" data-modal="${kind}" role="dialog" aria-modal="true" aria-labelledby="${labelledBy}">
  <div class="stage1-modal__scrim" aria-hidden="true"></div>
  <div class="stage1-modal__panel stage1-modal__panel--${kind}">
    ${body}
  </div>
</div>`;
}

function renderErrorRoot(error: ErrorView | null, testLabel: string): string {
  return `<div class="stage1-root" data-ui-root data-screen="error" role="alert" aria-live="assertive">
  ${renderErrorScreen(error, testLabel)}
</div>`;
}

/**
 * Render the complete Stage 1 overlay markup for one view-model snapshot.
 * Every interpolation is HTML-escaped and every visible state has a fallback.
 */
export function renderStage1Chrome(model: Stage1ViewModel): string {
  const view = (model ?? {}) as Partial<Stage1ViewModel>;
  const requestedScreen = normalizeScreen(view.screen);
  const testLabel = resolveTestLabel(view);
  const modalMarkup = renderModal(view.modal ?? null);
  const hasModal = modalMarkup.length > 0;

  if (requestedScreen === 'roaming') {
    if (!view.world || typeof view.world !== 'object') {
      return renderErrorRoot(FALLBACK_WORLD_ERROR, testLabel);
    }
    return `<div class="stage1-root" data-ui-root data-screen="roaming">
  ${renderRoamingScreen(view.world, hasModal, view.notice ?? null, testLabel)}
  ${modalMarkup}
</div>`;
  }

  if (requestedScreen === 'loading') {
    return `<div class="stage1-root" data-ui-root data-screen="loading" role="status" aria-live="polite" aria-busy="true">
  ${renderLoadingScreen(view.loading, testLabel)}
</div>`;
  }

  if (requestedScreen === 'start') {
    return `<div class="stage1-root" data-ui-root data-screen="start">
  ${renderStartScreen(testLabel, view.notice ?? null)}
  ${modalMarkup}
</div>`;
  }

  return renderErrorRoot(view.error ?? null, testLabel);
}
