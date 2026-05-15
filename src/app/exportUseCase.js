import { selectArtboard } from '../core/artboard'
import { extractLayers } from '../core/extractor'
import { buildSchema } from '../core/schema'
import { exportToFile } from '../adapters/output/fileWriter'
import { createExecutionContext } from './executionContext'

export async function executeRouteA(options = {}) {
  const ctx = createExecutionContext(options)

  ctx.onLog('info', 'Route A: 开始导出流程')
  ctx.onProgress(0, '正在选择画板...')

  const artboardResult = selectArtboard()
  if (!artboardResult.success) {
    ctx.onLog('error', artboardResult.message)
    return { success: false, error: artboardResult.message, code: artboardResult.error }
  }

  const { frame, info, layerCount } = artboardResult.data
  ctx.onProgress(10, `画板: ${info.name} (${layerCount} 图层)`)

  ctx.onProgress(20, '正在提取图层数据...')
  const includeHidden = ctx.config.includeHidden || false
  const { layers, warnings } = extractLayers(frame, { includeHidden })

  if (warnings.length > 0) {
    warnings.forEach(w => ctx.onLog('warn', w))
  }

  ctx.onProgress(50, `已提取 ${layers.length} 个图层`)

  ctx.onProgress(60, '正在构建 FFSY Schema...')
  const schemaResult = buildSchema(layers, info, {
    flattenGroups: ctx.config.flattenGroups !== false,
    maxNestingDepth: ctx.config.maxNestingDepth || 10
  })

  const schema = schemaResult.schema
  ctx.onProgress(80, `Schema 构建完成 (${schemaResult.sizeKB}KB)`)

  if (schemaResult.chunked) {
    ctx.onLog('warn', `数据已分块 (${schemaResult.chunks.length} 块)，仅导出完整Schema`)
  }

  ctx.onProgress(90, '正在写入文件...')
  const exportResult = exportToFile(schema, { outputDir: ctx.outputDir })

  ctx.onProgress(100, '导出完成')
  ctx.onLog('info', `文件已保存到 ${exportResult.outputDir}`)

  return {
    success: true,
    schema,
    exportResult,
    metrics: {
      layerCount,
      warnings: warnings.length,
      sizeKB: schemaResult.sizeKB,
      chunked: schemaResult.chunked
    }
  }
}
