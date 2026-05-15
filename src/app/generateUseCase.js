import { selectArtboard } from '../core/artboard'
import { extractLayers } from '../core/extractor'
import { buildSchema } from '../core/schema'
import { exportFrameAsBase64 } from '../infra/sketch'
import { generateHTML, estimateCost } from '../adapters/output/apiClient'
import { retrieveApiKey } from '../infra/keychain'
import { createExecutionContext } from './executionContext'

const DEFAULT_SYSTEM_PROMPT = `You are an expert frontend developer specializing in pixel-perfect design implementation.
Your task is to convert structured design JSON data into clean, semantic HTML/CSS code.

Requirements:
1. Pixel-perfect restoration of the design
2. Semantic HTML5 tags (header, nav, main, section, article, footer, etc.)
3. CSS embedded in <style> tag within <head>
4. No external dependencies or CDN links
5. Mobile viewport meta tag included
6. All text must match the design data exactly
7. Use accurate colors, fonts, sizes, and spacing from the JSON
8. Support basic interactions (hover, focus states)
9. Output ONLY the complete HTML document, no explanations`

const HTML_OUTPUT_PROMPT = `Convert this design JSON into a pixel-perfect HTML page.
Return ONLY the complete HTML document with embedded CSS. No explanations.`

const REACT_OUTPUT_PROMPT = `Convert this design JSON into a React functional component with CSS modules.
Use TypeScript. Include proper types for props. No external UI libraries.`

const VUE_OUTPUT_PROMPT = `Convert this design JSON into a Vue 3 Single File Component with scoped styles.
Use Composition API with <script setup>. No external UI libraries.`

function getPromptForFormat(format) {
  switch (format) {
    case 'react': return REACT_OUTPUT_PROMPT
    case 'vue': return VUE_OUTPUT_PROMPT
    default: return HTML_OUTPUT_PROMPT
  }
}

export async function* executeRouteB(options = {}) {
  const ctx = createExecutionContext(options)
  const { provider, outputFormat = 'html', customPrompt = '', model, temperature, maxTokens } = options

  ctx.onLog('info', `Route B: 开始生成流程 (${provider})`)
  ctx.onProgress(0, '正在选择画板...')

  const artboardResult = selectArtboard()
  if (!artboardResult.success) {
    ctx.onLog('error', artboardResult.message)
    yield { type: 'error', message: artboardResult.message, code: artboardResult.error }
    return
  }

  const { frame, info, layerCount } = artboardResult.data
  ctx.onProgress(5, `画板: ${info.name}`)

  ctx.onProgress(10, '正在提取图层数据...')
  const includeHidden = ctx.config.includeHidden || false
  const { layers } = extractLayers(frame, { includeHidden })
  ctx.onProgress(30, `已提取 ${layers.length} 个图层`)

  ctx.onProgress(35, '正在构建 Schema...')
  const schemaResult = buildSchema(layers, info)
  const schema = schemaResult.schema

  ctx.onProgress(40, `Schema 就绪 (${schemaResult.sizeKB}KB, ~${Math.ceil(schemaResult.sizeKB * 1024 / 3.5)} tokens)`)

  ctx.onProgress(42, '正在导出画板图片...')
  const images = []
  try {
    var base64 = exportFrameAsBase64(frame)
    if (base64) images.push(base64)
  } catch (_e) { /* non-critical: image export may fail in headless */ }

  const apiKey = options.apiKey || retrieveApiKey(provider)
  if (!apiKey) {
    const msg = `未配置 ${provider} API Key`
    ctx.onLog('error', msg)
    yield { type: 'error', message: msg, code: 'NO_API_KEY' }
    return
  }

  const prompt = getPromptForFormat(outputFormat)
  const fullPrompt = customPrompt ? `${prompt}\n\nAdditional instructions: ${customPrompt}` : prompt

  ctx.onProgress(45, '正在调用 LLM...')

  var cumulativeChars = 0
  try {
    for await (const chunk of generateHTML({
      provider,
      apiKey,
      schema,
      images,
      prompt: fullPrompt,
      systemPrompt: DEFAULT_SYSTEM_PROMPT,
      model,
      temperature,
      maxTokens
    })) {
      if (chunk.type === 'error') {
        ctx.onLog('error', chunk.message)
        yield chunk
        return
      }
      if (chunk.type === 'delta') {
        cumulativeChars += chunk.content.length
        ctx.onProgress(45 + Math.min(50, Math.floor(cumulativeChars / 200)), '生成中...')
        yield chunk
      }
      if (chunk.type === 'usage') {
        yield chunk
      }
      if (chunk.type === 'complete') {
        ctx.onProgress(100, '生成完成')
        yield {
          type: 'complete',
          html: chunk.html,
          schema,
          metrics: {
            artboardName: info.name,
            layerCount,
            schemaSizeKB: schemaResult.sizeKB,
            provider
          }
        }
      }
    }
  } catch (err) {
    ctx.onLog('error', err.message)
    yield { type: 'error', message: err.message, retryable: true }
  }
}

export async function estimateCostForRouteB(options) {
  const { provider } = options
  const artboardResult = selectArtboard()
  if (!artboardResult.success) return null

  const { frame, info } = artboardResult.data
  const { layers } = extractLayers(frame)
  const { schema } = buildSchema(layers, info)

  const schemaString = JSON.stringify(schema)
  const prompt = DEFAULT_SYSTEM_PROMPT + getPromptForFormat(options.outputFormat || 'html')

  return estimateCost(provider, schemaString, prompt)
}
