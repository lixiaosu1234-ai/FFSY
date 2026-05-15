export function createCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

export function loadImageFromBuffer(buffer, mimeType = 'image/png') {
  return new Promise((resolve, reject) => {
    const blob = new Blob([buffer], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = (err) => {
      URL.revokeObjectURL(url)
      reject(err)
    }
    img.src = url
  })
}

export function drawAnnotationLayer(ctx, layer, scale = 2) {
  if (!layer.frame) return

  const x = layer.frame.x * scale
  const y = layer.frame.y * scale
  const w = layer.frame.w * scale
  const h = layer.frame.h * scale

  ctx.strokeStyle = '#0066FF'
  ctx.lineWidth = 2
  ctx.setLineDash([6, 4])
  ctx.strokeRect(x, y, w, h)
  ctx.setLineDash([])

  const label = `${layer.name || layer.type} (${layer.frame.w}x${layer.frame.h})`
  ctx.fillStyle = '#0066FF'
  ctx.font = `${12 * scale}px -apple-system, sans-serif`
  const textWidth = ctx.measureText(label).width
  const labelY = y - 4 > 0 ? y - 4 : y + h + 16

  ctx.fillStyle = 'rgba(0, 102, 255, 0.85)'
  ctx.fillRect(x, labelY - 14, textWidth + 8, 16)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(label, x + 4, labelY)
}

export function drawAnnotations(baseImage, layers, scale = 2) {
  const canvas = createCanvas(baseImage.width, baseImage.height)
  const ctx = canvas.getContext('2d')

  ctx.drawImage(baseImage, 0, 0)
  layers.forEach(layer => drawAnnotationLayer(ctx, layer, scale))

  return canvas
}

export function canvasToBlob(canvas, format = 'image/png') {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Canvas toBlob failed'))
    }, format, 1.0)
  })
}

export function drawInfoCard(schema) {
  const width = 600
  const padding = 24
  const lineHeight = 28
  const fontSize = 14
  const titleSize = 20

  const artboard = schema.artboard
  const layers = schema.layers || []

  const colorCount = new Set(
    layers
      .map(l => l.style && l.style.fill)
      .filter(Boolean)
  ).size

  const fontCount = new Set(
    layers
      .filter(l => l.text)
      .map(l => l.text.font)
      .filter(Boolean)
  ).size

  const lines = [
    `Artboard: ${artboard.name}`,
    `尺寸: ${artboard.width} × ${artboard.height}`,
    `图层总数: ${layers.length}`,
    `颜色数: ${colorCount}`,
    `字体数: ${fontCount}`,
    `生成时间: ${schema.meta.generatedAt}`,
    `生成工具: ${schema.meta.generator} v${schema.meta.pluginVersion}`
  ]

  const height = padding * 2 + lines.length * lineHeight + titleSize + 8
  const canvas = createCanvas(width, height)
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#1a1a2e'
  ctx.fillRect(0, 0, width, height)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = `bold ${titleSize}px -apple-system, sans-serif`
  ctx.fillText('Design Info Card', padding, padding + titleSize)

  ctx.font = `${fontSize}px -apple-system, monospace`
  lines.forEach((line, i) => {
    ctx.fillStyle = '#a0a0b0'
    ctx.fillText(line, padding, padding + titleSize + 12 + (i + 1) * lineHeight)
  })

  return canvas
}
