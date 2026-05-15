const ROUTES = {
  A: 'A',
  B: 'B',
  'D+': 'D+'
}

Object.freeze(ROUTES)

export { ROUTES }

export function resolveRoute(mode) {
  if (!mode || !ROUTES[mode]) {
    throw new Error(`Invalid route mode: ${mode}. Must be one of: A, B, D+`)
  }
  return ROUTES[mode]
}

export function getRouteDescription(mode) {
  const descriptions = {
    A: '导出 JSON 到本地文件（供 Trae/Cursor @引用）',
    B: '直接调用 LLM API，插件内 HTML 预览',
    'D+': '导出「原图+标注图+信息卡片」三图 ZIP 包'
  }
  return descriptions[mode] || '未知路线'
}

export function validateRouteConfig(mode, config) {
  const route = resolveRoute(mode)

  if (route === ROUTES.B) {
    if (!config.apiKey) {
      return { valid: false, error: 'Route B 需要配置 API Key' }
    }
    if (!config.provider) {
      return { valid: false, error: 'Route B 需要选择 LLM 提供商' }
    }
  }

  if (route === ROUTES.A) {
    if (!config.outputDir) {
      return { valid: true, warning: '将使用默认输出目录 ~/Downloads/ffsy-exports/' }
    }
  }

  return { valid: true }
}
