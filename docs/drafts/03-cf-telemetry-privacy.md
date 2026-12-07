# 《守望先锋》全球职业选手抽卡模拟器 — Cloudflare 全栈边缘架构、匿名遥测与隐私合规设计文档（v1）

> **核心结论**：本架构沿用原站（`apex.8765.workers.dev`）的高性能纯静态交互优势（**Svelte 5 + Vite + Tailwind v4 + TypeScript**），升级为 **Cloudflare Workers with Static Assets 单仓一体化部署**（前端静态直出 0 Worker 配额消耗 + 轻量边缘 API `/api/v1/*`）。核心做出三项决定性架构升级：**（1）以 `packages/core` 单一数据源 + 双账本 FSM 状态机 + Valibot 严格存档校验从源头根治原站全部 6 P1 / 5 P2 工程缺陷，首屏压缩载荷由 ~460 KB 砍至 ≤135 KB（-70%+）**；**（2）采用「Batch-Packed D1 单主库」替代 Workers Analytics Engine 承载行为心理学实验遥测**——在 Cloudflare 2026 免费层实现 **~16,000+ 完整会话/日、永久留存、零采样失真、完整 SQLite 关系分析**；**（3）以浏览器级硬 CSP (`connect-src 'self'`) + 零 IP/零 Cookie/零指纹架构红线 + 内置「实时遥测透明面板（Live Telemetry Inspector）」**将隐私承诺从免责文案升级为可验证的作品集工程卖点。

---

## 一、Cloudflare 一体化打包与边缘架构（Frontend + Edge API）

### 1.1 技术栈选型与复刻升级理由

| 层级 | 选型（2026 推荐） | 相对原站升级点 | 为什么不选备选方案 |
|---|---|---|---|
| **前端框架** | **Svelte 5** (Runes `$state`/`$derived`/`$effect`) + **TypeScript (strict)** | 保持极小运行时（~20–30 KB br）与零 `{@html}` XSS 暴露面；补全严格类型与组件卸载清理契约 | 不引入 SvelteKit SSR：本项目为纯客户端零延迟开包体验，静态 SPA 可享 Cloudflare Static Assets 无限免费直出，不消耗 Worker 请求配额 |
| **构建与本地仿真** | **Vite 6 + Tailwind v4 + `@cloudflare/vite-plugin`** | 单仓库单 `wrangler.jsonc`，`vite dev` 直接在本地 `workerd` 中联调前端 HMR 与 D1 / Rate Limiting 绑定 | 取代手工双服务并行与 Pages 旧工作流（Cloudflare 官方已将新项目统一收敛至 Workers Static Assets） |
| **共享领域引擎** | **`packages/core`**（纯 TS，0 DOM / 0 平台依赖） | 抽卡概率、卡池过滤、保底、合成、存档 Schema、实验分桶与遥测白名单**前后端/CI 四端同源** | 彻底终结原站 UI 文案与底层逻辑各写一套导致的 Truth Drift |
| **边缘 API** | **Cloudflare Workers**（轻量路由：原生 `fetch` 或 `Hono` ~12 KB） | 新增极简第一方接口：`GET /api/v1/config`、`POST /api/v1/events`、`POST /api/v1/feedback` | 零外部服务器、冷启动 <5ms、与静态站点同源免 CORS 预检 |
| **实验存储与限流** | **Cloudflare D1**（主库）+ **Workers `ratelimits` Binding** | 免费层持久化实验数据 + 边缘无状态防刷 | 详见第三节与 Workers Analytics Engine / R2 深度对比 |

### 1.2 系统拓扑与请求分流图

```mermaid
flowchart LR
    U["用户浏览器 (Svelte 5 SPA + Web Audio + Canvas)"]

    subgraph CF["Cloudflare Global Edge (Single Worker Deployment)"]
        ZONE["Zone Edge: Always Use HTTPS + HSTS + 基础 DDoS"]
        ASSETS["Workers Static Assets 层 (免费无限流量 / 0 Worker 消耗)"]
        WORKER["Worker Script (src/worker.ts: 仅处理 /api/* 与未命中路径)"]
        RL["Workers ratelimits 绑定 (边缘内存瞬时计数, 不落盘)"]
        D1[("Cloudflare D1 (SQLite): batches / summaries / surveys")]
    end

    U -->|"1. 静态资源: /, /assets/*, /fonts/*, /data/*"| ZONE
    ZONE -->|"命中文件清单直接返回 (_headers 注入安全头)"| ASSETS
    U -->|"2. 深链刷新: /collection, /privacy 等"| ZONE
    ZONE -->|"未命中静态文件 → 回落 Worker"| WORKER
    WORKER -->|"路由在 SPA 白名单 + 导航请求 → 返回 index.html"| ASSETS
    WORKER -->|"非白名单路径 (/assets/old.js, /wp-login) → 真 404"| U
    U -->|"3. 遥测批量上报: POST /api/v1/events (sendBeacon/keepalive)"| ZONE
    ZONE -->|"run_worker_first: ['/api/*']"| WORKER
    WORKER -->|"Origin 校验 + 32KB 上限 + 白名单清洗"| RL
    RL -->|"通过 (单批 = 1 Row Written)"| D1
```

### 1.3 单仓库目录与 `wrangler.jsonc` / `public/_headers` 核心规约

```text
ow-card-sim/
├── packages/core/             # SSOT 纯 TS：规则引擎、FSM、Valibot Schema、实验分桶、遥测白名单
├── apps/web/
│   ├── public/
│   │   ├── _headers           # 静态资产缓存与全站安全响应头
│   │   ├── favicon.svg        # 补齐原站缺失 favicon
│   │   └── robots.txt         # 补齐原站缺失 robots.txt
│   ├── src/
│   │   ├── worker/            # Edge API + SPA 白名单回退 + 协议检查
│   │   └── client/            # Svelte 5 应用（首屏开包台同步，二级页/Canvas/全量卡库按需懒加载）
│   ├── vite.config.ts         # svelte() + tailwindcss() + cloudflare()
│   └── wrangler.jsonc         # 统一部署配置
└── scripts/                   # Liquipedia 离线构建、列式 JSON 压缩、10 万次蒙特卡洛 CI 门禁、D1 导出分析
```

**关键配置一：`wrangler.jsonc`（精准保护 Free Tier 配额的路由设计）**

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "ow-pro-cards",
  "main": "./src/worker/index.ts",
  "compatibility_date": "2026-06-01",
  "assets": {
    "binding": "ASSETS",
    // 关键取舍：不用 "single-page-application" 全局兜底，改用 "none"
    // 未命中静态文件时交由 Worker 做严格 SPA 白名单判定，缺失 /assets/*.js 返回真 404
    "not_found_handling": "none",
    // 关键护栏：仅 /api/* 强制先跑 Worker；严禁设为 true！
    // 否则所有静态资源均扣减 100k/日 Free 配额，超额后直接 429 拖垮全站
    "run_worker_first": ["/api/*"]
  },
  "d1_databases": [
    {
      "binding": "TELEMETRY_DB",
      "database_name": "ow-telemetry-prod",
      "database_id": "<replace-after-wrangler-d1-create>"
    }
  ],
  "ratelimits": [
    {
      "name": "EVENT_RL_SESSION",
      "namespace_id": "1001",
      "simple": { "limit": 15, "period": 60 }
    },
    {
      "name": "FEEDBACK_RL_SESSION",
      "namespace_id": "1002",
      "simple": { "limit": 3, "period": 60 }
    }
  ],
  "observability": {
    // 隐私护栏：关闭全量请求日志持久化，避免平台自动留存客户端元数据
    "enabled": false
  }
}
```

**关键配置二：静态路由缓存、HTTP→HTTPS 308 与安全响应头矩阵**

- **HTTP → HTTPS 308 强制升级**：
  - **推荐生产态（绑定 Custom Domain 至 Cloudflare Free Zone）**：在 Zone 开启 `Always Use HTTPS` + HSTS，在边缘完成升级，**0 Worker 消耗**；Worker 入口仅作兜底校验（`if (url.protocol === "http:") return Response.redirect(httpsUrl, 308)`，使用 **308** 而非 301 以保留 `POST /api/v1/events` 方法不降级为 GET）。
  - **`*.workers.dev` 过渡态说明**：`.dev` 顶级域已纳入主流浏览器 HSTS Preload 列表（浏览器自动升级 HTTPS）；若需对 `curl http://...` 亦强制跳转，可将 `run_worker_first` 临时扩展为 `["/", "/api/*"]`（精确匹配根路径 `/` 与 API，`/assets/*` 仍 100% 走静态免费层）。
- **严格 SPA 路由白名单（根治任意路径返回 `200 text/html`）**：
  - 仅当 `request.method === "GET"`、`Sec-Fetch-Mode === "navigate"`（或 `Accept` 含 `text/html`）且 `pathname` 匹配精确白名单 `^/(|collection|market|trophies|roster|privacy|lab)$` 时，由 Worker 返回 `env.ASSETS.fetch('/index.html')` 并附加 `Cache-Control: public, max-age=0, must-revalidate`。
  - 其余未命中静态清单的路径（如旧版本失效 `/assets/chunk-old.js`、`/api/foo`、扫描路径 `/.env`）一律返回 **真实 `404 Not Found`**（`Content-Type: text/plain; charset=utf-8`、`Cache-Control: no-store`），彻底消除发版后旧 chunk 返回 HTML 导致的 MIME 报错。
- **`public/_headers`（浏览器级锁死缓存与隐私红线）**：

```text
/assets/*
  Cache-Control: public, max-age=31536000, immutable
  X-Content-Type-Options: nosniff

/fonts/*
  Cache-Control: public, max-age=31536000, immutable
  X-Content-Type-Options: nosniff

/data/*
  Cache-Control: public, max-age=31536000, immutable
  X-Content-Type-Options: nosniff

/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=(), browsing-topics=()
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self'; worker-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

> **架构级隐私红线（CSP 自证）**：上述 `CSP` 将 `script-src`、`font-src`、`connect-src` 全部锁定为 `'self'`。即便未来误开启了 Cloudflare Web Analytics (`beacon.min.js`) 或误引 Google Fonts CDN，浏览器内核也会直接拦截并在 CI 端到端测试中立刻暴露——从技术上杜绝原站「声明零追踪却实发 RUM 埋点」的信任事故。

- **基础 SEO / 分享元信息**：`index.html` 补齐 `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`、`<meta name="description">`、Open Graph (`og:title` / `og:description` / `og:image` 静态预生成预览图) 与标准 `<meta name="viewport" content="width=device-width, initial-scale=1.0">`（**严禁 `user-scalable=no`**）。

### 1.4 性能与首屏预算架构（对比原站实测）

| 性能项 | 原站实测基线（`apex-critique.md`） | 新架构目标预算 | 核心工程手段 |
|---|---:|---:|---|
| **首屏关键 JS** | `281.7 KB` br（`1.35 MB` raw，含全库选手与二级页） | **≤ 75 KB br**（≤ 240 KB raw） | 首屏仅打包「核心引擎 + 卡包元数据 + 开包台 UI + 音频合成器」；二级 Tab、Canvas 分享、隐私面板全部路由/点击动态 `import()` |
| **首屏关键 CSS** | `22.5 KB` br（`115 KB` raw，含 27 死类 / 12 废弃帧） | **≤ 14 KB br** | Tailwind v4 按需扫描 + 剔除冗余自定义 CSS + CI 构建报告体积门禁 |
| **Web 字体载荷** | `155.4 KB` gz（`577 KB` Google Fonts 阻塞 CSS） | **≤ 35 KB woff2**（0 外部请求） | 彻底移除 Google Fonts 与 `Noto Serif SC`；自托管子集化 `Barlow Condensed` (600/700) + `JetBrains Mono` (500/700)（仅 ASCII/数字/标点），中文直出系统无衬线栈；`<link rel="preload">` + `font-display: swap` |
| **第三方埋点** | `beacon.min.js` + `cdn-cgi/rum` | **0 KB / 0 请求** | 关闭平台注入 + CSP 强锁 `'self'` |
| **首屏阻塞总载荷** | **~460 KB 压缩传输** | **≤ 125–135 KB 压缩传输（降幅 >70%）** | 全量卡库拆分为带内容哈希的 `/data/catalog-<hash>.json`，首屏渲染完成后在 `requestIdleCallback` 中静默拉取并存入浏览器 HTTP 不可变缓存 |
| **卡库 JSON 体积** | `778.9 KB` raw / `112 KB` br（重复键名对象数组） | **≤ 320 KB raw / ≤ 65 KB br** | **列式字典压缩格式（Columnar JSON）**：将战队/赛区/位置/英雄/赛季抽为字符串字典表 `dict`，每张卡以紧凑元组数组表示（详见 5.1），首屏仅需 ~12 KB 精编卡头信息或卡包定义 |
| **程序化 SVG 卡底内存** | 每卡 ~14 KB 永久驻留无上限 `Map`，全库 ~53 MB | **内存恒定 ≤ 2 MB** | 放弃为每张卡实时跑双八度噪声 + Marching Squares；改为 **24–32 套构建期预烘焙 SVG 底纹模板**（按 `hash(cardId) % 32` 复用 + CSS 变量注入主题色/箔面渐变），动态装饰纹理使用 **上限 120 条的 O(1) LRU Map** 并在离开图鉴时主动裁剪 |
| **大图鉴渲染与搜索** | 无虚拟滚动（每次硬塞 60 DOM）+ 无防抖遍历全库 | **恒定 ≤ 60 DOM + <5ms 筛选** | 固定卡片行高虚拟列表（`IntersectionObserver` + 上下缓冲区各 2 行）；搜索框 150ms debounce + 启动时预构建规范化小写检索串与按赛区/位置位掩码（Bitmask）索引 |
| **落盘与奖杯计算** | 每次点击同步 `JSON.stringify` ~158 KB + 全扫 186 组奖杯 | **主线程阻塞 < 2ms** | 500ms trailing debounce 异步批量落盘（`pagehide`/`visibilitychange` 同步 flush 防丢）；十连单次不可变合并写入；事件驱动增量奖杯脏检查（仅评估受本次事件影响的子集） |
| **运行时卫生** | `ResizeObserver` 循环报错 / `AudioContext` 未捕获异常 | **0 控制台报错** | `ResizeObserver` 回调统一套 `requestAnimationFrame`；`AudioContext` 惰性创建并全链路 `try/catch` 静默降级为无声模式 |

---

## 二、客户端核心工程护栏（根治 Apex Critique 全部缺陷）

### 2.1 Apex Critique 架构/跨层缺陷闭环追踪表

| 原站缺陷（来源：`apex-critique.md`） | 严重度 | 本架构根治手段（所属模块） |
|---|---|---|
| 隐私承诺与实发 `cdn-cgi/rum` + Google Fonts 冲突 | P1 | 移除全部外部脚本/字体 + `CSP connect-src/font-src 'self'` 浏览器硬锁 + Live Telemetry Inspector（§1.3, §4） |
| 撕包嵌套定时器无清理 + 未锁底栏导致切页劫持 | P0/P1 | 确定性 FSM + `AbortController` 统一托管 timer/rAF/Web Audio 卸载即中止（§2.3） |
| 十连首帧右上角 XP 剧透 + 无跳过/总览 | P0 | 双账本模型（`CommittedState` 防丢卡 vs `PresentedState` 逐卡递增 XP）+ `skipAll()`（§2.3） |
| `region-sa` 幽灵 UR、跨包保底狙击、文案与配方漂移、双修筛选漏人 | P0/P1 | `packages/core` SSOT 单一数据源 + CI 10 万次蒙特卡洛与不变量门禁（§2.2） |
| 明文 HTTP `200 OK`、无安全头、缺失 favicon/robots/OG | P1/P2 | Zone Always Use HTTPS / Worker 308 + `_headers` 全套安全头 + 静态元信息补齐（§1.3） |
| 哈希资源 `max-age=0` + 缺失路径全返 `200 HTML` | P1 | `/assets/*` 1 年 `immutable` + `not_found_handling: "none"` 白名单回退 + 真 404（§1.3） |
| 剪贴板假成功 + `localStorage` 异常静默吞错 | P1 | `await clipboard` 失败降级 `<textarea>` + 文件下载；`StorageAdapter` 异常弹持久化警示条（§2.4） |
| 存档导入无校验致市场/首页白屏崩溃 | P1 | Valibot Schema + 白名单 ID 过滤 + 时间戳上限钳制 + 版本迁移管道 + UI 兜底（§2.4） |
| 首屏 ~460 KB 阻塞 + 无限 SVG Map + 同步全量落盘/扫奖杯 | P1/P2 | 动态 `import()` + 自托管字体 + 列式 JSON + 预烘焙底纹 LRU + 虚拟列表 + 增量奖杯（§1.4） |

### 2.2 单一数据源（SSOT）规则引擎：`packages/core`

将全部领域逻辑收敛于零依赖纯函数库 `packages/core`，前端 UI、Worker 校验与 CI 测试全部只引用它：

```text
packages/core/src/
├── catalog.ts       # 列式 JSON 解压器、O(1) cardById / packById 索引
├── filter.ts        # 唯一筛选谓词 matchesCriteria(card, filter) —— 图鉴、卡池、奖杯共用
├── odds.ts          # resolveEffectiveOdds(packDef, pool, pityState, level)：
│                    #   1. 动态检测池内实际存在的稀有度集合 R_present
│                    #   2. 若某稀有度卡数 == 0，强制权重 = 0 并按比例重分配，同时置 canAccumulatePity[r] = false
│                    #   3. 直接输出给「概率公示弹窗」与「卡包背面标签」渲染（禁止前端手写文案）
├── packEngine.ts    # 纯函数 drawPack(rng, state, packId, count) → { nextCommitted, revealBatch, dirtyTopics }
├── economy.ts       # 统一合成/拆解配方表（标题文案如「10 合 1」由 recipe.cost 直接插值生成，永不漂移）
├── trophyEngine.ts  # 依赖图增量校验：dirtyTopics ∈ {'collection','pack_open','craft','roster','share'}
├── saveSchema.ts    # Valibot 严格校验 + 版本迁移 + 白名单消毒器
├── experiment.ts    # 无状态 FNV-1a 确定性正交分层分桶引擎
└── telemetry.ts     # 事件白名单类型定义、字段脱敏与载荷体积检查
```

**CI 构建期不变量门禁（`pnpm verify:invariants`，每次 `build` 前必过）**：
1. 遍历所有 `packId`：若 `pool.countByRarity(r) === 0`，断言 `effectiveOdds[r] === 0` 且 `pityAccrual[r] === false`；
2. 遍历所有奖杯与羁绊引用的 `cardId` / `teamId` / `packId`：断言 100% 存在于 `catalog` 零断链；
3. 遍历所有合成配方：断言每档合成期望价值单调递增且 UR 重复卡具备合法回收通道；
4. 自动执行 100,000 次无状态抽卡蒙特卡洛检验：校验各稀有度有效出率落在实际误差带（±3σ）内，且无任何成就被隐藏规则反向锁死。

### 2.3 确定性有限状态机（FSM）开包管线与双账本模型

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> TEARING: 拖拽/点击/回车开始撕包 (navLocked = true)
    TEARING --> IDLE: 拖拽未达阈值松手回弹 (navLocked = false)
    TEARING --> ANTICIPATING: 撕裂完成 → 原子落盘 CommittedState (PresentedState 维持旧快照)
    ANTICIPATING --> REVEALING: 蓄力结束 (fastMode 缩减时长)
    REVEALING --> REVEALING: 翻开第 i 张 → PresentedState += card[i].deltaXp
    REVEALING --> SUMMARY: 全部翻完 或 触发 skipAll() → PresentedState = CommittedState
    SUMMARY --> IDLE: 点击「收下并返回」 (navLocked = false)
    SUMMARY --> TEARING: 点击「立即再开一包」 (库存 >= 1)
```

**关键工程契约**：
1. **双账本彻底解耦防丢卡与防剧透**：
   - `CommittedState`：在进入 `ANTICIPATING` 瞬间一次性完成 RNG 抽取、库存扣减、图鉴合并、保底推进与增量奖杯计算，并排入防抖持久化队列（`pagehide` 强刷）。即便玩家此时强关浏览器，已抽到的卡 100% 落盘不丢。
   - `PresentedState`：驱动顶栏经验条、等级、`NEW!` 角标与奖杯弹窗。初始等于结算前快照；在 `REVEALING` 中每翻开第 `i` 张卡（无论是自动翻面还是高稀有度手动点翻），只累加 `card[i].deltaXp` 并播放对应音效；点击「全部跳过」立即将 `PresentedState` 原子对齐至 `CommittedState` 并直达十卡高亮总览网格 `SUMMARY`。
2. **`EffectController` 生命周期护栏（彻底杜绝跨页劫持与幽灵音效）**：
   - 所有开包相关定时器、动画帧与 Web Audio 节点均禁止直接调用全局 `setTimeout` / `osc.start()`，必须经当前会话的 `EffectController` 注册：
     ```ts
     class EffectController {
       private ac = new AbortController();
       private timers = new Set<number>();
       private audioNodes = new Set<AudioNode>();
       schedule(fn: () => void, ms: number) { /* signal.aborted 时忽略，触发后自移除 */ }
       trackAudio(node: AudioNode) { /* 记录以便销毁时 stop/disconnect */ }
       dispose() {
         this.ac.abort();
         this.timers.forEach(clearTimeout);
         this.timers.clear();
         this.audioNodes.forEach((n) => { try { (n as AudioScheduledSourceNode).stop?.(); n.disconnect(); } catch {} });
         this.audioNodes.clear();
       }
     }
     ```
   - `TEARING` 与 `ANTICIPATING` 期间，`fsm.isNavLocked === true` 禁用底部主导航切换；若组件因任何异常/路由变化触发 `onDestroy`，强制调用 `effects.dispose()` 并将 `PresentedState` 静默同步为 `CommittedState`——**永不可能出现切到图鉴 2.5s 后爆音效并被强行拉回开包页**。

### 2.4 严格 Schema 校验的存档导入/导出与存储容错

1. **存档信封与四步消毒管道（`saveSchema.ts`）**：
   - 使用轻量 **Valibot**（~1.5 KB gzip，显著轻于 Zod ~14 KB）做结构校验，外加领域白名单消毒器 `sanitizeSave(raw, catalog)`：
     - **版本迁移**：支持 `schemaVersion: 1 → N` 确定性纯函数迁移，不识别的高版本号拒绝导入并给出明确提示（绝不覆盖现有存档）；
     - **数值护栏**：`level` 为 `[1, 9999]` 有限整数、`xp >= 0`、保底计数钳制在 `[0, hardPityMax]`、拒绝 `NaN`/`Infinity`；
     - **白名单过滤**：`collection` 中不在 `catalog.cardById` 的未知卡 ID、`inventory`/`marketShelf` 中不在 `catalog.packById` 的未知 `packId` 一律静默剔除并向用户报告「已自动忽略 N 条失效条目」，彻底根治原站导入 `BOGUS_PACK` 致市场白屏崩溃；`selectedPack` 失效自动回退默认基础包；
     - **反未来时间戳钳制**：所有补给/刷新时间戳强制钳制至 `Math.min(ts, Date.now() + 60_000)`，防止篡改未来时间导致补给永久锁死；
     - **导入前原子校验**：先在内存中完成完整解析、迁移、消毒，全部通过且用户确认后才替换运行态并写入存储。
2. **剪贴板与 `localStorage` 真实状态反馈**：
   - **导出**：先检查 `window.isSecureContext && navigator.clipboard?.writeText`，严格 `try { await navigator.clipboard.writeText(code); toast('已复制到剪贴板'); } catch { openManualCopyFallback(code); }`。失败或无权限时绝不播报假成功，直接展开全选 `<textarea readonly>` +「下载 `.json` 备份文件」按钮。
   - **存储异常降级**：`StorageAdapter` 包装全部 `localStorage` 读写。若遇隐私无痕模式/配额满抛 `QuotaExceededError` / `SecurityError`，自动切换内存态继续运行，同时在页面顶部显示可关闭但状态常驻的警示条：「当前浏览器限制本地存储，刷新页面将丢失进度，请及时导出存档」。

---

## 三、匿名心理学实验遥测架构（First-Party Privacy-First Telemetry）

### 3.1 Cloudflare 2026 免费额度核验基线

> 以下限额依据 Cloudflare 官方开发者文档（2026 年核实）整理，作为全部容量测算硬依据：

| Cloudflare 产品 | Workers Free ($0/月) 免费额度 | 关键硬约束与付费阶梯 ($5/月 Workers Paid 起) |
|---|---|---|
| **Workers Static Assets** | **无限次免费静态请求 / 0 带宽费**（最多 20,000 文件/版本，单文件 ≤ 25 MiB） | 命中静态资产不计入 Worker 调用；但 `run_worker_first` 命中的路径会扣减 Worker 配额且超额返 `429` |
| **Workers 运行时** | **100,000 请求 / 日**，10ms CPU / 请求，128 MB RAM | Paid 含 1,000 万次/月，超出 $0.30/百万次；日配额 UTC 00:00 重置 |
| **Cloudflare D1 (SQLite)** | **100,000 行写 / 日**、**5,000,000 行读 / 日**、5 GB 总容量（单库上限 **500 MB**，最多 10 库） | **关键特性**：单行写入不按字节计费（1 KB 与 100 KB 均计 **1 行写**；单行最大 2 MB、单 SQL 最大 100 KB），但每张表额外二级索引会增加内部写行数；Paid 含 5,000 万行写/月、单库 10 GB |
| **Workers Analytics Engine** | **100,000 数据点写 / 日**、**10,000 读查询 / 日**（单请求最多 250 点，20 blobs + 20 doubles + 1 index） | **仅留存 90 天**；启用自适应 ABR 采样（需用 `_sample_interval` 还原估算）；**不支持 SQL `JOIN` / `UPDATE` / `DELETE`**；无原生 CSV 出口 |
| **Cloudflare R2** | **10 GB 存储 / 月**、100 万次 Class A（写/列）/ 月、1,000 万次 Class B（读）/ 月、**0 流出费** | 仅限 Standard 存储类；单对象 Key 同名写入上限 1 次/秒 |
| **Workers KV** | 100,000 读 / 日、**仅 1,000 写 / 日**、1 GB 存储 | 写入额度极低且最终一致，**不适合**做遥测写入库（仅适合极低频读多写少的配置，甚至不如代码常量 + Edge Cache） |
| **Workers `ratelimits` Binding** | **免费包含于 Workers Free**，无额外调用费 | 支持 `10s` 或 `60s` 固定窗口；各边缘节点本地最终一致计数，适合轻量防刷 |

### 3.2 遥测存储方案深度对比与明确选型

| 评估维度 | **方案 A（推荐）：Batch-Packed D1 单主库** | 方案 B：Workers Analytics Engine | 方案 C：R2 批量 JSONL 对象归档 |
|---|---|---|---|
| **实验数据精确性** | **100% 精确无损**（零采样失真，适合生存分析、Mann-Whitney U、重复测量方差分析） | **有风险**：ABR 采样在长周期或细分实验组下引入 `_sample_interval` 估计方差 | 100% 精确无损，但查询极不便 |
| **留存周期** | **永久留存**（作品集答辩/面试半年后仍可复现原始数据） | **90 天自动销毁**（硬伤：实验结束后必须另写导出任务否则丢数据） | 永久留存 |
| **日承载上限（Free $0）** | 1 批（≤30 事件）= 1 行写 → 单会话约 6 行写 → **~16,000 完整会话/日（~150 万事件/日）** | 1 事件 = 1 数据点 → 单会话 90 事件 → **~1,100 会话/日**（容量反而低 14 倍！） | 100 万次 Put/月 ≈ 3.3 万批/日，需按会话聚合防碎片 |
| **分析查询与清洗** | 完整 SQLite（`JOIN`、CTE、窗口函数 `LAG/LEAD`、`DELETE` 剔除内测脏数据） | 无 `JOIN`（无法关联会话、事件与问卷）、无法 `DELETE` 脏测试数据 | 无内置 SQL，必须全量下载后本地解析 |
| **作品集导出体验** | 一条 `wrangler d1 export` + 30 行 Python/DuckDB 生成 CSV/Parquet | 需调 HTTP SQL API 分页拼 NDJSON 并手工还原权重 | 需遍历数千个小 JSONL 文件合并 |
| **结论** | **首选唯一主库（95% 场景一步到位）** | 仅可选作非关键运维 QPS 监控旁路，不作实验主库 | 仅作为当 D1 逼近 500 MB 上限（约 15–25 万会话）时的按月冷归档出口 |

> **为什么放弃 D1「一事件一行」而采用「Batch-Packed D1」？**
> 经核实 Cloudflare D1 计费/限额按「行」而非按字节统计（单行上限 2 MB，且二级索引会放大写行数）。我们将客户端每批（最多 30 条事件，总计 ≤ 24 KB 压缩 JSON）以**单行写入无二级索引的 `telemetry_batches` 表**（仅 `INTEGER PRIMARY KEY AUTOINCREMENT`），辅以 1 条 `session_summaries` UPSERT：单次会话仅消耗 **~5–6 行写**，将免费层日承载从 ~1,100 会话提升至 **~16,000 会话**，同时保留 `json_each()` 原生展开与完整关系查询能力。

### 3.3 端到端低成本批量上报链路与 Worker 防护

```mermaid
sequenceDiagram
    participant Game as Svelte 5 客户端 / PackFSM
    participant Bus as TelemetryClient (纯内存队列 + Inspector 镜像)
    participant API as Worker /api/v1/events
    participant RL as ratelimits Binding
    participant D1 as Cloudflare D1

    Game->>Bus: emit(event) [仅白名单枚举与数值]
    Note over Bus: 内存队列上限 100 条; 检查 telemetryEnabled 且未开启 GPC
    alt 队列满 20 条 或 满 15 秒
        Bus->>API: fetch(POST, keepalive: true, JSON ≤ 32KB)
    else 页面隐藏 visibilitychange/pagehide
        Bus->>API: navigator.sendBeacon(Blob application/json ≤ 32KB)
    end
    API->>API: 1. 校验 same-origin 与 Content-Length ≤ 32768
    API->>RL: 3. limit({ key: "sess:" + anonSessionId }) [15/60s]
    API->>API: 4. Valibot 严格模式清洗 (strip 未知字段 / 拒 PII 模式)
    API->>D1: 5. db.batch([INSERT telemetry_batches, UPSERT session_summaries])
    D1-->>API: OK (仅计 ~2–3 rows written)
    API-->>Bus: 204 No Content (零响应体省带宽)
    Bus->>Bus: 更新 Live Telemetry Inspector 状态为 "已发送"
```

**关键边缘防护细节**：
1. **同源发送无 CORS 预检**：前端与 `/api/v1/*` 同域部署，`sendBeacon` 发送同源 `new Blob([payload], { type: 'application/json' })` 不触发 `OPTIONS` 预检，不浪费额外 Worker 请求。
2. **绝不阻塞游戏、绝不污染 `localStorage`**：上报失败最多指数退避重试 1 次（5s），再失败直接丢弃并标记 Inspector 状态为 `dropped_offline`，永不写入本地存档导致配额膨胀。
3. **无 IP 落盘防刷三道防线**：
   - 第 1 层（网络层）：Cloudflare 平台原生 DDoS 与可选 Zone WAF 规则，Worker 代码**不读取、不记录、不持久化 `CF-Connecting-IP`**；
   - 第 2 层（应用语义层）：强制校验 `Sec-Fetch-Site === 'same-origin'`（或匹配 `Origin`）+ `Content-Length <= 32768` + 单批 `events.length <= 30`；
   - 第 3 层（会话配额层）：`env.EVENT_RL_SESSION.limit({ key: `sess:${anonSessionId}` })` 限制单匿名会话 60 秒最多 15 批（约 450 条事件），超限返回 `429`；另可在分析阶段自动标记异常高速连点会话（`anomalous_pace = 1`）予以剔除，而非用侵入式指纹对抗普通用户。

### 3.4 实验分层分桶架构与标准事件 Schema

#### A. 客户端无状态正交分层分桶（Zero-Latency Deterministic Bucketing）
为避免实验分组需要每次请求后端（浪费配额且引入首屏延迟），由 `GET /api/v1/config`（边缘 `Cache-Control: public, max-age=300`，近似 0 成本）或构建期内嵌默认配置下发只读实验清单，客户端用 **FNV-1a 32-bit** 哈希确定性分桶：

```ts
// packages/core/src/experiment.ts
export interface ExperimentLayer {
  layerId: string;           // 如 "exp_suspense_v1", "exp_pity_framing_v1", "exp_deadtime_loop_v1"
  salt: string;              // 每层独立盐值，保证跨层完全统计正交
  arms: Array<{ id: string; weight: number }>; // 权重和 = 10000
}

export function assignArms(anonSessionId: string, layers: ExperimentLayer[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const layer of layers) {
    const slot = fnv1a32(`${anonSessionId}:${layer.layerId}:${layer.salt}`) % 10000;
    let acc = 0;
    for (const arm of layer.arms) {
      acc += arm.weight;
      if (slot < acc) { result[layer.layerId] = arm.id; break; }
    }
  }
  return result;
}
```
- **优势**：同一匿名会话内分组永久稳定不跳变；多个实验层互不干扰（支持 2×2×2 析因分析）；玩家点击「重置匿名 ID」后自动重新随机入组并标记 `is_reset_sid: true`；若玩家在「我的实验档案/实验室」主动提前揭秘或切换实验组体验，立即置位 `lab_override: true`，统计脚本严格过滤两类污染样本（与 `psych-designer` #5 契约对齐）。

#### B. 标准遥测信封与核心事件白名单（全面对接心理学实验指标）

```ts
// 顶层批量上报体（POST /api/v1/events）
export interface TelemetryBatchPayload {
  schema_v: 1;
  app_v: string;                      // 如 "1.0.0"
  exp_v: string;                      // 实验配置版本号，如 "2026w24"
  sid: string;                        // 纯随机客户端匿名会话 UUID v4 (非设备 ID，可一键重置)
  is_reset_sid: boolean;              // 是否通过重置按钮生成（便于实验去重）
  lab_override: boolean;              // 是否在揭秘/实验室面板中提前查看或手动切换过实验组（污染隔离位）
  exp_arms: Record<string, string>;   // 如 { suspense: "short_400ms", pity_ui: "bar_visible", loop: "active_craft" }
  ctx: {
    vp: "mobile" | "tablet" | "desktop";    // 仅 3 档粗粒度视口，不报精确宽高
    input: "touch" | "mouse" | "hybrid";    // 粗粒度输入方式
    lang: "zh" | "en" | "other";            // 仅 3 档界面语言，不报 Accept-Language
    audio: boolean;                         // 当前是否开声
    fast: boolean;                          // 当前是否极速模式
    returning_local: boolean;               // 本地存档是否已有历史记录（无跨设备追踪）
  };
  events: TelemetryEvent[];           // 1..30 条，单事件仅含相对毫秒偏移 t_rel_ms（不含精确挂钟时间）
}

export type TelemetryEvent =
  | { t_rel_ms: number; type: "session_start"; save_packs_total_bucket: "0" | "1-10" | "11-50" | "51-200" | "200+"; level_bucket: string }
  | { t_rel_ms: number; type: "pack_open"; pack_id: string; pull_n: 1 | 5 | 10; tear_ms: number; tear_mode: "drag" | "tap" | "key" | "fast"; suspense_ms: number; inter_pull_ms: number | null; max_rarity: "N" | "R" | "SR" | "SSR" | "UR"; new_n: number; dup_n: number; pity_ssr: number; pity_ur: number; audio_on: boolean; fast_mode: boolean }
  | { t_rel_ms: number; type: "reveal_summary"; pull_n: number; skipped: boolean; skipped_at: number | null; total_reveal_ms: number; manual_flips: number; card_inspected_n: number }
  | { t_rel_ms: number; type: "dead_time_action"; trigger: "out_of_packs" | "cooldown_wait" | "voluntary"; action: "craft" | "dismantle" | "market_pick" | "roster_edit" | "scout_quickpick" | "ult_claim" | "browse_collection" | "idle_wait"; dwell_ms: number; packs_gained: number; resumed_pull: boolean }
  | { t_rel_ms: number; type: "ux_toggle"; target: "audio" | "fast_mode" | "pity_detail" | "inspector_open" | "exp_debrief_view" | "lab_arm_override"; value: boolean }
  | { t_rel_ms: number; type: "session_checkpoint"; active_ms: number; packs_session: number; dead_time_ms: number; exit_view: "pack" | "market" | "collection" | "trophies" | "roster" | "privacy"; last_rarity: "N" | "R" | "SR" | "SSR" | "UR" | null; reason: "periodic" | "hidden" | "unload" };
```

> **颗粒度控制原则**：不在单张卡渲染或拖拽 `pointermove` 上发事件，只在完整动作收口（`pack_open` / `reveal_summary` / `dead_time_action` 等核心受控事件，支持按 `psych-designer` 扩展至 ≤10 类全枚举/数值事件）发汇总事件——单次 15 分钟深度游玩仅产生 ~40–90 条事件（2–4 个 D1 批量写入行），既保留心理学分析所需的精确毫秒级 `inter_pull_ms`、`tear_ms`、`dwell_ms` 与退出前最后稀有度，又将基础设施负载压至极低。

#### C. Cloudflare D1 DDL（最小化写放大设计）

```sql
-- 1. 原始事件批次表：故意不建任何二级索引，每次批量 INSERT 严格仅消耗 1 row written！
CREATE TABLE telemetry_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  utc_date TEXT NOT NULL,               -- 降精度至 UTC 日期 'YYYY-MM-DD'，不存精确秒级时间戳防关联
  utc_hour INTEGER NOT NULL,            -- UTC 0..23 粗粒度时段
  sid TEXT NOT NULL,
  exp_v TEXT NOT NULL,
  exp_arms_json TEXT NOT NULL,          -- 紧凑 JSON
  ctx_json TEXT NOT NULL,
  event_count INTEGER NOT NULL,
  events_json TEXT NOT NULL             -- 已校验白名单 JSON 数组 (≤ 24 KB)
);

-- 2. 会话摘要表：方便快速聚合看板与防刷审计，每个会话生命周期仅 Upsert 极少次数
CREATE TABLE session_summaries (
  sid TEXT PRIMARY KEY,
  first_utc_date TEXT NOT NULL,
  exp_v TEXT NOT NULL,
  exp_arms_json TEXT NOT NULL,
  vp TEXT NOT NULL,
  is_reset_sid INTEGER NOT NULL DEFAULT 0,
  lab_override INTEGER NOT NULL DEFAULT 0,  -- 玩家提前揭秘或手动切实验组即置 1，分析时剔除
  batches_n INTEGER NOT NULL DEFAULT 1,
  events_n INTEGER NOT NULL DEFAULT 0,
  packs_opened INTEGER NOT NULL DEFAULT 0,
  max_active_ms INTEGER NOT NULL DEFAULT 0,
  anomalous_flag INTEGER NOT NULL DEFAULT 0 -- 离线/边缘标记超常速率便于清洗
);

-- 3. 可选轻量实验问卷表（POST /api/v1/feedback）：纯枚举/李克特量表，零自由隐私文本
CREATE TABLE survey_responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  utc_date TEXT NOT NULL,
  sid TEXT NOT NULL,
  exp_v TEXT NOT NULL,
  exp_arms_json TEXT NOT NULL,
  packs_at_submit INTEGER NOT NULL,
  q_enjoyment INTEGER NOT NULL CHECK(q_enjoyment BETWEEN 1 AND 5),
  q_suspense_fit INTEGER NOT NULL CHECK(q_suspense_fit BETWEEN 1 AND 5),
  q_fatigue INTEGER NOT NULL CHECK(q_fatigue BETWEEN 1 AND 5),
  q_fairness INTEGER NOT NULL CHECK(q_fairness BETWEEN 1 AND 5),
  stop_reason_code TEXT                 -- 受控枚举: 'time_up' | 'bored' | 'no_packs' | 'got_target' | 'curious_done'
);
```

### 3.5 研究者零成本数据分析出口

无需搭建昂贵 BI 后端，采用 **Wrangler 离线快照 → 本地 DuckDB / Python 统计管线**：

```bash
# 1. 零成本导出远端 D1 快照（SQL 文件）
npx wrangler d1 export ow-telemetry-prod --remote --output=./analysis/raw/d1_$(date +%F).sql

# 2. 本地导入 SQLite 并一键展开 JSON 批次转为 Parquet / CSV（供 Python scipy/lifelines 或 R 分析）
sqlite3 ./analysis/work.db < ./analysis/raw/d1_$(date +%F).sql
python3 scripts/export_parquet.py ./analysis/work.db ./analysis/out/
```

**SQLite / DuckDB 展开分析示例（按实验组对比连抽间隔中位数、跳过率与会话留存包数）**：
```sql
WITH flat_events AS (
  SELECT
    b.sid,
    json_extract(b.exp_arms_json, '$.suspense') AS arm_suspense,
    json_extract(b.exp_arms_json, '$.loop')     AS arm_loop,
    json_extract(e.value, '$.type')             AS ev_type,
    CAST(json_extract(e.value, '$.inter_pull_ms') AS REAL) AS inter_pull_ms,
    CAST(json_extract(e.value, '$.skipped') AS INTEGER)    AS skipped
  FROM telemetry_batches b, json_each(b.events_json) e
  JOIN session_summaries s ON s.sid = b.sid
  WHERE s.anomalous_flag = 0 AND s.is_reset_sid = 0 AND s.lab_override = 0
)
SELECT
  arm_suspense,
  arm_loop,
  COUNT(DISTINCT sid) AS valid_sessions,
  COUNT(*) FILTER (WHERE ev_type = 'pack_open') AS total_opens,
  ROUND(AVG(inter_pull_ms) FILTER (WHERE ev_type = 'pack_open' AND inter_pull_ms < 60000), 1) AS avg_inter_pull_ms,
  ROUND(100.0 * AVG(skipped) FILTER (WHERE ev_type = 'reveal_summary'), 2) AS skip_rate_pct
FROM flat_events
GROUP BY arm_suspense, arm_loop;
```
> 当长期累积逼近 D1 Free 单库 500 MB 上限时（预计可容纳 **~150,000–250,000 场完整会话**），通过手工或定时脚本将 30 天前批次导出至 R2（10 GB 免费）后执行 `DELETE FROM telemetry_batches WHERE utc_date < ...`，永久保持 $0 成本。

---

## 四、隐私即架构与透明披露设计（Privacy-by-Design）

### 4.1 不可逾越的技术红线（可执行可审计清单）

| 隐私红线维度 | 硬性技术实现 | 验证与审计手段 |
|---|---|---|
| **绝不采集 IP 地址** | Worker 代码严禁读取/记录 `CF-Connecting-IP`、`X-Forwarded-For`；`wrangler.jsonc` 关闭 `observability` 全量请求日志；D1 表无任何 IP 或地理细分字段 | 静态代码检查（ESLint 禁止 `cf-connecting-ip` 出现）+ 开源仓库可供检视 |
| **绝不采集原始 UA 与设备指纹** | 不存 `User-Agent`、`Accept-Language`、精确分辨率、Canvas/WebGL/Audio 指纹；客户端仅发送 3 档 `vp` / `input` / `lang` 枚举 | Worker Valibot 严格模式自动拒绝/剥离任何未定义字段 |
| **绝不使用 Cookie 与跨站追踪** | 全站 `Set-Cookie` = 0；不设任何跨站像素；不使用 `localStorage` 跨站点标识 | 浏览器 DevTools Application 面板 0 Cookie |
| **绝不接入任何第三方 SDK/CDN** | 0 Google Fonts、0 Cloudflare RUM (`beacon.min.js`)、0 广告脚本；HTTP `CSP` 锁死 `script-src/font-src/connect-src 'self'` | 自动化 Playwright 检查全站外部域名请求数 === 0 |
| **时间戳去精细化关联** | 客户端事件只带会话相对偏移 `t_rel_ms`；服务端 D1 仅存 UTC 日期 `utc_date` 与小时桶 `utc_hour` | 阻断通过精确毫秒级访问时间与外部网络日志的侧信道关联 |
| **完全可控的退出与重置权** | 1. **一键关闭遥测**：立即清空内存队列，后续 0 网络请求，功能 100% 一致；<br/>2. **一键重置匿名 ID**：生成全新随机 UUID v4 切断前后关联；<br/>3. **自动尊重浏览器 GPC**：检测到 `navigator.globalPrivacyControl === true` 自动默认关闭遥测 | 实时遥测面板显示「0 条待发 / 网络发送已切断」，DevTools Network 面板可当场验证 |

### 4.2 差异化作品集亮点：客户端「实时遥测透明面板（Live Telemetry Inspector）」

把传统软件藏在黑箱里的统计上报做成**面向用户开放的「玻璃盒」**，既赢得玩家信任，又成为作品集评审中极具辨识度的工程亮点：

- **常驻轻入口**：页面页脚/顶栏角落提供低调实时状态胶囊，如 `实验研究 · 匿名记录中 (14条) [查看数据]` 或 `实验遥测已关闭 [开启]`。
- **面板三标签页设计**：
  1. **实时数据流（Live Stream）**：展示本地环形缓冲（最近 100 条事件 / 20 个批次）发往 `/api/v1/events` 的**逐字真实 JSON**，支持切换「原始 JSON」与「人话注解模式」（例如标注 `sid: "a91f..." → 随机生成的临时编号，可随时重置，无法定位到你`；`inter_pull_ms: 1420 → 两次开包间隔 1.42 秒，用于分析悬念节奏`），并实时显示浏览器校验徽章：`第三方请求: 0 | Cookie: 0 | IP 落盘: 否`。
  2. **我的实验档案（Debrief & Self-Insight）**：为防「霍桑效应」干扰实验效度，前 N 抽（例如前 15 包）提示「实验分组已隐藏以避免影响自然手感，完成 15 包后或点击[立即提前查看]可揭晓」。解锁后展示玩家当前所处的实验变量组、个人抽卡节律统计（与全站匿名均值对比由后续静态聚合数据驱动），无缝衔接 `psych-designer` 的「个人抽卡心理画像」。
  3. **隐私控制中心（Your Controls）**：提供三大即时生效按钮——「关闭/开启匿名遥测」「重置匿名会话 ID」「下载我本次发出的全部 JSON」。

### 4.3 可直接置入应用的「隐私与心理学实验说明」弹窗草案

> **关于本项目与匿名行为实验**
>
> 这是一个 **100% 免费、无广告、无内购、非商业**的《守望先锋》职业选手球星卡抽卡模拟器，同时作为个人产品与行为心理学研究作品集项目运行。
>
> **我们在研究什么？**
> 我们希望通过完全匿名的游玩节奏数据，观察开包悬念时长、保底透明度、声画反馈与补给循环如何影响抽卡心流与操作疲劳。
>
> **我们只收集这些匿名交互统计：**
> - 一个保存在你本地的随机临时会话编号（你随时可以一键重置）；
> - 开包节奏数据：撕包耗时、连抽间隔、稀有度结果、是否跳过/开启极速与音效、补给与合成动作；
> - 极粗粒度的设备类别（仅区分手机 / 平板 / 桌面，及触屏 / 鼠标）；
> - 你主动提交的可选 10 秒体验评分。
>
> **我们绝不收集、绝不接触：**
> - ❌ 你的 IP 地址、地理位置、精确浏览器型号（User-Agent）或设备指纹；
> - ❌ 任何 Cookie、跨站追踪标识、姓名、邮箱或社交账号；
> - ❌ 任何第三方统计或广告代码（本站已通过浏览器安全策略 CSP 从底层封禁全部外部域名连接）。
>
> **你拥有 100% 控制权：**
> - 你可以随时点击底栏「查看数据」实时查看本站发出的**每一条原始 JSON**；
> - 你可以随时在下方**一键关闭匿名遥测**，游戏体验不会有任何差异；
> - 如果你的浏览器开启了 Global Privacy Control (GPC)，我们已自动为你默认关闭遥测。
>
> `[ 开关：参与匿名游玩节奏研究 ]`　`[ 重置匿名 ID ]`　`[ 查看实时数据流 ]`

---

## 五、跨模块接口契约 & 待用户决策的工程取舍

### 5.1 跨模块接口契约清单

#### 对接 `ow-ui-architect`（数据体积、组件边界与无障碍基础设施）
1. **列式选手卡库打包契约（`catalog-<hash>.json`）**：
   - `ow-ui-architect` 定义的选手实体经离线构建脚本编译为 `{ schemaVersion, dict: { teams, regions, roles, eras, heroes }, cards: CardTuple[] }`，单卡压缩后目标 ≤150 B raw，总压缩体积预算 **≤65 KB br**；
   - 首屏精编卡/卡包元数据独立打入 `manifest-lite.json`（**≤12 KB br**），全库异步懒加载；
   - 所有卡池筛选条件统一使用 `packages/core/src/filter.ts` 导出的结构化对象，禁止 UI 组件内私自写 `role === ...` 字符串判断。
2. **卡面视觉与性能预算契约**：
   - 程序化卡底限制在 **≤32 套预烘焙底纹模板** + CSS 变量换色（禁止每卡单独运行 Marching Squares 存无限 `Map`）；
   - 图鉴视图必须接入虚拟列表容器，单屏挂载卡片 DOM 节点 **≤60 个**；
   - Canvas 分享卡片渲染模块放在独立 `src/client/features/share/renderCard.ts`，仅在用户点击「分享卡片」弹出预览层时动态 `import()`。
3. **FSM 与导航锁定 UI 契约**：
   - 底部导航栏绑定 `packFsm.isNavLocked`（在 `TEARING` / `ANTICIPATING` 为 `true`）；
   - 顶栏 XP 与新卡提示绑定 `packFsm.presentedState`（逐卡递增），严禁直连 `committedState`；
   - 存档导入/导出弹窗必须承接 `StorageAdapter` 警示条与剪贴板降级 `<textarea>` 状态；页脚预留「Live Telemetry Inspector」入口徽章位。

#### 对接 `psych-designer`（已对齐 #5：实验配置、事件钩子与音频生命周期）
1. **实验分层上限与配置契约**：
   - 支持最多 **4 个正交实验层**并行运行（支持 Phase 1 三层正交 + Phase 2 扩展，以 `packages/core/src/experiment.ts` 为唯一分桶口），每层由 `psych-designer` 提供 `layerId`、各 Arm 枚举值、权重（总和 10000）及参数映射表（如 `suspenseMs`、`pityBarMode`、`deadTimeMechanic`）；
   - 实验揭秘阈值（默认满 15 包解锁，同时允许用户随时点击提前查看）作为可配置常量共享给 Inspector「我的实验档案」页；任意提前揭秘或手动切实验组操作均置位 `lab_override: true` 隔离统计污染。
2. **标准埋点发射契约**：
   - 统一经 `/api/v1/events` 批量上报（仅携带 `t_rel_ms` 相对偏移与服务端 `utc_date` 粗日期，覆盖 `psych-designer` 提出的 ≤10 类受控事件与 `survey_responses` 4 题李克特 + 1 题退出原因）；全部字段须为**有限枚举或数值型**，严禁新增自由字符串字段以守住隐私与 D1 体积红线。
3. **FSM 与 Web Audio 合成器托管契约**：
   - 开包 5 态 FSM 在 `TEARING → ANTICIPATING` 原子提交并持久化 `pendingRevealBatch`（即 `CommittedState`），UI 仅读 `PresentedState` 杜绝 XP 剧透；
   - 所有程序化音频节点（撕纸噪声、蓄力升调、出货静默反差、稀有度和弦、连抽音高递进）必须接收 `EffectController` 注册句柄并走统一 `SafeAudioEngine`（内含惰性初始化与 `try/catch` 降级），确保组件卸载/跳过/静音时 0 泄漏、0 爆音。

---

### 5.2 待用户决策的 3 个关键工程取舍

| 编号 | 工程取舍项 | 推荐方案（已按此设计主干） | 备选方案 | 决定性权衡依据 |
|---|---|---|---|---|
| **D1** | **抽卡 RNG 信任边界** | **纯前端单机 RNG + 遥测端异常速率离线过滤** | 边缘 Worker 权威 RNG + 签名存档 | 免费单机实验项目若每次开包请求 Worker，不仅会破坏零延迟离线手感，100k/日 Free 配额在 ~2,000 名重度玩家下即可能撞顶；单机 RNG 对心理学实验效度无害（异常刷包在分析层用 `anomalous_flag` 过滤即可）。**仅当未来要上线全球排行榜/交易时，才需切为服务端权威 RNG**。 |
| **D2** | **遥测存储与域名部署** | **Batch-Packed D1 单主库 + 绑定自有域名（Cloudflare Free Zone）** | 仅用 `*.workers.dev` 子域，或 D1 + Analytics Engine 双写 | D1 Batch-Packed 单库即可 $0 支撑 ~16,000 会话/日且永久留存无采样误差，架构最简零维护；绑定一个低价自定义域名到 Cloudflare Free Zone 可免费获得边缘 `Always Use HTTPS` 与独立品牌观感（避免 `*.workers.dev` 根路径 HTTP 检查消耗 Worker 配额）。 |
| **D3** | **遥测同意交互模式（Opt-out vs Opt-in）** | **透明首屏轻量底部横幅 + 默认开启匿名实验遥测（显眼一键关闭 + 自动尊重浏览器 GPC）** | 首次进入弹出阻塞式确认框，用户明确点「同意」后才开启（严格 Opt-in） | **方法论 vs 极致伦理的张力**：纯匿名无 PII 遥测若用阻塞式 Opt-in 弹窗，除打断前 3 分钟开包钩子外，还会引入严重的「自选择偏差（Selection Bias）」——愿意点同意的人与普通玩家行为模式显著不同，降低心理学实验外部效度。推荐使用**不遮挡开包的底部透明提示条（附「关闭」与「查看实时数据」按钮）+ 严格零 PII 架构 + GPC 自动退出**；若用户希望面向欧美 GDPR 学术评审展示最高合规姿态，可一键配置切为严格 Opt-in 模式。 |
