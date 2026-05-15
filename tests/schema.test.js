import { buildSchema, normalizeLayer, normalizeColor } from '../src/core/schema'

describe('SchemaBuilder', function() {
  function createMockLayer(overrides) {
    overrides = overrides || {}
    var defaults = {
      id: 'layer-1',
      name: 'Test Layer',
      type: 'Rectangle',
      frame: { x: 10, y: 20, width: 100, height: 50 },
      hidden: false,
      locked: false,
      style: {
        fills: [{ fillType: 'Color', color: { red: 1, green: 0, blue: 0, alpha: 1 } }]
      },
      layers: []
    }
    for (var key in overrides) {
      if (overrides.hasOwnProperty(key)) {
        defaults[key] = overrides[key]
      }
    }
    return defaults
  }

  describe('basic schema generation', function() {
    test('should generate valid schema structure', function() {
      var layer = createMockLayer()
      var result = buildSchema([layer])

      expect(result.version).toBe('1.0')
      expect(result.meta).toBeDefined()
      expect(Array.isArray(result.layers)).toBe(true)
    })

    test('should include layer data', function() {
      var layer = createMockLayer({ name: 'MyButton' })
      var result = buildSchema([layer])

      expect(result.layers.length).toBe(1)
      expect(result.layers[0].name).toBe('MyButton')
    })

    test('should return empty layers for empty input', function() {
      var result = buildSchema([])
      expect(result.layers).toEqual([])
    })
  })

  describe('layer normalization', function() {
    test('should normalize layer types', function() {
      var layer = createMockLayer({ type: 'Text' })
      var result = normalizeLayer(layer)

      expect(result.type).toBe('text')
    })

    test('should convert Rectangle to shape', function() {
      var layer = createMockLayer({ type: 'Rectangle' })
      var result = normalizeLayer(layer)

      expect(result.type).toBe('shape')
    })

    test('should convert Group to group', function() {
      var layer = createMockLayer({ type: 'Group' })
      var result = normalizeLayer(layer)

      expect(result.type).toBe('group')
    })

    test('should generate semantic name', function() {
      var layer = createMockLayer({ name: 'TestButton: OK' })
      var result = normalizeLayer(layer)

      expect(result.name).toBe('TestButton OK')
    })

    test('should return null for null input', function() {
      expect(normalizeLayer(null)).toBeNull()
    })

    test('should return null for hidden layer by default', function() {
      var layer = createMockLayer({ hidden: true })
      expect(normalizeLayer(layer)).toBeNull()
    })

    test('should include hidden layer when includeHidden is true', function() {
      var layer = createMockLayer({ hidden: true })
      var result = normalizeLayer(layer, true)
      expect(result).not.toBeNull()
      expect(result.hidden).toBe(true)
    })
  })

  describe('color normalization', function() {
    test('should normalize RGB color to hex', function() {
      var color = { red: 0, green: 0.5, blue: 1, alpha: 1 }
      expect(normalizeColor(color)).toBe('#0080ffff')
    })

    test('should handle null color', function() {
      expect(normalizeColor(null)).toBeNull()
    })

    test('should return string colors unchanged', function() {
      expect(normalizeColor('#ff0000')).toBe('#ff0000')
    })
  })

  describe('style extraction', function() {
    test('should extract fill color from style', function() {
      var layer = createMockLayer({
        style: {
          fills: [{ fillType: 'Color', color: { red: 0, green: 0, blue: 1, alpha: 1 } }]
        }
      })
      var result = normalizeLayer(layer)

      expect(result.style.fills).toBeDefined()
      expect(result.style.fills[0].color).toBe('#0000ffff')
    })

    test('should handle null style', function() {
      var layer = { id: 'test', name: 'test', type: 'Rectangle', frame: { x: 0, y: 0, width: 10, height: 10 } }
      var result = normalizeLayer(layer)

      expect(result).not.toBeNull()
      expect(result.style).toBeUndefined()
    })
  })

  describe('text layer', function() {
    test('should extract text content', function() {
      var layer = createMockLayer({
        type: 'Text',
        text: 'Hello World',
        fontFamily: 'Arial',
        fontSize: 16,
        style: {
          textColor: { red: 0, green: 0, blue: 0, alpha: 1 }
        }
      })
      var result = normalizeLayer(layer)

      expect(result.textContent).toBe('Hello World')
      expect(result.fontFamily).toBe('Arial')
      expect(result.fontSize).toBe(16)
    })
  })

  describe('edge cases', function() {
    test('should handle layer with no frame', function() {
      var layer = { id: 'test', name: 'test', type: 'Rectangle' }
      var result = normalizeLayer(layer)

      expect(result.frame.x).toBe(0)
      expect(result.frame.y).toBe(0)
    })

    test('should handle layer with no style', function() {
      var layer = { id: 'test', name: 'test', type: 'Rectangle', frame: { x: 0, y: 0, width: 10, height: 10 } }
      var result = normalizeLayer(layer)

      expect(result).not.toBeNull()
      expect(result.style).toBeUndefined()
    })
  })
})
