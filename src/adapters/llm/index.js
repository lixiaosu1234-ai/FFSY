import { OpenAIAdapter } from './openai'
import { ClaudeAdapter } from './claude'
import { DeepSeekAdapter } from './deepseek'
import { QwenAdapter } from './qwen'
import { OllamaAdapter } from './ollama'

const adapters = {
  openai: new OpenAIAdapter(),
  claude: new ClaudeAdapter(),
  deepseek: new DeepSeekAdapter(),
  qwen: new QwenAdapter(),
  ollama: new OllamaAdapter()
}

export function getAdapter(provider) {
  const adapter = adapters[provider]
  if (!adapter) {
    throw new Error(`Unknown LLM provider: ${provider}. Supported: ${getSupportedProviders().join(', ')}`)
  }
  return adapter
}

export function getSupportedProviders() {
  return Object.keys(adapters)
}

export function getAdapterInfo(provider) {
  const adapter = getAdapter(provider)
  return {
    name: adapter.name,
    capabilities: adapter.capabilities,
    defaultModel: adapter.defaultModel
  }
}

export function getAllAdapterInfo() {
  return Object.entries(adapters).map(([key, adapter]) => ({
    provider: key,
    name: adapter.name,
    capabilities: adapter.capabilities,
    defaultModel: adapter.defaultModel
  }))
}
