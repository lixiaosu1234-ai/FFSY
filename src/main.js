const _sketch = require('sketch') // eslint-disable-line no-unused-vars
const BrowserWindow = require('sketch-module-web-view')

import { executeRouteA } from './app/exportUseCase'
import { executeRouteB } from './app/generateUseCase'
import { executeRouteDPlus } from './app/packZipUseCase'
import { selectArtboard } from './core/artboard'
import { retrieveConfig, storeConfig } from './infra/keychain'

let browserWindow = null
let _currentContext = null // eslint-disable-line no-unused-vars

export function openMainPanel(context) {
  _currentContext = context

  if (browserWindow) {
    browserWindow.close()
  }

  const options = {
    identifier: 'io.ffsy.sketch2ai.panel',
    x: 0,
    y: 0,
    width: 420,
    height: 680,
    minWidth: 360,
    minHeight: 480,
    title: 'Sketch2AI',
    show: true,
    resizable: true,
    alwaysOnTop: false,
    hasShadow: true,
    opaque: true,
    frame: false
  }

  browserWindow = new BrowserWindow(options)

  browserWindow.once('ready-to-show', () => {
    browserWindow.show()
  })

  browserWindow.webContents.on('did-finish-load', () => {
    injectPluginAPI(context)
  })

  browserWindow.loadURL(require('../resources/webview.html'))
}

export function quickExport(context, mode) {
  _currentContext = context

  switch (mode) {
    case 'A':
      executeRouteA({}).then(result => {
        if (result.success) {
          context.document.showMessage(`JSON 已导出到 ${result.exportResult.outputDir}`)
        } else {
          context.document.showMessage(`导出失败: ${result.error}`)
        }
      }).catch(err => {
        context.document.showMessage(`导出错误: ${err.message}`)
      })
      break
    case 'B':
      handleRouteB(context)
      break
    case 'D+':
      executeRouteDPlus({}).then(result => {
        if (result.success && result.zip) {
          context.document.showMessage(`ZIP 打包完成 (${Math.round(result.zip.size / 1024)}KB)`)
        } else {
          context.document.showMessage(`打包失败: ${result.error}`)
        }
      }).catch(err => {
        context.document.showMessage(`打包错误: ${err.message}`)
      })
      break
    default:
      openMainPanel(context)
  }
}

export function openSettings(context) {
  _currentContext = context
  if (!browserWindow) {
    openMainPanel(context)
    return
  }
  browserWindow.webContents.executeJavaScript(`window.navigateTo && window.navigateTo('config')`)
}

function injectPluginAPI(context) {
  if (!browserWindow) return

  const api = {
    getArtboardInfo: () => {
      const result = selectArtboard()
      return result.data ? result.data.info : null
    },

    getSchema: () => {
      return null
    },

    getConfig: () => {
      return retrieveConfig('userConfig', {
        provider: 'claude',
        model: '',
        outputFormat: 'html',
        temperature: 0.3,
        maxTokens: 8000,
        includeHidden: false,
        flattenGroups: true
      })
    },

    saveConfig: (config) => {
      storeConfig('userConfig', config)
    },

    onNavigate: (_page) => {},

    executeRouteA: async (options) => {
      return await executeRouteA(options)
    },

    executeRouteB: async function* (options) {
      for await (const chunk of executeRouteB(options)) {
        browserWindow.webContents.executeJavaScript(
          `window.onStreamChunk && window.onStreamChunk(${JSON.stringify(chunk)})`
        )
        yield chunk
      }
    },

    executeRouteDPlus: async (options) => {
      return await executeRouteDPlus(options)
    },

    showNotification: (message) => {
      context.document.showMessage(message)
    }
  }

  const bridgeCode = [
    'window.__ffsyCalls = {}',
    'window.__ffsyId = 0',
    'window.addEventListener("ffsy:response", function(e) {',
    '  var data = e.detail',
    '  var pending = window.__ffsyCalls[data.id]',
    '  if (pending) {',
    '    delete window.__ffsyCalls[data.id]',
    '    if (data.error) pending.reject(new Error(data.error))',
    '    else pending.resolve(data.result)',
    '  }',
    '})',
    'window.pluginAPI = {}',
    'window.pluginContext = "injected"'
  ].join('\n')

  browserWindow.webContents.executeJavaScript(bridgeCode)

  Object.keys(api).forEach(function(method) {
    var handler = api[method]

    browserWindow.webContents.on('ffsy:' + method, function(json) {
      var parsed = JSON.parse(json)
      var id = parsed.id
      var args = parsed.args || []

      Promise.resolve().then(function() {
        return handler.apply(null, args)
      }).then(function(result) {
        var payload = JSON.stringify({ id: id, result: result === undefined ? null : result })
        browserWindow.webContents.executeJavaScript(
          'window.dispatchEvent(new CustomEvent("ffsy:response", { detail: ' + payload + ' }))'
        )
      }).catch(function(err) {
        var payload = JSON.stringify({ id: id, error: err.message })
        browserWindow.webContents.executeJavaScript(
          'window.dispatchEvent(new CustomEvent("ffsy:response", { detail: ' + payload + ' }))'
        )
      })
    })

    browserWindow.webContents.executeJavaScript([
      'window.pluginAPI.' + method + ' = function() {',
      '  var id = ++window.__ffsyId;',
      '  var args = Array.prototype.slice.call(arguments);',
      '  return new Promise(function(resolve, reject) {',
      '    window.__ffsyCalls[id] = { resolve: resolve, reject: reject };',
      '    window.postMessage(JSON.stringify({ type: "ffsy:' + method + '", id: id, args: args }), "*");',
      '  });',
      '}'
    ].join('\n'))
  })
}

export function onShutdown() {
  if (browserWindow) {
    browserWindow.close()
    browserWindow = null
  }
}

function handleRouteB(context) {
  openMainPanel(context)
  setTimeout(async () => {
    if (browserWindow) {
      browserWindow.webContents.executeJavaScript('window.navigateTo && window.navigateTo("result", {mode: "B"})')

      const options = {
        provider: retrieveConfig('userConfig', {}).provider || 'claude'
      }
      try {
        for await (const chunk of executeRouteB(options)) {
          browserWindow.webContents.executeJavaScript(
            `window.onStreamChunk && window.onStreamChunk(${JSON.stringify(chunk)})`
          )
        }
      } catch (err) {
        browserWindow.webContents.executeJavaScript(
          `window.onStreamChunk && window.onStreamChunk(${JSON.stringify({type: 'error', message: err.message})})`
        )
      }
    }
  }, 1000)
}
