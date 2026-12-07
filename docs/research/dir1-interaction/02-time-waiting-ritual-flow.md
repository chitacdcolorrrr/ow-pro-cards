# OW Cards 方向一专项调研（二）：时间知觉、等待/冷却心理学、饱和衰减与具身微交互

> **研究定位**：OW Cards 心理学专项研究小队 · 模块 02（时间知觉、节奏呼吸、防腻味、手势仪式与单局收尾）  
> **基线参照**：[`ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md) 第 2–3 节（仅只读参照，不改任何现有代码或规划）  
> **方法论声明**：本文严格区分 **【实证事实】**（经 peer-reviewed 文献核实之实验发现与元分析边界）与 **【设计推演】**（跨场景迁移至 OW Cards 的发散构想），并对存在复现争议或生态效度限制的经典结论显式标注风险。

---

## Executive Summary（核心判断与 5 条最反直觉发现）

面对“如何设计刷新时间”与“如何做出健康、停不下来的交互体验”两大核心命题，跨认知心理学、消费行为学、音乐预期理论与 HCI 的实证文献共同指向一个反直觉结论：**真正让人“停不下来且事后回味”的，不是消除一切等待的 0ms 无限连点，而是“消灭空白死等 + 保持有呼吸感的节奏起伏 + 保护因果控制感 + 优雅收官”的精密平衡。**

1. **显式读秒倒计时会放大等待痛苦，而非缓解它**：依据注意力闸门模型（Block, Hancock, & Zakay, 2010）与等待田野实验（Antonides, Verhoef, & van Aalst, 2002），给出精确等待时长虽减少高估，却反直觉地**放大了每一分钟流失对满意度的负权重**；盯着 `07:59` 会把大脑锁死在“前瞻性计时模式”，让 8 分钟补给感觉极其漫长。
2. **盲目“0 冷却 + 极速无限连抽”是制造快速腻味的最快路径**：人们普遍对自身消费速率不敏感（Galak, Kruger, & Loewenstein, 2013），自由无限速消费的总愉悦度反而**低于**温和限速组；恰当的短暂微中断能重置正向体验的享乐适应（Nelson & Meyvis, 2008），而过度视听刺激（Extreme Juice）反而会引发疲劳并缩短游玩时长（Kao, 2020），甚至滑向去主体化的“机器域（Machine Zone）”（Schüll, 2012）。
3. **“进度条先慢后快 / 反向条纹快 11%”存在 5 秒生态效度天花板，不可照搬到 8 分钟刷新**：Harrison et al. (2007, UIST; 2010, CHI) 的经典时间压缩结论严格建立在 **5–5.5 秒短程俘获等待**上；将其硬套在 8 分钟墙钟冷却上既失效又伤信任，其正确落点是 0.5–5 秒短交互（充能爆发、货架入场、多包聚焦），而 8 分钟刷新应通过“任务加速推进 + 隐藏读秒 + 提前品味货架”重构。
4. **撕包手势的毫秒窗存在“因果绑定 vs 悬念张力”的双阶段张力**：动作与首批反馈超过 **250–400ms** 会削弱因果时间绑定与主体控制感（Haggard et al., 2002; Doherty & Thadani, 1982; Swink, 2009），但高稀有度的 `80–150ms` 静默反差与 `680–1650ms` 蓄力又能通过“对比效价”放大惊喜（Huron, 2006）。二者必须结构解耦：**`<100ms` 瞬时破封建立绝对因果控制 + 稀有度专属的可跳过悬念演出**；同时现有 `6%–44%` 弹簧回弹易触发 IKEA 效应的“未完成挫败”（Norton et al., 2012）。
5. **驱动玩家“停不下来/回来继续”的是奥夫相金娜效应，而非蔡格尼克效应**：现有架构文档提及“多层蔡格尼克错相”，但最新百年元分析（Ghibellini & Meier, 2025；呼应 MacLeod, 2020）证实，**蔡格尼克记忆优势缺乏普遍复现效力**，真正稳健的是**奥夫相金娜行为恢复效应（Ovsiankina effect，约 66% 自发恢复倾向）**——设计重点不是让人“记住未完成数字”，而是让高吸引力、近在咫尺的未竟行动在主屏随手可续。

---

## 一、现有 OW Cards 时间与节律基线速览（基于 `ARCHITECTURE_PLAN.md` §2）

以下参数严格摘自 `ARCHITECTURE_PLAN.md` 第 2 节，用于锚定后文的诊断与发散推演：

| 机制模块 | 现行基线参数 | 心理学亮点 | 文献视角下的潜在盲区 / 风险 |
|---|---|---|---|
| **策略补给站（刷新时间）** | 每 **8 分钟** +1 轮刷新券，存 4 轮（Lv.10 升至 6 轮），支持离线累计；6 选 2 免费（+180 粉尘加购第 3 个） | 离线累计避免 FOMO 逼迫；6 选 2 赋予真实策略选择 | 静态线性 8 分钟墙钟极易诱发前瞻性计时痛苦；无“主动游玩缩短等待”机制，首次空包时等待阈值偏长 |
| **零冷却微循环** | 空包 0 秒内联浮现 **15s 球探速判**（0 冷却，3 题，0/3 亦保底 +1 基础包 +15% 充能）；**Ult 充能** 0–100% 释放 3 选 1 | 消除“空包死等”；通过认知切轨打破机械点点点 | 若速判题型单一或连刷过快，可能转为低回报机械打工；缺乏主动“正向微休息”与节拍呼吸 |
| **开包手势与阈值** | `<6%` 点击/空格一键撕开（**220ms**）；`6%–44%` 松手弹簧回弹；`≥45%` 锁定撕裂 + 18ms 气爆 + 轻震 | 220ms 精准落在意向绑定与控制阈值内；触控摩擦增强具身感 | `6%–44%` 大区间回弹在手机单手滑划时易误触失败，触发“投入未完成”的负效用 |
| **品味 vs 极速节拍** | 品味：`N 220 / R 340 / SR 680(+80) / SSR 1150(+110) / UR 1650(+150)ms`（N/R `300ms` 自动翻）；极速（第 5 包解锁）：撕 `120ms`、N/R/SR `90ms`、NEW SSR `650ms` / UR `950ms` | 80–150ms 静默反差契合 ITPRA 对比效价；极速保留稀有悬念保护 | 极速模式无速率缓冲，易引发 Galak et al. (2013) 速率不敏感饱和与 Schüll (2012) Machine Zone 麻木感；SSR/UR 长蓄力需防控制感断层 |
| **防疲劳与收尾** | Phase 2 规划 8s 五声音阶升调、30s 连开 `>12` 包高频 `-3dB`；120 包冷静提示；多开 `≥6` 卡聚焦 1–2 张；“多层蔡格尼克错相” | 具备听觉防疲劳意识与非欺骗伦理底线 | 单局常在“库存归零 + 最后一包全重复 N 卡”的最低谷结束，踩中 Peak-End 负向终局；“蔡格尼克”理论锚定需修正为奥夫相金娜效应 |

---

## 二、等待心理学与主观时间知觉：解构“刷新时间与冷却倒计时”

### 2.1 等待体验的本质：从时钟长度到心理容忍度
- **【实证事实】Maister (1985)** 在 *The Psychology of Waiting Lines*（收于 Czepiel, Solomon, & Surprenant 编 *The Service Encounter*）提出八大命题：
  1. 空闲时间感觉长于被占据的时间（Unoccupied > Occupied）；
  2. 流程开始前的等待感觉长于流程开始后的等待（Pre-process > In-process）；
  3. 焦虑让等待变长；
  4. 未知/未解释的等待长于已知且有解释的等待；
  5. 不公平的等待长于公平等待；
  6. 服务价值越高，人越愿意等待；
  7. 独自等待长于群体等待；
  8. 不舒适的等待长于舒适等待。
  - *边界与局限*：Maister (1985) 原文属服务业定性命题归纳而非单篇受控实验，各命题在不同情境（线下排队 vs 数字短等待）权重显著不同。
- **【实证事实】双路径评估与“环境优于减时”**：**Pruyn & Smidts (1998)**（*International Journal of Research in Marketing*, *"Effects of waiting on the satisfaction with the service: Beyond objective time measures"*）通过医院等实证场景验证了等待评估的两条独立通路：
  - **认知路径**：客观时间决定主观感知时长，并与个体心里的**可接受等待时间（Acceptable Waiting Time, AWT）**比较——一旦越过 AWT，满意度断崖下跌；
  - **情感路径**：等待环境的美感与舒适度直接调节情绪效价（烦躁/无聊/愉悦）。研究指出，**改善等待环境与情绪状态，往往比单纯缩短客观时钟更能提升总体满意度**。
- **【实证事实】显式预期时长的双刃剑悖论**：**Antonides, Verhoef, & van Aalst (2002)**（*Journal of Consumer Psychology*, *"Consumer Perception and Evaluation of Waiting Time: A Field Experiment"*）在两项田野实验中发现：
  - 主观等待时长服从心理物理幂函数；
  - 告知**预期等待时间**确实能减少用户对已等待时长的**高估**，但**反直觉地放大了“感知等待时长”对整体等待评价的负面回归权重**——也就是说，当精确时钟摆在眼前，用户虽然估算得更准，却对每一分钟的流逝更加耿耿于怀；
  - **Munichor & Rafaeli (2007)**（*Journal of Applied Psychology*, *"Numbers or apologies? Customer reactions to telephone waiting time fillers"*）进一步对比不同填充物（纯音乐、空洞道歉、位置进度信息），证实能带来**“进展感（sense of progress）”**的反馈最有效降低挫败感与中途放弃率。

### 2.2 为什么盯着倒计时会让 8 分钟像 20 分钟：注意力闸门与动机方向
- **【实证事实】前瞻性 vs 回顾性计时与注意力闸门模型（AGM）**：
  - **Block & Zakay (1997)**（*Psychonomic Bulletin & Review*）元分析证实，**前瞻性时间估计**（prospective：事先知道要关注时间流逝）显著长于且变异性低于**回顾性时间估计**（retrospective：事后凭记忆重估），两者分别由**注意力机制**与**记忆情境变化机制**主导。
  - **Zakay & Block (1997)** 提出 **Attentional-Gate Model (AGM)**，并由 **Block, Hancock, & Zakay (2010)**（*Acta Psychologica*，汇总 **117 项实验**的元分析）提供强实证支撑：大脑内部起搏器发出的时间脉冲须经“注意闸门”进入累加器。当用户空闲盯着倒计时，大量注意资源分配给时间本身，闸门大开、脉冲狂积，时间仿佛凝固；当用户投入主动的非时间认知任务（高认知负荷/主动操作），注意闸门收窄，体验时长大幅缩短——而事后回顾时，由于记忆中编码了丰富事件（如答完 3 道球探题、调整了阵容），反而觉得“刚才那会儿很充实”。
- **【实证事实】情绪唤醒与趋近动机的反向时间扭曲**：
  - **Droit-Volet & Meck (2007)**（*Trends in Cognitive Sciences*, *"How emotions colour our perception of time"*）综述指出，高唤醒负向/威胁情绪会加速内部起搏器，导致主观时间膨胀（变慢）。
  - **Gable & Poole (2012)**（*Psychological Science*, *"Time flies when you're having approach-motivated fun"*）做出了关键纠偏：并非所有“正情绪”都能让时间飞逝——低趋近动机的平静愉悦不会显著压缩时间，**唯有高趋近动机（approach motivation，朝向渴望目标主动逼近）的状态才会特异性地缩短主观时间**。
- **【实证事实】“时间过得快 → 体验很有趣”的反向元认知归因**：**Sackett, Meyvis, Nelson, Converse, & Sackett (2010)**（*Psychological Science*, *"You're Having Fun When Time Flies"*）证明因果链是双向的：当被试感知时间过得比预期快，他们会用“时间飞逝”作为元认知线索，反向把当前任务评价为**更有趣、更少烦躁**。
- **【实证事实】等待并非恒为负效用——预期品味（Savoring）**：**Loewenstein (1987)**（*The Economic Journal*, *"Anticipation and the Valuation of Delayed Consumption"*）建立了包含 **savoring（正向预期品味）** 与 **dread（负向预期恐惧）** 的跨期效用模型，证明对于具象、确定且令人期待的美好体验，适度延迟本身会贡献正向心理效用。
  - *边界与局限*：品味效用依赖“奖励具象可想象”与“等待可控/不过长”；若未来等待对象模糊（只是一张不知所云的通用券）或明显超出 AWT，品味立即坍塌为焦虑。

### 2.3 进度条视觉时间扭曲：Harrison et al. 的实证与严格生态边界
- **【实证事实】非线性填充速率（UIST 2007）**：**Harrison, Amento, Kuznetsov, & Bell (2007)**（*UIST '07*, *"Rethinking the Progress Bar"*）在严格固定总时长为 **5.5 秒**的进度条实验中发现：
  - **先慢后快的加速曲线（Power / Fast Power）**被主观评价为显著快于线性匀速条（尾段加速契合积极终值印象）；
  - **任何中段停顿或尾段减速（尤其是后期卡顿）都带来灾难性的慢感**。
- **【实证事实】视觉纹理增强（CHI 2010）**：**Harrison, Yeo, & Hudson (2010)**（*CHI '10*, *"Faster Progress Bars: Manipulating Perceived Duration with Visual Augmentations"*）进一步测试条内动画，发现**向填充反方向移动且逐渐减速的斜纹/肋条（barberpole / retrograde decelerating ribbing）**可将约 5 秒等待的主观时长缩短达 **11%**。
- **【关键生态效度警告】**：两项研究均在 **5–5.5 秒短程俘获式加载（Captive Wait）**中测得，绝不可盲目外推至 **8 分钟（480 秒）长周期冷却**！如果把 8 分钟墙钟做非线性加速（前 6 分钟几乎不动、最后 2 分钟狂飙），玩家切回页面几次就会识破失真并触发 Maister“不透明/被欺骗”惩罚。该机制的真实有效领地是**短时过程（0.5–5s 的补给货架刷新动画、多包充能冲刺、Ult 满格蓄力）**。

---

## 三、享乐适应、感官饱和与“战略性微中断”：挑战盲目 0 冷却连点

“零真空”不等于“零间隔狂点”。消费心理学过去二十年最反直觉的证据链表明：**放任用户以最高速度无停顿地消耗快乐，反而会加速毁掉快乐本身。**

### 3.1 消费速率盲区与享乐适应重置
- **【实证事实】速率不敏感导致的“本可避免的饱和”**：**Galak, Kruger, & Loewenstein (2013)**（*Journal of Consumer Research*, *"Slow Down! Insensitivity to Rate of Consumption Leads to Avoidable Satiation"*）在零食与电子游戏等享乐实验中揭示了一个惊人悖论：人们在自由控制消费速度时，普遍低估消费间隔对饱和（satiation）的缓冲作用，因而消费得**过快**；结果，**自主决定速度的参与者总愉悦度反而显著低于由外部强制放慢节奏的参与者**。
  - *边界与局限*：若外部限速显得生硬、缺乏正当理由或引起心理抗拒（reactance），强制减速本身会带来烦躁。因此高明的设计不是“强加硬卡顿”，而是通过**有吸引力的旁路微事件或韵律起伏**自然拉出消费间隔。
- **【实证事实】中断消费打断享乐适应**：**Nelson & Meyvis (2008)**（*Journal of Marketing Research*, *"Interrupted Consumption: Disrupting Adaptation to Hedonic Experiences"*）与 **Nelson, Meyvis, & Galak (2009)**（*Journal of Consumer Research*）证明，面对连续正向体验（听歌、按摩、看轻喜剧），人脑很快产生享乐适应导致边际愉悦衰减；**短暂的中断会打断并重置适应曲线，使中断后的续享更愉悦**——尽管消费者直觉上总是排斥中断。
  - *严格边界条件与反例*（Nelson, Meyvis, & Galak, 2009）：
    1. **效价反转铁律**：中断同样重置对**负向/挫败体验**的适应！如果玩家连续抽到重复 N/R 正处于“非酋烦躁态”，此时强行插播中断会让恢复后的体验**更加糟糕**；
    2. **沉浸破坏边界**：对于高度依赖叙事卷入（narrative transportation）或本身未发生适应的内容，生硬中断（如粗暴弹窗）会破坏连贯流并招致反感。

### 3.2 认知抗饱和：细粒度分类、破除多样性遗忘与 HAP 模型
- **【实证事实】细粒度分类显著减缓饱和**：**Redden (2008)**（*Journal of Consumer Research*, *"Reducing Satiation: The Role of Categorization Level"*）的“特异性效应（Specificity Effect）”表明，饱和不仅取决于物理重复，更取决于大脑如何**归类**消费事件：把连续吃糖归类为“又一颗软糖（粗粒度）”很快腻味，而按“樱桃味→青柠味→香橙味（细粒度子类别）”标记时，愉悦衰减速度大幅放缓，因为注意力被引导至每回合的**差异特征**。
- **【实证事实】多样性遗忘（Variety Amnesia）**：**Galak, Redden, & Kruger (2009)**（*Journal of Consumer Research*, *"Variety Amnesia: Recalling Past Variety Can Accelerate Recovery from Satiation"*）发现，只需提醒人们回想刚才已经体验过的多种不同选项，即可显著加速从饱和中恢复——但人脑存在“多样性遗忘”，**不会自发回想，必须由界面外部线索主动唤起**。
- **【实证事实】享乐适应预防（HAP）模型**：**Sheldon & Lyubomirsky (2012)**（*Personality and Social Psychology Bulletin*, *"The Challenge of Staying Happier: Testing the Hedonic Adaptation Prevention Model"*）通过 3 个月纵向研究验证，正向体验的衰退源自两条侵蚀通路——自下而上的情绪共振钝化，以及自上而下的**期望攀升**（如连出 SR 后便觉得 R/SR 毫无波澜）；对抗双通路的唯二杠杆是 **Variety（变化/变奏）** 与 **Appreciation（聚焦品味）**。
- **【实证事实】微休息恢复活力**：**Albulescu et al. (2022)**（*PLOS ONE*, *"Give me a break! A systematic review and meta-analysis on the efficacy of micro-breaks"*）对 ≤10 分钟微休息的系统综述与元分析证实，短暂微休息对**提升主观活力（vigor）与缓解疲劳（fatigue）**具有小而统计显著的正向效应，且在**低认知需求的重复性任务**中对持续表现的益处最显著——高频重复开包恰属典型的低认知重复操作。

---

## 四、微心流、峰值-终值定律、张力循环与百年术语纠偏

### 4.1 健康微心流 vs “机器域（Machine Zone）”的伦理分水岭
- **【实证事实】Macroflow、Microflow 与 GameFlow**：**Csikszentmihalyi (1975)**（*Beyond Boredom and Anxiety*）最初即区分了高挑战-高技能、带来自我成长的 **Macroflow（深度心流）**，与低挑战-低技能、维持日常心理平衡的 **Microflow（微心流**，如轻度涂鸦、节律性休闲操作）。**Sweetser & Wyeth (2005)**（*GameFlow*）将心流八要素转译为游戏评价框架（专注、挑战匹配、清晰目标、即时反馈、掌控感、沉浸）。
- **【实证事实与伦理警示】Dark Flow / Machine Zone**：人类学家 **Natasha Dow Schüll (2012)** 在 *Addiction by Design: Machine Gambling in Las Vegas* 中基于田野民族志提出 **“Machine Zone（机器域 / 暗黑心流）”**——现代高频老虎机通过剥离摩擦、加快节奏、压扁有意识决策，将用户拉入一种时间感消失、自我麻木的强迫性催眠态。它虽与心流共享“时间扭曲与忘我”的表面症状，但**彻底丧失主体自主性（agency）与离场后的充盈感**，令用户结束后感到空虚与懊恼。
- **【设计推演】**：OW Cards 作为主打“透明防疲劳与认知祛魅”的零氪研究应用，必须将“令人停不下来”严格锚定在 **主动微心流 + 轻策略决策（Microflow + Meaningful Choice）**，严防极速连点滑入麻木的 Machine Zone。

### 4.2 峰值-终值定律（Peak-End Rule）：大元分析的强支持与简单正向体验的复现警示
- **【实证事实】经典定律与大型元分析**：
  - **Kahneman, Fredrickson, Schreiber, & Redelmeier (1993)**（*Psychological Science*）首次证实回顾性评价高度由体验**峰值（Peak）**与**终值（End）**锚定，而对时长不敏感（Duration Neglect）。
  - **Alaybek et al. (2022)**（*Organizational Behavior and Human Decision Processes*，汇总 **174 个效应量（effect sizes）**）给出迄今最有力的定量元分析：Peak-End 对回顾性总结评价具有强劲效应量（**$r = 0.581$，95% CI $[0.487, 0.661]$**），显著超越起点、低谷、趋势与波动率，且持续时间（duration）的独立效应**接近于零**；但同时发现 **Peak-End 的预测力与整体体验均值（mean）旗鼓相当**。
  - **Gutwin, Rooke, Cockburn, Mandryk, & Lafreniere (2016)**（*CHI '16*, *"Peak-End Effects on Player Experience in Casual Games"*）直接在休闲游戏中操纵难度/挑战曲线，证实 Peak-End 对**挑战/难度回忆**具有强且显著的影响；而对**乐趣、愉悦与重玩偏好**的结果呈**混合态**（部分指标显著或呈同向趋势、部分未达统计显著，但从未出现反向违背）。
- **【复现危机与边界警示】**：
  - **Do, Rupert, & Wolford (2008)**（*Psychonomic Bulletin & Review*）曾报告在 DVD 与糖果赠与实验中“高价值物品后附赠低价值物品反而拉低满意度”；但 **Mah & Bernstein (2019)**（*Journal of Applied Research in Memory and Cognition*, *"No peak-end rule for simple positive experiences observed in children and adults"*）跨学龄前至老年多样本复现时**全面未能观察到该效应**。
  - **审慎推论**：Peak-End 在**多阶段、有情绪张力起伏的连续交互会话**中高度稳健（如一场 10 分钟的抽卡与选秀会话），而非简单静态赠品的魔法；且因均值预测力同样重要，绝不能用结尾粉饰糟糕的中段体验，但**必须消灭“以空包 + 全白卡灰屏惨淡收场”的负向终局**。

### 4.3 节奏张力与对比效价：音乐预期心理学（ITPRA 理论）的跨界启示
- **【实证事实】Huron (2006)** 在 ***Sweet Anticipation: Music and the Psychology of Expectation*** 提出 **ITPRA 五阶段预期模型**：
  - 事前的 **Imagination（想象预演）** 与 **Tension（临近事件前的生理紧绷唤醒）**；
  - 事后的 **Prediction（预测核验）**、**Reaction（毫秒级本能微惊）** 与 **Appraisal（慢速有意识评价）**。
- **核心机制——对比效价（Contrastive Valence）**：当揭晓前一瞬出现极短的悬念停顿或温和的预期偏离（如 `80–150ms` 音频骤降至 `-60dB` + 视觉微缩 `1.03→0.96`，或 18% 诚实“紫光裂变升格金/虹”），Reaction/Prediction 产生极短暂的生理紧绷/惊异，紧接着 Appraisal 确认安全且高价值收获，**一紧一松的反差大幅倍增最终愉悦振幅**。
- *边界*：对比效价高度依赖稀疏性与不可过度预测——若每次普通 R/SR 包都用强静默和假反转，预测系统很快适应，紧绷感变质为纯粹拖沓。

### 4.4 百年术语纠偏：是“奥夫相金娜效应”，不是“蔡格尼克效应”
- **【实证事实与复现纠偏】**：现有 `ARCHITECTURE_PLAN.md` §2.3 写作“多层蔡格尼克错相”。然而，**MacLeod (2020)**（*Memory & Cognition*, *"Zeigarnik and von Restorff"*）与 **Ghibellini & Meier (2025)**（*Humanities and Social Sciences Communications*, *"Interruption, recall and resumption: a meta-analysis of the Zeigarnik and Ovsiankina effects"*）的大规模元分析彻底厘清了这两个常被混用的柏林格式塔学派概念：
  - **Zeigarnik Effect（蔡格尼克，1927）**指未完成任务的**记忆回忆优势**——元分析证实**该效应缺乏普遍有效性，现代实验室汇总中无可靠记忆优势**；
  - **Ovsiankina Effect（奥夫相金娜，1928）**指未完成任务的**行为自发恢复倾向**——元分析证实其**高度稳健，当存在机会时个体约 66% 的概率会自发回去把被打断的任务做完**，且任务本身越具吸引力，恢复倾向越强。
- **【对 OW Cards 的直接修正意义】**：靠隐藏弹窗里一堆进度条去指望玩家“念念不忘记住它们”（Zeigarnik 假设）并不可靠；有效设计必须服从 **Ovsiankina 机制**——在主屏视野边缘保留 **1–2 个高吸引力、零切换摩擦、随手一点即可续上的未竟行动线索**（如 `85%` 蓄能的 Ult 按钮、差 1 张成型的王朝梦之队槽位）。

---

## 五、具身认知、微仪式、主体控制感与毫秒级延迟阈值

### 5.1 具身微仪式与触控心理所有权
- **【实证事实】Vohs, Wang, Gino, & Norton (2013)**（*Psychological Science*, *"Rituals Enhance Consumption"*）四项实验显示，在消费前执行简短、结构化、重复的微小仪式，可提高卷入度（involvement）、延迟满足后的期待感及最终愉悦/估值；**随机动作或仅旁观他人执行均无效**。**Hobson, Schroeder, Risen, Xygalatas, & Inzlicht (2018)**（*Personality and Social Psychology Review*, *"The Psychology of Rituals"*）将其整合为“自下而上（刻板、重复、身体动作）× 自上而下（象征意义）”的情绪与目标调节框架。
  - *复现与样本边界*：Vohs et al. (2013) 原实验多采用校园小样本（$N = 40\text{–}105$），学界后续以概念拓展为主而非大规模直复。在交互工程上更须警惕**“仪式疲劳拐点”**：高价值/初次体验时的结构化动作是仪式，但第 50 次被迫重复相同慢动作则退化为机械苦役（chore）。
- **【实证事实】直接触控提升心理所有权**：**Peck & Shu (2009)**（*Journal of Consumer Research*, *"The Effect of Mere Touch on Perceived Ownership"*）证实仅是物理触碰（甚至想象触碰）即可提升心理所有权与珍视感；**Brasel & Gips (2014)**（*Journal of Consumer Psychology*）将其推进到数字界面，证明**触屏直接划动/点击比鼠标/触控板间接操作显著诱发更强的心理所有权与禀赋效应**。这对移动端“手指划开实体箔袋 + 轻滑翻卡”提供了坚实实证背书。

### 5.2 意向绑定 / 因果时间绑定与 HCI 毫秒级延迟阈值
- **【实证事实】Haggard, Clark, & Kalogeras (2002)**（*Nature Neuroscience*, *"Voluntary action and conscious awareness"*）发现，当自主动作在 **250ms** 后触发感官结果，大脑主观上将动作向后拉、结果向前拉（时间压缩），该现象即 **Intentional Binding（意向绑定）**，被广泛用作主体控制感（Sense of Agency, SoA）的隐性指标（**Moore & Obhi, 2012**, *Consciousness and Cognition*；**Limerick, Coyle, & Moore, 2014**, *Frontiers in Human Neuroscience*，将其直接引入 HCI 交互设计）。当动作-结果间隔拉长至 **450ms–650ms** 时，绑定显著衰减（Haggard et al., 2002；**Ruess, Thomaschke, & Kiesel, 2017**）。
- **【学术争议与稳健工程底线】**：**Buehner (2012)** 提出该现象很大程度上源于大脑通用的**因果预测绑定（Causal Binding）**（即使非自主机械因果链也能诱发），**Gutzeit, Weller, Kürten, & Huestegge (2023)** 更指出经典范式存在程序混淆风险。但无论归因于“纯主观意志”还是“通用因果推断”，其 HCI 工程底线反而更加不可动摇：**动作与首个因果确认反馈的间隔必须严守 ≤250ms（连续直操 ≤100ms），才能让大脑牢牢锁住“是我撕开了它”的因果联结。**
- **【经典 HCI & Game Feel 时间阶梯整合表】**：

| 时间带宽 | 经典来源 | 人类知觉状态 | 对 OW Cards 微交互的精确映射 |
|---|---|---|---|
| **≤50–100 ms** | Miller (1968); Card et al. (1991); Nielsen (1993); Swink (2009) *Game Feel* | **瞬时直操连续区**（大脑视反馈为物理延伸，无感知延迟） | 箔袋撕口跟随手指位移、撕纸带通白噪实时调制、触屏震动/卡面微倾 |
| **100–250 ms** | Seow (2008) *Instantaneous (0.1–0.2s)*; Haggard et al. (2002) *250ms*; Swink (2009) *240ms 控制上限* | **强因果绑定 & 操控极限区**（超过 240ms 实时操控错觉瓦解） | 现有点击/空格撕包 `220ms`、破封气爆 `18ms`、翻卡起手响应均须死守此带 |
| **250–400 ms** | Doherty & Thadani (1982) **Doherty Threshold (400ms)** | **高心流参与阈值**（`<400ms` 维持用户-系统紧密对话） | 常规 N/R 翻卡完成（现 `220–340ms`）与单步微交互切换 |
| **500–1000 ms** | Seow (2008) *Immediate (0.5–1.0s)*; Nielsen (1993) *1.0s* | **思维不断裂但感知延迟区**（因果绑定明显减弱） | SR 蓄力揭晓（`680ms`）与极速态高光保护（`650–950ms`），须靠连续音效/粒子桥接因果链 |
| **1.0–5.0 s** | Seow (2008) *Continuous (2–5s)*; Harrison et al. (2007/2010) *5–5.5s* | **显性等待 / 戏剧演出区**（仅高价值事件配得上此时长） | SSR/UR 完整仪式（`1.15–1.65s`）与货架刷新/多包合成演出（**可应用 Harrison 加速曲线与反向条纹**），必须支持一键跳过 |
| **≥7–10 s** | Seow (2008) *Captive (7–10s+)*; Nielsen (1993) *10s* | **注意力流失临界区**（无强交互或进展感即触发弃用） | 15s 球探速判须以 3 题切分（每题 ~4–5s 保持 Continuous 节奏）；8 分钟补给绝不可做成 Captive 死等 |

### 5.3 控制错觉（伦理禁区）、IKEA 效应与“Juice 倒 U 型疲劳边界”
- **【实证事实】控制错觉与伦理边界**：**Langer (1975)**（*Journal of Personality and Social Psychology*, *"The Illusion of Control"*）揭示选择、主动操作、熟悉度等“技能线索”会让人们高估纯随机事件（彩票、掷骰）中的个人掌控力；**Ștefan & David (2013)**（*Journal of Applied Social Psychology*）元分析证实该效应稳健且达中大效应量（Cohen's **$d = 0.62$**，95% CI $[0.49, 0.75]$，但跨测量方式异质性高）。
  - *伦理划界*：商业抽卡常暗中利用控制错觉诱导玩家“画符玄学氪金”。OW Cards 零氪且坚守透明实验红线，**绝不可暗示拖拽角度、松手时机或点击节奏能改变真实掉率**。
- **【实证事实】IKEA 效应及其硬边界**：**Norton, Mochon, & Ariely (2012)**（*Journal of Consumer Psychology*, *"The IKEA Effect: When Labor Leads to Love"*）证实亲手投入轻量劳动会显著抬高个体对成果的主观估值，但存在一条**硬性前提——劳动必须导向“成功完成”**；若中途失败、被撤销或半途崩坏，溢价瞬间清零甚至转为挫败。
  - *直接检视基线*：现有 `6%–44%` 拖拽松手弹簧回弹区间过宽——若用户单手在手机上划了 40% 却被弹回“没撕开”，即为典型的“劳动未完成挫折”。
- **【实证事实】Juice（视听冗余修饰）并非越多越好**：
  - **Hicks, Gerling, Dickinson, & Vanden Abeele (2019)**（*CHI PLAY '19*, *"Juicy Game Design: Understanding the Impact of Visual Embellishments on Player Experience"*）证实视觉 Juice 稳定提升表面**视觉吸引力**，但对深层心理需求（自主感、沉浸、普适胜任感）的提升高度受限于品类语境，并非万能灵药；
  - **Kao (2020)**（*Entertainment Computing*, Vol. 34, 100359, *"The Effects of Juiciness in an Action RPG"*）测试了 None / Medium / High / Extreme 四档 Juice，发现显著的**“金发姑娘（Goldilocks）倒 U 型边界”**：中至高档提升乐趣与动机，但 **Extreme 过度修饰引发视觉杂乱、认知超载、审美疲劳，反而缩短游玩时长**。

---

## 六、发散性设计构想矩阵（围绕刷新时间、节奏呼吸、防腻味、手势仪式与单局收尾）

以下提出 **5 大方向、13 项可自由组合或拍板的设计构想**，均严格遵守“不暗改真实掉率、不做虚假近失、不破坏在线实验独立性”的底线。

### 方向 A：重构“刷新时间与冷却机制”——从“死盯 8 分钟钟表”到“有进展感的主动节拍”

| 构想编号与名称 | 核心机制推演 | 实证依据（Facts） | 设计推演亮点与边界风险（Extrapolation & Risks） |
|---|---|---|---|
| **A1. 隐钟显势 + 主动游玩减冷却（Active Cooldown Reduction）** | 平时在主台隐藏 `07:59` 精确读秒，改用 4 格能量液位/脉冲灯表示补给蓄能；玩家每完成 1 轮球探速判（`-90s`）、编排梦之队或阅读新卡考据（`-30s`），能量槽即刻前冲并给出进展反馈；仅在最后 `<45s` 或就绪瞬间显现短程加速脉冲。 | Block et al. (2010) 移出前瞻性计时；Antonides et al. (2002) 消除时钟负权重；Maister (1985) 变 Pre-process 为 In-process；Munichor & Rafaeli (2007) 进展感；Gable & Poole (2012) 趋近动机压缩时间；Harrison (2007/2010) 仅用于 `<5s` 终段冲刺。 | **亮点**：把被动等待转化为主动可控的趋近推进，顺带盘活图鉴与梦之队阅读。<br>**风险**：需在补给详情页保留真实时间说明以守透明度，且考据减冷却须设单轮上限防刷屏作弊。 |
| **A2. 阶梯弹性补给潮（Front-Loaded Regeneration Curve）** | 将固定等距 `8m × 4` 改为前置友好曲线（例：第 1 轮 `3m` → 第 2 轮 `6m` → 第 3 轮 `9m` → 第 4 轮 `12m`，总容量仍约 30 分钟蓄满 4 轮；或回归首次上线即赠“已蓄满的 1 轮热身货架”）。 | Pruyn & Smidts (1998) AWT 阈值管理；Loewenstein (1987) 短延迟正向品味效用；Galak et al. (2013) 后段温和拉长防过快饱和。 | **亮点**：解决新手刚空包时“要等 8 分钟”的初期流失悬崖，同时长期总供给节奏不膨胀。<br>**风险**：规则比固定 8 分钟略复杂，需清晰图标标明“下一档补给速率”，且需注意与 Exp 3 对照组基线的对齐。 |
| **A3. 下一班货架“预选品味窗”（Savoring Preview）** | 冷却尚未完成时，补给站提前揭晓下一轮 6 个主题包中的 2–3 个高价值轮廓（如“2024–26 OWCS 王朝包 / 韩国赛区包”），允许玩家提前点选“预约标记 1 个槽位”，倒计时完成即顺滑弹出领取。 | Loewenstein (1987) 具象化目标激发 Savoring 正向预期效用；Maister 定律 2（预选动作已进入 In-process）与定律 6（显性价值提升等待耐受）。 | **亮点**：给等待一个具体可想象的期待锚点，且“预约锁定”产生轻量 Ovsiankina 恢复拉力。<br>**风险**：不能伪造保底提升，仅真实预告下一批随机生成的货架主题。 |

### 方向 B：反直觉“防腻味与节奏呼吸”——用战略微中断和细粒度叙事对抗饱和

| 构想编号与名称 | 核心机制推演 | 实证依据（Facts） | 设计推演亮点与边界风险（Extrapolation & Risks） |
|---|---|---|---|
| **B1. 正向模态切换微呼吸（Adaptive Micro-Breath）** | 不靠硬性锁屏惩罚连点，而在玩家连续开包 `6–8` 包且**处于正向/中性出货后**，自然浮现一个 10–15 秒的轻切换微事件（如 Ult 选秀就绪、双卡趣味速判、或“把刚抽到的新卡一键派入 5v5 阵型”）；若玩家刚连续非酋（如连 4 包仅 N/R），绝不插入打断。 | Nelson & Meyvis (2008; 2009) 正向体验短暂中断重置享乐适应，负向状态中断反而加痛；Galak et al. (2013) 温和降速提升总愉悦；Albulescu et al. (2022) 微休息提升低认知任务活力。 | **亮点**：用“换脑子”代替“硬卡顿”，在零真空前提下精准重置感官饱和，同时严格避开负向打断雷区。<br>**风险**：所有微呼吸必须提供“稍后再看”单键跳过，保留自主权防心理抗拒。 |
| **B2. 细粒度卡片语义 + “多元光谱回放”破除多样性遗忘** | ① 彻底消灭粗粒度“重复 N 卡 +10 粉尘”单调提示，改为**细粒度标签**（如 `APEX S2 · 副坦 · 补给进度 +10%`）；② 每 10 包或 `SUMMARY` 底部嵌入一行轻量“本局多元光谱”（已跨 4 时代 / 5 赛区 / N 位英雄专精）。 | Redden (2008) 细粒度子类别显著减缓重复饱和；Galak, Redden, & Kruger (2009) 主动唤醒多样性记忆加速恢复；Sheldon & Lyubomirsky (2012) HAP 模型（Variety + Appreciation）。 | **亮点**：几乎零性能开销，却能从认知层极大延缓抽卡中后段的“怎么全是重复废卡”腻味感。<br>**风险**：细粒度标签须严控字数与层级（≤2 个高信息标签），避免小屏视觉拥挤。 |
| **B3. 波浪式 Juice 预算（Wave-Shaped Sensory Pacing）** | 即使在极速模式，也放弃全程拉满的均匀轰炸：对常规重复卡做**低饱和柔音 + 极简滑入**（腾出感官谷底），把 `80–150ms` 静默反差、全频和弦与视觉粒子预算集中倾斜给 `NEW` 卡、高稀有度与里程碑包。 | Kao (2020) Extreme Juice 导致过载疲劳并缩短时长；Hicks et al. (2019) Juice 仅增益表层吸引力；Huron (2006) 对比效价需要低谷衬托峰值。 | **亮点**：以退为进，既防听觉/视觉疲劳，又让真正的 SSR/UR 爆点在低噪基底上更震撼。<br>**风险**：需确保 N/R 基础态仍有干净清脆的 `<100ms` 触觉/音色反馈，不能显得“坏了或卡顿”。 |

### 方向 C：具身仪式、触控所有权与毫秒级因果绑定精调

| 构想编号与名称 | 核心机制推演 | 实证依据（Facts） | 设计推演亮点与边界风险（Extrapolation & Risks） |
|---|---|---|---|
| **C1. 双阶段因果解耦 + 防挫败复合撕裂阈值** | ① 触碰/按下 `<50ms` 立刻反馈箔纸形变与撕纸摩擦音，破封爆点死守 `≤220ms`；② **修正 `6%–44%` 弹簧回弹区间**：改为“位移 `≥30%` 或瞬时划速达标”即惯性顺滑撕开，仅 `<15%` 轻微误触才回弹；③ 稀有度长蓄力（`680–1650ms`）与破封分离为独立可跳过演出层。 | Haggard et al. (2002) / Moore & Obhi (2012) / Limerick et al. (2014) 250ms 因果绑定窗；Swink (2009) 50–100ms/240ms；Doherty & Thadani (1982) 400ms；Norton et al. (2012) IKEA 效应“必须成功完成”边界；Huron (2006) ITPRA。 | **亮点**：兼得移动端爽脆的“一划破封”掌控感与稀有卡的戏剧张力，消除单手划了 40% 被弹回的挫败。<br>**风险**：`15%–30%` 区间需经真机拇指测试微调，确保不误触滚动。 |
| **C2. 仪式—效率自适应渐变（Ritual-to-Flow Graduation）** | 将高仪式感聚焦于**高意义节点**（新人 3 包、精英包、Ult 3 选 1、触发软保底后的临门包）——提供手划拆封与指尖拂翻卡面；日常连开普通基础包或 `×5` 多开时，支持“一笔横向连切多包”的流畅效率姿态。 | Vohs et al. (2013) & Hobson et al. (2018) 仪式需结构意义而非机械苦役；Peck & Shu (2009) & Brasel & Gips (2014) 触控直接操作增强心理所有权。 | **亮点**：让普通包顺滑轻快、让珍贵包极具仪式分量，避免第 50 包还被强迫走冗长手续。<br>**风险**：多开一笔连切需与“品味/极速”开关保持清晰心智模型，不额外堆叠复杂模式。 |
| **C3. 诚实具身劳动通道（Ethical IKEA Channels）** | 绝不给撕包手势添加“玄学增率暗示”；把具身触控投入导流至**有真实策略效力的动作**——在 6 选 2 补给站里“指尖亲手抽出 2 袋实体箔包”落入库存、在 Ult 3 选 1 中将选中选手直接拖入卡组、在 5v5 梦之队中亲手换位点亮羁绊连线。 | Langer (1975) & Ștefan & David (2013) 警惕控制错觉伦理风险；Norton et al. (2012) 真实完成创造正向价值；Brasel & Gips (2014) 触控所有权。 | **亮点**：零欺骗地释放触控所有权与 IKEA 效应，让“收藏与配阵”本身具备手感魅力。<br>**风险**：拖拽动作必须同步提供单点/键盘无障碍等效操作，遵守 WCAG 底线。 |

### 方向 D：单局收尾（Peak-End）、奥夫相金娜钩子与反 Machine Zone 章节呼吸

| 构想编号与名称 | 核心机制推演 | 实证依据（Facts） | 设计推演亮点与边界风险（Extrapolation & Risks） |
|---|---|---|---|
| **D1. “黄金收官焦点”替代空包灰屏终局** | 当库存归零或用户点击「收下并返回」准备收手时，不以“0 包灰色按钮 + 最后三张重复 N 卡”定格，而是在主舞台温润展示**「本轮最佳高光卡（Peak Highlight）」**（本局最高 OVR/稀有 NEW 卡），并附一个确定性微小正向收尾按钮（如“加入梦之队”或“预览本轮战利品墙”）。 | Alaybek et al. (2022) Peak-End 元分析（$r=0.581$）；Gutwin et al. (2016, CHI) 休闲游戏挑战回忆呈强 Peak-End 效应、乐趣与重玩偏好呈同向但混合结果。（同时恪守 Mah & Bernstein 2019 边界：以真实过程峰值收束，而非伪造廉价赠品。） | **亮点**：彻底扭转“抽干后意兴阑珊”的离场记忆，把高光留作离场最后一眼。<br>**风险**：若本局极短（仅 1–2 包全白卡），则聚焦展示“粉尘/保底累计进展”而非尴尬硬吹白卡为高光。 |
| **D2. 主屏常驻“单点 Ovsiankina 轻钩子”** | 放弃“堆叠 5 个倒计时红点制造焦虑”的做法，在主台边缘仅温和浮现 **1 个当前距离最近、吸引力最高、一键可续的未竟小目标**（例：“Ult 终极选秀 `88%` — 1 轮速判即可 3 选 1 必 SR+”或“上海龙 2021 冠军羁绊 `4/5`”）。 | Ghibellini & Meier (2025) 元分析证实 Ovsiankina 恢复倾向（~66%）稳健而 Zeigarnik 记忆优势不稳；MacLeod (2020) 历史复核。 | **亮点**：精准替换文档原“蔡格尼克”误植，用低焦虑、高吸引力的“随手可续”拉动自然回访。<br>**风险**：每次仅展示 1 个最高优先级钩子，超过 2 个会分散注意并制造任务清单压迫感。 |
| **D3. “自然章节卡（Session Chapter Break）”防机器域** | 将现有生硬的“120 包冷静弹窗”前置演化为轻盈、有仪式感的**章节小结**（第 25 / 60 / 120 包自然呈现，可 1 秒继续）：用 3 行可视化展示“本章抽卡节拍、新卡多元光谱与当前保底/欧非位置”，让玩家在清醒中主动决定“开启下一章”还是“满意收手”。 | Schüll (2012) 对抗无意识催眠的 Machine Zone；Albulescu et al. (2022) 章节微休息恢复活力；Sackett et al. (2010) 强化积极元认知回味。 | **亮点**：把伦理防线做成极具审美的产品特色，完美呼应项目“透明防疲劳与认知祛魅”定位。<br>**风险**：第 25 包小结须在时间窗上与第 22 包“个人心理画像揭秘卡”合并或错开，避免连续弹窗疲劳。 |

---

## 七、对现有在线实验体系（Exp 1–4）的校验启示与延伸假设

在严守 `ARCHITECTURE_PLAN.md` §3 既定正交分层（`layer_sensory` / `layer_framing` / `layer_loop`）且绝不污染主实验的前提下，上述文献提供三条直接方法论增益：

1. **Exp 3 (`exp_zero_deadtime_loop`) 须防“伪胜利”——增加饱和斜率观测**：
   - 现有主因变量聚焦 `zero_pack_reached` 45 秒放弃率与 `active_duration_sec`。但依 **Galak et al. (2013)** 与 **Schüll (2012)**，如果 `C_full_zero_deadtime` 仅靠无限加速拉长了停留时间，却导致后段 `satisfaction_p15` 下滑、`skip_rate` 飙升或 `inter_pull_ms` 僵直化，这属于**饱和或机器域透支**而非健康心流。建议在现有白名单字段下（无需改表结构），离线分析时同步计算**“后 1/3 会话的 `inter_pull_ms` 漂移率 + `skip_rate` 爬坡斜率 + `ur_excitement`”**。
2. **Exp 1 (`exp_anticipation_cadence`) 与 Exp 4 (`exp_juice_fatigue`) 的精准理论锚点**：
   - Exp 1 本质检验的是 **Haggard 250ms 因果绑定窗 / Doherty 400ms 阈值** 与 **Huron (2006) ITPRA 对比效价** 之间的最优平衡点（`A_instant` 破坏对比效价、`C_dramatic` 跌出因果绑定窗，`B_sweetspot` 居中）。
   - Exp 4 本质检验的是 **Kao (2020) 倒 U 型 Juice 疲劳曲线** 与 **Nelson & Meyvis (2008) 正向微呼吸** 的联合保护效应。
3. **【候选 Phase 2 实验构想】Exp 5：`exp_refresh_perception`（`layer_loop` 顺次排期）**：
   - **分组**：`A_explicit_clock`（8 分钟显式秒表倒计时）vs `B_hidden_clock_active_cdr`（隐钟能量液位 + 速判/浏览主动减冷却 + 终段 `<45s` 进展提示），保持总预期免费包供给速率受控；
   - **核心检验**：直接验证 **Block, Hancock, & Zakay (2010)** 注意闸门模型与 **Antonides et al. (2002)** 时钟负面放大效应在 Web 收藏应用中的真实效应量（测空包留存、主动访问图鉴/速判比例、退出问卷主观等待烦躁度）。

---

## 八、参考文献核验索引（全量经外部检索核实）

### 1. 等待心理学、时间知觉与进度条
- **Maister, D. H. (1985).** The psychology of waiting lines. In J. A. Czepiel, M. R. Solomon, & C. F. Surprenant (Eds.), *The Service Encounter*. *(定性八大命题；跨场景权重依情境而异)*
- **Loewenstein, G. (1987).** Anticipation and the valuation of delayed consumption. *The Economic Journal*, 97(387), 666–684. *(正向 Savoring 需具象可预期目标与适度延迟)*
- **Block, R. A., & Zakay, D. (1997).** Prospective and retrospective duration judgments: A meta-analytic review. *Psychonomic Bulletin & Review*. *(及 Zakay & Block 注意力闸门模型 AGM)*
- **Pruyn, A., & Smidts, A. (1998).** Effects of waiting on the satisfaction with the service: Beyond objective time measures. *International Journal of Research in Marketing*.
- **Antonides, G., Verhoef, P. C., & van Aalst, M. (2002).** Consumer perception and evaluation of waiting time: A field experiment. *Journal of Consumer Psychology*. *(揭示显式预期时长放大每分钟负面评价权重)*
- **Droit-Volet, S., & Meck, W. H. (2007).** How emotions colour our perception of time. *Trends in Cognitive Sciences*.
- **Harrison, C., Amento, B., Kuznetsov, S., & Bell, R. (2007).** Rethinking the progress bar. *Proceedings of UIST '07*. *(严格基于 5.5s 短程测试)*
- **Munichor, N., & Rafaeli, A. (2007).** Numbers or apologies? Customer reactions to telephone waiting time fillers. *Journal of Applied Psychology*.
- **Block, R. A., Hancock, P. A., & Zakay, D. (2010).** How cognitive load affects duration judgments: A meta-analytic review. *Acta Psychologica*. *(117 项实验元分析)*
- **Harrison, C., Yeo, Z., & Hudson, S. E. (2010).** Faster progress bars: Manipulating perceived duration with visual augmentations. *Proceedings of CHI '10*. *(约 5s 短程测试；反向减速斜纹缩短主观感知 11%)*
- **Sackett, A. M., Meyvis, T., Nelson, L. D., Converse, B. A., & Sackett, A. L. (2010).** You're having fun when time flies: The hedonic consequences of subjective time progression. *Psychological Science*, 21(1), 111–117.
- **Gable, P. A., & Poole, B. D. (2012).** Time flies when you're having approach-motivated fun: Effects of motivational intensity on time perception. *Psychological Science*.

### 2. 享乐适应、饱和衰减与微休息
- **Nelson, L. D., & Meyvis, T. (2008).** Interrupted consumption: Disrupting adaptation to hedonic experiences. *Journal of Marketing Research*. *(边界：负向体验中断反加重不适)*
- **Redden, J. P. (2008).** Reducing satiation: The role of categorization level. *Journal of Consumer Research*.
- **Galak, J., Redden, J. P., & Kruger, J. (2009).** Variety amnesia: Recalling past variety can accelerate recovery from satiation. *Journal of Consumer Research*.
- **Nelson, L. D., Meyvis, T., & Galak, J. (2009).** Enhancing the television-viewing experience through commercial interruptions. *Journal of Consumer Research*. *(明确非适应内容与叙事沉浸破坏边界)*
- **Sheldon, K. M., & Lyubomirsky, S. (2012).** The challenge of staying happier: Testing the Hedonic Adaptation Prevention model. *Personality and Social Psychology Bulletin*.
- **Galak, J., Kruger, J., & Loewenstein, G. (2013).** Slow down! Insensitivity to rate of consumption leads to avoidable satiation. *Journal of Consumer Research*.
- **Albulescu, P., Macsinga, I., Rusu, A., Sulea, C., Bodnaru, A., & Tulbure, B. T. (2022).** "Give me a break!" A systematic review and meta-analysis on the efficacy of micro-breaks for increasing well-being and performance. *PLOS ONE*.

### 3. 心流、峰值-终值、预期张力与未完成任务恢复
- **Csikszentmihalyi, M. (1975).** *Beyond Boredom and Anxiety*. *(提出 Macroflow 与 Microflow)*
- **Kahneman, D., Fredrickson, B. L., Schreiber, C. A., & Redelmeier, D. A. (1993).** When more pain is preferred to less: Adding a better end. *Psychological Science*, 4(6), 401–405.
- **Sweetser, P., & Wyeth, P. (2005).** GameFlow: A model for evaluating player enjoyment in games. *Computers in Entertainment*.
- **Huron, D. (2006).** *Sweet Anticipation: Music and the Psychology of Expectation*. *(ITPRA 模型与 Contrastive Valence)*
- **Do, A. M., Rupert, A. V., & Wolford, G. (2008).** Evaluations of pleasurable experiences: The peak-end rule. *Psychonomic Bulletin & Review*, 15(1), 96–98. *(须与 Mah & Bernstein 2019 未复现结果并读)*
- **Schüll, N. D. (2012).** *Addiction by Design: Machine Gambling in Las Vegas*. *(Machine Zone / Dark Flow 伦理警示)*
- **Gutwin, C., Rooke, C., Cockburn, A., Mandryk, R. L., & Lafreniere, B. (2016).** Peak-end effects on player experience in casual games. *Proceedings of CHI '16*, 5608–5619.
- **Mah, E. Y., & Bernstein, D. M. (2019).** No peak-end rule for simple positive experiences observed in children and adults. *Journal of Applied Research in Memory and Cognition*, 8(3), 337–346. *(重要负复现证据)*
- **MacLeod, C. M. (2020).** Zeigarnik and von Restorff: The memory effects and the stories behind them. *Memory & Cognition*.
- **Alaybek, B., Dalal, R. S., et al. (2022).** All's well that ends (and peaks) well? A meta-analysis of the peak-end rule and duration neglect. *Organizational Behavior and Human Decision Processes*. *(174 个效应量，$r=0.581$，95% CI $[0.487, 0.661]$)*
- **Ghibellini, R., & Meier, B. (2025).** Interruption, recall and resumption: A meta-analysis of the Zeigarnik and Ovsiankina effects. *Humanities and Social Sciences Communications*. *(证实 Ovsiankina 行为恢复率 ~66% 稳健、Zeigarnik 记忆优势缺乏普遍性)*

### 4. 具身仪式、主体控制感、延迟阈值与 Game Feel / Juice
- **Miller, R. B. (1968).** Response time in man-computer conversational transactions. *Proceedings of AFIPS Fall Joint Computer Conference*.
- **Langer, E. J. (1975).** The illusion of control. *Journal of Personality and Social Psychology*.
- **Doherty, W. J., & Thadani, A. J. (1982).** The economic value of rapid response time. *IBM Technical Report / IBM Systems research*. *(400ms Doherty Threshold)*
- **Card, S. K., Robertson, G. G., & Mackinlay, J. D. (1991).** Xerox PARC response-time bands; **Nielsen, J. (1993).** *Usability Engineering*. *(共同锚定 0.1s / 1.0s / 10s 响应阈值)*
- **Haggard, P., Clark, S., & Kalogeras, J. (2002).** Voluntary action and conscious awareness. *Nature Neuroscience*. *(250ms 强绑定，450–650ms 衰减)*
- **Seow, S. C. (2008).** *Designing and Engineering Time: The Psychology of Time Perception in Software*. Addison-Wesley. *(四档容忍区)*
- **Peck, J., & Shu, S. B. (2009).** The effect of mere touch on perceived ownership. *Journal of Consumer Research*, 36(3), 434–447.
- **Swink, S. (2009).** *Game Feel: A Game Designer's Guide to Virtual Sensation*. *(50–100ms 连续感 / 240ms 控制崩塌上限)*
- **Buehner, M. J. (2012).** Understanding the past, predicting the future: Causation, not intentional action, is the root of temporal binding. *Psychological Science*, 23(12), 1490–1497. *(因果绑定替代解释)*
- **Moore, J. W., & Obhi, S. S. (2012).** Intentional binding and the sense of agency: A review. *Consciousness and Cognition*.
- **Norton, M. I., Mochon, D., & Ariely, D. (2012).** The IKEA effect: When labor leads to love. *Journal of Consumer Psychology*. *(硬边界：须成功完成)*
- **Ștefan, S., & David, D. (2013).** Recent developments in the experimental investigation of the illusion of control: A meta-analytic review. *Journal of Applied Social Psychology*. *($d=0.62$, 95% CI $[0.49, 0.75]$)*
- **Vohs, K. D., Wang, Y., Gino, F., & Norton, M. I. (2013).** Rituals enhance consumption. *Psychological Science*. *(校园小样本 $N=40\text{–}105$；需主动参与与结构意义)*
- **Brasel, S. A., & Gips, J. (2014).** Tablets, touchscreens, and touchpads: How varying touch interfaces trigger psychological ownership and endowment. *Journal of Consumer Psychology*, 24(2), 226–233.
- **Limerick, H., Coyle, D., & Moore, J. W. (2014).** The experience of agency in human-computer interactions: A review. *Frontiers in Human Neuroscience*.
- **Ruess, M., Thomaschke, R., & Kiesel, A. (2017).** The time course of intentional binding. *Attention, Perception, & Psychophysics*, 79(4), 1123–1131.
- **Hobson, N. M., Schroeder, J., Risen, J. L., Xygalatas, D., & Inzlicht, M. (2018).** The psychology of rituals: An integrative review and process-based framework. *Personality and Social Psychology Review*.
- **Hicks, K., Gerling, K., Dickinson, P., & Vanden Abeele, V. (2019).** Juicy game design: Understanding the impact of visual embellishments on player experience. *Proceedings of CHI PLAY '19*.
- **Kao, D. (2020).** The effects of juiciness in an action RPG. *Entertainment Computing*, 34, 100359. *(倒 U 型 Juice 疲劳边界)*
- **Gutzeit, J., Weller, L., Kürten, J., & Huestegge, L. (2023).** Intentional binding: Merely a procedural confound? *Journal of Experimental Psychology: Human Perception and Performance*, 49(6), 759–773. *(方法学程序混淆质疑)*
