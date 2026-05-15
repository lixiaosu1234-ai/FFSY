import { selectArtboard } from '../core/artboard'
import { extractLayers } from '../core/extractor'
import { buildSchema } from '../core/schema'
import { renderArtboardImage } from '../core/imageRenderer'
import { generateAnnotatedImage, generateInfoCardImage } from '../core/annotationDrawer'
import { packZip } from '../adapters/output/zipPacker'
import { createExecutionContext } from './executionContext'

export async function executeRouteDPlus(options = {}) {
  const ctx = createExecutionContext(options)

  ctx.onLog('info', 'Route D+: 开始打包流程')
  ctx.onProgress(0, '正在选择画板...')

  const artboardResult = selectArtboard()
  if (!artboardResult.success) {
    ctx.onLog('error', artboardResult.message)
    return { success: false, error: artboardResult.message, code: artboardResult.error }
  }

  const { frame, info, layerCount } = artboardResult.data
  const scale = options.scale || 2
  ctx.onProgress(10, `画板: ${info.name}`)

  ctx.onProgress(15, '正在导出原图...')
  const imageResult = await renderArtboardImage(frame, scale)
  if (!imageResult.success) {
    ctx.onLog('error', imageResult.error)
    return { success: false, error: imageResult.error }
  }
  ctx.onProgress(30, '原图导出完成')

  ctx.onProgress(35, '正在提取图层数据...')
  const { layers } = extractLayers(frame)
  ctx.onProgress(50, `已提取 ${layers.length} 个图层`)

  ctx.onProgress(55, '正在构建 Schema...')
  const schemaResult = buildSchema(layers, info)
  const schema = schemaResult.schema
  ctx.onProgress(65, `Schema 就绪 (${schemaResult.sizeKB}KB)`)

  ctx.onProgress(70, '正在生成标注图...')
  let annotatedBlob = null
  try {
    const annotResult = await generateAnnotatedImage(imageResult.data, schema.layers, scale)
    if (annotResult.success) {
      annotatedBlob = annotResult.blob
    } else {
      ctx.onLog('warn', `标注图生成失败: ${annotResult.error}`)
    }
  } catch (err) {
    ctx.onLog('warn', `标注图生成失败: ${err.message}`)
  }
  ctx.onProgress(80, '标注图生成完成')

  ctx.onProgress(85, '正在生成信息卡片...')
  let infoCardBlob = null
  try {
    const cardResult = await generateInfoCardImage(schema)
    if (cardResult.success) {
      infoCardBlob = cardResult.blob
    } else {
      ctx.onLog('warn', `信息卡片生成失败: ${cardResult.error}`)
    }
  } catch (err) {
    ctx.onLog('warn', `信息卡片生成失败: ${err.message}`)
  }
  ctx.onProgress(90, '信息卡片生成完成')

  ctx.onProgress(92, '正在打包 ZIP...')
  try {
    const zipResult = await packZip(
      {
        original: imageResult.data,
        annotated: annotatedBlob,
        infoCard: infoCardBlob,
        schema
      },
      info.name
    )

    ctx.onProgress(100, '打包完成')
    ctx.onLog('info', `ZIP 包已生成 (${Math.round(zipResult.size / 1024)}KB)`)

    return {
      success: true,
      zip: zipResult,
      metrics: {
        artboardName: info.name,
        layerCount,
        schemaSizeKB: schemaResult.sizeKB,
        hasAnnotated: !!annotatedBlob,
        hasInfoCard: !!infoCardBlob
      }
    }
  } catch (err) {
    ctx.onLog('error', `打包失败: ${err.message}`)
    return { success: false, error: err.message }
  }
}
