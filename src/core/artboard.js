import { getSelectedFrame, getFrameInfo, getLayerCount, checkSketchVersion } from '../infra/sketch'

export const ERRORS = {
  NO_ARTBOARD: 'NO_ARTBOARD',
  INCOMPATIBLE_VERSION: 'INCOMPATIBLE_VERSION',
  ARTBOARD_TOO_LARGE: 'ARTBOARD_TOO_LARGE'
}

export function selectArtboard() {
  const versionCheck = checkSketchVersion()
  if (!versionCheck.compatible) {
    return {
      success: false,
      error: ERRORS.INCOMPATIBLE_VERSION,
      message: '请升级 Sketch 至 97 或更高版本',
      data: null
    }
  }

  const frame = getSelectedFrame()
  if (!frame) {
    return {
      success: false,
      error: ERRORS.NO_ARTBOARD,
      message: '请先选中一个 Artboard / Frame',
      data: null
    }
  }

  const info = getFrameInfo(frame)
  const layerCount = getLayerCount(frame)

  return {
    success: true,
    error: null,
    message: null,
    data: {
      frame,
      info,
      layerCount
    }
  }
}

export function getArtboardInfo(frame) {
  return getFrameInfo(frame)
}
