const sketch = require('sketch')

export function getSelectedDocument() {
  return sketch.getSelectedDocument()
}

export function getSelectedLayers() {
  const doc = getSelectedDocument()
  return doc.selectedLayers.layers
}

export function getSelectedFrame() {
  const selected = getSelectedLayers()
  if (!selected || selected.length === 0) {
    return null
  }
  const layer = selected[0]
  if (layer.type === 'Artboard' || layer.type === 'SymbolMaster') {
    return layer
  }
  let parent = layer.parent
  while (parent) {
    if (parent.type === 'Artboard' || parent.type === 'SymbolMaster' || parent.type === 'Group') {
      return parent
    }
    parent = parent.parent
  }
  return null
}

export function getFrameBounds(frame) {
  if (!frame || !frame.frame) return null
  return {
    x: Math.round(frame.frame.x),
    y: Math.round(frame.frame.y),
    width: Math.round(frame.frame.width),
    height: Math.round(frame.frame.height)
  }
}

export function getFrameInfo(frame) {
  if (!frame) return null
  return {
    id: frame.id,
    name: frame.name,
    ...getFrameBounds(frame)
  }
}

export function getLayerCount(frame) {
  if (!frame || !frame.layers) return 0
  let count = 0
  function countLayers(layer) {
    count++
    if (layer.layers) {
      layer.layers.forEach(countLayers)
    }
  }
  frame.layers.forEach(countLayers)
  return count
}

export function checkSketchVersion() {
  const version = sketch.version
  if (!version) return { compatible: false, version: 'unknown' }
  const major = version.sketch || 0
  return {
    compatible: major >= 97,
    version: String(major)
  }
}

function exportFrameAsPNG(frame, scale) {
  try {
    return sketch.export(frame, { scales: String(scale || 2), formats: 'png', output: false })
  } catch (err) {
    sketch.UI.message('Export error: ' + err.message)
    return null
  }
}

function exportFrameAsBase64(frame) {
  try {
    var nsData = sketch.export(frame, { scales: '2', formats: 'png', output: false })
    if (!nsData) return null
    if (typeof nsData === 'string') return nsData
    if (nsData.toBase64String) {
      return nsData.toBase64String()
    }
    if (Buffer && Buffer.isBuffer(nsData)) {
      return nsData.toString('base64')
    }
    return String(nsData)
  } catch (err) {
    sketch.UI.message('Export base64 error: ' + err.message)
    return null
  }
}

export { exportFrameAsPNG, exportFrameAsBase64 }
