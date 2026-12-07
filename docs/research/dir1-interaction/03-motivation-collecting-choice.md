# 方向一专项调研（03）：内在动机、收集心理学、选择架构与电竞粉丝认同

> **研究定位**：OW Cards（零氪、零广告《守望先锋》全球职业选手球星卡模拟器与行为心理学研究 Web 应用）方向一「交互体验、游戏机制与刷新/元循环逻辑」文献发散调研。
> **核心追问**：抛开赌博式变比率强化的浅层成瘾套路，玩家为何会**真心热爱收集、组合、探索、鉴赏与反复回访**？现有 [`docs/ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md)（§2、§4）的交互机制存在哪些心理学盲区与自我拆台之处？
> **方法纪律**：本文所有论文、作者、年份、实验机制与元分析复现边界均经检索核实，严格区分 **【实证事实】**、**【复现边界/学界争议】**、**【面向 OW Cards 的设计推演】** 与 **【伦理红线】**。

---

## Executive Summary（核心判断与 5 条反直觉结论）

零氪球星卡产品的长期留存，决胜点不在“如何把抽卡做得更像老虎机”，而在**把“随机获取（Acquisition）”重构为由自我决定感、格式塔完形张力、近端信息缺口与赛史自我连续性共同驱动的「策展型收集循环」**。对照现有 `ARCHITECTURE_PLAN.md`（§2、§4），文献考证揭示 5 条最具颠覆性的反直觉判断：

1. **「两件临界点」+「伪集合框架」远比给奖励更能驱动收集**：拥有某系列第 1 张卡只被大脑归类为“偶然尝鲜”，跨过 **第 2 张（Two-Item Tipping Point）** 才会产生“不上不下”的认知张力，瞬间翻转出正式收集目标（Gao, Huang & Simonson, 2014）；将零散卡片框定为 3–5 张的“套组”（**Pseudo-Set Framing**），即便**零额外数值奖励**、甚至明示分组人为，仍能靠格式塔完形引力显著提升完成动力（Barasz et al., 2017）。反观现有 360 卡扁平大池，反而把完形引力稀释殆尽。
2. **「蔡格尼克效应」无稳健整体记忆优势，真正起作用的是「奥夫相金娜行为恢复」与轻量「计划封存」**：现有架构 §2.3 称“多层蔡格尼克错相”，但 Zeigarnik (1927) 的纯*记忆优势*在 Butterfield (1964) 与 Van Bergen (1968) 中超 2/3 复现失败，且现代元分析 **Ghibellini & Meier (2025)** 证实其无显著整体记忆优势；真正稳健驱动玩家“忍不住继续补完”的是 **Ovsiankina (1928) 行为恢复效应**（元分析平均恢复率约 66%–67%）。辅助层面，Masicampo & Baumeister (2011) 提出**制定具体计划（Plan Making）**可缓解未完目标的认知内耗（注：该范式缺乏大规模多实验室直接复现，宜作低成本轻量辅助）——“会话中用 Ovsiankina 牵引、离场前用轻量计划书签封存”，可在不制造焦虑的前提下支持健康回访。
3. **「6 选 2 补给站」的定时刷新隐藏着“关门厌恶”陷阱，且选择过载并非“越多越瘫痪”**：Scheibehenne et al. (2010) 元分析证伪了“选项多必然导致选择过载”的简单教条，Chernev et al. (2015) 锁定了 4 大调节变量（复杂度、任务难度、**偏好不确定性**、最大化目标）；同时 Shin & Ariely (2004) 证明人类极度痛恨**选项自动消失（Keeping Doors Open）**，会为此非理性透支资源。现有“每 8 分钟刷新 6 选 2”若自动清盘货架，对偏好尚不明确的新手同时触发**选择复杂度过载**与**关门焦虑**；改为**玩家主控轮换 + 1 格「留门锁」+ 集合增量语义标签**，可直接化焦虑为掌控感。
4. **「球探速判」的纯 OVR 盲猜踩中了好奇心倒 U 曲线盲区与过度理由双陷阱**：Loewenstein (1994)、Kang et al. (2009) 与 Metcalfe et al. (2020) 证明认知好奇心呈**倒 U 型**，峰值落在**“差一点就认出来”的近端学习区（RPL / 舌尖现象）**，零认知盲猜与全知皆无好奇心；同时 Lepper et al. (1973)、Deci et al. (1999) 与 Cerasoli et al. (2014) 警示：把基础卡包直接挂钩答对题数（**Directly Performance-Salient 激励**），极易把电竞考据异化为“刷题打工”。应改造成**渐进线索认人挑战 + 参与即得稳态供血（间接激励）+ 答题解锁信息性球探印记**。
5. **现有收集周期严重瘸腿：80% 押在“获取（Stage 4–5）”，缺失“神圣化鉴赏（Stage 6）”与“编队叙事（Stage 7）”**：McIntosh & Schmeichel (2004) 指出完整收集心理包含 8 阶段，Belk (1988/1989/1995) 与 Morewedge & Giblin (2015) 证明**心理所有权（控制 + 亲密了解 + 自我投入）**与**神圣化陈列**才是收藏黏性的根基。现有设计把 5v5 梦之队锁在 Lv.3 后、且抽到 UR 后无鉴赏/装裱/叙事仪式，白白浪费了 OW 十年赛史（APEX→OWL→OWCS→OWWC）赋予的**怀旧自我连续性（Sedikides & Wildschut, 2018）**与**梦幻体育数据掌控感（Farquhar & Meeds, 2007）**。

---

## 一、自我决定论（SDT）、PENS 模型、过度理由效应与玩家动机谱系

### 1.1 SDT 与游戏心理需求满足（PENS）的实证底座

**【实证事实】**
- **自我决定论（Self-Determination Theory, SDT）**（Deci & Ryan, 1985; Ryan & Deci, 2000, *American Psychologist*, 55(1), 68–78）提出，人类内在动机的持续繁荣依赖于三大基本心理需求的满足：**自主感（Autonomy，行为发自自我认同与真实选择）**、**胜任感（Competence，在适度挑战中感到效能与精进）**、**归属感（Relatedness，与他人或共同体产生情感联结）**。
- **PENS 模型（Player Experience of Need Satisfaction）**（Ryan, Rigby & Przybylski, 2006, *Motivation and Emotion*, 30(4), 344–363；综合理论化见 Przybylski, Rigby & Ryan, 2010, *Review of General Psychology*, 14(2), 154–166）通过 4 项跨实验室与大型网游社区研究证实：
  1. 游戏内感知到的**自主感**与**胜任感**强预测当场愉悦感、**未来续玩意愿（preference for future play）**以及游玩前后的短期主观幸福感提升；
  2. **操控直觉性（intuitive controls）**与**临场沉浸感（presence）**直接支撑自主感与胜任感（这也是撕包/选秀交互零摩擦的关键底层逻辑）；
  3. Study 4 将 PENS 与 Nick Yee 动机分类对比，发现三大基本需求是各类表层玩家动机（成就、社交、沉浸）的共同底层驱动。

### 1.2 过度理由效应（Overjustification Effect）与游戏化激励的现代边界

**【实证事实】**
- **经典发现**：Lepper, Greene & Nisbett (1973, *JPSP*, 28(1), 129–137) 让原本热爱画画的幼童分三组（事前承诺“好玩家证书”预期奖励组 vs 事后惊喜的意外奖励组 vs 无奖励对照组），结果仅**预期有形奖励组**在后续自由活动中的自发绘画时间显著下降——外部明确回报使个体将行为归因从“我喜欢”转移为“为了拿奖”（过度理由效应）。
- **元分析确证**：Deci, Koestner & Ryan (1999, *Psychological Bulletin*, 125(6), 627–668) 汇总 **128 项实验**，证实对原本有趣的活动施加**预期有形奖励（expected tangible rewards）**会显著削弱自由选择行为与自陈兴趣；但存在两条关键例外：
  1. **意外奖励（unexpected rewards）**不损伤内在动机（不构成事前交易契约）；
  2. **信息性口头正向反馈（informational verbal rewards）**反而**提升**内在动机，因其强化胜任感而不剥夺自主归因。

**【复现边界/学界争议】**
不可将过度理由效应教条化为“任何外在奖励都毁掉热情”。近十余年两项关键文献给出了精确边界：
1. **Cerasoli, Nicklin & Ford (2014, *Psychological Bulletin*, 140(4), 980–1008)** 的 40 年元分析证明，内在动机与外在激励**共同预测绩效（jointly predict performance）**，但存在结构性分工：
   - **绩效类型分化**：**内在动机**更强预测**质量型绩效（quality：深度、创意、理解）**；**外在激励**更强预测**数量型绩效（quantity：产出频次、重复量）**；
   - **激励显著性分化**：当激励**直接与绩效挂钩（directly performance-salient，如计件/按答对题数给钱）**时，外在契约挤占内在动机权重；当激励为**间接绩效显著（indirectly performance-salient，如参与/基线保障）**时，内在动机仍保持高度主导。
2. **Mekler, Brühlmann, Tuch & Opwis (2017, *Computers in Human Behavior*, 71, 525–534)** 直接在数字任务中检验积分（points）、等级（levels）与排行榜（leaderboards）的独立效应，结果极其反直觉：**三者均未“挤出”但也完全未能“提升”内在动机与感知胜任感**——它们本质上只是外在进度指示器，能显著拉高**产出数量（quantity）**，但对**产出质量（quality）与内在喜爱度毫无增益**。

### 1.3 玩家动机模型演化：从 Bartle 固定四象限到 Quantic Foundry 连续谱

**【实证事实】**
- **Bartle (1996)** 基于 MUD 运营直觉提出的四类玩家（Achievers / Explorers / Socializers / Killers）存在三大硬伤：未经实证检验、假定动机互斥（零和）、假定维度独立。
- **Yee (2006, *CyberPsychology & Behavior*, 9(6), 772–775)** 对 3,000+ MMORPG 玩家做因子分析，证明玩家动机可同时并存且呈多层次结构，收敛为 **3 大主柱、10 项子维度**：Achievement（进阶/机制/竞争）、Social（社交/关系/团队）、Immersion（发现/角色扮演/定制/逃避）。
- **Quantic Foundry 玩家动机模型（Yee & Ducheneaut, 2016）** 基于跨全品类数十万玩家心理测量，进一步扩展为 **6 大连续集群、12 项量表**（连续百分位，非互斥标签）：
  - **Action–Social 群**：Action（刺激/破坏）× Social（竞争/社群）；
  - **Mastery–Achievement 群**：Mastery（挑战/策略）× Achievement（完整度 Completion / 强度 Power）；
  - **Immersion–Creativity 群**：Immersion（幻想/故事）× Creativity（设计 Design / 探索 Discovery）。

### 1.4 对 OW Cards 现有架构（`ARCHITECTURE_PLAN.md` §2.2）的动机诊断

**【设计推演】**
1. **Lv.1→Lv.10 等级经验条的 Mekler 刷量风险**：现有架构取消了原站 4 位小数假成长并改确定性奖励（进步很大），但“开包赚 XP → 升级送包+粉尘”依然偏重 **Mekler (2017) 数量型外在进度条**，缺乏真正的**胜任感与创造力阶梯**（Quantic Foundry Mastery & Creativity）。
2. **球探速判的 Directly Performance-Salient 陷阱**：现有设计（§2.2.4）将速判奖励直接阶梯挂钩正确率（`0/3 → +1包 +15%充能` vs `3/3 → +2包 +35%充能 +40粉尘`）。按 Lepper (1973) 与 Cerasoli (2014)，当玩家因空包被迫进速判“打工赚 2 包”时，答题的探索乐趣会被直接绩效奖励挤出，退化为机械背答案/盲点刷量。
3. **无社交单机场景下的 Relatedness 替代锚**：零氪纯前端无实时对战/交易，**归属感（Relatedness）不能靠强推伪社交，而必须通过「电竞粉丝共同体认同 + 战报分享表达 + 赛史记忆共鸣」来满足**（详见第四部分）。

---

## 二、收集心理学、伪集合框架（Pseudo-Set Framing）与任务中断机制

### 2.1 收集的本质：Belk 延伸自我/神圣化与 McIntosh & Schmeichel 八阶段周期

**【实证事实】**
- **延伸自我（Extended Self）与神圣化（Sacralization）**：Russell W. Belk (1988, *Journal of Consumer Research*, 15(2), 139–168; Belk, Wallendorf & Sherry, 1989, *JCR*, 16(1), 1–38; Belk, 1995, *Collecting in a Consumer Society*, Routledge) 区分了“囤积/堆砌”与真正的“收集（Collecting）”：收集是通过**选择性归类、秩序构建与剥离日常实用性**，把普通物品**神圣化（sacralize）**并纳入“延伸自我”的过程。物品成为自我延伸依赖三条路径：**控制与占有（appropriation/control）**、**创造与投入（creating）**、**亲密了解（intimate knowing）**。
- **收集者八步心理周期**：McIntosh & Schmeichel (2004, *Leisure Sciences*, 26(1), 85–97) 将收集刻画为一个持续强化自我的 8 阶段目标追逐闭环：

| 阶段 | McIntosh & Schmeichel (2004) 心理周期 | 现有 `ARCHITECTURE_PLAN.md` 覆盖现状 | 关键断层诊断 |
|---|---|---|---|
| **1. Goal Formation** | 决定收集某类主题（自发/冲动/偶然触发） | 仅靠 360 卡总图鉴与模糊“集齐 UR” | **缺具体可触达的微型起手目标** |
| **2. Gathering Information** | 主动学习背景、稀缺度、历史价值与套组边界 | 详情弹窗有 `scoutNote` 与 6 维雷达，但入口深 | 开包后未自然引导“认识这位选手” |
| **3. Planning & Courtship** | 制定获取策略、评估渠道、向目标“求爱” | 心愿定轨锁在 **Lv.8**，补给站锁在 **Lv.2** | **求爱规划期被人为大幅后置** |
| **4. The Hunt** | 充满期待的搜寻与追逐（稀缺放大渴望） | 主题包选择 + 撕包物理手势 + 蓄力音效 | ✅ 现有投入最重（占比 ~50%） |
| **5. Acquisition** | 成功获取瞬间，将象征价值转入自我 | 翻卡、NEW! XP、UR 虹彩演出、自动折粉尘 | ✅ 现有投入最重（占比 ~30%） |
| **6. Post-Acquisition** | **获取后鉴赏、检视、认证与吸纳入收藏叙事** | **几乎空白**（翻完即点“收下并返回”进冷库） | ❌ **最严重心理断层：无神圣化微仪式** |
| **7. Manipulating, Displaying & Cataloging** | 编排、整理、分类、策展与对外展示身份品味 | 5v5 梦之队锁在 **Lv.3**；图鉴仅被动网格筛选 | ❌ **策展与自我表达出口过晚、过薄** |
| **8. Returning to Planning / New Collection** | 达成里程碑后重构目标或开启下一套收集 | 仅在保底重置/全收集后自然停滞 | 缺里程碑后的“顺滑接力目标” |

### 2.2 三大高威力集合效应：两件临界点、伪集合框架与集合契合度

**【实证事实】**
1. **两件临界点效应（Tipping Point Effect at Two Items）**（Gao, Huang & Simonson, 2014, *Journal of Marketing*, 78(6), 143–156）：
   - 消费者从“随手拿一张”转变为“主动立下收集目标”，存在一个陡峭的非线性拐点——**恰好在拥有同系列第 2 件物品时**。
   - **机制**：拥有 1 件很容易合理化（“刚好抽到一张喜欢的卡”）；但拥有 2 件同系列单品会产生一种“**不上不下、既非单品又未成套（neither here nor there）**”的心理不适与未完成感，驱使个体为了合理化已有投入而立刻采纳完整收集目标。
2. **伪集合框架（Pseudo-Set Framing）**（Barasz, John, Keenan & Norton, 2017, *Journal of Experimental Psychology: General*, 146(10), 1460–1477）：
   - 跨赌博决策（Study 1）、任务努力（Studies 2–3）、慈善捐赠（田野与 Study 4）及消费购买（Study 5）多项研究证明：只要把原本零散的项目任意框定为一个视觉/语义“集合（set）”，人们就会产生强烈的完形趋向（Gestalt closure）。
   - **反直觉力度**：伪集合会让“中间进度”主观上显得*更不完整*，从而驱动人继续投入——**即使没有任何额外物质奖励、即使完成需要付出额外成本、甚至在被明确告知“这个套组划分完全是人为随意的”之后，效应依然成立**。
   - **对零氪 OW Cards 的核心启示**：无需靠疯狂派发“集齐送大礼包”（那反而可能触发过度理由效应或通胀），**仅仅把 360 张卡在视觉与架构上编织成数十个 3–5 张的精装小画册/专题套组（Micro-Folios）**，就能零成本释放极强的内在补全引力！
3. **集合契合度效应（Set-Fit Effects in Choice）**（Evers, Inbar & Zeelenberg, 2014, *Journal of Experimental Psychology: General*, 143(2), 504–509）：
   - 人们构建集合时，不仅看单个选项的绝对分值，还强烈偏好**“结构契合（fit）”**——具体表现为两种对称美感：**要么全同（all-same，共享同一显著特征，如“2021 上海龙全员”）**，**要么全异（all-different，在关键维度上彼此互补各占一席，如“KR/NA/EMEA/CN/APAC 五大赛区各 1 人”或“APEX/OWL/OWCS/OWWC 四时代全覆盖”）**。
   - 甚至为了维持集合契合，人们会**主动放弃单卡客观属性更高的选项，去选一张更能“拼合”现有套组的卡**（直接决定 Ult 3 选 1 和 5v5 梦之队的决策趣味！）。

### 2.3 蔡格尼克效应 vs 奥夫相金娜效应：复现纠偏与 Masicampo 计划消解

**【实证事实与复现边界】**
- **经典精确区分（Kurt Lewin 柏林学派）**：
  - **蔡格尼克效应（Zeigarnik Effect）**（Zeigarnik, 1927, *Psychologische Forschung*, 9, 1–85）：关注**记忆回忆（memory recall）**——被打断的未完成任务比已完成任务更容易被记住。
  - **奥夫相金娜效应（Ovsiankina Effect）**（Ovsiankina, 1928, *Psychologische Forschung*, 11, 302–379）：关注**自发行为恢复（spontaneous behavioral resumption）**——任务中断后，一旦出现机会，个体会自发回到未完成任务将其做完。
- **复现危机的关键边界**：Butterfield (1964, *Psychological Bulletin*, 62(5), 309–322) 与 Van Bergen (1968, *Task Interruption*, North-Holland) 的经典检验发现 Zeigarnik 纯记忆优势超过 2/3 复现失败；现代系统元分析 **Ghibellini & Meier (2025, *Humanities and Social Sciences Communications*, 12, 962)** 进一步证实：**Zeigarnik 效应不存在稳健的整体记忆优势**（高度依赖早期实验室权威情境与自我卷入），而 **Ovsiankina 行为恢复倾向稳健成立（汇总平均恢复率约 66%–67%）**。
  - **架构术语纠偏**：`ARCHITECTURE_PLAN.md` §2.3 提出的“多层蔡格尼克错相（错开 Ult 6–9 包、SSR 保底 ≤17 包、UR/羁绊 ≤50 包）”，在行为心理学上精确对应的应是 **「多层奥夫相金娜行为恢复错相（Staggered Ovsiankina Resumption）」**，而非记忆回溯效应。
- **现代认知延伸与边界——计划缓解内耗**：Masicampo & Baumeister (2011, *JPSP*, 101(4), 667–683, *"Consider It Done! Plan Making Can Eliminate the Cognitive Effects of Unfulfilled Goals"*) 报告：未完成目标会产生**侵入性思维（intrusive thoughts）并占用执行功能/工作记忆**，而为“何时、如何继续”制定具体计划（concrete plan）可暂停该认知损耗并保留执行意图。**【复现边界警示】** 该研究属复现危机前的单实验室目标溢出范式，目前**缺乏大规模多实验室直接复现**；因此在产品架构上，只宜将其作为低成本轻量辅助体验（如离场计划书签），**不得将其设为留存强假设或主机制依赖**。

**【伦理红线与设计推演】**
- 商业抽卡常用“制造高焦虑未闭环”强绑用户，这与 OW Cards 透明健康的定位相悖。结合 Ovsiankina (1928) + Masicampo & Baumeister (2011)，理想节奏应是**双相开关**：
  - **游玩中（Session Pull）**：保持 1–2 个触手可及的 `2/3` 或 `3/4` 微集合缺口 + 错相 Ult 进度，提供愉悦的 Ovsiankina 续玩推力；
  - **欲离场时（Graceful Exit）**：允许玩家点击 **「钉选下次寻访计划（Pin Plan）」**（例如“下次补给优先盯 KR 赛区包补齐最后 1 张”），触发 Masicampo 计划安抚效应，让玩家**带着平静期待而非焦躁感离开，反而提升次日良性回访**。

---

## 三、选择架构、选择过载边界、后悔理论、关门厌恶与心理所有权

### 3.1 选择过载的完整科学弧线与 2–4 步自主最优区

**【实证事实与复现边界】**
| 阶段 | 核心文献 | 样本与结果 | 对 OW Cards 选择架构的真实含义 |
|---|---|---|---|
| **范式建立** | Iyengar & Lepper (2000, *JPSP*, 79(6), 995–1006) | 果酱实验：24 种吸引更多人驻足，但 6 种购买率 **30% vs 3%**，且满意度更高。 | 确立“选择悖论”直觉，但**切忌教条照搬“选项越少越好”**。 |
| **元分析反击** | Scheibehenne, Greifeneder & Todd (2010, *JCR*, 37(3), 409–425) | 50 项研究、63 个条件（$N=5,036$）：**总体平均效应量趋近于 0**，研究间异质性极大。 | 选项数量本身（如 6 个 vs 3 个）**不会自动触发决策瘫痪**。 |
| **调节变量锁定** | Chernev, Böckenholt & Goodman (2015, *JCP*, 25(2), 333–358) | 99 项观测（$N=7,202$）：选择过载仅在 **4 大调节变量**偏高时稳定出现：① **选择集复杂度（Complexity）**、② **决策任务难度（Task Difficulty）**、③ **偏好不确定性（Preference Uncertainty）**、④ **最大化决策目标（Maximizing vs Satisficing）**（呼应 Schwartz et al., 2002, *JPSP*, 83(5), 1178–1197）。 | **致命洞见**：对熟知 OW 赛史的老粉（偏好明确），6 选 2 毫无压力且爽感高；对**刚进站的纯路人（偏好不确定 + 不懂 APEX/OWCS/EMEA 区别）**，6 个黑盒主题包同时拉满变量 ①②③，极易在 Lv.2 补给站直接瘫痪或胡点！ |
| **内在动机最优解** | Patall, Cooper & Robinson (2008, *Psychological Bulletin*, 134(2), 270–300)；Katz & Assor (2007, *Educational Psychology Review*, 19(4), 429–442) | 41 项研究元分析证实选择显著提升内在动机、努力与胜任感，**连续 2–4 次可控小选择**效果最强；Katz & Assor 指出选项必须**与自我目标相关且不繁杂**，否则反而摧毁胜任感。 | 把一次复杂大决策拆解为有清晰语义锚点的 **2–3 步小抉择**，最能同时拉满 Autonomy 与 Competence。 |

### 3.2 「选择 vs 排除」不对称与后悔理论的反馈门控

**【实证事实】**
- **选择 vs 排除不对称（Choosing vs. Rejecting）**（Shafir, 1993, *Memory & Cognition*, 21(4), 546–556）：
  - “挑选”与“排除”在心理上绝非镜像对称：**做正向「选择」时，大脑更看重正面亮点属性**（倾向于选“有突出高光也有明显短板”的富特征/高波动选项）；**做负向「排除」时，大脑更看重负面缺陷属性**（同一高波动选项既更容易被选中，也更容易被剔除！）。
- **后悔理论与预期后悔（Regret Theory & Anticipated Regret）**（Loomes & Sugden, 1982, *Economic Journal*, 92(368), 805–824）：
  - 人们不仅评估绝对结果，还会将所选结果与“本可以选择的落选项”做反事实比较，产生**后悔（regret）**或**庆幸（rejoicing）**，并提前将预期后悔纳入决策。
- **反馈门控铁律（Feedback on Forgone Alternatives）**（Zeelenberg, 1999, *Journal of Behavioral Decision Making*, 12(2), 93–106）：
  - **反事实后悔高度依赖于个体是否预期会得知落选项的真实结果**。如果玩家明确知道**永远不会揭晓没选的那两张盲卡是什么**，预期后悔会大幅消退，决策回归轻松与高满意度；反之，若盲选 1 张后系统“好心”翻开旁边两张展示你刚刚错过的 UR，将制造剧烈的情感挫败与对系统的怨恨。

### 3.3 关门厌恶（Keeping Doors Open）对「8 分钟刷新货架」的致命警示

**【实证事实】**
- **Shin & Ariely (2004, *Management Science*, 50(5), 575–586, *"Keeping Doors Open: The Effect of Unavailability on Incentives to Keep Options Viable"*)** 在经典的“门游戏（Door Game）”中，让被试在有限点击预算内从不同颜色的门后获取收益。在“可用性递减”条件下，久未点击的门会逐渐缩小直至永久消失。
- **核心发现**：面对选项即将消失的威胁，被试会**疯狂透支稀缺预算去点击低收益的门以防止其关闭**，即便拥有完全信息、明知这样做拉低总收益也照样犯错。作者证明这并非理性追求灵活性，而是源于**失去选项（关门）本身的剧烈厌恶感**。

**【设计推演】**
- 检视 `ARCHITECTURE_PLAN.md` §2.2.3 的「6 选 2 策略补给站（每 8 分钟积累 1 轮刷新券，存 4–6 轮）」：
  - 若实现为“每 8 分钟倒计时一到，货架自动强刷覆盖当前 6 个包”，就会精准踩中 Shin & Ariely (2004) 的负面关门效应——玩家看中了货架上第 3 个包（手头正好缺 180 粉尘加购），却眼睁睁看着倒计时清盘，体验极差。
  - 反向利用该心理的**健康解法**：① **货架永不自动销毁**，8 分钟积累的是玩家握在手里的「补给轮换券」，何时换下一批由玩家决定（彻底归还 Autonomy）；② 提供 **1 个免费「锁门/保留位（Keep One Door Open）」**，允许刷新前钉住 1 个最心仪的包带入下一轮——把“怕失去的焦躁”转化为“我亲手保住了一扇门”的策略满足！

### 3.4 禀赋效应、心理所有权三路径与损失厌恶的当代修正

**【实证事实与复现边界】**
- **经典基准**：Kahneman & Tversky (1979, *Econometrica*, 47(2), 263–291) 提出前景理论；Kahneman, Knetsch & Thaler (1990, *Journal of Political Economy*, 98(6), 1325–1348) 用咖啡杯实验证实禀赋效应（卖价 WTA 显著高于买价 WTP）。
- **当代机制转向 1——心理所有权优于纯损失厌恶**：Morewedge & Giblin (2015, *Trends in Cognitive Sciences*, 19(6), 339–348) 整合认知科学证据指出，禀赋效应的核心驱动与其说是“害怕损失”，不如说是物品与自我建立联结后产生的**心理所有权（Psychological Ownership）**。依据 Pierce, Kostova & Dirks (2001, *Academy of Management Review*, 26(2), 298–310; 2003, *Review of General Psychology*, 7(1), 84–107)，心理所有权不依赖法定产权或花钱购买，而是由三条心理通道浇灌而成：
  1. **控制（Control）**：能亲自操作、编排、定制（如把选手拖入 5v5 首发阵型、自定义展柜）；
  2. **亲密了解（Intimate Knowing）**：投入注意力读懂选手的六维特征、招牌英雄与赛史考据；
  3. **自我投入（Self-Investment）**：注入个人时间、品味与创作（如写一句私人球探短评或组合专属阵容主题）。
- **当代机制转向 2——预期即禀赋（Expectations as Endowments）**：Kőszegi & Rabin (2006, *QJE*, 121(4), 1133–1165) 与 Ericson & Fuster (2011, *QJE*, 126(4), 1879–1907) 证明，**高概率的心理预期本身就会形成参照点与禀赋**。一旦个体预期自己“应该拿到某物”，落空即体验为强烈损失。
  - **直击 OW Cards `fifty_fifty_standard`（3–7 张 UR 池 50% 本主题 / 50% 常驻全库）的隐患**：即便概率弹窗写明了 50/50，玩家在辛苦垫满 150 抽大保底点开某主题包时，心理参照点仍会高度锚定在“本主题 UR”。一旦歪出无关常驻卡，会产生显著的**预期参照点违背痛感**（比商业抽卡更致命，因为零氪用户没有沉没金钱束缚，一次剧烈预期违背就可能直接关页）。
- **当代学术争议——「损失厌恶」并非放之四海而皆准的 2:1 铁律**：Gal & Rucker (2018, *Journal of Consumer Psychology*, 28(3), 497–516, *"The Loss of Loss Aversion"*) 指出，经典损失厌恶在诸多范式中与**惯性（inertia）、现状偏好及参照点预期**严重混杂，绝非普适常数。这提醒 OW Cards：**不要迷信廉价的“倒计时威吓/清零惩罚”式损失框定**，而应把设计火力投入更稳健的 **Pierce 心理所有权三路径**与 **Kőszegi–Rabin 正向预期管理**。

---

## 四、信息缺口好奇心与电竞/体育球星卡的专属身份心理

### 4.1 信息缺口理论、I/D 双型好奇心与近端学习区（RPL）倒 U 曲线

**【实证事实】**
- **信息缺口理论（Information-Gap Theory）**（Loewenstein, 1994, *Psychological Bulletin*, 116(1), 75–98）：好奇心是一种认知诱发的剥夺感，源自**当前已知与渴望知晓参考点之间的可见缺口**——缺口像大脑里的“痒处”，驱使个体主动寻求闭合。
- **I/D 双型认知好奇心**（Litman, 2005, *Cognition & Emotion*, 19(6), 793–814）：
  - **I-type（Interest 兴趣型）**：正向趋近，为了发现新奇与理解乐趣而探索（“了解这位 2017 年韩国源氏大神真有意思”）；
  - **D-type（Deprivation 剥夺型）**：张力消解，为了抓掉“就差一点想起来”的难受痒处而执着追寻（“等等，APEX S2 夺冠主辅、安娜招牌、Lunatic-Hai——叫啥来着？Ryujehong！”）。
- **神经奖赏、猜错记忆增益与倒 U 曲线峰顶**：
  - **Kang, Hsu, Krajbich, Loewenstein, McClure, Wang & Camerer (2009, *Psychological Science*, 20(8), 963–973, *"The Wick in the Candle of Learning"*)** 经 fMRI 与行为实验证实：好奇心在**中等置信度（中度已知）**区间达到峰值，直接激活大脑**尾状核（caudate）预期奖赏回路**，使人愿意**主动支付稀缺代币或等待时间**换取答案；并且在**猜错（incorrect guesses）**伴随高好奇心时，显著激活海马体等记忆相关脑区并增强 1–2 周后的长期记忆编码。
  - **Butterfield & Metcalfe (2001, *Journal of Experimental Psychology: Learning, Memory, and Cognition*, 27(6), 1491–1494)** 确立了**超矫正效应（Hypercorrection Effect）**：当个体以**高置信度猜错（high-confidence error，自以为很懂却意外答错）**时，惊讶感会触发更深度的注意力重编码，使该正确答案比低置信度猜错被记得更牢。
  - **Metcalfe, Schwartz & Eich (2020, *Current Opinion in Behavioral Sciences*, 35, 40–47, *"Epistemic Curiosity and the Region of Proximal Learning"*)** 将上述机制统一锚定在元认知的**近端学习区（RPL）**：好奇心与已有知识呈**倒 U 型曲线**——完全陌生（0 线索）和完全熟知（100% 确定）时好奇心都跌至谷底；只有处在**“差一点就认出来”（舌尖现象 Tip-of-the-Tongue）**或**高置信度错误反转**的近端区域，好奇心与学习记忆才同步爆发！

**【设计推演】**
- 审视现有 `ARCHITECTURE_PLAN.md` §2.2.4 的 Phase 1「球探速判（双卡比 OVR/单维竞猜）」：
  - 对非核心路人而言，两个陌生 ID（如 `JunBin` vs `KSAA`）比拼 OVR 落在**倒 U 曲线最左侧（纯掷硬币、零信息缺口、零好奇心）**；
  - 对核心 OW 玩家而言，直给明牌名字比总评又迅速滑向最右侧（机械条件反射）。
  - 唯有引入**渐进线索遮蔽（Progressive-Clue Reveal）**——先露出时代、赛区、队伍几何配色与 1–2 个招牌英雄，把玩家精准推入 **Metcalfe 近端学习区（RPL）**，才能同时激活老粉的 **D-type 舌尖快感**与新人的 **I-type 赛史探索欲**！

### 4.2 体育/电竞粉丝认同、梦幻体育掌控感与怀旧自我连续性

**【实证事实】**
1. **传统体育粉丝动机与心理健康**：
   - Wann (1995, *Journal of Sport & Social Issues*, 19(4), 377–396) 的 **SFMS 量表**归纳出 8 维粉丝动机（良性紧张 Eustress、自尊、逃避、娱乐、审美、经济、群体归属、家庭）；
   - Wann (2006, *Group Dynamics*, 10(4), 272–296) 的 **Team Identification–Social Psychological Health Model** 证明，深度战队认同通过强化社会归属感显著促进心理健康；
   - Cialdini et al. (1976, *JPSP*, 34(3), 366–375) 揭示 **BIRGing（Basking in Reflected Glory，借光荣耀）**：将自我与冠军团队/明星联结（哪怕零个人贡献）即可直接抬升自尊与社会形象。
2. **电竞观赛的独特驱动——知识获取（Knowledge Acquisition）**：
   - Hamari & Sjöblom (2017, *Internet Research*, 27(2), 211–232, *"What is eSports and why do people watch it?"*) 将体育消费量表迁入电竞领域，发现预测电竞高频消费的核心因子除了逃避、新奇与竞技进攻性外，**「获取游戏与赛事知识（acquiring knowledge about the game）」**占据关键地位——电竞受众天然将“懂赛史、懂版本、懂选手英雄池与数据”视为高阶**胜任感（Competence）与身份资本**。
3. **梦幻体育（Fantasy Sports）编队的底层爽感**：
   - Farquhar & Meeds (2007, *Journal of Computer-Mediated Communication*, 12(4), 1208–1228) 研究梦幻体育玩家发现，真正驱动编队热情的并非普通社交或逃避，而是两大核心动机：**竞技唤醒（Arousal）**与**数据侦察掌控（Surveillance：追踪统计数据、对比强弱、验证眼光）**。这为 OW Cards 的 **5v5/6v6 梦之队 + 统一 6 维雷达 + 球探眼光验证** 提供了极强的跨领域实证背书！
4. **怀旧心理学——自我连续性（Self-Continuity）与实现论幸福感**：
   - Wildschut, Sedikides, Arndt & Routledge (2006, *JPSP*, 91(5), 975–993) 扭转了将怀旧视为负面沉溺的旧见，证明怀旧多呈现**“救赎叙事（redemption script，从低谷走向辉煌）”**，能显著增强社会联结、积极自尊与正向情感；
   - Sedikides & Wildschut (2018, *Review of General Psychology*, 22(1), 48–61, *"Finding Meaning in Nostalgia"*) 进一步证实，怀旧通过联结个体“过去—现在—未来”的自我，建立**自我连续性（Self-Continuity）**与人生意义感，进而提升**实现论幸福感（Eudaimonic Well-being）**与主观活力。
   - **OW 十年赛史的独门情绪护城河**：《守望先锋》从 2016 APEX 黄金草莽期、2018–2023 OWL 宏大联盟起落（如上海龙 0–42 谷底到 2021 夺冠的教科书级 **Redemption Script**！）、到 2024–2026 OWCS 重燃与 OWWC 国家队羁绊，天生承载着玩家十年青春的自我连续性。**这是普通虚拟抽卡完全无法复制的高阶情感资产**。

---

## 五、大胆、发散、可落地的 OW Cards 方向一重设计提案（M1–M7）

> **边界约束校验**：全部提案严守 `ARCHITECTURE_PLAN.md` 三大红线（**零氪、零外链侵权、绝不暗改真实掉率**），且与 Phase 1 核心实验层（Exp 2 保底框架 / Exp 3 零真空循环）保持正交可控。

### 提案 M1：「微缩伪集合画册（Micro-Folios）× 两件临界点开局」重构 360 卡图鉴生态

- **针对现有盲区**：当前 360 张卡在图鉴里表现为扁平大网格 + 20 组后台奖杯，前期玩家抽到 9 张互不相关的卡，既无格式塔完形压力，也跨不过收集目标拐点。
- **心理学依据**：Barasz et al. (2017) 伪集合框架（零物质奖励即可靠完形引力拉升完成率）+ Gao, Huang & Simonson (2014) 两件临界点 + Evers et al. (2014) Set-Fit（全同/全异双美感）。
- **具体交互与机制设计**：
  1. **3–5 卡精装微集合（Micro-Folios）**：不改底层 360 张卡库与掉率，仅在图鉴与开包结算层叠加约 **30–40 套 3–5 格实体感装帧卡页**，严格按 Evers 双对称组织：
     - *全同王朝类（All-Same Fit）*：如「2021 上海龙救赎五人」「2024–2025 Crazy Raccoon 三冠核心（含 Shu）」「2017 Lunatic-Hai 首尔双冠」；
     - *全异互补类（All-Different Fit）*：如「OWL 六季 MVP 殿堂」「跨越十年的 4 时代顶级源氏」「五大赛区 5v5 世界联队」。
  2. **零数值奖励、纯策展装帧反馈（防过度理由效应）**：集齐一套不发海量粉尘破坏经济，而是触发**暖建筑稿纸“火漆封印/画册装帧盖章” + 解锁一段独家赛史长评（Curator Essay）**——纯粹的信息性胜任与神圣化回报（Deci et al., 1999; Belk et al., 1989）。
  3. **两件临界点开局牵引（不改掉率，仅优化新人引导包池）**：透明的「新人启程 3 包」第 1–2 包可采用公开聚焦的「传奇传承试听池」，使玩家在前 3 包极高概率拿到某 4 格微集合里的 **`2/4` 两张卡**，并立刻在开包结算页高亮浮现该 4 格镂空槽（`已点亮 2/4 · 距离「救赎之翼」画册仅差 2 位`），一键跨越 **Gao 两件临界点**！
- **与现有实验兼容性**：完全正交于 Exp 2 / Exp 3（不改掉率与保底曲线）；若需严控变量，Phase 1 可先作为全局基线或在 Phase 2 做 A/B 对照（见 M7）。

### 提案 M2：补给站「玩家主控轮换 + 锁门留一（Keep One Door Open）」与反过载语义标签

- **针对现有盲区**：现有“每 8 分钟刷 6 选 2 补给站”隐含两个风险：① 定时自动清盘诱发 Shin & Ariely 关门恐慌；② 对偏好不明确的新手，6 个抽象主题包（如 `OWCS` vs `EMEA` vs `TANK`）叠加 Chernev 调节变量 #1（复杂度）与 #3（偏好不确定），造成选择瘫痪。
- **心理学依据**：Shin & Ariely (2004) 关门厌恶 + Chernev et al. (2015) 选择过载 4 调节变量 + Katz & Assor (2007) 自我相关选择 + Patall et al. (2008) 2–4 步小选择最优。
- **具体交互与机制设计**：
  1. **把“倒计时销毁货架”改为“倒计时积攒刷新券（Player-Initiated Rotation）”**：每 8 分钟发放 1 张「球探调令（刷新券，存量上限 4→6 张）」。当前 6 包货架**永不未经玩家允许自动清空**，只有玩家选完 2 个或主动点击「动用 1 张调令换批」才刷新。
  2. **1 格免费「留门锁（Keep One Door Open）」**：玩家若在 6 个包里看中了第 3 个（但免费 2 选已用完、或暂时不想花 180 粉尘），可免费点击**“钉留 1 席”**——下次主动刷新时，其余 5 格换新，这 1 格完整保留至下一轮！直接精准安抚 Shin & Ariely 关门厌恶，并催生“攒粉尘还是先锁门等下轮凑齐”的轻度策略感。
  3. **降低 Choice Set Complexity 的「1 行个人集合语义徽章」**：系统在客户端本地实时计算每个货架卡包与玩家当前收藏的契合度，仅在包封上压印 **1 条极简白话提示**（绝不堆复杂表格）：
     - 例：`含你 3/4 缺 1 的 [上海龙 2021]` / `未拥有新卡占比 84%` / `你的 5v5 梦之队急缺：辅助位`。
     - 让路人瞬间从“看不懂 6 个赛区包选哪个”转为“哇，这个包能补我差 1 张的画册！”（精准击落 Chernev 偏好不确定性）。
- **伦理边界**：语义提示 100% 基于真实卡池过滤结果本地实算，绝不虚标概率或诱导特定选择。

### 提案 M3：终极技能「3 选 1 选秀博弈」防后悔重构与 50/50 预期违背止痛

- **针对现有盲区**：现有 Ult 满 100% 后 `3 选 1（必 SR+）` 未定义“全明牌 vs 盲选”与落选反馈规则；同时 3–7 UR 池的 `fifty_fifty_standard` 在 150 抽大保底时可能触发剧烈预期参照点违背。
- **心理学依据**：Loomes & Sugden (1982) 后悔理论 + Zeelenberg (1999) 落选反馈门控 + Shafir (1993) 选择 vs 排除不对称 + Evers et al. (2014) Set-Fit + Ericson & Fuster (2011) 预期即禀赋。
- **具体交互与机制设计（两条可拍板路线）**：
  - **路线 A（推荐默认）：「全明牌策略选秀（Zero-Unknown-Regret Draft）」**
    - 3 张候选卡全部正面摊开，强制在视觉上形成**非支配策略权衡（Meaningful Trade-off）**而非纯数值比大小：例如系统按真实随机结果自动标出每张卡的**集合/阵容价值标签**（`补齐 3/4 画册` vs `5v5 首发战力 +6 OVR` vs `重复高稀缺→折 250 粉尘`）。玩家基于 Evers Set-Fit 与当前个人目标做出高自主选择，**零盲猜懊悔**。
  - **路线 B（高戏剧张力备选）：「2-Ban-1 球探档案袋（Shafir 排除-选择双步博弈）」**
    - 弹出 3 个**半透明情报档案袋**（每袋仅标明真实元数据：如 `KR · OWCS · DAMAGE · 含 NEW!`），先让玩家**「排除（Ban）1 个不想要的」**（激活 Shafir 1993 负向避雷筛选，缩小认知负荷至 2 选 1），再从余下 2 个中**「签约（Pick）1 个」**并撕开。
    - **铁律（Zeelenberg 1999 落选反馈阻断）**：被排除和未选中的另外 2 个档案袋**直接销毁密封，严禁揭晓里面的具体选手与稀有度**！从根源消灭“我刚才亲手删掉了一张 UR！”的破坏性后悔。
  - **修复 `fifty_fifty_standard` 的预期参照点痛点（Ericson & Fuster 2011）**：
    - 方案 ①（轻改）：在 3–7 UR 主题包封面上用清晰双色徽章直白提示「本池 UR 为 50% 主题 / 50% 全库联名」，提前校准预期参照点；
    - 方案 ②（强体验推荐）：引入**「大保底不歪规则（Pity Theme Lock）」**——常规随机出 UR 仍走公开 50/50，但**唯独触及 150 抽硬保底时，只要当前主题池实卡 UR ≥ 3，100% 锁定本池 UR**（或弹窗让玩家二选一：“要本主题 UR 还是全库 UR”），彻底避免攒满 50 包却预期崩塌。

### 提案 M4：「球探速判」升级为近端学习区（RPL）渐进线索挑战 + 防过度理由激励解耦

- **针对现有盲区**：现有 Phase 1「双卡比 OVR」对路人属于 0 知识盲猜（倒 U 好奇心低谷），且“答对越多给包越多”踩中 Lepper/Cerasoli 直接绩效显著外在激励红线，把空包微循环做成了“为了拿卡包不得不刷的题”。
- **心理学依据**：Loewenstein (1994) 信息缺口 + Litman (2005) I/D 好奇心 + Kang et al. (2009) 高好奇心猜错记忆增强 + Butterfield & Metcalfe (2001) 高置信度超矫正效应 + Metcalfe et al. (2020) 近端学习区倒 U 曲线 + Deci et al. (1999) & Cerasoli et al. (2014) 间接激励与信息性反馈。
- **具体交互与机制设计**：
  1. **渐进三层线索「神秘球探档案（Who's That Pro?）」（15 秒 3 题，兼顾路人与老粉）**：
     - 每题给 4 个候选选手（均来自本地 JSON，含 1 真 3 干扰项，且提供不同时代/定位的可推断锚点），题目按 **3 层渐进线索**逐秒/点击剥开：
       - **线索 1（0s）**：时代标签 + 赛区 + 位置 + 2 个招牌英雄（如 `OWL · CN · DAMAGE · 猎空 / 回声`）；
       - **线索 2（+2.5s 或点展开）**：队徽几何色块 + 关键荣誉徽章（如 `2021 常规赛 MVP`）；
       - **线索 3（+5s）**：六维雷达轮廓 + 一句脱敏考据线索。
     - **零门槛兼容机制**：即便纯路人不认识 `Leave`，也能从“中国赛区 + 猎空/回声 + 2021 常规赛 MVP”对照 4 个选项的国籍/位置线索推理得出（落入 **I-type 探索发现**与 **Metcalfe RPL**）；老粉则在第 1 线索瞬间冲入 **D-type 舌尖抢答快感**！
     - **猜错反转与超矫正记忆彩蛋（Kang et al., 2009; Butterfield & Metcalfe, 2001）**：每题选定后无论对错，**1 秒弹出该选手的 1 句精华赛史高光（`scoutNote` 摘录）+ 一键「收藏进心愿单」**——利用高好奇心猜错记忆增强与老粉的高置信度超矫正效应，把每一次意外猜错变成记忆深刻、激起“我想抽到他！”欲望的转化漏斗！
  2. **反过度理由奖励重构（解耦“供血”与“胜任感”）**：
     - **基础包改「间接绩效显著（Indirectly Performance-Salient）」**：只要完成 1 轮 15s 速判，**固定发放稳态基础供给**（如恒定 `+1 基础包 +20% Ult 充能`，确保绝不因怕答错产生打工压力或劝退路人）；
     - **答对改给「信息性胜任回报（Informational Competence Feedback）」**：全对 3/3 或第 1 线索秒答触发**「金牌球探评级」**、解锁选手隐藏冷知识弹幕、累计**球探慧眼连胜徽章**（外加极小幅度象征性 `+20 粉尘` 或意外惊喜式 `+1 额外包` 的低频彩蛋，而非明码标价的计件交易）。

### 提案 M5：补全 McIntosh & Schmeichel 八阶段闭环——「获取后神圣化 × 提前解放梦之队 × 离场计划封存」

- **针对现有盲区**：现有架构在 **Stage 6（获取后鉴赏）** 几乎空白、**Stage 7（5v5 梦之队）** 锁在 Lv.3 之后，且无 **Stage 8 离场计划承接**，导致卡牌只是过眼云烟的数值碎片，心理所有权极弱。
- **心理学依据**：Belk (1988/1989/1995) 延伸自我与神圣化 + Pierce et al. (2001/2003) 心理所有权三路径（控制/了解/投入）+ McIntosh & Schmeichel (2004) 八阶段 + Farquhar & Meeds (2007) 梦幻体育数据掌控 + Sedikides & Wildschut (2018) 怀旧自我连续性 + Masicampo & Baumeister (2011) 计划消解内耗。
- **具体交互与机制设计**：
  1. **Stage 6「1 秒神圣化微仪式（Post-Acquisition Sacralization）」**：
     - 仅在首次开出 **`NEW SSR / UR`** 或**补齐某套微集合的最后 1 张**时，在卡面下方浮现极轻量的 3 选 1 确认条（随时可一键跳过，绝不阻塞极速模式）：
       - `[贴一枚个人标签]`（6 个轻量预设文化标签如 `爷青回` / `操作怪` / `逆风救主` / `意难平` / `本命选手`，写入本地收藏元数据，触发 Pierce **Self-Investment**）；
       - `[空降 5v5 首发]`（直接把新卡装入梦之队对应位置，触发 Pierce **Control**）；
       - `[读 15 字封神评语]`（展开 `scoutNote` 经典战绩，触发 Pierce **Intimate Knowing**）。
  2. **Stage 7「第 2 包即解锁 5v5 梦之队 + 赛史叙事生成器（Squad Lore & Continuity）」**：
     - 把 5v5 梦之队从 Lv.3 提前至**第 2 包（手头满 6 张卡）即开放**！玩家开局 90 秒内就能亲自排兵布阵（激活控制感与 Farquhar 数据侦察感）。
     - **跨时代怀旧叙事自动生成**：依据阵容实际卡片的 `era / region / synergyTeamIds / honors`，用纯本地规则引擎生成 1 段有血有肉的**「主教练战报眉批」**（如同时摆出 `APEX Ryujehong` 与 `OWCS Shu` → 自动生成 *「跨越九年的双辅星火：从首尔双冠的安娜教科书，到 2026 季中赛 MVP 的当代统治力」*）。直接将单机编队升维为 **Sedikides 怀旧自我连续性体验**与 **Cialdini BIRGing 荣耀分享海报**！
  3. **Stage 8「离场计划卡（Masicampo Plan-Pinning）」**：
     - 在图鉴或补给站支持玩家随时给 **1 套未完微集合** 或 **1 位心仪选手** 点击「钉选为下次目标（Pin Next Target）」，在首页角落形成极克制的单行书签（例：`📌 下次寻访：补齐 [2017 Lunatic-Hai] 3/4 · 差 Tobi`）。当玩家决定关页休息时，心理认知账本被安稳封存（Masicampo & Baumeister, 2011），次日打开瞬间即刻唤醒无缝续玩。

### 提案 M6：升级系统从“数值搬砖”转向「策展人能力解锁（Curator Mastery Ladder）」

- **针对现有盲区**：Mekler et al. (2017) 已证明纯积分/等级条只能堆量、不能生发内在动机。现有升级主要围绕发基础包/粉尘和常规功能解锁。
- **心理学依据**：Mekler et al. (2017) + Ryan et al. (2006) PENS Competence/Autonomy + Quantic Foundry (2016) Creativity & Mastery 维度。
- **具体交互与机制设计**：
  - 保留确定性里程碑（不破坏已有经济平衡），但把解锁重心转向**表达力与分析力工具**（强化 Creativity & Mastery）：
    - **解锁「自定义私人展柜（My Custom Folio）」**：允许玩家自行挑选 4 张卡、自拟标题（如“我心目中的 OW 历史最强双 C 四天王”），亲手制造属于自己的 **Pseudo-Set & Extended Self 作品**并一键出图分享；
    - **解锁「双卡雷达叠加对比器（Head-to-Head Comparator）」**：服务 Hamari & Sjöblom (2017) 电竞知识获取与 Farquhar & Meeds (2007) 数据侦察欲，让玩家直观对比不同时代传奇选手的六维形态；
    - **解锁「6v6 经典双坦阵型切换」**（呼应 `ARCHITECTURE_PLAN.md` §4.1 情怀彩蛋，让老玩家重温 OW1 双坦羁绊）。

### 提案 M7：与 `ARCHITECTURE_PLAN.md` §3 衔接的 3 个高学术价值在线实验备选命题

在严守**绝不暗改真实掉率**与现有正交实验层架构前提下，本文调研自然衍生出 3 个极具心理学发表/作品集亮点的低样本高效应对照实验（可作为 Phase 2 顺次实验或替代旧实验）：

| 建议实验 ID | 检验理论与学术空白 | 对照分组（底层概率 100% 恒定） | 核心因变量与观察指标 |
|---|---|---|---|
| **Exp-M1**<br>`exp_pseudoset_folio` | Barasz et al. (2017) 伪集合框架 + Gao et al. (2014) 2 件临界点在零氪数字收藏中的生态效度 | `A_flat_binder`（传统 360 卡扁平图鉴）vs `B_micro_folios`（3–5 卡精装微集合画册，**0 额外奖励**） | 单会话主动查图鉴次数、目标定向选包率、会话总开包数、主观满足评分 |
| **Exp-M2**<br>`exp_draft_regret_feedback` | Zeelenberg (1999) 落选反馈门控 & Loomes & Sugden (1982) 后悔理论（Ult 3 选 1 场景） | `A_sealed_forgone`（盲选/2-Ban-1 后严禁揭晓落选卡）vs `B_open_tradeoff`（全明牌 3 选 1 集合权衡）*(注：不设“盲选后恶意翻牌虐待玩家”的负面组，严守伦理)* | 选秀决策耗时 `draft_decision_ms`、选后 3 包续抽率、单题微问卷 `choice_satisfaction (1–5)` |
| **Exp-M3**<br>`exp_vanishing_door_supply` | Shin & Ariely (2004) 关门厌恶 & Chernev et al. (2015) 偏好语义降噪（补给站场景） | `A_auto_rotate`（纯 8 分钟定时轮换，无锁位）vs `B_player_rotate_pin`（玩家主控刷新券 + 1 格锁门留一 + 集合语义标签） | 补给站决策耗时、180 粉尘加购率（检验是否非理性过耗）、退出问卷压力/掌控感评分 |

---

## 六、核心参考文献核验总表（全部经检索核实）

| 文献（作者、年份、原名、出处） | 核心实证机制 | 复现状态与学界边界 | 对应 OW Cards 模块 |
|---|---|---|---|
| **Deci, E. L., & Ryan, R. M. (1985).** *Intrinsic Motivation and Self-Determination in Human Behavior*. Plenum. / **Ryan, R. M., & Deci, E. L. (2000).** Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being. *American Psychologist*, 55(1), 68–78. | 自主感、胜任感、归属感三大基本心理需求驱动持久内在动机。 | 心理学最稳健宏观理论之一，跨文化验证广泛。 | 全站零氪内在留存底层北极星 |
| **Ryan, R. M., Rigby, C. S., & Przybylski, A. (2006).** The motivational pull of video games: A self-determination theory approach. *Motivation and Emotion*, 30(4), 344–363. / **Przybylski et al. (2010).** *Review of General Psychology*, 14(2), 154–166. | PENS 模型：自主/胜任/直觉操控/临场感强预测愉悦、续玩意愿与短期幸福感。 | 多研究跨实验室与 MMO 社区验证稳健。 | 核心循环、操控手感与成长解锁设计 |
| **Lepper, M. R., Greene, D., & Nisbett, R. E. (1973).** Undermining children's intrinsic interest with extrinsic reward. *JPSP*, 28(1), 129–137. / **Deci, E. L., Koestner, R., & Ryan, R. M. (1999).** A meta-analytic review of experiments examining the effects of extrinsic rewards on intrinsic motivation. *Psychological Bulletin*, 125(6), 627–668. | 128 项实验元分析确认**预期有形奖励**削弱有趣活动的内在动机；意外奖励不损伤，信息性正向反馈反增内在动机。 | 经长期辩论（如 Eisenberger & Cameron），边界由 Cerasoli et al. (2014) 精确厘清。 | 球探速判奖励解耦、微集合零物质奖励设计（M1, M4） |
| **Cerasoli, C. P., Nicklin, J. M., & Ford, M. T. (2014).** Intrinsic motivation and extrinsic incentives jointly predict performance: A 40-year meta-analysis. *Psychological Bulletin*, 140(4), 980–1008. | 内在动机主预测**质量**，外在激励主预测**数量**；**间接绩效显著激励**保护内在动机，直接挂钩则挤出。 | 40 年大样本元分析，调和了“激励必然挤出”的极端论。 | 球探速判改为“参与稳态供血 + 信息性荣誉”（M4） |
| **Mekler, E. D., Brühlmann, F., Tuch, A. N., & Opwis, K. (2017).** Towards understanding the effects of individual gamification elements on intrinsic motivation and performance. *Computers in Human Behavior*, 71, 525–534. | 积分、等级、排行榜显著提升**数量**，但不提升**质量、内在动机或感知胜任感**。 | 单次任务实验边界（长期社群情境可能有异），但强力警示浅层 XP 条。 | 弱化纯等级搬砖，转向策展能力解锁（M6） |
| **Yee, N. (2006).** Motivations for play in online games. *CyberPsychology & Behavior*, 9(6), 772–775. / **Quantic Foundry (Yee & Ducheneaut, 2016).** *Gamer Motivation Model*. | 推翻 Bartle (1996) 直觉互斥分类；建立 6 大群/12 连续心理测量维度（含 Mastery/Completion/Creativity/Discovery）。 | 超大样本（3,000+ → 数十万玩家）实证因子模型。 | 兼顾收集党、数据党、策展党、情怀党多轨循环 |
| **Belk, R. W. (1988).** Possessions and the extended self. *JCR*, 15(2), 139–168. / **Belk, Wallendorf & Sherry (1989).** The sacred and the profane in consumer behavior. *JCR*, 16(1), 1–38. / **Belk (1995).** *Collecting in a Consumer Society*. Routledge. | 收集通过控制、创造、亲密了解将物品纳入延伸自我，并通过陈列与叙事隔离实现神圣化。 | 消费文化与质性理论基石，后续由心理所有权实证支撑。 | 获取后神圣化微仪式、自定义私人展柜（M5, M6） |
| **McIntosh, W. D., & Schmeichel, B. J. (2004).** Collectors and collecting: A social psychological perspective. *Leisure Sciences*, 26(1), 85–97. | 收集者 8 阶段目标追逐周期（从目标形成、求爱、狩猎、获取到获取后鉴赏、编排展示与重启）。 | 理论整合模型，精准暴露抽卡产品重获取轻后期的结构盲区。 | 补全 Stage 6/7/8 全链路设计（M5） |
| **Gao, L., Huang, Y., & Simonson, I. (2014).** The influence of initial possession level on consumers' adoption of a collection goal: A tipping point effect. *Journal of Marketing*, 78(6), 143–156. | 拥有同系列 **第 2 件**物品构成采纳收集目标的临界拐点（1 件易合理化，2 件触发不完整张力）。 | 多项消费场景实证，在结构清晰的封闭小系列中效应最强。 | 新人前 3 包精准促成某微集合 `2/4` 起步（M1） |
| **Barasz, K., John, L. K., Keenan, E. A., & Norton, M. I. (2017).** Pseudo-set framing. *JEP: General*, 146(10), 1460–1477. | 将零散项框定为“集合”即可凭格式塔完形张力大幅推高完成率，无额外奖励、有成本、明示人为均有效。 | 5 项跨领域（赌博/任务/慈善/购物）实验与田野验证；注意若集合过大（如 360 张）完形梯度被稀释。 | 3–5 卡精装微集合画册（Micro-Folios）（M1, M7） |
| **Evers, E. R. K., Inbar, Y., & Zeelenberg, M. (2014).** Set-fit effects in choice. *JEP: General*, 143(2), 504–509. | 人们强烈偏好“全同”或“全异互补”的集合契合度，甚至为此放弃单件客观更优选项。 | 实验室多情境证实，契合维度需在界面上高度显著。 | 双对称微集合设计、Ult 明牌策略权衡、梦之队化学反应（M1, M3） |
| **Zeigarnik, B. (1927).** *Psychologische Forschung*, 9, 1–85. / **Ovsiankina, M. (1928).** *Psychologische Forschung*, 11, 302–379. / **Butterfield (1964).** *Psych. Bull.*, 62(5), 309–322. / **Van Bergen (1968).** *Task Interruption*. / **Ghibellini, R., & Meier, B. (2025).** Interruption, recall and resumption: A meta-analysis of the Zeigarnik and Ovsiankina effects. *Humanities and Social Sciences Communications*, 12, 962. / **Masicampo, E. J., & Baumeister, R. F. (2011).** Consider it done! *JPSP*, 101(4), 667–683. | 区分 Zeigarnik 记忆效应与 Ovsiankina 行为恢复效应；Masicampo 报告未完目标引发侵入性思维而具体计划可缓解认知内耗。 | **关键复现边界**：① Ghibellini & Meier (2025) 元分析证实 Zeigarnik 无整体记忆优势，而 Ovsiankina 行为恢复约 66%–67% 稳健成立；② Masicampo & Baumeister (2011) 属复现危机前单实验室范式，缺乏大规模多实验室直接复现，仅宜作轻量辅助（计划书签）而非强假设依赖。 | 纠正架构术语；构建“局内 Ovsiankina 牵引 × 离场前轻量计划书签”（M5） |
| **Iyengar, S. S., & Lepper, M. R. (2000).** *JPSP*, 79(6), 995–1006. / **Scheibehenne, B., Greifeneder, R., & Todd, P. M. (2010).** *JCR*, 37(3), 409–425. / **Chernev, A., Böckenholt, U., & Goodman, J. K. (2015).** *JCP*, 25(2), 333–358. / **Schwartz et al. (2002).** *JPSP*, 83(5), 1178–1197. | 选择过载总效应趋近于 0，仅在**复杂度、难度、偏好不确定性、最大化目标**偏高时显著发作。 | 现代消费决策最权威元分析边界，彻底修正果酱实验的过度外推。 | 补给站 6 选 2 叠加 1 行集合增量语义徽章，消除新手偏好不确定性（M2） |
| **Patall, E. A., Cooper, H., & Robinson, J. C. (2008).** *Psych. Bull.*, 134(2), 270–300. / **Katz, I., & Assor, A. (2007).** *Educational Psychology Review*, 19(4), 429–442. | 连续 **2–4 次**可控选择对内在动机拉动最强；选项须与自我目标相关且不过繁。 | 41 项研究元分析确证。 | 补给站两步选包、Ult 2-Ban-1 与轻量 3 选 1 节奏（M2, M3） |
| **Shafir, E. (1993).** Choosing versus rejecting. *Memory & Cognition*, 21(4), 546–556. | “选择”放大正面亮点权重，“排除”放大负面短板权重，二者非对称。 | 经典认知框架效应，在属性分化明显的选项间最显著。 | Ult 2-Ban-1 球探档案袋选秀机制（M3） |
| **Loomes, G., & Sugden, R. (1982).** Regret theory. *Economic Journal*, 92(368), 805–824. / **Zeelenberg, M. (1999).** Anticipated regret, expected feedback and behavioral decision making. *JBDM*, 12(2), 93–106. | 预期后悔决定风险偏好，但强烈受控于**是否会看到落选项结果**。 | 行为决策领域高度稳健的反馈调节机制。 | Ult 盲选严禁翻开落选卡；优先全明牌策略权衡（M3, M7） |
| **Shin, J., & Ariely, D. (2004).** Keeping doors open. *Management Science*, 50(5), 575–586. | 选项即将自动消失会诱发强烈关门厌恶，导致明知亏本仍疯狂保门。 | 经典行为经济学实验，直接解释限时商店的负面焦虑来源。 | 取消定时自动清空，改玩家主控刷新券 + 1 格免费锁门留一（M2, M7） |
| **Kahneman & Tversky (1979).** *Econometrica*, 47(2), 263–291. / **Kahneman, Knetsch & Thaler (1990).** *JPE*, 98(6), 1325–1348. / **Kőszegi & Rabin (2006).** *QJE*, 121(4), 1133–1165. / **Ericson & Fuster (2011).** *QJE*, 126(4), 1879–1907. / **Pierce et al. (2001/2003).** *AMR* 26(2) / *RGP* 7(1). / **Morewedge & Giblin (2015).** *TiCS*, 19(6), 339–348. / **Gal & Rucker (2018).** *JCP*, 28(3), 497–516. | 禀赋效应更深层源于**心理所有权（控制/了解/自我投入）**与**基于预期的参照点**；Gal & Rucker (2018) 质疑普遍 2:1 损失厌恶教条。 | 当代行为经济学核心辩论：避免迷信损失恐吓，重视心理所有权与预期管理。 | 150 抽大保底不歪主题锁 + 卡面个人标签/首发控制权（M3, M5） |
| **Loewenstein, G. (1994).** *Psych. Bull.*, 116(1), 75–98. / **Litman, J. A. (2005).** *Cognition & Emotion*, 19(6), 793–814. / **Butterfield, B., & Metcalfe, J. (2001).** Errors committed with high confidence are hypercorrected. *JEP: LMC*, 27(6), 1491–1494. / **Kang et al. (2009).** *Psych. Science*, 20(8), 963–973. / **Metcalfe, Schwartz & Eich (2020).** *Curr. Opin. Behav. Sci.*, 35, 40–47. | 好奇心分 I/D 双型，呈倒 U 曲线并在近端学习区（RPL/舌尖现象）达峰；Kang et al. (2009) 证实高好奇心激活尾状核奖赏并在**猜错**时增强海马记忆编码；Butterfield & Metcalfe (2001) 证实**高置信度错误**触发超矫正记忆增强。 | 跨神经成像与认知行为高度一致，但在零背景知识条件下会迅速塌缩。 | 球探速判重构为 3 层渐进线索认人 + 猜错高光转化漏斗（M4） |
| **Wann, D. L. (1995).** *J. Sport & Social Issues*, 19(4), 377–396. / **Wann (2006).** *Group Dynamics*, 10(4), 272–296. / **Cialdini et al. (1976).** *JPSP*, 34(3), 366–375. / **Hamari, J., & Sjöblom, M. (2017).** *Internet Research*, 27(2), 211–232. / **Farquhar, L. K., & Meeds, R. (2007).** *JCMC*, 12(4), 1208–1228. / **Wildschut et al. (2006).** *JPSP*, 91(5), 975–993. / **Sedikides & Wildschut (2018).** *RGP*, 22(1), 48–61. | 战队认同与 BIRGing 抬升自尊；**知识获取**是电竞消费独特强因子；**唤醒与数据侦察**主导梦幻体育编队；怀旧通过救赎叙事与**自我连续性**带来实现论幸福感。 | 跨传统体育、梦幻体育、电竞观赛与社会心理学多维互证；注意需同时照顾对 OW 历史不熟的新人（靠清晰线索与战报解说降低门槛）。 | 第 2 包即开放 5v5 梦之队、跨时代怀旧战报生成器、雷达叠加对比器（M5, M6） |
