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
        chipReady: '卷末 · 已就绪',
        chipEmpty: '卷末 · 待生成',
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
        settingsLabel: '卷末 · Colophon',
        settingsIntro: '规则引擎只读本地日志，不调用模型、不花 token；API 摘要为可选项。',
        engine: '摘要引擎',
        engineRules: '本地规则（0 token）',
        engineApi: 'API 摘要（可选的增强）',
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
      },
      en: {
        chip: 'Colophon',
        chipReady: 'Colophon · ready',
        chipEmpty: 'Colophon · pending',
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
        engineRules: 'Local rules (0 tokens)',
        engineApi: 'API summary (optional)',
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
        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '2px 10px',
        border: '1px solid rgba(255,255,255,0.18)', borderRadius: 999, background: 'transparent',
        color: 'inherit', cursor: 'pointer', fontSize: 12, lineHeight: '18px', height: 24,
      },
      dot: { width: 7, height: 7, borderRadius: 999, background: '#4cc38a', display: 'inline-block' },
      dotEmpty: { width: 7, height: 7, borderRadius: 999, background: 'rgba(255,255,255,0.35)', display: 'inline-block' },
      panel: {
        position: 'fixed', right: 16, bottom: 96, width: 380, maxWidth: 'calc(100vw - 32px)',
        maxHeight: '62vh', overflow: 'auto', zIndex: 60, padding: 14,
        background: 'rgba(28,30,36,0.98)', color: '#e8e8e8',
        border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12,
        boxShadow: '0 12px 40px rgba(0,0,0,0.45)', fontSize: 12, lineHeight: 1.55,
      },
      panelHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
      title: { fontSize: 13, fontWeight: 600 },
      pre: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0, fontFamily: 'var(--dsh-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)', fontSize: 11, lineHeight: 1.6 },
      actions: { display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' },
      button: {
        padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)',
        background: 'rgba(255,255,255,0.08)', color: 'inherit', cursor: 'pointer', fontSize: 12,
      },
      muted: { opacity: 0.65 },
      banner: {
        position: 'fixed', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 70,
        display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
        background: 'rgba(84,64,16,0.98)', color: '#ffe9b0', border: '1px solid rgba(255,220,140,0.35)',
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

    /** The chip + floating digest panel above the composer. */
    function ColophonDock(props) {
      const sessionId = props.sessionId
      const variant = props.variant
      const [open, setOpen] = useState(false)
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

      const chip = h('button', {
        style: styles.chip,
        title: tr('panelTitle'),
        onClick: () => setOpen(current => !current),
      },
        h('span', { style: digest ? styles.dot : styles.dotEmpty }),
        h('span', null, digest ? tr('chipReady') : tr('chipEmpty')))

      const panel = open ? h('div', { style: styles.panel, role: 'dialog', 'aria-label': tr('panelTitle') },
        h('div', { style: styles.panelHead },
          h('span', { style: styles.title }, tr('panelTitle')),
          h('span', { style: styles.muted }, digest?.updatedAt ? new Date(digest.updatedAt).toLocaleString() : '')),
        loading ? h('div', { style: styles.muted }, tr('loading'))
          : error ? h('div', { style: styles.warn }, tr('failed', { message: error }))
            : digest?.markdown ? h('pre', { style: styles.pre }, digest.markdown)
              : h('div', { style: styles.muted }, tr('empty')),
        h('div', { style: styles.actions },
          h('button', { style: styles.button, onClick: () => void generate(), disabled: loading },
            digest ? tr('regenerate') : tr('generate')),
          digest?.markdown ? h('button', { style: styles.button, onClick: () => void copy() }, copied ? tr('copied') : tr('copy')) : null,
          digest?.markdown ? h('button', { style: styles.button, onClick: () => void download() }, tr('download')) : null,
          h('button', { style: styles.button, onClick: () => setOpen(false) }, tr('close')))) : null

      return h(React.Fragment, null, h(CrashBanner), h('div', null, chip), panel)
    }

    /** One labelled number input bound to a form field. */
    function NumberField({ label, value, onChange, step }) {
      return h('label', { style: styles.field },
        h('span', { style: styles.label }, label),
        h('input', {
          style: styles.input,
          type: 'number',
          step: step ?? 1,
          value: value ?? '',
          onChange: event => onChange(Number(event.target.value)),
        }))
    }

    /** One checkbox row. */
    function Check({ label, checked, onChange }) {
      return h('label', { style: styles.check },
        h('input', { type: 'checkbox', checked: checked === true, onChange: event => onChange(event.target.checked) }),
        h('span', null, label))
    }

    /** Settings page section: engine, triggers, API budget and usage cards. */
    function ColophonSettings() {
      const [form, setForm] = useState(null)
      const [status, setStatus] = useState(null)
      const [custom, setCustom] = useState(null)
      const [message, setMessage] = useState('')
      const [failed, setFailed] = useState('')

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
          const next = { ...current, [section]: { ...current[section], [key]: value } }
          return next
        })
        setMessage('')
      }
      const updateTop = (key, value) => {
        setForm(current => (current ? { ...current, [key]: value } : current))
        setMessage('')
      }

      const save = async () => {
        if (!form) return
        setFailed('')
        try {
          const patch = {
            enabled: form.enabled,
            engine: form.engine,
            api: form.api,
            triggers: form.triggers,
            filter: form.filter,
          }
          const value = await callHost('config', { method: 'POST', body: { patch } })
          setForm(value.config)
          setStatus(await callHost('status'))
          setMessage(tr('saved'))
        } catch (cause) {
          setFailed(tr('saveFailed', { message: String(cause?.message ?? cause) }))
        }
      }

      const loadCustom = async (from, to) => {
        if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) { setCustom(null); return }
        try {
          const value = await callHost(`usage?from=${from}&to=${to}`)
          setCustom(value?.custom ?? null)
        } catch { setCustom(null) }
      }

      if (!form) {
        return h('div', { style: styles.section },
          h(CrashBanner),
          h('div', { style: styles.muted }, failed || tr('loading')))
      }

      const usage = status?.usage ?? {}
      const card = (label, range) => h('div', { style: styles.card },
        h('div', { style: styles.label }, label),
        h('div', { style: styles.cardValue }, money(range?.costCNY)),
        h('div', { style: styles.muted }, tr('tokensLabel', { tokens: integer(range?.tokens) }), ' · ', tr('calls', { count: range?.calls ?? 0 })))

      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 } },
        h(CrashBanner),
        h('div', { style: styles.muted }, tr('settingsIntro')),
        h('div', { style: styles.section },
          h(Check, { label: tr('enabled'), checked: form.enabled, onChange: value => updateTop('enabled', value) }),
          h('label', { style: styles.field },
            h('span', { style: styles.label }, tr('engine')),
            h('select', { style: styles.input, value: form.engine, onChange: event => updateTop('engine', event.target.value) },
              h('option', { value: 'rules' }, tr('engineRules')),
              h('option', { value: 'api' }, tr('engineApi'))))),
        h('div', { style: styles.section },
          h('div', { style: styles.sectionTitle }, tr('triggers')),
          h(Check, { label: tr('onIdle'), checked: form.triggers.onIdle, onChange: value => update('triggers', 'onIdle', value) }),
          h(Check, { label: tr('onSwitch'), checked: form.triggers.onSwitch, onChange: value => update('triggers', 'onSwitch', value) }),
          h(Check, { label: tr('closeBatch'), checked: form.triggers.closeBatch, onChange: value => update('triggers', 'closeBatch', value) }),
          h('div', { style: styles.warn }, tr('closeBatchWarn')),
          h(NumberField, {
            label: tr('closeBatchMax'), value: form.triggers.closeBatchMaxSessions, step: 1,
            onChange: value => update('triggers', 'closeBatchMaxSessions', value),
          })),
        h('div', { style: styles.section },
          h('div', { style: styles.sectionTitle }, tr('apiSection')),
          h('div', { style: styles.muted }, tr('apiNote')),
          h('div', { style: styles.row },
            h('label', { style: styles.field, key: 'provider' },
              h('span', { style: styles.label }, tr('provider')),
              h('input', { style: styles.input, value: form.api.provider, placeholder: 'deepseek', onChange: event => update('api', 'provider', event.target.value) })),
            h('label', { style: styles.field, key: 'model' },
              h('span', { style: styles.label }, tr('model')),
              h('input', { style: styles.input, value: form.api.model, onChange: event => update('api', 'model', event.target.value) }))),
          h('div', { style: styles.row },
            h(NumberField, { label: tr('priceIn'), value: form.api.priceInCNYPerM, step: 0.1, onChange: value => update('api', 'priceInCNYPerM', value) }),
            h(NumberField, { label: tr('priceOut'), value: form.api.priceOutCNYPerM, step: 0.1, onChange: value => update('api', 'priceOutCNYPerM', value) })),
          h('div', { style: styles.row },
            h(NumberField, { label: tr('perSummaryCap'), value: form.api.maxCostPerSummaryCNY, step: 0.01, onChange: value => update('api', 'maxCostPerSummaryCNY', value) }),
            h(NumberField, { label: tr('dailyBudget'), value: form.api.dailyTokenBudget, step: 1000, onChange: value => update('api', 'dailyTokenBudget', value) }),
            h('label', { style: styles.field, key: 'overCap' },
              h('span', { style: styles.label }, tr('overCap')),
              h('select', { style: styles.input, value: form.api.overCap, onChange: event => update('api', 'overCap', event.target.value) },
                h('option', { value: 'queue' }, tr('overCapQueue')),
                h('option', { value: 'skip' }, tr('overCapSkip')))))),
        h('div', { style: styles.section },
          h('div', { style: styles.sectionTitle }, tr('filter')),
          h('div', { style: styles.row },
            h(NumberField, { label: tr('minMessages'), value: form.filter.minMessages, onChange: value => update('filter', 'minMessages', value) }),
            h(NumberField, { label: tr('minTokens'), value: form.filter.minTokens, step: 500, onChange: value => update('filter', 'minTokens', value) }))),
        form.engine === 'api' && status && status.apiAvailable === false
          ? h('div', { style: styles.warn }, tr('apiUnavailable'))
          : null,
        h('div', { style: styles.section },
          h('div', { style: styles.sectionTitle }, tr('queueTitle'), ' · ',
            h('span', { style: styles.muted }, String(status?.queueCount ?? status?.queue ?? 0))),
          (status?.queueItems ?? []).length === 0
            ? h('div', { style: styles.muted }, tr('queueEmpty'))
            : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
              status.queueItems.map(item => h('div', { key: item.sessionId, style: styles.muted },
                item.sessionId, ' · ', item.reason, ' · ', new Date(item.at).toLocaleString()))),
          h('div', { style: styles.actions },
            h('button', {
              style: styles.button,
              disabled: (status?.queueCount ?? 0) === 0,
              onClick: async () => {
                setFailed('')
                try {
                  await callHost('queue/run', { method: 'POST', body: {} })
                  setStatus(await callHost('status'))
                  setMessage(tr('queueRun'))
                } catch (cause) {
                  setFailed(String(cause?.message ?? cause))
                }
              },
            }, tr('queueProcess')))),
        h('div', { style: styles.section },
          h('div', { style: styles.sectionTitle }, tr('usage'), ' · ', h('span', { style: styles.ok }, tr('localZero'))),
          h('div', { style: styles.cards },
            card(tr('usageHour'), usage.hour),
            card(tr('usageDay'), usage.day),
            card(tr('usageWeek'), usage.week),
            card(tr('usageMonth'), usage.month),
            custom ? card(tr('usageCustom'), custom) : null),
          h('div', { style: styles.row },
            h('label', { style: styles.field },
              h('span', { style: styles.label }, tr('from')),
              h('input', { style: styles.input, type: 'datetime-local', onChange: event => {
                const from = Date.parse(event.target.value)
                const to = Date.now()
                setCustom(null)
                void loadCustom(from, to)
              } }))),
          status ? h('div', { style: styles.muted },
            tr('dataRoot'), ': ', status.dataRoot, ' · ', tr('queue'), ': ', status.queue ?? 0) : null),
        failed ? h('div', { style: styles.warn }, failed) : null,
        message ? h('div', { style: styles.ok }, message) : null,
        h('div', { style: styles.actions },
          h('button', { style: styles.button, onClick: () => void save() }, tr('save'))))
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
