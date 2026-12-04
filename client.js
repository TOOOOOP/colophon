/**
 * Client half of Colophon: the 卷末 (digest) chip docked above the composer,
 * the digest panel, the crash-recovery banner and the settings section with
 * token / CNY usage cards.
 *
 * Plain JS on purpose — DSH serves this file directly through the client
 * module loader, so no build step is involved.
 * @module dsh-colophon/client
 */
window.__ModuleLoader__.load({
  id: 'dsh-colophon',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useState } = React

    const NS = 'colophon'
    const COMPOSER_BAR = 'conversation.input.dock'
    const SETTINGS_SECTION = 'settings.section'
    const CRASH_ACK_KEY = 'colophon:crash-ack'

    const zh = (navigator.language || 'zh').toLowerCase().startsWith('zh')
    const DICT = {
      zh: {
        chip: '卷末',
        chipReady: '卷末摘要',
        chipEmpty: '生成卷末摘要',
        panelTitle: '卷末',
        empty: '这条会话还没有卷末：对话太短，或者还没生成。',
        generate: '立即生成',
        regenerate: '重新生成',
        copy: '复制 Markdown',
        copied: '已复制',
        download: '下载 Markdown',
        close: '关闭',
        loading: '读取中…',
        failed: '读取失败：{message}',
        crash: '上次 DSH 没有正常退出，卷末已在本地恢复（0 token）。',
        crashAck: '知道了',
        settingsLabel: '卷末摘要',
        settingsIntro: '规则引擎只读本地日志，不调用模型、不花 token；API 摘要为可选项。',
        engine: '摘要引擎',
        engineRules: '本地规则',
        engineRulesHint: '0 token · 本地生成',
        engineApi: 'API 摘要',
        engineApiHint: '按次调用模型',
        enabled: '启用卷末',
        triggers: '触发时机',
        onIdle: '会话空闲时',
        onSwitch: '切换到其他会话时',
        closeBatch: '关闭 DSH 时批量生成全部会话',
        closeBatchWarn: '批量生成会在退出前集中调用模型；未完成的任务会进入待确认队列。',
        closeBatchMax: '批量上限（会话数）',
        apiSection: 'API 摘要设置（可选）',
        apiNote: 'API 摘要默认关闭；开启后每次调用先检查单次与每日预算。',
        provider: 'Provider',
        model: '模型',
        priceIn: '输入价（元/百万 token）',
        priceOut: '输出价（元/百万 token）',
        perSummaryCap: '单次摘要上限（元）',
        dailyBudget: '每日 token 预算',
        overCap: '超预算时',
        overCapQueue: '排队，下次启动时确认',
        overCapSkip: '直接跳过',
        filter: '会话筛选',
        minMessages: '最少消息数',
        minTokens: '最少 token 数',
        usage: '用量',
        usageHour: '本小时',
        usageDay: '今天',
        usageWeek: '本周',
        usageMonth: '本月',
        usageCustom: '自定义区间',
        from: '起',
        to: '止',
        calls: '{count} 次调用',
        tokensLabel: '{tokens} token',
        localZero: '规则模式 · 0 token',
        save: '保存设置',
        saved: '设置已保存',
        saveFailed: '保存失败：{message}',
        dataRoot: '数据目录',
        queue: '待确认队列',
        queueTitle: '待确认队列',
        queueEmpty: '没有等待确认的会话',
        queueProcess: '处理队列',
        queueRun: '队列已处理',
        apiUnavailable: '当前环境没有可用的模型服务（llm）：API 引擎会回退到本地 rules 摘要，并把它放进待确认队列。',
        statusFailed: '状态读取失败',
        sectionsTitle: '摘要区块',
        sectionsHint: '总结里会出现哪些区块，按需勾选；区块越多，内容越长。',
        secGoal: '目标', secConclusion: '结论', secDecisions: '决策', secFiles: '涉及文件',
        secProgress: '完成情况', secNextSteps: '下一步', secRisks: '风险与注意', secKeywords: '关键词', secQuestions: '待确认问题',
        secGoalHint: '用户最终想要什么', secConclusionHint: '当前状态与结论', secDecisionsHint: '关键决定及理由',
        secFilesHint: '被修改的文件', secProgressHint: '已确认完成的事（中间动作）', secNextStepsHint: '还没做完的事',
        secRisksHint: '报错、限制与未验证假设', secKeywordsHint: '便于检索的短词', secQuestionsHint: '仍需确认的问题',
        basicTitle: '基本设置',
        statusOn: '已启用',
        statusOff: '已暂停',
        settingsSubtitle: '把每次对话的最终结论留在本地；重开会话时先看结论，不必重读整段历史。',
        saveHint: '保存后立即生效，无需重启。',
        note: '注意',
        unitSessions: '个会话',
        unitMessages: '条',
        unitPrice: '元 / 百万 token',
        perSummaryCapHint: '单次调用超过此金额则按右侧策略处理',
        dailyBudgetHint: '每天累计消耗的上限',
        overCapHint: '达到单次/每日上限后的动作',
        minMessagesHint: '低于该消息数的会话不生成',
        minTokensHint: '低于该 token 数的会话不生成',
        queueReason: '原因：{reason}',
        saving: '保存中…',
        rangeEmptyHint: '可查询任意自定义区间；结束时间留空表示到当前时刻。',
        enabledHint: '关闭后不再采集新会话；已有摘要仍可查看。',
        engineHint: 'rules 完全本地，0 token；api 每次生成会调用模型，并受下方预算限制。',
        onIdleHint: '智能体停止后几秒内写出摘要。',
        onSwitchHint: '在另一个会话里开始输入时，先总结上一个会话。',
        apiOn: '已开启',
        apiOff: '未开启',
        apply: '查询',
        rangeInvalid: '时间范围无效（开始时间需早于结束时间）。',
        customHint: '结束时间留空表示到当前时刻。',
        queueHint: '这些会话在花费 token 前等待你确认。',
        save: '保存修改',
      },
      en: {
        chip: 'Colophon',
        chipReady: 'Colophon summary',
        chipEmpty: 'Generate summary',
        panelTitle: 'Colophon',
        empty: 'No digest yet for this session: the conversation is short or nothing was generated.',
        generate: 'Generate now',
        regenerate: 'Regenerate',
        copy: 'Copy Markdown',
        copied: 'Copied',
        download: 'Download',
        close: 'Close',
        loading: 'Loading…',
        failed: 'Failed: {message}',
        crash: 'Last DSH exit was not clean. Digests were rebuilt locally (0 tokens).',
        crashAck: 'Dismiss',
        settingsLabel: 'Colophon',
        settingsIntro: 'The rules engine only reads local logs — no model call, no token spend. API summaries are optional.',
        engine: 'Summary engine',
        engineRules: 'Local rules',
        engineRulesHint: '0 tokens · local',
        engineApi: 'API summary',
        engineApiHint: 'Calls a model per digest',
        enabled: 'Enable Colophon',
        triggers: 'Triggers',
        onIdle: 'When a session goes idle',
        onSwitch: 'When switching to another session',
        closeBatch: 'Batch all sessions when DSH closes',
        closeBatchWarn: 'Batching calls the model right before exit; unfinished work is queued for confirmation.',
        closeBatchMax: 'Batch limit (sessions)',
        apiSection: 'API summary settings (optional)',
        apiNote: 'API summaries are off by default; every call is checked against the per-summary and daily budgets.',
        provider: 'Provider',
        model: 'Model',
        priceIn: 'Input price (CNY / 1M tokens)',
        priceOut: 'Output price (CNY / 1M tokens)',
        perSummaryCap: 'Per-summary cap (CNY)',
        dailyBudget: 'Daily token budget',
        overCap: 'When over budget',
        overCapQueue: 'Queue for next-start confirmation',
        overCapSkip: 'Skip',
        filter: 'Session filter',
        minMessages: 'Minimum messages',
        minTokens: 'Minimum tokens',
        usage: 'Usage',
        usageHour: 'This hour',
        usageDay: 'Today',
        usageWeek: 'This week',
        usageMonth: 'This month',
        usageCustom: 'Custom range',
        from: 'From',
        to: 'To',
        calls: '{count} calls',
        tokensLabel: '{tokens} tokens',
        localZero: 'Rules mode · 0 tokens',
        save: 'Save',
        saved: 'Settings saved',
        saveFailed: 'Save failed: {message}',
        dataRoot: 'Data dir',
        queue: 'Pending queue',
        queueTitle: 'Pending queue',
        queueEmpty: 'Nothing is waiting for confirmation',
        queueProcess: 'Process queue',
        queueRun: 'Queue processed',
        apiUnavailable: 'No model service (llm) is available here: the API engine falls back to local rules digests and queues the session for confirmation.',
        statusFailed: 'Status unavailable',
        sectionsTitle: 'Summary blocks',
        sectionsHint: 'Pick the blocks that appear in the digest; more blocks make it longer.',
        secGoal: 'Goal', secConclusion: 'Conclusion', secDecisions: 'Decisions', secFiles: 'Files',
        secProgress: 'Progress', secNextSteps: 'Next steps', secRisks: 'Risks', secKeywords: 'Keywords', secQuestions: 'Open questions',
        secGoalHint: 'what the user ultimately wants', secConclusionHint: 'current state and result', secDecisionsHint: 'key decisions and why',
        secFilesHint: 'files that were changed', secProgressHint: 'confirmed completed work', secNextStepsHint: 'what is left to do',
        secRisksHint: 'errors, limits, unverified guesses', secKeywordsHint: 'short search terms', secQuestionsHint: 'questions needing confirmation',
        basicTitle: 'Basics',
        statusOn: 'Enabled',
        statusOff: 'Paused',
        settingsSubtitle: 'Keep every conversation’s final conclusion locally. Reopen a session and read the conclusion first — no need to replay the whole history.',
        saveHint: 'Changes take effect immediately after saving.',
        note: 'Note',
        unitSessions: 'sessions',
        unitMessages: 'messages',
        unitPrice: 'CNY / 1M tokens',
        perSummaryCapHint: 'Above this per-call cost, the policy on the right applies',
        dailyBudgetHint: 'Daily token ceiling',
        overCapHint: 'What to do after hitting a cap',
        minMessagesHint: 'Sessions below this are skipped',
        minTokensHint: 'Sessions below this are skipped',
        queueReason: 'Reason: {reason}',
        saving: 'Saving…',
        rangeEmptyHint: 'Any custom range; leave the end empty to use now.',
        enabledHint: 'When off, new sessions are no longer captured; existing digests stay readable.',
        engineHint: 'Local rules cost 0 tokens. The API engine calls a model per digest and is capped by the budgets below.',
        onIdleHint: 'Write the digest a few seconds after the agent stops.',
        onSwitchHint: 'Summarize the previous session when you start typing in another one.',
        apiOn: 'On',
        apiOff: 'Off',
        apply: 'Apply',
        rangeInvalid: 'Pick a valid time range (from ≤ to).',
        customHint: 'Leave the end empty to use the current moment.',
        queueHint: 'Sessions waiting for your confirmation before spending tokens.',
        save: 'Save changes',
      },
    }

    /** Translate a key, interpolating `{name}` placeholders. */

    Object.assign(DICT.zh, {
      chipReady: '生成总结',
      chipEmpty: '生成总结',
      panelTitle: 'colophon总结',
      settingsLabel: 'colophon总结',
      currentLabel: '当前：',
      subtitle: '把每次对话的最终结论留在本地；重开会话时先看结论，不必重读整段历史。',
      apiDisabledHint: 'API 未启用',
      engineLabel: '摘要引擎',
      engineLocal: '本地规则（0 token）',
      engineApi: 'API 摘要',
      engineInherit: '跟随全局',
      engineSmart: '智能结合',
      engineRulesHint: '完全本地生成，不调用模型，不消耗 token。',
      engineApiHint: '调用模型生成更完整的总结；每次调用受下方预算限制。',
      engineApiBlocked: '摘要引擎为“本地规则”，API 未启用；如需 API，请先在上方切换引擎。',
      triggerEngineLabel: '生成方式',
      onIdleHint: '智能体停止后几秒内写出总结。',
      onSwitchHint: '在另一个会话里开始输入时，先总结上一个会话。',
      closeBatchHint: '退出前为最近的会话集中生成总结。',
      batchLimit: '批量上限',
      batchWarn: '注意：退出前集中调用模型会一次性消耗较多 token，超出预算的会进入待确认队列。',
      apiTitle: 'API 摘要设置',
      apiHint: 'API 摘要为可选项；每次调用前会检查单次费用上限与每日 token 预算。',
      apiNeedEngine: '当前引擎为本地规则，以下 API 设置不会生效。',
      apiModelSub: '服务商与模型',
      apiCostSub: '计费与预算',
      apiProviderLabel: '服务商',
      apiProviderHint: '提供模型服务的平台',
      apiModelLabel: '模型名称',
      apiModelHint: '例如 deepseek-chat',
      providerDeepseek: 'DeepSeek 官方',
      inputPrice: '输入价格',
      inputPriceHint: '模型读取内容的价格，按每百万 token 计费，用于估算费用。',
      outputPrice: '输出价格',
      outputPriceHint: '模型生成内容的价格，按每百万 token 计费，用于估算费用。',
      priceUnit: '元 / 百万 token',
      yuan: '元',
      tokens: 'token',
      perSummaryCap: '单次摘要费用上限',
      perSummaryCapHint: '一次总结最多花多少钱，超过就按下面策略处理。',
      dailyBudget: '每日 token 预算',
      dailyBudgetHint: '每天所有 API 摘要合计不超过这个 token 数。',
      overCap: '超出预算时',
      overCapHint: '达到单次或每日上限后的处理方式。',
      overCapQueue: '排队，等我确认',
      overCapSkip: '直接跳过，改用本地',
      filterTitle: '会话筛选',
      minMessages: '最少消息条数',
      minMessagesHint: '短于这个消息数的会话不生成总结。',
      minTokens: '最少 token 数',
      minTokensHint: '估算 token 少于该值的会话不生成总结。',
      unitMessages: '条',
      unitTokens: 'token',
      queueHint: '下面这些会话因为预算上限没有调用模型，等你确认后才会继续。',
      queueEmpty: '没有等待确认的会话',
      processQueue: '处理队列',
      usageTitle: '用量',
      usageApiHint: '只统计 API 摘要的实际调用',
      usageRulesHint: '本地规则不消耗 token',
      rangeHour: '本小时',
      rangeWeek: '本周',
      rangeToday: '今天',
      rangeMonth: '本月',
      rangeCustom: '自定义',
      usageEmpty: '这段时间还没有 API 摘要调用（本地规则不消耗 token）',
      chartAria: 'token 消耗趋势图',
      chartPeak: '峰值',
      chartLast: '最近',
      save: '保存修改',
      saveHint: '保存后立即生效，无需重启。',
      statusOn: '已启用',
      statusOff: '已暂停',
      engineRulesHint: '完全本地生成，不调用模型，不消耗 token。',
    })

    Object.assign(DICT.en, {
      chipReady: 'Generate summary',
      chipEmpty: 'Generate summary',
      panelTitle: 'colophon summary',
      settingsLabel: 'colophon summary',
      currentLabel: 'Current: ',
      subtitle: 'Keep each conversation’s final conclusion on disk; see it first when you reopen the session.',
      apiDisabledHint: 'API off',
      engineLabel: 'Summary engine',
      engineLocal: 'Local rules (0 token)',
      engineApi: 'API summary',
      engineInherit: 'Follow global',
      engineSmart: 'Smart mix',
      engineRulesHint: 'Fully local; no model call, no tokens.',
      engineApiHint: 'Calls the model for richer summaries; every call is budget-gated below.',
      engineApiBlocked: 'The engine is “local rules”, so API is off. Switch the engine above to enable it.',
      triggerEngineLabel: 'Generate with',
      onIdleHint: 'Write the summary a few seconds after the agent stops.',
      onSwitchHint: 'When you start typing in another session, summarize the previous one.',
      closeBatchHint: 'On quit, summarize the most recent sessions.',
      batchLimit: 'Batch limit',
      batchWarn: 'Note: batching calls the model right before quit and can spend a lot at once; over-budget ones wait in the queue.',
      apiTitle: 'API summary settings',
      apiHint: 'Optional. Every call checks the per-summary cost cap and the daily token budget.',
      apiNeedEngine: 'The engine is local rules, so these API settings have no effect.',
      apiModelSub: 'Provider and model',
      apiCostSub: 'Cost and budget',
      apiProviderLabel: 'Provider',
      apiProviderHint: 'Where the model is served from',
      apiModelLabel: 'Model name',
      apiModelHint: 'e.g. deepseek-chat',
      providerDeepseek: 'DeepSeek official',
      inputPrice: 'Input price',
      inputPriceHint: 'What the model charges to read a prompt, per million tokens; used to estimate cost.',
      outputPrice: 'Output price',
      outputPriceHint: 'What the model charges to write a reply, per million tokens; used to estimate cost.',
      priceUnit: 'CNY / M tokens',
      yuan: 'CNY',
      tokens: 'tokens',
      perSummaryCap: 'Cost cap per summary',
      perSummaryCapHint: 'The most one summary may cost; beyond it the policy below applies.',
      dailyBudget: 'Daily token budget',
      dailyBudgetHint: 'All API summaries together stay under this many tokens per day.',
      overCap: 'When over budget',
      overCapHint: 'What to do after hitting the per-summary or daily cap.',
      overCapQueue: 'Queue for my confirmation',
      overCapSkip: 'Skip and use local',
      filterTitle: 'Session filter',
      minMessages: 'Minimum messages',
      minMessagesHint: 'Sessions shorter than this never get a summary.',
      minTokens: 'Minimum tokens',
      minTokensHint: 'Sessions estimated below this are skipped.',
      unitMessages: 'msgs',
      unitTokens: 'tokens',
      queueHint: 'These sessions skipped the model because of the budget cap; they wait for your confirmation.',
      queueEmpty: 'Nothing waiting for confirmation',
      processQueue: 'Process queue',
      usageTitle: 'Usage',
      usageApiHint: 'counts real API summary calls only',
      usageRulesHint: 'local rules spend nothing',
      rangeHour: 'Hour',
      rangeWeek: 'This week',
      rangeToday: 'Today',
      rangeMonth: 'This month',
      rangeCustom: 'Custom',
      usageEmpty: 'No API summaries in this window (local rules spend no tokens)',
      chartAria: 'token usage trend',
      chartPeak: 'Peak',
      chartLast: 'Latest',
      save: 'Save changes',
      saveHint: 'Saves and applies immediately; no restart needed.',
      statusOn: 'Enabled',
      statusOff: 'Paused',
    })

    Object.assign(DICT.zh, {
      chipReady: '生成总结',
      chipEmpty: '生成总结',
      panelTitle: 'colophon总结',
      settingsLabel: 'colophon总结',
      enabled: '启用 colophon总结',
      enabledHint: '关闭后不再采集新会话；已有概要仍可查看与导出。',
      currentLabel: '',
      overCapHint: '超过单次费用上限或每日预算时，这次总结怎么处理。',
      overCapQueue: '排队，等我确认后生成',
      overCapSkip: '不生成（跳过本次）',
      overCapForce: '直接生成（可能超预算）',
      apiProviderLabel: '服务商',
      customModel: '自定义模型…',
      modelName: '模型名称（必填）',
      modelPriceTitle: '该模型价格',
      priceRequired: '请填写模型输入价与输出价（必填）。',
      priceInHint: '模型读入内容的价格。例如每 100 万 token 收 1 元，就填 1。',
      priceOutHint: '模型写出内容的价格。例如每 100 万 token 收 2 元，就填 2。',
      priceFormula: '费用 ≈ 输入 token × 输入价 + 输出 token × 输出价（均按 100 万 token 折算）。',
      summariesTitle: '概要列表',
      summariesHint: '所有已生成的概要都保存在插件目录，删除对话后依然可查、可导出。',
      summariesEmpty: '还没有生成过概要',
      summaryView: '查看',
      summaryDownload: '下载',
      summaryDelete: '删除',
      summaryExportAll: '导出全部',
      summaryDeleted: '已删除',
      confirmDelete: '确定删除这条概要吗？对话本身不受影响。',
      summaryHint: '删除只移除概要文件，不会删除对话。',
      filterTitle: '会话筛选',
    })

    Object.assign(DICT.en, {
      chipReady: 'Generate summary',
      chipEmpty: 'Generate summary',
      panelTitle: 'colophon summary',
      settingsLabel: 'colophon summary',
      enabled: 'Enable colophon summary',
      enabledHint: 'When off, no new summaries are collected; existing ones stay readable.',
      currentLabel: '',
      overCapHint: 'What to do when a summary would exceed the per-summary cap or the daily budget.',
      overCapQueue: 'Queue until I confirm',
      overCapSkip: 'Skip this summary',
      overCapForce: 'Generate anyway (may exceed budget)',
      apiProviderLabel: 'Provider',
      customModel: 'Custom model…',
      modelName: 'Model name (required)',
      modelPriceTitle: 'Price for this model',
      priceRequired: 'Fill in the model input and output prices (required).',
      priceInHint: 'What the model charges to read input. Example: 1 CNY per 1M tokens → 1.',
      priceOutHint: 'What the model charges to write output. Example: 2 CNY per 1M tokens → 2.',
      priceFormula: 'Cost ≈ input tokens × input price + output tokens × output price (per 1M tokens).',
      summariesTitle: 'Summary list',
      summariesHint: 'Every summary lives in the plugin folder; deleting a conversation does not remove it.',
      summariesEmpty: 'No summaries yet',
      summaryView: 'View',
      summaryDownload: 'Download',
      summaryDelete: 'Delete',
      summaryExportAll: 'Export all',
      summaryDeleted: 'Deleted',
      confirmDelete: 'Delete this summary? The conversation itself is untouched.',
      summaryHint: 'Deleting removes only the summary file.',
      filterTitle: 'Session filter',
    })

    function tr(key, params) {
      const text = (DICT[zh ? 'zh' : 'en'][key] ?? key).replace(/\{(\w+)\}/gu, (_, name) => String(params?.[name] ?? ''))
      return text
    }

    /** One authenticated Host call; unwraps `{ ok, value }`. */
    async function callHost(path, options = {}) {
      const response = await fetch(`api/colophon/${path}`, {
        method: options.method ?? 'GET',
        headers: options.body === undefined ? undefined : { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: options.signal,
      })
      const payload = await response.json().catch(() => undefined)
      if (payload === undefined) throw new Error(`HTTP ${response.status}`)
      if (payload.ok !== true) throw new Error(payload.error?.message ?? `HTTP ${response.status}`)
      return payload.value
    }

    const money = value => `¥${(Number(value) || 0).toFixed(4)}`
    const integer = value => (Number(value) || 0).toLocaleString(zh ? 'zh-CN' : 'en-US')

    const styles = {
      chip: {
        display: 'inline-flex', alignItems: 'center', gap: 7, padding: '0 14px', height: 32,
        borderRadius: 10, cursor: 'pointer', fontSize: 13, fontWeight: 600, letterSpacing: '0.01em',
        color: 'var(--dsw-alias-button-primary-fill, #4d6bfe)',
        border: '1px solid color-mix(in srgb, var(--dsw-alias-button-primary-fill, #4d6bfe) 55%, transparent)',
        background: 'color-mix(in srgb, var(--dsw-alias-button-primary-fill, #4d6bfe) 12%, transparent)',
        boxShadow: '0 1px 2px rgba(0,0,0,0.06)', transition: 'background 120ms ease, box-shadow 120ms ease',
      },
      chipHover: {
        background: 'color-mix(in srgb, var(--dsw-alias-button-primary-fill, #4d6bfe) 22%, transparent)',
        boxShadow: '0 2px 10px rgba(0,0,0,0.18)',
      },
      chipOn: {
        border: '1px solid var(--dsw-alias-button-primary-fill, #4d6bfe)',
        background: 'color-mix(in srgb, var(--dsw-alias-button-primary-fill, #4d6bfe) 20%, transparent)',
      },
      chipIcon: { display: 'inline-flex', width: 14, height: 14, alignItems: 'center', justifyContent: 'center', fontSize: 13, lineHeight: 1 },
      dot: { width: 7, height: 7, borderRadius: 999, background: '#4cc38a', display: 'inline-block' },
      dotEmpty: { width: 7, height: 7, borderRadius: 999, background: 'rgba(255,255,255,0.35)', display: 'inline-block' },
      panel: {
        position: 'fixed', right: 16, bottom: 96, width: 380, maxWidth: 'calc(100vw - 32px)',
        maxHeight: '62vh', overflow: 'auto', zIndex: 60, padding: 14,
        background: 'var(--dsw-alias-bg-layer-2, #ffffff)',
        color: 'var(--dsw-alias-label-primary, #1f2329)',
        border: '1px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.12))', borderRadius: 12,
        boxShadow: '0 12px 40px rgba(0,0,0,0.22)', fontSize: 13, lineHeight: 1.55,
      },
      panelHead: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 },
      title: { fontSize: 15, fontWeight: 600, color: 'var(--dsw-alias-label-primary, #1f2329)' },
      digestTitle: {
        fontSize: 15, fontWeight: 650, letterSpacing: '-0.01em',
        color: 'var(--dsw-alias-state-business-primary, #4d6bfe)', marginBottom: 6,
        display: 'flex', alignItems: 'center', gap: 7,
      },
      digestTitleBar: { width: 3, height: 14, borderRadius: 2, background: 'currentColor', display: 'inline-block' },
      digestBlock: { marginTop: 6, paddingTop: 14, borderTop: '1px solid var(--dsw-alias-border-l1, rgba(0,0,0,0.07))' },
      digestPara: { margin: '0 0 6px', fontSize: 13, lineHeight: 1.65, color: 'var(--dsw-alias-label-primary, #1f2329)' },
      digestList: { margin: '4px 0 6px', paddingLeft: 20, fontSize: 13, lineHeight: 1.7, color: 'var(--dsw-alias-label-primary, #1f2329)' },
      digestItem: { marginBottom: 2, paddingLeft: 2 },
      digestBody: {
        whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0, fontFamily: 'inherit',
        fontSize: 13, lineHeight: 1.65, color: 'var(--dsw-alias-label-primary, #1f2329)',
      },
      pre: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0, fontFamily: 'var(--dsh-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)', fontSize: 11, lineHeight: 1.6 },
      actions: {
        display: 'flex', gap: 8, marginTop: 14, paddingTop: 12, flexWrap: 'wrap',
        borderTop: '1px solid var(--dsw-alias-border-l1, rgba(0,0,0,0.07))',
      },
      closeIcon: {
        appearance: 'none', border: 0, background: 'transparent', cursor: 'pointer', marginLeft: 4,
        width: 26, height: 26, borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--dsw-alias-label-tertiary, #8b93a1)', fontSize: 14, lineHeight: 1,
      },
      button: {
        padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)',
        background: 'rgba(255,255,255,0.08)', color: 'inherit', cursor: 'pointer', fontSize: 12,
      },
      muted: { opacity: 0.65 },
      banner: {
        position: 'fixed', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 70,
        display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
        background: 'rgba(24,28,38,0.97)', color: '#dfe7f7', border: '1px solid rgba(109,151,255,0.4)',
        borderRadius: 10, fontSize: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
      },
      field: { display: 'flex', flexDirection: 'column', gap: 3, minWidth: 120 },
      label: { fontSize: 11, opacity: 0.7 },
      input: {
        background: 'rgba(0,0,0,0.28)', color: 'inherit', border: '1px solid rgba(255,255,255,0.18)',
        borderRadius: 6, padding: '3px 6px', fontSize: 12, width: 110,
      },
      row: { display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-end' },
      section: { borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 },
      sectionTitle: { fontSize: 12, fontWeight: 600, opacity: 0.9 },
      check: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 },
      cards: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 },
      card: { border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, padding: '8px 10px' },
      cardValue: { fontSize: 15, fontWeight: 600, marginTop: 2 },
      warn: { color: '#ffd27a', fontSize: 11 },
      ok: { color: '#4cc38a', fontSize: 11 },

      // ---- Design tokens: one palette + one spacing scale for every control ----
      // text / muted / faint    -> three text contrast levels
      // accent                  -> the only "selected / action" color
      // amber / green / red     -> status only, always paired with an icon dot
      page: { display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13, maxWidth: 780, paddingBottom: 6, color: '#e9edf3', lineHeight: 1.55 },
      headCard: {
        display: 'flex', flexDirection: 'column', gap: 8, padding: '18px 18px 16px', borderRadius: 12,
        border: '1px solid rgba(255,255,255,0.08)',
        background: 'linear-gradient(135deg, rgba(109,151,255,0.18), rgba(109,151,255,0.03) 58%, rgba(255,255,255,0.015))',
      },
      headTitle: { fontSize: 17, fontWeight: 650, letterSpacing: '-0.01em' },
      headSub: { fontSize: 12.5, lineHeight: 1.65, color: '#9aa4b5', maxWidth: 600 },
      headMeta: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 },
      pill: { display: 'inline-flex', alignItems: 'center', gap: 6, height: 22, padding: '0 10px', borderRadius: 999, fontSize: 11.5, fontWeight: 600, whiteSpace: 'nowrap', border: '1px solid transparent' },
      pillOn: { background: 'rgba(127,215,162,0.12)', color: '#7fd7a2', borderColor: 'rgba(127,215,162,0.32)' },
      pillOff: { background: 'rgba(255,255,255,0.05)', color: '#9aa4b5', borderColor: 'rgba(255,255,255,0.12)' },
      pillCount: { background: 'rgba(109,151,255,0.12)', color: '#9db9ff', borderColor: 'rgba(109,151,255,0.3)' },
      pillDot: { width: 6, height: 6, borderRadius: 999, display: 'inline-block' },
      card: { borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.026)', overflow: 'hidden' },
      cardHead: { display: 'flex', alignItems: 'center', gap: 8, padding: '11px 14px', borderBottom: '1px solid rgba(255,255,255,0.07)' },
      cardTitle: { display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 650, color: 'var(--dsw-alias-label-primary, #e9edf3)' },
      accentBar: { width: 3, height: 12, borderRadius: 2, background: '#6d97ff', display: 'inline-block' },
      cardMeta: { marginLeft: 'auto', fontSize: 11.5, color: '#76819a' },
      row: { display: 'flex', alignItems: 'center', gap: 16, padding: '12px 14px', minHeight: 46, borderBottom: '1px solid rgba(255,255,255,0.07)', boxSizing: 'border-box' },
      rowLast: { borderBottom: 'none' },
      labelBlock: { display: 'flex', flexDirection: 'column', gap: 3, flex: '1 1 180px', minWidth: 0 },
      label: { fontSize: 13, fontWeight: 500, color: 'var(--dsw-alias-label-primary, #e9edf3)' },
      hint: { fontSize: 11.5, lineHeight: 1.6, color: '#9aa4b5' },
      control: { display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto', flexWrap: 'wrap', justifyContent: 'flex-end' },
      input: {
        height: 34, boxSizing: 'border-box', padding: '0 10px', borderRadius: 8,
        border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(0,0,0,0.28)',
        color: '#e9edf3', fontSize: 12.5, outline: 'none',
      },
      inputNum: { width: 112, textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
      inputText: { width: 168 },
      unit: { fontSize: 11.5, color: '#76819a', whiteSpace: 'nowrap' },
      selectWrap: { position: 'relative', display: 'inline-flex', alignItems: 'center' },
      select: {
        appearance: 'none', WebkitAppearance: 'none', height: 34, boxSizing: 'border-box',
        padding: '0 26px 0 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.14)',
        background: 'rgba(0,0,0,0.28)', color: '#e9edf3', fontSize: 12.5, cursor: 'pointer', outline: 'none',
      },
      chevron: { position: 'absolute', right: 10, pointerEvents: 'none', fontSize: 9, color: '#9aa4b5' },
      segmented: { display: 'inline-flex', gap: 3, padding: 3, borderRadius: 9, background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.1)' },
      segItem: {
        appearance: 'none', border: '1px solid transparent', background: 'transparent', color: '#9aa4b5',
        borderRadius: 7, padding: '5px 11px', cursor: 'pointer', display: 'inline-flex', flexDirection: 'column',
        alignItems: 'flex-start', gap: 1, minWidth: 108, textAlign: 'left',
      },
      segItemOn: { background: 'rgba(109,151,255,0.16)', borderColor: 'rgba(109,151,255,0.5)', color: '#bcd0ff' },
      segTitle: { fontSize: 12.5, fontWeight: 550 },
      segHint: { fontSize: 10.5, color: '#76819a' },
      segHintOn: { color: 'rgba(188,208,255,0.75)' },
      switchRow: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        padding: '12px 14px', minHeight: 52, borderBottom: '1px solid rgba(255,255,255,0.07)',
        cursor: 'pointer', boxSizing: 'border-box', outline: 'none',
      },
      switchRowOn: { background: 'rgba(109,151,255,0.05)' },
      switchTrack: {
        position: 'relative', flex: '0 0 auto', width: 40, height: 23, borderRadius: 999,
        background: 'rgba(255,255,255,0.16)', transition: 'background 140ms ease',
      },
      switchTrackOn: { background: '#5b8cff' },
      switchKnob: {
        position: 'absolute', top: 3, left: 3, width: 17, height: 17, borderRadius: 999,
        background: '#fff', transition: 'transform 140ms ease', boxShadow: '0 1px 3px rgba(0,0,0,0.45)',
      },
      switchKnobOn: { transform: 'translateX(17px)' },
      callout: { display: 'flex', gap: 8, alignItems: 'flex-start', margin: '10px 14px', padding: '9px 11px', borderRadius: 8, fontSize: 11.5, lineHeight: 1.6, border: '1px solid transparent' },
      calloutInfo: { background: 'rgba(109,151,255,0.08)', borderColor: 'rgba(109,151,255,0.28)', color: '#c7d7ff' },
      calloutWarn: { background: 'rgba(238,207,148,0.10)', borderColor: 'rgba(238,207,148,0.34)', color: '#eed7a6' },
      calloutError: { background: 'rgba(255,130,130,0.10)', borderColor: 'rgba(255,130,130,0.30)', color: '#ffb3b3' },
      calloutOk: { background: 'rgba(127,215,162,0.10)', borderColor: 'rgba(127,215,162,0.30)', color: '#8fe0b1' },
      calloutDot: { width: 6, height: 6, borderRadius: 999, marginTop: 6, flex: '0 0 auto' },
      calloutLabel: { fontWeight: 600, marginRight: 4 },
      buttonPrimary: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36,
        minWidth: 108, padding: '0 18px', borderRadius: 9, border: '1px solid #5b8cff',
        background: '#4f7cff', color: '#fff', fontSize: 13, fontWeight: 650, cursor: 'pointer',
        boxShadow: '0 2px 10px rgba(79,124,255,0.35)', boxSizing: 'border-box',
      },
      buttonSecondary: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 34,
        minWidth: 84, padding: '0 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)',
        background: 'rgba(255,255,255,0.045)', color: '#e9edf3', fontSize: 12.5, fontWeight: 550,
        cursor: 'pointer', boxSizing: 'border-box',
      },
      buttonDisabled: { opacity: 0.4, cursor: 'not-allowed', boxShadow: 'none' },
      actionsBar: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, padding: '10px 14px' },
      footer: {
        display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10,
        border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(20,23,30,0.94)',
        backdropFilter: 'blur(8px)', position: 'sticky', bottom: 0, zIndex: 2,
      },
      footerText: { flex: '1 1 auto', fontSize: 11.5, color: '#76819a', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      usageGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, padding: '12px 14px 0' },
      usageCard: { display: 'flex', flexDirection: 'column', gap: 2, padding: '11px 12px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.07)', background: 'rgba(0,0,0,0.2)' },
      usageLabel: { fontSize: 11, color: '#9aa4b5' },
      usageValue: { fontSize: 18, fontWeight: 650, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums' },
      usageMeta: { fontSize: 10.5, color: '#76819a' },
      listRow: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '8px 10px', borderRadius: 8, background: 'rgba(0,0,0,0.2)', fontSize: 12 },
      emptyBox: { margin: '12px 14px 4px', padding: '14px 12px', borderRadius: 9, border: '1px dashed rgba(255,255,255,0.16)', color: '#76819a', fontSize: 11.5, textAlign: 'center' },
      grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: '12px 14px' },
    }

    /** Read/persist the crash banner acknowledgement. */
    function readAck() {
      try { return localStorage.getItem(CRASH_ACK_KEY) } catch { return null }
    }
    function writeAck(value) {
      try { localStorage.setItem(CRASH_ACK_KEY, value) } catch { /* storage disabled */ }
    }

    /** Banner shown when the previous shutdown was unclean. */
    function CrashBanner() {
      const [status, setStatus] = useState(null)
      const [ack, setAck] = useState(readAck)
      useEffect(() => {
        let alive = true
        callHost('status').then(value => { if (alive) setStatus(value) }).catch(() => {})
        return () => { alive = false }
      }, [])
      const crashAt = status?.recovery?.crashAt
      if (status?.recovery?.crashDetected !== true || !crashAt || ack === String(crashAt)) return null
      return h('div', { style: styles.banner, role: 'status' },
        h('span', null, tr('crash')),
        h('button', {
          style: styles.button,
          onClick: () => { writeAck(String(crashAt)); setAck(String(crashAt)) },
        }, tr('crashAck')))
    }

    /** Split a rendered digest Markdown into titled blocks. */
    function parseDigestBlocks(markdown) {
      const out = []
      let current = null
      for (const raw of String(markdown ?? '').split('\n')) {
        const line = raw.trimEnd()
        if (line.startsWith('#')) {
          const heading = line.replace(/^#+\s*/, '').trim()
          if (!heading) continue
          current = { heading, body: [] }
          out.push(current)
          continue
        }
        if (current) current.body.push(line)
      }
      return out
        .map(block => ({ heading: block.heading, body: block.body.join('\n').trim() }))
        .filter(block => block.body !== '' || /^(卷末|Colophon)/i.test(block.heading) === false)
    }

    /** Render one digest block: paragraphs plus a numbered list for bullet lines. */
    function renderDigestBlock(block, key) {
      const nodes = []
      let paragraphs = []
      let items = []
      const flushParagraph = () => {
        if (paragraphs.length > 0) {
          nodes.push(h('p', { key: `p${nodes.length}`, style: styles.digestPara }, paragraphs.join('\n')))
          paragraphs = []
        }
      }
      const flushItems = () => {
        if (items.length > 0) {
          nodes.push(h('ol', { key: `l${nodes.length}`, style: styles.digestList },
            items.map((item, index) => h('li', { key: index, style: styles.digestItem }, item))))
          items = []
        }
      }
      for (const raw of block.body.split('\n')) {
        const line = raw.trim()
        const bullet = line.match(/^[-*•]\s+(.*)$/)
        if (bullet) {
          flushParagraph()
          items.push(bullet[1])
        } else if (line === '') {
          flushParagraph()
          flushItems()
        } else {
          flushItems()
          paragraphs.push(line)
        }
      }
      flushItems()
      flushParagraph()
      return h('div', { key, style: styles.digestBlock },
        h('div', { style: styles.digestTitle }, h('span', { style: styles.digestTitleBar }), block.heading),
        nodes)
    }

    /** The chip + floating digest panel above the composer. */
    function ColophonDock(props) {
      const sessionId = props.sessionId
      const variant = props.variant
      const [open, setOpen] = useState(false)
      const [hovered, setHovered] = useState(false)
      const [loading, setLoading] = useState(false)
      const [digest, setDigest] = useState(null)
      const [error, setError] = useState('')
      const [copied, setCopied] = useState(false)
      const [hint, setHint] = useState(null)

      useEffect(() => {
        if (!sessionId) { setHint(null); return }
        let live = true
        callHost(`session-hint?sessionId=${encodeURIComponent(sessionId)}`)
          .then(value => { if (live) setHint(value ?? null) })
          .catch(() => { if (live) setHint(null) })
        return () => { live = false }
      }, [sessionId])

      const load = useCallback(async () => {
        if (!sessionId) return
        setLoading(true)
        setError('')
        try {
          const value = await callHost(`summary?sessionId=${encodeURIComponent(sessionId)}`)
          setDigest(value?.digest ?? null)
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        } finally {
          setLoading(false)
        }
      }, [sessionId])

      useEffect(() => { if (open) void load() }, [open, load])

      const generate = useCallback(async () => {
        if (!sessionId) return
        setLoading(true)
        setError('')
        try {
          const value = await callHost('summarize', { method: 'POST', body: { sessionId } })
          setDigest(value?.digest ?? null)
          setHint(current => ({ ...(current ?? {}), hasContent: true, hasDigest: true }))
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        } finally {
          setLoading(false)
        }
      }, [sessionId])

      const copy = useCallback(async () => {
        if (!digest?.markdown) return
        try {
          await navigator.clipboard.writeText(digest.markdown)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        } catch { /* clipboard denied */ }
      }, [digest])

      const download = useCallback(() => {
        if (!digest?.markdown) return
        try {
          const blob = new Blob([digest.markdown], { type: 'text/markdown;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = `colophon-${String(sessionId).slice(0, 8)}.md`
          anchor.click()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
        } catch { /* download blocked */ }
      }, [digest, sessionId])

      // New/empty conversations have nothing to summarize; hide the chip.
      const hasContent = props.hasContent === true || hint?.hasContent === true || hint?.hasDigest === true
      if (variant === 'hero' || !sessionId || !hasContent) return null

      const chipStyle = { ...styles.chip, ...(digest ? styles.chipOn : null), ...(hovered ? styles.chipHover : null) }
      const chip = h('button', {
        type: 'button',
        style: chipStyle,
        title: tr('panelTitle'),
        'aria-expanded': open,
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onClick: () => setOpen(current => !current),
      },
        h('span', { style: styles.chipIcon, 'aria-hidden': true }, '✎'),
        h('span', null, digest ? tr('chipReady') : tr('chipEmpty')),
        h('span', { style: { opacity: 0.6, marginLeft: 2, fontSize: 11 } }, '▾'))

      const blocks = digest?.markdown ? parseDigestBlocks(digest.markdown) : []

      const panel = open ? h('div', { style: styles.panel, role: 'dialog', 'aria-label': tr('panelTitle') },
        h('div', { style: styles.panelHead },
          h('span', { style: styles.title }, tr('panelTitle')),
          h('span', { style: { ...styles.muted, marginRight: 'auto' } }, digest?.updatedAt ? new Date(digest.updatedAt).toLocaleString() : ''),
          h('button', { style: { ...styles.buttonPrimary, minWidth: 92, height: 30 }, onClick: () => void generate(), disabled: loading },
            digest ? tr('regenerate') : tr('generate')),
          h('button', {
            style: styles.closeIcon, title: tr('close'), 'aria-label': tr('close'),
            onClick: () => setOpen(false),
          }, '✕')),
        loading ? h('div', { style: styles.muted }, tr('loading'))
          : error ? h('div', { style: styles.warn }, tr('failed', { message: error }))
            : blocks.length > 0
              ? h('div', null, blocks.map((block, index) => renderDigestBlock(block, index)))
              : h('div', { style: styles.muted }, tr('empty')),
        h('div', { style: styles.actions },
          digest?.markdown ? h('button', { style: styles.buttonSecondary, onClick: () => void copy() }, copied ? tr('copied') : tr('copy')) : null,
          digest?.markdown ? h('button', { style: styles.buttonSecondary, onClick: () => void download() }, tr('download')) : null,
          h('button', { style: styles.buttonSecondary, onClick: () => setOpen(false) }, tr('close')))) : null

      return h(React.Fragment, null, h(CrashBanner), h('div', null, chip), panel)
    }

    /** A labelled row: text block on the left, control on the right. */
    // ---- Settings page look: mirrors DSH's own settings design language ----
    // Colors come from the shell's design tokens, so every theme (including the
    // whale-dream skins) keeps readable contrast without hardcoded values.
    const ui = {
      page: {
        display: 'flex', flexDirection: 'column', maxWidth: 760, padding: '2px 0 96px',
        color: 'var(--dsw-alias-label-primary, #e9edf3)', lineHeight: 1.55,
      },
      header: { display: 'flex', flexDirection: 'column', gap: 6, padding: '2px 0 6px' },
      headerRow: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
      title: { fontSize: 19, fontWeight: 650, letterSpacing: '-0.01em' },
      subtitle: { fontSize: 13, lineHeight: 1.6, color: 'var(--dsw-alias-label-tertiary, #8b93a1)', maxWidth: 620 },
      meta: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 12, color: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      group: { display: 'flex', flexDirection: 'column' },
      groupHead: { display: 'flex', alignItems: 'center', gap: 8, padding: '22px 0 2px' },
      groupTitle: { fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-label-secondary, #b7bec9)' },
      groupMeta: { marginLeft: 'auto', fontSize: 12, color: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      row: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24,
        padding: '16px 0', minHeight: 46, boxSizing: 'border-box',
        borderBottom: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.07))',
      },
      rowLast: { borderBottom: 'none' },
      labelBlock: { display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 auto', minWidth: 0 },
      label: { fontSize: 15, fontWeight: 500, color: 'var(--dsw-alias-label-primary, #e9edf3)' },
      hint: { fontSize: 13, lineHeight: 1.55, color: 'var(--dsw-alias-label-tertiary, #8b93a1)' },
      control: { display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto', flexWrap: 'wrap', justifyContent: 'flex-end' },
      input: {
        height: 32, boxSizing: 'border-box', padding: '0 10px', outline: 'none',
        borderRadius: 'var(--dsw-radius-sm, 8px)',
        border: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.10))',
        background: 'var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.05))',
        color: 'var(--dsw-alias-label-primary, #e9edf3)', fontSize: 13,
      },
      inputNum: { width: 96, textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
      inputText: { width: 180 },
      unit: { fontSize: 13, color: 'var(--dsw-alias-label-quaternary, #6d7686)', whiteSpace: 'nowrap' },
      selectWrap: { display: 'inline-flex', alignItems: 'center' },
      select: {
        appearance: 'none', WebkitAppearance: 'none', height: 32, boxSizing: 'border-box',
        padding: '0 28px 0 10px', borderRadius: 'var(--dsw-radius-sm, 8px)', cursor: 'pointer', outline: 'none',
        border: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.10))',
        background: 'var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.05))',
        color: 'var(--dsw-alias-label-primary, #e9edf3)', fontSize: 13,
      },
      chevron: { position: 'absolute', right: 10, pointerEvents: 'none', fontSize: 9, color: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      segmented: {
        display: 'inline-flex', padding: 2, gap: 2, borderRadius: 'var(--dsw-radius-sm, 8px)',
        background: 'var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.05))',
        border: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.08))',
      },
      segItem: {
        appearance: 'none', border: 0, background: 'transparent', cursor: 'pointer', borderRadius: 6,
        padding: '4px 12px', display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1,
        minWidth: 92, textAlign: 'left', color: 'var(--dsw-alias-label-tertiary, #8b93a1)',
      },
      segItemOn: {
        background: 'var(--dsw-alias-interactive-bg-hover, rgba(255,255,255,0.10))',
        color: 'var(--dsw-alias-label-primary, #e9edf3)',
        boxShadow: 'inset 0 0 0 1px var(--dsw-alias-border-l2, rgba(255,255,255,0.12))',
      },
      segTitle: { fontSize: 13, fontWeight: 550, lineHeight: 1.35 },
      segHint: { fontSize: 11, lineHeight: 1.3, color: 'var(--dsw-alias-label-quaternary, #6d7686)', fontWeight: 400 },
      switchRow: { cursor: 'pointer' },
      switchTrack: {
        position: 'relative', flex: '0 0 auto', width: 38, height: 22, borderRadius: 999,
        background: 'var(--dsw-alias-border-l2, rgba(255,255,255,0.20))', transition: 'background 140ms ease',
      },
      switchTrackOn: { background: 'var(--dsw-alias-state-business-primary, #4d6bfe)' },
      switchKnob: {
        position: 'absolute', top: 3, left: 3, width: 16, height: 16, borderRadius: 999,
        background: '#fff', transition: 'transform 140ms ease', boxShadow: '0 1px 2px rgba(0,0,0,0.35)',
      },
      switchKnobOn: { transform: 'translateX(16px)' },
      callout: {
        display: 'flex', gap: 8, alignItems: 'flex-start', margin: '10px 0 14px', padding: '10px 12px',
        borderRadius: 'var(--dsw-radius-sm, 8px)', fontSize: 13, lineHeight: 1.55,
        border: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.08))',
        background: 'var(--dsw-alias-bg-layer-1, rgba(255,255,255,0.04))',
        color: 'var(--dsw-alias-label-secondary, #b7bec9)',
      },
      calloutWarn: {
        borderColor: 'var(--dsw-alias-state-warn-secondary, #6b5836)',
        background: 'color-mix(in srgb, var(--dsw-alias-state-warn-primary, #e6c07a) 12%, transparent)',
        color: 'var(--dsw-alias-state-warn-label, #e8c98f)',
      },
      calloutError: {
        borderColor: 'var(--dsw-alias-state-error-secondary, #5c2b2b)',
        background: 'rgba(239,103,92,0.10)', color: 'var(--dsw-alias-state-error-primary, #ef675c)',
      },
      calloutOk: {
        borderColor: 'var(--dsw-alias-state-success-secondary, #2f5140)',
        background: 'rgba(110,216,137,0.10)', color: 'var(--dsw-alias-state-success-primary, #6ed889)',
      },
      calloutDot: { width: 6, height: 6, borderRadius: 999, marginTop: 6, flex: '0 0 auto' },
      calloutLabel: { fontWeight: 600, marginRight: 4 },
      pill: { display: 'inline-flex', alignItems: 'center', gap: 6, height: 22, padding: '0 9px', borderRadius: 999, fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', border: '1px solid transparent' },
      pillOn: { background: 'rgba(110,216,137,0.12)', color: 'var(--dsw-alias-state-success-primary, #6ed889)', borderColor: 'rgba(110,216,137,0.30)' },
      pillOff: { background: 'var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.05))', color: 'var(--dsw-alias-label-tertiary, #8b93a1)', borderColor: 'var(--dsw-alias-border-l1, rgba(255,255,255,0.08))' },
      pillCount: { background: 'rgba(77,107,254,0.14)', color: 'var(--dsw-alias-label-primary, #e9edf3)', borderColor: 'rgba(77,107,254,0.34)' },
      pillDot: { width: 6, height: 6, borderRadius: 999, display: 'inline-block' },
      buttonPrimary: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 34, minWidth: 108,
        padding: '0 18px', borderRadius: 'var(--dsw-radius-sm, 8px)', cursor: 'pointer', boxSizing: 'border-box',
        border: '1px solid var(--dsw-alias-button-primary-fill, #4d6bfe)',
        background: 'var(--dsw-alias-button-primary-fill, #4d6bfe)',
        color: 'var(--dsw-alias-label-on-color, #fff)', fontSize: 13, fontWeight: 600,
      },
      buttonSecondary: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 32, minWidth: 84,
        padding: '0 14px', borderRadius: 'var(--dsw-radius-sm, 8px)', cursor: 'pointer', boxSizing: 'border-box',
        border: '1px solid var(--dsw-alias-border-l2, rgba(255,255,255,0.14))',
        background: 'var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.05))',
        color: 'var(--dsw-alias-label-primary, #e9edf3)', fontSize: 13, fontWeight: 500,
      },
      buttonDisabled: { opacity: 0.4, cursor: 'not-allowed' },
      footer: {
        display: 'flex', alignItems: 'center', gap: 12, marginTop: 24, paddingTop: 14,
        borderTop: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.07))',
      },
      footerText: { flex: '1 1 auto', fontSize: 13, color: 'var(--dsw-alias-label-quaternary, #6d7686)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      statGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, padding: '12px 0 4px' },
      statCard: {
        display: 'flex', flexDirection: 'column', gap: 2, padding: '12px 14px',
        borderRadius: 'var(--dsw-radius-sm, 8px)',
        background: 'var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1, rgba(255,255,255,0.04)))',
        border: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.07))',
      },
      statLabel: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary, #8b93a1)' },
      statValue: { fontSize: 16, fontWeight: 600, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em', marginTop: 2 },
      statMeta: { fontSize: 12, color: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      queueList: { display: 'flex', flexDirection: 'column' },
      queueRow: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.06))', fontSize: 13 },
      emptyBox: { padding: '14px 0', fontSize: 13, color: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      rangeRow: { display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap', padding: '12px 0 2px' },
      field: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--dsw-alias-label-tertiary, #8b93a1)' },
    }

    /** A labelled row: text block on the left, control on the right. */
    function Row({ children, last, onClick }) {
      return h('div', { style: last ? { ...ui.row, ...ui.rowLast } : ui.row, onClick }, children)
    }

    function LabelBlock({ label, hint }) {
      return h('div', { style: ui.labelBlock },
        h('div', { style: ui.label }, label),
        hint ? h('div', { style: ui.hint }, hint) : null)
    }

    function Group({ title, meta, children }) {
      return h('div', { style: ui.group },
        title
          ? h('div', { style: ui.groupHead },
            h('span', { style: ui.groupTitle }, title),
            meta ? h('span', { style: ui.groupMeta }, meta) : null)
          : null,
        children)
    }

    function SwitchRow({ label, hint, checked, onChange, last }) {
      return h('div', {
        style: last ? { ...ui.row, ...ui.rowLast, ...ui.switchRow } : { ...ui.row, ...ui.switchRow },
        role: 'switch', 'aria-checked': checked, tabIndex: 0,
        onClick: () => onChange(!checked),
        onKeyDown: event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onChange(!checked) } },
      },
        h(LabelBlock, { label, hint }),
        h('div', { style: { ...ui.switchTrack, ...(checked ? ui.switchTrackOn : null) } },
          h('div', { style: { ...ui.switchKnob, ...(checked ? ui.switchKnobOn : null) } })))
    }

    function Segmented({ options, value, onChange }) {
      return h('div', { style: ui.segmented },
        options.map(option => h('button', {
          key: option.value, type: 'button',
          style: option.value === value ? { ...ui.segItem, ...ui.segItemOn } : ui.segItem,
          onClick: () => onChange(option.value),
        },
          h('span', { style: ui.segTitle }, option.label),
          option.hint ? h('span', { style: ui.segHint }, option.hint) : null)))
    }

    function Select({ value, onChange, width, children }) {
      return h('span', { style: ui.selectWrap },
        h('select', { style: { ...ui.select, width: width || 160 }, value, onChange: event => onChange(event.target.value) }, children),
        h('span', { style: ui.chevron }, '▾'))
    }

    function NumberRow({ label, hint, value, onChange, step, unit, last }) {
      return h(Row, { last },
        h(LabelBlock, { label, hint }),
        h('div', { style: ui.control },
          h('input', {
            style: { ...ui.input, ...ui.inputNum }, type: 'number', step: step || 1,
            value: value ?? '', onChange: event => onChange(Number(event.target.value)),
          }),
          unit ? h('span', { style: ui.unit }, unit) : null))
    }

    function TextRow({ label, hint, value, onChange, placeholder, width, last }) {
      return h(Row, { last },
        h(LabelBlock, { label, hint }),
        h('div', { style: ui.control },
          h('input', {
            style: { ...ui.input, width: width || 180 }, type: 'text', value: value ?? '', placeholder,
            onChange: event => onChange(event.target.value),
          })))
    }

    function Callout({ tone = 'info', label, children }) {
      const toneStyle = tone === 'warn' ? ui.calloutWarn : tone === 'error' ? ui.calloutError : tone === 'ok' ? ui.calloutOk : null
      return h('div', { style: toneStyle ? { ...ui.callout, ...toneStyle } : ui.callout, role: 'note' },
        h('span', { style: { ...ui.calloutDot, background: 'currentColor' } }),
        h('span', null,
          label ? h('span', { style: ui.calloutLabel }, label) : null,
          children))
    }

    function StatusPill({ on, onText, offText, count }) {
      const style = count ? { ...ui.pill, ...ui.pillCount } : on ? { ...ui.pill, ...ui.pillOn } : { ...ui.pill, ...ui.pillOff }
      return h('span', { style },
        h('span', { style: { ...ui.pillDot, background: 'currentColor', opacity: on || count ? 1 : 0.6 } }),
        count ? onText : on ? onText : offText)
    }
    /** Digest blocks the user can include, in presentation order. */

    Object.assign(ui, {
      page: { display: 'flex', flexDirection: 'column', maxWidth: 760, padding: '2px 0 40px', gap: 12, color: 'var(--dsw-alias-label-primary, #e9edf3)' },
      header: { display: 'flex', flexDirection: 'column', gap: 5, padding: '2px 0 4px' },
      title: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 20, fontWeight: 700, letterSpacing: '-0.01em' },
      subtitle: { fontSize: 13, lineHeight: 1.6, color: 'var(--dsw-alias-label-tertiary, #8b93a1)' },
      meta: { fontSize: 12, color: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      card: { background: 'var(--dsw-alias-bg-layer-1, rgba(255,255,255,0.028))', border: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.08))', borderRadius: 12, padding: '14px 16px 8px' },
      cardMuted: { opacity: 0.75 },
      cardTitle: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 700, color: 'var(--dsw-alias-state-business-primary, #6d97ff)', padding: '2px 0 2px' },
      cardTitleBar: { width: 3, height: 16, borderRadius: 2, background: 'currentColor' },
      cardHint: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary, #8b93a1)', padding: '2px 0 2px', lineHeight: 1.5 },
      cardRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 18, padding: '12px 0', borderTop: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.055))' },
      rowMain: { display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: '1 1 auto' },
      rowSide: { display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto' },
      label: { fontSize: 14, fontWeight: 500, color: 'var(--dsw-alias-label-primary, #e9edf3)' },
      labelSm: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary, #8b93a1)' },
      hint: { fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary, #8b93a1)' },
      input: { height: 32, padding: '0 10px', border: '1px solid var(--dsw-alias-border-l2, rgba(255,255,255,0.14))', borderRadius: 8, background: 'var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.05))', color: 'var(--dsw-alias-label-primary, #e9edf3)', fontSize: 13, outline: 'none', width: 120, boxSizing: 'border-box' },
      inputDisabled: { opacity: 0.55 },
      chipGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, padding: '12px 0 10px' },
      secChip: { height: 32, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 10px', border: '1px solid var(--dsw-alias-border-l2, rgba(255,255,255,0.14))', borderRadius: 8, background: 'transparent', color: 'var(--dsw-alias-label-secondary, #b7bec9)', fontSize: 13, cursor: 'pointer' },
      secChipOn: { border: '1px solid var(--dsw-alias-state-business-primary, #6d97ff)', color: 'var(--dsw-alias-state-business-primary, #6d97ff)', background: 'color-mix(in srgb, var(--dsw-alias-state-business-primary, #6d97ff) 12%, transparent)' },
      secChipMark: { width: 12, textAlign: 'center', fontSize: 12 },
      enginePick: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 },
      enginePickLabel: { fontSize: 12, color: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      batchNum: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 },
      subGroup: { marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.055))', fontSize: 14, fontWeight: 600, color: 'var(--dsw-alias-label-secondary, #b7bec9)' },
      ddWrap: { position: 'relative' },
      dd: { height: 34, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 10px', border: '1px solid var(--dsw-alias-border-l3, rgba(255,255,255,0.28))', borderRadius: 8, background: 'var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.05))', color: 'var(--dsw-alias-label-primary, #e9edf3)', fontSize: 13, cursor: 'pointer', width: 236, justifyContent: 'space-between' },
      ddDisabled: { opacity: 0.55, cursor: 'not-allowed' },
      ddCurrent: { fontSize: 12, color: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      ddValue: { fontSize: 13, fontWeight: 500 },
      ddChevron: { marginLeft: 'auto', fontSize: 11, color: 'var(--dsw-alias-label-tertiary, #8b93a1)' },
      ddList: { position: 'absolute', top: 38, right: 0, width: 236, padding: 4, borderRadius: 10, border: '1px solid var(--dsw-alias-border-l3, rgba(255,255,255,0.28))', background: 'var(--dsw-alias-bg-layer-2, #1f2329)', boxShadow: '0 12px 32px rgba(0,0,0,0.35)', zIndex: 30 },
      ddItem: { display: 'flex', alignItems: 'center', gap: 6, width: '100%', height: 32, padding: '0 8px', border: 0, borderRadius: 6, background: 'transparent', color: 'var(--dsw-alias-label-primary, #e9edf3)', fontSize: 13, cursor: 'pointer', textAlign: 'left' },
      ddItemOn: { background: 'color-mix(in srgb, var(--dsw-alias-state-business-primary, #6d97ff) 16%, transparent)', color: 'var(--dsw-alias-state-business-primary, #6d97ff)' },
      ddItemCheck: { width: 12, textAlign: 'center', fontSize: 12 },
      usageHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '8px 0 4px', flexWrap: 'wrap' },
      tabs: { display: 'inline-flex', gap: 2, padding: 2, borderRadius: 8, background: 'var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.05))' },
      tab: { height: 28, padding: '0 10px', border: 0, borderRadius: 6, background: 'transparent', color: 'var(--dsw-alias-label-tertiary, #8b93a1)', fontSize: 12, cursor: 'pointer' },
      tabOn: { background: 'color-mix(in srgb, var(--dsw-alias-state-business-primary, #6d97ff) 16%, transparent)', color: 'var(--dsw-alias-state-business-primary, #6d97ff)', fontWeight: 600 },
      customRow: { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0 8px', flexWrap: 'wrap' },
      chart: { display: 'block', width: '100%', height: 160, marginTop: 6 },
      chartArea: { fill: 'color-mix(in srgb, var(--dsw-alias-state-business-primary, #6d97ff) 16%, transparent)', stroke: 'none' },
      chartLine: { fill: 'none', stroke: 'var(--dsw-alias-state-business-primary, #6d97ff)', strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' },
      chartDot: { fill: 'var(--dsw-alias-state-business-primary, #6d97ff)' },
      chartAxis: { fontSize: 10, fill: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      chartFoot: { display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--dsw-alias-label-quaternary, #6d7686)', padding: '2px 2px 6px' },
      chartEmpty: { padding: '20px 0', marginTop: 8, border: '1px dashed var(--dsw-alias-border-l2, rgba(255,255,255,0.14))', borderRadius: 10, fontSize: 13, color: 'var(--dsw-alias-label-quaternary, #6d7686)', textAlign: 'center' },
      statGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, padding: '10px 0 6px' },
      statCard: { background: 'var(--dsw-alias-bg-layer-1, rgba(255,255,255,0.028))', border: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.08))', borderRadius: 10, padding: '10px 12px' },
      statLabel: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary, #8b93a1)' },
      statValue: { fontSize: 18, fontWeight: 650, margin: '4px 0 2px' },
      statFoot: { fontSize: 12, color: 'var(--dsw-alias-label-quaternary, #6d7686)' },
      queueEmpty: { margin: '8px 0', padding: '12px 0', border: '1px dashed var(--dsw-alias-border-l2, rgba(255,255,255,0.14))', borderRadius: 10, fontSize: 12, color: 'var(--dsw-alias-label-quaternary, #6d7686)', textAlign: 'center' },
      queueRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '9px 0', borderTop: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.055))', fontSize: 12 },
      queueTitle: { fontFamily: 'ui-monospace, monospace', fontSize: 11, color: 'var(--dsw-alias-label-secondary, #b7bec9)' },
      queueReason: { color: 'var(--dsw-alias-state-warn-label, #eed7a6)' },
      inlineActions: { display: 'flex', justifyContent: 'flex-end', padding: '10px 0 8px' },
      buttonPrimary: { height: 32, padding: '0 16px', border: 0, borderRadius: 8, background: 'var(--dsw-alias-button-primary-fill, #4f7cff)', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' },
      buttonSecondary: { height: 30, padding: '0 12px', border: '1px solid var(--dsw-alias-border-l2, rgba(255,255,255,0.14))', borderRadius: 8, background: 'transparent', color: 'var(--dsw-alias-label-primary, #e9edf3)', fontSize: 12, cursor: 'pointer' },
      buttonDisabled: { opacity: 0.5, cursor: 'not-allowed', boxShadow: 'none' },
      footer: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4, paddingTop: 12, borderTop: '1px solid var(--dsw-alias-border-l1, rgba(255,255,255,0.08))' },
      footerOk: { fontSize: 12, color: 'var(--dsw-alias-state-success-primary, #7fd7a2)' },
      footerBad: { fontSize: 12, color: 'var(--dsw-alias-state-error-primary, #ffb3b3)' },
      loading: { padding: '24px 0', fontSize: 13, color: 'var(--dsw-alias-label-tertiary, #8b93a1)' },
    })

    /** Small status pill. */
    function Pill({ on, onText, offText, count }) {
      return h('span', {
        style: {
          display: 'inline-flex', alignItems: 'center', gap: 5, padding: '1px 8px', borderRadius: 999,
          fontSize: 12, fontWeight: 500,
          color: on ? 'var(--dsw-alias-state-success-primary, #7fd7a2)' : 'var(--dsw-alias-label-tertiary, #8b93a1)',
          background: on ? 'rgba(127,215,162,0.12)' : 'rgba(255,255,255,0.06)',
        },
      }, typeof count === 'number' ? count : (on ? (onText ?? tr('statusOn')) : (offText ?? tr('statusOff'))))
    }

    /** One compact numeric input with an optional unit suffix. */
    function NumberInput({ value, onChange, step = 1, min, max, unit, disabled }) {
      return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
        h('input', {
          type: 'number', value, step, min, max, disabled,
          style: { ...ui.input, width: 120, ...(disabled ? ui.inputDisabled : null) },
          onChange: event => onChange(event.target.value),
        }),
        unit ? h('span', { style: ui.labelSm }, unit) : null)
    }

    const SECTION_META = [
      ['goal', 'secGoal', 'secGoalHint'],
      ['conclusion', 'secConclusion', 'secConclusionHint'],
      ['decisions', 'secDecisions', 'secDecisionsHint'],
      ['files', 'secFiles', 'secFilesHint'],
      ['progress', 'secProgress', 'secProgressHint'],
      ['nextSteps', 'secNextSteps', 'secNextStepsHint'],
      ['risks', 'secRisks', 'secRisksHint'],
      ['keywords', 'secKeywords', 'secKeywordsHint'],
      ['questions', 'secQuestions', 'secQuestionsHint'],
    ]

    /** One selectable control with an explicit "当前" marker and a chevron. */
    function Dropdown({ value, options, onChange, disabled }) {
      const [open, setOpen] = useState(false)
      const selected = options.find(option => option.value === value) ?? options[0]
      const style = { ...ui.dd, ...(disabled ? ui.ddDisabled : null) }
      return h('div', { style: ui.ddWrap },
        h('button', {
          type: 'button', style,
          'aria-haspopup': 'listbox', 'aria-expanded': open,
          disabled,
          onClick: () => setOpen(current => !current),
        },
          h('span', { style: ui.ddValue }, selected?.label ?? ''),
          h('span', { style: ui.ddChevron, 'aria-hidden': true }, '▾')),
        open ? h('div', { style: ui.ddList, role: 'listbox' },
          options.map(option => h('button', {
            key: option.value,
            type: 'button',
            role: 'option',
            'aria-selected': option.value === value,
            style: { ...ui.ddItem, ...(option.value === value ? ui.ddItemOn : null) },
            onClick: () => { setOpen(false); onChange(option.value) },
          },
            h('span', { style: ui.ddItemCheck }, option.value === value ? '✓' : ''),
            h('span', null, option.label)))) : null)
    }

    /** Daily token line chart (SVG), zero-token weeks show a hint instead. */
    function UsageChart({ points, empty }) {
      const total = Array.isArray(points) ? points.reduce((sum, point) => sum + (Number(point.tokens) || 0), 0) : 0
      if (!Array.isArray(points) || points.length === 0 || total === 0) return h('div', { style: ui.chartEmpty }, empty)
      const max = Math.max(1, ...points.map(point => point.tokens))
      const width = 640
      const height = 150
      const padX = 8
      const padY = 12
      const stepX = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0
      const x = index => padX + stepX * index
      const y = tokens => height - padY - (tokens / max) * (height - padY * 2)
      const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(point.tokens).toFixed(1)}`).join(' ')
      const area = `${line} L${x(points.length - 1).toFixed(1)},${height - padY} L${x(0).toFixed(1)},${height - padY} Z`
      const formatDay = t => {
        const date = new Date(t)
        return `${date.getMonth() + 1}/${date.getDate()}`
      }
      const last = points[points.length - 1]
      return h('div', null,
        h('svg', { viewBox: `0 0 ${width} ${height}`, style: ui.chart, role: 'img', 'aria-label': tr('chartAria') },
          h('path', { d: area, style: ui.chartArea }),
          h('path', { d: line, style: ui.chartLine }),
          points.map((point, index) => h('circle', {
            key: index, cx: x(index), cy: y(point.tokens), r: 2.5, style: ui.chartDot,
            title: `${formatDay(point.t)} · ${point.tokens.toLocaleString()} token · ¥${Number(point.costCNY || 0).toFixed(4)}`,
          })),
          h('text', { x: padX, y: height - 1, style: ui.chartAxis }, formatDay(points[0].t)),
          h('text', { x: width - padX, y: height - 1, style: ui.chartAxis, textAnchor: 'end' }, formatDay(last.t))),
        h('div', { style: ui.chartFoot },
          h('span', null, `${tr('chartPeak')} ${max.toLocaleString()} token`),
          h('span', null, `${tr('chartLast')} ${last.tokens.toLocaleString()} token`)))
    }

    /** Settings page: bordered cards, accent group titles, per-field controls. */
    function ColophonSettings() {
      const [form, setForm] = useState(null)
      const [status, setStatus] = useState(null)
      const [statistics, setStatistics] = useState(null)
      const [series, setSeries] = useState(null)
      const [rangeKind, setRangeKind] = useState('week')
      const [range, setRange] = useState({ from: '', to: '' })
      const [message, setMessage] = useState('')
      const [failed, setFailed] = useState('')
      const [saving, setSaving] = useState(false)
      const [models, setModels] = useState(null)
      const [summaries, setSummaries] = useState([])
      const [summaryBusy, setSummaryBusy] = useState('')

      const withCustomQuery = useCallback(async () => {
        const params = new URLSearchParams()
        if (rangeKind === 'custom') {
          const from = Date.parse(range.from)
          const to = range.to ? Date.parse(range.to) : Date.now()
          if (!Number.isFinite(from)) return null
          params.set('from', String(from))
          params.set('to', String(Math.min(to, Date.now())))
        }
        return callHost(`usage/series${params.toString() ? `?${params}` : ''}`)
      }, [rangeKind, range])

      const loadSeries = useCallback(async () => {
        try {
          if (rangeKind === 'custom') {
            const data = await withCustomQuery()
            if (data) setSeries({ bucket: 'day', points: data.points, from: data.from, to: data.to })
            return
          }
          setSeries(await callHost(`usage/series?kind=${rangeKind}`))
        } catch (cause) {
          setSeries({ bucket: 'day', points: [] })
          setFailed(String(cause?.message ?? cause))
        }
      }, [rangeKind, withCustomQuery])

      useEffect(() => {
        let alive = true
        void (async () => {
          try {
            const [config, stats, catalog, list] = await Promise.all([
              callHost('config'), callHost('status'), callHost('models').catch(() => null), callHost('summaries?limit=200').catch(() => ({ digests: [] })),
            ])
            if (!alive) return
            setForm(config.config)
            setStatus(stats)
            setModels(catalog)
            setSummaries(list?.digests ?? [])
          } catch (cause) {
            if (alive) setFailed(String(cause?.message ?? cause))
          }
        })()
        return () => { alive = false }
      }, [])

      useEffect(() => { void loadSeries() }, [loadSeries])

      useEffect(() => {
        void callHost('usage').then(setStatistics).catch(() => {})
      }, [series])

      const update = (section, key, value) => {
        setForm(current => (current ? { ...current, [section]: { ...current[section], [key]: value } } : current))
        setMessage('')
      }
      const updateTop = (key, value) => {
        setForm(current => (current ? { ...current, [key]: value } : current))
        setMessage('')
      }
      const updateTrigger = (key, patch) => {
        setForm(current => {
          if (!current) return current
          const triggers = { ...current.triggers }
          const item = typeof triggers[key] === 'boolean' ? { enabled: triggers[key], engine: 'inherit' } : triggers[key]
          triggers[key] = { ...item, ...patch }
          return { ...current, triggers }
        })
        setMessage('')
      }
      const toggleSection = (id) => {
        setForm(current => {
          if (!current) return current
          const list = Array.isArray(current.sections) ? current.sections : []
          const next = list.includes(id) ? list.filter(item => item !== id) : [...list, id]
          return { ...current, sections: next }
        })
        setMessage('')
      }
      const save = async () => {
        if (!form) return
        if (form.engine === 'api') {
          const priceIn = Number(form.api?.priceInCNYPerM)
          const priceOut = Number(form.api?.priceOutCNYPerM)
          const modelName = String(form.api?.model ?? '').trim()
          if (!Number.isFinite(priceIn) || priceIn <= 0 || !Number.isFinite(priceOut) || priceOut <= 0) {
            setFailed(tr('priceRequired'))
            return
          }
          if (modelName === '') {
            setFailed(tr('modelName') )
            return
          }
        }
        setSaving(true)
        setFailed('')
        try {
          const patch = {
            enabled: form.enabled,
            engine: form.engine,
            sections: form.sections,
            api: form.api,
            triggers: form.triggers,
            filter: form.filter,
          }
          const result = await callHost('config', { method: 'POST', body: patch })
          setForm(result.config)
          setMessage(tr('saved'))
          void callHost('status').then(setStatus).catch(() => {})
          void callHost('summaries?limit=200').then(value => setSummaries(value?.digests ?? [])).catch(() => {})
        } catch (cause) {
          setFailed(String(cause?.message ?? cause))
        } finally {
          setSaving(false)
        }
      }

      if (failed) return h('div', { style: ui.page }, h(Callout, { tone: 'error' }, failed))
      if (!form) return h('div', { style: ui.page }, h('div', { style: ui.loading }, tr('loading')))

      const apiEnabled = form.engine === 'api'
      const providerList = (models?.providers?.length ? models.providers : [{
        id: 'deepseek-official', title: tr('providerDeepseek'),
        models: [{ id: 'deepseek-chat', label: 'deepseek-chat' }, { id: 'deepseek-reasoner', label: 'deepseek-reasoner' }],
      }])
      const currentProvider = providerList.find(provider => provider.id === form.api.provider) ?? providerList[0]
      const providerOptions = providerList.map(provider => ({ value: provider.id, label: provider.title || provider.id }))
      const providerModels = currentProvider?.models ?? []
      const isCustomModel = !providerModels.some(model => model.id === form.api.model)
      const modelOptions = [
        ...providerModels.map(model => ({ value: model.id, label: model.label || model.id })),
        { value: '__custom', label: tr('customModel') },
      ]
      const downloadText = (text, name) => {
        if (!text) return
        try {
          const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = name
          anchor.click()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
        } catch { /* download blocked */ }
      }
      const exportAll = async () => {
        setSummaryBusy('all')
        try {
          const value = await callHost('summary/export')
          downloadText(value?.markdown ?? '', `colophon-${Date.now()}.md`)
        } catch (cause) { setFailed(String(cause?.message ?? cause)) } finally { setSummaryBusy('') }
      }
      const exportOne = async (sessionId) => {
        setSummaryBusy(sessionId)
        try {
          const value = await callHost(`summary/export?sessionId=${encodeURIComponent(sessionId)}`)
          downloadText(value?.markdown ?? '', `colophon-${String(sessionId).slice(0, 8)}.md`)
        } catch (cause) { setFailed(String(cause?.message ?? cause)) } finally { setSummaryBusy('') }
      }
      const copyOne = async (sessionId) => {
        setSummaryBusy(sessionId)
        try {
          const value = await callHost(`summary/export?sessionId=${encodeURIComponent(sessionId)}`)
          await navigator.clipboard.writeText(value?.markdown ?? '')
          setMessage(tr('copied'))
        } catch (cause) { setFailed(String(cause?.message ?? cause)) } finally { setSummaryBusy('') }
      }
      const removeOne = async (sessionId) => {
        if (!window.confirm(tr('confirmDelete'))) return
        setSummaryBusy(sessionId)
        try {
          await callHost('summary/delete', { method: 'POST', body: { sessionId } })
          setSummaries(current => current.filter(row => row.sessionId !== sessionId))
          setMessage(tr('summaryDeleted'))
        } catch (cause) { setFailed(String(cause?.message ?? cause)) } finally { setSummaryBusy('') }
      }
      const triggerEngineOptions = [
        { value: 'inherit', label: tr('engineInherit') },
        ...(apiEnabled ? [{ value: 'api', label: tr('engineApi') }, { value: 'smart', label: tr('engineSmart') }] : []),
        { value: 'rules', label: tr('engineLocal') },
      ]
      const sectionChips = SECTION_META.map(([id, labelKey]) => {
        const on = (form.sections ?? []).includes(id)
        return h('button', {
          key: id,
          type: 'button',
          'aria-pressed': on,
          style: on ? { ...ui.secChip, ...ui.secChipOn } : ui.secChip,
          onClick: () => toggleSection(id),
        }, h('span', { style: ui.secChipMark }, on ? '✓' : ''), tr(labelKey))
      })

      const rangeTabs = [['week', 'rangeWeek'], ['today', 'rangeToday'], ['month', 'rangeMonth'], ['custom', 'rangeCustom']]

      const triggerRow = (key, titleKey, hintKey, extra) => {
        const item = typeof form.triggers[key] === 'boolean'
          ? { enabled: form.triggers[key], engine: 'inherit' }
          : form.triggers[key]
        return h('div', { key, style: ui.cardRow },
          h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr(titleKey)),
            h('div', { style: ui.hint }, tr(hintKey)),
            apiEnabled ? h('div', { style: ui.enginePick },
              h('span', { style: ui.enginePickLabel }, tr('triggerEngineLabel')),
              h(Dropdown, {
                value: item.engine ?? 'inherit',
                options: triggerEngineOptions,
                onChange: value => updateTrigger(key, { engine: value }),
              })) : h('div', { style: ui.hint }, tr('engineApiBlocked'))),
          h('div', { style: ui.rowSide },
            extra,
            h(SwitchRow, {
              label: '', checked: item.enabled !== false, last: true,
              onChange: () => updateTrigger(key, { enabled: item.enabled === false }),
            })))
      }

      return h('div', { style: ui.page },
        h('div', { style: ui.header },
          h('div', { style: ui.title }, tr('settingsLabel'), h(Pill, { on: form.enabled })),
          h('div', { style: ui.subtitle }, tr('subtitle')),
          h('div', { style: ui.meta }, status?.dataRoot ? `${tr('dataRoot')}：${status.dataRoot}` : '',
            apiEnabled ? null : h('span', { style: { marginLeft: 10 } }, tr('apiDisabledHint')))),

        h('section', { style: ui.card },
          h('div', { style: ui.cardTitle }, h('span', { style: ui.cardTitleBar }), tr('basicTitle')),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('enabled')),
            h('div', { style: ui.hint }, tr('enabledHint'))),
            h('div', { style: ui.rowSide }, h(SwitchRow, { label: '', checked: form.enabled, last: true, onChange: () => updateTop('enabled', !form.enabled) }))),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('engineLabel')),
            h('div', { style: ui.hint }, form.engine === 'api' ? tr('engineApiHint') : tr('engineRulesHint'))),
            h(Dropdown, {
              value: form.engine,
              options: [{ value: 'rules', label: tr('engineLocal') }, { value: 'api', label: tr('engineApi') }],
              onChange: value => updateTop('engine', value),
            }))),

        h('section', { style: ui.card },
          h('div', { style: ui.cardTitle }, h('span', { style: ui.cardTitleBar }), tr('sectionsTitle')),
          h('div', { style: ui.cardHint }, tr('sectionsHint')),
          h('div', { style: ui.chipGrid }, sectionChips)),

        h('section', { style: ui.card },
          h('div', { style: ui.cardTitle }, h('span', { style: ui.cardTitleBar }), tr('triggers')),
          triggerRow('onIdle', 'onIdle', 'onIdleHint'),
          triggerRow('onSwitch', 'onSwitch', 'onSwitchHint'),
          h('div', { style: ui.cardRow },
            h('div', { style: ui.rowMain },
              h('div', { style: ui.label }, tr('closeBatch')),
              h('div', { style: ui.hint }, tr('closeBatchHint')),
              form.triggers.closeBatch?.enabled ? h('div', { style: ui.batchNum },
                h('span', { style: ui.labelSm }, tr('batchLimit')),
                h(NumberInput, {
                  value: form.triggers.closeBatchMaxSessions ?? 10, min: 1, max: 50,
                  onChange: value => setForm(current => current ? { ...current, triggers: { ...current.triggers, closeBatchMaxSessions: Number(value) || 10 } } : current),
                })) : null,
              form.triggers.closeBatch?.enabled ? h(Callout, { tone: 'warn' }, tr('batchWarn')) : null),
            h('div', { style: ui.rowSide },
              h(SwitchRow, { label: '', checked: form.triggers.closeBatch?.enabled === true, last: true, onChange: () => updateTrigger('closeBatch', { enabled: !form.triggers.closeBatch?.enabled }) })))),

        h('section', { style: ui.card, ...(apiEnabled ? null : ui.cardMuted) },
          h('div', { style: ui.cardTitle }, h('span', { style: ui.cardTitleBar }), tr('apiTitle')),
          h('div', { style: ui.cardHint }, apiEnabled ? tr('apiHint') : tr('apiNeedEngine')),
          h('div', { style: ui.subGroup }, tr('apiModelSub')),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('apiProviderLabel')), h('div', { style: ui.hint }, tr('apiProviderHint'))),
            h(Dropdown, {
              value: currentProvider?.id ?? 'deepseek-official',
              options: providerOptions,
              onChange: value => {
                const next = providerList.find(provider => provider.id === value)
                setForm(current => current ? {
                  ...current,
                  api: { ...current.api, provider: value, model: next?.models?.[0]?.id ?? '' },
                } : current)
                setMessage('')
              },
              disabled: !apiEnabled,
            })),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('apiModelLabel')), h('div', { style: ui.hint }, tr('apiModelHint'))),
            h(Dropdown, {
              value: isCustomModel ? '__custom' : form.api.model,
              options: modelOptions,
              onChange: value => update('api', 'model', value === '__custom' ? '' : value),
              disabled: !apiEnabled,
            })),
          isCustomModel ? h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('modelName')),
            h('div', { style: ui.hint }, tr('apiModelHint'))),
            h('input', {
              style: { ...ui.input, width: 236 },
              value: form.api.model ?? '',
              disabled: !apiEnabled,
              spellCheck: false,
              placeholder: 'deepseek-chat',
              onChange: event => update('api', 'model', event.target.value),
            })) : null,
          h('div', { style: ui.subGroup }, tr('apiCostSub')),
          h('div', { style: ui.cardHint }, tr('modelPriceTitle')),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('inputPrice')), h('div', { style: ui.hint }, tr('priceInHint'))),
            h(NumberInput, { value: form.api.priceInCNYPerM, step: 0.1, min: 0, unit: tr('priceUnit'), disabled: !apiEnabled, onChange: value => update('api', 'priceInCNYPerM', Number(value)) })),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('outputPrice')), h('div', { style: ui.hint }, tr('priceOutHint'))),
            h(NumberInput, { value: form.api.priceOutCNYPerM, step: 0.1, min: 0, unit: tr('priceUnit'), disabled: !apiEnabled, onChange: value => update('api', 'priceOutCNYPerM', Number(value)) })),
          h('div', { style: ui.cardHint }, tr('priceFormula')),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('perSummaryCap')), h('div', { style: ui.hint }, tr('perSummaryCapHint'))),
            h(NumberInput, { value: form.api.maxCostPerSummaryCNY, step: 0.01, unit: tr('yuan'), disabled: !apiEnabled, onChange: value => update('api', 'maxCostPerSummaryCNY', Number(value)) })),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('dailyBudget')), h('div', { style: ui.hint }, tr('dailyBudgetHint'))),
            h(NumberInput, { value: form.api.dailyTokenBudget, step: 1000, unit: tr('tokens'), disabled: !apiEnabled, onChange: value => update('api', 'dailyTokenBudget', Number(value)) })),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('overCap')), h('div', { style: ui.hint }, tr('overCapHint'))),
            h(Dropdown, {
              value: form.api.overCap,
              options: [
                { value: 'queue', label: tr('overCapQueue') },
                { value: 'skip', label: tr('overCapSkip') },
                { value: 'force', label: tr('overCapForce') },
              ],
              onChange: value => update('api', 'overCap', value),
              disabled: !apiEnabled,
            }))),

        h('section', { style: ui.card },
          h('div', { style: ui.cardTitle }, h('span', { style: ui.cardTitleBar }), tr('filterTitle')),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('minMessages')), h('div', { style: ui.hint }, tr('minMessagesHint'))),
            h(NumberInput, { value: form.filter.minMessages, step: 1, unit: tr('unitMessages'), onChange: value => update('filter', 'minMessages', Number(value)) })),
          h('div', { style: ui.cardRow }, h('div', { style: ui.rowMain },
            h('div', { style: ui.label }, tr('minTokens')), h('div', { style: ui.hint }, tr('minTokensHint'))),
            h(NumberInput, { value: form.filter.minTokens, step: 100, unit: tr('unitTokens'), onChange: value => update('filter', 'minTokens', Number(value)) }))),

        h('section', { style: ui.card },
          h('div', { style: ui.cardTitle }, h('span', { style: ui.cardTitleBar }), tr('queueTitle')),
          h('div', { style: ui.cardHint }, tr('queueHint')),
          (status?.queueItems ?? []).length === 0
            ? h('div', { style: ui.queueEmpty }, tr('queueEmpty'))
            : h('div', null, status.queueItems.map(item => h('div', { key: item.sessionId, style: ui.queueRow },
              h('span', { style: ui.queueTitle }, item.sessionId),
              h('span', { style: ui.queueReason }, tr(`reason_${item.reason}`) || item.reason)))),
          h('div', { style: ui.inlineActions },
            h('button', {
              style: { ...ui.buttonSecondary, ...(status?.queueCount > 0 ? null : ui.buttonDisabled) },
              disabled: !(status?.queueCount > 0),
              onClick: async () => {
                try { await callHost('queue/run'); setStatus(await callHost('status')) } catch (cause) { setFailed(String(cause?.message ?? cause)) }
              },
            }, tr('processQueue')))),

        h('section', { style: ui.card },
          h('div', { style: ui.cardTitle }, h('span', { style: ui.cardTitleBar }), tr('summariesTitle'),
            h('span', { style: ui.cardMeta }, `${summaries.length}`)),
          h('div', { style: ui.cardHint }, tr('summariesHint')),
          summaries.length === 0
            ? h('div', { style: ui.queueEmpty }, tr('summariesEmpty'))
            : h('div', null, summaries.map(row => h('div', { key: row.sessionId, style: ui.queueRow },
              h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 } },
                h('span', { style: { fontSize: 13, color: 'var(--dsw-alias-label-primary, #e9edf3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                  row.title || row.sessionId),
                h('span', { style: ui.hint },
                  `${new Date(row.updatedAt || Date.now()).toLocaleString()} · ${row.engine === 'api' ? 'API' : tr('engineLocal')} · ${Number(row.messageCount || 0)} ${tr('unitMessages')}`)),
              h('div', { style: { display: 'flex', gap: 6 } },
                h('button', { style: ui.buttonSecondary, onClick: () => void copyOne(row.sessionId) }, tr('summaryCopy')),
                h('button', { style: ui.buttonSecondary, onClick: () => void exportOne(row.sessionId) }, tr('summaryDownload')),
                h('button', { style: ui.buttonSecondary, onClick: () => void removeOne(row.sessionId) },
                  summaryBusy === row.sessionId ? '…' : tr('summaryDelete'))))))),
          h('div', { style: ui.inlineActions },
            h('button', { style: ui.buttonSecondary, onClick: () => void exportAll() },
              summaryBusy === 'all' ? '…' : tr('summaryExportAll'))),

        h('section', { style: ui.card },
          h('div', { style: ui.cardTitle }, h('span', { style: ui.cardTitleBar }), tr('usageTitle')),
          h('div', { style: ui.usageHead },
            h('div', { style: ui.tabs },
              rangeTabs.map(([kind, key]) => h('button', {
                key, type: 'button',
                style: rangeKind === kind ? { ...ui.tab, ...ui.tabOn } : ui.tab,
                onClick: () => setRangeKind(kind),
              }, tr(key)))),
            h('span', { style: ui.hint }, form.engine === 'api' ? tr('usageApiHint') : tr('usageRulesHint'))),
          rangeKind === 'custom' ? h('div', { style: ui.customRow },
            h('span', { style: ui.labelSm }, tr('from')),
            h('input', { type: 'datetime-local', style: ui.input, value: range.from, onChange: event => setRange(current => ({ ...current, from: event.target.value })) }),
            h('span', { style: ui.labelSm }, tr('to')),
            h('input', { type: 'datetime-local', style: ui.input, value: range.to, onChange: event => setRange(current => ({ ...current, to: event.target.value })) })) : null,
          h(UsageChart, { points: series?.points ?? [], empty: tr('usageEmpty') }),
          h('div', { style: ui.statGrid },
            [['hour', 'rangeHour'], ['day', 'rangeToday'], ['week', 'rangeWeek'], ['month', 'rangeMonth']].map(([kind, key]) => {
              const stat = statistics?.ranges?.[kind] ?? { tokens: 0, costCNY: 0, calls: 0 }
              return h('div', { key: kind, style: ui.statCard },
                h('div', { style: ui.statLabel }, tr(key)),
                h('div', { style: ui.statValue }, `¥${Number(stat.costCNY || 0).toFixed(4)}`),
                h('div', { style: ui.statFoot }, `${Number(stat.tokens || 0).toLocaleString()} token · ${stat.calls} 次`))
            }))),

        h('div', { style: ui.footer },
          h('span', { style: message ? ui.footerOk : failed ? ui.footerBad : ui.hint },
            message || failed || tr('saveHint')),
          h('button', { style: { ...ui.buttonPrimary, ...(saving ? ui.buttonDisabled : null) }, disabled: saving, onClick: () => void save() },
            saving ? tr('saving') : tr('save'))))
    }

    return {
      inject: ['slots', 'locale', 'sessions'],
      apply(ctx) {
        ctx.slots.inject(COMPOSER_BAR, () => ctx.slots.register({
          name: COMPOSER_BAR,
          id: 'colophon',
          order: 15,
          locale: NS,
          inject: sessionId => ({ sessionId }),
        }, ColophonDock))
        ctx.slots.inject(SETTINGS_SECTION, () => ctx.slots.register({
          name: SETTINGS_SECTION,
          id: 'colophon',
          order: 30,
          label: () => tr('settingsLabel'),
        }, ColophonSettings))
      },
    }
  },
})
