import { createAbortController, normalizeError, ADAPTER_ERRORS } from '../../infra/http'

export { ADAPTER_ERRORS }

export class ClaudeAdapter {
  constructor() {
    this.name = 'claude'
    this.endpoint = 'https://api.anthropic.com/v1'
    this.capabilities = {
      vision: true,
      streaming: true,
      maxTokens: 200000
    }
    this.defaultModel = 'claude-sonnet-4-20250514'
  }

  async validateKey(apiKey) {
    try {
      const response = await fetch(`${this.endpoint}/messages`, {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          model: this.defaultModel,
          max_tokens: 1,
          messages: [{ role: 'user', content: 'Hi' }]
        })
      })
      return response.ok || response.status !== 401
    } catch {
      return false
    }
  }

  estimateTokens(payload) {
    var text = typeof payload === 'string' ? payload : JSON.stringify(payload.schema) + payload.prompt
    return Math.ceil(text.length / 3.5)
  }

  buildRequestBody(payload) {
    const systemPrompt = payload.systemPrompt || 'You are a frontend developer.'
    const userContent = payload.prompt + '\n\n```json\n' + JSON.stringify(payload.schema, null, 2) + '\n```'

    const messages = []
    if (payload.images && payload.images.length > 0) {
      messages.push({
        role: 'user',
        content: [
          { type: 'text', text: userContent },
          ...payload.images.map(img => ({
            type: 'image',
            source: {
              type: 'base64',
              media_type: img.mimeType,
              data: img.base64
            }
          }))
        ]
      })
    } else {
      messages.push({ role: 'user', content: userContent })
    }

    return {
      model: payload.model || this.defaultModel,
      system: systemPrompt,
      messages,
      temperature: payload.temperature ?? 0.3,
      max_tokens: payload.maxTokens ?? 8000,
      stream: true
    }
  }

  async *stream(payload, signal) {
    const apiKey = payload.apiKey
    const controller = createAbortController(60000)
    const abortSignal = signal || controller.signal

    try {
      const response = await fetch(`${this.endpoint}/messages`, {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json'
        },
        body: JSON.stringify(this.buildRequestBody(payload)),
        signal: abortSignal
      })

      if (!response.ok) {
        const error = normalizeError(response)
        yield { type: 'error', ...error }
        return
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let totalInputTokens = 0
      let totalOutputTokens = 0

      try {
        while (true) {
          if (abortSignal && abortSignal.aborted) break
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue
            const data = line.slice(6).trim()
            if (!data) continue

            try {
              const parsed = JSON.parse(data)
              if (parsed.type === 'content_block_delta' && parsed.delta && parsed.delta.text) {
                yield { type: 'delta', content: parsed.delta.text }
                totalOutputTokens++
              }
              if (parsed.type === 'message_delta' && parsed.usage) {
                totalInputTokens = parsed.usage.input_tokens || 0
                totalOutputTokens = parsed.usage.output_tokens || 0
              }
            } catch (e) {
              // skip unparseable chunks
            }
          }
        }
      } finally {
        reader.releaseLock()
      }

      yield { type: 'usage', tokens: { input: totalInputTokens, output: totalOutputTokens } }
    } catch (err) {
      if (err.name === 'AbortError') {
        yield { type: 'error', message: '请求超时', retryable: true, code: ADAPTER_ERRORS.NETWORK_TIMEOUT }
      } else {
        yield { type: 'error', message: err.message, retryable: true, code: ADAPTER_ERRORS.UNKNOWN }
      }
    } finally {
      controller.abort()
    }
  }
}
