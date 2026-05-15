import { getAdapter, getSupportedProviders, getAllAdapterInfo } from '../src/adapters/llm/index'

describe('LLM Adapters', function() {
  describe('getAdapter', function() {
    test('should return OpenAI adapter', function() {
      var adapter = getAdapter('openai')
      expect(adapter).toBeDefined()
      expect(adapter.capabilities.streaming).toBe(true)
    })

    test('should return Claude adapter', function() {
      var adapter = getAdapter('claude')
      expect(adapter).toBeDefined()
      expect(adapter.capabilities.vision).toBe(true)
    })

    test('should return DeepSeek adapter', function() {
      var adapter = getAdapter('deepseek')
      expect(adapter).toBeDefined()
      expect(adapter.capabilities.streaming).toBe(true)
    })

    test('should return Qwen adapter', function() {
      var adapter = getAdapter('qwen')
      expect(adapter).toBeDefined()
      expect(adapter.capabilities.streaming).toBe(true)
    })

    test('should return Ollama adapter', function() {
      var adapter = getAdapter('ollama')
      expect(adapter).toBeDefined()
      expect(adapter.capabilities.streaming).toBe(true)
    })

    test('should throw on unknown provider', function() {
      expect(function() { getAdapter('unknown') }).toThrow()
    })
  })

  describe('getSupportedProviders', function() {
    test('should return array of providers', function() {
      var providers = getSupportedProviders()
      expect(Array.isArray(providers)).toBe(true)
      expect(providers.length).toBe(5)
      expect(providers).toContain('openai')
      expect(providers).toContain('claude')
      expect(providers).toContain('deepseek')
      expect(providers).toContain('qwen')
      expect(providers).toContain('ollama')
    })
  })

  describe('getAllAdapterInfo', function() {
    test('should return info for all adapters', function() {
      var info = getAllAdapterInfo()
      expect(Array.isArray(info)).toBe(true)
      expect(info.length).toBe(5)
      info.forEach(function(item) {
        expect(item.provider).toBeDefined()
        expect(item.capabilities).toBeDefined()
        expect(item.defaultModel).toBeDefined()
      })
    })
  })

  describe('adapter token estimation', function() {
    test('should estimate tokens for each adapter', function() {
      var providers = getSupportedProviders()
      providers.forEach(function(provider) {
        var adapter = getAdapter(provider)
        var tokens = adapter.estimateTokens('Generate HTML from design JSON')
        expect(typeof tokens).toBe('number')
        expect(tokens).toBeGreaterThan(0)
      })
    })
  })

  describe('Qwen custom headers', function() {
    test('should add DashScope SSE header', function() {
      var adapter = getAdapter('qwen')
      var headers = adapter.buildHeaders()
      expect(headers['X-DashScope-SSE']).toBe('enable')
    })
  })
})
