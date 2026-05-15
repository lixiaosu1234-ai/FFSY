const TYPE_MAP = {
  Text: 'text',
  Shape: 'shape',
  Image: 'image',
  Group: 'group',
  SymbolInstance: 'symbol',
  Artboard: 'artboard',
  HotSpot: 'hotspot',
  Oval: 'shape',
  Rectangle: 'shape',
  Polygon: 'shape',
  Star: 'shape',
  Triangle: 'shape',
  Line: 'shape',
  Path: 'shape',
  Slice: 'slice',
  Bitmap: 'image'
}

function buildSchema(layers, options) {
  const { includeHidden = false, flattenGroups = true, maxDepth = 10 } = options || {}
  const schema = {
    version: '1.0',
    meta: {
      generatedAt: new Date().toISOString(),
      layerCount: 0,
      visibleLayerCount: 0
    },
    artboard: null,
    layers: []
  }

  if (!layers || layers.length === 0) return schema

  var layerMap = {}
  var rootIds = []

  function collectLayer(node, depth) {
    if (!node || depth > maxDepth) return

    var isGroup = node.type === 'Group'
    var isSymbol = node.type === 'SymbolInstance'

    if (isGroup && flattenGroups) {
      var rawChildren = node.layers || []
      for (var i = 0; i < rawChildren.length; i++) {
        collectLayer(rawChildren[i], depth + 1)
      }
      return
    }

    if (isSymbol) {
      var symbolDepth = 0
      var expandSymbol = function(inst, currentDepth) {
        if (!inst || symbolDepth > 3) return null
        var expanded = inst.expandedLayers || inst.layers || []
        var result = []
        for (var j = 0; j < expanded.length; j++) {
          var child = expanded[j]
          if (child.hidden && !includeHidden) continue
          symbolDepth++
          var expandedChild = expandSymbol(child, currentDepth + 1)
          if (expandedChild) {
            result.push(expandedChild)
          } else {
            result.push(child)
          }
        }
        return result.length > 0 ? result : null
      };
      var expandedChildren = expandSymbol(node, depth)
      if (expandedChildren) {
        for (var k = 0; k < expandedChildren.length; k++) {
          if (Array.isArray(expandedChildren[k])) {
            for (var m = 0; m < expandedChildren[k].length; m++) {
              collectLayer(expandedChildren[k][m], depth + 1)
            }
          } else {
            collectLayer(expandedChildren[k], depth + 1)
          }
        }
      }
      return
    }

    var normalized = normalizeLayer(node, includeHidden)
    if (normalized) {
      layerMap[node.id] = normalized
      rootIds.push(node.id)
    }
  }

  for (var i = 0; i < layers.length; i++) {
    collectLayer(layers[i], 0)
  }

  schema.layers = rootIds.map(function(id) { return layerMap[id] }).filter(Boolean)
  schema.meta.layerCount = schema.layers.length

  var visibleCount = 0
  for (var j = 0; j < schema.layers.length; j++) {
    if (!schema.layers[j].hidden) visibleCount++
  }
  schema.meta.visibleLayerCount = visibleCount

  return schema
}

function normalizeLayer(layer, includeHidden) {
  if (!layer) return null
  if (layer.hidden && !includeHidden) return null

  var frame = layer.frame || {}
  var normalized = {
    id: layer.id,
    name: generateSemanticName(layer.name || 'Unnamed'),
    type: TYPE_MAP[layer.type] || layer.type || 'unknown',
    frame: {
      x: Math.round(frame.x || 0),
      y: Math.round(frame.y || 0),
      width: Math.round(frame.width || 0),
      height: Math.round(frame.height || 0)
    },
    hidden: !!layer.hidden,
    locked: !!layer.locked,
    opacity: layer.style && layer.style.opacity !== undefined ? layer.style.opacity : 1,
    visible: !layer.hidden
  }

  var style = normalizeStyle(layer)
  if (style) normalized.style = style

  if (layer.type === 'Text') {
    normalized.textContent = layer.text || ''
    normalized.fontSize = layer.fontSize || 0
    normalized.fontFamily = applyFontMapping(layer.fontFamily || '')
  }

  if (layer.type === 'Image' || layer.type === 'Bitmap') {
    normalized.imageHash = layer.image && layer.image.hash ? layer.image.hash : null
  }

  if (layer.type === 'SymbolInstance') {
    normalized.symbolId = layer.symbolId || ''
  }

  return normalized
}

function normalizeStyle(layer) {
  if (!layer.style) return null
  var style = layer.style
  var result = {}

  var fills = style.fills
  if (fills && fills.length > 0) {
    result.fills = fills.map(function(f) {
      var fill = { fillType: f.fillType || 'color' }
      if (f.color) {
        fill.color = normalizeColor(f.color)
      }
      if (f.gradient) {
        fill.gradient = {
          type: f.gradient.type || 'linear',
          stops: (f.gradient.stops || []).map(function(s) {
            return {
              position: s.position || 0,
              color: normalizeColor(s.color)
            }
          })
        }
      }
      fill.enabled = f.enabled !== false
      return fill
    })
  }

  var borders = style.borders
  if (borders && borders.length > 0) {
    result.borders = borders.map(function(b) {
      return {
        color: normalizeColor(b.color),
        thickness: b.thickness || 1,
        enabled: b.enabled !== false,
        position: b.position || 'center'
      }
    })
  }

  var shadows = style.shadows
  if (shadows && shadows.length > 0) {
    result.shadows = shadows.map(function(s) {
      return {
        color: normalizeColor(s.color),
        offsetX: s.offsetX || 0,
        offsetY: s.offsetY || 0,
        blur: s.blur || 0,
        spread: s.spread || 0,
        enabled: s.enabled !== false
      }
    })
  }

  var bordersOptions = style.borderOptions
  if (bordersOptions) {
    result.borderOptions = {
      dashPattern: bordersOptions.dashPattern || [],
      lineCap: bordersOptions.lineCap || 'butt',
      lineJoin: bordersOptions.lineJoin || 'miter'
    }
  }

  if (style.corners && style.corners.radii) {
    result.cornerRadius = style.corners.radii[0]
  }

  if (style.blurs && style.blurs.length > 0) {
    result.blur = {
      type: style.blurs[0].blurType || 'gaussian',
      radius: style.blurs[0].radius || 0,
      enabled: style.blurs[0].enabled !== false
    }
  }

  return Object.keys(result).length > 0 ? result : null
}

function normalizeColor(color) {
  if (!color) return null
  if (typeof color === 'string') return color
  if (typeof color === 'object') {
    var r = Math.round((color.red || 0) * 255)
    var g = Math.round((color.green || 0) * 255)
    var b = Math.round((color.blue || 0) * 255)
    var a = color.alpha !== undefined ? Math.round(color.alpha * 255) : 255
    return '#' + [r, g, b, a].map(function(c) {
      return c.toString(16).padStart(2, '0')
    }).join('')
  }
  return null
}

function generateSemanticName(name) {
  return (name || 'Unnamed')
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim() || 'Unnamed'
}

function applyFontMapping(fontName) {
  if (!fontName) return 'sans-serif'
  var lower = fontName.toLowerCase()
  var fallback = getFontFallback()
  for (var key in fallback) {
    if (lower.includes(key)) return fallback[key]
  }
  return fontName
}

function getFontFallback() {
  return {
    'pingfang': 'PingFang SC, system-ui, -apple-system, sans-serif',
    'helvetica': 'Helvetica Neue, Arial, sans-serif',
    'noto': 'Noto Sans SC, system-ui, sans-serif',
    'source han': 'Source Han Sans SC, Noto Sans SC, sans-serif',
    'roboto': 'Roboto, system-ui, sans-serif',
    'inter': 'Inter, system-ui, sans-serif',
    'sf pro': 'SF Pro Display, system-ui, sans-serif',
    'sf mono': 'SF Mono, Menlo, monospace'
  }
}

function chunkSchema(schema, maxSize) {
  maxSize = maxSize || 51200
  var json = JSON.stringify(schema)
  if (json.length <= maxSize) return [schema]

  var chunks = []
  var layers = schema.layers || []
  var chunkSize = Math.ceil(layers.length / Math.ceil(json.length / maxSize))

  for (var i = 0; i < layers.length; i += chunkSize) {
    chunks.push({
      version: schema.version,
      meta: Object.assign({}, schema.meta, { chunkIndex: chunks.length, totalChunks: 0 }),
      artboard: schema.artboard,
      layers: layers.slice(i, i + chunkSize)
    })
  }

  for (var j = 0; j < chunks.length; j++) {
    chunks[j].meta.totalChunks = chunks.length
  }

  return chunks
}

export { buildSchema, normalizeLayer, normalizeColor, chunkSchema, getFontFallback, TYPE_MAP }
