const SYMBOL_MAX_DEPTH = 3

export function extractLayers(frame, options = {}) {
  const {
    includeHidden = false,
    minSize = 0,
    symbolDepth = SYMBOL_MAX_DEPTH
  } = options

  const layers = []
  const warnings = []
  let idCounter = 0

  function generateId() {
    return `L_${String(++idCounter).padStart(3, '0')}`
  }

  function extractLayer(layer, parentId = null, depth = 0, symbolDepthCount = 0) {
    if (!layer) return

    if (!includeHidden && layer.hidden) return

    if (!layer.frame) return

    const w = Math.round(layer.frame.width)
    const h = Math.round(layer.frame.height)
    if (minSize > 0 && (w < minSize || h < minSize)) return

    const id = generateId()

    const raw = {
      id,
      sketchId: layer.id,
      type: layer.type,
      name: layer.name,
      frame: {
        x: Math.round(layer.frame.x),
        y: Math.round(layer.frame.y),
        w,
        h
      },
      parent: parentId,
      z: depth,
      hidden: layer.hidden || false,
      locked: layer.locked || false
    }

    raw.style = extractStyle(layer)
    raw.text = extractText(layer)

    if (layer.image) {
      raw.imageRef = extractImageRef(layer)
    }

    if (layer.type === 'SymbolInstance' || layer.type === 'SymbolMaster') {
      raw.symbolId = layer.symbolId || null
      raw.overrides = extractOverrides(layer)

      if (symbolDepthCount < symbolDepth && layer.layers) {
        raw.children = []
        layer.layers.forEach(child => {
          const childLayer = extractLayer(child, id, depth + 1, symbolDepthCount + 1)
          if (childLayer) {
            raw.children.push(childLayer.id)
            layers.push(childLayer)
          }
        })
      } else if (symbolDepthCount >= symbolDepth && layer.layers) {
        raw.symbolRef = {
          id: layer.symbolId || layer.id,
          name: layer.name,
          depth: symbolDepthCount
        }
        raw.children = []
      }
    } else if (layer.layers && layer.layers.length > 0) {
      raw.children = []
      layer.layers.forEach(child => {
        const childLayer = extractLayer(child, id, depth + 1, symbolDepthCount)
        if (childLayer) {
          raw.children.push(childLayer.id)
          layers.push(childLayer)
        }
      })
    }

    return raw
  }

  function extractStyle(layer) {
    const style = {}
    if (!layer.style) return style

    const s = layer.style

    if (s.fills && s.fills.length > 0) {
      const fill = s.fills[0]
      if (fill.fillType === 'Color' || fill.fillType === 0) {
        if (fill.color) {
          if (fill.color.alpha === 0) return
          style.fill = colorToHex(fill.color)
          if (fill.color.alpha !== undefined && fill.color.alpha < 1) {
            style.opacity = Math.round(fill.color.alpha * 100) / 100
          }
        }
      } else if (fill.fillType === 'Gradient' || fill.fillType === 1) {
        style.fill = 'gradient'
        style.gradient = {
          type: fill.gradient ? fill.gradient.gradientType || fill.gradient.type : undefined,
          stops: (fill.gradient ? fill.gradient.stops || [] : []).map(stop => ({
            color: colorToHex(stop.color),
            position: stop.position
          }))
        }
      }
    }

    if (s.borders && s.borders.length > 0) {
      const border = s.borders[0]
      if (border.fillType === 'Color' && border.color) {
        style.border = {
          color: colorToHex(border.color),
          width: Math.round(border.thickness * 100) / 100,
          position: border.position
        }
      }
    }

    if (s.shadows && s.shadows.length > 0) {
      const shadow = s.shadows[0]
      style.shadow = {
        x: shadow.offsetX || 0,
        y: shadow.offsetY || 0,
        blur: shadow.blurRadius || 0,
        spread: shadow.spread || 0,
        color: colorToHex(shadow.color)
      }
    }

    if (s.innerShadows && s.innerShadows.length > 0) {
      const inner = s.innerShadows[0]
      style.innerShadow = {
        x: inner.offsetX || 0,
        y: inner.offsetY || 0,
        blur: inner.blurRadius || 0,
        color: colorToHex(inner.color)
      }
    }

    const corners = extractCorners(layer)
    if (corners) {
      style.radius = corners
    }

    if (s.blur && s.blur.enabled) {
      style.blur = {
        type: s.blur.blurType,
        radius: s.blur.radius
      }
    }

    if (s.opacity !== undefined && s.opacity < 1) {
      style.opacity = Math.round(s.opacity * 100) / 100
    }

    if (Object.keys(style).length === 0) return undefined
    return style
  }

  function extractText(layer) {
    if (layer.type !== 'Text' || !layer.text) return undefined

    const textData = {
      content: layer.text,
      font: layer.style ? layer.style.fontFamily : undefined,
      size: layer.style ? layer.style.fontSize : undefined,
      color: layer.style ? colorToHex(layer.style.textColor) : undefined,
      align: layer.style ? layer.style.textAlignment : undefined,
      lineHeight: layer.style ? layer.style.lineHeight : undefined
    }

    if (layer.style && layer.style.fontWeight) {
      textData.weight = layer.style.fontWeight
    }

    if (layer.fragments && layer.fragments.length > 0) {
      textData.runs = layer.fragments.map(frag => ({
        text: frag.text,
        font: frag.style ? frag.style.fontFamily : textData.font,
        size: frag.style ? frag.style.fontSize : textData.size,
        weight: frag.style ? frag.style.fontWeight : textData.weight,
        color: frag.style ? colorToHex(frag.style.textColor) : textData.color
      }))
    }

    Object.keys(textData).forEach(key => {
      if (textData[key] === undefined) delete textData[key]
    })

    return Object.keys(textData).length > 0 ? textData : undefined
  }

  function extractCorners(layer) {
    if (!layer.style || !layer.style.corners) return undefined
    const corners = layer.style.corners
    if (!corners.hasRadii) return undefined

    return {
      tl: Math.round(corners.radiusAt(0) * 100) / 100,
      tr: Math.round(corners.radiusAt(1) * 100) / 100,
      br: Math.round(corners.radiusAt(2) * 100) / 100,
      bl: Math.round(corners.radiusAt(3) * 100) / 100
    }
  }

  function extractImageRef(layer) {
    if (!layer.image) return undefined
    const img = layer.image
    return {
      id: `IMG_${layer.id}`,
      width: img.width || 0,
      height: img.height || 0,
      base64: img.base64 || null
    }
  }

  function extractOverrides(layer) {
    if (!layer.overrides || layer.overrides.length === 0) return undefined
    return layer.overrides
      .filter(o => o.value !== o.defaultValue)
      .map(o => ({
        path: o.path,
        property: o.property,
        value: typeof o.value === 'object' ? JSON.stringify(o.value) : o.value
      }))
  }

  function colorToHex(color) {
    if (!color) return '#000000FF'
    const r = Math.round((color.red || 0) * 255).toString(16).padStart(2, '0')
    const g = Math.round((color.green || 0) * 255).toString(16).padStart(2, '0')
    const b = Math.round((color.blue || 0) * 255).toString(16).padStart(2, '0')
    const a = Math.round(((color.alpha !== undefined ? color.alpha : 1) * 255)).toString(16).padStart(2, '0')
    return `#${r}${g}${b}${a}`
  }

  if (!frame.layers) return { layers, warnings }

  frame.layers.forEach((layer, index) => {
    const extracted = extractLayer(layer, null, index)
    if (extracted) {
      layers.push(extracted)
    }
  })

  return { layers, warnings }
}
