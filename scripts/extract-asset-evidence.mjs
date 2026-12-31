import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { ASSET_DATA_PATHS, REPOSITORY_ROOT, loadCorpus } from './asset-data.mjs';

const MAX_REFS_PER_ENTRY = 6;

/**
 * Controlled extraction rules. Every courtyard lists corpus aliases (including
 * the original plaque name used before the imperial naming in chapter 18),
 * optional description section hints, and item keywords with a canonical name.
 */
const COURTYARD_RULES = [
  {
    sceneId: 'Y1',
    aliases: ['瀟湘館', '有鳳來儀'],
    sections: [
      {
        chapterId: 'chapter-017',
        from: 7,
        to: 8,
        reason: 'Chapter 17 describes the lodge under the plaque 有鳳來儀 before chapter 18 names it 瀟湘館.',
      },
    ],
    items: [
      { name: '翠竹', keywords: ['翠竹', '斑竹', '竹子'] },
      { name: '梨花', keywords: ['梨花'] },
      { name: '芭蕉', keywords: ['芭蕉'] },
    ],
  },
  {
    sceneId: 'Y2',
    aliases: ['怡紅院', '怡紅快綠', '紅香綠玉'],
    sections: [
      {
        chapterId: 'chapter-017',
        from: 26,
        to: 27,
        reason: 'Chapter 17 describes the courtyard before chapter 18 names it 怡紅院.',
      },
    ],
    items: [
      { name: '西府海棠', keywords: ['西府海棠'] },
      { name: '芭蕉', keywords: ['芭蕉'] },
      { name: '山石', keywords: ['山石'] },
      { name: '薔薇', keywords: ['薔薇'] },
      { name: '寶相', keywords: ['寶相'] },
      { name: '碧桃', keywords: ['碧桃'] },
      { name: '金魚', keywords: ['金魚'] },
    ],
  },
  {
    sceneId: 'Y3',
    aliases: ['蘅蕪苑', '蘅芷清芬'],
    sections: [
      {
        chapterId: 'chapter-017',
        from: 18,
        to: 18,
        reason: 'Chapter 17 describes the courtyard under the plaque name 蘅芷清芬.',
      },
      {
        chapterId: 'chapter-040',
        from: 13,
        to: 13,
        reason: 'Chapter 40 enters 蘅蕪苑 and describes the plants and vase of chrysanthemums inside.',
      },
    ],
    items: [
      { name: '異草', keywords: ['異草', '异草'] },
      { name: '藤蘿', keywords: ['藤蘿', '藤蘿'] },
      { name: '杜若', keywords: ['杜若'] },
      { name: '青芷', keywords: ['青芷'] },
      { name: '菊花', keywords: ['菊花'] },
    ],
  },
  {
    sceneId: 'Y4',
    aliases: ['稻香村', '杏簾在望', '杏帘在望', '浣葛山莊'],
    sections: [
      {
        chapterId: 'chapter-017',
        from: 11,
        to: 13,
        reason: 'Chapter 17 describes the farm before the name 稻香村 is settled in paragraph 13.',
      },
    ],
    items: [
      { name: '杏花', keywords: ['杏花'] },
      { name: '桑', keywords: ['桑'] },
      { name: '榆', keywords: ['榆'] },
      { name: '槿', keywords: ['槿'] },
      { name: '柘', keywords: ['柘'] },
      { name: '菜花', keywords: ['菜花'] },
      { name: '酒幌', keywords: ['酒幌'] },
      { name: '石碣', keywords: ['石碣'] },
      { name: '桔槔', keywords: ['桔槔'] },
      { name: '轆轤', keywords: ['轆轤'] },
    ],
  },
  {
    sceneId: 'Y5',
    aliases: ['秋爽齋'],
    sections: [
      {
        chapterId: 'chapter-037',
        from: 8,
        to: 11,
        reason: 'Chapter 37 names 秋爽齋 and the plant nicknames around it.',
      },
      {
        chapterId: 'chapter-040',
        from: 9,
        to: 11,
        reason: 'Chapter 40 enters 秋爽齋 and looks out at the rear courtyard.',
      },
    ],
    items: [
      { name: '梧桐', keywords: ['梧桐'] },
      { name: '芭蕉', keywords: ['芭蕉'] },
    ],
  },
  {
    sceneId: 'Y6',
    aliases: ['紫菱洲', '綴錦樓', '綴錦閣'],
    items: [],
  },
  {
    sceneId: 'Y7',
    aliases: ['蓼風軒', '暖香塢'],
    items: [],
  },
  {
    sceneId: 'Y8',
    aliases: ['櫳翠庵'],
    items: [{ name: '紅梅', keywords: ['紅梅'] }],
  },
  {
    sceneId: 'Y9',
    aliases: ['省親別墅', '大觀樓', '玉石牌坊'],
    items: [{ name: '玉石牌坊', keywords: ['玉石牌坊', '石牌坊'] }],
  },
  {
    sceneId: 'Y10',
    aliases: ['藕香榭'],
    items: [
      { name: '桂花', keywords: ['桂花'] },
      { name: '竹橋', keywords: ['竹橋'] },
    ],
  },
  {
    sceneId: 'Y11',
    aliases: ['蘆雪庵', '蘆雪廣'],
    sections: [
      {
        chapterId: 'chapter-049',
        from: 19,
        to: 19,
        reason: 'Chapter 49 describes 蘆雪庵 on the bank amid reeds.',
      },
    ],
    items: [
      { name: '蘆葦', keywords: ['蘆葦'] },
      { name: '槿籬', keywords: ['槿篱', '槿籬'] },
      { name: '竹牖', keywords: ['竹牖'] },
    ],
  },
  {
    sceneId: 'JY',
    aliases: ['嘉蔭堂'],
    items: [{ name: '桂花', keywords: ['桂花'] }],
  },
  {
    sceneId: 'TB',
    aliases: ['凸碧山莊', '凸碧堂'],
    items: [{ name: '桂花', keywords: ['桂花'] }],
  },
  {
    sceneId: 'Y13',
    aliases: ['凹晶溪館', '凹晶館'],
    items: [{ name: '桂花', keywords: ['桂花'] }],
  },
  {
    sceneId: 'Y14',
    aliases: ['紅香圃'],
    items: [
      { name: '芍藥', keywords: ['芍藥'] },
      { name: '石凳', keywords: ['石凳'] },
    ],
  },
  {
    sceneId: 'Y15',
    aliases: ['沁芳亭', '沁芳閘', '沁芳'],
    sections: [
      {
        chapterId: 'chapter-017',
        from: 5,
        to: 6,
        reason: 'Chapter 17 names the pavilion 沁芳 and writes a couplet about willows on the embankment.',
      },
    ],
    items: [
      { name: '柳', keywords: ['柳借', '柳垂', '綠柳'] },
      { name: '石橋', keywords: ['石橋'] },
    ],
  },
  {
    sceneId: 'Y16',
    aliases: ['滴翠亭'],
    items: [{ name: '柳', keywords: ['度柳'] }],
  },
  {
    sceneId: 'Y17',
    aliases: ['園門'],
    items: [{ name: '翠嶂', keywords: ['翠嶂'] }],
  },
  {
    sceneId: 'Y18',
    aliases: ['後門小廚房'],
    items: [],
  },
];

function quoteAround(paragraph, keyword) {
  const index = paragraph.indexOf(keyword);
  if (index === -1) return '';
  const start = Math.max(0, index - 12);
  const end = Math.min(paragraph.length, index + keyword.length + 28);
  return paragraph.slice(start, end).trim();
}

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function hitKey(hit) {
  return `${hit.chapterId}#${hit.paragraph}`;
}

function maxParagraph(chapter) {
  return chapter.paragraphs.length;
}

export function extractCollation({ root = REPOSITORY_ROOT } = {}) {
  const corpus = loadCorpus(root);
  const chapters = [...corpus.chapters.values()].sort((left, right) => left.number - right.number);
  const paragraphsByChapter = new Map();
  let paragraphsScanned = 0;
  for (const chapter of chapters) {
    const list = chapter.paragraphs.map((paragraph, index) => ({
      chapterId: chapter.id,
      number: chapter.number,
      paragraph: index + 1,
      text: paragraph,
    }));
    paragraphsByChapter.set(chapter.id, list);
    paragraphsScanned += list.length;
  }

  const aliasSceneIndex = new Map();
  for (const rule of COURTYARD_RULES) {
    for (const chapter of chapters) {
      for (const entry of paragraphsByChapter.get(chapter.id)) {
        if (!rule.aliases.some((alias) => entry.text.includes(alias))) continue;
        const key = `${chapter.id}#${entry.paragraph}`;
        if (!aliasSceneIndex.has(key)) aliasSceneIndex.set(key, new Set());
        aliasSceneIndex.get(key).add(rule.sceneId);
      }
    }
  }

  const sceneEntries = new Map();
  const doubtfulByItem = new Map();
  const courtyardSummaries = {};

  for (const rule of COURTYARD_RULES) {
    const sectionsByChapter = new Map();
    for (const section of rule.sections ?? []) {
      const bounds = sectionsByChapter.get(section.chapterId) ?? [];
      bounds.push(section);
      sectionsByChapter.set(section.chapterId, bounds);
    }

    const collected = new Map();
    const doubtful = [];

    for (const item of rule.items) {
      const hits = [];
      for (const chapter of chapters) {
        const list = paragraphsByChapter.get(chapter.id);
        for (const entry of list) {
          const keyword = item.keywords.find((candidate) => entry.text.includes(candidate));
          if (!keyword) continue;
          hits.push({ ...entry, keyword });
        }
      }
      if (hits.length === 0) continue;
      let attributed = 0;
      for (const hit of hits) {
        const paragraphScenes = aliasSceneIndex.get(`${hit.chapterId}#${hit.paragraph}`) ?? new Set();
        const sameParagraphAlias = paragraphScenes.size === 1 && paragraphScenes.has(rule.sceneId);
        const activeSections = (sectionsByChapter.get(hit.chapterId) ?? []).filter(
          (section) => hit.paragraph >= section.from && hit.paragraph <= section.to,
        );
        let kind;
        let reasoning;
        if (sameParagraphAlias) {
          kind = 'text';
        } else if (activeSections.length > 0) {
          kind = 'inferred';
          reasoning = activeSections[0].reason;
        } else {
          if (!doubtfulByItem.has(`${rule.sceneId}::${item.name}`)) {
            doubtfulByItem.set(`${rule.sceneId}::${item.name}`, {
              courtyard: rule.sceneId,
              name: item.name,
              keyword: item.name,
              hits: 0,
              sample: [],
              reason: 'Keyword appears in the corpus without a courtyard name, section hint, or nearby attribution.',
            });
          }
          const doubtfulEntry = doubtfulByItem.get(`${rule.sceneId}::${item.name}`);
          doubtfulEntry.hits += 1;
          if (doubtfulEntry.sample.length < 3) {
            doubtfulEntry.sample.push({
              chapterId: hit.chapterId,
              paragraph: hit.paragraph,
              quote: quoteAround(hit.text, hit.keyword),
            });
          }
          doubtful.push({ name: item.name, chapterId: hit.chapterId, paragraph: hit.paragraph });
          continue;
        }
        attributed += 1;
        const key = `${rule.sceneId}::${item.name}`;
        if (!collected.has(key)) {
          collected.set(key, {
            courtyard: rule.sceneId,
            name: item.name,
            kinds: new Set(),
            refs: new Map(),
            reasoning: new Map(),
          });
        }
        const bucket = collected.get(key);
        bucket.kinds.add(kind);
        const ref = {
          sourceId: corpus.chapters.get(hit.chapterId).sourceId,
          chapterId: hit.chapterId,
          paragraphStart: hit.paragraph,
          paragraphEnd: hit.paragraph,
          quote: quoteAround(hit.text, hit.keyword),
        };
        bucket.refs.set(hitKey(hit), ref);
        if (reasoning) bucket.reasoning.set(hitKey(hit), reasoning);
      }
      if (attributed === 0 && !doubtfulByItem.has(`${rule.sceneId}::${item.name}`)) {
        // All hits were doubtful; they were recorded above.
      }
    }

    const sortedBuckets = [...collected.values()].sort((left, right) => compareText(left.name, right.name));
    const entries = [];
    for (const bucket of sortedBuckets) {
      const refs = [...bucket.refs.values()]
        .sort((left, right) => {
          const leftChapter = corpus.chapters.get(left.chapterId)?.number ?? 0;
          const rightChapter = corpus.chapters.get(right.chapterId)?.number ?? 0;
          return leftChapter - rightChapter || left.paragraphStart - right.paragraphStart;
        })
        .slice(0, MAX_REFS_PER_ENTRY);
      const kind = bucket.kinds.has('text') ? 'text' : 'inferred';
      const entry = {
        id: `candidate-${rule.sceneId.toLowerCase()}-${String(entries.length + 1).padStart(2, '0')}`,
        courtyard: rule.sceneId,
        name: bucket.name,
        kind,
        sourceRefs: refs,
      };
      if (kind === 'inferred') {
        const reasons = [...new Set(bucket.reasoning.values())].sort();
        entry.reasoning = reasons.join(' ') || 'Related to the courtyard description in the corpus.';
      }
      entries.push(entry);
    }
    sceneEntries.set(rule.sceneId, entries);
    courtyardSummaries[rule.sceneId] = {
      aliases: rule.aliases,
      entries: entries.length,
      textEntries: entries.filter((entry) => entry.kind === 'text').length,
      inferredEntries: entries.filter((entry) => entry.kind === 'inferred').length,
      doubtfulHits: doubtful.length,
    };
  }

  const orderedEntries = [...sceneEntries.values()].flat();
  const candidates = {
    schemaVersion: 1,
    sourceId: corpus.manifest.chapters[0]?.sourceId ?? 'source-wikisource-hongloumeng',
    entries: orderedEntries,
  };

  const doubtful = [...doubtfulByItem.values()].sort(
    (left, right) => left.courtyard.localeCompare(right.courtyard) || compareText(left.name, right.name),
  );
  const report = {
    schemaVersion: 1,
    sourceId: candidates.sourceId,
    generatedBy: 'scripts/extract-asset-evidence.mjs',
    summary: {
      chaptersScanned: chapters.length,
      paragraphsScanned,
      courtyardsWithRules: COURTYARD_RULES.length,
      courtyardsWithEntries: [...sceneEntries.entries()].filter(([, entries]) => entries.length > 0).length,
      entries: orderedEntries.length,
      textEntries: orderedEntries.filter((entry) => entry.kind === 'text').length,
      inferredEntries: orderedEntries.filter((entry) => entry.kind === 'inferred').length,
      doubtfulEntries: doubtful.length,
    },
    courtyards: courtyardSummaries,
    doubtful,
  };

  return { candidates, report };
}

export function writeCollation({ root = REPOSITORY_ROOT } = {}) {
  const { candidates, report } = extractCollation({ root });
  const candidatesPath = path.join(root, ASSET_DATA_PATHS.candidates);
  const reportPath = path.join(root, ASSET_DATA_PATHS.collationReport);
  fs.mkdirSync(path.dirname(candidatesPath), { recursive: true });
  fs.writeFileSync(candidatesPath, `${JSON.stringify(candidates, null, 2)}\n`, 'utf8');
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  return { candidates, report };
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  const { candidates, report } = writeCollation();
  console.log(
    `Extracted ${candidates.entries.length} candidate entries (${report.summary.textEntries} text, ${report.summary.inferredEntries} inferred) across ${report.summary.courtyardsWithEntries} courtyard scenes; ${report.summary.doubtfulEntries} doubtful groups recorded in the report.`,
  );
}

export { COURTYARD_RULES };
