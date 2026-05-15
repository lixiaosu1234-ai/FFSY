import { ROUTES, resolveRoute, getRouteDescription, validateRouteConfig } from '../src/core/router'

describe('Router', function() {
  describe('resolveRoute', function() {
    test('should resolve Route A', function() {
      expect(resolveRoute('A')).toBe(ROUTES.A)
    })

    test('should resolve Route B', function() {
      expect(resolveRoute('B')).toBe(ROUTES.B)
    })

    test('should resolve Route D+', function() {
      expect(resolveRoute('D+')).toBe(ROUTES['D+'])
    })

    test('should throw on invalid route', function() {
      expect(function() { resolveRoute('X') }).toThrow()
      expect(function() { resolveRoute(null) }).toThrow()
      expect(function() { resolveRoute('') }).toThrow()
    })
  })

  describe('getRouteDescription', function() {
    test('should return description for Route A', function() {
      expect(getRouteDescription('A')).toContain('JSON')
    })

    test('should return description for Route B', function() {
      expect(getRouteDescription('B')).toContain('LLM')
    })

    test('should return fallback for unknown route', function() {
      expect(getRouteDescription('Z')).toBe('未知路线')
    })
  })

  describe('validateRouteConfig', function() {
    test('should require apiKey for Route B', function() {
      var result = validateRouteConfig('B', {})
      expect(result.valid).toBe(false)
    })

    test('should pass with valid Route B config', function() {
      var result = validateRouteConfig('B', { apiKey: 'test-key', provider: 'openai' })
      expect(result.valid).toBe(true)
    })

    test('should pass for Route A without outputDir', function() {
      var result = validateRouteConfig('A', {})
      expect(result.valid).toBe(true)
      expect(result.warning).toBeDefined()
    })

    test('should pass for Route D+', function() {
      var result = validateRouteConfig('D+', {})
      expect(result.valid).toBe(true)
    })
  })
})
