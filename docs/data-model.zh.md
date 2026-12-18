# 文献语料与叙事数据模型

[English](data-model.md) | 中文

本文说明已导入的《红楼梦》语料，以及一套面向有来源依据的叙事数据的结构提案。语料已经就位，叙事目录仍是空模板。这套 Schema 是整理后续内容的提案，不是已批准的场景清单、人物数据库或文学解释。

## 文献语料

语料位于 `data/literature/hongloumeng/`。每个 `chapters/NNN.json` 保存一回的 `paragraphs`、元数据和校验值；`manifest.json` 索引全部 120 个文件，并记录来源和汇总校验值。

| 属性 | 值 |
| --- | --- |
| 书名 | `紅樓夢` |
| 字体与语言 | 繁体中文；`Hant` / `zh-Hant` |
| 回数 | 120 |
| 段落数 | 2,730 |
| 非空白字符数 | 862,330 |
| 上游提交 | `5f790680e11c06ac66b743cd832462464eda2733` |
| 上游路径 | `texts/traditional` |
| 原文权利状态 | 公有领域 |

固定使用的上游是 [franksong2702/hongloumeng-wiki](https://github.com/franksong2702/hongloumeng-wiki) 的提交 `5f790680e11c06ac66b743cd832462464eda2733`，路径为 `texts/traditional`。其 README 说明原文来自 [Wikisource](https://zh.wikisource.org/wiki/%E7%B4%85%E6%A8%93%E5%A4%A2)，属公有领域；Wiki 结构、汇编与 AI 插图按 CC BY 4.0 共享。检查到的上游仓库没有独立的许可证文件。本次只导入 `texts/traditional` 下的原文文件，不使用 Wiki 条目、时间线、人物、插图或其他整理内容。转录保留了内部异体字和标点，是工作文本，不是新校定的版本。

### 导入转换

1. 检出固定的上游提交，只读取 `texts/traditional/第NNN回.md`。
2. 以 H1 回目作为规范标题；移除 YAML front matter、H1 和开头的 Wiki 导航引用块。
3. 移除末尾的 Wikisource 公有领域声明及其前面的注释标题；若正文开头重复出现回目段落，也将其移除。
4. 其余正文用字和标点保持不变；按空行切分段落。
5. 写出逐回 JSON 文件和 manifest，记录来源 URL、计数与校验值。

```text
git clone https://github.com/franksong2702/hongloumeng-wiki.git /tmp/hongloumeng-wiki
git -C /tmp/hongloumeng-wiki checkout 5f790680e11c06ac66b743cd832462464eda2733
node scripts/import-hongloumeng.mjs --source /tmp/hongloumeng-wiki
npm test
```

导入脚本会拒绝提交不符、缺回、回目编号不连续以及残留呈现标记的文件。逐回校验值对以两个换行连接的段落计算；`textSha256` 按回序用两个换行连接全部正文后计算。两者均不包含回目。

## 叙事目录 Schema

目录提案位于 [`data/schema/narrative-catalog.schema.json`](../data/schema/narrative-catalog.schema.json)，使用 JSON Schema 2020-12。[`data/schema/empty-catalog.json`](../data/schema/empty-catalog.json) 是空模板，只包含作品身份和空集合；目前尚未填入人物、关系、地点、事件或场景。

| 领域 | 记录 | 用途 |
| --- | --- | --- |
| 作品与来源 | `Work`、`AuthorCredit`、`Source` | 标识作品，记录作者署名及其范围和不确定性，以及版本和权利信息。 |
| 阅读顺序 | `Chapter` | 索引各回并指向已导入的正文。 |
| 人物 | `Character`、`NameVariant`、`Relationship` | 将稳定 ID 与姓名、别称分开，表达有向或对称的人物关系。 |
| 地点 | `Location`、`Occupancy` | 描述层级地点、别名、居住者和关联场景。 |
| 时间与故事 | `Event`、`StoryTime`、`ChapterRange`、`EventLink` | 区分故事时间与叙述顺序，并关联因果、伏笔等事件联系。 |
| 场景挂接 | `Scene`、`SceneAnchor` | 将抽象地点连接到场景资产，以及稳定的出生、视角、交互、触发或音频锚点。 |

以下规则说明预期语义，JSON Schema 只约束其形态。

- `Event.timelinePosition` 是故事时间中的展示顺序，`Event.chapterRange` 记录文本在哪几回讲述该事件；不要假设两者相同。
- `StoryTime.precision` 用来避免凭空确定日期。若只能确定相对于另一事件的前后关系，使用 `relative`，并配合 `relativeToEventId` 和 `relation`。
- `SourceRef` 指向来源和回目，可选地从 1 开始的段落序号和短引文。没有来源依据的事实不应被悄悄补入。
- `Character.assetKeys` 和 `Scene.assetKey` 是指向未来肖像、模型、语音或场景资产的可选稳定链接；这些资产本身存放在目录之外。
- `SceneAnchor` 为后续模式预留出生、视角、交互、触发和音频点位，但现在不定义对话或任务机制。

唯一 ID、引用能否解析、`timelinePosition` 是否唯一以及段落范围是否有序等集合级约束不属于 JSON Schema 的表达范围，需要未来的加载器校验。

## 标识符与边界

- ID 使用固定实体前缀和小写 ASCII kebab-case，展示名称变化时 ID 保持不变。回目 ID 来自语料（`chapter-001` 至 `chapter-120`）；其他前缀为 `character-`、`relationship-`、`location-`、`event-`、`scene-` 和 `anchor-`。
- 目录只保存整理后的事实与链接。对话脚本、TTS 台词、角色表演、任务状态、物品栏和存档属于独立的存储，通过上述 ID 引用目录。
- 来源记录保留版本、字体、许可证、URL、提交和改动说明。关系上的 `confidence` 用来区分明示、推断和有争议的说法。
- 这套 Schema 是初版提案。首次真实录入后，字段名和必填数组可能调整；不要把空模板视为已批准的内容规划。

漫游是第一个使用场景 ID 和锚点的模式。未来的叙事模式可以把人物、事件与存放在别处的对话和 TTS 连接起来；未来的 RPG 模式可以把任务逻辑挂到交互和触发锚点上。本次只预留这些连接位置，不定义对话、语音、任务或存档 Schema。

## 校验

[`scripts/tests/literature-corpus.test.mjs`](../scripts/tests/literature-corpus.test.mjs) 会检查固定来源元数据、连续的 120 回、非空正文、校验值、Schema 定义和空模板。在仓库根目录运行以下本地门禁：

```text
npm test
npm run check
npm run build
```
