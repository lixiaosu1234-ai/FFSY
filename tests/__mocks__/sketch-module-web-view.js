module.exports = class BrowserWindow {
  constructor() {
    this.webContents = {
      on: () => {},
      executeJavaScript: () => Promise.resolve(),
      loadURL: () => {}
    }
    this.once = () => {}
    this.close = () => {}
    this.show = () => {}
  }
}

module.exports.getWebview = () => ({
  webContents: {
    on: () => {},
    executeJavaScript: () => Promise.resolve()
  }
})
