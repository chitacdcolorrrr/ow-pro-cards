# 《守望先锋》全球职业选手球星卡模拟器 — 领域建模与 UI/UX 架构设计（v1）

> **核心架构判断**：本项目沿用原站（`apex.8765.workers.dev`）经实证最成功的三大基因——**暖纸网格 × 哑光实体卡包美学、零外链程序化球星卡、渐进式新手披露**；同时从 Day 1 在架构层彻底清除原站全部 UI/领域硬伤（单一度量衡 40–99 OVR、单一数据源 SSOT 概率归一化杜绝幽灵 UR、24 套预烘焙 SVG 卡底替代实时高耗地形生成、横屏双栏 + ≥11px 独立精简图鉴小卡 + WCAG 2.2 AA 全链路达标），并将原站虚设的「收藏标签」升级为真正可布阵、算羁绊、先预览后导出的 **5v5 / 6v6 梦之队**，同时为行为心理学机制与匿名遥测透明披露预留标准化 UI 插槽。

---

## 一、《守望先锋》全球选手卡领域模型与球星卡体系（Domain Taxonomy）

### 1.1 电竞历史纵深与四时代卡池分层（覆盖至 2026 年）

将《守望先锋》十年职业史按赛制演进划为 **4 个互斥历史纪元（`era`）**，既保证老玩家情怀纵深，又无缝承接 2024–2026 OWCS 现役赛场（以 2026 年 12 月为数据基线）：

| 纪元代码 | 时间跨度 | 赛事体系与代表性历史节点（已核验） | 时代视觉印记与卡池定位 |
|---|---|---|---|
| `APEX` | 2016–2017 | **OGN APEX（S1–S4）与早期国际杯**：Team EnVyUs（S1 冠军）、Lunatic-Hai（S2/S3 两连冠）、GC Busan（S4 逆袭）、RunAway / KongDoo Panthera | 复古胶片编号 + 粗斜杠网格；高稀缺怀旧线（`ORIGIN` / `ICON` 核心产出区） |
| `OWL` | 2018–2023 | **Overwatch League（6 季特许经营联赛）**：6v6（2018–2021）→ 5v5（2022–2023）；总冠军 London Spitfire / SF Shock (×2) / Shanghai Dragons / Dallas Fuel / Florida Mayhem；常规赛 MVP：JJoNak / sinatraa / Fleta / Leave / Proper / Someone | 联赛编年序列号 + 城市代码条；体量最大、名队羁绊最丰富的黄金主池 |
| `OWCS` | 2024–2026 | **Overwatch Champions Series（开放生态 + 合作战队）**：2024 Dallas Major & EWC 冠军 Crazy Raccoon、Stockholm 总冠军 Team Falcons；2025 Hangzhou Champions Clash 冠军 Crazy Raccoon、EWC 冠军 Team Falcons、Stockholm 总冠军 Twisted Minds；2026 Tokyo Champions Clash 冠军 Crazy Raccoon、EWC/季中赛冠军 ZETA DIVISION（Proper 背靠背、shu MVP）、Guangzhou 总决赛（2026-12-02–06 完赛后补录） | 现代战术坐标标尺 + 合作赛区色条；现役热度与持续版本迭代主线 |
| `OWWC` | 2016–2026 | **Overwatch World Cup（国家队赛事）**：韩国 4 冠（2016/2017/2018/2026）、美国（2019）、沙特阿拉伯（2023 黑马）、中国三届亚军（2018/2019/2023） | ISO 国别双色饰带；限定纪念线，天然驱动「国家队羁绊」收集 |

### 1.2 核心领域字段与统一评分体系（根治双数值黑箱 & 筛选漏人）

针对原站 P1-6（`scout` OVR 68–160 与 `career` OVR 40–89 混排无图例；`Hybrid` 选手进手柄包却被图鉴「手柄」筛出），确立三条不可违背的领域约束：

1. **角色位统一判定（`matchesRole` SSOT）**：
   - 每张卡拥有单一主位置 `primaryRole: "TANK" | "DAMAGE" | "SUPPORT" | "FLEX"`，并强制携带兼容位数组 `eligibleRoles: ("TANK" | "DAMAGE" | "SUPPORT")[]`（`FLEX` 卡至少包含 2 个位置，如 Leave/Proper/Viol2t/Kariv 的跨位赛季卡）。
   - 细分职能 `subRole`（`Main Tank` / `Off Tank` / `Hitscan` / `Flex DPS` / `Main Support` / `Flex Support` / `Hyperflex`）仅用于球探标签与梦之队化学反应，**不作为互斥硬筛选**。
   - **唯一真源规约**：图鉴筛选、位置卡包过滤、奖杯统计、梦之队槽位校验必须共用纯函数 `matchesRole(card, role)` —— 凡 `card.eligibleRoles.includes(role)` 均命中，彻底消灭「包里有、图鉴搜不出」的口径分裂。
2. **五大赛区合并防死区（杜绝原站 `region-sa` 幽灵池）**：
   - 采用与 OWCS 2024–2026 及历史赛区一致的 **5 标准大区**：`KR`（韩国，含 APEX/OWL 韩籍主力与 OWCS Korea）、`NA`（北美，兼容拉美历史选手）、`EMEA`（欧中东非，含沙特黄金一代）、`CN`（中国大陆）、`APAC`（亚太非韩中，合并 `JP` + `PAC` + `OCE`）。
   - 选手具体国籍由 `country`（ISO 3166-1 alpha-2）独立表达。**不单独为极小样本分设独立卡包**，保证全部 5 个赛区包天然具备充足纵深与完整稀有度梯度。
3. **英雄池签名标签（Signature Heroes）**：
   - 每张卡附 `1–3` 个该赛季最具代表性的签名英雄代码（如 `["tracer", "echo", "genji"]`），前端渲染为**纯文本 + 职能几何微标**（严禁引用暴雪游戏内英雄肖像或技能图标）。
4. **单一度量衡评分（Single Scale 40–99 OVR + 统一六维）**：
   - 废除原站 `scout`/`career` 两套割裂标尺与不同雷达轴。**所有时代卡与生涯卡统一采用同一套 6 轴（0–99 分）与同一把 40–99 OVR 尺子**：
     - `MEC`（枪法操作 Mechanics）｜`IMP`（决胜影响 Clutch Impact）｜`FLX`（英雄池深度 Hero Pool）
     - `SYN`（团队协同 Synergy）｜`LON`（职业常青 Longevity）｜`ACH`（荣誉含金量 Honors Peak）
   - **卡面系列（`edition`）与评分口径透明标注**：
     - **精编时代卡（`ratingSource: "curated"`）**：`CHAMPION`（国际/联赛总冠军核心）、`MVP`（常规赛/决赛 MVP）、`ROLE_STAR`（官方最佳阵容）、`ICON`（跨时代图腾）、`ORIGIN`（APEX 元年/传奇新秀季）。覆盖全高阶稀有度，UR 集中在 `94–99 OVR`（硬封顶 99，绝不通胀到 160）。
     - **基础生涯卡（`ratingSource: "algorithmic"`）**：`CAREER`，由 Liquipedia 客观历史战绩离线模型计算（Tier-S/A 冠亚季权值、跨年活跃度、战队协同跨度、个人奖项），算法上限封顶 `92 OVR`（最高至 `SSR` 低段，保持精编巅峰卡的收藏顶格稀缺性）。
   - 详情卡雷达图下方固定 1 行图例，点击任意轴弹浮窗直接展示：**维度释义 + 原始分 + 全库实时百分位（如 `Top 2.1%`）+ 评分来源标识（巅峰精编 / 生涯模型）**。

### 1.3 卡包体系与「零幽灵稀有度（Zero-Ghost-Rarity）」架构硬约束

全站规划 5 大卡包家族，全部通过声明式规则从卡库动态派生卡池：

| 卡包族 | 代表卡包 ID | 卡池派生规则（声明式） | 定位与防坑要点 |
|---|---|---|---|
| **Core 基础常驻** | `ow-core`（1 卡）、`ow-elite-5`（5 卡）、`ow-vault-10`（10 连） | 全卡库 | 所有库存 `≥2` 的卡包均支持多开（`×5 / 全开`），不再锁定仅基础包十连；`ow-vault-10` 封面角标由规则引擎动态吐出（杜绝 Lv.100 仍写死「保底 SR」） |
| **Region 赛区包** | `region-kr` / `region-na` / `region-emea` / `region-cn` / `region-apac` | `card.region === r` | 五大区全部通过构建期池深校验（对齐 #5：独立 UR 主题池须 `≥8 UR`；若 MVP 阶段如 `APAC` 等单区 UR `<8`，则显式降级为 `maxRarity: "SSR"` 或启用 50/50 跨区保底防狙击，绝不虚标） |
| **Era 时代包** | `era-apex` / `era-owl` / `era-owcs` / `era-owwc` | `card.era === e` | 面向不同入坑年代玩家的情怀定向池 |
| **Role 位置包** | `role-tank` / `role-damage` / `role-support` | `matchesRole(card, role)` | 自动纳入对应 `FLEX` 选手，与图鉴位置筛选 100% 一致 |
| **Supply / Craft 微循环包** | `craft-rare` / `craft-star` / `craft-ur-exchange` / `scout-draft-3` | 合成/拆解/试训专属 | `craft-ur-exchange` 专门承接**重复 UR 回收兑换未拥有 UR 或定向时代 UR**（根治原站 UR 重复卡完全报废）；`scout-draft-3` 供真空期 3 选 1 策略抽卡 |

**「零幽灵稀有度 + 防跨包垫保底」双保险硬契约**：
```mermaid
flowchart LR
    D["PackDefinition (filter + baseWeights)"] --> C["构建期 CI 校验器"]
    C -->|"断言 countsByRarity & 断链检查"| B["产物 cards + packs 元数据"]
    B --> R["运行期 SSOT: resolvePackOdds(packId, state)"]
    R -->|"剔除 count=0 稀有度并重归一化权重"| O["ResolvedPackOdds (单一输出)"]
    O --> E1["抽卡 RNG 结算"]
    O --> E2["卡包背面 & 几率弹窗展示"]
    O --> E3["保底守卫: !hasUR 禁止递增 urPity"]
```
- **构建期门禁**：ETL 产出前自动遍历全部 `PackDefinition` 计算各稀有度实卡数量；若某包主稀有度缺失则构建失败，或必须显式声明 `maxRarity` 且禁用对应保底。
- **运行期唯一真源**：前端卡包背面、抽卡几率弹窗、实际 RNG 权重与保底累加器 **全部消费 `resolvePackOdds()` 同一返回值**；若 `!odds.rarities.UR`，界面自动隐藏 UR 行，权重按确定比例并入相邻有效档，且该包**严格禁止累加 `urPity`（并公开提示规则）**，结构性根治原站 `region-sa` P0-1 漏洞。

### 1.4 经典战队羁绊奖杯 & 可组装可分享的 5v5 / 6v6 梦之队（Dream Roster）

#### 1.4.1 经典战队羁绊奖杯（零断链 + 零逃课）
- **历史羁绊代表组（MVP 精选 24–30 组，完整版扩展至 100+ 组）**：
  - `APEX`：`Lunatic-Hai 双冠王朝`（Ryujehong / Miro / Tobi / EscA / Zunba / WhoRU）、`RunAway 粉红奇迹`、`EnVyUs S1 初代王者`
  - `OWL`：`SF Shock 2019–2020 两连冠`、`Shanghai Dragons 2021 零胜到世界之巅`（LIP / Fleta / Fate / Void / LeeJaeGon / Izayaki）、`Chengdu Hunters 熊猫人狂想`（Leave / JinMu / Gaga / Ameng 等）、`Dallas Fuel 2022 冠军核心`、`Florida Mayhem 2023 终章`
  - `OWCS`：`Crazy Raccoon 2024–2026 三冠核`（LIP / Shu / Junbin / Max / HeeSang / CH0R0NG）、`Team Falcons 2024 斯德哥尔摩`、`Twisted Minds 2025 沙特黑马传奇`、`ZETA DIVISION 2026 利雅得登顶`
  - `OWWC`：`韩国四冠图腾`、`2023 沙特世界冠军`、`中国国家队三亚脊梁`
- **成就判定硬护栏（根治原站 P0-3 / P1-5）**：
  - 所有羁绊引用的 `cardId` / `playerId` 在构建期跑全量引用完整性检查（0 断链）。
  - 运气类奖杯显式声明 `eligiblePackKinds`（如「欧气连连」仅计入非必出 SR+ 的标准/主题包，杜绝用 `craft-star` 逃课）；「十连高光」判定统一认任意 10 抽批次（含首页快捷十连与典藏十连包）；「非酋逆转」直接绑定公开的 `srPity` 计数器，彻底避开隐藏保底反向锁死的数值死锁。

#### 1.4.2 真正可玩的梦之队（Dream Roster: 5v5 / 6v6 双赛制）
彻底替换原站仅有收藏标签的假「梦之队」：
- **双赛制实时切换**：
  - **5v5 现代赛制（默认）**：`1 TANK` + `2 DAMAGE` + `2 SUPPORT`（共 5 槽）
  - **6v6 经典赛制（一键切换）**：`2 TANK` + `2 DAMAGE` + `2 SUPPORT`（共 6 槽，原 5 人保留并展开第 2 坦克槽）
- **布阵约束**：仅允许放置已拥有卡片；槽位校验调用 `matchesRole(card, slotRole)`；同一选手（相同 `playerId`）的不同时代卡不可同时上阵（避免出现「2022 Proper + 2026 Proper」分身）。
- **轻量实时化学反应（Synergy Engine）**：不引入复杂对战数值，聚焦收藏成就感与电竞梗：
  - **王朝重聚**（≥3 人曾同效同一历史冠军队/羁绊组）：点亮对应队伍勋章；
  - **国家队默契**（≥4 人同国籍或全队同赛区）：激活国旗/赛区光带；
  - **时代共鸣**（全队同属 `APEX`/`OWL`/`OWCS`）或 **跨越十年**（同时集齐 4 大时代选手）；
  - **位置完整轴**（双辅覆盖 `Main Support + Flex Support`，6v6 双坦覆盖 `Main Tank + Off Tank`）。
- **导出战报海报**：生成 `1200×675` 横版战术阵容海报（展示 5/6 卡缩略、整队均分 OVR、团队六维雷达、激活羁绊与玩家署名），统一经「先预览后复制/下载」组件输出。

### 1.5 数据管线规模规划与版权 / IP 合规架构

#### MVP vs 完整卡库演进规划
| 维度 | MVP v1（作品集首发 · 推荐） | 完整版 v2（全史诗扩张） |
|---|---|---|
| **卡片 / 选手规模** | **~360 卡**（~260 标志性选手）：~120 精编时代卡 + ~240 核心生涯卡 | **~2,000 卡**（~1,500+ 全球职业选手）：~400 精编时代卡 + ~1,600 生涯卡 |
| **羁绊奖杯** | 28 组经典名队/国家队羁绊 + 20 项收集/行为成就 | 100+ 组历史战队羁绊 + 40 项成就 |
| **静态数据体积（列式 JSON）** | 原始 ~110 KB / **Brotli ~28 KB**（极速零阻塞） | 精编首屏 ~32 KB br + 生涯分片懒加载 ~85 KB br |
| **核心价值** | 人工逐张校对历史文案零失误，最快上线采集心理学实验数据 | 完整电竞博物馆纵深，架构 Day 1 已兼容，扩容**零前端重构** |

#### Liquipedia 离线构建管线与 CC BY-SA 3.0 合规
- **严禁运行时抓取或裸 HTML 爬虫**：全部数据在本地/CI 离线执行 Node/TS ETL 管线：
  `Liquipedia MediaWiki API / LPDB API`（携带规范项目识别与联系信息的 `User-Agent`，严格节流 `≤1 req/2s`、`action=parse ≤1 req/30s`，磁盘永久增量缓存） → `normalize（统一赛区/位置/时间线）` → `score（算法生涯六维）` → `merge-curated（合入精编卡）` → `audit（零幽灵稀有度 & 奖杯零断链断言）` → `emit（列式 JSON）`。
- **许可履行**：页面页脚与「关于/数据来源」明确署名 Liquipedia Overwatch Wiki（**CC BY-SA 3.0**）；每张卡详情提供直达对应 Liquipedia 选手页面的外链；若开源仓库公开衍生纯文本统计表，对该数据目录标注 CC BY-SA 3.0 协议。

#### 零外链侵权的纯程序化球星卡策略（Zero-IP-Infringement）
Liquipedia 的照片与官方队标**不在 CC BY-SA 覆盖内**，且游戏商标/英雄原画归暴雪及各俱乐部所有。为确保免费作品集零法律风险且全站 0 破图：
- **零外部肖像、零官方队标、零暴雪游戏原画/技能图标**。
- **程序化视觉代替方案**：
  1. **24 套预烘焙战术几何/等高线 SVG 卡底**：彻底替换原站每张卡现场跑 9 趟 Marching Squares 生成 14 KB SVG 的高耗方案（解决原站图鉴 53 MB 内存膨胀 P2-2）。以 `hash(card.id) % 24` 选取预烘焙矢量底纹（总资产 `<22 KB`，复用 `<svg><use>` 或内联轻组件），再由 CSS 变量注入赛区/稀有度双色调与箔面光泽。
  2. **自创几何战队单字徽章（Monogram Crest）**：以 2–3 位队伍代码（如 `SFS`/`SHD`/`CR`/`FLC`/`TM`/`LH`）配几何盾框与双斜纹队色（颜色组合不受版权垄断，严禁临摹官方商标图案）。
  3. **自绘极简位置几何图标**：盾形（Tank）、三角准星（Damage）、十字星（Support）、四向菱形（Flex），纯 10 行以内原创 `<path>`。
  4. **醒目免责声明**：页脚与「关于」声明「非官方开源粉丝作品集与行为心理学研究演示项目，与 Blizzard Entertainment 及相关电竞俱乐部无商业关联」。

---

## 二、视觉美学升级与信息架构（Visual Identity & IA）

### 2.1 视觉 DNA：暖建筑稿纸 × 工业哑光箔卡（拒绝廉价赛博紫蓝）

承袭原站最稀缺的「桌面实体收藏品」触感，注入《守望先锋》标志性的**未来乐观工业制图美学（Clean Sci-Fi Architectural Print）**：
- **材质对比**：底板采用温润的**建筑工程稿纸（`#F5F2EB` + 24px 极细测量网格 + 轻量纸纹噪点）**，与前景**哑光冷钛/炭黑金属箔卡包（`#181B20` + 45° 工业切角 + 锯齿热封边 + 精密等宽序列号）**形成强烈实物级层次反差。
- **语义色盘与全站 WCAG AA（≥4.5:1）硬标定**（所有色值均经相对亮度公式核验，彻底解决原站大面积 1.30:1–4.17:1 对比度失格 P1-3）：

| Token 类别 | Token 名 | 色值 | 适用场景 | 实算对比度基准 |
|---|---|---|---|---|
| **画布 / 表面** | `--bg-canvas` / `--bg-surface` / `--bg-elevated` | `#F5F2EB` / `#FFFFFF` / `#EAE5DA` | 主画布 / 实体卡与弹窗 / 卡片托槽 | — |
| **文本层级** | `--ink-primary` | `#181B20` | 主标题、选手 ID、OVR、正文 | **15.4:1**（对 `#F5F2EB`） |
| | `--ink-secondary` | `#474D57` | 副标题、说明文案、标签（替代原站 `stone-500`） | **7.6:1**（对 `#F5F2EB`） |
| | `--ink-muted` | `#555C66` | 页脚版权、未收藏 `♡` 描边、未拥有标签、次级元数据 | **6.0:1**（对 `#F5F2EB`）/ **5.4:1**（对 `#EAE5DA`） |
| **守望主题强调** | `--accent-ow-ink` | `#B84400` | 亮底主按钮背景（配 `#FFF` 字）、焦点环、亮底强调文字 | **4.86:1**（对纸底）/ **5.43:1**（配 `#FFF` 字） |
| | `--accent-ow-foil` | `#F06A00` | 仅用于暗底卡包（`#181B20`）高光条、非文本装饰进度条 | **6.4:1**（对 `#181B20` 暗底） |
| **警示 / 角标** | `--badge-alert` | `#BE123C` | 未读红点、可领取计数角标（配 `#FFF` 字，替代原站 `#ff2056` 3.75:1） | **6.32:1**（配 `#FFF` 字） |
| **稀有度（亮底字 / 箔面）** | `N` / `R` / `SR` / `SSR` / `UR` | `#4F5864` / `#1A56DB` / `#7E22CE` / `#9A4D00`（箔 `#F59E0B`） / `#0F172A`（**棱镜虹彩底 `cyan→amber→magenta`**） | 卡面边框、稀有度徽标、卡包概率圆点（**UR 圆点同步棱镜虹彩环**，彻底告别原站 SR/UR 撞色 P2） | 亮底文字全部 **5.47–6.43:1**；UR 暗字压高光棱镜带透明衬底确保 ≥7:1 |
| **位置三通道编码** | `TANK` / `DAMAGE` / `SUPPORT` / `FLEX` | `#1D4ED8`(盾) / `#B91C1C`(准星) / `#047857`(十字) / `#9A3412`(菱形) | 颜色 + 几何图形 + 文字缩写三通道同步表达，色盲友好 | 全部 **4.92–6.57:1**（对 `#F5F2EB`） |

- **字体策略（兼顾排版精致与首屏瘦身）**：彻底摒弃原站 577 KB 渲染阻塞 Google Fonts 与冗余 `Noto Serif SC`；仅自托管极精简拉丁子集 **`Barlow Condensed`（700/800，用于 OVR/选手大字）+ `JetBrains Mono`（500/700，用于坐标/六维/概率）**（两套 WOFF2 合计 `≤32 KB`），中文全部交由高性能系统无衬线字体栈。

### 2.2 信息架构（IA）与渐进式新手披露

延续原站优秀的新手减负逻辑（首包只见开包台，绝不首屏轰炸信息），完整态收束为 **4 主 Tab + 顶栏轻工具**：

```mermaid
flowchart TD
    H["顶栏（3 列 Grid：等级胶囊 ｜ 品牌标题 ｜ 音效·几率·隐私）"] --> T1["1. 开包台 Pack Stage（首屏默认）"]
    H --> T2["2. 补给与合成 Supply & Forge（Lv.2 解锁）"]
    H --> T3["3. 图鉴与梦之队 Binder & Roster（第 1 包后解锁）"]
    H --> T4["4. 荣誉与实验中心 Honors & Lab（第 1 包后解锁）"]

    T1 --> S1["物理撕包区 + 透明保底/充能条 + 快捷多开(x1/x5/全开) + 极速开关 + 真空微循环插槽"]
    T2 --> S2["策略补给货架（对接 psych-designer） + 重复卡拆解/合成（含 UR 回收）"]
    T3 --> S3A["全库图鉴（虚拟滚动 + 移动独立小卡 + 抽屉筛选）"]
    T3 --> S3B["梦之队（5v5 / 6v6 切换 + 羁绊计算 + 预览导出海报）"]
    T4 --> S4A["战队羁绊与收集奖杯（点击直达缺卡筛选）"]
    T4 --> S4B["个人数据 + 心理学实验透明度中心 + 实时遥测检视器 + 个人心理画像卡"]
```

- **单包托盘自适应对齐（修复原站 P2）**：当玩家当前仅持有 1 种卡包时，卡包选择器自动居中对齐，不再在底部宽槽中孤立偏左留下 80% 空白。

### 2.3 面向高频连抽的「心理学布局」UI 规约

1. **人体工学与全键盘连抽动线**：
   - **移动端单手拇指热区**：核心操作流（拖拽撕口 / 轻点开包 / `×1` 与多开切换 / 翻卡 / 全部跳过 / 立即再开）均锚定在屏幕下半部 **底栏上方 44–180px 弧区**；支持左右滑动切换卡包。
   - **桌面端高频快捷键**：`Space`/`Enter`（撕包或翻下一张）、`S`（全部翻开/跳过）、`R`（总览页立即再开同款包）、`F`（开关极速模式）、`M`（静音切换）、`←`/`→`（切包）、`Esc`（关闭栈顶弹窗）。开包台角落提供可折叠快捷键微提示。
2. **零剧透开卡管线（彻底解决原站 P0-2）**：
   - **数据与展示解耦**：结算在撕裂瞬间完成并落盘防丢卡，但展示层仅按 FSM 逐张释放可见数据。
   - **逐卡实时累加 XP**：翻卡界面右上角 XP 计数器从 `+0` 起步，每翻开一张卡实时跳动累加「稀有度基础 XP + `NEW!` 发现加成 XP」，绝不在第一帧泄露整批总 XP。
   - **分层翻牌节奏 + 一键跳过 + 必经总览网格**：
     - `N/R` 默认短自动翻开（如 `280ms`，受 `psych-designer` 实验参数驱动），`SR` 短悬停揭晓，`SSR/UR` 保持手动点按蓄力与光效停顿；
     - 多抽时右上角常驻清晰 **「全部翻开 (S)」** 按钮（热区 ≥44×36px）；
     - 任意多抽（`≥2` 张）翻完或点跳过后**统一进入「结果总览网格（`SUMMARY`）」**：高亮 `NEW!` 标签与 `SR+` 光晕、展示本批总 XP/升级进度/保底变化/新触发奖杯；点击任意卡片可就地查看详情。
     - **诚实双 CTA（根治原站文案欺骗 P1-4）**：底部提供 **「立即再开一包（余 ×N）」**（真正直接启动下一包撕包/开包流程）与 **「收下并返回」** 两个独立明确按钮。
3. **极速模式（Turbo Mode）**：
   - 开包台显眼但不抢戏的切换胶囊；开启后将撕包与翻卡时长压缩至默认值的 `20%`（单抽 `<350ms`），十连可一键直进总览网格，同时提供子选项「**遇 SSR/UR 自动降速保留仪式感**」，消除中后期连开疲劳（P2）却不稀释高光多巴胺峰值。
4. **无干扰 Toast 栈（解决 P1-1）**：
   - 固定悬浮于 **顶栏下方 `top: calc(var(--header-h) + 8px)`**（桌面靠右上，移动水平居中且 `max-width: calc(100vw - 24px)` 允许两行折行不截断），绝对不遮挡 `<h1>`；
   - `pointer-events: none` 不拦截开包点击，同类消息自动防抖合并（如连续领包合为 `补给已入库 ×5`），上限同屏 2 条，语义标注 `role="status" aria-live="polite"`。
5. **分享先预览后执行（解决 P1-5 & 架构 P1-3）**：
   - 点击单卡或梦之队「分享」后，不直接碰剪贴板，而是打开 `<SharePreviewModal>`：本地 Canvas 渲染出高清 PNG 预览图，用户可切换风格选项（竖版球星卡 `750×1140` / 横版梦之队 `1200×675`、是否附带个人心理画像/水印），再显式点击 **「复制图片」** 或 **「下载 PNG」**；
   - 若浏览器拒绝剪贴板写入或处于非安全上下文，明确提示原因并高亮「下载 PNG」替代；存档码导出失败时自动展示只读全选 `<textarea>` 兜底，严禁假成功提示。

---

## 三、根治 Apex Critique UI P0/P1 的前端交互与无障碍基线

### 3.1 原站缺陷 → 本项目 Day 1 架构根治映射矩阵

| 原站缺陷（含等级） | 本项目 Day 1 架构级根治方案 | 自动化验收标准（Playwright / CI） |
|---|---|---|
| **P0-1**：`844×390` 横屏裁切卡包并掩埋主 CTA | 删除 `body { overflow-y: hidden }` 与硬锁 `minScale: 0.55`；新增 `@media (max-height: 500px)` 横屏双栏布局（左 45% 自适应卡包区，右 55% 保底条/主 CTA/紧凑包槽），外层 `overflow-y: auto` 兜底 | `844×390` 与 `667×375` 视口下，卡包完整包围盒与主 CTA `rect.bottom <= viewport.height` 且无元素重叠 |
| **P0-2**：`user-scalable=no` + 开包按钮无焦点轮廓 | `<meta name="viewport" content="width=device-width, initial-scale=1.0">` 永不锁缩放；全局所有交互元素统一 `:focus-visible` 2px `#B84400` 外轮廓 + 3px offset，禁止无替代 `outline: none` | HTML 静态检查不含 `user-scalable=no`/`maximum-scale`；键盘 Tab 遍历全部控件均检出可见 focus 样式 |
| **P0-3**：全站弹窗无焦点管理、缺 `aria-labelledby`、`Esc` 失效 | 全站唯一 `<ModalShell>`（基于受控焦点陷阱 + 背景 `inert`）：强制必传 `titleId` 绑定 `aria-labelledby`、打开自动聚焦、Tab 循环陷阱、`window` 栈顶监听 `Escape`、关闭归还焦点 | 任意弹窗打开后 `document.activeElement` 落于 dialog 内；直接按 `Escape` 100% 关闭并归还焦点 |
| **P1-1**：`≤375px` 顶栏重叠 `-8/-28px` + Toast 压标题 | 顶栏改用 3 列 CSS Grid (`auto minmax(0,1fr) auto`)，窄屏自动切短标题；Toast 下移至 `top: calc(var(--header-h) + 8px)` | `320px / 360px / 375px` 顶栏子元素零相交；触发 Toast 时与 `<h1>` 包围盒零重叠 |
| **P1-2**：手机图鉴 `1.97–4.44px` 微缩字 + 半屏筛选胶囊 | `<640px` 图鉴改渲染独立 `<CardThumbCompact>`（仅展示 OVR/位置/选手 ID/赛区/稀有度/拥有数，最小计算字号 `≥11px`）；筛选收拢为顶部「搜索 + 筛选抽屉按钮」，去孤立 `\|` | `390×844` 图鉴页全 DOM 文本 `computedStyle.fontSize >= 11px`；顶部筛选区高度 `≤110px` |
| **P1-3**：触控热区 `<24px` + 大面积对比度 `<4.5:1` | 全站交互控件（心形、几率 `i`、胶囊、关闭 `×`）桌面 `≥32×32px`、移动 `≥44×44px`（不足处用 `::before` 透明扩区）；全色板锁定 AA ≥4.5:1 | Axe-core 无障碍扫描 0 contrast 违规；移动端全可见可点击元素点击盒 `>= 44×44`（紧凑辅助项最低 `>= 36×36`） |
| **P1-4/5**：十连无跳过、按钮文案误导、雷达空白不可点、无预览剪贴板 | 零剧透逐卡 XP + 跳过 + 总览网格 + 双 CTA；雷达每个 `<g>` 内置透明 `<polygon>` 全覆盖点击与键盘聚焦热区；战绩评语改为带边框胶囊按钮；分享前置 `<SharePreviewModal>` | 点击雷达文字与顶点间中点 100% 触发浮窗；点分享不触发 `clipboard.write` 直至用户点确认 |
| **P2 & 跨层**：ARIA 嵌套、`ResizeObserver` 报错、撕包切页劫持 | 整包主按钮与撕裂 `role="slider"` 拆为**兄弟节点**绝不嵌套；卡包背面隐藏面挂 `inert` + `aria-hidden`；`ResizeObserver` 全包 `requestAnimationFrame`；FSM `busy` 期禁用底栏导航且组件卸载 `AbortController` 清空全部 timers/音频节点 | Axe-core 0 nested-interactive 违规；撕包 100ms 内尝试切页被锁定且无延迟回跳；缩放窗口 0 console error |

### 3.2 关键组件响应式骨架规约

1. **移动端精简图鉴卡 `<CardThumbCompact>`（`<640px` 专用，零 `cqw` 硬缩）**：
   - 采用 2 列（`≤375px`）或 3 列（`376–639px`）等宽网格，每卡固定可读排版，不强塞六维雷达与长战绩文案：
     - 顶部 `4px` 稀有度色带（UR 为虹彩渐变带）
     - 首行左：大号 OVR（`18px` `Barlow Condensed`）+ 位置几何小标；首行右：稀有度胶囊（`11px`）
     - 中部：选手 ID（`14px` 加粗单行省略）+ 时代/赛区次标（`11px`，如 `OWCS · KR`）
     - 底行：拥有数（`×3`）+ 独立收藏/梦之队快捷图标（透明热区 `44×44px`）
   - 未拥有卡片以**低饱和线条轮廓 + 可读灰度文字（对比度仍 ≥5.4:1）**呈现，点击照常打开详情并高亮「可产出卡包列表」，直接引导下一抽目标（蔡格尼克效应）。
2. **动态降级与无障碍动效（`prefers-reduced-motion`）**：
   - 当系统开启减少动态效果时，自动关闭卡包剧烈抖动、全屏白闪与高速粒子，改为温和透明度过渡 + 清晰边框高亮，确保光敏用户安全游玩。

---

## 四、跨模块接口契约（对接 `cf-infra-architect` 与 `psych-designer`）

### 4.1 卡片与卡包 SSOT 数据 Schema（对接 `cf-infra-architect`）

#### 运行时逻辑模型（TypeScript 契约）
```ts
export type Era = "APEX" | "OWL" | "OWCS" | "OWWC";
export type Region = "KR" | "NA" | "EMEA" | "CN" | "APAC";
export type Role = "TANK" | "DAMAGE" | "SUPPORT" | "FLEX";
export type ConcreteRole = "TANK" | "DAMAGE" | "SUPPORT";
export type Rarity = "N" | "R" | "SR" | "SSR" | "UR";
export type CardEdition = "CAREER" | "ORIGIN" | "ROLE_STAR" | "ICON" | "MVP" | "CHAMPION";

export interface SixStats {
  mec: number; // 0-99 枪法操作
  imp: number; // 0-99 决胜影响
  flx: number; // 0-99 英雄池深度
  syn: number; // 0-99 团队协同
  lon: number; // 0-99 职业常青
  ach: number; // 0-99 荣誉含金量
}

export interface PlayerCard {
  id: string;                      // 全局唯一卡 ID，如 "proper@2026-ewc-zeta" 或 "lip@career"
  playerId: string;                // 选手归一 ID（梦之队防同人分身、图鉴按人汇总），如 "proper"
  handle: string;                  // 赛场 ID，如 "Proper"
  realName?: string;               // 实名（可选，详情页展示）
  country: string;                 // ISO-3166 alpha-2，如 "KR" / "CN" / "SA" / "US"
  region: Region;
  era: Era;
  seasonLabel: string;             // 如 "2026 EWC" / "2017 APEX S3" / "2018–2024"
  teamCode: string;                // 2–4 位自创徽章缩写，如 "ZETA" / "CR" / "SHD"
  teamName: string;                // 队伍全称文本
  teamColors: [string, string];    // 程序化几何徽章主副色
  primaryRole: Role;
  eligibleRoles: ConcreteRole[];   // SSOT 过滤与梦之队校验唯一依据
  subRole: string;                 // 如 "Flex DPS" / "Main Support"
  signatureHeroes: string[];       // 1–3 个英雄 slug，纯文本渲染
  synergyTeamIds: string[];        // 所属经典战队羁绊 ID 列表（同时驱动奖杯、梦之队化学反应与 #5 球探速判）
  edition: CardEdition;
  rarity: Rarity;
  ovr: number;                     // 统一 40–99（CAREER ≤ 92，UR 94–99）
  stats: SixStats;                 // 统一 6 轴 0–99
  ratingSource: "curated" | "algorithmic";
  patternSeed: number;             // 0..23，映射到 24 套预烘焙 SVG 卡底
  honors?: string[];               // 简明大赛荣誉标签（如 ["2026 EWC 冠军", "2022 OWL MVP"]）
  scoutNote?: string;              // 精编时代卡 1–2 句中文考据评语
  liquipediaSlug: string;          // 拼接 https://liquipedia.net/overwatch/<slug>
}

export interface PackDefinition {
  id: string;
  family: "core" | "region" | "era" | "role" | "supply";
  name: string;
  cardsPerPack: number;            // 1 / 3 / 5 / 10
  filter: {
    region?: Region;
    era?: Era;
    role?: ConcreteRole;           // 内部走 matchesRole()
    minRarity?: Rarity;
    editions?: CardEdition[];
  };
  baseWeights: Record<Rarity, number>;
  maxRarity?: Rarity;              // 显式封顶时允许该包不含更高稀有度
  pityEligible: { ssr: boolean; ur: boolean };
  countsTowardLuckTrophies: boolean; // 防止必出 SR+ 包逃课运气奖杯
}

export interface DreamRosterState {
  format: "5v5" | "6v6";
  slots: Record<string, string | null>; // "T1"|"T2"|"D1"|"D2"|"S1"|"S2" -> cardId
  rosterName: string;
}
```

#### 列式紧凑传输格式（Columnar Wire Format）与前端资产体积预算
- **传输格式**：为避免 2,000 卡重复 JSON 键名膨胀（原站 `players-data` 达 778 KB），后端静态分片导出为**字典 + 列式数组**：
  ```json
  {
    "schemaVersion": 1,
    "dicts": { "teams": [...], "heroes": [...], "subRoles": [...], "synergyTeams": [...] },
    "cols": ["id","playerId","handle","country","region","era","teamIdx","primaryRole","eligibleMask","synergyIdxList","edition","rarity","ovr","stats6","patternSeed","liquipediaSlug"],
    "rows": [ ["lip@2025-cc","lip","LIP","KR",0,2,12,1,2,[4,11],5,4,98,[99,96,90,94,97,99],7,"LIP"] ]
  }
  ```
  其中 `eligibleMask` 用 3-bit 位掩码（`TANK=1, DAMAGE=2, SUPPORT=4`），前端 15 行解码器瞬间水合为 `PlayerCard[]`。
- **资产与首屏预算硬红线（对比原站 ~460 KB 阻塞大幅瘦身 70%+）**：
  - 首屏核心 JS（Svelte 5 + 规则引擎 + 开包台）：`≤ 55 KB` Brotli
  - 首屏 CSS（Tailwind v4 裁剪后零死类）：`≤ 16 KB` Brotli
  - 自托管精简拉丁字体（`Barlow Condensed` + `JetBrains Mono`）：`≤ 32 KB` WOFF2
  - 24 套预烘焙 SVG 卡底精灵：`≤ 18 KB` Brotli
  - 首屏卡片数据（MVP 全量 / v2 仅 `curated` 精编分片）：`≤ 30 KB` Brotli（v2 `career` 大分片随图鉴或首次抽取非精编卡异步 `import()`）
  - **首屏总传输目标**：**`≤ 150 KB` Brotli**（零外部 CDN 阻塞请求）；Canvas 分享渲染器、梦之队模块、实验画像页全部按路由/交互动态 `import()`。

### 4.2 对接 `psych-designer` 的 UI 钩子与实验插槽清单

为使心理学机制、声画反馈与行为实验（A/B 或多臂实验）可配置且不侵入 UI 组件内部代码，UI 层暴露以下 5 组纯声明式接口：

| 钩子 / 插槽名 | 输入契约（由 `psych-designer` 定义参数 / 实验臂驱动） | UI 层职责边界 |
|---|---|---|
| **`PackJuiceProfile`** | `{ tearThreshold: number; anticipationMs: Record<Rarity, number>; preRevealSilenceMs: Record<Rarity, number>; autoFlipRarities: Rarity[]; turboScale: number; particleIntensity: "low"\|"std"\|"high" }` | 驱动物理撕包回弹阈值、按稀有度蓄力时长、出货前 80–150ms 静音黑帧停顿、粒子与闪光强度；自动尊重 `prefers-reduced-motion` |
| **`PityDisplaySlot`** | `{ mode: "hidden" \| "count_up" \| "countdown"; current: number; softAt: number; hardAt: number; label: string; style?: "exact" \| "bar_only" }` | 挂载在开包台顶部/卡包下方，直接支持 #5 Exp2「保底框架效应（隐藏/正数/倒数 3 态）」在线实验；严禁绑定未揭晓批次 XP |
| **`DeadTimeActionBar`** | `{ visible: boolean; activeLoopType: "scout_blitz" \| "ult_charge_pick3" \| "craft_ready" \| "roster_quest"; headline: string; progressPct?: number; ctaLabel: string; onAction: () => void }` | 当玩家库存归零或终极技能充能满时，无痛滑入开包台底部的紧凑行动条（内联承接 #5 的 15s「球探速判」与「终极技能 3 选 1」，不弹窗打断、不挤压卡包） |
| **`PackAudioHooks`** | FSM 生命周期回调：`onTearDrag(progress)` / `onTearSnap()` / `onAnticipate(rarity)` / `onPreRevealSilence(rarity)` / `onCardFlip(card, isNew, comboIdx)` / `onBatchSummary(highestRarity)` | UI 仅发射语义事件与当前静音态，不直接操作 `AudioContext`；由音频合成器全包 `try/catch` 响应 |
| **`LabTransparencyView`** | `{ experimentSummary: ExperimentNotice[]; liveEvents: TelemetryEventPreview[]; telemetryEnabled: boolean; labOverrideActive: boolean; onToggleTelemetry: (v: boolean) => void; onResetAnonId: () => void; debriefProfile?: PlayerPsychProfile }` | 渲染于 `荣誉与实验中心`：展示透明隐私说明、实时匿名遥测 JSON 检视器（对接 `cf-infra-architect`）、一键退出/重置开关，以及满 15 包解锁的**「个人抽卡心理画像 / 实验揭秘卡」**（支持切换实验参数预览并自动挂 `lab_override` 污染隔离标签） |

---

## 五、待用户决策的 3 个开放方向

以下 3 项会实质影响首期数据构建工期与产品核心体验，建议在进入编码实现前拍板（每项已给推荐方案）：

1. **MVP 首发卡库体量（数据构建深度）**
   - **方案 A（推荐）**：**精选 360 卡 × 四时代完整覆盖**（~120 精编时代卡 + ~240 核心选手生涯卡 + 28 组名队羁绊）。人工逐张核准考据评语与零幽灵卡池，最快上线并开始采集心理学实验数据；底层已采用列式分片 Schema，后续可无痛扩展至 2,000+ 卡。
   - **方案 B**：首期即通过 Liquipedia 全量 ETL 灌入 **~2,000 卡**全历史职业库（更接近原站 2,187 卡的图鉴厚重感，但初期数据清洗与边缘选手校验周期更长）。

2. **梦之队（Dream Roster）赛制与互动深度**
   - **方案 A（推荐）**：**默认 5v5（1T-2D-2S）+ 一键切换 6v6 经典模式（2T-2D-2S）**，配套轻量实时化学反应（王朝/国家队/时代/位置轴徽章）与高清战报分享图——纯收藏成就导向，开发克制且守望辨识度极强。
   - **方案 B**：仅做 **5v5 极简展板**（更快交付，但放弃 OWL 2018–2021 与 APEX 经典双坦组合的怀旧共鸣）。
   - **方案 C**：在方案 A 基础上增加 **AI 阵容模拟推演/赛区锦标赛离线对战**（可作为真空期微循环玩法之一，但会显著扩大规则与平衡范围）。

3. **整体视觉基调取向**
   - **方案 A（推荐）**：**暖建筑稿纸亮底（`#F5F2EB`）× 哑光暗箔实体卡包 + 守望工程橙（`#B84400`）**——保留原站区别于 99% 游戏抽卡站的高级实体印刷辨识度，且高对比度阅读轻松、图鉴浏览无疲劳。
   - **方案 B**：**深色竞技场暗底（`#11151C`）× 亮橙/冷白战术 HUD**——更贴近《守望先锋》客户端本身气质，但与常见电竞站同质化较高，印刷收藏质感弱于方案 A（若偏爱暗色，亦可作为后续可选主题而非首期双主题增加 QA 成本）。
