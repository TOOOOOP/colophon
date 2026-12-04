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
      cardTitle: { display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 },
      accentBar: { width: 3, height: 12, borderRadius: 2, background: '#6d97ff', display: 'inline-block' },
      cardMeta: { marginLeft: 'auto', fontSize: 11.5, color: '#76819a' },
      row: { display: 'flex', alignItems: 'center', gap: 16, padding: '12px 14px', minHeight: 46, borderBottom: '1px solid rgba(255,255,255,0.07)', boxSizing: 'border-box' },
      rowLast: { borderBottom: 'none' },
      labelBlock: { display: 'flex', flexDirection: 'column', gap: 3, flex: '1 1 180px', minWidth: 0 },
      label: { fontSize: 13, color: '#e9edf3' },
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

      // The hero (new session) has no history yet; keep it clean.
      if (variant === 'hero' || !sessionId) return null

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

    /** Settings page: native DSH layout (rows + hairlines) and token colors. */
    function ColophonSettings() {
      const [form, setForm] = useState(null)
      const [status, setStatus] = useState(null)
      const [custom, setCustom] = useState(null)
      const [range, setRange] = useState({ from: '', to: '' })
      const [message, setMessage] = useState('')
      const [failed, setFailed] = useState('')
      const [saving, setSaving] = useState(false)

      useEffect(() => {
        let alive = true
        void (async () => {
          try {
            const [config, statistics] = await Promise.all([callHost('config'), callHost('status')])
            if (!alive) return
            setForm(config.config)
            setStatus(statistics)
          } catch (cause) {
            if (alive) setFailed(String(cause?.message ?? cause))
          }
        })()
        return () => { alive = false }
      }, [])

      const update = (section, key, value) => {
        setForm(current => {
          if (!current) return current
          return { ...current, [section]: { ...current[section], [key]: value } }
        })
        setMessage('')
      }
      const updateTop = (key, value) => {
        setForm(current => (current ? { ...current, [key]: value } : current))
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
        setSaving(true)
        setFailed('')
        try {
          const patch = {
            enabled: form.enabled, engine: form.engine,
            sections: form.sections,
            api: form.api, triggers: form.triggers, filter: form.filter,
          }
          const value = await callHost('config', { method: 'POST', body: { patch } })
          setForm(value.config)
          setStatus(await callHost('status'))
          setMessage(tr('saved'))
        } catch (cause) {
          setFailed(tr('saveFailed', { message: String(cause?.message ?? cause) }))
        } finally {
          setSaving(false)
        }
      }

      const loadCustom = async (from, to) => {
        if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) { setCustom(null); return }
        try {
          const value = await callHost(`usage?from=${from}&to=${to}`)
          setCustom(value?.custom ?? null)
        } catch { setCustom(null) }
      }

      const applyRange = () => {
        const from = Date.parse(range.from)
        const to = range.to === '' ? Date.now() : Date.parse(range.to)
        if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) {
          setFailed(tr('rangeInvalid')); setMessage(''); return
        }
        setFailed(''); setCustom(null); void loadCustom(from, to)
      }

      const usage = status?.usage ?? {}
      const usageCard = (label, slot, key) => h('div', { key, style: ui.statCard },
        h('div', { style: ui.statLabel }, label),
        h('div', { style: ui.statValue }, money(slot?.costCNY)),
        h('div', { style: ui.statMeta }, tr('tokensLabel', { tokens: integer(slot?.tokens) }), ' · ', tr('calls', { count: slot?.calls ?? 0 })))

      if (!form) {
        return h('div', { style: ui.page },
          h(CrashBanner),
          h('div', { style: ui.hint }, failed || tr('loading')))
      }

      const queueItems = status?.queueItems ?? []
      const queueCount = Number(status?.queueCount ?? status?.queue ?? 0) || 0
      const enabled = form.enabled === true
      const apiOn = form.engine === 'api'
      const batchOn = form.triggers.closeBatch === true

      return h('div', { style: ui.page },
        h(CrashBanner),
        h('div', { style: ui.header },
          h('div', { style: ui.headerRow },
            h('span', { style: ui.title }, '卷末 Colophon'),
            h(StatusPill, { on: enabled, onText: tr('statusOn'), offText: tr('statusOff') })),
          h('div', { style: ui.subtitle }, tr('settingsSubtitle')),
          h('div', { style: ui.meta },
            h('span', null, tr('saveHint')),
            status ? h('span', null, tr('dataRoot'), '：', status.dataRoot) : null)),

        h(Group, { title: tr('basicTitle') },
          h(SwitchRow, {
            label: tr('enabled'), hint: tr('enabledHint'), checked: enabled, last: true,
            onChange: value => updateTop('enabled', value),
          }),
          h(Row, { last: true },
            h(LabelBlock, { label: tr('engine'), hint: tr('engineHint') }),
            h('div', { style: ui.control },
              h(Segmented, {
                value: form.engine,
                onChange: value => updateTop('engine', value),
                options: [
                  { value: 'rules', label: tr('engineRules'), hint: tr('engineRulesHint') },
                  { value: 'api', label: tr('engineApi'), hint: tr('engineApiHint') },
                ],
              })))),

        h(Group, { title: tr('sectionsTitle'), meta: `${(form.sections ?? []).length}/${SECTION_META.length}` },
          h('div', { style: { paddingBottom: 4 } },
            h('div', null,
              SECTION_META.map(([id, labelKey, hintKey], index) => h(SwitchRow, {
                key: id,
                label: tr(labelKey),
                hint: tr(hintKey),
                checked: (form.sections ?? []).includes(id),
                last: index === SECTION_META.length - 1,
                onChange: () => toggleSection(id),
              }))))),

        h(Group, { title: tr('triggers') },
          h(SwitchRow, {
            label: tr('onIdle'), hint: tr('onIdleHint'), checked: form.triggers.onIdle === true,
            onChange: value => update('triggers', 'onIdle', value),
          }),
          h(SwitchRow, {
            label: tr('onSwitch'), hint: tr('onSwitchHint'), checked: form.triggers.onSwitch === true,
            onChange: value => update('triggers', 'onSwitch', value),
          }),
          h(SwitchRow, {
            label: tr('closeBatch'), checked: batchOn, last: !batchOn,
            onChange: value => update('triggers', 'closeBatch', value),
          }),
          batchOn ? h(NumberRow, {
            label: tr('closeBatchMax'), unit: tr('unitSessions'), step: 1,
            value: form.triggers.closeBatchMaxSessions, last: true,
            onChange: value => update('triggers', 'closeBatchMaxSessions', value),
          }) : null,
          batchOn ? h(Callout, { tone: 'warn', label: tr('note') }, tr('closeBatchWarn')) : null),

        h(Group, { title: tr('apiSection'), meta: apiOn ? tr('apiOn') : tr('apiOff') },
          h(Callout, null, tr('apiNote')),
          h(TextRow, { label: tr('provider'), hint: 'deepseek-official', value: form.api.provider, width: 200, onChange: value => update('api', 'provider', value) }),
          h(TextRow, { label: tr('model'), hint: 'deepseek-chat', value: form.api.model, width: 200, onChange: value => update('api', 'model', value) }),
          h(NumberRow, { label: tr('priceIn'), hint: tr('unitPrice'), step: 0.1, unit: '元', value: form.api.priceInCNYPerM, onChange: value => update('api', 'priceInCNYPerM', value) }),
          h(NumberRow, { label: tr('priceOut'), hint: tr('unitPrice'), step: 0.1, unit: '元', value: form.api.priceOutCNYPerM, onChange: value => update('api', 'priceOutCNYPerM', value) }),
          h(NumberRow, { label: tr('perSummaryCap'), hint: tr('perSummaryCapHint'), step: 0.01, unit: '元', value: form.api.maxCostPerSummaryCNY, onChange: value => update('api', 'maxCostPerSummaryCNY', value) }),
          h(NumberRow, { label: tr('dailyBudget'), hint: tr('dailyBudgetHint'), step: 1000, unit: 'tokens', value: form.api.dailyTokenBudget, onChange: value => update('api', 'dailyTokenBudget', value) }),
          h(Row, { last: !(apiOn && status && status.apiAvailable === false) },
            h(LabelBlock, { label: tr('overCap'), hint: tr('overCapHint') }),
            h('div', { style: ui.control },
              h(Segmented, {
                value: form.api.overCap,
                onChange: value => update('api', 'overCap', value),
                options: [
                  { value: 'queue', label: tr('overCapQueue') },
                  { value: 'skip', label: tr('overCapSkip') },
                ],
              }))),
          apiOn && status && status.apiAvailable === false
            ? h(Callout, { tone: 'warn', label: tr('note') }, tr('apiUnavailable'))
            : null),

        h(Group, { title: tr('filter') },
          h(NumberRow, { label: tr('minMessages'), hint: tr('minMessagesHint'), unit: tr('unitMessages'), value: form.filter.minMessages, onChange: value => update('filter', 'minMessages', value) }),
          h(NumberRow, { label: tr('minTokens'), hint: tr('minTokensHint'), unit: 'tokens', step: 500, last: true, value: form.filter.minTokens, onChange: value => update('filter', 'minTokens', value) })),

        h(Group, { title: tr('queueTitle'), meta: queueCount > 0 ? String(queueCount) : tr('queueEmpty') },
          queueItems.length === 0
            ? h('div', { style: ui.emptyBox }, tr('queueEmpty'))
            : h('div', { style: ui.queueList },
              queueItems.map(item => h('div', { key: item.sessionId, style: ui.queueRow },
                h('span', { style: { fontWeight: 600 } }, String(item.sessionId).slice(0, 14)),
                h('span', { style: ui.hint }, tr('queueReason', { reason: item.reason })),
                h('span', { style: { ...ui.hint, marginLeft: 'auto' } }, new Date(item.at).toLocaleString())))),
          h(Row, { last: true },
            h('div', { style: ui.hint }, tr('queueHint')),
            h('div', { style: ui.control },
              h('button', {
                style: queueCount === 0 ? { ...ui.buttonSecondary, ...ui.buttonDisabled } : ui.buttonSecondary,
                disabled: queueCount === 0,
                onClick: async () => {
                  setFailed('')
                  try {
                    await callHost('queue/run', { method: 'POST', body: {} })
                    setStatus(await callHost('status'))
                    setMessage(tr('queueRun'))
                  } catch (cause) { setFailed(String(cause?.message ?? cause)) }
                },
              }, tr('queueProcess'))))),

        h(Group, { title: tr('usage'), meta: tr('localZero') },
          h('div', { style: ui.statGrid },
            usageCard(tr('usageHour'), usage.hour, 'hour'),
            usageCard(tr('usageDay'), usage.day, 'day'),
            usageCard(tr('usageWeek'), usage.week, 'week'),
            usageCard(tr('usageMonth'), usage.month, 'month')),
          custom ? h('div', { style: { ...ui.statGrid, gridTemplateColumns: '1fr' } }, usageCard(tr('usageCustom'), custom, 'custom')) : null,
          h('div', { style: ui.rangeRow },
            h('label', { style: ui.field },
              h('span', null, tr('from')),
              h('input', { style: ui.input, type: 'datetime-local', value: range.from, onChange: event => setRange(current => ({ ...current, from: event.target.value })) })),
            h('label', { style: ui.field },
              h('span', null, tr('to')),
              h('input', { style: ui.input, type: 'datetime-local', value: range.to, onChange: event => setRange(current => ({ ...current, to: event.target.value })) })),
            h('button', { style: ui.buttonSecondary, onClick: () => void applyRange() }, tr('apply')),
            h('span', { style: { ...ui.unit, paddingBottom: 6 } }, tr('customHint'))),
          h('div', { style: { paddingBottom: 6 } }, h('span', { style: ui.unit }, tr('rangeEmptyHint')))),

        h('div', { style: ui.footer },
          failed
            ? h('span', { style: { ...ui.footerText, color: 'var(--dsw-alias-state-error-primary, #ef675c)' } }, failed)
            : message
              ? h('span', { style: { ...ui.footerText, color: 'var(--dsw-alias-state-success-primary, #6ed889)' } }, message)
              : h('span', { style: ui.footerText }, tr('saveHint')),
          h('button', { style: saving ? { ...ui.buttonPrimary, opacity: 0.7, cursor: 'wait' } : ui.buttonPrimary, disabled: saving, onClick: () => void save() },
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
