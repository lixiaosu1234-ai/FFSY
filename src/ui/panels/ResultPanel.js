import { h, Component } from 'preact'
import { PAGES } from '../App'

export class ResultPanel extends Component {
  constructor(props) {
    super(props)
    this.state = {
      activeTab: 'preview',
      htmlContent: '',
      metrics: null
    }
    this.iframeRef = null
  }

  componentDidMount() {
    const { output } = this.props
    if (output.html) {
      this.updatePreview(output.html)
    }
    if (output.metrics) {
      this.setState({ metrics: output.metrics })
    }
  }

  componentDidUpdate(prevProps) {
    if (this.props.output.html !== prevProps.output.html && this.props.output.html) {
      this.updatePreview(this.props.output.html)
    }
    if (this.props.output.metrics !== prevProps.output.metrics) {
      this.setState({ metrics: this.props.output.metrics })
    }
  }

  updatePreview(html) {
    this.setState({ htmlContent: html })
    if (this.iframeRef) {
      const doc = this.iframeRef.contentDocument
      if (doc) {
        doc.open()
        doc.write(html)
        doc.close()
      }
    }
  }

  renderPreview() {
    const { htmlContent } = this.state
    if (!htmlContent) {
      return h('div', { class: 'preview-placeholder' },
        h('p', null, '请先点击"一键生成代码"'),
        h('p', { class: 'hint' }, '或从主面板触发生成')
      )
    }

    return h('iframe', {
      ref: (el) => { this.iframeRef = el },
      class: 'preview-iframe',
      sandbox: 'allow-same-origin',
      csp: "default-src 'self'; script-src 'none'; style-src 'unsafe-inline'",
      srcdoc: htmlContent
    })
  }

  renderCode() {
    const { htmlContent } = this.state
    if (!htmlContent) return h('p', null, '暂无代码')

    return h('pre', { class: 'code-block code-full' }, htmlContent)
  }

  render() {
    const { navigate, pipeline } = this.props
    const { activeTab, metrics } = this.state
    const isProcessing = pipeline.stage !== 'idle' && pipeline.stage !== 'done' && pipeline.stage !== 'error'

    return h('div', { class: 'result-panel' },
      h('div', { class: 'panel-header' },
        h('button', { class: 'btn-back', onClick: () => navigate(PAGES.main) }, '← 返回'),
        h('h2', null, '🎨 生成结果')
      ),

      h('div', { class: 'tab-bar' },
        h('button', {
          class: `tab ${activeTab === 'preview' ? 'active' : ''}`,
          onClick: () => this.setState({ activeTab: 'preview' })
        }, '预览'),
        h('button', {
          class: `tab ${activeTab === 'code' ? 'active' : ''}`,
          onClick: () => this.setState({ activeTab: 'code' })
        }, '代码')
      ),

      metrics && h('div', { class: 'metrics-bar' },
        metrics.artboardName && h('span', null, `📐 ${metrics.artboardName}`),
        metrics.provider && h('span', null, `🤖 ${metrics.provider}`),
        metrics.schemaSizeKB && h('span', null, `📊 ${metrics.schemaSizeKB}KB`),
        metrics.reductionScore && h('span', null, `🎯 还原度: ${metrics.reductionScore}%`),
        metrics.cost && h('span', null, `💰 ${metrics.cost}`)
      ),

      h('div', { class: 'panel-body result-body' },
        activeTab === 'preview' ? this.renderPreview() : this.renderCode()
      ),

      h('div', { class: 'actions' },
        h('button', {
          class: 'btn btn-secondary',
          onClick: () => navigate(PAGES.main),
          disabled: isProcessing
        }, '🔄 重新生成'),

        h('button', {
          class: 'btn btn-primary',
          onClick: () => {
            if (this.state.htmlContent) {
              const blob = new Blob([this.state.htmlContent], { type: 'text/html' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `${metrics?.artboardName || 'output'}.html`
              a.click()
              URL.revokeObjectURL(url)
            }
          }
        }, '📥 下载代码')
      )
    )
  }
}
