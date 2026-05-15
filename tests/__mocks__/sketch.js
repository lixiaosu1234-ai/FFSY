var mockSettings = {}

module.exports = {
  getSelectedDocument: function() {
    return {
      selectedLayers: {
        layers: [{
          id: 'mock-artboard-1',
          name: 'Mock Artboard',
          type: 'Artboard',
          frame: { x: 0, y: 0, width: 375, height: 812 },
          parent: null,
          layers: []
        }]
      }
    }
  },
  version: { sketch: '99' },
  Settings: {
    setSettingForKey: function(key, value) {
      mockSettings[key] = value
    },
    settingForKey: function(key) {
      return mockSettings[key] || null
    }
  },
  export: function(_layer, _options) {
    return Buffer.from('mock-png-data')
  },
  UI: {
    message: function(_msg) {}
  },
  FS: {
    write: function(_path, _data) {},
    read: function(_path) { return null }
  },
  Types: {
    Text: 'Text',
    Image: 'Image',
    Group: 'Group',
    Artboard: 'Artboard',
    SymbolMaster: 'SymbolMaster',
    SymbolInstance: 'SymbolInstance',
    ShapePath: 'ShapePath',
    Rectangle: 'Rectangle',
    Oval: 'Oval'
  },
  Style: {
    FillType: { Color: 'Color', Gradient: 'Gradient' }
  }
}
