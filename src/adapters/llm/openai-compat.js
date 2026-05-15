import { fetchWithRetry, createAbortController, normalizeError } from '../../infra/http.js'

export class OpenAICompatAdapter {
  constructor(config) {
    this.name = config.name
    this.baseURL = config.baseURL
    this.model = config.defaultModel || 'gpt-4o'
    this.defaultModel = config.defaultModel || 'gpt-4o'
    this.maxTokens = config.maxTokens || 128000
    this.apiKey = config.apiKey
    this.capabilities = {
      vision: config.vision !== false,
      streaming: true,
      maxTokens: this.maxTokens
    }
  }

  async validateKey() {
    try {
      const response = await fetchWithRetry(`${this.baseURL}/models`, {
        method: 'GET',
        headers: this.buildHeaders()
      }, { retries: 1 })
      return response.status === 200
    } catch {
      return false
    }
  }

  estimateTokens(text) {
    return Math.ceil(text.length / 4)
  }

  buildHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`
    }
  }

  buildRequestBody(schema, images, systemPrompt) {
    const messages = []

    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt })
    }

    const userContent = []

    if (schema) {
      userContent.push({
        type: 'text',
        text: `Design Schema:\n${JSON.stringify(schema, null, 2)}`
      })
    }

    if (images && this.capabilities.vision && images.length > 0) {
      images.forEach(img => {
        userContent.push({
          type: 'image_url',
          image_url: { url: `data:image/png;base64,${img}` }
        })
      })
    }

    messages.push({ role: 'user', content: userContent })

    return {
      model: this.model,
      messages,
      stream: true,
      max_tokens: 8192,
      temperature: 0.3
    }
  }

  async *stream(schema, images, signal) {
    const url = `${this.baseURL}/chat/completions`
    const headers = this.buildHeaders()
    const body = this.buildRequestBody(schema, images)

    const controller = createAbortController(120000)
    const mergedSignal = (function mergeSignals(s1, s2) {
      if (!s1) return s2
      if (!s2) return s1
      const controller = new AbortController()
      const abort = () => controller.abort()
      s1.addEventListener('abort', abort)
      s2.addEventListener('abort', abort)
      return controller.signal
    })(signal, controller.signal)

    const response = await fetchWithRetry(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: mergedSignal
    })

    if (!response.ok) {
      const err = normalizeError(response.status)
      throw Object.assign(new Error(err.message), { code: err.code })
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || !trimmed.startsWith('data: ')) continue

        const data = trimmed.slice(6)
        if (data === '[DONE]') return

        try {
          const parsed = JSON.parse(data)
          const choice = parsed.choices && parsed.choices[0]
          if (!choice) continue

          if (choice.delta && choice.delta.content) {
            yield {
              type: 'text',
              content: choice.delta.content
            }
          }

          if (choice.finish_reason) {
            yield {
              type: 'done',
              content: choice.finish_reason
            }
          }
        } catch {
          // skip malformed JSON lines
        }
      }
    }
  }
}
