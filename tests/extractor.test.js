import { extractLayers } from '../src/core/extractor'

describe('LayerExtractor', function() {
  function createMockFrame(layers) {
    layers = layers || []
    return {
      id: 'F001',
      name: 'Test Frame',
      type: 'Artboard',
      frame: { x: 0, y: 0, width: 375, height: 812 },
      layers: layers
    }
  }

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

  describe('basic extraction', function() {
    test('should extract single layer', function() {
      var layer = createMockLayer()
      var frame = createMockFrame([layer])
      var result = extractLayers(frame)

      expect(result.layers.length).toBe(1)
      expect(result.layers[0].name).toBe('Test Layer')
      expect(result.layers[0].type).toBe('Rectangle')
    })

    test('should extract multiple layers', function() {
      var layers = [createMockLayer(), createMockLayer({ id: 'layer-2', name: 'Layer 2' })]
      var frame = createMockFrame(layers)
      var result = extractLayers(frame)

      expect(result.layers.length).toBe(2)
    })

    test('should include frame coordinates', function() {
      var layer = createMockLayer({ frame: { x: 50, y: 100, width: 200, height: 80 } })
      var frame = createMockFrame([layer])
      var result = extractLayers(frame)

      expect(result.layers[0].frame.x).toBe(50)
      expect(result.layers[0].frame.y).toBe(100)
      expect(result.layers[0].frame.w).toBe(200)
      expect(result.layers[0].frame.h).toBe(80)
    })

    test('should generate unique IDs', function() {
      var layers = [createMockLayer(), createMockLayer({ id: 'layer-2' })]
      var frame = createMockFrame(layers)
      var result = extractLayers(frame)

      expect(result.layers[0].id).not.toBe(result.layers[1].id)
    })
  })

  describe('hidden layers', function() {
    test('should skip hidden layers by default', function() {
      var visible = createMockLayer({ name: 'visible' })
      var hidden = createMockLayer({ id: 'layer-2', name: 'hidden', hidden: true })
      var frame = createMockFrame([visible, hidden])
      var result = extractLayers(frame)

      expect(result.layers.length).toBe(1)
      expect(result.layers[0].name).toBe('visible')
    })

    test('should include hidden layers when option set', function() {
      var visible = createMockLayer({ name: 'visible' })
      var hidden = createMockLayer({ id: 'layer-2', name: 'hidden', hidden: true })
      var frame = createMockFrame([visible, hidden])
      var result = extractLayers(frame, { includeHidden: true })

      expect(result.layers.length).toBe(2)
    })
  })

  describe('nested layers', function() {
    test('should extract nested layers', function() {
      var child = createMockLayer({ id: 'child', name: 'Child' })
      var parent = createMockLayer({
        id: 'parent',
        name: 'Parent',
        type: 'Group',
        layers: [child]
      })
      var frame = createMockFrame([parent])
      var result = extractLayers(frame)

      var parentLayer = result.layers.find(function(l) { return l.name === 'Parent' })
      expect(parentLayer).toBeDefined()
      expect(parentLayer.children).toBeDefined()
    })
  })

  describe('style extraction', function() {
    test('should extract fill color as hex', function() {
      var layer = createMockLayer({
        style: {
          fills: [{ fillType: 'Color', color: { red: 0, green: 0.5, blue: 1, alpha: 1 } }]
        }
      })
      var frame = createMockFrame([layer])
      var result = extractLayers(frame)

      expect(result.layers[0].style.fill).toMatch(/^#[0-9A-Fa-f]{8}$/)
    })

    test('should extract border styles', function() {
      var layer = createMockLayer({
        style: {
          borders: [{
            fillType: 'Color',
            color: { red: 0, green: 0, blue: 0, alpha: 1 },
            thickness: 2,
            position: 'inside'
          }]
        }
      })
      var frame = createMockFrame([layer])
      var result = extractLayers(frame)

      expect(result.layers[0].style.border).toBeDefined()
      expect(result.layers[0].style.border.width).toBe(2)
    })

    test('should extract shadow styles', function() {
      var layer = createMockLayer({
        style: {
          shadows: [{
            offsetX: 0,
            offsetY: 2,
            blurRadius: 8,
            spread: 0,
            color: { red: 0, green: 0, blue: 0, alpha: 0.1 }
          }]
        }
      })
      var frame = createMockFrame([layer])
      var result = extractLayers(frame)

      expect(result.layers[0].style.shadow).toBeDefined()
      expect(result.layers[0].style.shadow.blur).toBe(8)
    })
  })

  describe('text extraction', function() {
    test('should extract text content', function() {
      var layer = createMockLayer({
        type: 'Text',
        text: 'Hello World',
        style: {
          fontFamily: 'Arial',
          fontSize: 16,
          textColor: { red: 0, green: 0, blue: 0, alpha: 1 }
        }
      })
      var frame = createMockFrame([layer])
      var result = extractLayers(frame)

      expect(result.layers[0].text.content).toBe('Hello World')
      expect(result.layers[0].text.font).toBe('Arial')
      expect(result.layers[0].text.size).toBe(16)
    })
  })

  describe('Symbol extraction', function() {
    test('should extract SymbolInstance with overrides', function() {
      var symbol = createMockLayer({
        type: 'SymbolInstance',
        name: 'Button Symbol',
        symbolId: 'SYM_001',
        overrides: [
          { path: 'SYM_001/text', property: 'stringValue', value: 'Click Me', defaultValue: 'Button' }
        ]
      })
      var frame = createMockFrame([symbol])
      var result = extractLayers(frame)

      expect(result.layers[0].symbolId).toBe('SYM_001')
      expect(result.layers[0].overrides).toBeDefined()
      expect(result.layers[0].overrides.length).toBe(1)
    })

    test('should expand nested Symbol within depth limit', function() {
      var child = createMockLayer({ id: 'inner', name: 'Inner' })
      var symbol = createMockLayer({
        id: 'sym',
        type: 'SymbolInstance',
        name: 'Nested Symbol',
        symbolId: 'SYM_002',
        layers: [child],
        overrides: []
      })
      var frame = createMockFrame([symbol])
      var result = extractLayers(frame, { symbolDepth: 3 })

      var symLayer = result.layers.find(function(l) { return l.name === 'Nested Symbol' })
      expect(symLayer).toBeDefined()
      expect(symLayer.children).toBeDefined()
    })

    test('should not expand Symbol beyond depth limit', function() {
      var deepSymbol = createMockLayer({
        id: 'deep-sym',
        type: 'SymbolInstance',
        name: 'Deep Symbol',
        symbolId: 'SYM_003',
        layers: [createMockLayer({ id: 'deep-child', name: 'Deep Child' })]
      })
      var frame = createMockFrame([deepSymbol])
      var result = extractLayers(frame, { symbolDepth: 0 })

      var symLayer = result.layers.find(function(l) { return l.name === 'Deep Symbol' })
      expect(symLayer).toBeDefined()
      expect(symLayer.symbolRef).toBeDefined()
    })
  })

  describe('edge cases', function() {
    test('should handle empty frame', function() {
      var frame = createMockFrame([])
      var result = extractLayers(frame)
      expect(result.layers.length).toBe(0)
    })

    test('should handle frame with no layers property', function() {
      var frame = { id: 'F001', name: 'Empty' }
      var result = extractLayers(frame)
      expect(result.layers).toEqual([])
    })

    test('should skip layers without frame property', function() {
      var badLayer = { id: 'bad', name: 'Bad', type: 'Rectangle' }
      var frame = createMockFrame([badLayer])
      var result = extractLayers(frame)
      expect(result.layers.length).toBe(0)
    })
  })
})
