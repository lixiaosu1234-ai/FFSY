import { h, Component } from 'preact'
import { MainPanel } from './panels/MainPanel'
import { ConfigPanel } from './panels/ConfigPanel'
import { PreviewPanel } from './panels/PreviewPanel'
import { ResultPanel } from './panels/ResultPanel'
import { HistoryPanel } from './panels/HistoryPanel'
import { ErrorBoundary } from './components/ErrorBoundary'

const PAGES = {
  main: 'main',
  config: 'config',
  preview: 'preview',
  result: 'result',
  history: 'history'
}

export class App extends Component {
  constructor(props) {
    super(props)
    this.state = {
      page: PAGES.main,
      pageParams: {},

      selection: {
        artboardId: null,
        info: null,
        layerCount: 0
      },

      config: {
        provider: props.config?.provider || 'claude',
        model: props.config?.model || '',
        outputFormat: props.config?.outputFormat || 'html',
        temperature: props.config?.temperature || 0.3,
        maxTokens: props.config?.maxTokens || 8000,
        includeHidden: props.config?.includeHidden || false,
        flattenGroups: props.config?.flattenGroups !== false
      },

      pipeline: {
        stage: 'idle',
        progress: 0,
        message: '',
        error: null
      },

      output: {
        schema: null,
        html: null,
        partialHtml: '',
        zipBlob: null,
        exportResult: null,
        metrics: null
      },

      history: []
    }

    this.navigate = this.navigate.bind(this)
    this.updateConfig = this.updateConfig.bind(this)
    this.updateSelection = this.updateSelection.bind(this)
    this.setPipelineState = this.setPipelineState.bind(this)
    this.setOutput = this.setOutput.bind(this)
    this.addHistory = this.addHistory.bind(this)
  }

  navigate(page, params = {}) {
    this.setState({ page, pageParams: params })
  }

  updateConfig(updates) {
    this.setState(prev => ({
      config: { ...prev.config, ...updates }
    }))
    if (this.props.onConfigChange) {
      this.props.onConfigChange({ ...this.state.config, ...updates })
    }
  }

  updateSelection(selection) {
    this.setState({ selection })
  }

  setPipelineState(updates) {
    this.setState(prev => ({
      pipeline: { ...prev.pipeline, ...updates }
    }))
  }

  setOutput(updates) {
    this.setState(prev => ({
      output: { ...prev.output, ...updates }
    }))
  }

  addHistory(item) {
    this.setState(prev => ({
      history: [item, ...prev.history].slice(0, 20)
    }))
  }

  renderPage() {
    const { page, pageParams, selection, config, pipeline, output, history } = this.state
    const props = {
      pageParams,
      selection,
      config,
      pipeline,
      output,
      history,
      navigate: this.navigate,
      updateConfig: this.updateConfig,
      updateSelection: this.updateSelection,
      setPipelineState: this.setPipelineState,
      setOutput: this.setOutput,
      addHistory: this.addHistory,
      pluginContext: this.props.pluginContext
    }

    switch (page) {
      case PAGES.main: return h(MainPanel, props)
      case PAGES.config: return h(ConfigPanel, props)
      case PAGES.preview: return h(PreviewPanel, props)
      case PAGES.result: return h(ResultPanel, props)
      case PAGES.history: return h(HistoryPanel, props)
      default: return h(MainPanel, props)
    }
  }

  render() {
    return h(ErrorBoundary, { onError: this.props.onError }, this.renderPage())
  }
}

export { App as default, PAGES }
