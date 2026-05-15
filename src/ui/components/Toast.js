import { h, Component } from 'preact'

export class Toast extends Component {
  render() {
    const { message, type = 'info', visible = false, onClose } = this.props
    if (!visible) return null

    return h('div', { class: `toast toast-${type}` },
      h('span', null, message),
      onClose && h('button', { class: 'toast-close', onClick: onClose }, '×')
    )
  }
}
