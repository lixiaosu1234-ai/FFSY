import { OpenAICompatAdapter } from './openai-compat'

export class OpenAIAdapter extends OpenAICompatAdapter {
  constructor() {
    super({
      name: 'openai',
      endpoint: 'https://api.openai.com/v1',
      vision: true,
      maxTokens: 128000,
      defaultModel: 'gpt-4o'
    })
  }
}
