import { OpenAIAdapter } from './openai'

export class DeepSeekAdapter extends OpenAIAdapter {
  constructor() {
    super()
    this.name = 'deepseek'
    this.endpoint = 'https://api.deepseek.com/v1'
    this.capabilities = { vision: false, streaming: true, maxTokens: 64000 }
    this.defaultModel = 'deepseek-chat'
  }
}
