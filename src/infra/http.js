const ADAPTER_ERRORS = {
  AUTH_FAILED: 'AUTH_FAILED',
  RATE_LIMITED: 'RATE_LIMITED',
  CONTEXT_OVERFLOW: 'CONTEXT_OVERFLOW',
  CONTENT_FILTER: 'CONTENT_FILTER',
  NETWORK_TIMEOUT: 'NETWORK_TIMEOUT',
  SERVER_ERROR: 'SERVER_ERROR',
  UNKNOWN: 'UNKNOWN'
}

Object.freeze(ADAPTER_ERRORS)

export { ADAPTER_ERRORS }

export function createAbortController(timeoutMs = 60000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const originalAbort = controller.abort.bind(controller)
  controller.abort = () => {
    clearTimeout(timer)
    originalAbort()
  }
  return controller
}

export function normalizeError(status) {
  if (!status) {
    return { type: ADAPTER_ERRORS.NETWORK_TIMEOUT, retryable: true }
  }
  if (typeof status === 'object') {
    status = status.status
  }
  if (status === 401) return { type: ADAPTER_ERRORS.AUTH_FAILED, retryable: false }
  if (status === 429) return { type: ADAPTER_ERRORS.RATE_LIMITED, retryable: true }
  if (status === 400) return { type: ADAPTER_ERRORS.UNKNOWN, retryable: false, message: 'Bad request' }
  if (status >= 500) return { type: ADAPTER_ERRORS.SERVER_ERROR, retryable: true }
  return { type: ADAPTER_ERRORS.UNKNOWN, retryable: false }
}

export async function parseSSEStream(response, onChunk, signal) {
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) { // eslint-disable-line no-constant-condition
      if (signal && signal.aborted) break
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim()
          if (data === '[DONE]') return
          try {
            const parsed = JSON.parse(data)
            onChunk(parsed)
          } catch (e) {
            if (data.length > 0) {
              onChunk({ type: 'raw', content: data })
            }
          }
        }
      }
    }
  } finally {
    reader.releaseLock()
  }
}

export function parseAnthropicSSE(chunkData, onDelta) {
  try {
    const parsed = JSON.parse(chunkData)
    if (parsed.type === 'content_block_delta' && parsed.delta && parsed.delta.text) {
      onDelta(parsed.delta.text)
    }
    if (parsed.type === 'message_stop') {
      return true
    }
  } catch (e) {
    // ignore parse errors for incomplete chunks
  }
  return false
}

export function parseOllamaNDJSON(line, onToken) {
  try {
    const parsed = JSON.parse(line)
    if (parsed.message && parsed.message.content) {
      onToken(parsed.message.content)
    }
    if (parsed.done) {
      return true
    }
  } catch (e) {
    // ignore parse errors
  }
  return false
}

export async function fetchWithRetry(url, options, retryConfig) {
  var maxRetries = (retryConfig && retryConfig.retries) || 1
  var lastError = null
  for (var attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      var response = await fetch(url, options)
      if (!response.ok && attempt < maxRetries && response.status >= 500) {
        await new Promise(function(resolve) { setTimeout(resolve, 1000 * (attempt + 1)) })
        continue
      }
      return response
    } catch (err) {
      lastError = err
      if (err.name === 'AbortError') throw err
      if (attempt < maxRetries) {
        await new Promise(function(resolve) { setTimeout(resolve, 1000 * (attempt + 1)) })
      }
    }
  }
  throw lastError
}
