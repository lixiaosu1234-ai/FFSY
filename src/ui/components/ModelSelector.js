import { h, Component } from 'preact'
import { getAllAdapterInfo } from '../../adapters/llm/index'

export class ModelSelector extends Component {
  render() {
    const { value, onChange, onModelChange } = this.props
    const providers = getAllAdapterInfo()

    return h('div', { class: 'model-selector' },
      h('label', null, '🤖 选择模型'),
      h('select', {
        value: value,
        onChange: (e) => {
          const provider = providers.find(p => p.provider === e.target.value)
          onChange(e.target.value)
          if (onModelChange && provider) {
            onModelChange(provider.defaultModel)
          }
        },
        class: 'model-select'
      },
        providers.map(p =>
          h('option', { value: p.provider, key: p.provider },
            `${p.name} (${p.capabilities.streaming ? '⚡流式' : ''} ${p.capabilities.vision ? '👁️视觉' : ''})`
          )
        )
      )
    )
  }
}
