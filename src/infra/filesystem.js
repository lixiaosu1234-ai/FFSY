const sketch = require('sketch')
const fs = require('@skpm/fs')

function pickDirectory(callback) {
  try {
    var panel = NSOpenPanel.openPanel()
    panel.setCanChooseFiles(false)
    panel.setCanChooseDirectories(true)
    panel.setAllowsMultipleSelection(false)
    panel.setPrompt('Select Output Directory')

    var button = panel.runModal()
    if (button == NSFileHandlingPanelOKButton) {
      var path = panel.URL().path()
      if (callback) callback(path)
      return path
    }
    return null
  } catch (err) {
    sketch.UI.message('Error picking directory: ' + err.message)
    return null
  }
}

function getDefaultOutputDir() {
  try {
    var home = NSString.stringWithString('~').stringByExpandingTildeInPath()
    return home + '/Desktop/sketch2ai-output'
  } catch {
    return '/tmp/sketch2ai-output'
  }
}

var _outputDir = null

function getOutputDir() {
  return _outputDir || getDefaultOutputDir()
}

function setOutputDir(dir) {
  _outputDir = dir
}

function ensureDir(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true })
    }
    return dirPath
  } catch (err) {
    sketch.UI.message('Error creating directory: ' + err.message)
    return null
  }
}

function writeFile(filePath, content) {
  try {
    fs.writeFileSync(filePath, content, 'utf8')
    return true
  } catch (err) {
    sketch.UI.message('Error writing file: ' + err.message)
    return false
  }
}

function sanitizeFilename(name) {
  return name.replace(/[^a-zA-Z0-9_\u4e00-\u9fa5-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '')
}

export { pickDirectory, getDefaultOutputDir, getOutputDir, setOutputDir, ensureDir, writeFile, sanitizeFilename }
