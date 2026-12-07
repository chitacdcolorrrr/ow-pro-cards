# 强化调度、预期神经科学与不确定性心理学：OW Cards 方向一（交互机制与刷新节奏）第一性原理研究

> **研究定位**：仅聚焦**方向一（交互逻辑、游戏机制、节奏与刷新/等待调度）**，不涉及具体视觉样式或声学参数。全文严格区分 **`[实证事实]`**（经同行评审文献核验）、**`[争议/边界]`**（复现争议、调节变量或理论分歧）、**`[设计推演]`**（面向 OW Cards 的原创机制映射）与 **`[伦理边界]`**（零氪/零广告作品集与在线研究红线）。  
> **基线参照**：已对照 [`ARCHITECTURE_PLAN.md`](../../ARCHITECTURE_PLAN.md)（§2–3）现有 Phase 1 机制，全文聚焦**现有方案尚未触及或存在心理学盲区之处**，提出可落地、可实验检验的反直觉重设计提案（P1–P8）。

---

## Executive Summary（核心反直觉结论与基线盲区总览）

**五大反直觉核心判断（直接改写方向一交互与刷新设计）**：
1. **间隔定时刷新（FI/VI）比比率机制（VR）更容易制造“无视价值的机械习惯”**：常识误以为“变比率抽卡 = 失控成瘾，定时器冷却 = 健康克制”。但工具性条件反射研究（Dickinson et al., 1983; Perez & Dickinson, 2020）证实，**间隔调度（VI/RI）因削弱“行为频率—回报频率”的相关性（rate correlation），反而比比率调度（VR/RR）更快将行为推向对结果贬值不敏感的刺激—反应习惯（habit）**；固定间隔（FI，如每 8 分钟一轮补给）则诱发经典的“扇贝型看表冲动”（FI scalloping）。**保持目标导向能动性（goal-directed agency）的钥匙，是用“宽容离线银行 + 高相关性行为充能”替代短周期死钟**。
2. **“保底复位低谷”本质不是回顾性疲劳，而是前瞻性的“前比率停顿（Preratio Pause）”**：半个世纪的比率调度实证综述（Schlinger, Derenne & Baron, 2008）推翻了“强化后停顿（PRP）只由过去消耗引起”的教科书印象——停顿长度主要由**即将面对的下一轮比率门槛（upcoming ratio requirement）**所控制。结合 **Small-Area Hypothesis（Koo & Fishbach, 2012）**（进度 `<50%` 时关注“已完成”更有动力，`>50%` 时关注“还剩多少”更有动力），现有 `Exp 2` 在 `0/50` 复位瞬间向玩家展示静态倒数 `还差 50 张必 SSR` 等于亮出巨幅畏难提示，**理论上会主动放大复位流失**。
3. **信息本身就是多巴胺奖赏，且人们对好/坏消息的等待偏好完全不对称**：中脑多巴胺与外侧缰核不仅编码奖赏预测误差（RPE），还直接编码**非工具性提前信息（advance information）**的价值（Bromberg-Martin & Hikosaka, 2009, 2011）；但信息寻求存在强烈的**效价不对称**——面对正面结果，人们愿提前获知部分线索以拉长“品味（savoring）”窗口（Charpentier et al., 2018; Iigaya et al., 2016, 2020; Kobayashi et al., 2019）；面对负面/空包结果，拖延等待会激活疼痛相关脑区产生**煎熬（dread）**（Berns et al., 2006）。因此**开包节奏不该按统一线性的卡槽等待，而应“低稀有/重复极速消解 + 高稀有/NEW 属性级分步线索品味”**。
4. **“诚实悬念”需要贝叶斯渐进披露与“承诺约束”**：Ely, Frankel & Kamenica (2015) 证明，**悬念（suspense，下一期信念方差）**在凹效用下最优策略是**多步渐进释放线索**，而**惊喜（surprise，前后信念距离）**必须服从“沙马兰承诺困境（Shyamalan dilemma）”——反转必须保持客观稀缺否则理性玩家会折价。经贝叶斯验算，OW Cards 现有 18% 过载逆转在常驻卡中条件概率仅 `~5.66%`（仍保真），但**若在硬保底触发位演出则会丧失全部贝叶斯惊喜并显虚假**。
5. **零氪免费卡包并非“伦理真空”——无意间仍可能触发软性近失与软性 LDW**：即使移除了真实金钱损失，Xiao 等人的研究警示免费战利品箱若照搬赌场结构仍可能习惯化赌博认知脚本；Clark et al. (2009) 证明近失效应高度依赖**个人控制感（personal control）**催化——若未来加入“多包选一”却展示未选中卡包里的 UR，会瞬间制造标准近失；同样，重复 N/R 卡的自动粉尘若采用与 `NEW! SR` 趋同的庆祝反馈，则会构成轻度 **LDW（Losses Disguised as Wins，Dixon et al., 2010, 2015）**。

### 现有 Phase 1 基线（`ARCHITECTURE_PLAN.md` §2–3）盲区速览

| 现有基线机制 | 暴露的心理学盲区 | 核心理论依据 | 对应重设计提案 |
|---|---|---|---|
| 统一 3 卡包线性单步翻面 + 固定稀有度等待（`220–1650ms`） | 仅按单卡终态二元揭晓，错失多步信念方差（悬念）与属性级品味；且重复 N/R 仍占位拖沓 | Ely et al. (2015); Kobayashi et al. (2019); Berns et al. (2006) | **P1（效价不对称属性分步揭示）**、**P3（诚实包级贝叶斯线索）** |
| 18% 过载逆转（SR 紫光裂变为 SSR/UR）未区分是否硬保底 | 在 50/150 硬保底必出位播放“伪装 SR 升格”违背贝叶斯承诺，体验反显做作 | Ely, Frankel & Kamenica (2015) | **P3 护栏（硬保底位禁逆转）** |
| `Exp 2` 仅对比静态正数（`B_count_up`）vs 静态倒数（`C_countdown`），且聚焦 `35–49` 加速 | 忽略 `50%` 中点翻转与 `0/50` 复位瞬间的前比率停顿（静态倒数前半程反增流失） | Bonezzi et al. (2011); Koo & Fishbach (2012); Schlinger et al. (2008) | **P5（动态小区域框定 + 三重复位减震协议）** |
| 策略补给站固定 `8 分钟 +1 轮`（存 4–6 轮）+ 球探速判 0 冷却平摊回报 + 120 包弹窗 | 8 分钟短周期死钟诱发 FI 扇贝看表；无限平摊速判缺乏自然断点（breakpoint），且确定性回报偏“结果导向” | Ferster & Skinner (1957); Dickinson et al. (1983); Perez & Dickinson (2020); Hodos (1961); Shen et al. (2015) | **P4（速判保底确定+溢价不确定）**、**P6（长周期大银行×行为充能）**、**P7（软渐进比率自然停顿）** |
| 重复卡立即自动折算 `+10/+25 粉尘` + 22 包揭秘卡笼统“祛魅赌徒谬误” | 重复卡回收若带庆祝式提示易成软 LDW；且笼统称“连击皆错觉”忽略 Miller & Sanjurjo (2018) 反转及软保底真实非独立性 | Dixon et al. (2010, 2015); Clark et al. (2009); Ayton & Fischer (2004); Miller & Sanjurjo (2018) | **P8（拆解反馈去伪装 + 禁未选包剧透 + 三域随机性科普）** |

---

## 一、奖赏预测误差（RPE）、多巴胺纠偏与非工具性信息寻求

### 1.1 多巴胺 ≠ 快乐：诱因显著性与时序预测误差

- **`[实证事实]` Wanting 与 Liking 的神经解离**：大众科普常将多巴胺等同于“快乐激素”，这是行为设计中最常见的神经科学谬误。**Berridge & Robinson (2016)**（延续 Robinson & Berridge, 1993）系统论证，奖赏由两套可解离系统构成：**“喜欢（liking）”**（实际享乐愉悦）由阿片类与内源性大麻素介导的局部享乐热点（hedonic hotspots）负责，独立于多巴胺；中脑边缘多巴胺主要编码**“渴望 / 诱因显著性（wanting / incentive salience）”**——即驱动个体趋近线索、反复触发动作的动机拉引力。当产品一味堆叠高显著性触发线索却缺乏实质内容价值时，会制造出高 `wanting`、低 `liking` 的空转强迫感。
- **`[实证事实]` 时序差分奖赏预测误差（TD-RPE）与线索前移**：**Schultz, Dayan & Montague (1997)**（*Science*）表明，中脑多巴胺神经元的阶段性放电（phasic firing）并非简单响应奖赏本身，而是编码**奖赏预测误差（Reward Prediction Error, RPE）**——意外获得奖赏时爆发、预期奖赏落空时低于基线暂停；更重要的是，随着学习进行，多巴胺响应会**向最早能可靠预测结果的先导线索前移（temporal shift）**，届时最终奖赏送达本身不再引发显著 RPE。
- **`[争议/边界]` 不确定性爬坡信号之争**：**Fiorillo, Tobler & Schultz (2003)**（*Science*）发现，在预测线索与结果送达的延迟期内，除初始 phasic RPE 外，还存在一段缓慢上升的持续性多巴胺爬坡（sustained ramping），且在概率 $P=0.5$（不确定性最大）时达到峰值，据此提出多巴胺直接编码风险/不确定性。但 **Niv, Duff & Dayan (2005)**（*Behavioral and Brain Functions*）从计算建模提出尖锐反驳：由于多巴胺基线放电率极低（负向 RPE 在零点被截断），跨试次平均非平稳 TD 误差会**在数学上自动产生“爬坡假象”**。因此，设计界不应将“等待期持续爬坡”武断等同于“多巴胺单调分泌越多越爽”，而应将**可辨识的多阶段信息更新**视为稳定产生正向 RPE 的核心。

### 1.2 信息本身即奖赏：非工具性好奇心、品味（Savoring）与煎熬（Dread）

- **`[实证事实]` 提前信息的多巴胺与外侧缰核编码**：传统经济学认为信息只有在能改变决策时才有价值（工具性价值），但 **Bromberg-Martin & Hikosaka (2009)**（*Neuron*）证明，猕猴明确偏好提前获知即将到来水奖赏的大小（即便无法改变结果），且**编码物理奖赏的同一批中脑多巴胺神经元也编码提前信息的价值**；随后 **Bromberg-Martin & Hikosaka (2011)**（*Nature Neuroscience*）进一步发现，外侧缰核（lateral habenula）神经元专门编码**奖赏信息的预测误差（information prediction error, IPE）**。人类行为与脑电/计算研究同样证实，人类愿付出真实代价换取非工具性信息，且大脑对信息预测误差的编码机制与金钱 RPE 高度同源（**Bennett et al., 2016**, *PLOS Computational Biology*; **Brydevall et al., 2018**, *Scientific Reports*）。
- **`[实证事实]` 人类好奇心的三重异质动机**：**Gottlieb & Oudeyer (2018)**（*Nature Reviews Neuroscience*）区分了已知任务内的**信息采样（information sampling）**与开放式的**信息探索（information search）**，强调**学习进展（learning progress）**与非工具性不确定性偏好共同驱动主动探索。紧接着，**Kobayashi, Ravaioli, Baranès, Woodford & Gottlieb (2019)**（*Nature Human Behaviour*）实证揭示人类面对多属性概率奖赏时的好奇心并非单一维度，而是由三大独立动机以不同个体权重组合而成：
  1. **认知不确定性消解（cognitive value）**：单纯想知道真实状态；
  2. **工具性价值（instrumental value）**：用信息指导后续行动；
  3. **属性级预期效用（attribute-specific anticipatory utility / savoring）**：即便不影响总结果不确定性，人们也渴望提前知道奖赏的**单个特征属性**，只为提前“品味”这个好细节。
- **`[实证事实]` 效价不对称——品味（Savoring）vs. 煎熬（Dread）**：
  - **Charpentier, Bromberg-Martin & Sharot (2018)**（*PNAS*）证实人类信息寻求具有显著的**效价偏向（valence-dependent bias）**：面对潜在收益，人们强烈渴望提前知晓并由中脑边缘奖赏环路编码；面对潜在损失，人们反而倾向信息回避。
  - **Iigaya et al. (2016, *eLife*; 2020, *Science Advances*)** 建立计算与神经机制模型（耦合中脑多巴胺区、腹内侧前额叶 vmPFC 与海马体）证明：提前揭晓的正面信息通过产生正向 RPE，**“助推（boost）”了等待终态期间的持续性品味流（savoring stream）**，等待时间越长、提前获知好消息的主观效用越高。
  - 相反，**Berns et al. (2006)**（*Science*）用 fMRI 揭示了等待负面结果的**煎熬神经基础（neurobiology of dread）**：被迫等待厌恶刺激会持续激活脑岛与前扣带回等疼痛网络，导致大量被试宁愿立刻承受更强冲击也要“长痛不如短痛”。

### 1.3 基线诊断与方向一设计推演（提案 P1–P2）

- **对 `ARCHITECTURE_PLAN.md` §2.2–2.3 的诊断**：现有架构彻底修复了原站“首帧 XP 剧透”（极佳地避免了 Schultz 1997 的过早线索前移），但仍把每张卡的翻开当作**单次二元跃迁（卡背 → 全信息终态）**，且所有稀有度共用相同的线性逐卡流程，既浪费了《守望先锋》职业选手卡天然的多属性结构（时代 / 赛区 / 位置 / 招牌英雄 / 队伍 / OVR），又让低价值重复卡拖慢节奏引发轻微 dread。
- **`[设计推演]` 提案 P1：效价不对称揭示与属性级分步线索（Valence-Asymmetric & Attribute-Level Reveal）**
  - **低效价（重复 N/R 卡）“零煎熬极速坍缩”**：当一包内 3 张卡均为非 NEW 的 N/R 时，在撕开后直接折叠为紧凑同步翻面并瞬时静默入账（大幅压缩等待时长），消除 Berns (2006) 所揭示的负面等待损耗。
  - **高效价（NEW SR+ / 任意 SSR·UR）“三步属性级品味拆解”**（仅品味模式，支持一键跳过）：不直接亮出选手姓名，而是按 **① 纪元与赛区（如 `OWL · KR`）→ ② 位置与招牌英雄标签（如 `DAMAGE · Tracer / Sojourn`）→ ③ 选手 ID、战队几何徽标与 OVR** 三拍释放。直接命中 **Kobayashi et al. (2019)** 的属性级预期效用与 **Iigaya et al. (2016/2020)** 的品味助推流，将单纯“抽稀有度数值”转化为**守望先锋电竞史猜谜体验**。
- **`[设计推演]` 提案 P2：零掉率篡改的「球探预检 / 透视线索（Scout Peek）」交互**
  - 利用 **Bromberg-Martin & Hikosaka (2009)** “提前信息即奖赏”原理：在玩家持有卡包但尚未撕开前，提供**不改变任何概率**的可选微交互——例如每开满 3 包获赠 1 次「球探雷达扫描」充能，可对下一包未拆卡包使用，提前揭示 1 条真实局部信息（如「本包至少含 1 张未拥有新卡」或「本包最高 OVR 位于 85+ 档」）。它既不产生数值膨胀，又能让玩家在撕包前先享受一轮非工具性 IPE 与正向 savoring；不想拖节奏的玩家可直接忽略跳过。

---

## 二、不确定性的正向效用与贝叶斯悬念—惊喜架构

### 2.1 悬念与惊喜的形式化分化：为什么“渐进释放”打败“一锤定音”

- **`[实证事实]` 预期效用与信息缺口理论**：**Loewenstein (1987)**（*The Economic Journal*）提出形式化模型指出，人们不仅消费结果本身，还消费**等待期内的预期效用（savoring / dread）**，这解释了为何人们常愿为好体验主动推迟揭晓。随后 **Loewenstein (1994)**（*Psychological Bulletin*）提出**信息缺口理论（Information-Gap Theory）**：好奇心不是对“一无所知”的泛化探索，而是当个体**已拥有部分参考信息、清晰意识到“已知与未知之间的精确缺口”时**触发的认知剥夺感——完全零背景知识反而不会激发好奇。
- **`[实证事实]` 不确定性的情绪延展与挑逗效应**：
  - **Wilson, Centerbar, Kermer & Gilbert (2005)**（*JPSP*）发现**“愉悦悖论（pleasure paradox）”**：轻微的不确定性会阻止大脑过快完成对好事件的意义建构（sense-making）与享乐适应，从而**延长正面情绪持续时间**——且人们在事前普遍低估了这种收益。**Bar-Anan, Wilson & Gilbert (2009)**（*Emotion*）进一步证明，不确定感本身会直接**放大情绪反应的强度**（好事件更愉悦，坏事件也更强烈）。
  - **Ruan, Hsee & Lu (2018)**（*Journal of Marketing Research*）系统证实了**挑逗效应（The Teasing Effect）**：相比直接呈现完整信息，**先主动制造一个微小不确定性（teaser）再将其消解**，能显著提高受众的整体愉悦度。
- **`[实证事实]` 贝叶斯鞅框架下的悬念 vs. 惊喜**：**Ely, Frankel & Kamenica (2015)**（*Journal of Political Economy*）在理性贝叶斯受众假设下给出了迄今最严谨的数学区分：
  - **悬念（Suspense）**是**前瞻性**指标，取决于**下一期后验信念的方差**（对“下一刻可能发生什么剧变”的期待）；
  - **惊喜（Surprise）**是**回顾性**指标，取决于**本期信念与上期信念之间的距离**（刚刚发生了多出乎意料的逆转）；
  - **凹效用下的渐进揭示定理**：当受众对单期悬念/惊喜的效用函数 $u$ 为**凹函数（concave，边际效用递减）**时，把全部不确定性压在最后一瞬一次性揭晓是次优的；**分多期均匀计量释放线索（gradual revelation）**可最大化总预期悬念效用。
  - **沙马兰承诺困境（M. Night Shyamalan Dilemma）**：想制造高惊喜必须构造信念剧烈跳变的尖刺路径，但如果没有**承诺约束（commitment）**、设计者频繁制造假反转，理性贝叶斯受众会迅速更新先验并识破套路。因此**高惊喜路径必须在事前保持低概率的客观稀缺性**。

### 2.2 动机不确定性效应（MUE）与描述—经验鸿沟

- **`[实证事实]` 过程聚焦下的动机不确定性效应**：**Shen, Fishbach & Hsee (2015)**（*Journal of Consumer Research*）发现，在追求奖赏的过程中，不确定回报（如 50% 得 `$1` / 50% 得 `$2`，期望 `$1.50`）有时反而比确定且更高的回报（100% 得 `$2`）激发出更高的努力与资源投入（**Motivating-Uncertainty Effect**）。随后 **Shen, Hsee & Talloen (2019)**（*JCR*）拓展出**强化不确定性效应（Reinforcing-Uncertainty Effect）**：不确定激励还能显著促进**重复行为决策（repetition decisions）**。
- **`[争议/边界]` 严苛的触发边界与复现气候警示**：不能将 Shen et al. (2015, 2019) 庸俗化为“一切奖励随机化都更好”：
  1. **过程聚焦 vs. 结果聚焦翻转**：Shen et al. (2015) 明确证实，该效应**仅在个体聚焦于执行过程（process focus）时成立**；一旦切换为理性权衡收益的**结果聚焦（outcome focus）**（例如盯着精准掉率表或兑换价目表精算期望时），不确定性会立即触发风险厌恶并**降低动机**。
  2. **即时消解与窄边界**：Shen et al. (2019) 的重复促进效应要求不确定性**紧跟前一次重复动作之后立即消解**，偏离此条件或进入嘈杂真实环境时效果量易衰减，且消费者不确定性实验在整体行为科学复现气候下易受新奇效应随轮次消退的制约。
- **`[实证事实]` 描述—经验鸿沟（Description–Experience Gap）**：**Hertwig, Barron, Weber & Erev (2004)**（*Psychological Science*）与 **Hertwig & Erev (2009)**（*Trends in Cognitive Sciences*）揭示了一对深刻悖论：在**基于描述的决策**中（例如阅读 OW Cards 透明概率弹窗里的 `UR = 0.35%`），人脑按前景理论（Kahneman & Tversky, 1979）倾向**高估极小概率事件**；但在**基于经验的抽样决策**中（真正连续抽 25 包、75 张卡却一张 UR 没见），由于小样本偏差与近因效应，人脑会严重**低估罕见事件的真实概率**，进而主观怀疑系统“暗改/坏掉了”。

### 2.3 基线审计与方向一设计推演（提案 P3–P4）

- **对现有“18% 过载逆转”的贝叶斯承诺审计**：
  按 `ARCHITECTURE_PLAN.md` §2.2–2.3 的常驻基准概率（`SR = 10.5%`, `SSR = 3.15%`, `UR = 0.35%`，合 `SSR+UR = 3.5%`），若 18% 的真实 SSR/UR 先伪装为 SR 紫光再裂变升格，则经验丰富的贝叶斯玩家看到紫光时，其真实升格条件概率为：
  $$P(\text{SSR/UR} \mid \text{紫光蓄力}) = \frac{0.18 \times 0.035}{0.105 + 0.18 \times 0.035} = \frac{0.0063}{0.1113} \approx 5.66\%$$
  - **`[设计推演]` 结论**：`5.66%` 足够低，**通过了 Ely et al. (2015) 的沙马兰承诺检验**——既让玩家对每次紫光保留一丝微弱希望，又不至于把紫光信用打穿。**但存在一个隐蔽漏洞**：当该卡位于 `ssrPity = 50` 或 `urPity = 150` **硬保底必出位**时，玩家已知 $P(\text{SSR/UR})=1$，此时再演“假紫光升格”信念距离为 0、纯属画蛇添足。**硬规约：软/硬保底必然触发位（$P=1$）必须禁用过载逆转**。
- **`[设计推演]` 提案 P3：诚实「包级贝叶斯后验推理」（Bayesian Pack-Level Walk）**
  - 现有 3 卡包把 3 张卡当成 3 次孤立抽签；若不改动底层任何掉率，而在**撕开外箔后、翻卡前**对已诚实算出的 3 卡批次自动生成一个**真实的“整包封签摘要（Honest Pack Digest）”**——例如统计该包 3 张卡的总 OVR 区间或一项真实特征约束（仅展示客观统计事实，如「本包 3 卡均分 ≥ 81」或「含 1 位冠军纪元选手」），就会瞬间把 3 卡翻牌变成一条 **Ely et al. (2015) 贝叶斯鞅路径**：
    - 情境例：封签显示「本包最高 OVR ≥ 88」→ 卡 1 翻出 72 N（无事发生，但卡 2/3 的后验概率跃升！）→ 卡 2 翻出 76 R（玩家理性推断：**卡 3 必然 ≥ 88！**悬念方差与品味张力推至顶点！）→ 卡 3 展开属性分步揭示。
    - 兼顾 **Loewenstein (1994)** 信息缺口校准：即使对 OW 电竞史零了解的路人玩家，也能靠“封签约束 + 排除法”立刻读懂当前缺口，而不陷入“完全陌生选手名字带来的冷漠”。
- **`[设计推演]` 提案 P4：球探速判「保底确定 + 溢价不确定」双层激励 & 软保底实时概率透传**
  - **改造球探速判回报结构**：现有速判为完全确定性阶梯（`0/3 -> +1包`，`3/3 -> +2包 +35%充能 +40粉尘`）。依据 **Shen et al. (2015, 2019)** 的过程聚焦边界，保留 100% 确定性保底底线（防止惩罚失败与风险厌恶），将满分 `3/3` 的**额外溢价**改为即时消解的**透明“球探盲盒加成”**（例如明确标明 50% `+1 主题自选包` / 50% `+1 基础包 + 50% 终极充能`，且期望值 $\ge$ 原方案），仅在玩家沉浸于答题过程时触发即时惊喜。
  - **桥接描述—经验鸿沟**：针对 **Hertwig et al. (2004, 2009)**，在进入软保底区后（`ssrPity ≥ 35` 每抽 `+2.5%`；`urPity ≥ 100` 每抽 `+0.4%`），在开包台边缘轻量透传**当前单卡实时生效概率**（例如 `SSR 实时率：3.15% → 18.15%`），把纸面概率转化为每抽一次肉眼可见的经验性跃迁。

---

## 三、目标梯度、小区域假设、中段停滞与「保底复位低谷」化解

### 3.1 概念正名：Goal Gradient、Stuck in the Middle 与 Small-Area Hypothesis 的精确分工

- **`[实证事实]` 目标梯度及其纹状体多巴胺爬坡基础**：**Hull (1932)**（*Psychological Review*）提出**目标梯度假设（Goal-Gradient Hypothesis）**——越接近目标，努力与行动速率越快。神经科学提供了直接对应：**Howe, Tierney, Sandberg, Phillips & Graybiel (2013)**（*Nature*）发现大鼠奔向目标时，纹状体多巴胺水平呈持续性爬坡并随距目标近度与奖赏价值放大；**Kim, Malik, Mikhael et al. (2020)**（*Cell*）通过 VR 范式进一步统一了跨时间尺度模型，证明这种缓慢多巴胺爬坡并非与 RPE 割裂的纯状态价值，而是**对状态价值逐刻求导的连续 RPE 信号**。
- **`[实证事实]` 消费场景复现与“奖赏后复位崩溃”**：**Kivetz, Urminsky & Zheng (2006)**（*Journal of Marketing Research*）在咖啡集点卡与线上评分社区中复现了人类目标梯度加速，同时首次系统揭示了**奖赏后复位效应（Post-Reward Reset）**——一旦领到奖励，进度清零引发动机与频次断崖式回落，成为留存流失最高危窗口。
- **`[实证事实]` & `[争议/边界]` 赋予进度效应（Endowed Progress Effect）**：**Nunes & Drèze (2006)**（*JCR*）在洗车房实地实验中证明，一张“需集 10 格、开局预盖 2 格”的卡完成率显著高于“空白 8 格卡”（绝对努力完全相同）。但后续方法论与伦理批评指出两点硬约束：① 该效应难以纯粹剥离**损失厌恶**（舍不得浪费已得点数）；② **必须有透明、正当的赋予理由（reason why）**——若玩家察觉是“把 8 格偷偷改成 10 格再假装送 2 格”的虚假进度，不仅失效，还会引发强烈的暗黑模式反感。
- **`[实证事实]` 严格区分两篇常被混为一谈的核心论文**：
  1. **Bonezzi, Brendl & De Angelis (2011)**（*Psychological Science*, *"Stuck in the Middle: The Psychophysics of Goal Pursuit"*）：推翻了“动机从起点到终点单调递增”的简化认知，证明目标追求呈 **U 型曲线**——起点高、终点高、**中段（约 40%–60%）显著低迷**。机制源于**心理物理边际敏感度递减 + 参照点切换**：前期以“起点（已完成）”为参照，后期以“终点（还剩多少）”为参照，中段离两端都远导致单步推进的心理体感最小。**Touré-Tillery & Fishbach (2012)**（*Journal of Experimental Psychology: General*）补充发现，人们在中段不仅动力下滑，连行为规范与自我投入标准都会松懈。
  2. **Koo & Fishbach (2012)**（*Journal of Consumer Research*, *"The Small-Area Hypothesis: Effects of Progress Monitoring on Goal Adherence"*）：正式提出**小区域假设（Small-Area Hypothesis）**——每新增 1 步进度，放在**面积较小的那一半**中占比跃升更大，因此更能激发坚持度：
     - **进度 `< 50%` 时**：聚焦**已完成区（to-date）**更有效（从 `2/50` 到 `5/50` 视觉与心理倍增感强；若看“还剩 48 → 45”，几乎纹丝不动）；
     - **进度 `> 50%` 时**：聚焦**剩余区（to-go）**更有效（从“还差 10”到“还差 7”迫近感极强；若看 `40/50 → 43/50` 增幅反而不显眼）。

### 3.2 「强化后停顿」的半世纪反转：它本质是「前比率停顿（Preratio Pause）」

- **`[实证事实]` 从“向后归因”到“向前畏难”**：**Ferster & Skinner (1957)** 发现固定比率（FR）调度呈现典型的“停顿—冲刺（break-and-run）”模式，**Felton & Lyon (1966)**（*JEAB*）量化证明强化后停顿（PRP）时长随固定比率门槛（如 FR 25 → FR 150）增大而显著拉长。早期将其归因于“刚干完活的疲劳或饱足”，但 **Schlinger, Derenne & Baron (2008)**（*The Behavior Analyst*）回顾 50 年实证后给出关键修正：当机体能辨识下一轮所需比率时，**停顿时长主要由“即将面对的下一轮比率大小（upcoming ratio requirement）”所决定**，因此学界主张改称为**前比率停顿（preratio pause）**——本质上是对眼前漫长苦役的“前瞻性拖延”。

### 3.3 对现有 `Exp 2` 的硬伤诊断与方向一提案（提案 P5）

- **现有 `ARCHITECTURE_PLAN.md` §3.1 `Exp 2` 的理论盲区**：当前 `Exp 2` 将玩家静态分配至 `B_count_up`（全程 `X/50`）或 `C_countdown`（全程 `还差 Y 张`），并主要检验 `35–49` 区间提速与复位后 3 包流失。按 **Koo & Fishbach (2012)** 与 **Schlinger et al. (2008)** 交叉推导，这里藏着一个极其精彩的**理论翻转**：
  - 在 `35–49/50`（后半段），`C_countdown` 的确应该跑赢 `B_count_up`；
  - 但在复位后的 `0–24/50`（前半段），`C_countdown` 直白显示 `还差 50 张必 SSR`，相当于用巨型辨别刺激（$S^\Delta$）不断提醒玩家**极长的前比率门槛**，理论上反而会**恶化 `post_pity_churn_rate`（复位流失）与前半程拉速**！
- **`[设计推演]` 提案 P5：升级 `Exp 2` 验证交叉反转 + 三重诚实「复位减震协议（Reset Shock Absorbers）」**
  1. **实验分析与分组升级**：在保持 3-arm 统计效力的前提下（若 Phase 1 维持 `A_opaque / B_count_up / C_countdown`），**必须把主分析升级为 `arm × pity_half (<25 vs ≥25)` 交互项验证**，直接在线检验 Koo & Fishbach (2012) 的 50% 翻转假设；并可在 Phase 2（或替代静态倒数臂）测试 **`D_dynamic_small_area`（动态小区域框定）**——`1–24/50` 显示累计推进（`已积累 9 张 · 冲刺前半程`），跨过 25 张中点后自动切换为剩余倒数（`距必出 SSR 仅剩 22 张`）。
  2. **瓦解 Bonezzi et al. (2011) 中段停滞（`20–35/50` 荒漠区）**：不改动 SSR/UR 概率，在 50 张 SSR 轨道的 **25 张精确中点**与 150 张 UR 轨道的 **50 / 100 张节点**设置真实的**机制中继里程碑**（如第 25 张免费解锁 1 次“本轮赛区偏向筛选器”或触发小额粉尘/探查充能；第 35 张明确点亮“软保底启动线”），把一条 50 格长跑拆成两段 25 格短跑。
  3. **对冲 Schlinger et al. (2008) 前比率停顿的「复位减震三重奏」**：
     - **零归零悬崖的跨轨接力（Chained Cross-Phase Focus）**：当 `ssrPity` 刚归零的 0–3 包内，HUD 主进度槽自动折叠刚重置的 `0/50`，**接力聚焦当前剩余距离最短的相邻轨道**（例如 `终极选秀充能 84%`、`某王朝羁绊 4/5` 或 `距下一轮 6 选 2 补给仅余 1 次速判`），使玩家视觉上的 *upcoming ratio* 始终维持短距。
     - **诚实余温跃迁（Transparent Endowed Carryover）**：遵循 Nunes & Drèze (2006) 的**正当理由透明边界**——绝不虚抬总保底门槛，而是当玩家在同一次 3 卡包中于槽 1/2 提前出货 SSR 时，槽 3 已自然计入新一轮保底 `1/50`，若同时解锁新卡发现则诚实赠送 1 次“发现余温”（例如直接赋予下一轮 Ult 充能 `+20%` 的真实起点，页面明示来源为 `NEW! 发现奖励`）。

---

## 四、强化时间表家族深层比较、习惯化悖论与当代战利品箱实证边界

### 4.1 超越“斯金纳箱 VR”：强化时间表家族全景机制对照

| 调度类型 | 核心文献 | 经典行为特征 | 在 OW Cards 中的潜在映射 | 心理体验与风险评估 |
|---|---|---|---|---|
| **固定比率 (FR)** | Ferster & Skinner (1957); Felton & Lyon (1966) | “停顿—冲刺”（break-and-run），比率越大、前比率停顿越长 | 50 抽硬保底 SSR / 150 抽硬保底 UR | 公平感强、可预期，但归零瞬间触发剧烈 Preratio Pause |
| **变动比率 (VR)** | Ferster & Skinner (1957) | 高且平稳的响应率，极抗消退，几乎无明显停顿 | 单卡独立随机掉率（SSR 3.15% / UR 0.35%） | 核心开包刺激来源；无保底纯 VR 会导致极端方差挫败 |
| **固定间隔 (FI)** | Ferster & Skinner (1957) | **扇贝效应（scalloping）**：刚刷新后停滞，临近倒计时结束疯狂看表点击 | 现有补给站“每 8 分钟 +1 轮” | 短周期（8 min）易诱导看表焦虑与打断心流 |
| **变动间隔 (VI)** | Dickinson et al. (1983); Perez & Dickinson (2020) | 低而稳定的习惯化响应；**极易滑向无视结果的机械习惯** | （反面警示）随机时间空投箱/随机刷新倒计时 | **`[伦理警惕]`** 削弱行为-结果相关性，最易养成强迫刷屏习惯 |
| **渐进比率 (PR)** | **Hodos (1961)**, *Science* | 每次领奖后门槛递增，直至触及**断点（breakpoint）**自然停止 | **提案 P7**：同局速判阶梯递减/难度升级自然停顿 | 极佳的**防疲劳健康刹车**，提供有尊严的“见好就收”节点 |
| **链式 vs. 串联 (Chained vs. Tandem)** | **Gollub (1977)** | 相同总工作量下，**Chained** 每段带独特辨别刺激（条件强化物）串联，远胜无阶段标识的 Tandem | 开包 → Ult 充能 → Q 键终极选秀 → 羁绊达成 | 清晰阶段转换信号本身构成条件强化物，是化解长周期枯燥的关键 |
| **并行调度与匹配律 (Concurrent / Matching Law)** | **Herrnstein (1961)**, *JEAB* | 多个可选项并存时，玩家时间/点击分配比例**严格匹配各路径的相对强化率** | 开包台 vs 球探速判 vs 补给 6 选 2 vs 粉尘合成 | 决定经济平衡生死线：速判回报过高会反噬开包，过低则无人问津 |
| **行为动量 (Behavioral Momentum)** | **Nevin (1974, 1992)** | 响应率（速度）与抗干扰韧性（质量）分离；**高强化密度语境赋予行为更强“质量”** | 刚经历高光出货/连胜速判后的短时高韧性窗口 | 可用于保护短时摩擦（如引导去梦之队排阵），但也警示过度高密刺激会制造难停下的惯性 |

### 4.2 反直觉学习理论核心发现：为什么间隔调度（VI/RI）比比率调度（VR/RR）更快诱发机械习惯？

- **`[实证事实]` 行为—结果相关性（Rate Correlation）决定“目标导向 vs. 习惯”**：
  - **Dickinson, Nicholas & Adams (1983)**（*The Quarterly Journal of Experimental Psychology: Section B*）的经典奖赏贬值实验（reinforcer devaluation）证明：在**变动间隔（VI）**下训练的动物迅速形成**习惯（habit）**——即使事后将食物奖赏贬值，依然机械按键；相反，在**变动比率（VR）**下训练的动物能长久保持**目标导向控制（goal-directed action）**，一旦奖赏贬值即刻停止按键。
  - **Perez & Dickinson (2020)**（*Psychological Review*）用双系统计算模型给出了严密解释：目标导向系统依赖追踪时间窗内**“动作速率与结果速率的相关性（rate correlation）”**。在比率调度（VR/FR）下，“我多做一分，回报率就实打实多一分”（强正相关），大脑维持清醒的“我在为目的行动”；而在间隔调度（VI/RI）下，无论多努力点击，时间不到就不出货（弱相关性），行动—结果因果感坍塌，控制权迅速移交给**对价值盲目的刺激—反应习惯系统**。
- **`[设计推演]` 对游戏刷新/体力设计的颠覆性启示**：
  - 业内常盲目把“定时刷新（FI/VI）”当作“比无限抽更健康”的节流阀。但从 Perez & Dickinson (2020) 来看，**短周期定时器（如 8 分钟）或随机倒计时刷新其实在训练用户“按时间刺激条件反射式切回页面检查”的机械习惯**，既打碎单次完整体验，又削弱目标导向满足感。
  - 现有 `ARCHITECTURE_PLAN.md` §2.2 中为 6 选 2 补给站设置了**4–6 轮离线存量上限（bankable stacks）**，这在无意中是一条极佳的保护机制——它减弱了“过期作废”的紧迫感；但 **8 分钟单轮周期仍偏短**，易在 15–20 分钟单局内反复触发 FI 扇贝看表行为。

### 4.3 当代抽卡/战利品箱实证文献与「零氪作品集」的伦理辨析

- **`[实证事实]` 商业战利品箱与问题赌博的稳健关联**：
  - **Drummond & Sauer (2018)**（*Nature Human Behaviour*）通过结构剖析指出，商业视频游戏战利品箱在心理学结构上与赌博高度同源。
  - **Zendle & Cairns (2018, 2019)**（*PLOS ONE*）在大规模调查及独立复现中均发现，战利品箱真实货币支出与问题赌博严重度呈显著正相关。
  - **Brooks & Clark (2019)**（*Addictive Behaviors*）开发了**风险战利品箱量表（Risky Loot Box Index, RLI）**，并证明**赌博相关错误认知（gambling-related cognitions，如对运气/连击的错误信念）**在战利品箱使用与风险行为间起关键中介作用。
  - **Drummond, Sauer, Ferguson & Hall (2020)**（*PLOS ONE*）跨新西兰、澳大利亚、美国三国调查发现，战利品箱支出（尤其按可支配收入归一化后）与**心理痛苦（psychological distress）**显著相关。
  - **Garea, Drummond, Sauer, Hall & Williams (2021)**（*International Gambling Studies*）的里程碑元分析汇总多国实证：战利品箱支出与问题赌博症状的合并相关系数为 **$r = 0.26$**（剪补法 Trim-and-Fill 校正后达 **$r = 0.37$**），与过度游戏相关系数为 **$r = 0.25$**——属稳健、可复现、具潜在临床意义的中小至中等效应量。
- **`[争议/边界]` 跨文化调节、保底伦理双面性与零氪风险（Leon Y. Xiao 系列实证）**：
  - **概率披露合规与“泥沼（sludge）”**：**Xiao, Henderson & Newall (2023, *PLOS ONE*)** 审计英国畅销 iPhone 游戏发现，行业自律下概率披露合规率仅 **64.0%**，且仅 **1.3%** 在游戏内显著位置展示；其对中国法定强制披露体系的研究（**Xiao, Henderson, Yang & Newall, 2024**, *Behavioural Public Policy*）显示虽形式合规率极高（>95%），但商业厂商常以深层菜单“泥沼”削弱可读性。
  - **跨文化反例与保底双刃剑**：**Xiao, Fraser & Newall (2023, *Journal of Gambling Studies*, $N=879$ 中国玩家预注册调查)** **未能复现**西方研究中战利品箱支出与问题赌博之间的强正相关，提示**强制概率公开 + 普及的保底机制（pity timers）**可能实质性调节风险结构；但 Xiao 等人同时警示，**保底在伦理上具有深刻双面性**——它虽封顶了极端方差，在付费语境下却极易借助**沉没成本与目标梯度**诱导玩家“再氪几发凑保底”。
  - **`[伦理边界]` 零氪免费 ≠ 零心理风险**：Xiao 与模拟赌博（simulated gambling）研究团队一致指出，**非货币化/免费战利品箱**虽消除了直接财务损失，但若完整复制赌博机的随机仪式、声画伪装与近失脚本，仍可能使玩家（尤其是未成年人）**习惯化赌博认知模式与冲动循环**。这从学术上直接确立了 OW Cards 必须坚持“**公开实时概率 + 杜绝近失/LDW + 16 岁以下遥测保护 + 主动认知祛魅科普**”的不可退让底线。

### 4.4 对刷新机制与微循环调度的方向一提案（提案 P6–P7）

- **`[设计推演]` 提案 P6：「长周期大容积离线银行 × 高相关性行为充能」双通道刷新调度**
  - 彻底取代现有容易诱发 FI 扇贝看表的“每 8 分钟死钟”：
    1. **被动时间通道（抗习惯化保护）**：将自然回复拉长为**低打扰大容积银行**（例如每 **20 分钟**自动蓄满 1 轮 6 选 2 补给，初始容积 **6 轮**、最高 **8 轮**，离线上限覆盖约 2.5 小时），彻底消灭单局 15 分钟内“死盯倒计时读秒”的 FI 焦虑；
    2. **主动行为通道（维持目标导向相关性，Perez & Dickinson 2020）**：玩家每次完成有意义的目标导向行为——如调整 5v5 梦之队触发新化学反应、在图鉴里解锁/核验 1 组羁绊、或完成 1 轮球探速判——按**清晰可见的固定比例直接缩短当前补给进度条（例如每完成 1 次有效认知互动直减 5 分钟等效时间）**。既保留了离线回访的宽容感，又确保在线游玩时“投入与收获强正相关”，牢牢守住目标导向控制感！
- **`[设计推演]` 提案 P7：以「软渐进比率（Soft Progressive Ratio）」构建有尊严的自然停顿断点**
  - 现有方案在 0 冷却球探速判下平摊回报、直到单局连开 120 包才弹出说教式冷静提示——这在行为动量（Nevin 1974/1992）积累到极高时才强行刹停，体验突兀。
  - 引入 **Hodos (1961)** 渐进比率思想的温和变体：将球探速判划分为清晰的**单局阶梯场次**——
    - **第 1–3 轮（黄金球探期）**：0 门槛快速 3 题，高回报（按 P4 双层激励），快速完成“零真空补血”；
    - **第 4–6 轮（大师赛加压期）**：题型自动升级为更有思考深度的阵容/年份/数据推理（5 题制），单轮产出微调但附带独特“球探段位徽章”记录；
    - **第 7 轮起（自由练习期）**：清晰提示「本时段高额补给已满载，继续速判仍获基础包 + 练习记录，或前往梦之队/图鉴整理今日战利品」。
  - 同时按 **Herrnstein (1961) 匹配律**校核并发循环回报率：确保速判单位时间的“每分钟卡包产率”始终**温和低于**补给银行满载开包、且**略高于**枯坐等倒计时，既消除死等，又绝不沦为机械刷题矿场。

---

## 五、近失效应（Near-Miss）、伪装成赢的损失（LDW）与随机性认知的伦理分水岭

### 5.1 近失效应的神经劫持与「个人控制感」隐蔽陷阱

- **`[实证事实]` 近失的享乐—动机分裂与神经招募**：**Clark, Lawrence, Astley-Jones & Gray (2009)**（*Neuron*）通过 fMRI 证实，赌博中的近失（差一格中大奖）呈现诡异分裂：被试明确评价它**“令人不快”（低 liking）**，却同时报告**显著更强的继续玩下去的冲动（高 wanting）**；大脑成像显示近失异常激活了本应仅在真赢时放电的**腹侧纹状体与脑岛**奖赏环路。
- **`[实证事实]` 个人控制感（Personal Control）是近失效应的关键开关**：Clark et al. (2009) 揭示了一项极易被设计师忽视的决定性调节变量——**近失激发的动机飙升高度依赖“个人控制感”**（如由玩家手动选号或手动按键停轮，经吻侧前扣带回 rACC 调节）；当结果完全由机器自动产生而无玩家“选择/操控”动作时，近失效应显著钝化或消失！后续研究（**Clark et al., 2012**, *JGS*; **Clark et al., 2013**, *Journal of Behavioral Decision Making*）进一步表明，近失不仅抬高生理唤醒，还向强化学习系统发送了**错误的“假阳性进展信号”**，阻碍正常消退并喂养**控制错觉（illusion of control）**。
- **`[伦理边界]` 对 OW Cards 交互设计的暗礁警报**：即便 OW Cards 永不做老虎机“差 1 像素擦过 UR”的卷轴动画，但只要交互同时包含**强个人操控感**（例如将来若借鉴 *Pokémon TCG Pocket* 做“5 个未拆卡包旋转选 1 个”）**+ 事后向玩家展示“你没选的隔壁那个包里本来有 UR”**，就会立刻精确复现 **Clark et al. (2009)** 的近失劫持公式！相反，现有 **Ult 终极选秀（3 选 1）** 是先明牌亮出 3 张卡再让玩家基于梦之队/图鉴需求做真实策略抉择，属于**知情策略能动性（informed agency）**，零近失风险。

### 5.2 伪装成赢的损失（LDW）与反馈“去伪装”实证原则

- **`[实证事实]` LDW 的生理唤醒骗局**：在多线老虎机中，下注 75 分赢回 30 分（净亏 45 分）却播放与真赢一致的庆祝视听，被称为**伪装成赢的损失（Losses Disguised as Wins, LDWs）**。**Dixon, Harrigan, Sandhu, Collins & Fugelsang (2010)**（*Addiction*）证明，LDW 诱发的皮肤电导（SCR）生理唤醒与真赢无显著差异，远高于安静的普通输局，系统性高估玩家的胜率感知。**Dixon et al. (2014)**（*Addiction*）与 **Templeton et al. (2014)**（*JGS*）用强化后停顿（PRP）行为指标进一步证实，玩家在行为上将 LDW 误归类为小胜。**Barton et al. (2017)**（*JGS*）对 1991–2015 年 51 项研究的系统综述确认，近失与 LDW 共同构成电子博彩设备最核心的结构性认知扭曲机制。
- **`[实证事实]` 反馈去伪装（Unmasking）的解药**：**Dixon, Collins, Harrigan, Graydon & Fugelsang (2015)**（*JGS*）实验证明，只要剥离 LDW 上的庆祝性反馈、改用静音或清晰区分的诚实中性/负向反馈，就能有效**去伪装（unmask）**，将玩家的主观胜率认知校准回客观事实。
- **`[伦理边界]` 零氪收藏游戏中的“软 LDW（Disappointment Disguised as Gain）”盲区**：在 OW Cards 零氪语境下虽无货币亏损，但“满怀期待撕开 1 包却全是重复 N/R 卡”本质上是**收藏目标上的净空手（salvage pull）**。若交互把 `+10 / +25 自动粉尘` 做成跳动金币爆发、高亮弹出喜报等与 `NEW! SR/SSR` 共享同一语法的庆祝反馈，就构成了轻度软 LDW——它看似“给点安慰奖”，实则模糊了空包与真发现的认知边界，并加速机械点击麻木。

### 5.3 赌徒谬误与热手效应的现代反转：切忌科普过时结论

- **`[实证事实]` 领域分离与小数定律**：**Rabin (2002)**（*Quarterly Journal of Economics*）用“小数定律（Law of Small Numbers）”形式化解释为何人类总以为小样本必须迅速逼近总体均值。**Ayton & Fischer (2004)**（*Memory & Cognition*）发现人类对随机序列存在鲜明的**领域解离（domain dissociation）**：面对机械/无生命随机装置（转盘、抽卡机），人们倾向**赌徒谬误**（“连黑 10 把，下一把该出金了”）；面对人类竞技表现（篮球、电竞选手），人们则倾向**热手效应**（“连中三球手感发烫”）。
- **`[争议/边界]` 热手谬误的历史性数学反转**：传统心理学教材长期引用 **Gilovich, Vallone & Tversky (1985)**（*Cognitive Psychology*）断言“篮球热手纯属错觉”。但 **Miller & Sanjurjo (2018)**（*Econometrica*）震撼性地证明：在有限序列中筛选“连击之后的下一次表现”存在隐蔽的**有限样本连击选择偏差（streak selection bias）**，天然把独立随机序列的条件期望向下拉偏；修正该数学偏差并重算 Gilovich et al. (1985) 原数据后，**真实的热手效应实际上显著存在**！
- **`[设计推演]` 提案 P8：伦理四禁区 + 诚实反馈分层 + 研究生级「三域随机性揭秘卡」**
  1. **方向一 4 条硬伦理禁区**：
     - 禁做任何伪造的“差一点出 UR”视觉/交互近失；
     - 若引入“多包任选其一”仪式感，**严禁展示未选中卡包的虚拟内容**，并明示随机抽取仅在确认开启瞬间发生（斩断 Clark 2009 控制错觉 + 近失复合链）；
     - 重复 N/R 自动折算粉尘严格归入**「静音/哑光账本式诚实回收（Honest Salvage）」**层级，与「真实发现（NEW! / SR+）」的交互节奏、信息布局彻底分轨（遵循 Dixon et al. 2015 去伪装原则）；
     - 严禁对未满 16 岁用户记录遥测、严禁任何隐匿概率或暗改掉率。
  2. **升级第 22 包「个人心理画像揭秘卡」的认知科普精度**：OW Cards 天然横跨 **Ayton & Fischer (2004)** 的两个领域——主题是真实存在状态起伏的人类 OW 职业选手（符合 Miller & Sanjurjo 2018），底层引擎则是严格独立 RNG + 公开软保底。揭秘卡应当精准向玩家揭示三重区别，而非笼统贴“谬误”标签：
     - **0–34 抽常规独立区**：各抽严格独立，此时觉得“连非该出金”属于经典**赌徒谬误**；
     - **35–49 / 100–149 软保底区**：由于公开概率每抽线性递增，此时期待“越来越近”反而是**完全理性的贝叶斯更新**；
     - **实证欧非 Z 值与有限样本偏差**：展示玩家本局实际出货相对数学期望的 $Z$ 分数，并顺带一句彩蛋科普 Miller & Sanjurjo (2018) 对有限样本连击错觉的现代修正，把作品集的心理学专业度拉至研究生级别。

---

## 六、超越 Phase 1 基线的方向一提案全景汇总（P1–P8）与实验兼容核查

| 编号 | 提案名称 | 解决的现有基线盲区 | 核心理论依据 | 方向一具体机制要点（不含视听细化） | 与现有实验正交性 / 改造价值 |
|---|---|---|---|---|---|
| **P1** | **效价不对称揭示与属性级分步线索** | 单卡单步二元翻面浪费 OW 多属性悬念；全重复 N/R 拖沓生厌 | Kobayashi et al. (2019); Iigaya et al. (2016/2020); Berns et al. (2006); Charpentier et al. (2018) | 全重复 N/R 极速折叠入账；`NEW SR+` / `SSR·UR` 拆三拍线索（纪元·赛区 → 位置·招牌英雄 → 选手 ID·OVR），支持一键跳过 | 完美接入 Phase 2 `Exp 1`（对比二元揭晓 vs 属性分步品味）；不碰掉率 |
| **P2** | **零篡改「球探预检 / 透视」非工具性信息交互** | 撕包前缺乏信息预测误差（IPE）交互层次 | Bromberg-Martin & Hikosaka (2009, 2011); Bennett et al. (2016) | 每开 3 包获 1 次可选“雷达扫描”，对未拆包提前释放 1 条真实局部特征（零改概率），玩家可忽略跳过 | 独立于保底框定层，可用事件 `peek_used` 直接量化人类非工具性信息偏好强度 |
| **P3** | **诚实「包级贝叶斯封签」+ 硬保底禁逆转护栏** | 3 卡彼此孤立缺包级悬念；硬保底触发位演 18% 过载逆转显假 | Ely, Frankel & Kamenica (2015); Ruan, Hsee & Lu (2018); Loewenstein (1994) | 撕开外箔后显示 1 条真实整包统计约束（如 `最高 OVR ≥ 88`），让卡 1/2 排除自然拉升卡 3 后验；硬保底 $P=1$ 位强制禁用过载逆转 | 零改动掉率，可在 `pack_open_complete` 中记录 `pack_digest_shown` 与 `reversal_eligible` |
| **P4** | **球探速判「保底确定+溢价不确定」双层激励 + 软保底实时概率透传** | 速判回报偏结果计算；软保底期间玩家体感仍处“描述—经验鸿沟” | Shen et al. (2015, 2019); Hertwig et al. (2004, 2009) | 速判保底确定不缩水，`3/3` 满分附加即时消解的透明 50/50 盲盒加成；软保底区实时透传单卡当前生效概率 | 保持 `Exp 3` 2-arm 干净对比（不改变预期包产率，仅优化微循环内过程感） |
| **P5** | **`Exp 2` 升级（`arm × pity_half` / 动态小区域）+ 三重「复位减震协议」** | 静态倒数前半程放大前比率停顿；20–35 张中段停滞；复位瞬间归零悬崖 | Koo & Fishbach (2012); Bonezzi et al. (2011); Schlinger et al. (2008); Nunes & Drèze (2006) | ① Exp 2 主检验纳入 50% 翻转交互，候选加测 `<50%正数 / ≥50%倒数` 动态框定；② 25 张中点设真实中继节点；③ 复位后 0–3 包 HUD 跨轨接力聚焦最短相邻目标 + 透明发现余温 | **极高 ROI 实验升级**：直接检验 Small-Area 50% 翻转与 Preratio Pause，学术价值陡增 |
| **P6** | **「长周期大银行 × 目标导向行为充能」双通道刷新** | 8 分钟短周期 FI 死钟诱发看表焦虑与习惯化倾向 | Dickinson et al. (1983); Perez & Dickinson (2020); Ferster & Skinner (1957) | 被动银行改为长周期大容积（20 min/轮、存 6–8 轮）；梦之队配阵/图鉴羁绊/速判按透明比率直接削减冷却，维持强 Action–Outcome 相关性 | 需在 `Exp 3` 开跑前锁定基线参数，避免中途更改刷新参数污染对照组 |
| **P7** | **「软渐进比率（Soft PR）」自然停顿断点** | 0 冷却无限平摊速判缺乏自然收尾，只能靠 120 包弹窗硬拦 | Hodos (1961); Herrnstein (1961); Nevin (1974, 1992) | 速判分 1–3 轮黄金期 / 4–6 轮大师进阶期 / 7+ 自由练习期，回报按匹配律校核温和递减，自然引导转入梦之队与图鉴整理 | 显著改善单局健康节奏，可在 `session_checkpoint` 观测健康自然停顿比例 |
| **P8** | **伦理去伪装规范 + 禁未选包剧透 +「三域随机性」22 包揭秘卡** | 重复粉尘易成软 LDW；多选仪式误触近失陷阱；随机性科普过于粗糙 | Clark et al. (2009, 2013); Dixon et al. (2010, 2015); Barton et al. (2017); Xiao et al. (2023); Ayton & Fischer (2004); Miller & Sanjurjo (2018) | 重复粉尘采用安静账本式回收（彻底区别于真发现反馈）；任何多选仪式禁显未选项内容；22 包揭秘卡分清独立区赌徒谬误 / 软保底真实增率 / 有限样本偏差 | 零实验干扰，大幅拔高作品集伦理可信度与认知科学含金量 |

---

## 七、已核验学术文献索引（含复现状态与争议标注）

> 以下全部文献之作者、年份、期刊与核心结论均经联网检索核实；凡存在理论争议、复现条件约束或跨文化分歧者均在条目末显式注明。

### A. 奖赏预测误差、多巴胺与非工具性信息寻求
1. **Schultz, W., Dayan, P., & Montague, P. R. (1997).** *A neural substrate of prediction and reward.* **Science**, 275(5306), 1593–1599.
2. **Berridge, K. C., & Robinson, T. E. (2016).** *Liking, wanting, and the incentive-sensitization theory of addiction.* **American Psychologist**（延续 Robinson & Berridge, 1993 诱因显著性理论框架）.
3. **Fiorillo, C. D., Tobler, P. N., & Schultz, W. (2003).** *Discrete coding of reward probability and uncertainty by dopamine neurons.* **Science**, 299(5614), 1898–1902. *(争议标注：其延迟期爬坡信号被下条 Niv et al., 2005 指出可能是低基线截断下的跨试次平均 TD 误差假象。)*
4. **Niv, Y., Duff, M. O., & Dayan, P. (2005).** *Dopamine, uncertainty and TD learning.* **Behavioral and Brain Functions**.
5. **Bromberg-Martin, E. S., & Hikosaka, O. (2009).** *Midbrain dopamine neurons signal preference for advance information about upcoming rewards.* **Neuron**, 63(1), 119–126.
6. **Bromberg-Martin, E. S., & Hikosaka, O. (2011).** *Lateral habenula neurons signal errors in the prediction of reward information.* **Nature Neuroscience**.
7. **Bennett, D., Bode, S., Brydevall, M., Warren, H., & Murawski, C. (2016).** *Intrinsic valuation of information in decision making under uncertainty.* **PLOS Computational Biology**.
8. **Brydevall, M., Bennett, D., Murawski, C., & Bode, S. (2018).** *The neural encoding of information prediction errors during non-instrumental information seeking.* **Scientific Reports**.
9. **Gottlieb, J., & Oudeyer, P.-Y. (2018).** *Towards a neuroscience of active sampling and curiosity.* **Nature Reviews Neuroscience**, 19(12), 758–770.
10. **Kobayashi, K., Ravaioli, S., Baranès, A., Woodford, M., & Gottlieb, J. (2019).** *Diverse motives for human curiosity.* **Nature Human Behaviour**, 3(6), 587–595.
11. **Charpentier, C. J., Bromberg-Martin, E. S., & Sharot, T. (2018).** *Valuation of knowledge and ignorance in mesolimbic reward circuitry.* **PNAS**.
12. **Iigaya, K., Story, G. W., Kurth-Nelson, Z., Dolan, R. J., & Dayan, P. (2016).** *The modulation of savouring by prediction error and its effects on choice.* **eLife**.
13. **Iigaya, K., Hauser, T. U., Kurth-Nelson, Z., O'Doherty, J. P., Dayan, P., & Dolan, R. J. (2020).** *The value of what's to come: Neural mechanisms coupling prediction error and the utility of anticipation.* **Science Advances**.
14. **Berns, G. S., Chappelow, J., Cekic, M., Zink, C. F., Pagnoni, G., & Martin-Skurski, M. E. (2006).** *Neurobiological substrates of dread.* **Science**.

### B. 不确定性效用、悬念架构与描述—经验鸿沟
15. **Loewenstein, G. (1987).** *Anticipation and the valuation of delayed consumption.* **The Economic Journal**, 97(387), 666–684.
16. **Loewenstein, G. (1994).** *The psychology of curiosity: A review and reinterpretation.* **Psychological Bulletin**, 116(1), 75–98.
17. **Wilson, T. D., Centerbar, D. B., Kermer, D. A., & Gilbert, D. T. (2005).** *The pleasures of uncertainty: Prolonging positive moods in ways people do not anticipate.* **Journal of Personality and Social Psychology**, 88(1), 5–21.
18. **Bar-Anan, Y., Wilson, T. D., & Gilbert, D. T. (2009).** *The feeling of uncertainty intensifies affective reactions.* **Emotion**.
19. **Shen, L., Fishbach, A., & Hsee, C. K. (2015).** *The motivating-uncertainty effect: Uncertainty increases resource investment in the process of reward pursuit.* **Journal of Consumer Research**. *(边界与复现标注：强依赖过程聚焦；结果聚焦下立即反转；在真实商业噪音环境与长周期重复中易受新奇消退限制。)*
20. **Shen, L., Hsee, C. K., & Talloen, J. H. (2019).** *The fun and function of uncertainty: Uncertain incentives reinforce repetition decisions.* **Journal of Consumer Research**, 46(1), 69–81. *(边界标注：要求不确定性在首次重复后即时消解，边界较窄。)*
21. **Ruan, B., Hsee, C. K., & Lu, Z. Y. (2018).** *The teasing effect: An underappreciated benefit of creating and resolving an uncertainty.* **Journal of Marketing Research**, 55(4), 556–570.
22. **Ely, J., Frankel, A., & Kamenica, E. (2015).** *Suspense and surprise.* **Journal of Political Economy**.
23. **Kahneman, D., & Tversky, A. (1979).** *Prospect theory: An analysis of decision under risk.* **Econometrica**, 47(2), 263–291.
24. **Hertwig, R., Barron, G., Weber, E. U., & Erev, I. (2004).** *Decisions from experience and the effect of rare events in risky choice.* **Psychological Science**, 15(8), 534–539.
25. **Hertwig, R., & Erev, I. (2009).** *The description–experience gap in risky choice.* **Trends in Cognitive Sciences**, 13(12), 517–523.

### C. 目标梯度、中段停滞、小区域假设与前比率停顿
26. **Hull, C. L. (1932).** *The goal-gradient hypothesis and maze learning.* **Psychological Review**, 39(1), 25–43.
27. **Howe, M. W., Tierney, P. L., Sandberg, S. G., Phillips, P. E. M., & Graybiel, A. M. (2013).** *Prolonged dopamine signalling in striatum signals proximity and value of distant rewards.* **Nature**, 500(7464), 575–579.
28. **Kim, H. R., Malik, A. N., Mikhael, J. G., Bech, P., Tsutsui-Kimura, I., Sun, F., Zhang, Y., Li, Y., Watabe-Uchida, M., Gershman, S. J., & Uchida, N. (2020).** *A unified framework for dopamine signals across timescales.* **Cell**, 183(6), 1600–1616.e18. *(理论更新：将 Howe 等人发现的缓慢多巴胺爬坡统一解释为跨时间尺度的连续 RPE 计算。)*
29. **Kivetz, R., Urminsky, O., & Zheng, Y. (2006).** *The goal-gradient hypothesis resurrected: Purchase acceleration, illusionary goal progress, and customer retention.* **Journal of Marketing Research**, 43(1), 39–58.
30. **Nunes, J. C., & Drèze, X. (2006).** *The endowed progress effect: How artificial advancement increases effort.* **Journal of Consumer Research**. *(边界与伦理标注：效应量随情境波动，难以与损失厌恶完全剥离；缺乏正当透明理由的虚假进度会触发反感。)*
31. **Bonezzi, A., Brendl, C. M., & De Angelis, M. (2011).** *Stuck in the middle: The psychophysics of goal pursuit.* **Psychological Science**.
32. **Koo, M., & Fishbach, A. (2012).** *The small-area hypothesis: Effects of progress monitoring on goal adherence.* **Journal of Consumer Research**. *(边界标注：受目标承诺 vs. 目标进展心态调节。)*
33. **Touré-Tillery, M., & Fishbach, A. (2012).** *The end justifies the means, but only in the middle.* **Journal of Experimental Psychology: General**.
34. **Ferster, C. B., & Skinner, B. F. (1957).** *Schedules of Reinforcement.* Appleton-Century-Crofts.
35. **Felton, M., & Lyon, D. O. (1966).** *The post-reinforcement pause.* **Journal of the Experimental Analysis of Behavior**.
36. **Schlinger, H. D., Derenne, A., & Baron, A. (2008).** *What 50 years of research tell us about pausing under ratio schedules.* **The Behavior Analyst**.

### D. 强化调度家族、习惯化理论与当代战利品箱实证
37. **Hodos, W. (1961).** *Progressive ratio as a measure of reward strength.* **Science**.
38. **Herrnstein, R. J. (1961).** *Relative and absolute strength of response as a function of frequency of reinforcement.* **Journal of the Experimental Analysis of Behavior**.
39. **Gollub, L. R. (1977).** *Conditioned reinforcement: Schedule effects.* In W. K. Honig & J. E. R. Staddon (Eds.), **Handbook of Operant Behavior**.
40. **Nevin, J. A. (1974).** *Response strength in multiple schedules.* **Journal of the Experimental Analysis of Behavior**（及 Nevin, 1992 行为动量理论形式化）.
41. **Dickinson, A., Nicholas, D. J., & Adams, C. D. (1983).** *The effect of the instrumental training contingency on susceptibility to reinforcer devaluation.* **The Quarterly Journal of Experimental Psychology: Section B**, 35(1), 35–51.
42. **Perez, O. D., & Dickinson, A. (2020).** *A theory of actions and habits: The interaction of rate correlation and contiguity systems in free-operant behavior.* **Psychological Review**, 127(6), 945–971.
43. **Drummond, A., & Sauer, J. D. (2018).** *Video game loot boxes are psychologically akin to gambling.* **Nature Human Behaviour**.
44. **Zendle, D., & Cairns, P. (2018).** *Video game loot boxes are linked to problem gambling: Results of a large-scale survey.* **PLOS ONE**; **Zendle, D., & Cairns, P. (2019).** *Loot boxes are again linked to problem gambling: Results of a replication study.* **PLOS ONE**, DOI: `10.1371/journal.pone.0213194`.
45. **Brooks, G. A., & Clark, L. (2019).** *Associations between loot box use, problematic gaming and gambling, and gambling-related cognitions.* **Addictive Behaviors**.
46. **Drummond, A., Sauer, J. D., Ferguson, C. J., & Hall, L. C. (2020).** *The relationship between problem gambling, excessive gaming, psychological distress and spending on loot boxes in Aotearoa New Zealand, Australia, and the United States—A cross-national survey.* **PLOS ONE**.
47. **Garea, S. S., Drummond, A., Sauer, J. D., Hall, L. C., & Williams, M. N. (2021).** *Meta-analysis of the relationship between problem gambling, excessive gaming and loot box spending.* **International Gambling Studies**（合并效应量：问题赌博 $r=0.26$，Trim-and-Fill 校正 $r=0.37$；过度游戏 $r=0.25$）.
48. **Xiao, L. Y., Henderson, L. L., & Newall, P. W. S. (2023).** *What are the odds? Poor compliance with UK loot box probability disclosure industry self-regulation.* **PLOS ONE**（合规率 64.0%，游戏内显著展示仅 1.3%）; **Xiao, L. Y., Fraser, T. C., & Newall, P. W. S. (2023).** *Opening Pandora's loot box: Weak links between gambling and loot box expenditure in China, and player opinions on probability disclosures and pity-timers.* **Journal of Gambling Studies**（$N=879$ 预注册未复现强相关）; **Xiao, L. Y., Henderson, L. L., Yang, Y., & Newall, P. W. S. (2024).** *Gaming the system: Suboptimal compliance with loot box probability disclosure regulations in China.* **Behavioural Public Policy**.

### E. 近失效应、LDW 与随机性认知偏差
49. **Clark, L., Lawrence, A. J., Astley-Jones, F., & Gray, N. (2009).** *Gambling near-misses enhance motivation to gamble and recruit win-related brain circuitry.* **Neuron**.
50. **Clark, L., Crooks, B., Clarke, R., Aitken, M. R. F., & Dunn, B. D. (2012).** *Physiological responses to near-miss outcomes and personal control during simulated gambling.* **Journal of Gambling Studies**.
51. **Clark, L., Liu, R., McKavanagh, R., Garrett, A., Dunn, B. D., & Aitken, M. R. F. (2013).** *Learning and affect following near-miss outcomes in simulated gambling.* **Journal of Behavioral Decision Making**.
52. **Dixon, M. J., Harrigan, K. A., Sandhu, R., Collins, K., & Fugelsang, J. A. (2010).** *Losses disguised as wins in modern multi-line video slot machines.* **Addiction**.
53. **Dixon, M. J., Graydon, C., Harrigan, K. A., Wojtowicz, L., Siu, V., & Fugelsang, J. A. (2014).** *The allure of multi-line games in modern slot machines.* **Addiction**, 109(11), 1920–1928; **Templeton, J. A., Dixon, M. J., Harrigan, K. A., & Fugelsang, J. A. (2014).** *Upping the reinforcement rate by playing the maximum lines in multi-line slot machine play.* **Journal of Gambling Studies**, 31, 949–964.
54. **Dixon, M. J., Collins, K., Harrigan, K. A., Graydon, C., & Fugelsang, J. A. (2015).** *Using sound to unmask losses disguised as wins in multiline slot machines.* **Journal of Gambling Studies**, 31(1), 183–196, DOI: `10.1007/s10899-013-9411-8`.
55. **Barton, K. R. et al. (2017).** *The effect of losses disguised as wins and near misses in electronic gaming machines: A systematic review.* **Journal of Gambling Studies**（综述 1991–2015 共 51 项研究）.
56. **Gilovich, T., Vallone, R., & Tversky, A. (1985).** *The hot hand in basketball: On the misperception of random sequences.* **Cognitive Psychology** *(历史反转标注：见下条 Miller & Sanjurjo, 2018 有限样本连击选择偏差修正).*
57. **Rabin, M. (2002).** *Inference by believers in the law of small numbers.* **The Quarterly Journal of Economics**.
58. **Ayton, P., & Fischer, I. (2004).** *The hot hand fallacy and the gambler's fallacy: Two faces of subjective randomness?* **Memory & Cognition**.
59. **Miller, J. B., & Sanjurjo, A. (2018).** *Surprised by the hot hand fallacy? A truth in the law of small numbers.* **Econometrica**.
