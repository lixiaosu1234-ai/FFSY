import { createAbortController, ADAPTER_ERRORS } from '../../infra/http'

export { ADAPTER_ERRORS }

export class OllamaAdapter {
  constructor() {
    this.name = 'ollama'
    this.endpoint = 'http://localhost:11434'
    this.capabilities = {
      vision: false,
      streaming: true,
      maxTokens: 128000
    }
    this.defaultModel = 'llama3.3'
  }

  async validateKey() {
    try {
      const response = await fetch(`${this.endpoint}/api/tags`)
      return response.ok
    } catch {
      return false
    }
  }

  async checkService() {
    try {
      const response = await fetch(`${this.endpoint}/api/tags`, { signal: AbortSignal.timeout(3000) })
      return response.ok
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

    return {
      model: payload.model || this.defaultModel,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      options: {
        temperature: payload.temperature ?? 0.3
      },
      stream: true
    }
  }

  async *stream(payload, signal) {
    const controller = createAbortController(300000)
    const abortSignal = signal || controller.signal

    try {
      const serviceAvailable = await this.checkService()
      if (!serviceAvailable) {
        yield {
          type: 'error',
          message: 'Ollama 服务未运行，请先启动 Ollama',
          retryable: true,
          code: ADAPTER_ERRORS.UNKNOWN
        }
        return
      }

      const response = await fetch(`${this.endpoint}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.buildRequestBody(payload)),
        signal: abortSignal
      })

      if (!response.ok) {
        yield {
          type: 'error',
          message: `Ollama 返回错误: ${response.status}`,
          retryable: true,
          code: ADAPTER_ERRORS.SERVER_ERROR
        }
        return
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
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
            if (!line.trim()) continue
            try {
              const parsed = JSON.parse(line)
              if (parsed.message && parsed.message.content) {
                yield { type: 'delta', content: parsed.message.content }
                totalOutputTokens++
              }
              if (parsed.done) {
                yield {
                  type: 'usage',
                  tokens: {
                    input: parsed.prompt_eval_count || 0,
                    output: parsed.eval_count || totalOutputTokens
                  }
                }
                return
              }
            } catch (e) {
              // skip unparseable chunks
            }
          }
        }
      } finally {
        reader.releaseLock()
      }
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
