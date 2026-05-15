import { h, render } from 'preact'
import { App } from '../src/ui/App.js'

const savedConfig = {
  provider: 'claude',
  model: '',
  outputFormat: 'html',
  temperature: 0.3,
  maxTokens: 8000,
  includeHidden: false,
  flattenGroups: true
}

window.onStreamChunk = function(chunk) {
  var event = new CustomEvent('stream-chunk', { detail: chunk })
  window.dispatchEvent(event)
}

window.renderApp = function() {
  render(h(App, {
    config: savedConfig,
    pluginContext: window.pluginContext,
    onError: function(error, info) {
      console.error('[Sketch2AI]', error, info)
    }
  }), document.getElementById('app'))
}

window.renderApp()
