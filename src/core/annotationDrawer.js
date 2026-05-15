import { drawAnnotations, canvasToBlob, drawInfoCard } from '../infra/canvas'

export async function generateAnnotatedImage(imageData, layers, scale = 2) {
  try {
    const img = await loadImage(imageData)
    const canvas = drawAnnotations(img, layers, scale)
    const blob = await canvasToBlob(canvas, 'image/png')
    return { success: true, blob, canvas }
  } catch (err) {
    return { success: false, error: err.message }
  }
}

export async function generateInfoCardImage(schema) {
  try {
    const canvas = drawInfoCard(schema)
    const blob = await canvasToBlob(canvas, 'image/png')
    return { success: true, blob, canvas }
  } catch (err) {
    return { success: false, error: err.message }
  }
}

function loadImage(data) {
  return new Promise((resolve, reject) => {
    if (data instanceof Image) {
      resolve(data)
      return
    }
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    if (typeof data === 'string') {
      img.src = data
    } else if (data instanceof Blob) {
      img.src = URL.createObjectURL(data)
    } else if (data instanceof ArrayBuffer) {
      const blob = new Blob([data], { type: 'image/png' })
      img.src = URL.createObjectURL(blob)
    } else {
      reject(new Error('Unsupported image data type'))
    }
  })
}
