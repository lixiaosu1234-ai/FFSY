import { exportFrameAsPNG } from '../infra/sketch'

export async function renderArtboardImage(frame, scale = 2) {
  try {
    const result = exportFrameAsPNG(frame, scale)
    if (result) {
      return { success: true, data: result, scale }
    }
    if (scale > 1) {
      const fallbackResult = exportFrameAsPNG(frame, 1)
      return {
        success: true,
        data: fallbackResult,
        scale: 1,
        downgraded: true
      }
    }
    return { success: false, error: 'Failed to export artboard as PNG' }
  } catch (err) {
    return { success: false, error: err.message }
  }
}

export function getImageDimensions(frame, scale = 1) {
  return {
    width: Math.round(frame.frame.width * scale),
    height: Math.round(frame.frame.height * scale)
  }
}

export function shouldDowngradeScale(frame) {
  const area = frame.frame.width * frame.frame.height
  return area > 25000000
}
