import { getAdapter } from '../llm/index'

export async function* generateHTML(payload) {
  const { provider, apiKey, schema, prompt, systemPrompt, model, temperature, maxTokens, images } = payload

  if (!provider) {
    yield { type: 'error', message: '未选择 LLM 提供商', retryable: false }
    return
  }
  if (!apiKey) {
    yield { type: 'error', message: '未配置 API Key', retryable: false }
    return
  }

  const adapter = getAdapter(provider)

  const adapterPayload = {
    apiKey,
    schema,
    prompt,
    systemPrompt,
    model,
    temperature,
    maxTokens,
    images
  }

  let buffer = ''
  let hasError = false

  try {
    for await (const chunk of adapter.stream(adapterPayload)) {
      if (chunk.type === 'error') {
        hasError = true
        yield chunk
        break
      }
      if (chunk.type === 'delta') {
        buffer += chunk.content
        yield { type: 'delta', content: chunk.content, partial: buffer }
      }
      if (chunk.type === 'usage') {
        yield { type: 'usage', tokens: chunk.tokens }
      }
    }

    if (!hasError) {
      yield { type: 'complete', html: buffer }
    }
  } catch (err) {
    yield { type: 'error', message: err.message, retryable: true }
  }
}

export async function validateApiKey(provider, apiKey) {
  try {
    const adapter = getAdapter(provider)
    return await adapter.validateKey(apiKey)
  } catch {
    return false
  }
}

export function estimateCost(provider, schemaString, promptString) {
  const adapter = getAdapter(provider)
  const payload = { schema: JSON.parse(schemaString), prompt: promptString }
  const tokens = adapter.estimateTokens(payload)

  const prices = {
    openai: { input: 2.5, output: 10.0 },
    claude: { input: 3.0, output: 15.0 },
    deepseek: { input: 0.14, output: 0.28 },
    qwen: { input: 0.34, output: 1.36 }
  }

  const price = prices[provider] || prices.deepseek
  const estimatedCost = (tokens * price.input / 1000000) + (tokens * price.output / 1000000)

  return { tokens, estimatedCostUSD: Math.round(estimatedCost * 10000) / 10000 }
}
