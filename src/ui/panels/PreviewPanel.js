import { h, Component } from 'preact'
import { PAGES } from '../App'

export class PreviewPanel extends Component {
  constructor(props) {
    super(props)
    this.state = {
      activeTab: 'json',
      schema: null,
      copied: false
    }
    this.copyToClipboard = this.copyToClipboard.bind(this)
  }

  componentDidMount() {
    this.loadSchema()
  }

  loadSchema() {
    const { output, pluginContext } = this.props
    if (output.schema) {
      this.setState({ schema: output.schema })
    } else if (pluginContext && pluginContext.getSchema) {
      const schema = pluginContext.getSchema()
      if (schema) this.setState({ schema })
    }
  }

  copyToClipboard() {
    const { schema } = this.state
    if (!schema) return
    const text = JSON.stringify(schema, null, 2)
    navigator.clipboard.writeText(text).then(() => {
      this.setState({ copied: true })
      setTimeout(() => this.setState({ copied: false }), 2000)
    }).catch(() => {
      const textarea = document.createElement('textarea')
      textarea.value = text
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      this.setState({ copied: true })
      setTimeout(() => this.setState({ copied: false }), 2000)
    })
  }

  renderJsonView() {
    const { schema } = this.state
    if (!schema) return h('p', null, '暂无数据，请先导出 JSON')

    const text = JSON.stringify(schema, null, 2)
    const lines = text.split('\n').length
    const sizeKB = Math.round(text.length / 1024 * 10) / 10
    const estimatedTokens = Math.ceil(text.length / 3.5)

    return h('div', { class: 'preview-json' },
      h('pre', { class: 'code-block' }, text),
      h('div', { class: 'preview-stats' },
        `共 ${lines} 行，约 ${sizeKB} KB，≈ ${estimatedTokens} tokens`
      )
    )
  }

  renderStatsView() {
    const { schema } = this.state
    if (!schema) return h('p', null, '暂无数据')

    const layers = schema.layers || []
    const typeCounts = {}
    layers.forEach(l => {
      typeCounts[l.type] = (typeCounts[l.type] || 0) + 1
    })

    const images = schema.assets?.images || []
    const fonts = schema.assets?.fonts || []

    return h('div', { class: 'preview-stats-view' },
      h('h3', null, `📐 ${schema.artboard?.name || '未命名'}`),
      h('p', null, `尺寸: ${schema.artboard?.width} × ${schema.artboard?.height}`),
      h('p', null, `图层总数: ${layers.length}`),
      h('h4', null, '图层类型分布:'),
      h('ul', null, Object.entries(typeCounts).map(([type, count]) =>
        h('li', { key: type }, `${type}: ${count}`)
      )),
      h('p', null, `图片资源: ${images.length}`),
      h('p', null, `字体: ${fonts.map(f => f.family).join(', ') || '无'}`),
      h('p', null, `版本: ${schema.version}`),
      h('p', null, `生成时间: ${schema.meta?.generatedAt || '未知'}`)
    )
  }

  render() {
    const { navigate } = this.props
    const { activeTab, copied } = this.state

    return h('div', { class: 'preview-panel' },
      h('div', { class: 'panel-header' },
        h('button', { class: 'btn-back', onClick: () => navigate(PAGES.main) }, '← 返回'),
        h('h2', null, '📄 导出的 JSON 数据')
      ),

      h('div', { class: 'tab-bar' },
        h('button', {
          class: `tab ${activeTab === 'json' ? 'active' : ''}`,
          onClick: () => this.setState({ activeTab: 'json' })
        }, 'JSON'),
        h('button', {
          class: `tab ${activeTab === 'stats' ? 'active' : ''}`,
          onClick: () => this.setState({ activeTab: 'stats' })
        }, '统计信息')
      ),

      h('div', { class: 'panel-body' },
        activeTab === 'json' ? this.renderJsonView() : this.renderStatsView()
      ),

      h('div', { class: 'actions' },
        h('button', { class: 'btn btn-secondary', onClick: this.copyToClipboard },
          copied ? '✅ 已复制' : '📋 复制'
        ),
        h('button', { class: 'btn btn-primary', onClick: () => navigate(PAGES.result, { mode: 'B' }) },
          '🚀 发送给 LLM'
        )
      )
    )
  }
}
