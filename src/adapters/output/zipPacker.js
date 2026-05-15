import { sanitizeFilename } from '../../infra/filesystem'

let JSZip = null

function getJSZip() {
  if (!JSZip) {
    try {
      JSZip = require('jszip')
    } catch (e) {
      throw new Error('JSZip is required for Route D+. Please install jszip.')
    }
  }
  return JSZip
}

export async function packZip(assets, artboardName) {
  const zip = new (getJSZip())()
  const safeName = sanitizeFilename(artboardName)

  if (assets.original) {
    var base64Data = typeof assets.original === 'string'
      ? assets.original
      : Buffer.from(assets.original).toString('base64')
    zip.file('original.png', base64Data, { base64: true })
  }
  if (assets.annotated) {
    var annotBase64 = typeof assets.annotated === 'string'
      ? assets.annotated
      : Buffer.from(assets.annotated).toString('base64')
    zip.file('annotated.png', annotBase64, { base64: true })
  }
  if (assets.infoCard) {
    var cardBase64 = typeof assets.infoCard === 'string'
      ? assets.infoCard
      : Buffer.from(assets.infoCard).toString('base64')
    zip.file('info-card.png', cardBase64, { base64: true })
  }
  if (assets.schema) {
    zip.file('schema.json', JSON.stringify(assets.schema, null, 2))
  }

  const timestamp = new Date().toISOString()
  const readme = `# Sketch2AI Design Export (ZIP Package)

## Contents

- original.png — 设计稿原图
- annotated.png — 标注图（含图层边框和尺寸标签）
- info-card.png — 设计信息卡片
- schema.json — FFSY Schema v1 结构化数据

## 使用方法

1. 将 original.png 或 annotated.png 上传到 ChatGPT / Claude 网页版
2. 同时附上 schema.json 的内容（或直接粘贴）
3. 输入 Prompt："基于此设计稿生成 HTML/CSS 代码"

---

生成工具: Sketch2AI Plugin
生成时间: ${timestamp}
`

  zip.file('README.txt', readme)

  const blob = await zip.generateAsync({ type: 'blob' })
  return {
    success: true,
    blob,
    name: `${safeName}_design_package.zip`,
    size: blob.size
  }
}
