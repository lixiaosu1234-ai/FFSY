import { h, Component } from 'preact'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info)
    if (this.props.onError) {
      this.props.onError(error, info)
    }
  }

  render() {
    if (this.state.hasError) {
      return h('div', { class: 'error-boundary' },
        h('h3', null, '⚠️ 发生错误'),
        h('p', null, this.state.error?.message || '未知错误'),
        h('button', {
          class: 'btn btn-primary',
          onClick: () => this.setState({ hasError: false, error: null })
        }, '重试')
      )
    }
    return this.props.children
  }
}
