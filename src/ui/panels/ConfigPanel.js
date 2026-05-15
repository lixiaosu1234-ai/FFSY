import { h, Component } from 'preact'
import { PAGES } from '../App'
import { retrieveApiKey, storeApiKey } from '../../infra/keychain'
import { getAllAdapterInfo } from '../../adapters/llm/index'

export class ConfigPanel extends Component {
  constructor(props) {
    super(props)
    this.state = {
      apiKeys: {},
      keyInputs: {},
      fontMap: {},
      newFontFrom: '',
      newFontTo: ''
    }
    this.loadConfig()
  }

  loadConfig() {
    const providers = getAllAdapterInfo()
    const apiKeys = {}
    providers.forEach(p => {
      const key = retrieveApiKey(p.provider)
      if (key) apiKeys[p.provider] = key
    })

    const fontMap = this.props.config?.fontMap || {}

    this.setState({ apiKeys, fontMap })
  }

  handleSave() {
    const { apiKeys } = this.state
    Object.entries(apiKeys).forEach(([provider, key]) => {
      if (key) storeApiKey(provider, key)
    })

    const { updateConfig, navigate } = this.props

    if (Object.keys(this.state.fontMap).length > 0) {
      updateConfig({ fontMap: this.state.fontMap })
    }

    navigate(PAGES.main)
  }

  handleKeyChange(provider, value) {
    this.setState(prev => ({
      apiKeys: { ...prev.apiKeys, [provider]: value },
      keyInputs: { ...prev.keyInputs, [provider]: value }
    }))
  }

  handleAddFontMapping() {
    const { newFontFrom, newFontTo, fontMap } = this.state
    if (!newFontFrom || !newFontTo) return
    this.setState({
      fontMap: { ...fontMap, [newFontFrom]: newFontTo },
      newFontFrom: '',
      newFontTo: ''
    })
  }

  renderKeyRow(provider) {
    const { apiKeys, keyInputs } = this.state
    const masked = apiKeys[provider] ? '••••••••' + (apiKeys[provider] || '').slice(-4) : ''
    const inputValue = keyInputs[provider] || ''

    return h('div', { class: 'key-row' },
      h('label', null, provider.charAt(0).toUpperCase() + provider.slice(1)),
      h('div', { class: 'key-input-group' },
        h('input', {
          type: 'password',
          value: inputValue,
          onInput: (e) => this.handleKeyChange(provider, e.target.value),
          placeholder: masked || '输入 API Key...',
          class: 'key-input'
        }),
        masked && !inputValue && h('span', { class: 'key-status' }, '✅')
      )
    )
  }

  render() {
    const { config, updateConfig, navigate } = this.props
    const { fontMap, newFontFrom, newFontTo } = this.state
    const providers = getAllAdapterInfo()

    return h('div', { class: 'config-panel' },
      h('div', { class: 'panel-header' },
        h('button', { class: 'btn-back', onClick: () => navigate(PAGES.main) }, '← 返回'),
        h('h2', null, '⚙️ 设置')
      ),

      h('div', { class: 'panel-body' },
        h('div', { class: 'section' },
          h('h3', null, '🔑 API Key 管理'),
          providers.map(p => this.renderKeyRow(p.provider))
        ),

        h('div', { class: 'section' },
          h('h3', null, '🎛️ 生成参数'),
          h('div', { class: 'param-row' },
            h('label', null, `Temperature: ${config.temperature || 0.3}`),
            h('input', {
              type: 'range',
              min: 0,
              max: 1,
              step: 0.1,
              value: config.temperature || 0.3,
              onInput: (e) => updateConfig({ temperature: parseFloat(e.target.value) })
            })
          ),
          h('div', { class: 'param-row' },
            h('label', null, `Max Tokens: ${config.maxTokens || 8000}`),
            h('input', {
              type: 'range',
              min: 1000,
              max: 16000,
              step: 1000,
              value: config.maxTokens || 8000,
              onInput: (e) => updateConfig({ maxTokens: parseInt(e.target.value) })
            })
          )
        ),

        h('div', { class: 'section' },
          h('h3', null, '🖼️ 字体映射规则'),
          Object.entries(fontMap).map(([from, to]) =>
            h('div', { class: 'font-mapping-item' }, `${from} → ${to}`)
          ),
          h('div', { class: 'font-mapping-add' },
            h('input', {
              value: newFontFrom,
              onInput: (e) => this.setState({ newFontFrom: e.target.value }),
              placeholder: '源字体名',
              class: 'font-input'
            }),
            h('span', null, '→'),
            h('input', {
              value: newFontTo,
              onInput: (e) => this.setState({ newFontTo: e.target.value }),
              placeholder: '目标字体名',
              class: 'font-input'
            }),
            h('button', { onClick: () => this.handleAddFontMapping() }, '添加')
          )
        ),

        h('div', { class: 'section' },
          h('h3', null, '📊 数据处理选项'),
          h('label', { class: 'checkbox-row' },
            h('input', {
              type: 'checkbox',
              checked: config.flattenGroups !== false,
              onChange: (e) => updateConfig({ flattenGroups: e.target.checked })
            }),
            ' 自动扁平化 Group'
          ),
          h('label', { class: 'checkbox-row' },
            h('input', {
              type: 'checkbox',
              checked: config.includeHidden || false,
              onChange: (e) => updateConfig({ includeHidden: e.target.checked })
            }),
            ' 包含隐藏图层'
          )
        ),

        h('div', { class: 'actions' },
          h('button', { class: 'btn btn-secondary', onClick: () => navigate(PAGES.main) }, '取消'),
          h('button', { class: 'btn btn-primary', onClick: () => this.handleSave() }, '保存设置')
        )
      )
    )
  }
}
