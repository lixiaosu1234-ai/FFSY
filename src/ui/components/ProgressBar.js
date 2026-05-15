import { h } from 'preact'

export function ProgressBar({ progress = 0, message = '' }) {
  return h('div', { class: 'progress-container' },
    h('div', { class: 'progress-bar-bg' },
      h('div', {
        class: 'progress-bar-fill',
        style: { width: `${Math.min(100, Math.max(0, progress))}%` }
      })
    ),
    message && h('span', { class: 'progress-message' }, `${Math.round(progress)}% - ${message}`)
  )
}
