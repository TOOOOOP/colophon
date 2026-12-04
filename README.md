## 0.4.0（设置规范统一 + 概要列表 + 逐触发引擎增强）

- 空会话不再显示入口按钮：只有已有实际对话内容（或已有概要）的会话才显示「生成总结」。
- 插件显示名统一为 **colophon总结**；基本设置里为「启用 colophon总结」。
- 字号层级全插件统一：模块标题 16px > 子模块 14px > 字段名 13px > 提示 12px。
- 所有选择型配置改为下拉（摘要区块除外）：结果框与下拉列表同宽（236px）、边框使用 `border-l3` 高对比描边，去掉「当前」前缀，保留 ▾ 指示。
- API 摘要设置重组：服务商从已接入的模型读取（中文名），模型为下拉；选择「自定义模型…」时出现模型名称输入框；该模型输入价/输出价改为必填，并给出通俗说明与费用公式。
- 超预算策略新增「直接生成（可能超预算）」；原有「排队确认」「不生成」保留。
- 新增「概要列表」：展示所有已生成概要（标题、时间、引擎、消息数），支持 复制 / 下载 / 删除 / 导出全部；概要保存在插件目录，删除对话不会丢。
- 用量默认展示本周折线图（周一为起点），无调用时显示空态。

## 0.3.0（配置页重做 + 每个触发独立引擎 + 用量折线图）

- 插件显示名改为 **colophon总结**；对话内入口统一叫 **生成总结**。
- 配置页每个分组独立成卡片（圆角描边），分组标题 16px + 主题强调色，字段名 14px，提示 12px。
- 摘要区块从 9 行长列表改为 3 列紧凑开关，勾选态有 ✓ 与强调色描边。
- 触发时机支持**逐个配置生成方式**：跟随全局 / 本地规则 / API 摘要 / 智能结合；全局引擎为本地规则时自动禁用 API 选项（API 前提不满足时给出提示）。
- API 摘要设置重排为「服务商与模型」「计费与预算」两级结构；服务商改为中文下拉「DeepSeek 官方」，模型也改为下拉（deepseek-chat / deepseek-reasoner）。
- 所有选择型配置统一为下拉控件：显示「当前：xxx」并带 ▾ 下拉指示。
- 价格字段改名并补充说明：**模型输入价格 / 模型输出价格**（元 / 百万 token，用于估算费用）。
- 用量区改为折线图 + 统计卡：默认展示**本周**（周一为起点）的 token 趋势，可切换 本小时 / 今天 / 本周 / 本月 / 自定义区间；没有 API 调用时显示空态提示。
- 新增 `GET /api/colophon/usage/series?kind=week|today|month` 与 `?from=&to=` 分桶接口；`triggers.*.engine` 与 `sections` 默认值进入配置模型。

## 0.2.6（入口按钮更明显）

- 输入框上方的入口改成实心感按钮：主题强调色文字与描边、浅色填充、圆角 10px、悬停加深并带投影。
- 左侧加 ✎ 图标、右侧加 ▾ 指示，明确「可点击展开」。
- 无摘要时显示「生成卷末摘要」，有摘要时显示「卷末摘要」。

## 0.2.5（摘要面板排版精修）

- 区块标题加大到 15px 并使用主题强调色，标题前带强调竖条。
- 面板右上角新增 ✕ 关闭按钮。
- 底部操作区与正文用分隔线分开。
- 区块内的条目改为有序编号（1. 2. 3.），不再使用短横线。

## 0.2.4（摘要区块可配置 + 明亮摘要面板）

- 摘要内容改为**区块制**，可在设置页逐项开关：目标 / 结论 / 决策 / 涉及文件 / 完成情况 / 下一步 / 风险与注意 / 关键词 / 待确认问题（默认只开目标、结论、决策、下一步、风险与注意，不再输出中间的已完成动作）。
- 摘要面板改用主题变量配色（浅色主题下为明亮白底），按区块显示带标题的内容，不再是整段黑色等宽文本。
- 对话输入框上方改为明确的「生成卷末摘要」按钮，面板标题栏内直接提供「立即生成 / 重新生成」主按钮。
- 短对话也支持总结：默认门槛降为 2 条消息 / 100 token；阈值仍可在设置页调整。
- 本地规则引擎补上关键词与待确认问题的抽取；API 引擎按所选区块生成对应小节。

# Colophon（卷末）

> 旧书卷末的那一笔，记录这本书由谁写成、在哪一页收束。
> Colophon 给每个对话留下一条**本地的、零 token 的结论摘要**——再次打开旧会话时，先看到它，再决定说什么。

## 它解决什么

长会话再次打开时，Harness 会把整段历史重新送进上下文。colophon 在会话**每轮结束时**（以及空闲、切换会话时）用本地规则抽取"目标 / 结论 / 已完成 / 下一步 / 风险"，写成一个几十行的摘要文件。重新打开该会话时，摘要可直接作为开场参考，**不需要重读整段历史**。

- **默认 `rules` 引擎：0 token、0 API 成本**，纯本地字符串处理（<10ms/轮）。
- **可选 `api` 引擎**（P3）：用模型生成更精炼的摘要，受预算闸门控制，超预算进待确认队列。
- 历史会话在启动时**本地回填**一次（读本地事件日志，无模型调用）。
- 崩溃 / 断电 / 强制结束：每轮落盘 checkpoint + `lifecycle.json` 标记；下次启动检测到"非正常关闭"后自动本地重建，与 Office 自动恢复的预期一致。

## 截图

设置页（引擎 / 触发 / API 预算 / 用量）：

![settings](docs/screenshots/settings.png)

输入框上方的卷末卡片 + 崩溃恢复条：

![composer](docs/screenshots/composer.png)

## 安装

**npm（推荐）**

```bash
dsh plugin --profile <你的 profile> add dsh-colophon
```

> `dsh-colophon@0.1.0` 已发布到 npm；市场条目见 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)。与 billion-context 可共存——colophon 不接管上下文压缩，只做摘要沉淀与读取。

**本地开发 / 手动**

```bash
dsh plugin --profile desktop add /Users/shibuya/Desktop/DeepSeek/colophon
```

或把本目录加进 profile `package.json` 的 `dsh.profile.bundles`：

```json
"dsh-colophon": "link:/Users/shibuya/Desktop/DeepSeek/colophon"
```

没有 pnpm 的环境可手动安装，改两处：

```bash
mkdir -p ~/.dsh/profiles/desktop/node_modules
ln -sfn /Users/shibuya/Desktop/DeepSeek/colophon ~/.dsh/profiles/desktop/node_modules/dsh-colophon
# 1) dependencies 里加 "dsh-colophon": "link:/Users/shibuya/Desktop/DeepSeek/colophon"
# 2) dsh.profile.bundles 末尾加 "dsh-colophon"
# 改完重启 DSH 生效；回滚 = 删除这两处 + 删除软链
```

## 数据目录

`<DSH_HOME>/storages/colophon/`（默认 `~/.dsh/storages/colophon/`）：

```
state.json               会话索引 + API 待确认队列
lifecycle.json           running / clean，用于崩溃检测
checkpoints/<id>.json    每轮覆盖的尾部快照（目标、最新回复、文件足迹、错误）
digests/<id>.json        结论摘要（Markdown + 结构化字段）
usage.jsonl              API 调用账本（rules 引擎不写）
```

以上全部本地文件，不含上传逻辑；删除目录即可清空。

## 配置

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `enabled` | `true` | 总开关 |
| `engine` | `rules` | `rules` 本地免费；`api` 走模型 |
| `api.provider` / `api.model` | `deepseek-official` / `deepseek-chat` | API 引擎的模型（走 `ctx.llm.stream`，复用 Harness 已配置的 provider） |
| `api.maxInputTokens` / `maxOutputTokens` | 32000 / 1024 | 单次摘要的 token 上限 |
| `api.priceInCNYPerM` / `priceOutCNYPerM` | 2 / 8 | 人民币价目（每百万 token） |
| `api.maxCostPerSummaryCNY` | 0.05 | 单次摘要花费上限 |
| `api.dailyTokenBudget` | 200000 | 每日 token 预算 |
| `api.overCap` | `queue` | 超预算：排队待确认 / `skip` 跳过 |
| `triggers.onIdle` / `onSwitch` | `true` / `true` | 空闲 / 切换会话时刷新摘要 |
| `triggers.closeBatch` | `false` | 关闭 DSH 时批量补摘要（默认关闭，开启前会红色提示） |
| `filter.minMessages` / `minTokens` | 20 / 4000 | 太短的会话不生成摘要 |
| `filter.maxAgeDays` | 30 | 回填只处理近 N 天的旧会话 |
| `filter.sessionTypes` | `['root']` | 是否包含 subagent 会话 |
| `retention.digests` / `usageDays` | 500 / 180 | 摘要保留条数 / 账本保留天数 |

## 已实现（P1 · 主机骨架）

- `session/event` 采集 → 每会话尾部状态（用户原文、最新回复、文件足迹、命令、工具错误）
- 每轮 checkpoint（原子写）+ 30s 周期落盘 + `process.on('exit')` 同步落盘
- `rules` 摘要引擎（Markdown，含 目标/结论/决策/涉及文件/已完成/下一步/风险）
- 崩溃检测（`lifecycle.json`）与启动时本地回填（`sessionPersistence.open(id,'read')`）
- 用量账本（token + 人民币，支持 时/日/周/月/自定义 窗口）

## 0.2.0（摘要质量与配置安全）

- `rules` 提取升级：`## 决策` 小节、最后一条「已完成…」段落优先作结论、`- [ ]` 待办自动进下一步、写入文件单列「涉及文件」、规则版本号（旧摘要启动时自动重建）
- 凭据脱敏：`sk-*`、`ghp_*`、`AKIA*`、`Bearer …`、`password=…` 写入摘要前替换为 `[redacted]`
- API 引擎更稳：兼容 JSON 对象回复（字段 goal/conclusion/decisions/done/nextSteps/risks/writes），Markdown 小节继续可用，缺失字段回退本地事实
- 摘要面板新增「下载 Markdown」按钮（直接保存为 `.md` 文件）
- 版本号 0.2.0；测试 38 项全绿

## 0.2.2（设置界面统一设计规范）

- 一套配色贯穿所有控件：文字/弱化/提示三级灰阶，唯一操作色 `#6d97ff`，状态色只用于状态（绿/琥珀/红）。
- 警示提示改为「深底 + 琥珀文字 + 边框」的低饱和样式，不再出现黄色看不清的问题；崩溃提示条改为中性深色。
- 摘要引擎改为分段控件（本地规则 / API 摘要），两种模式的选择一目了然。
- 所有数值设置都带单位：个会话 / 条 / tokens / 元 / 百万 token；批量上限只在开启「关闭时批量生成」时出现，并紧跟提示。
- 设置页统一为「行式表单 + 发丝分隔线 + 卡片标题竖条」的结构，左下角固定「保存修改」主按钮。

## 0.2.1（设置界面可读性）

- 设置页重做：渐变标题卡 + 状态胶囊、强调条卡片、整行可点的开关（带滑动圆钮）、蓝底主按钮「保存修改」、描边次按钮「处理队列」/「查询」
- 所有可点击元素都有明确的按钮形态与悬停反馈，队列为空时「处理队列」自动置灰
- 触发时机、API 预算、用量区间（时/日/周/月/自定义）分组更清晰，警告文案用琥珀色提示条
- 版本号 0.2.1；截图更新至 `docs/screenshots/settings.png`

## 已实现（P2 · 客户端）

- 输入框上方「卷末」胶囊：点击展开摘要面板（Markdown 预览、复制、重新生成）
- 设置页「卷末 · Colophon」分区：引擎/触发/API/预算/筛选/用量卡片 + 自定义时间段
- 崩溃恢复提示条：检测到非正常关闭时显示，确认后隐藏
- HTTP 面：`GET /api/colophon/status`、`/config`、`/summaries`、`/summary?sessionId=`、`/usage?from&to`；`POST /api/colophon/settings`、`/summarize`、`/backfill`、`/queue/run`

## 已实现（P3 · API 引擎）

- 触发点：每轮结束（`turn/end` 防抖 1.2s）、空闲（`agent/status` idle）、切换会话（`onSwitch`）、手动「重新生成」、退出批量（`closeBatch`，需下次启动确认执行）
- 预算闸门按顺序执行：`ctx.llm` 可用 → 单次估算（输入实测 + 输出按上限）≤ `maxCostPerSummaryCNY` → 当日 token 预算 `dailyTokenBudget`；任一不过 **不扣费**，会话进入待确认队列
- 队列原因：`over-cap`（单次超上限）、`daily-budget`（当日预算用尽）、`api-unavailable`（无模型服务）、`close-batch`（退出批量）
- 成功：写入摘要 + 账本记录（真实 usage，含缓存命中），失败：自动回退 `rules` 摘要，0 成本
- 设置页「待确认队列」卡片：显示待处理会话与原因，点「处理队列」调用 `POST /api/colophon/queue/run` 逐条重试
- `closeBatch` 在退出钩子里只做**同步入队**（不阻塞退出）；重启后由用户确认再跑

## 路线图

- **P4**：打包 `.tgz`（pnpm pack）+ `.zip`、npm 发布 `dsh-colophon`、提交 `awesome-dsh-plugin` 市场条目；移除客户端 `data-colophon-loaded` e2e 标记。

## 开发

```bash
node --test 'test/*.test.js'
```

纯本地模块（`lib/text.js`、`lib/collect.js`、`lib/digest.js`、`lib/store.js`、`lib/usage.js`）不依赖 Harness，可独立测试；`lib/app.js` 用 fake ctx 测试接线；`test/client.test.js` 用 `window.__ModuleLoader__` + 轻量 React 桩验证客户端注册。

真机验证（不污染正式 profile）：

```bash
export DSH_HOME=/tmp/colophon-it
# 克隆 desktop profile：复制 package.json / cordis.patch.yml / pnpm-workspace.yaml，
# 把 ~/.dsh/profiles/desktop/node_modules/* 逐个软链，再把本仓库链为 dsh-colophon，
# 并把 dsh-colophon 追加进 dsh.profile.bundles
ELECTRON_RUN_AS_NODE=1 "/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness" \
  "/Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/lib/bin.js" \
  --profile desktop2 --port 55777 --no-open
```

**连接层注意事项**：`ctx.connection.fetch.register` 注册的每条路由都必须显式声明 `requestBody: 'buffered'`（包括 GET）；否则 GET 请求会走 streaming 分支、带 body 构造 `Request` 而返回 400。同一路径的 GET/POST 不能分别注册（精确路由冲突），需要拆成不同路径（本项目：`GET .../config`，`POST .../settings`）。

## License

MIT © shibuya
