import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  STAGE1_START_TITLE,
  STAGE1_TEST_LABEL,
  escapeHtml,
  renderFocusPrompt,
  renderStage1Chrome,
} from '../../src/stage1/ui/view.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
const VIEW_SOURCE = read('src/stage1/ui/view.ts');
const CSS_SOURCE = read('src/stage1/ui/stage1.css');
const TOKENS_SOURCE = read('src/styles/tokens.css');
const TEST_SOURCE = read('scripts/tests/stage1-ui.test.mjs');

const EMOJI_PATTERN =
  /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3)/u;

const ROAD_LIST = [
  {
    id: 'roadlist-yihong',
    label: '怡红院',
    sceneId: 'scene-blockout-yihong',
    anchorId: 'anchor-blockout-yihong-arrival',
  },
  {
    id: 'roadlist-xiaoxiang',
    label: '潇湘馆',
    sceneId: 'scene-blockout-xiaoxiang',
    anchorId: 'anchor-blockout-xiaoxiang-arrival',
  },
  {
    id: 'roadlist-jiamu',
    label: '贾母屋子',
    sceneId: 'scene-blockout-jiamu',
    anchorId: 'anchor-blockout-jiamu-arrival',
  },
];

const FOCUS = {
  interactionId: 'interaction-blockout-jiamu-vase',
  label: '占位瓷瓶',
  prompt: '按 E 或点击查看占位介绍',
  actionLabel: '查看',
  xPct: 48.5,
  yPct: 32.25,
};

function makeWorld(overrides = {}) {
  return {
    sceneTitle: '大观园主场景',
    isMain: true,
    testLabel: STAGE1_TEST_LABEL,
    roadList: ROAD_LIST.map((entry) => ({ ...entry })),
    focus: null,
    pauseAvailable: true,
    ...overrides,
  };
}

function makeView(overrides = {}) {
  return {
    screen: 'roaming',
    loading: null,
    error: null,
    world: makeWorld(),
    modal: null,
    notice: null,
    testLabel: STAGE1_TEST_LABEL,
    ...overrides,
  };
}

function errorView(overrides = {}) {
  return {
    title: '无法加载功能验证环境',
    message: '内容包未能读取，请检查网络或静态资源后重试。',
    details: ['<content>: contentVersion 缺失', 'public/content/dev-sandbox/world.json: HTTP 404'],
    retryLabel: '重试加载',
    returnLabel: '返回开始页',
    ...overrides,
  };
}

function openingTag(element) {
  const match = element.match(/^<[a-z0-9]+\b[^>]*>/i);
  return match ? match[0] : null;
}

function getAttr(tag, name) {
  const match = tag.match(new RegExp('(?:^|\\s)' + name + '="([^"]*)"'));
  return match ? match[1] : null;
}

function hasAttr(tag, name) {
  return new RegExp('(?:^|\\s)' + name + '(?=[\\s>=])').test(tag);
}

function allTags(html, tag) {
  return [...html.matchAll(new RegExp('<' + tag + '\\b[^>]*>', 'gi'))].map((match) => match[0]);
}

function elementsByTag(html, tag) {
  return [...html.matchAll(new RegExp('<' + tag + '\\b[^>]*>[\\s\\S]*?<\\/' + tag + '>', 'gi'))].map(
    (match) => match[0],
  );
}

function buttons(html) {
  return elementsByTag(html, 'button');
}

function buttonTags(html) {
  return allTags(html, 'button');
}

function buttonByAction(html, action) {
  return buttons(html).find((element) => getAttr(openingTag(element), 'data-action') === action) ?? null;
}

function buttonsByAction(html, action) {
  return buttons(html).filter((element) => getAttr(openingTag(element), 'data-action') === action);
}

function countOf(html, pattern) {
  return [...html.matchAll(pattern)].length;
}

function autofocusCount(html) {
  return countOf(html, /\sdata-autofocus(?=[\s>])/g);
}

function decodeEntities(value) {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function plainText(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function idsOf(html) {
  return [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
}

function assertRoot(html, screen) {
  assert.ok(
    html.startsWith('<div class="stage1-root" data-ui-root data-screen="' + screen + '"'),
    'root must carry data-ui-root and data-screen=' + screen,
  );
  assert.equal(countOf(html, /data-ui-root/g), 1, 'exactly one data-ui-root');
  assert.equal(countOf(html, /data-screen=/g), 1, 'only the root carries data-screen');
  assert.equal(html.includes('id="stage1-ui"'), false, 'returned root must not duplicate the persistent host id');
  const ids = idsOf(html);
  assert.equal(new Set(ids).size, ids.length, 'ids must be unique: ' + ids.join(', '));
}

function dialogOpeningTag(html) {
  const dialog = allTags(html, 'div').find((tag) => getAttr(tag, 'role') === 'dialog');
  assert.ok(dialog, 'expected a role=dialog overlay');
  assert.equal(getAttr(dialog, 'aria-modal'), 'true');
  const labelledBy = getAttr(dialog, 'aria-labelledby');
  assert.ok(labelledBy, 'dialog needs aria-labelledby');
  assert.ok(html.includes('id="' + labelledBy + '"'), 'aria-labelledby must reference an existing heading id');
  return dialog;
}

function hudTags(html) {
  return allTags(html, 'div').filter((tag) => hasAttr(tag, 'data-hud-wrapper'));
}

function focusLayerContent(html) {
  const match = html.match(
    /<div class="stage1-focus-layer" data-focus-layer aria-live="polite">([\s\S]*?)<\/div>/,
  );
  assert.ok(match, 'roaming HUD must contain the stable data-focus-layer container');
  return match[1];
}

test('the view exports the documented stage 1 constants and a complete HTML escaper', () => {
  assert.equal(STAGE1_TEST_LABEL, '功能验证环境 · 非正式内容');
  assert.equal(STAGE1_START_TITLE, '大观园');
  assert.equal(typeof renderStage1Chrome, 'function');
  assert.equal(typeof renderFocusPrompt, 'function');
  assert.equal(escapeHtml('<a href="x" title=\'y\'>&</a>'), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(42), '42');
});

test('loading screen exposes a polite status region with visible title, message and optional hint', () => {
  const html = renderStage1Chrome(
    makeView({
      screen: 'loading',
      world: null,
      loading: {
        title: '正在准备大观园',
        message: '正在初始化渲染器与功能验证环境。',
        hint: '首次载入可能需要几秒。',
      },
    }),
  );
  assertRoot(html, 'loading');
  const root = openingTag(html);
  assert.equal(getAttr(root, 'role'), 'status');
  assert.equal(getAttr(root, 'aria-live'), 'polite');
  assert.equal(getAttr(root, 'aria-busy'), 'true');
  const text = plainText(html);
  assert.ok(text.includes('正在准备大观园'));
  assert.ok(text.includes('正在初始化渲染器与功能验证环境。'));
  assert.ok(text.includes('首次载入可能需要几秒。'));
  assert.ok(text.includes(STAGE1_TEST_LABEL));
  assert.equal(autofocusCount(html), 0);
  assert.equal(countOf(html, /role="status"/g), 1);

  const withoutHint = renderStage1Chrome(
    makeView({
      screen: 'loading',
      world: null,
      loading: { title: '载入中', message: '请稍候。' },
    }),
  );
  assert.equal(withoutHint.includes('stage1-loading__hint'), false);
  assert.equal(withoutHint.includes('undefined'), false);
});

test('loading falls back to readable copy when the loading payload is missing', () => {
  const html = renderStage1Chrome(makeView({ screen: 'loading', world: null, loading: null }));
  assertRoot(html, 'loading');
  assert.equal(getAttr(openingTag(html), 'role'), 'status');
  const text = plainText(html);
  assert.ok(text.length > 20, 'loading fallback must not be blank');
  assert.ok(text.includes('大观园'));
  assert.equal(text.includes('undefined'), false);
  assert.equal(text.includes('null'), false);
});

test('start screen renders heading, exact test label, one enabled roam button and two disabled entries with descriptions', () => {
  const html = renderStage1Chrome(makeView({ screen: 'start', world: null }));
  assertRoot(html, 'start');
  assert.equal(plainText(elementsByTag(html, 'h1').join(' ')), '大观园');
  assert.ok(html.includes('<p class="stage1-test-label" data-test-label>' + STAGE1_TEST_LABEL + '</p>'));

  const roam = buttonByAction(html, 'start-roam');
  assert.ok(roam, 'missing start-roam button');
  const roamTag = openingTag(roam);
  assert.equal(getAttr(roamTag, 'type'), 'button');
  assert.equal(hasAttr(roamTag, 'disabled'), false);
  assert.ok(hasAttr(roamTag, 'data-autofocus'));
  assert.equal(plainText(roam), '漫游');
  assert.equal(autofocusCount(html), 1, 'only the roam button is autofocused on start');

  const rpg = buttonByAction(html, 'start-rpg');
  const animation = buttonByAction(html, 'start-animation');
  assert.ok(rpg && animation);
  for (const [element, name, descriptionId] of [
    [rpg, 'RPG', 'stage1-rpg-description'],
    [animation, '动画', 'stage1-animation-description'],
  ]) {
    const tag = openingTag(element);
    assert.ok(hasAttr(tag, 'disabled'), name + ' must use the native disabled attribute');
    assert.equal(getAttr(tag, 'aria-label'), name);
    assert.equal(getAttr(tag, 'aria-describedby'), descriptionId);
    const text = plainText(element);
    assert.ok(text.includes(name), name + ' needs a visible name');
    assert.ok(text.includes('尚未开放'), name + ' needs visible 尚未开放 text, not colour alone');
    const description = html.match(new RegExp('<span[^>]*id="' + descriptionId + '"[^>]*>([^<]*)</span>'));
    assert.ok(description, 'missing accessible description for ' + name);
    assert.ok(description[1].includes('尚未开放'), 'accessible description must explain the unavailable state');
  }
  assert.equal(hasAttr(openingTag(rpg), 'data-autofocus'), false);
  assert.equal(countOf(html, /\sdisabled(?=[\s>])/g), 2, 'exactly two native disabled buttons');
  assert.ok(plainText(html).includes('当前仅开放漫游入口'));
  assert.equal(html.includes('role="dialog"'), false);
});

test('start notice is announced politely only when present', () => {
  const withNotice = renderStage1Chrome(
    makeView({ screen: 'start', world: null, notice: '设置已恢复为默认值。' }),
  );
  assert.equal(countOf(withNotice, /class="stage1-notice"/g), 1);
  const notice = elementsByTag(withNotice, 'p').find((element) => element.includes('stage1-notice'));
  assert.equal(getAttr(openingTag(notice), 'role'), 'status');
  assert.equal(getAttr(openingTag(notice), 'aria-live'), 'polite');
  assert.equal(plainText(notice), '设置已恢复为默认值。');
  assert.equal(autofocusCount(withNotice), 1);

  const withoutNotice = renderStage1Chrome(makeView({ screen: 'start', world: null }));
  assert.equal(withoutNotice.includes('stage1-notice'), false);
  assert.equal(withoutNotice.includes('role="status"'), false);
});

test('error screen is an alert with title, message, details, retry and optional return action', () => {
  const html = renderStage1Chrome(
    makeView({ screen: 'error', world: null, error: errorView() }),
  );
  assertRoot(html, 'error');
  assert.equal(getAttr(openingTag(html), 'role'), 'alert');
  const text = plainText(html);
  assert.ok(text.includes('无法加载功能验证环境'));
  assert.ok(text.includes('内容包未能读取，请检查网络或静态资源后重试。'));
  assert.ok(text.includes('<content>: contentVersion 缺失'));
  assert.ok(text.includes('public/content/dev-sandbox/world.json: HTTP 404'));

  const details = elementsByTag(html, 'li');
  assert.equal(details.length, 2);
  assert.equal(plainText(details[0]), '<content>: contentVersion 缺失');

  const retry = buttonByAction(html, 'retry-load');
  const back = buttonByAction(html, 'return-start');
  assert.ok(retry && back);
  assert.equal(plainText(retry), '重试加载');
  assert.equal(plainText(back), '返回开始页');
  assert.ok(hasAttr(openingTag(retry), 'data-autofocus'));
  assert.equal(autofocusCount(html), 1);
  assert.equal(getAttr(openingTag(retry), 'type'), 'button');
  assert.equal(getAttr(openingTag(back), 'type'), 'button');
  assert.ok(plainText(html).includes(STAGE1_TEST_LABEL));
});

test('error screen drops the return action when returnLabel is null and filters empty details', () => {
  const html = renderStage1Chrome(
    makeView({
      screen: 'error',
      world: null,
      error: errorView({ returnLabel: null, details: ['第一条详情', '   ', ''] }),
    }),
  );
  assert.equal(buttonByAction(html, 'return-start'), null);
  assert.ok(buttonByAction(html, 'retry-load'));
  assert.equal(elementsByTag(html, 'li').length, 1);
  assert.equal(plainText(elementsByTag(html, 'li')[0]), '第一条详情');

  const withoutDetails = renderStage1Chrome(
    makeView({ screen: 'error', world: null, error: errorView({ details: [], returnLabel: '  ' }) }),
  );
  assert.equal(withoutDetails.includes('stage1-error__details'), false);
  assert.equal(buttonByAction(withoutDetails, 'return-start'), null);
});

test('error screen and unknown screens never render blank even when the error payload is missing', () => {
  for (const model of [
    makeView({ screen: 'error', world: null, error: null }),
    { ...makeView({ screen: 'error', world: null, error: null }), screen: 'unexpected' },
    null,
  ]) {
    const html = renderStage1Chrome(model);
    assertRoot(html, 'error');
    assert.equal(getAttr(openingTag(html), 'role'), 'alert');
    const text = plainText(html);
    assert.ok(text.length > 20, 'fallback error must not be blank');
    assert.ok(text.includes('加载失败'));
    assert.ok(buttonByAction(html, 'retry-load'), 'fallback error must offer retry');
    assert.equal(text.includes('undefined'), false);
    assert.equal(text.includes('NaN'), false);
  }
});

test('roaming HUD shows the test label, scene title, pause control and a stable focus layer', () => {
  const html = renderStage1Chrome(makeView());
  assertRoot(html, 'roaming');
  const text = plainText(html);
  assert.ok(text.includes(STAGE1_TEST_LABEL));
  assert.ok(text.includes('大观园主场景'));
  const h1 = elementsByTag(html, 'h1');
  assert.equal(h1.length, 1);
  assert.equal(plainText(h1[0]), '大观园主场景');

  const hud = hudTags(html);
  assert.equal(hud.length, 1);
  assert.equal(hasAttr(hud[0], 'inert'), false);
  assert.equal(hasAttr(hud[0], 'aria-hidden'), false);

  const pause = buttonByAction(html, 'open-pause');
  assert.ok(pause);
  assert.equal(getAttr(openingTag(pause), 'aria-label'), '打开暂停菜单');
  assert.equal(hasAttr(openingTag(pause), 'disabled'), false);
  assert.equal(plainText(pause), '暂停');
  assert.equal(autofocusCount(html), 0, 'roaming without a modal does not steal focus');
  assert.equal(html.includes('role="dialog"'), false);
  assert.equal(html.includes('aria-modal'), false);

  assert.equal(countOf(html, /data-focus-layer/g), 1);
  assert.equal(focusLayerContent(html), '');
  assert.equal(countOf(html, /data-action="activate-interaction"/g), 0);
  // aria-live polite stays on the focus layer even while it is empty.
  const layerTag = allTags(html, 'div').find((tag) => hasAttr(tag, 'data-focus-layer'));
  assert.equal(getAttr(layerTag, 'aria-live'), 'polite');
});

test('road list appears only for the main scene with entries and exposes travel data and labels', () => {
  const html = renderStage1Chrome(makeView());
  const section = elementsByTag(html, 'section').find((element) => element.includes('stage1-roadlist'));
  assert.ok(section, 'expected a road list section');
  assert.ok(section.includes('>路线列表</h2>'));
  const travel = buttonsByAction(html, 'travel');
  assert.equal(travel.length, 3);
  ROAD_LIST.forEach((entry, index) => {
    const tag = openingTag(travel[index]);
    assert.equal(getAttr(tag, 'data-scene-id'), entry.sceneId);
    assert.equal(getAttr(tag, 'data-anchor-id'), entry.anchorId);
    assert.equal(getAttr(tag, 'aria-label'), '经路线列表前往' + entry.label);
    assert.equal(plainText(travel[index]).includes(entry.label), true);
    assert.equal(plainText(travel[index]).includes('前往'), true);
  });
  const text = section;
  assert.ok(text.indexOf('怡红院') < text.indexOf('潇湘馆'));
  assert.ok(text.indexOf('潇湘馆') < text.indexOf('贾母屋子'));
});

test('road list is omitted for subscenes, non-main scenes and empty lists', () => {
  const subscene = renderStage1Chrome(
    makeView({ world: makeWorld({ isMain: false, sceneTitle: '潇湘馆验证场景' }) }),
  );
  assert.equal(subscene.includes('stage1-roadlist'), false);
  assert.equal(subscene.includes('路线列表'), false);
  assert.equal(countOf(subscene, /data-action="travel"/g), 0);
  assert.ok(plainText(subscene).includes('潇湘馆验证场景'));

  const empty = renderStage1Chrome(makeView({ world: makeWorld({ roadList: [] }) }));
  assert.equal(empty.includes('路线列表'), false);
  assert.equal(countOf(empty, /data-action="travel"/g), 0);

  const malformed = renderStage1Chrome(makeView({ world: makeWorld({ roadList: null }) }));
  assert.equal(malformed.includes('路线列表'), false);
});

test('a focus prompt sits only inside the focus layer and keeps the documented trigger attributes', () => {
  const html = renderStage1Chrome(makeView({ world: makeWorld({ focus: { ...FOCUS } }) }));
  const layer = focusLayerContent(html);
  assert.equal(layer, renderFocusPrompt(FOCUS));
  assert.equal(countOf(html, /data-action="activate-interaction"/g), 1, 'only one prompt may exist');
  assert.equal(countOf(html, /data-action="activate-interaction"/g), countOf(layer, /data-action="activate-interaction"/g));
  const prompt = buttonByAction(html, 'activate-interaction');
  assert.ok(prompt);
  const tag = openingTag(prompt);
  assert.equal(getAttr(tag, 'type'), 'button');
  assert.equal(getAttr(tag, 'data-interaction-id'), FOCUS.interactionId);
  assert.equal(getAttr(tag, 'style'), 'left:48.5%;top:32.25%');
  const text = plainText(prompt);
  assert.ok(text.includes(FOCUS.actionLabel));
  assert.ok(text.includes(FOCUS.label));
  assert.ok(text.includes(FOCUS.prompt));
  assert.equal(prompt.includes('<span class="stage1-focus__action">查看</span>'), true);
  assert.equal(prompt.includes('<span class="stage1-focus__label">占位瓷瓶</span>'), true);
  assert.equal(prompt.includes('<span class="stage1-focus__prompt">按 E 或点击查看占位介绍</span>'), true);
});

test('renderFocusPrompt clears on null and clamps percent coordinates to finite bounds', () => {
  assert.equal(renderFocusPrompt(null), '');
  assert.equal(renderFocusPrompt(undefined), '');
  const clamped = renderFocusPrompt({ ...FOCUS, xPct: -12, yPct: 140 });
  assert.equal(getAttr(openingTag(clamped), 'style'), 'left:0%;top:100%');
  const nonFinite = renderFocusPrompt({ ...FOCUS, xPct: Number.NaN, yPct: Number.POSITIVE_INFINITY });
  assert.equal(getAttr(openingTag(nonFinite), 'style'), 'left:50%;top:50%');
  const decimal = renderFocusPrompt({ ...FOCUS, xPct: 12.3456, yPct: 99.999 });
  assert.equal(getAttr(openingTag(decimal), 'style'), 'left:12.35%;top:100%');
  assert.equal(countOf(renderStage1Chrome(makeView()), /data-action="activate-interaction"/g), 0);
});

test('roaming notice uses a polite live region only when present', () => {
  const html = renderStage1Chrome(makeView({ notice: '鼠标灵敏度未能保存，本次会话内仍会生效。' }));
  const notice = elementsByTag(html, 'p').find((element) => element.includes('stage1-notice'));
  assert.ok(notice);
  assert.equal(getAttr(openingTag(notice), 'role'), 'status');
  assert.equal(getAttr(openingTag(notice), 'aria-live'), 'polite');
  assert.equal(plainText(notice), '鼠标灵敏度未能保存，本次会话内仍会生效。');
  assert.equal(countOf(html, /class="stage1-notice"/g), 1);

  const withoutNotice = renderStage1Chrome(makeView());
  assert.equal(withoutNotice.includes('stage1-notice'), false);
  assert.equal(withoutNotice.includes('role="status"'), false);
});

test('pause button is disabled when pauseAvailable is false', () => {
  const html = renderStage1Chrome(makeView({ world: makeWorld({ pauseAvailable: false }) }));
  const pause = buttonByAction(html, 'open-pause');
  assert.ok(pause);
  assert.ok(hasAttr(openingTag(pause), 'disabled'));
  assert.equal(getAttr(openingTag(pause), 'aria-label'), '打开暂停菜单');
});

test('info modal is a labelled modal dialog with title, body and one autofocused close button', () => {
  const body = '这是一段占位介绍。\n第二段用于验证换行。';
  const html = renderStage1Chrome(
    makeView({
      world: makeWorld({ focus: { ...FOCUS } }),
      modal: { kind: 'info', title: '占位瓷瓶', body },
    }),
  );
  assertRoot(html, 'roaming');
  const dialog = dialogOpeningTag(html);
  assert.equal(getAttr(dialog, 'data-modal'), 'info');
  assert.equal(html.includes('id="stage1-info-title"'), true);
  const heading = elementsByTag(html, 'h2').find((element) => element.includes('id="stage1-info-title"'));
  assert.equal(plainText(heading), '占位瓷瓶');
  assert.ok(html.includes('<p class="stage1-modal__body">这是一段占位介绍。\n第二段用于验证换行。</p>'));
  const close = buttonByAction(html, 'close-info');
  assert.ok(close);
  assert.equal(plainText(close), '关闭');
  assert.ok(hasAttr(openingTag(close), 'data-autofocus'));
  assert.equal(autofocusCount(html), 1);
  assert.equal(hudTags(html).some((tag) => hasAttr(tag, 'inert')), true);
  assert.equal(hudTags(html)[0].includes('aria-hidden="true"'), true);
});

test('dialogue modal advances through labels, counter, placeholder badge and next/last button text', () => {
  const base = {
    kind: 'dialogue',
    speakerName: '林黛玉',
    line: '占位对白：这一段只是为了验证对话推进。',
    lineIndex: 0,
    lineCount: 3,
    placeholder: true,
  };
  const first = renderStage1Chrome(makeView({ modal: base }));
  dialogOpeningTag(first);
  const heading = elementsByTag(first, 'h2').find((element) => element.includes('id="stage1-dialogue-speaker"'));
  assert.equal(plainText(heading), '林黛玉');
  const text = plainText(first);
  assert.ok(text.includes('占位对白：这一段只是为了验证对话推进。'));
  assert.ok(text.includes('1/3'));
  assert.equal(countOf(first, /data-placeholder-badge/g), 1);
  assert.ok(text.includes('占位对白'));
  const next = buttonByAction(first, 'dialogue-next');
  assert.ok(next);
  assert.equal(plainText(next), '下一句');
  assert.ok(hasAttr(openingTag(next), 'data-autofocus'));
  assert.equal(autofocusCount(first), 1);
  assert.ok(buttonByAction(first, 'close-dialogue'));

  const middle = renderStage1Chrome(makeView({ modal: { ...base, lineIndex: 1, line: '第二句。' } }));
  assert.equal(plainText(buttonByAction(middle, 'dialogue-next')), '下一句');
  assert.ok(plainText(middle).includes('2/3'));

  const last = renderStage1Chrome(
    makeView({ modal: { ...base, lineIndex: 2, line: '最后一句。', placeholder: false } }),
  );
  assert.equal(plainText(buttonByAction(last, 'dialogue-next')), '结束对白');
  assert.ok(plainText(last).includes('3/3'));
  assert.equal(countOf(last, /data-placeholder-badge/g), 0);
  assert.equal(plainText(last).includes('占位对白'), false);
  assert.equal(autofocusCount(last), 1);
  assert.ok(hasAttr(openingTag(buttonByAction(last, 'dialogue-next')), 'data-autofocus'));
  assert.equal(hudTags(last).some((tag) => hasAttr(tag, 'inert')), true);
});

test('dialogue counter clamps malformed indices and counts without rendering NaN', () => {
  const variants = [
    [{ lineIndex: 99, lineCount: 3 }, '3/3', '结束对白'],
    [{ lineIndex: -4, lineCount: 3 }, '1/3', '下一句'],
    [{ lineIndex: Number.NaN, lineCount: 3 }, '1/3', '下一句'],
    [{ lineIndex: 0, lineCount: 0 }, '1/1', '结束对白'],
    [{ lineIndex: 'x', lineCount: 'y' }, '1/1', '结束对白'],
  ];
  for (const [values, counter, primaryLabel] of variants) {
    const html = renderStage1Chrome(
      makeView({
        modal: {
          kind: 'dialogue',
          speakerName: '紫鹃',
          line: '占位对白。',
          lineIndex: values.lineIndex,
          lineCount: values.lineCount,
          placeholder: false,
        },
      }),
    );
    const counterElement = elementsByTag(html, 'p').find((element) => element.includes('stage1-dialogue__counter'));
    assert.ok(plainText(counterElement).includes(counter), 'expected counter ' + counter);
    assert.equal(plainText(buttonByAction(html, 'dialogue-next')), primaryLabel);
    assert.equal(html.includes('NaN'), false);
    assert.equal(autofocusCount(html), 1);
  }
});

test('pause modal offers resume, help, settings and end journey with resume autofocused', () => {
  const html = renderStage1Chrome(makeView({ modal: { kind: 'pause' } }));
  assertRoot(html, 'roaming');
  dialogOpeningTag(html);
  const heading = elementsByTag(html, 'h2').find((element) => element.includes('id="stage1-pause-title"'));
  assert.equal(plainText(heading), '暂停');
  const resume = buttonByAction(html, 'resume');
  assert.ok(resume);
  assert.equal(plainText(resume), '继续');
  assert.ok(hasAttr(openingTag(resume), 'data-autofocus'));
  assert.equal(autofocusCount(html), 1);
  assert.equal(plainText(buttonByAction(html, 'open-help')), '帮助');
  assert.equal(plainText(buttonByAction(html, 'open-settings')), '设置');
  assert.equal(plainText(buttonByAction(html, 'end-journey')), '结束本次游历');
  for (const action of ['resume', 'open-help', 'open-settings', 'end-journey']) {
    assert.equal(getAttr(openingTag(buttonByAction(html, action)), 'type'), 'button');
  }
  assert.equal(buttonsByAction(html, 'travel').length, 3, 'HUD stays rendered behind the dialog');
  assert.equal(hudTags(html).some((tag) => hasAttr(tag, 'inert')), true);
  assert.equal(countOf(html, /role="dialog"/g), 1);
  assert.equal(countOf(html, /aria-modal="true"/g), 1);
});

test('help modal renders every guide keys/label pair and returns to pause with the only autofocus', () => {
  const guide = [
    { keys: 'W A S D', label: '前后左右移动' },
    { keys: '鼠标', label: '转动视角' },
    { keys: 'E / 点击', label: '与面前的人物或物品交互' },
    { keys: 'Esc', label: '暂停或关闭最上层界面' },
    { keys: 'Tab', label: '在可交互控件之间移动焦点' },
  ];
  const html = renderStage1Chrome(makeView({ modal: { kind: 'help', guide } }));
  dialogOpeningTag(html);
  const heading = elementsByTag(html, 'h2').find((element) => element.includes('id="stage1-help-title"'));
  assert.equal(plainText(heading), '帮助');
  const guideList = elementsByTag(html, 'ul').find((element) => element.includes('stage1-guide'));
  assert.ok(guideList, 'expected the guide list');
  const items = elementsByTag(guideList, 'li');
  assert.equal(items.length, guide.length);
  guide.forEach((entry, index) => {
    const text = plainText(items[index]);
    assert.ok(text.includes(entry.keys), 'missing keys ' + entry.keys);
    assert.ok(text.includes(entry.label), 'missing label ' + entry.label);
  });
  const back = buttonByAction(html, 'close-overlay');
  assert.ok(back);
  assert.equal(plainText(back), '返回暂停');
  assert.ok(hasAttr(openingTag(back), 'data-autofocus'));
  assert.equal(autofocusCount(html), 1);
  assert.equal(hudTags(html).some((tag) => hasAttr(tag, 'inert')), true);

  const empty = renderStage1Chrome(makeView({ modal: { kind: 'help', guide: [] } }));
  assert.equal(elementsByTag(empty, 'li').filter((element) => element.includes('stage1-guide__item')).length, 0);
  assert.ok(buttonByAction(empty, 'close-overlay'));
  assert.ok(plainText(empty).includes('帮助'));
  assert.equal(autofocusCount(empty), 1);
});

test('settings modal binds label, slider constraints and formatted value, with optional notice', () => {
  const html = renderStage1Chrome(
    makeView({
      modal: {
        kind: 'settings',
        mouseSensitivity: 1.25,
        min: 0.25,
        max: 2.5,
        step: 0.05,
        notice: '本地设置已损坏，已恢复为默认值。',
      },
    }),
  );
  assertRoot(html, 'roaming');
  dialogOpeningTag(html);
  const heading = elementsByTag(html, 'h2').find((element) => element.includes('id="stage1-settings-title"'));
  assert.equal(plainText(heading), '设置');

  const label = elementsByTag(html, 'label').find((element) => element.includes('鼠标灵敏度'));
  assert.ok(label);
  assert.equal(getAttr(openingTag(label), 'for'), 'stage1-sensitivity');

  const inputs = allTags(html, 'input');
  assert.equal(inputs.length, 1);
  const input = inputs[0];
  assert.equal(getAttr(input, 'id'), 'stage1-sensitivity');
  assert.equal(getAttr(input, 'type'), 'range');
  assert.equal(getAttr(input, 'data-action'), 'set-sensitivity');
  assert.equal(getAttr(input, 'data-setting'), 'mouseSensitivity');
  assert.equal(getAttr(input, 'min'), '0.25');
  assert.equal(getAttr(input, 'max'), '2.5');
  assert.equal(getAttr(input, 'step'), '0.05');
  assert.equal(getAttr(input, 'value'), '1.25');
  assert.ok(hasAttr(input, 'data-autofocus'));
  assert.equal(autofocusCount(html), 1);
  const describedBy = getAttr(input, 'aria-describedby');
  assert.ok(describedBy.includes('stage1-sensitivity-help'));
  for (const id of describedBy.split(/\s+/)) {
    assert.ok(html.includes('id="' + id + '"'), 'aria-describedby target missing: ' + id);
  }
  const help = elementsByTag(html, 'p').find((element) => element.includes('id="stage1-sensitivity-help"'));
  assert.ok(plainText(help).includes('数值越大'));

  const output = elementsByTag(html, 'output').find((element) => element.includes('stage1-sensitivity-value'));
  assert.ok(output);
  assert.equal(plainText(output), '1.25×');
  assert.equal(getAttr(openingTag(output), 'for'), 'stage1-sensitivity');

  const notice = elementsByTag(html, 'p').find((element) => element.includes('stage1-modal__notice'));
  assert.ok(notice);
  assert.equal(getAttr(openingTag(notice), 'role'), 'status');
  assert.equal(getAttr(openingTag(notice), 'aria-live'), 'polite');
  assert.equal(plainText(notice), '本地设置已损坏，已恢复为默认值。');
  assert.ok(describedBy.includes('stage1-sensitivity-notice'));

  const reset = buttonByAction(html, 'reset-sensitivity');
  const back = buttonByAction(html, 'close-overlay');
  assert.ok(reset && back);
  assert.equal(plainText(reset), '恢复默认');
  assert.equal(plainText(back), '返回暂停');
  assert.equal(hasAttr(openingTag(reset), 'data-autofocus'), false);
  assert.equal(hasAttr(openingTag(back), 'data-autofocus'), false);
});

test('settings modal formats two decimals, clamps values and omits the notice when absent', () => {
  const make = (overrides) =>
    renderStage1Chrome(
      makeView({
        modal: {
          kind: 'settings',
          mouseSensitivity: 1,
          min: 0.25,
          max: 2.5,
          step: 0.05,
          notice: null,
          ...overrides,
        },
      }),
    );
  const defaulted = make({});
  const output = elementsByTag(defaulted, 'output')[0];
  assert.equal(plainText(output), '1.00×');
  assert.equal(getAttr(allTags(defaulted, 'input')[0], 'value'), '1.00');
  assert.equal(defaulted.includes('stage1-modal__notice'), false);
  assert.equal(getAttr(allTags(defaulted, 'input')[0], 'aria-describedby'), 'stage1-sensitivity-help');

  const high = make({ mouseSensitivity: 99 });
  assert.equal(plainText(elementsByTag(high, 'output')[0]), '2.50×');
  assert.equal(getAttr(allTags(high, 'input')[0], 'value'), '2.50');
  const low = make({ mouseSensitivity: -3 });
  assert.equal(plainText(elementsByTag(low, 'output')[0]), '0.25×');
  assert.equal(getAttr(allTags(low, 'input')[0], 'value'), '0.25');
  const broken = make({ mouseSensitivity: Number.NaN, min: -2, max: -1 });
  assert.equal(broken.includes('NaN'), false);
  assert.equal(plainText(elementsByTag(broken, 'output')[0]), '-1.00×');
  assert.equal(getAttr(allTags(broken, 'input')[0], 'min'), '-2');
  assert.equal(getAttr(allTags(broken, 'input')[0], 'max'), '-1');

  const custom = make({ mouseSensitivity: 0.8, min: 0.5, max: 3, step: 0.1 });
  const input = allTags(custom, 'input')[0];
  assert.equal(getAttr(input, 'min'), '0.5');
  assert.equal(getAttr(input, 'max'), '3');
  assert.equal(getAttr(input, 'step'), '0.1');
  assert.equal(getAttr(input, 'value'), '0.80');
  assert.equal(plainText(elementsByTag(custom, 'output')[0]), '0.80×');
});

test('HUD becomes inert behind every modal kind and is not inert without a modal', () => {
  const modals = [
    { kind: 'info', title: '介绍', body: '正文' },
    { kind: 'dialogue', speakerName: '林黛玉', line: '占位对白。', lineIndex: 0, lineCount: 1, placeholder: true },
    { kind: 'pause' },
    { kind: 'help', guide: [] },
    { kind: 'settings', mouseSensitivity: 1, min: 0.25, max: 2.5, step: 0.05, notice: null },
  ];
  for (const modal of modals) {
    const html = renderStage1Chrome(makeView({ modal }));
    const hud = hudTags(html);
    assert.equal(hud.length, 1);
    assert.equal(hasAttr(hud[0], 'inert'), true, 'HUD must be inert for ' + modal.kind);
    assert.equal(getAttr(hud[0], 'aria-hidden'), 'true');
    assert.equal(countOf(html, /role="dialog"/g), 1);
    dialogOpeningTag(html);
    assert.equal(autofocusCount(html), 1, 'every modal has exactly one autofocus: ' + modal.kind);
    assert.equal(plainText(html).includes(STAGE1_TEST_LABEL), true, 'test label stays in the DOM: ' + modal.kind);
  }
  const plain = renderStage1Chrome(makeView());
  assert.equal(hasAttr(hudTags(plain)[0], 'inert'), false);
  const unknownModal = renderStage1Chrome(makeView({ modal: { kind: 'unknown' } }));
  assert.equal(unknownModal.includes('role="dialog"'), false);
  assert.equal(hasAttr(hudTags(unknownModal)[0], 'inert'), false);
});

test('every untrusted string is escaped in text and attribute positions', () => {
  const attack = '<img src=x onerror="alert(1)">';
  const attributeAttack = '"><script>alert(2)</script>';
  const escapedAttack = '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;';
  const label = '路线' + attributeAttack;
  const html = renderStage1Chrome(
    makeView({
      testLabel: attack,
      notice: attack,
      world: makeWorld({
        sceneTitle: attack,
        testLabel: attack,
        roadList: [
          {
            id: 'road' + attributeAttack,
            label,
            sceneId: 'scene' + attributeAttack,
            anchorId: 'anchor' + attributeAttack,
          },
        ],
        focus: {
          interactionId: 'interaction' + attributeAttack,
          label: attack,
          prompt: attack,
          actionLabel: attack,
          xPct: 40,
          yPct: 40,
        },
      }),
      modal: { kind: 'info', title: attack, body: attack },
    }),
  );
  assert.equal(/<script/i.test(html), false);
  assert.equal(/<img/i.test(html), false);
  assert.ok(html.includes(escapedAttack));
  assert.equal(html.includes(attack), false);
  assert.equal(html.includes(attributeAttack), false);
  const travel = buttonByAction(html, 'travel');
  const tag = openingTag(travel);
  assert.equal(decodeEntities(getAttr(tag, 'data-road-id')), 'road' + attributeAttack);
  assert.equal(decodeEntities(getAttr(tag, 'data-scene-id')), 'scene' + attributeAttack);
  assert.equal(decodeEntities(getAttr(tag, 'aria-label')), '经路线列表前往' + label);
  assert.equal(countOf(html, /data-action="travel"/g), 1);
  assert.equal(countOf(html, /data-action="activate-interaction"/g), 1);
  assertRoot(html, 'roaming');

  const dialogue = renderStage1Chrome(
    makeView({
      modal: {
        kind: 'dialogue',
        speakerName: attack,
        line: attack,
        lineIndex: 0,
        lineCount: 1,
        placeholder: true,
      },
    }),
  );
  assert.equal(/<img/i.test(dialogue), false);
  assert.ok(dialogue.includes(escapedAttack));
  const help = renderStage1Chrome(
    makeView({
      modal: {
        kind: 'help',
        guide: [{ keys: attack, label: attack }],
      },
    }),
  );
  assert.equal(/<img/i.test(help), false);
  assert.ok(help.includes(escapedAttack));
  const settings = renderStage1Chrome(
    makeView({
      modal: { kind: 'settings', mouseSensitivity: 1, min: 0.25, max: 2.5, step: 0.05, notice: attack },
    }),
  );
  assert.equal(/<img/i.test(settings), false);
  assert.ok(settings.includes(escapedAttack));
  const start = renderStage1Chrome(makeView({ screen: 'start', world: null, testLabel: attack }));
  assert.equal(/<img/i.test(start), false);
  assert.ok(start.includes(escapedAttack));
  const error = renderStage1Chrome(
    makeView({
      screen: 'error',
      world: null,
      error: {
        title: attack,
        message: attack,
        details: [attack],
        retryLabel: attack,
        returnLabel: attack,
      },
    }),
  );
  assert.equal(/<img/i.test(error), false);
  assert.ok(error.includes(escapedAttack));
});

test('all rendered states stay unique-id, fallback-safe and free of undefined or NaN', () => {
  const states = [
    makeView({ screen: 'loading', world: null, loading: { title: '加载中', message: '请稍候。' } }),
    makeView({ screen: 'start', world: null }),
    makeView({ screen: 'error', world: null, error: errorView() }),
    makeView(),
    makeView({ world: makeWorld({ focus: { ...FOCUS } }) }),
    makeView({ modal: { kind: 'info', title: '占位物品', body: '占位说明。' } }),
    makeView({
      modal: { kind: 'dialogue', speakerName: '紫鹃', line: '占位对白。', lineIndex: 2, lineCount: 3, placeholder: true },
    }),
    makeView({ modal: { kind: 'pause' } }),
    makeView({ modal: { kind: 'help', guide: [{ keys: 'Esc', label: '暂停' }] } }),
    makeView({ modal: { kind: 'settings', mouseSensitivity: 1, min: 0.25, max: 2.5, step: 0.05, notice: null } }),
    makeView({ screen: 'roaming', world: null }),
  ];
  for (const model of states) {
    const html = renderStage1Chrome(model);
    assert.equal(/undefined|NaN|\[object Object\]/.test(html), false);
    const ids = idsOf(html);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(plainText(html).length > 0);
  }
  // Malformed inputs must not throw or vanish silently.
  const weird = renderStage1Chrome({
    ...makeView({ screen: 'roaming' }),
    world: { ...makeWorld({ focus: { ...FOCUS, xPct: 'x', yPct: null } }), roadList: null },
  });
  assertRoot(weird, 'roaming');
  assert.ok(buttonByAction(weird, 'activate-interaction'));
  assert.equal(countOf(weird, /data-action="travel"/g), 0);
  assert.equal(weird.includes('NaN'), false);
});

test('stage1.css is token-driven with no imports, remote URLs, raw colours or emoji', () => {
  assert.equal(/@import\b/i.test(CSS_SOURCE), false);
  assert.equal(/@font-face/i.test(CSS_SOURCE), false);
  assert.equal(/\burl\s*\(/i.test(CSS_SOURCE), false);
  assert.equal(/#[0-9a-f]{3,8}\b/i.test(CSS_SOURCE), false, 'raw hex colours are not allowed');
  assert.equal(/\brgba?\s*\(|\bhsla?\s*\(/i.test(CSS_SOURCE), false, 'raw rgb/hsl colours are not allowed');
  assert.equal(
    /\b(?:color|background(?:-color|-image)?|border(?:-[a-z]+)?-color|outline-color|fill|stroke)\s*:\s*(?:white|black|red|blue|green|yellow|orange|purple|gray|grey|pink|cyan|magenta|navy|teal|silver|maroon|olive|lime|aqua|fuchsia)\b/i.test(
      CSS_SOURCE,
    ),
    false,
    'named raw colours are not allowed',
  );
  const defined = new Set([...TOKENS_SOURCE.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]));
  const referenced = [...CSS_SOURCE.matchAll(/var\(\s*(--[a-z0-9-]+)/g)].map((match) => match[1]);
  assert.ok(referenced.length > 40, 'expected substantial token usage');
  const missing = [...new Set(referenced)].filter((token) => !defined.has(token));
  assert.deepEqual(missing, []);
  assert.ok(referenced.includes('--focus-ring'));
  assert.ok(referenced.includes('--surface-canvas'));
});

test('stage1.css defines full-viewport overlay, modal, reduced-motion and visible focus rules', () => {
  assert.match(CSS_SOURCE, /#stage1-ui,\s*\[data-ui-root\]\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*0;/s);
  assert.match(CSS_SOURCE, /#stage1-world\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*0;/s);
  assert.match(CSS_SOURCE, /#stage1-canvas\s*\{[^}]*display:\s*block;[^}]*width:\s*100%;[^}]*height:\s*100%;/s);
  assert.match(CSS_SOURCE, /focus-visible[^{]*\{[^}]*outline:[^;]*var\(--focus-ring\)/s);
  assert.match(CSS_SOURCE, /\.stage1-field__range:focus\s*\{[^}]*outline:[^;]*var\(--focus-ring\)/s);
  assert.match(CSS_SOURCE, /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*animation:\s*none\s*!important;[\s\S]*transition:\s*none\s*!important;/);

  const screen = CSS_SOURCE.match(/\.stage1-screen\s*\{([^}]*)\}/);
  assert.ok(screen);
  assert.match(screen[1], /position:\s*absolute/);
  assert.match(screen[1], /inset:\s*0/);
  assert.match(screen[1], /background-color:\s*var\(--surface-canvas\)/);
  assert.match(screen[1], /pointer-events:\s*auto/);

  const modal = CSS_SOURCE.match(/\.stage1-modal\s*\{([^}]*)\}/);
  assert.ok(modal);
  assert.match(modal[1], /position:\s*absolute/);
  assert.match(modal[1], /inset:\s*0/);
  const panel = CSS_SOURCE.match(/\.stage1-modal__panel\s*\{([^}]*)\}/);
  assert.ok(panel);
  assert.match(panel[1], /max-height:/);
  assert.match(panel[1], /overflow-y:\s*auto/);
  assert.match(panel[1], /background-color:\s*var\(--surface-panel-solid\)/);

  const hud = CSS_SOURCE.match(/\.stage1-hud\s*\{([^}]*)\}/);
  assert.ok(hud);
  assert.match(hud[1], /pointer-events:\s*none/);
  for (const selector of ['.stage1-hud__pause', '.stage1-roadlist', '.stage1-focus']) {
    const block = CSS_SOURCE.match(new RegExp(selector.replace('.', '\\.') + '\\s*\\{([^}]*)\\}'));
    assert.ok(block, 'missing rule for ' + selector);
    assert.match(block[1], /pointer-events:\s*auto/, selector + ' must accept pointer input');
  }

  for (const selector of [
    '.stage1-focus-layer',
    '.stage1-visually-hidden',
    '.stage1-notice',
    '.stage1-badge',
    '.stage1-guide',
    '.stage1-field__range',
    '.stage1-entry--disabled',
    '.stage1-entry__status',
    '.stage1-modal__notice',
  ]) {
    assert.ok(CSS_SOURCE.includes(selector), 'missing stylesheet rule ' + selector);
  }
  assert.match(CSS_SOURCE, /@media\s*\(max-height:\s*740px\)/);
  assert.match(CSS_SOURCE, /\.stage1-entry--disabled\s*\{[^}]*border-style:\s*dashed/);
});

test('owned source and test files contain no emoji and use LF line endings', () => {
  for (const [name, source] of [
    ['view.ts', VIEW_SOURCE],
    ['stage1.css', CSS_SOURCE],
    ['stage1-ui.test.mjs', TEST_SOURCE],
  ]) {
    assert.equal(EMOJI_PATTERN.test(source), false, name + ' must not contain emoji');
    assert.equal(source.includes('\r'), false, name + ' must use LF line endings');
  }
});
