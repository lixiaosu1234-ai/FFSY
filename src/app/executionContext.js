export function createExecutionContext(options = {}) {
  const { signal, onProgress, onLog, outputDir, config } = options

  return {
    signal: signal || null,
    outputDir: outputDir || null,
    config: config || {},

    onProgress: onProgress || ((p, msg) => {
      console.log(`[Progress ${p}%] ${msg}`)
    }),

    onLog: onLog || ((level, msg) => {
      const prefix = level === 'error' ? '[ERROR]' : level === 'warn' ? '[WARN]' : '[INFO]'
      console.log(`${prefix} ${msg}`)
    })
  }
}

export function createAbortContext() {
  const controller = new AbortController()
  return {
    signal: controller.signal,
    abort: () => controller.abort(),
    aborted: false
  }
}
