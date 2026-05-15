import { h, Component } from 'preact'
import { ModelSelector } from '../components/ModelSelector'
import { ProgressBar } from '../components/ProgressBar'
import { PAGES } from '../App'

export class MainPanel extends Component {
  constructor(props) {
    super(props)
    this.state = {
      customPrompt: '',
      cooldown: false
    }
    this.handleExportJSON = this.handleExportJSON.bind(this)
    this.handleGenerate = this.handleGenerate.bind(this)
    this.handlePackZip = this.handlePackZip.bind(this)
    this.cooldownTimer = null
  }

  componentWillUnmount() {
    if (this.cooldownTimer) clearTimeout(this.cooldownTimer)
  }

  handleExportJSON() {
    const { navigate, pluginContext } = this.props
    navigate(PAGES.preview, { mode: 'A' })
    if (pluginContext && pluginContext.quickExport) {
      pluginContext.quickExport('A')
    }
  }

  handleGenerate() {
    if (this.state.cooldown) return

    const { navigate } = this.props
    navigate(PAGES.result, { mode: 'B', customPrompt: this.state.customPrompt })

    this.setState({ cooldown: true })
    this.cooldownTimer = setTimeout(() => {
      this.setState({ cooldown: false })
    }, 5000)
  }

  handlePackZip() {
    const { navigate, pluginContext } = this.props
    navigate(PAGES.result, { mode: 'D+' })
    if (pluginContext && pluginContext.quickExport) {
      pluginContext.quickExport('D+')
    }
  }

  renderArtboardInfo() {
    const { selection } = this.props
    const info = selection.info || selection

    if (!info || !info.name) {
      return h('div', { class: 'artboard-empty' },
        h('p', null, '请在 Sketch 中选中一个画板'),
        h('p', { class: 'hint' }, '提示：使用 Cmd+Shift+K 快速打开插件')
      )
    }

    return h('div', { class: 'artboard-info' },
      h('div', { class: 'artboard-name' }, `📐 ${info.name}`),
      h('div', { class: 'artboard-size' }, `${info.width || '?'} × ${info.height || '?'}  ·  ${selection.layerCount || 0} 个图层`)
    )
  }

  renderOutputFormat() {
    const { config, updateConfig } = this.props
    const formats = [
      { value: 'html', label: 'HTML + CSS' },
      { value: 'react', label: 'React' },
      { value: 'vue', label: 'Vue' },
      { value: 'json', label: '纯 JSON' }
    ]

    return h('div', { class: 'format-selector' },
      h('label', null, '⚙️ 输出格式'),
      h('div', { class: 'format-options' },
        formats.map(f => h('label', { class: `format-option ${config.outputFormat === f.value ? 'active' : ''}` },
          h('input', {
            type: 'radio',
            name: 'format',
            value: f.value,
            checked: config.outputFormat === f.value,
            onChange: () => updateConfig({ outputFormat: f.value })
          }),
          h('span', null, f.label)
        ))
      )
    )
  }

  render() {
    const { config, updateConfig, pipeline, navigate } = this.props
    const { customPrompt, cooldown } = this.state
    const isProcessing = pipeline.stage !== 'idle' && pipeline.stage !== 'done' && pipeline.stage !== 'error'

    return h('div', { class: 'main-panel' },
      h('div', { class: 'panel-header' },
        h('h1', null, '🎨 Sketch2AI'),
        h('div', { class: 'header-actions' },
          h('button', { class: 'btn-icon', onClick: () => navigate(PAGES.config), title: '设置' }, '⚙️'),
          h('button', { class: 'btn-icon', onClick: () => navigate(PAGES.history), title: '历史记录' }, '📚')
        )
      ),

      h('div', { class: 'panel-body' },
        this.renderArtboardInfo(),

        h('div', { class: 'section' },
          h(ModelSelector, {
            value: config.provider,
            model: config.model,
            onChange: (provider) => updateConfig({ provider }),
            onModelChange: (model) => updateConfig({ model })
          })
        ),

        this.renderOutputFormat(),

        h('div', { class: 'section' },
          h('label', { for: 'custom-prompt' }, '📝 附加提示词（可选）'),
          h('textarea', {
            id: 'custom-prompt',
            class: 'custom-prompt-input',
            value: customPrompt,
            onInput: (e) => this.setState({ customPrompt: e.target.value }),
            placeholder: '例：请添加响应式布局...',
            rows: 3
          })
        ),

        pipeline.stage !== 'idle' && pipeline.stage !== 'done' && pipeline.stage !== 'error' &&
          h(ProgressBar, { progress: pipeline.progress, message: pipeline.message }),

        pipeline.stage === 'error' && pipeline.error &&
          h('div', { class: 'error-message' }, pipeline.error),

        h('div', { class: 'actions' },
          h('button', {
            class: 'btn btn-secondary',
            onClick: this.handleExportJSON,
            disabled: isProcessing
          }, '📤 导出 JSON'),

          h('button', {
            class: `btn btn-primary ${cooldown ? 'cooldown' : ''}`,
            onClick: this.handleGenerate,
            disabled: isProcessing || cooldown
          }, cooldown ? '⏳ 冷却中...' : '🚀 一键生成代码'),

          h('button', {
            class: 'btn btn-secondary',
            onClick: this.handlePackZip,
            disabled: isProcessing
          }, '📦 打包 ZIP')
        )
      )
    )
  }
}
