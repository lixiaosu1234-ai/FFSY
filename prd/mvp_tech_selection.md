# FFSY Sketch → HTML 插件 · MVP 技术选型文档

> **文档版本**：v1.0
> **对应 PRD**：`main_prd.md`
> **决策日期**：2026-05-13
> **目标**：锁定 V1.0 MVP 技术栈，4 周内完成可跑通的端到端 Demo

**📚 相关文档**：
- [产品需求文档 (PRD)](./main_prd.md) - 需求价值、业务流程、页面原型
- [技术架构设计](./architecture_design.md) - 系统架构、数据流、接口规范

---

## 📌 决策摘要（TL;DR）

| 维度 | 决策结论 |
|------|---------|
| **MVP 范围** | 只做 3 条接入路线：Route A（@引用）+ Route B（API 直连）+ Route D+（三图打包）|
| **砍掉** | Route E（MCP Server）、Route F（URL 中转）、Route G（JSON→图）延期到 V2 |
| **插件技术栈** | Sketch Plugin API（JavaScript / skpm 脚手架）|
| **数据格式** | 精简 JSON Schema（必选字段）+ DSL 压缩版（可选）|
| **API 对接** | OpenAI 兼容协议为主，Claude / DeepSeek / 国产通义千问为辅 |
| **交付产物** | `.sketchplugin` 安装包 + 1 份使用手册 + 3 个 Demo 视频 |
| **团队规模** | 1 前端 + 1 全栈（兼插件）+ 0.5 设计 |
| **开发周期** | 4 周（含联调 + 测试，不含产品需求变更）|

---

## 一、V1.0 MVP 边界定义

### ✅ 必须做（In Scope）

1. **画板选择器** —— 用户在 Sketch 中框选 1 个画板，插件识别并高亮
2. **数据提取引擎** —— 遍历画板内所有图层，输出精简 JSON（含坐标/颜色/字号/层级）
3. **三种导出模式**：
   - Mode A：保存 JSON 到本地工作区（供 Trae/Cursor `@` 引用）
   - Mode B：直接调用 LLM API，在插件内展示生成的 HTML 预览
   - Mode D+：导出「原图 + 标注图 + 信息卡片」三图 ZIP 包
4. **HTML 预览窗口** —— 在 Sketch 插件弹窗中直接渲染生成的 HTML（iframe 沙盒）
5. **API Key 配置界面** —— 支持 OpenAI / Claude / DeepSeek / 通义千问

### ❌ 不做（Out of Scope，延期 V2）

- MCP Server 协议支持
- URL 云中转托管
- JSON→图视觉化
- 多画板批量处理
- 插件内置模型切换逻辑（MVP 只支持用户手动配置单一 Key）
- 交互逻辑智能推断（MVP 让 LLM 自己推）
- 设计版本管理 / 历史回溯

---

## 二、技术决策理由（Why these 3 routes）

### 2.1 为什么选 Route A + B + D+，砍掉 E/F/G？

| 路线 | MVP 取舍 | 核心理由 |
|------|---------|---------|
| **A @引用本地文件** | ✅ 必做 | 覆盖 Trae/Cursor 高价值场景；插件只负责写文件，开发量极小（1 天）|
| **B 插件内置 API** | ✅ 必做 | 主流量入口；独立于 IDE，体验最闭环；商业化变现的载体 |
| **D+ 三图打包** | ✅ 必做 | 兜底方案，覆盖 ChatGPT/Claude 网页版；图片本就要导出，复用度高 |
| E MCP Server | ❌ 砍 | 协议尚不稳定（2026Q1 才进 GA）；用户基数小，ROI 低 |
| F URL 中转 | ❌ 砍 | 需自建云服务（OSS + 短链 + 安全审计）；偏离插件本职；隐私合规复杂 |
| G JSON→图 | ❌ 砍 | OCR 数字识别错误率 5-12%，与"像素级还原"目标根本冲突 |

### 2.2 三条 MVP 路线的覆盖矩阵

| 用户场景 | 推荐路线 | 备选 |
|---------|---------|------|
| Trae / Cursor / VSCode + Cline | A | D+ |
| ChatGPT 网页 / Kimi / 豆包 | B（API）| D+ |
| Claude 网页版 | D+ | B |
| 公司用本地 Ollama / DeepSeek 私有部署 | B（自定义 endpoint）| A |
| 完全离线 | A（仅导出 JSON）| - |

**结论**：A + B + D+ 三条路线已能覆盖 95% 以上的目标用户场景。

---

## 三、核心技术栈

### 3.1 插件端（Sketch Plugin）

| 层级 | 选型 | 版本 | 选择理由 |
|------|------|------|---------|
| **脚手架** | `skpm` (Sketch Plugin Manager) | ^0.6.x | 官方推荐，Webpack 集成，支持热重载 |
| **语言** | JavaScript ES2020 | - | Sketch JS Core 原生支持，无需 TS 编译链 |
| **UI 框架** | `sketch-module-web-view` | ^3.x | 用 HTML/CSS/JS 写插件面板，比 Cocoa 原生简单 10 倍 |
| **面板框架** | Preact + htm | Preact 10.x | 轻量（3KB），无构建依赖，适合插件 WebView |
| **样式** | UnoCSS（原子化）| ^0.58 | 运行时生成，不需要构建产物，插件包体积小 |
| **数据处理** | 原生 JSON + lodash-es | 4.17.x | 按需引用，避免全量打包 |
| **打包产物** | `.sketchplugin`（本质是目录包）| - | 用户双击即安装 |

### 3.2 LLM 对接层

| 能力 | 选型 | 备注 |
|------|------|------|
| **HTTP 客户端** | 原生 `fetch` + AbortController | Sketch WebView 支持，无需第三方库 |
| **流式响应** | Server-Sent Events (SSE) 解析 | 手写 30 行即可，不引库 |
| **API 协议** | OpenAI Compatible（优先）| 通吃 OpenAI / DeepSeek / 通义千问 / Moonshot / 豆包 |
| **Prompt 模板** | 字符串模板 + 变量注入 | 不引 LangChain，避免依赖爆炸 |
| **Token 估算** | `gpt-tokenizer`（可选）| ^2.x，用于导出前提示用户 |

### 3.3 图像处理（Route D+ 需要）

| 能力 | 选型 | 备注 |
|------|------|------|
| **原图导出** | Sketch 官方 `sketch.export()` | 导出 PNG @2x |
| **标注图生成** | Canvas API（插件 WebView 内）| 读 JSON → 画边框 + 标签 |
| **信息卡片生成** | HTML → Canvas 截图（html2canvas）| ^1.4.x，生成设计元数据摘要图 |
| **打包** | JSZip | ^3.x，浏览器端打 ZIP 包 |

### 3.4 本地文件操作（Route A 需要）

| 能力 | 选型 | 备注 |
|------|------|------|
| **文件写入** | Sketch Node API (`@skpm/fs`) | 标准 fs 接口的 Sketch 实现 |
| **路径选择** | `NSOpenPanel`（Cocoa 桥接）| 让用户选择输出目录 |
| **默认路径** | `~/Downloads/ffsy-exports/` | 首次使用无需选目录 |

---

## 四、三条路线的模块拆分与实现方案

### 4.1 通用核心模块（A/B/D+ 共享）

```
┌─────────────────────────────────────────────┐
│  Sketch Plugin Container                    │
│  ├─ M1. ArtboardSelector  画板选择器        │
│  ├─ M2. LayerExtractor    图层数据提取引擎  │
│  ├─ M3. SchemaBuilder     精简 JSON 构造器  │
│  ├─ M4. ImageRenderer     原图/标注图导出   │
│  └─ M5. UIShell           插件主面板（WebView）│
└─────────────────────────────────────────────┘
        │
        ├──→ Route A：M6A. FileWriter（写本地）
        ├──→ Route B：M6B. LLMClient（调 API）+ M7B. PreviewPane（HTML 预览）
        └──→ Route D+：M6D. AnnotationDrawer（画标注）+ M7D. ZipPacker（打包导出）
```

### 4.2 各模块职责与产出

| 模块 | 输入 | 输出 | 估时 | 负责人 |
|------|------|------|------|-------|
| M1 ArtboardSelector | 当前 Sketch 文档选区 | 单个 Frame 的 ID + Bounds | 0.5d | 全栈 |
| M2 LayerExtractor | Frame 对象 | 原始图层树（Sketch DOM）| 1.5d | 全栈 |
| M3 SchemaBuilder | 原始图层树 | 精简 JSON（FFSY Schema v1）| 2d | 前端 |
| M4 ImageRenderer | Frame 对象 | PNG @2x（Buffer）| 0.5d | 全栈 |
| M5 UIShell | - | Preact 主面板 + 路由 | 2d | 前端 |
| M6A FileWriter | JSON | 本地文件 + 目录结构 | 0.5d | 全栈 |
| M6B LLMClient | JSON + Prompt | LLM 流式响应 | 2d | 前端 |
| M7B PreviewPane | HTML 字符串 | iframe 预览 + 错误捕获 | 1d | 前端 |
| M6D AnnotationDrawer | JSON + 原图 | 标注 PNG | 1d | 前端 |
| M7D ZipPacker | 三张图 + JSON | ZIP 包 | 0.5d | 前端 |

**总工时**：11.5 人日（约 12 工日）

### 4.3 FFSY JSON Schema v1（精简版）

```json
{
  "version": "1.0",
  "artboard": {
    "name": "登录页",
    "width": 375,
    "height": 812,
    "background": "#FFFFFF"
  },
  "layers": [
    {
      "id": "L_001",
      "type": "rectangle",
      "name": "Login Button",
      "frame": { "x": 16, "y": 600, "w": 343, "h": 48 },
      "style": {
        "fill": "#007AFF",
        "radius": 12,
        "shadow": "0 2 8 rgba(0,0,0,0.1)"
      },
      "parent": null,
      "z": 10
    },
    {
      "id": "L_002",
      "type": "text",
      "frame": { "x": 16, "y": 612, "w": 343, "h": 24 },
      "text": {
        "content": "登录",
        "font": "PingFang SC",
        "size": 17,
        "weight": 600,
        "color": "#FFFFFF",
        "align": "center"
      },
      "parent": "L_001"
    }
  ]
}
```

**字段精简原则**：
- 只保留 LLM 还原 UI 所需的最少字段
- 颜色统一 hex（去掉 RGBA 冗余表达）
- 嵌套结构改为扁平 + parent 引用，便于 LLM 解析
- 单画板 JSON 控制在 50KB 以内（约 15K tokens）

---

## 五、第三方依赖清单

### 5.1 生产依赖

| 包名 | 版本 | 用途 | 包体积 | 许可证 |
|------|------|------|--------|--------|
| `sketch-module-web-view` | ^3.0.0 | 插件 WebView 面板 | 20KB | MIT |
| `preact` | ^10.19.0 | UI 渲染 | 3KB | MIT |
| `htm` | ^3.1.1 | JSX 替代语法 | 1KB | Apache 2.0 |
| `@unocss/runtime` | ^0.58.0 | 运行时原子化样式 | 18KB | MIT |
| `lodash-es` | ^4.17.21 | 工具函数（按需）| 按引用 | MIT |
| `jszip` | ^3.10.1 | ZIP 打包 | 28KB | MIT |
| `html2canvas` | ^1.4.1 | HTML 转图片 | 45KB | MIT |
| `gpt-tokenizer` | ^2.1.2 | Token 估算（可选）| 40KB | MIT |

**总依赖体积（压缩后）**：约 155KB，符合插件分发标准。

### 5.2 开发依赖

| 包名 | 版本 | 用途 |
|------|------|------|
| `skpm` | ^0.6.0 | 插件脚手架 + 构建 |
| `@skpm/builder` | ^0.8.0 | Webpack 包装 |
| `@skpm/fs` | ^0.3.0 | Sketch 环境的 fs API |
| `prettier` | ^3.1.0 | 代码格式化 |
| `eslint` | ^8.55.0 | 代码规范 |

### 5.3 外部服务（用户自备）

| 服务 | 角色 | V1.0 是否必需 |
|------|------|--------------|
| OpenAI API | LLM 推理 | 可选（之一）|
| Anthropic API | LLM 推理 | 可选（之一）|
| DeepSeek API | LLM 推理（国内）| 可选（之一）|
| 通义千问 API | LLM 推理（国内）| 可选（之一）|
| 用户自建 Ollama | LLM 推理（本地）| 可选 |

**注**：MVP 不提供托管 Key，用户必须自己配置至少 1 个。

---

## 六、开发里程碑（4 周计划）

### Week 1：基础设施与数据提取（M1 ~ M4）

| 日 | 任务 | 产出 |
|----|------|------|
| D1 | skpm 脚手架 + 仓库初始化 + CI 配置 | 可热重载的空插件 |
| D2 | M1 ArtboardSelector | 选中画板后控制台打印 ID |
| D3-4 | M2 LayerExtractor（含嵌套 Symbol）| 打印完整图层树 JSON |
| D5 | M4 ImageRenderer + M3 SchemaBuilder 起步 | 画板 PNG 导出成功 |

### Week 2：数据规整 + UI 外壳（M3、M5）

| 日 | 任务 | 产出 |
|----|------|------|
| D6-7 | M3 SchemaBuilder 完成 | 符合 FFSY Schema v1 的 JSON |
| D8-9 | M5 UIShell（Preact 面板）| 主面板 + 三个 Tab 切换 |
| D10 | Schema 单元测试 + 4 个典型画板回归 | 测试通过率 ≥ 95% |

### Week 3：三条路线并行开发（M6 ~ M7）

| 日 | 任务 | 产出 |
|----|------|------|
| D11 | M6A FileWriter（Route A 完成） | 本地保存 JSON 流程闭环 |
| D12-13 | M6B LLMClient + M7B PreviewPane | OpenAI 对接 + HTML 预览 |
| D14 | M6D AnnotationDrawer + M7D ZipPacker | ZIP 三图包导出成功 |
| D15 | Claude / DeepSeek / 通义千问适配 | 多厂商 API 联调 |

### Week 4：打磨与发布

| 日 | 任务 | 产出 |
|----|------|------|
| D16 | API Key 配置 UI + 错误提示 | 配置流程完整 |
| D17 | 异常场景覆盖（F 类）| 7 个异常场景处理 |
| D18 | Demo 视频 3 条（A/B/D+）| 录屏剪辑完成 |
| D19 | 使用手册 + 安装指引 | README + 图文文档 |
| D20 | 发布 v1.0 到 GitHub Releases | `.sketchplugin` 可下载 |

**关键节点**：
- ✅ Week 2 末：内部 Demo（数据提取能力验收）
- ✅ Week 3 末：三条路线端到端跑通
- ✅ Week 4 末：v1.0 公开发布

---

## 七、风险应对预案

### 7.1 技术风险

| 风险 | 概率 | 影响 | 应对策略 |
|------|------|------|---------|
| Sketch API 不暴露某些样式属性（如高斯模糊精度）| 中 | 中 | 降级：用 Sketch 原图代替，不在 JSON 中表达 |
| 嵌套 Symbol 展开导致 JSON 爆炸 | 高 | 高 | 深度限制（≤3 层），超出则序列化为 "symbol reference" |
| LLM 返回 HTML 含有 `<script>` 注入风险 | 高 | 高 | iframe sandbox 严格模式，禁用 `allow-scripts` 或全沙箱隔离 |
| 大画板导出 PNG 内存溢出 | 中 | 中 | 降级为 @1x；超过 5000×5000 分块导出 |
| 多厂商 API 协议差异大 | 中 | 低 | 抽象 LLMAdapter 接口，每个厂商一个适配器文件 |
| macOS 新版本导致插件 WebView 白屏 | 低 | 高 | CI 覆盖 Sketch 98/99/100，Issue 模板收集用户环境 |

### 7.2 产品风险

| 风险 | 应对 |
|------|------|
| 用户导出 JSON 后仍不知道如何喂给 LLM | 每个导出文件附带 `README.txt`，写明 3 步操作 + 示例 Prompt |
| 生成的 HTML 与原图偏差大被用户投诉 | 插件内嵌「逐像素对比」工具，量化偏差百分比，管理预期 |
| API Key 泄漏事故 | Key 只存 macOS Keychain，不落地到磁盘；不上传任何日志 |
| 付费厂商 Key 耗光导致用户投诉 | 导出前预估 Token 消耗 + 预估费用提示 |

### 7.3 回滚预案

每周结束做一次 tag，Week 1-4 分别打 `v0.1.0` ~ `v0.4.0`。若 v1.0 发现严重 bug，可回滚到上个稳定 tag，48 小时内热修并发布 v1.0.1。

---

## 八、V2.0 延期清单（不进 MVP）

| 编号 | 特性 | 预计 V2 上线 | 备注 |
|------|------|-------------|------|
| V2-01 | MCP Server 协议支持 | 2026 Q3 | 待 MCP GA |
| V2-02 | URL 云中转托管 | 2026 Q3 | 需自建云服务 + 短链 + 隐私合规 |
| V2-03 | JSON→信息卡片图（Route G+） | 2026 Q3 | 轻量版，非全量 JSON |
| V2-04 | 多画板批量处理 | 2026 Q4 | 整站/整个产品流 |
| V2-05 | 插件内模型切换 UI | 2026 Q4 | 多 Key 配置 + 自动降级 |
| V2-06 | 交互逻辑智能推断 | 2027 Q1 | 基于组件语义 + 页面关系 |
| V2-07 | 设计版本管理 | 2027 Q1 | Diff / 回滚 |
| V2-08 | 团队协作（共享设计库）| 2027 Q2 | 需账户体系 |
| V2-09 | Figma / XD 等其他设计工具支持 | 2027 Q2 | 复用 Schema，替换前端提取器 |
| V2-10 | 生成代码质量评分 + 自动重试 | 2027 Q2 | 结合 linter + AST 校验 |

---

## 九、交付验收标准

V1.0 发布前必须通过以下验收：

### 9.1 功能验收
- [ ] 画板选择功能在 Sketch 97/98/99 均可用
- [ ] 10 个代表性画板（简单按钮/复杂表单/嵌套 Symbol）提取成功率 100%
- [ ] Route A：导出 JSON 可被 Trae / Cursor 成功 `@` 引用并生成 HTML
- [ ] Route B：OpenAI / DeepSeek / 通义千问至少 2 家跑通完整流程
- [ ] Route D+：ZIP 包内三张图 + JSON + README 齐全

### 9.2 性能验收
- [ ] 中等画板（~100 图层）提取耗时 ≤ 3 秒
- [ ] 插件冷启动 ≤ 500ms
- [ ] 50KB JSON → LLM 首 Token ≤ 5 秒

### 9.3 质量验收
- [ ] 代码覆盖率 ≥ 60%（核心模块 M2/M3 ≥ 80%）
- [ ] eslint 零 error
- [ ] 4 个典型画板的像素级还原度 ≥ 90%（人工目测 + 截图对比）

### 9.4 合规验收
- [ ] API Key 仅存 Keychain，内存不留痕
- [ ] 不上传任何用户设计数据到 FFSY 服务器（V1.0 无云服务）
- [ ] 开源许可证兼容性审查通过（所有依赖 MIT/Apache 2.0）

---

## 📎 附录

### A. 目录结构建议

```
ffsy-sketch-plugin/
├── src/
│   ├── main.js                # 插件入口
│   ├── core/
│   │   ├── artboard.js        # M1
│   │   ├── extractor.js       # M2
│   │   ├── schema.js          # M3
│   │   └── imageRenderer.js   # M4
│   ├── ui/
│   │   ├── App.js             # M5 Preact 入口
│   │   ├── panels/
│   │   └── components/
│   ├── routes/
│   │   ├── routeA-file.js     # M6A
│   │   ├── routeB-api.js      # M6B + M7B
│   │   └── routeD-zip.js      # M6D + M7D
│   └── adapters/
│       ├── openai.js
│       ├── claude.js
│       ├── deepseek.js
│       └── qwen.js
├── tests/
├── docs/
│   ├── README.md
│   └── prompts/               # 内置 Prompt 模板
├── manifest.json              # Sketch 插件清单
└── package.json
```

### B. 参考文档
- [Sketch Developer](https://developer.sketch.com/)
- [skpm 官方仓库](https://github.com/skpm/skpm)
- [OpenAI API Reference](https://platform.openai.com/docs/api-reference)
- [MCP Specification](https://modelcontextprotocol.io/) （V2 参考）

---

**文档 Owner**：产品 + 全栈负责人
**审阅周期**：每周五回顾里程碑进度，按需更新本文件