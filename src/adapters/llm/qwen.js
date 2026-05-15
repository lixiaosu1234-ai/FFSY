import { OpenAICompatAdapter } from './openai-compat'

export class QwenAdapter extends OpenAICompatAdapter {
  constructor() {
    super({
      name: 'qwen',
      endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      vision: true,
      maxTokens: 128000,
      defaultModel: 'qwen-max'
    })
  }

  buildHeaders(apiKey) {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'X-DashScope-SSE': 'enable'
    }
  }
}
