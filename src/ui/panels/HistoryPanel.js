import { h, Component } from 'preact'
import { PAGES } from '../App'

export class HistoryPanel extends Component {
  constructor(props) {
    super(props)
    this.state = {
      searchQuery: '',
      filter: 'all'
    }
  }

  getFilteredHistory() {
    const { history } = this.props
    const { searchQuery, filter } = this.state

    let items = history || []

    if (filter === 'today') {
      const today = new Date().toDateString()
      items = items.filter(item => new Date(item.timestamp).toDateString() === today)
    } else if (filter === 'week') {
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
      items = items.filter(item => new Date(item.timestamp).getTime() > weekAgo)
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      items = items.filter(item =>
        (item.artboardName && item.artboardName.toLowerCase().includes(q)) ||
        (item.provider && item.provider.toLowerCase().includes(q))
      )
    }

    return items
  }

  render() {
    const { navigate } = this.props
    const { searchQuery, filter } = this.state
    const filteredHistory = this.getFilteredHistory()

    return h('div', { class: 'history-panel' },
      h('div', { class: 'panel-header' },
        h('button', { class: 'btn-back', onClick: () => navigate(PAGES.main) }, '← 返回'),
        h('h2', null, '📚 历史记录')
      ),

      h('div', { class: 'panel-body' },
        h('div', { class: 'history-toolbar' },
          h('input', {
            type: 'text',
            value: searchQuery,
            onInput: (e) => this.setState({ searchQuery: e.target.value }),
            placeholder: '🔍 搜索...',
            class: 'search-input'
          }),
          h('div', { class: 'filter-buttons' },
            h('button', {
              class: `btn-sm ${filter === 'all' ? 'active' : ''}`,
              onClick: () => this.setState({ filter: 'all' })
            }, '全部'),
            h('button', {
              class: `btn-sm ${filter === 'today' ? 'active' : ''}`,
              onClick: () => this.setState({ filter: 'today' })
            }, '今日'),
            h('button', {
              class: `btn-sm ${filter === 'week' ? 'active' : ''}`,
              onClick: () => this.setState({ filter: 'week' })
            }, '本周')
          )
        ),

        filteredHistory.length === 0 && h('p', { class: 'empty-message' }, '暂无历史记录'),

        h('div', { class: 'history-list' },
          filteredHistory.map((item, index) =>
            h('div', { class: 'history-item', key: index },
              h('div', { class: 'history-item-header' },
                h('span', { class: 'history-artboard' }, `📐 ${item.artboardName || '未命名'}`),
                h('span', { class: 'history-time' }, new Date(item.timestamp).toLocaleString())
              ),
              h('div', { class: 'history-item-meta' },
                h('span', null, `🤖 ${item.provider || '未知'}`),
                item.score && h('span', null, `🎯 ${item.score}%`),
                item.cost && h('span', null, `💰 ${item.cost}`)
              ),
              h('div', { class: 'history-item-actions' },
                h('button', {
                  class: 'btn-sm',
                  onClick: () => {
                    this.props.updateConfig({ provider: item.provider, model: item.model })
                    navigate(PAGES.main)
                  }
                }, '复用配置'),
                h('button', {
                  class: 'btn-sm btn-danger',
                  onClick: () => {
                    const { history } = this.props
                    const filtered = history.filter((_, i) => i !== index)
                    this.props.onDeleteHistory && this.props.onDeleteHistory(filtered)
                  }
                }, '删除')
              )
            )
          )
        )
      ),

      filteredHistory.length > 0 &&
        h('div', { class: 'actions' },
          h('button', { class: 'btn btn-secondary btn-danger' }, '清空全部')
        )
    )
  }
}
