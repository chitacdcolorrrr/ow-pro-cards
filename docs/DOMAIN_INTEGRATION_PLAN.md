# `tnyh0330.com` × `ow-pro-cards` 域名接入与边缘架构执行手册（ADR-001 · 路线 B1）

> **状态**：**已全部落地验收（Completed · 2026-12-09）｜原方案定案于 2026-12-06（含 `P1–P9` 补丁）；Stage 1–3 与 Step 5 删旧 Zone / 精准 HTTP-01 换证均已闭环，`--stage=post/cert/ow/ah` 独立验收 `12/12 PASS, 0 SKIP`**  
> **适用范围**：将《守望先锋》全球职业选手球星卡模拟器与行为心理学实验应用（`ow-pro-cards`）接入个人作品集主域名 `tnyh0330.com` 体系，彻底规避外链 `*.workers.dev` 割裂感，同时保持主站（`AH` / Netlify Legacy Free）零改动、$0/月成本与全套硬隐私/安全红线。  
> **前置总纲**：[`ARCHITECTURE_PLAN.md`](./ARCHITECTURE_PLAN.md) ｜ **底层核验底稿**：[`03-cf-telemetry-privacy.md`](./drafts/03-cf-telemetry-privacy.md)、[`04-verification-audit.md`](./drafts/04-verification-audit.md) ｜ **一键只读探针**：[`../scripts/check-infra-health.mjs`](../scripts/check-infra-health.mjs)

---

## 一、架构定案与红线对账

### 1.1 最终锁定方案：路线 B1（Cloudflare Free Zone 统一权威 DNS + 双端各司其职）

- **核心拓扑**：将 `tnyh0330.com` 的权威 DNS 从 Netlify DNS（`dns1-4.p09.nsone.net`）零停机迁至 **Cloudflare Free Zone（Full Setup）**：
  - **主站 `tnyh0330.com` 与 `www.tnyh0330.com`**：保持 **DNS Only（灰云）** 继续直连现有 Netlify Legacy Free 源站，不改动主站托管、构建与安全基线；
  - **OW 应用 `ow-cards.tnyh0330.com`**：通过 **Cloudflare Workers Custom Domain（橙云）** 原生接入 Cloudflare Workers Static Assets + Edge API + Batch-Packed D1 + `ratelimits` Binding；
  - **作品集入口联动**：在主站新增静态展签页 `https://tnyh0330.com/projects/ow-cards/`（`/work` 卡片入口）与 `/lab` 直达卡片，配合应用内 `<600 B` 内联 SVG `‹ hqh` 返航微标、白名单 `?from=` 内存解析与只读评审预览模式，实现「展签 → 独立全栈展厅 → 返航母港」零割裂叙事。

```mermaid
flowchart LR
    REG["注册商 Name.com - NS 委派至 Cloudflare (DNSSEC: unsigned)"] --> CFZ

    subgraph CFZ["Cloudflare Free Zone: tnyh0330.com (Full Setup)"]
        DNS_ROOT["@ CNAME apex-loadbalancer.netlify.com / www CNAME sitename.netlify.app (DNS Only 灰云 · 自动根域 CNAME Flattening · 无 AAAA)"]
        DNS_TXT["@ TXT openai-domain-verification (DNS Only 灰云 · 原样保留)"]
        W_CD["ow-cards.tnyh0330.com - Workers Custom Domain (橙云 · Always Use HTTPS)"]
    end

    subgraph NET["Netlify Legacy Free (主站零改动)"]
        AH["tnyh0330.com (hqh 亮白画廊 · 600/60s IP 限流 · Let's Encrypt HTTP-01)"]
        BRIEF["/projects/ow-cards/ 静态展签页 & /lab 卡片"]
        AH --- BRIEF
    end

    subgraph CFW["Cloudflare Global Edge (Single Worker · Free $0/月)"]
        ASSETS["Workers Static Assets (SPA 原生直出 · 0 配额 · _headers 硬 CSP 'self')"]
        API["Worker /api/v1/* (same-origin · 显式安全头 · Valibot 清洗)"]
        RL["ratelimits Binding (会话 + 单机房全局熔断)"]
        D1[("Cloudflare D1 (Batch-Packed · 无写放大)")]
        ASSETS -.-> API
        API --> RL --> D1
    end

    DNS_ROOT -->|"直连真实访客 IP"| NET
    W_CD -->|"Universal SSL · 0 第三方"| ASSETS
    W_CD -->|"run_worker_first: false · /api/* 进 Worker"| API
    BRIEF -->|"Same-Site Cross-Origin · 同标签跳转 + ?from=work/lab"| W_CD
```

### 1.2 三层域名信息架构契约（与主站 `AH/PRODUCT.md` 对齐）

| 层级 | 路径 / 主机名形态 | 准入边界 | 代表项目 |
|---|---|---|---|
| **Layer 0 · 叙事母港** | `tnyh0330.com` 与 `/projects/<slug>/` | 纯静态无 bundler；承载首页、`/work`、`/visual`、`/lab`、`/about` 及全栈作品展签页（**严禁建 `/work/<slug>/` 物理目录**，防止在 `dist/` 中产生无 `index.html` 的空物理目录 `dist/work/`，导致 `/work` 冷刷新被 Netlify 物理目录遮蔽返 404） | `tnyh0330.com/projects/ow-cards/` |
| **Layer 1 · 纯前端小工具** | `tnyh0330.com/<slug>/` | 0 后端 API、0 构建链、兼容主站静态 CSP、低带宽风险 | `/mouse-pipeline/`、`/palworld-breeding-planner/`、`/xuanji/`、`/halftone-specimen/` |
| **Layer 2 · 全栈应用 / 在线实验** | `<app>.tnyh0330.com` | 含后端/数据库、硬 CSP `'self'`、独立构建栈或爆流量风险；强制接入 `‹ hqh` 内联 SVG 返航契约并在 Layer 0 配 `/projects/<slug>/` 展签页 | **`ow-cards.tnyh0330.com`** |

### 1.3 红队 K1–K5 一票否决红线与全路线裁决矩阵

五条架构红线（源自策略组红队交叉核验）：
- **K1（不伤主站）**：不破坏 AH 主站 Google Fonts / 内联脚本，不向根域注入 `HSTS includeSubDomains`，不破坏 `/work` 等 SPA 路由与既有 600/60s IP 限流；
- **K2（不破 OW 硬安全头）**：完整保留 OW `CSP: 'self'` 与 `public/_headers` 原生生效；
- **K3（真同源零中介/无绕过）**：OW 前端与 `/api/v1/*` 严格 `same-origin`（保 `sendBeacon` 零预检），不引入第二方边缘不可关 IP 日志，彻底关闭 `*.workers.dev` 与预览影子站；
- **K4（配额零连坐）**：OW 静态流量不消耗 AH 100 GB/月 Netlify 带宽，不耗尽 AH 仅剩 1 条 Netlify 代码限流，不误耗 CF 100k/日 Worker 配额；
- **K5（仓/发彻底解耦）**：AH（私有、零 `package.json` 允许列表）与 OW（MIT 开源 + CC BY-SA 3.0 数据 + Vite/Wrangler Monorepo）仓库与发布完全独立。

| 候选路线 | 裁决定位 | K1 不伤主站 | K2 OW 硬安全头 | K3 真同源/无绕过 | K4 配额零连坐 | K5 仓发解耦 | 淘汰或保留依据（官方条款与实测） |
|---|---|---|---|---|---|---|---|
| **路线 B1（DNS 迁 CF Free + `ow-cards.tnyh0330.com`）+ `/projects/ow-cards/` 展签** | **✅ 锁定首选** | **PASS** | **PASS** | **PASS**（双开关关影子站） | **PASS** | **PASS** | 全路线唯一 5/5 PASS；浏览器硬 Origin 隔离（零 `localStorage`/Cookie/CSP 污染）；零动主站、零停机迁移、$0/月。 |
| **路线 B3（AH 主站整体迁 CF Workers Static Assets + OW 用 `assets.base_path` 挂 `/ow-cards/`）** | **⚠️ 保留未来升级路径** | **WARN**（迁主站 + 限流降 10s） | **PASS**（需删根域 `includeSubDomains`） | **PASS** | **PASS**（静态无限，WAF 10s 共享） | **PASS** | 2026 CF Workers Static Assets 原生支持 `assets.base_path`（Wrangler `>=4.148.0`）实现双仓同域 0 配额直出；但短期不值得动刚改版的主站，且 CF Free WAF Rate Limiting 仅 1 条/Zone 且硬锁死 10s 窗口，并承受 Same-Origin 存储共享。**选 B1 已将权威 DNS 迁入 CF，未来可零换 NS 平滑升级至 B3。** |
| **不动 Netlify DNS 挂 CF Workers** | **❌ 淘汰** | — | — | — | — | — | CF 官方实证：Workers Custom Domains 硬要求 Active CF Zone；Subdomain Setup 限 Enterprise；Partial (CNAME) 限 Business/Enterprise；CF Pages 虽允许外部 CNAME 但**不支持 `ratelimits` Binding**；CF for SaaS 须另持独立 CF 域名。 |
| **路线 B2（CF 橙云反代 Netlify + 子路径 Worker）** | **❌ 淘汰** | **FAIL**（SSL 续期雷 + 炸 600/60s 限流） | **PASS** | **FAIL**（露 `.netlify.app` 绕过口） | **FAIL**（共享 100 GB 绕过风险） | **PASS** | Netlify 官方不推荐橙云代理：易阻断 Let's Encrypt HTTP-01 自动续期、Netlify 仅见 CF IP 致限流批量误杀 429、Legacy Free Firewall（2 条×3 IP）无法封堵 `.netlify.app` 直连（违背 `AH/docs/SECURITY.md`）、双 CDN 缓存撕裂。 |
| **路线 A1（Netlify 200 签名反代 → CF）** | **❌ 淘汰** | **WARN**（占最后限流 / 禁 301 斜杠） | **WARN**（`Sec-Fetch-Mode` 待测） | **FAIL**（Netlify `<30d` IP 日志 + 静态影子站） | **FAIL**（吃主站 100 GB 带宽） | **PASS** | 静态页不经 Worker 无法验 `x-nf-sign`，`*.workers.dev` 影子站无法关闭；CF DDoS 仅见 Netlify 出口 IP；Netlify Pretty URLs 禁 `301` 补斜杠防循环。 |
| **路线 A2（静合 AH + API 反代）** | **❌ 淘汰** | **FAIL**（破允许列表测试） | **FAIL**（SPA 假 200 MIME 坑） | **FAIL** | **FAIL** | **FAIL** | 破坏 AH 无 `package.json` 契约，引入非原子双端发布与缺失旧 chunk 返回 HTML 的回归缺陷。 |
| **路线 A3（全栈迁 Netlify DB/Blobs）** | **❌ 淘汰** | **FAIL**（全团队停站风险） | **FAIL** | **FAIL** | **FAIL**（Legacy 退 15 GB） | **FAIL** | Netlify Database GA 强绑 Credit-Based Free（永久放弃 100 GB Legacy Free，跌至 300 credits/月硬上限 ≈ ≤15 GB 带宽，超额暂停全团队站点）；Blobs 最终一致/无 SQL/并发 last-write-wins。 |
| **外链 `*.workers.dev`** | **❌ 淘汰** | **PASS** | **PASS** | **WARN**（非 HSTS 客户端明文 200） | **PASS** | **PASS** | 严重违背「不外链出去再链回来」体验底线，破坏品牌归属与隐私可信度。 |

### 1.4 真实故障复盘与社区避坑风险评估矩阵（终审 `CONDITIONAL-GO`）

基于 2026-12-06 对 `tnyh0330.com` 现网的 `--resolve` / `openssl` / `dig` 仿真核验，以及对 `answers.netlify.com`、`community.cloudflare.com`、Reddit 与 2025–2026 公开停机复盘的交叉核实：

- **权威 DNS 故障平面隔离实证（为何 B1 抗瘫痪面优于单厂商绑定）**：
  - **Cloudflare 2025-11-18 全球大故障**：ClickHouse 权限变更导致 Bot Management 特征文件翻倍撑爆核心 HTTP 代理层 `FL2`，但**协议层权威 DNS（灰云 DNS Only）保持基本可用**；
  - **Netlify / NS1 2026-05-10 全球 DNS 事故**：Standard Edge Network & Hosted DNS 故障约 1 小时，致 `*.netlify.app` 与部分托管域名大规模 `DNS_PROBE_FINISHED_NXDOMAIN`，而外部 DNS 管理员可经低 TTL 绕过；
  - **路线 B1 隔离效应**：主站 `tnyh0330.com` 走 CF 灰云权威 DNS 直连 Netlify，**既摆脱 Netlify Hosted DNS 单点，又豁免 CF 代理层大故障连坐**；唯一处于 CF 代理平面的是橙云子域 `ow-cards.tnyh0330.com`。
- **外部负载均衡器热备实证（排除 Day-0 冷启动风险）**：2026-12-06 实测现网 Netlify DNS IP（`18.208.88.157` / `98.84.224.111`）与外部 LB `apex-loadbalancer.netlify.com` 双 AWS Global Accelerator Anycast IP（`75.2.60.5` / `99.83.231.61`）在 **TLS 证书（同序列号）、4 IP × 8 端点（32/32）状态码与安全头、5/5 HTML 响应体 SHA-256 上 100% 逐字节一致**，且外部 LB 就近 TCP 建连（`15–20ms`）优于现网（`28–42ms`）。

| 风险阶段 | 真实故障模式（社区与工单高频案例） | 触发条件与瘫痪形态 | 本文档对应硬防呆补丁 |
|---|---|---|---|
| **Day-0 立刻瘫痪** | **1A. CF Quick Scan 导入旧动态 `A`/`AAAA` + 默认橙云 + `Flexible` SSL** | 触发 `ERR_TOO_MANY_REDIRECTS` / `525` / `526` 或 AWS IP 轮转后突发失联 | **`P1` + `P2`**：清光 Quick Scan `A`/`AAAA`；全灰云手录；Zone SSL 锁 `Full (Strict)`；换 NS 前强制跑 `--stage=cf-pre`（`A3`）断言 0 CF 代理 IP、0 `AAAA`。 |
| **Day-0 立刻瘫痪** | **1B. 误点 Site `Remove domain` 或刚切 NS 就 `Delete DNS Zone`** | 误点 `Remove domain` 致瞬时 404；`.com` 父区 NS TTL 为 **`172800s`（48h）**，过早删 Zone 致全球区域性随机 `NXDOMAIN` 持续最长 48h | **`P4`**：仅去 Team **Domains → DNS → Danger Zone → `Delete DNS zone`**；换 NS 后强制保留旧 Zone **48–72h 双边热备**后再删。 |
| **Day-0 立刻瘫痪** | **1C. Name.com 换 NS 漏删旧 NS（Split-Brain）或 DNSSEC 残留** | 4 条 `nsone.net` 混挂 2 条 CF NS → 50% 解析错乱且 CF 永久 `Pending`；残留 DS → `SERVFAIL` | **`P3`**：已实测 `DNSSEC: unsigned`；Name.com **先删光全部 4 条**旧 NS、仅填 2 条 CF NS（无尾点/空格），保存后立刻 `dig @a.gtld-servers.net` 验无混挂。 |
| **Day-48 定时炸弹** | **2A/2B. 遗留 `inactive` Netlify DNS Zone + 现网 DNS-01 泛域名证粘滞（`2027-01-23` 精确炸点）** | 现网证为 DNS-01 泛域名证（`SAN: *.tnyh0330.com, tnyh0330.com`，`2027-01-23 18:47:28 GMT` 到期）；Netlify 默认**到期前 10 天（~`2027-01-13`）**才续期，提前 45 天点按钮可能无动作，偶发后端粘滞要求 DNS-01，反复连点还会触发 Let's Encrypt 限频（1h–7d） | **`P4` + `P5`**：满 48–72h 必删失效 Zone；最多点 1 次 `Renew certificate` 并跑 `--stage=cert`；若未入 10 天窗**严禁连点**，强制设 **`2027-01-14` 日历复检闹钟**（留足 9 天人工/工单缓冲窗）。 |
| **Day-48/90 续期雷** | **2C/2E. 残留 `AAAA`、手加 `CAA`（触发 CF 隐式 CAA 补插）或 `www` 误指 apex/LB** | 阻断 Let's Encrypt HTTP-01，或签出仅含 `www` 的残缺证书报 `ERR_CERT_COMMON_NAME_INVALID` | **`P1` + `P2`**：保持**零 `AAAA`、零手动 `CAA`**；`www` 严格 CNAME 指向真实 `<sitename>.netlify.app` 并在切 NS 前跑通 `A2`。 |
| **OW 边缘 & D1 生产坑** | **3A/3B/3C. 预建 `ow-cards` DNS 冲突、`wrangler deploy` 覆写面板、D1 `SQLITE_BUSY`/5M 行读、`ratelimits` 单机房语义** | 预建记录报 `Hostname already has externally managed DNS records`；首绑 1–15min 证书窗短现 `ERR_SSL_VERSION_OR_CIPHER_MISMATCH`；高并发写抛 `SQLITE_BUSY`；无索引扫表秒爆 5M 行读/日 | **`P7` + `P8` + `P9`**：绝不预建 `ow-cards` 记录；GitOps 写死 `wrangler.jsonc`；等 `--stage=ow` 全绿才推 AH；D1 写入 3 次指数退避 + `IF NOT EXISTS` + `EXPLAIN QUERY PLAN`；`ratelimits` 明确按 Per-Colo 第一道护栏定位。 |

---

## 二、零停机 DNS 迁移 6 步 SOP（Name.com → Cloudflare Free Zone）

### 2.0 迁移前现网基线核查（2026-12-06 实测）

- **注册商与父区委派**：`Name.com, Inc.`（到期日 `2027-03-03`），`DNSSEC: unsigned`（`.com` 父区无 `DS` 记录）；**`.com` gTLD 父区 NS 委派 TTL = `172800s`（48 小时）**（`@a.gtld-servers.net` 实测）。
- **现行权威 NS 与子区 TTL（`@dns1.p09.nsone.net` 实测）**：
  - `@ NS`：`3600s`（`dns1..4.p09.nsone.net`）；SOA Minimum（负缓存 TTL）`3600s`；
  - `@ A` / `www A`：`120s`（`18.208.88.157`、`98.84.224.111`）；`@ AAAA` / `www AAAA`：`~311s`；
  - `@ TXT`：`3600s`（存在 OpenAI 域名所有权验证记录 `openai-domain-verification=...`，**迁移必带，本文档严禁存明文**）；`MX` / `CAA` / `_dmarc` / `_acme-challenge` 均为空。
- **现网 TLS 证书精确档案（4 IP 均同序列号）**：
  - `Issuer`：`Let's Encrypt YE2` ｜ `Serial`：`06E640D98D8A7B6FA66DE7D1947684FA63A8`；
  - `SAN`：`DNS:*.tnyh0330.com, DNS:tnyh0330.com`（当前为 Netlify DNS 下的 DNS-01 泛域名证）；
  - **`notAfter`：`Jan 23 18:47:28 2027 GMT`**（Netlify 自动续期窗约 **`2027-01-13`**）。
- **Cloudflare Free Zone 免费额度核验**：2024-09-01 后新建 Free Zone 限 **200 条 DNS 记录/Zone**，免费含 **根域自动 CNAME Flattening（含灰云未代理记录）**、**Universal SSL**、**Always Use HTTPS** 及 **100 个 Workers Custom Domains/Zone**。

### 2.1 六步零停机执行清单

#### Step 1：从 Netlify DNS 后台全量盘点并备份现有记录
1. 登录 Netlify → **Domains / Domain management** → 打开 `tnyh0330.com` 的 Netlify DNS 记录表。
2. 因公网 DNS 禁止 AXFR 区域传送，务必在 Web UI **完整截图或逐条导出全部记录**，重点确认：
   - `@ TXT` 的 `openai-domain-verification=<原有验证值>`（完整字符串仅在本地安全剪贴板/密码管理器中转，**严禁提交进任何 Git 仓库或文档**）；
   - 是否存在除 `@`/`www` 外的其他历史子域或校验 TXT；
   - 在 Site settings 中核对并记下主站的精确 Netlify 默认子域 `<sitename>.netlify.app`（`AH` 仓库未硬编码此名称，必须从后台取出）。
3. 本地执行切换前基线探针（验证 `A1` 与 `A2`）：
   ```bash
   node scripts/check-infra-health.mjs --stage=pre --netlify-app=<sitename>.netlify.app
   ```

#### Step 2：在 Cloudflare Free Zone 预录全量 DNS 记录与 SSL/TLS 基线（含补丁 `P1`）
1. 登录 Cloudflare Dashboard，添加站点 `tnyh0330.com`，选择 **Free Plan**（Full Setup）。
2. **【补丁 `P1`】彻底删除 Cloudflare Quick Scan 自动导入的全部旧 `A` / `AAAA` 记录**（扫描会抓到 Netlify DNS 当前动态 IP `18.208.88.157`/`98.84.224.111` 及 IPv6 `AAAA` 且默认开启橙云，**留任何一条均会在切后引发死循环、续期失败或 IP 轮转失联**），严格按以下目标表纯手工录入：

| 名称 (Name) | 类型 (Type) | 目标值 (Target / Content) | 代理状态 (Proxy) | 关键约束说明 |
|---|---|---|---|---|
| `@` | `CNAME` | `apex-loadbalancer.netlify.com` | **DNS only（灰云）** | CF Free 对根域 `@` 自动执行 CNAME Flattening（灰云亦生效），享有 `75.2.60.5` + `99.83.231.61` 双 AWS Global Accelerator Anycast 容灾；仅当 `apex-loadbalancer` 异常时才降级为 `A 75.2.60.5`。**严禁存在任何 `@` 的 `AAAA` 记录！** |
| `www` | `CNAME` | `<sitename>.netlify.app` | **DNS only（灰云）** | 必须指向 Step 1 核对的精确站点子域（**严禁指 `apex-loadbalancer.netlify.com` 或 `@`**，防 `Check DNS configuration` 告警与残缺证书）。**严禁存在 `www` 的 `AAAA` 记录！** |
| `@` | `TXT` | `openai-domain-verification=<原样复制 Step 1 值>` | DNS only | 逐字保持不变；如有其他历史 TXT/MX 一并原样录入。 |

> **⚠️ 三项硬性禁令（`P1` + `P7`）**：  
> 1. **严禁残留任何 `AAAA` 记录**：Netlify 外部负载均衡无 `AAAA`，残留将阻断 Let's Encrypt HTTP-01 续期。  
> 2. **保持零手动 `CAA` 记录**：Cloudflare 仅在用户手加任意 `CAA` 时才会自动补插隐藏 Universal SSL `CAA`；保持零手动 `CAA` 可彻底避免误漏 `letsencrypt.org` 阻断 Netlify 续期。  
> 3. **绝不提前手建 `ow-cards` 任何 `A`/`CNAME` 记录**：完全留给 Step 6 `wrangler.jsonc` 的 `custom_domain: true` 自动创建托管，防止 `wrangler deploy` 报 `Hostname already has externally managed DNS records`。

3. 在 Cloudflare Zone 预先配置 SSL/TLS 与安全基线（**`P1`**）：
   - **SSL/TLS → Overview → Encryption Mode**：**显式锁定为 `Full (strict)`**（严禁留默认的 `Flexible`！即便主站为灰云，锁定 `Full (strict)` 可根治未来误点橙云时的 HTTP↔HTTPS `ERR_TOO_MANY_REDIRECTS` 死循环）；
   - **SSL/TLS → Edge Certificates → `Always Use HTTPS`**：**开启（ON）**（官方实证仅作用于橙云代理主机名如 `ow-cards.tnyh0330.com`，对灰云 `@`/`www` 完全透明）；
   - **SSL/TLS → Edge Certificates → HTTP Strict Transport Security (HSTS)**：**保持关闭（OFF）**（严禁在 Zone 级开启带 `includeSubDomains` 的 HSTS，守护 `AH/docs/SECURITY.md` 基线）；
   - **Web Analytics / RUM**：确认**未开启**自动注入，守住 0 第三方脚本红线。

#### Step 3：换 NS 前权威层闸口预检与 DNSSEC 复核（含补丁 `P2`）
1. 2026-12-06 `whois` 与 `@a.gtld-servers.net` 已实测 `DNSSEC: unsigned`（无 `DS` 记录）；在 Name.com 后台再目视确认无有效 `DS`。
2. **【补丁 `P2` · 强制闸口】在修改 Name.com NS 之前，必须对 Cloudflare 分配的权威 NS 跑通 `A2` + `A3` 预检**（未全绿严禁动 Name.com）：
   ```bash
   node scripts/check-infra-health.mjs \
     --stage=cf-pre \
     --cf-ns=<cloudflare-ns1.ns.cloudflare.com> \
     --netlify-app=<sitename>.netlify.app
   ```
   - 断言内容：① `@ A` 命中 `apex-loadbalancer.netlify.com` 动态解析集合且**严禁落入任何 CF 橙云代理 IP 段**；② `@ AAAA` 与 `www AAAA` 严格为空；③ `www CNAME` 精确匹配 `<sitename>.netlify.app`；④ `@ CAA` 为空；⑤ `@ TXT` 的 **SHA-256 前 12 位指纹**与原 `dns1.p09.nsone.net` 100% 一致（脚本不打印任何 TXT 明文）。

#### Step 4：在 Name.com 切换权威 NS 并进入 48–72h 双边热备窗（含补丁 `P3`）
1. 登录 **Name.com** 控制台 → `tnyh0330.com` → **Nameservers**。
2. **【补丁 `P3` · 防 Split-Brain 混挂】先删光全部 4 条** `dns1.p09.nsone.net` ～ `dns4.p09.nsone.net`，再**仅填写 2 条** Cloudflare 分配的权威 NS（无末尾点号、无多余空格）并保存。
3. 保存后立即用只读命令验证父区无新旧混挂，并运行切换期多递归探针：
   ```bash
   dig +noall +authority @a.gtld-servers.net tnyh0330.com NS   # 预期：仅剩 2 条 *.ns.cloudflare.com，0 条 nsone.net
   node scripts/check-infra-health.mjs --stage=cutover --cf-ns=<cloudflare-ns1.ns.cloudflare.com>
   ```
4. **【强制双边热备窗：T+0 至 T+48~72h 严禁删除 Netlify DNS Zone】**：
   - 因实测 `.com` 父区 NS TTL 为 **`172800s`（48 小时）**，主流递归通常 5 分钟–2 小时切换，但长尾保守递归最长可能继续查旧 `nsone.net` 达 48 小时；
   - 保留 Netlify DNS Zone 期间，新旧两套权威 DNS 均指向同一热备就绪的 Netlify 站点，全球任一访客 **0 秒停机**，且你始终保有 **1 分钟无损回退** 能力。

#### Step 5：【满 48–72h 后拆雷】删除 Netlify 失效 DNS Zone 并锁定证书续期复检（含补丁 `P4` & `P5`）
1. **【补丁 `P4` · 满窗后置条件】** 切换满 **48–72 小时**，且执行 `node scripts/check-infra-health.mjs --stage=post`（`A5` 父区收敛 + `A6` 主站安全头与无 `includeSubDomains` 回归）全绿后，再登录 Netlify。
2. 精确导航至 **Team Domains → `tnyh0330.com` → DNS → 页面底部 Danger Zone → 点击 `Delete DNS zone`**：
   - **🚨 最高警示（绝不误删错入口）**：**只删 Team Domains 里的 `DNS zone`，绝对不要去 Site → Domain management → Custom domains 点击 `Remove domain`！** 误点 `Remove domain` 会立刻解除站点路由绑定导致全站瞬时 404。
   - **官方实证原因**：若遗留 `inactive` Netlify DNS Zone，Netlify 续期时仍会对旧 Zone 发 DNS-01 `_acme-challenge` 校验并报 `SniCertificate::CertificateValidationError: NXDOMAIN`，最终导致证书过期红屏。
3. **【补丁 `P5` · Day-48 泛域名证续期拆雷与防限频策略】**：
   - 删除 Zone 后前往 Site → **Domain management → HTTPS**，点击 `Verify DNS configuration`，并**最多点击 1 次** `Renew certificate`，随后跑探针检查证书：
     ```bash
     node scripts/check-infra-health.mjs --stage=cert
     ```
   - **两种合法预期结果与动作**：
     - **情况 A（当场签出新证）**：`--stage=cert` 绿灯——证书 SAN 已切换为精确 HTTP-01 SAN（含 `DNS:tnyh0330.com` 与 `DNS:www.tnyh0330.com`，无 `*.tnyh0330.com`）且 `notAfter` 延至 ~90 天后 → **续期炸弹彻底拆除**。
     - **情况 B（仍显示原 `2027-01-23` 泛域名证）**：因 Netlify 默认在**到期前 10 天（约 `2027-01-13`）**才执行自动/手动续期，提前 45 天点按钮可能静默无动作。此时**严禁反复连点 `Renew certificate`（防撞上 Let's Encrypt 限频冷却 1h–7d）**！立刻设置 **`2027-01-14` 日历强制复检闹钟**（距 `2027-01-23 18:47:28 GMT` 到期仍有 9 天充裕兜底窗），届时重跑 `--stage=cert`；如届时后台报错仍粘滞要求 `*.tnyh0330.com` DNS-01，立即在 `answers.netlify.com` 发帖请官方清除旧 wildcard SAN 后端标记。

#### Step 6：绑定 `ow-cards.tnyh0330.com` Workers Custom Domain（含补丁 `P7`）
- **前置时机**：只需等 Step 4 后 Cloudflare Zone 状态变为 **Active** 即可部署绑定（**无需等满 72h 删旧 Netlify DNS Zone**，因 `ow-cards` 为全新子域无旧缓存）。
- 按第三节契约配置好 `apps/web/wrangler.jsonc`（含 `workers_dev: false`、`preview_urls: false`、`custom_domain: true`）并创建 D1 数据库后，执行 `wrangler deploy`（**绝不提前手建 `ow-cards` DNS 记录**）。
- **【补丁 `P7` · 首次证书签发窗口与排障】**：首次绑定 Custom Domain 后，Cloudflare 自动签发边缘证书通常需 **1–15 分钟**（窗口期内访问可能短现 `ERR_SSL_VERSION_OR_CIPHER_MISMATCH`）；若超 30 分钟仍卡在 `Pending Validation`，Dashboard 无“重试”按钮，可通过 Cloudflare API `PATCH /zones/{zone_id}/ssl/verification/{cert_pack_uuid}` 或关闭再重开 Universal SSL 踢活。必须等 `node scripts/check-infra-health.mjs --stage=ow` 全绿才允许推送主站 `AH` `main`。

### 2.2 客观细微差异与分钟级安全回滚分界线（含补丁 `P6`）

- **诚实记录唯一技术差异**：迁离 Netlify DNS 后，主站 `@` 通过外部 DNS 指向 `apex-loadbalancer.netlify.com`（双 AWS Global Accelerator IPv4，无 `AAAA`），主站由 IPv4+IPv6 双栈转为纯 IPv4；现代网络访问无感，且实测建连延迟优于现网。
- **【补丁 `P6` · 明确回滚分界线】**：
  - **分界线之前（T+0 ~ T+72h，尚未执行 Step 5 `Delete DNS zone`）—— 分钟级 100% 无损回滚**：
    - 局部缺记录（如漏 TXT / `www` 拼错）：直接在 Cloudflare Dashboard 秒级补改（无需动 NS）；
    - 出现系统性解析异常需整站回退：直接去 **Name.com** 删掉 2 条 CF NS 并恢复原 4 条 `dns1-4.p09.nsone.net` 保存——原 Netlify DNS Zone 全量记录原封未动，尚在 48h 缓存内的解析器本就在查旧 NS，已切 CF 的解析器在 TTL 过期后无损退回，**零记录重构成本**。
  - **分界线之后（已执行 Step 5 `Delete DNS zone`）—— 不可逆切回旧 Zone**：不可直接改回 `nsone.net`（否则原 NS 返回 REFUSED/NXDOMAIN）；此阶段排障统一在 Cloudflare 灰云记录层修复（例如临时将 `@` 从 `CNAME apex-loadbalancer.netlify.com` 切至 `A 75.2.60.5`）。

---

## 三、`ow-pro-cards` 生产配置契约

### 3.1 `apps/web/wrangler.jsonc`（可直接用于后续立项）

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "ow-pro-cards",
  "main": "./src/worker/index.ts",
  "compatibility_date": "2026-06-01",

  // 关键防影子站暴露红线（K3）：必须同时显式写入配置文件，严禁仅在 Dashboard 关闭
  // 防止下次 wrangler deploy 自动覆盖恢复 *.workers.dev 或版本预览 URL
  "workers_dev": false,
  "preview_urls": false,

  // 锁定路线 B1：原生绑定品牌子域名（Cloudflare 自动托管 DNS 与 Universal SSL）
  "routes": [
    {
      "pattern": "ow-cards.tnyh0330.com",
      "custom_domain": true
    }
  ],

  "assets": {
    // 若通过 @cloudflare/vite-plugin 打包，可由构建产物目录自动接管或保持 "./dist"
    "directory": "./dist",
    "binding": "ASSETS",
    // compat >= 2025-04-01 下，边缘静态层仅对 Sec-Fetch-Mode: navigate 回落 index.html（0 Worker 配额且生效 _headers）；
    // 缺失旧 chunk (/assets/*.js) 与非导航扫描直接边缘返真 404，绝不扣减 100k/日 Worker 免费额度
    "not_found_handling": "single-page-application",
    // 生产实装演进：刻意采用 false（替代原草案数组写法 ["/api/*"]），防止触发 Cloudflare workers-shared
    // has_static_routing=true 而绕过 Sec-Fetch-Mode: navigate 门禁；保证静态资源与导航直出（0 配额），
    // 非导航缺失分片（如 /assets/old.js）与 /api/* 均进入 Worker，缺失分片返回真 404（no-store）
    "run_worker_first": false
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
    },
    {
      // 单机房全局熔断桶：防恶意脚本随机换 UUID 绕过单会话限流刷爆 D1 100k 行写/日额度
      "name": "GLOBAL_EVENTS_RL",
      "namespace_id": "1003",
      "simple": { "limit": 600, "period": 60 }
    }
  ],

  "observability": {
    // 隐私护栏：关闭全量请求日志持久化，避免平台自动留存客户端元数据
    "enabled": false
  }
}
```

### 3.2 `apps/web/public/_headers`（静态资产层浏览器级硬锁）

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
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=(), browsing-topics=()
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self'; worker-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

### 3.3 Edge Worker `/api/v1/*` 安全头与来源校验契约（补齐 B-05）

Cloudflare 官方明确规定：**`public/_headers` 仅对静态资产层直接命中的响应生效，不会自动作用于 Worker 脚本自行构造或经 `env.ASSETS.fetch()` 转出的响应**。因此 `src/worker/index.ts` 必须强制满足：

1. **统一 `withSecurityHeaders(response)` 中间件**：对全部 `/api/v1/*` 响应（含 `202` / `400` / `403` / `429` / `503`；原草案写 `204`，生产实装为 `202 Accepted`）显式写入：
   - `Strict-Transport-Security: max-age=31536000`
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Referrer-Policy: no-referrer`
   - `Cache-Control: no-store`（`GET /api/v1/config` 例外，使用 `public, max-age=300`）
2. **严格同源来源校验**：
   - `POST /api/v1/events` 与 `POST /api/v1/feedback` 强校验 `Sec-Fetch-Site === "same-origin"` 或 `Origin === "https://ow-cards.tnyh0330.com"`；不匹配一律返回 `403 Forbidden`；
   - 代码内**严禁**读取、打印或落盘 `CF-Connecting-IP` / `X-Forwarded-For`（ESLint 静态规则门禁）。
3. **关于 HSTS 策略说明**：`_headers` 与中间件统一采用 `Strict-Transport-Security: max-age=31536000`（不带 `includeSubDomains`），既在 `ow-cards.tnyh0330.com` 强制 1 年 HTTPS，也与主站保持完全一致的克制边界，杜绝误扩大 HSTS 范围。

### 3.4 Cloudflare D1 与 `ratelimits` 生产护栏（补丁 `P8` & `P9`）

1. **D1 Free 生产稳定性护栏（`P8`）**：
   - **硬额度意识**：D1 Free 为 **100,000 行写/日 & 5,000,000 行读/日硬上限**（超额直接报错直至 UTC `00:00` 重置），且读额度按**扫描行数（rows read）**计费。所有分析或校验查询必须先跑 `EXPLAIN QUERY PLAN` 核验走主键/索引，杜绝无索引全表扫秒爆日读额度。
   - **单主写突刺 `SQLITE_BUSY` 退避重试**：D1 单主序列化写入在突刺并发下可能抛 `SQLITE_BUSY`；Worker 写入 `TELEMETRY_DB.batch(...)` 必须封装 **3 次指数退避重试**（如 `40ms / 120ms / 300ms` 含抖动），耗尽仍失败则返回 `503` 由客户端静默丢弃（绝不阻断前端玩法或污染 `localStorage`）。
   - **幂等迁移与单并发锁**：全部迁移 DDL（`migrations/*.sql`）强制使用 `CREATE TABLE IF NOT EXISTS` 等幂等写法；CI/CD 执行 `wrangler d1 migrations apply` 须加单并发锁，避免并发迁移或半途中断导致 `d1_migrations` 状态与真实表结构撕裂。
2. **`ratelimits` Binding 真实语义边界（`P9`）**：
   - 官方实证 Workers `ratelimits` Binding 采用 **Per-Colo 单机房独立计数 + 最终一致**，`period` 硬锁仅支持 `10` 或 `60` 秒；跨地域分布式请求可在不同机房分别吃满阈值，**不能将其当作全球精确硬配额**。
   - 架构定位：将 `EVENT_RL_SESSION` / `FEEDBACK_RL_SESSION` / `GLOBAL_EVENTS_RL` 明确作为**零成本第一道边缘防刷护栏**，必须叠加密闭同源来源校验（`Sec-Fetch-Site`/`Origin`）+ Batch-Packed 写入 + 定期核查 D1 日写行数共同兜底。
3. **GitOps 配置唯一事实源（防 `wrangler deploy` 覆写事故）**：
   - 社区高频踩坑证实 `wrangler.jsonc` 为唯一事实源，在 Cloudflare Dashboard 手动关闭 `workers.dev` 或修改的路由/环境变量会在下次 `wrangler deploy` 被静默覆写。因此 `workers_dev: false`、`preview_urls: false` 与 `routes` 均已写死于 `wrangler.jsonc`（若未来确需保留面板手配环境变量，须显式加 `"keep_vars": true`）。

---

## 四、作品集零割裂返航与评审预览契约（含红队补丁）

> **2026-12-09 生产实现演进说明（相对原 ADR 草案）**：
> - **品牌与多语言**：应用已更名为 **《加时纪 OVERTIME》** 并上线中/英/西三语（commit `0bf11bb`）。
> - **移除应用内 `hqh` 返航链**：按用户 2026-12-09 明确决策，OW 应用内（顶栏与页脚）不再放置任何指向主站 `tnyh0330.com` 的返航链接（由 `apps/web/test/ui.test.ts` 静态断言守护零主站外链）；主站 `/projects/ow-cards/` 与 `/lab` 同标签单向直达、History 栈克制（浏览器原生 Back 无断层）、`?from=`/`?preview=reviewer` 即时 `replaceState` 剥离及评审只读 `telemetryDryRun` 完整保留。
> - **OG 预览图**：当前 `<meta property="og:image">` 为自托管矢量图 `https://ow-cards.tnyh0330.com/og-card.svg`（非原草案的 `/og-cover.png`）。

本节保留原 ADR 双向交互与防污染设计基线，生产落地状态以上述演进说明与第五节验收记录为准。

### 4.1 双向入口与同标签跳转规约

| 起点 | 入口元素 | 目标 URL | 跳转方式 |
|---|---|---|---|
| 主站 `/work`（Selected Work） | `OW Pro Cards` 卡片 | `/projects/ow-cards/` | 同标签静态跳转（不经 SPA 拦截，不建 `work/` 目录） |
| 主站 `/projects/ow-cards/` 展签页 | 主 CTA：`Launch Live Experiment →` | `https://ow-cards.tnyh0330.com/?from=work` | **同标签（严禁 `target="_blank"`）** |
| 主站 `/projects/ow-cards/` 展签页 | 评审直通 CTA：`Inspect Telemetry & Psych Lab →` | `https://ow-cards.tnyh0330.com/honors/lab?from=work&preview=reviewer` | **同标签（严禁 `target="_blank"`）** |
| 主站 `/lab`（Interactive Lab） | `OW Pro Cards` 卡片 | `https://ow-cards.tnyh0330.com/?from=lab` | **同标签（严禁 `target="_blank"`）** |
| OW 顶栏左列 | `‹ hqh` 返航微标 | 内存解析后的固定白名单 URL（默认 `https://tnyh0330.com/projects/ow-cards/`） | **同标签真实 `<a href>`** |
| OW 页脚 | `Built by Qihao Hong (hqh) · Read Project Notes →` | `https://tnyh0330.com/projects/ow-cards/` | **同标签真实 `<a href>`** |

### 4.2 应用内「零挤压、零外链」品牌锚定

1. **顶栏微标（严禁搬入主站 76px `.top-nav`）**：
   - 复用 OW 既有 3 列 CSS Grid 顶栏，在左列等级胶囊之前嵌入 **`<600 B` 内联 `<svg>` 预烘焙的 `‹ hqh` 手写字标**（精准还原主站 `Gaegu` 字形，**0 外部字体请求**，严格守住 `font-src 'self'`）；
   - 桌面宽屏可呈现 `‹ hqh / work` 或 `‹ hqh / lab`；`≤480px` 窄屏与 `@media (max-height: 500px)` 横屏自动折叠为紧凑 `‹ hqh`；通过 `::before` 透明扩区保证 **`≥44×44px`** 触控热区，不挤压开包台空间。
2. **元数据与视觉首帧衔接**：
   - `<title>OW Pro Cards · hqh</title>`；
   - 在 `apps/web/public/` **自托管同款 favicon 副本**（严禁跨源引用 `tnyh0330.com/images/favicon.jpg`，守住 `img-src 'self'`）；
   - 静态预生成带低调 `hqh · tnyh0330.com` 角标的预览图，`<meta property="og:image">` 使用完整绝对 URL：`https://ow-cards.tnyh0330.com/og-cover.png`；
   - `<html>` 首帧内联底色设为暖稿纸 `#F5F2EB`，与主站亮白 `#FFFFFF` 平滑衔接，杜绝切换黑闪。
3. **History 栈克制规约**：
   - 仅 4 个主 Tab 路由（`/`、`/supply`、`/binder`、`/honors` 及其子视图）写入 `history.pushState`；所有弹窗、筛选器与抽卡动画状态绝不污染 History 栈，确保访客点击浏览器原生 Back 即可自然无断层退回主站来源场景。

### 4.3 `?from=` 严格白名单与 `?preview=reviewer` 防污染只读契约（红队强制条款）

因主站与 OW 均强制下发 `Referrer-Policy: no-referrer`，跨跳后 `document.referrer` 恒为空串，故采用无隐私语义参数加内存白名单闭环，并内置两项防滥用红队护栏：

```ts
// 应用启动入口（客户端纯内存执行，0 字节写入 localStorage / sessionStorage）
const RETURN_TARGETS = {
  work: {
    href: "https://tnyh0330.com/projects/ow-cards/",
    label: "work",
  },
  lab: {
    href: "https://tnyh0330.com/lab",
    label: "lab",
  },
} as const;

export interface EntryContext {
  returnTarget: (typeof RETURN_TARGETS)[keyof typeof RETURN_TARGETS];
  isReviewerPreview: boolean;
  labOverride: boolean;
  telemetryDryRun: boolean; // true 时暂停全部真实 D1 写入，仅本地模拟流
}

export function consumeEntryParams(loc: Location, hist: History): EntryContext {
  const url = new URL(loc.href);
  const rawFrom = url.searchParams.get("from");
  const isReviewerPreview = url.searchParams.get("preview") === "reviewer";

  // 1. 严格白名单映射（绝不拼接原始参数，杜绝 Open Redirect / XSS）
  const returnTarget =
    rawFrom === "lab" ? RETURN_TARGETS.lab : RETURN_TARGETS.work;

  // 2. 立即剥离 ?from= 与 ?preview= 参数：
  //    ① 地址栏保持洁净；
  //    ② 防止评审顺手复制分享地址栏导致外部玩家全员误判 lab_override 浪费真实实验样本
  if (url.searchParams.has("from") || url.searchParams.has("preview")) {
    url.searchParams.delete("from");
    url.searchParams.delete("preview");
    hist.replaceState(hist.state, "", url.pathname + url.search + url.hash);
  }

  return {
    returnTarget,
    isReviewerPreview,
    // 3. 评审预览自动置 lab_override: true 隔离 ITT 主统计集，
    //    且默认进入本地只读演示模式（暂停真实写 D1，Inspector 展示模拟流并附手动「发 1 条自验」开关）
    labOverride: isReviewerPreview,
    telemetryDryRun: isReviewerPreview,
  };
}
```

- **评审直通模式的 UI 行为硬约束**：
  - 当 `telemetryDryRun === true` 时，`/honors/lab` 立即开放实验变量说明、心理画像框架与 Live Telemetry Inspector 模拟实时流，顶部/面板内清晰标注「**评审只读预览模式 · 当前暂停向实验数据库写入**」；
  - 面板内提供显式按钮 **「发送 1 条真实自验请求（标记 `lab_override: true`）」**，仅在评审主动点击时才向 `/api/v1/events` 发送单次受控验证请求，兼顾 60 秒现场验真与 D1 样本零污染。

---

## 五、安全上线顺序、自动化探针与防死链门禁（Release Gate）

> **铁律：严禁在 `ow-cards.tnyh0330.com` 生产验收（`--stage=ow`）全绿前推送主站 `AH` 的 `main` 分支！**  
> `AH` 私有仓库已绑定 Netlify GitHub App，`push main` 会立即触发 `tnyh0330.com` 生产发布；若倒序发布，主站 `/projects/ow-cards/` 与 `/lab` 将立即向公网暴露 `NXDOMAIN` 死链。  
> 全流程配套零外部依赖只读探针 [`../scripts/check-infra-health.mjs`](../scripts/check-infra-health.mjs)（`A1–A10` 客观断言，任一失败非 0 退出，绝不读取凭据或输出 TXT 明文）。

### Stage 1：DNS 迁至 Cloudflare Free Zone 并安全拆雷（48–72h 热备窗）— ✅ 已全部完成（2026-12-07 ～ 2026-12-09）

- [x] **切换前基线（0 风险）**：已备份 Netlify DNS Web UI 全部记录并取出精确 `<sitename>.netlify.app`，跑通：
  `node scripts/check-infra-health.mjs --stage=pre --netlify-app=<sitename>.netlify.app`（`A1` + `A2` 全绿）。
- [x] **CF 预录与换 NS 前硬闸口（`P1` + `P2`）**：已清空 CF Quick Scan `A`/`AAAA`、录入灰云 `@`/`www`/`TXT`、锁 Custom `Full (strict)`（关闭 Automatic 模式）并将 Edge Certificates `Minimum TLS Version` 升至 `TLS 1.2`、零 `CAA`、关 Zone HSTS，换 NS 前跑通：
  `node scripts/check-infra-health.mjs --stage=cf-pre --cf-ns=<cf-ns1> --netlify-app=<sitename>.netlify.app`（`A2` + `A3` 全绿）。
- [x] **Name.com 换 NS 与热备期（`P3` + `P4`）**：2026-12-07 删光全部 4 条 `nsone.net` 仅填 2 条 CF NS（`lisa/troy.ns.cloudflare.com`），跑通 `--stage=cutover`（`A4` 全绿），并严格保持 48–72h 双边热备窗。
- [x] **满 48–72h 收尾与证书拆雷（`P4` + `P5`）**：2026-12-09 15:32 EST 于 Netlify Team **Domains → Danger Zone → `Delete DNS zone`** 删除旧 Netlify DNS Zone（未触碰 Site `Remove domain`，`dig @dns1..4.p09.nsone.net SOA` 全返 `REFUSED`），单次点击 `Renew certificate` **当场换发精确 HTTP-01 双域名证**（`SAN: tnyh0330.com, www.tnyh0330.com`，无 `*.tnyh0330.com`，`notAfter=2027-03-09 19:33:33 GMT`，8/8 边缘节点同步，原 `2027-01-23` 泛域名证风险归零）；`--stage=post`（3/3）与 `--stage=cert`（1/1）全绿。

### Stage 2：部署 `ow-cards.tnyh0330.com` 并全量过线硬门禁（`P7` + `P8` + `P9`）— ✅ 已全部完成（2026-12-08 ～ 2026-12-09）

> 本地立项开发、10 万次蒙特卡洛 CI 与 Playwright 验收已与 Stage 1 并行完成；2026-12-08/09 上线生产，2026-12-09 更名《加时纪 OVERTIME》并上线中/英/西三语（`0bf11bb`）。

- [x] 未提前手建 `ow-cards` DNS 记录；已创建 D1 数据库 `ow-telemetry-prod` 并完成幂等迁移（`IF NOT EXISTS`、无 `AUTOINCREMENT`、`session_summaries WITHOUT ROWID`、`EXPLAIN QUERY PLAN` 走索引），完成 `wrangler deploy`（`workers_dev: false`、`preview_urls: false`、`custom_domain: true`），边缘证书生效。
- [x] **一键自动化门禁（`A8` + `A9` 全绿，5/5 PASS, 0 SKIP）**：
  `node scripts/check-infra-health.mjs --stage=ow --workers-dev=<shadow-hostname>.workers.dev`
  （实测全部通过：HTTP 301→HTTPS、`/` 与 `/honors/lab` 200 + 硬 `CSP: 'self'` + 无 `includeSubDomains` HSTS、缺失 `/assets/*.js` 真 404、`*.workers.dev` 影子站禁用、伪造跨源 `Origin` 打 `/api/v1/events` 返 `403`；另独立验证 `--tlsv1.1` 拒连、`--tlsv1.2` 返回 200）。
- [x] **客户端隐私与评审预览验真**：
  - 首屏及全功能流外部域名请求数 `=== 0`、Cookie `=== 0`、遥测 `localStorage` 写入 `=== 0 B`、控制台报错 `=== 0`；
  - 正常模式下 `POST /api/v1/events` 同源返回 **`202 Accepted`**（实装差异见下，非原草案 `204`），无 `OPTIONS` 预检，响应带 `Cache-Control: no-store` 与全套安全头；
  - 访问 `https://ow-cards.tnyh0330.com/honors/lab?from=work&preview=reviewer`，验证地址栏立即剥离查询参数且默认进入只读 `telemetryDryRun`（不向 `/api/v1/events` 发出真实 D1 写入）；应用内 `hqh` 返航链已按用户决策移除。

### Stage 3：推送主站 `AH` `main` 上线活链并全链路回归 — ✅ 已全部完成（2026-12-08 ～ 2026-12-09）

- [x] 在 Stage 1 与 Stage 2 全绿后，通过 `AH` 构建与测试并推送 `main` 触发 Netlify 生产部署。
- [x] **一键线上活链门禁（`A10` 全绿，3/3 PASS）**：
  `node scripts/check-infra-health.mjs --stage=ah`
  （验证冷访问 `/work` 200、`/projects/ow-cards/` 200 可索引双同标签 CTA 零 `target="_blank"`、`/lab` 与展签页全部 `ow-cards.tnyh0330.com` 入口链接 `200` 闭环）。
- [x] 线上全链路走查 `/work` → `/projects/ow-cards/` → `ow-cards.tnyh0330.com`（主 CTA 与评审 CTA）及浏览器原生 Back，确认零 404、零新标签孤岛、零黑闪。

---

### 五.1 结案验收汇总与已确认实现演进（2026-12-09）

- **全量探针总账**：`--stage=post`（3/3）+ `--stage=cert`（1/1）+ `--stage=ow`（5/5）+ `--stage=ah`（3/3）= **`12/12 PASS, 0 FAIL, 0 SKIP`**；Cloudflare Zone 已锁定 **Custom `Full (strict)`** + **Minimum TLS `1.2`**；Netlify 现网证书为精确 HTTP-01 双域名证（`tnyh0330.com` + `www.tnyh0330.com`，`notAfter=2027-03-09`）。
- **已确认的 3 处实现演进 / 差异（对照 2026-12-06 原 ADR 草案）**：
  1. **`wrangler.jsonc` 采用 `run_worker_first: false`**：刻意替代原草案的 `["/api/*"]` 数组写法，避免触发 Cloudflare `workers-shared` `has_static_routing=true` 绕过 `Sec-Fetch-Mode: navigate` 门禁，从而确保缺失非导航静态分片（如 `/assets/old.js`）落入 Worker 返回真 `404`（`no-store`）而非 `200 index.html`。
  2. **`POST /api/v1/events`（与 `/api/v1/feedback`）实际返回 `202 Accepted`**：返回 `202` + JSON 确认体（`{"ok":true,"accepted":N}`）而非原草案的 `204 No Content`，保持零 `OPTIONS` 预检、`Cache-Control: no-store` 与全套安全头。
  3. **2026-12-09 品牌改版与交互边界调整**：更名为 **《加时纪 OVERTIME》** 并上线中/英/西三语（`0bf11bb`）；按用户明确决策移除应用内全部 `hqh` 返航链（零主站外链由单测守护，保留 `?from=`/`?preview=reviewer` 即时剥离与只读评审模式）；当前 `og:image` 使用自托管 `/og-card.svg`（非原草案 `/og-cover.png`）。
