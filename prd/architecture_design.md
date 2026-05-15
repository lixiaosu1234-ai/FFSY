# Sketch2AI · 技术架构设计方案

> **文档版本**：v1.0
> **创建日期**：2026-05-13
> **架构师**：FFSY 技术团队
> **目标**：为 V1.0 MVP 提供端到端可落地的系统架构蓝图

**📚 相关文档**：
- [产品需求文档 (PRD)](./main_prd.md) - 需求价值、业务流程、页面原型
- [技术选型文档](./mvp_tech_selection.md) - MVP 技术栈、开发里程碑

---

## 📌 架构摘要（TL;DR）

| 维度 | 设计决策 |
|------|---------|
| **架构风格** | 单体插件 + 适配器模式（Plugin Monolith + Adapter Pattern）|
| **运行环境** | 100% 客户端运行（macOS Sketch 内嵌 WebView）|
| **数据流向** | Sketch DOM → Extractor → Schema → Router → Outputs |
| **核心抽象** | 三层抽象：数据层(Schema) / 协议层(LLM Adapter) / 输出层(Route) |
| **状态管理** | 单向数据流，无后端持久化（V1.0）|
| **扩展机制** | Adapter + Plugin Hook 双模式扩展 |
| **安全模型** | iframe sandbox + Keychain 凭证存储 |

---

## 一、系统架构总览

### 1.1 全景架构图

```
┌──────────────────────────────────────────────────────────────────┐
│                        Sketch.app (macOS)                        │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │             Sketch2AI Plugin (.sketchplugin)               │ │
│  │                                                            │ │
│  │  ┌────────────┐   ┌────────────────────────────────────┐  │ │
│  │  │ Plugin Core│   │     UI Layer (Preact + WebView)    │  │ │
│  │  │  (JS API)  │◄─►│  ┌──────┬──────┬──────┬──────────┐ │  │ │
│  │  └─────┬──────┘   │  │ Main │Config│Preview│ History │ │  │ │
│  │        │          │  └──────┴──────┴──────┴──────────┘ │  │ │
│  │        ▼          └────────────────────────────────────┘  │ │
│  │  ┌────────────────────────────────────────────────────┐  │ │
│  │  │           Domain Layer（领域层）                   │  │ │
│  │  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────┐ │  │ │
│  │  │  │Extractor │→│ Schema   │→│ Router   │→│Output │ │  │ │
│  │  │  │ 提取器   │ │ 构造器   │ │ 路由器   │ │渲染器 │ │  │ │
│  │  │  └──────────┘ └──────────┘ └──────────┘ └───────┘ │  │ │
│  │  └────────────────────────────────────────────────────┘  │ │
│  │        │                              │                   │ │
│  │  ┌─────▼─────────┐    ┌──────────────▼──────────────┐    │ │
│  │  │ Infra Layer   │    │   Adapter Layer（适配器）   │    │ │
│  │  │ • Keychain    │    │ ┌────┐┌────┐┌─────┐┌────┐  │    │ │
│  │  │ • FileSystem  │    │ │OAI ││Cld ││DSeek││Qwen│  │    │ │
│  │  │ • HTTP Client │    │ └────┘└────┘└─────┘└────┘  │    │ │
│  │  └───────────────┘    └─────────────────────────────┘    │ │
│  └────────────────────────────────────────────────────────────┘ │
└──────────────────┬───────────────────────────┬───────────────────┘
                   │                           │
                   ▼                           ▼
        ┌──────────────────┐        ┌────────────────────┐
        │ Local Filesystem │        │  External LLM APIs │
        │ ~/Downloads/...  │        │ OpenAI/Claude/...  │
        └──────────────────┘        └────────────────────┘
```

### 1.2 架构原则

| 原则 | 说明 |
|------|------|
| **关注点分离** | UI / 领域逻辑 / 基础设施严格分层，不跨层调用 |
| **依赖倒置** | 领域层不依赖具体厂商 SDK，通过 Adapter 接口反向依赖 |
| **单向数据流** | Sketch DOM → Schema → Output，不反向修改源数据 |
| **Fail Fast** | 每层都有显式错误边界，异常逐层冒泡到 UI 提示 |
| **本地优先** | V1.0 不引入任何后端服务，所有数据在用户设备处理 |
| **可插拔输出** | 三条路线（A/B/D+）实现同一 OutputAdapter 接口，新增路线零侵入 |

### 1.3 与 PRD/技术选型的映射

| PRD 章节 | 架构层 | 技术选型对应 |
|---------|--------|------------|
| 4.2 系统架构流程 | 全景架构图（本节）| - |
| 5.2 P1 主面板 | UI Layer | Preact + UnoCSS |
| 5.3 P2 配置 | UI Layer + Infra Layer | Keychain |
| 5.4 P3 JSON 预览 | Domain Layer.Schema | FFSY Schema v1 |
| 5.5 P4 生成结果 | Domain Layer.Output + Adapter Layer | iframe 沙盒 |
| 6.x 异常处理 | 各层 Error Boundary | - |

---

## 二、分层架构与模块划分

### 2.1 五层架构定义

```
┌─────────────────────────────────────────────────────────────┐
│ Layer 1: UI Layer                  用户交互层                │
│ • 主面板 / 配置页 / 预览页 / 历史页（4 个 Preact 组件）       │
│ • 仅负责展示与事件分发，无业务逻辑                           │
└────────────────────┬────────────────────────────────────────┘
                     │ Action (事件 / 用户输入)
                     ▼
┌─────────────────────────────────────────────────────────────┐
│ Layer 2: Application Layer         应用编排层                │
│ • 用例编排（UseCase）：ExportToFile / GenerateHTML / PackZip │
│ • 协调 Domain Layer，处理跨模块流程                          │
└────────────────────┬────────────────────────────────────────┘
                     │ Command (领域指令)
                     ▼
┌─────────────────────────────────────────────────────────────┐
│ Layer 3: Domain Layer              领域逻辑层（核心）        │
│ • Extractor / Schema / Router / Output                      │
│ • 纯函数 + 不可变数据，零外部依赖                            │
└────────────────────┬────────────────────────────────────────┘
                     │ Port (端口接口)
                     ▼
┌─────────────────────────────────────────────────────────────┐
│ Layer 4: Adapter Layer             适配器层                  │
│ • LLMAdapter: OpenAI/Claude/DeepSeek/Qwen 各厂商实现         │
│ • OutputAdapter: FileWriter / APIClient / ZipPacker          │
└────────────────────┬────────────────────────────────────────┘
                     │ I/O 调用
                     ▼
┌─────────────────────────────────────────────────────────────┐
│ Layer 5: Infrastructure Layer      基础设施层                │
│ • Sketch JS API / Filesystem / Keychain / HTTP / Canvas     │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 模块划分（与技术选型 M1~M7 对齐）

> 详细工时估算见 [技术选型文档 - 4.2](./mvp_tech_selection.md#42-各模块职责与产出)

| 层级 | 模块名 | 对应 M 编号 | 关键职责 | 依赖方向 |
|------|--------|------------|---------|---------|
| UI | `ui/MainPanel` | M5 | 主面板 + Tab 路由 | → Application |
| UI | `ui/ConfigPanel` | M5 | API Key + 模型配置 | → Infra(Keychain) |
| UI | `ui/PreviewPanel` | M7B | iframe HTML 预览 | → Application |
| Application | `app/ExportUseCase` | - | 编排 A 路线流程 | → Domain |
| Application | `app/GenerateUseCase` | - | 编排 B 路线流程 | → Domain + Adapter |
| Application | `app/PackZipUseCase` | - | 编排 D+ 路线流程 | → Domain |
| Domain | `core/ArtboardSelector` | M1 | 选区 → Frame 解析 | → Infra(Sketch) |
| Domain | `core/LayerExtractor` | M2 | Frame → 原始树 | → Infra(Sketch) |
| Domain | `core/SchemaBuilder` | M3 | 原始树 → FFSY Schema v1 | 纯函数 |
| Domain | `core/ImageRenderer` | M4 | Frame → PNG | → Infra(Sketch) |
| Domain | `core/AnnotationDrawer` | M6D | JSON+PNG → 标注图 | → Infra(Canvas) |
| Adapter | `adapters/llm/*` | - | OpenAI/Claude/DeepSeek/Qwen | → Infra(HTTP) |
| Adapter | `adapters/output/FileWriter` | M6A | JSON → 本地文件 | → Infra(FS) |
| Adapter | `adapters/output/APIClient` | M6B | JSON+Prompt → LLM 流式响应 | → LLMAdapter |
| Adapter | `adapters/output/ZipPacker` | M7D | 三图 → ZIP | → Infra |
| Infra | `infra/sketch` | - | Sketch DOM 包装 | 外部依赖 |
| Infra | `infra/keychain` | - | macOS 凭证存储 | 外部依赖 |
| Infra | `infra/http` | - | fetch + SSE 解析 | 外部依赖 |

### 2.3 依赖规则（强约束）

```
✅ UI       →  Application
✅ App      →  Domain, Adapter
✅ Domain   →  Infra（仅通过 Port 接口）
✅ Adapter  →  Infra
❌ Domain   →  Adapter        # 禁止：领域层不能感知厂商差异
❌ Domain   →  UI             # 禁止：领域层不能依赖渲染框架
❌ Infra    →  任何上层        # 禁止：基础设施只被调用
```

通过 ESLint `import/no-restricted-paths` 在编译期强制此规则。

---

## 三、数据流与时序图

### 3.1 核心数据流（Pipeline）

```
[Sketch DOM]
     │  (Frame 对象)
     ▼
┌──────────────┐
│ ArtboardSel. │ ← 用户选区
└──────┬───────┘
       │ Frame { id, bounds, layers[] }
       ▼
┌──────────────┐
│LayerExtractor│ ← 递归遍历，处理 Symbol/Group
└──────┬───────┘
       │ RawLayerTree (Sketch 原生结构)
       ▼
┌──────────────┐
│SchemaBuilder │ ← 字段映射、扁平化、单位归一
└──────┬───────┘
       │ FFSY Schema v1 (JSON)
       ▼
┌──────────────┐
│   Router     │ ← 根据用户选择的 Mode 分发
└──────┬───────┘
       │
       ├──► Route A → FileWriter   → 本地 .json 文件
       ├──► Route B → APIClient    → LLM API → HTML 字符串
       └──► Route D+→ AnnotDrawer → ZipPacker → .zip 包
```

### 3.2 Route B（API 直连）端到端时序图

```mermaid
sequenceDiagram
    autonumber
    actor U as 用户
    participant UI as MainPanel
    participant App as GenerateUseCase
    participant Sel as ArtboardSel.
    participant Ext as LayerExtractor
    participant Sch as SchemaBuilder
    participant LLM as LLMAdapter
    participant Pre as PreviewPanel

    U->>UI: 选中画板 + 点击「生成 HTML」
    UI->>App: invoke(mode='B', artboard)
    App->>Sel: getSelectedFrame()
    Sel-->>App: Frame
    App->>Ext: extract(Frame)
    Ext-->>App: RawLayerTree
    App->>Sch: build(RawLayerTree)
    Sch-->>App: FFSYSchema (JSON)
    App->>LLM: stream(prompt, schema)
    LLM-->>App: SSE chunks
    App-->>UI: onProgress(html_partial)
    UI->>Pre: render(html_partial)
    LLM-->>App: stream end
    App-->>UI: onComplete(html_full)
    UI->>Pre: render(html_full, sandbox)
    Pre-->>U: 显示预览 + 下载按钮
```

### 3.3 Route A（@引用本地文件）时序图

```mermaid
sequenceDiagram
    autonumber
    actor U as 用户
    participant UI as MainPanel
    participant App as ExportUseCase
    participant Sch as SchemaBuilder
    participant FW as FileWriter
    participant FS as Filesystem

    U->>UI: 选中画板 + 点击「导出 JSON」
    UI->>App: invoke(mode='A', artboard, outputDir)
    App->>Sch: build(...)
    Sch-->>App: FFSYSchema
    App->>FW: write(schema, outputDir)
    FW->>FS: mkdir + writeFile (artboard.json + README.txt)
    FS-->>FW: ok
    FW-->>App: { path, size }
    App-->>UI: success(path)
    UI-->>U: 显示「文件已保存到 ...」+ 复制路径按钮
```

### 3.4 Route D+（三图打包）时序图

```mermaid
sequenceDiagram
    autonumber
    actor U as 用户
    participant UI as MainPanel
    participant App as PackZipUseCase
    participant IR as ImageRenderer
    participant Sch as SchemaBuilder
    participant AD as AnnotationDrawer
    participant ZP as ZipPacker

    U->>UI: 选中画板 + 点击「打包 ZIP」
    UI->>App: invoke(mode='D+', artboard)
    par 并行执行
        App->>IR: render(Frame, @2x)
        IR-->>App: original.png
    and
        App->>Sch: build(...)
        Sch-->>App: schema
    end
    App->>AD: draw(original.png, schema)
    AD-->>App: annotated.png
    App->>AD: drawInfoCard(schema)
    AD-->>App: info-card.png
    App->>ZP: pack({original, annotated, infoCard, schema, README})
    ZP-->>App: artboard.zip
    App-->>UI: success(zipBlob)
    UI-->>U: 触发浏览器下载
```

### 3.5 状态管理（单向数据流）

```
┌────────────────┐     dispatch(action)    ┌─────────────┐
│   UI Layer     │ ──────────────────────► │  Reducer    │
│   (Preact)     │                         │  (Pure)     │
│                │ ◄──────────────────────┤              │
└────────────────┘     subscribe(state)    └──────┬──────┘
                                                  │
                                                  │ Effect
                                                  ▼
                                           ┌─────────────┐
                                           │ UseCase     │
                                           │ (App Layer) │
                                           └─────────────┘
```

**核心 State 形状**：

```typescript
type AppState = {
  selection: { artboardId: string | null; bounds: Rect | null };
  config:    { activeProvider: 'openai'|'claude'|'deepseek'|'qwen'; model: string };
  pipeline:  { stage: 'idle'|'extracting'|'calling'|'rendering'|'done'|'error';
               progress: number; error?: string };
  output:    { schema?: FFSYSchema; html?: string; zipBlob?: Blob };
  history:   HistoryItem[]; // V1.0 仅内存，V2 持久化
}
```

---

## 四、核心组件设计

### 4.1 SchemaBuilder（最核心）

**职责**：把 Sketch 原生层级结构转换成 LLM 友好的扁平 JSON。

```typescript
interface SchemaBuilder {
  build(rawTree: RawLayerTree, options?: BuildOptions): FFSYSchema;
}

type BuildOptions = {
  symbolDepth?: number;       // 默认 3，超过则降级为引用
  flattenGroups?: boolean;    // 默认 true，扁平化纯展示性 Group
  pixelPrecision?: number;    // 默认 1，亚像素四舍五入
  includeHidden?: boolean;    // 默认 false
};
```

**关键算法**：
1. **DFS 遍历**：保留 z-order，记录 parent 引用
2. **类型归一化**：Sketch 12 种 Layer 类型映射到 7 种 FFSY 类型
3. **样式压缩**：合并 fills/borders/shadows，去除默认值
4. **文本提取**：富文本拆分为 runs，保留每段独立样式
5. **Symbol 展开**：≤3 层完全展开，超过则保留 `symbolRef` 占位

**FFSY Layer 类型映射**：

| Sketch 类型 | FFSY 类型 | 备注 |
|------------|----------|------|
| ShapePath / Rectangle / Oval | `rectangle` / `ellipse` / `path` | 按形状细分 |
| Text | `text` | 富文本拆 runs |
| Image | `image` | 提取 base64 缩略图（≤200×200）|
| Group / Frame | `container` | 仅当含子元素时保留 |
| SymbolInstance | `component` | 保留 overrides |
| Slice / Hotspot | - | 跳过 |

### 4.2 LLMAdapter（接口规范）

**统一接口**：

```typescript
interface LLMAdapter {
  readonly name: 'openai' | 'claude' | 'deepseek' | 'qwen';
  readonly capabilities: { vision: boolean; streaming: boolean; maxTokens: number };

  validateKey(key: string): Promise<boolean>;
  estimateTokens(payload: GeneratePayload): number;
  stream(payload: GeneratePayload, signal: AbortSignal): AsyncIterable<StreamChunk>;
}

type GeneratePayload = {
  schema: FFSYSchema;
  prompt: string;
  images?: { mimeType: string; base64: string }[];
  temperature?: number;
  maxTokens?: number;
};

type StreamChunk =
  | { type: 'delta'; content: string }
  | { type: 'usage'; tokens: { input: number; output: number } }
  | { type: 'error'; message: string; retryable: boolean };
```

**适配器矩阵**：

| 厂商 | endpoint | 协议 | 视觉 | 流式 | 备注 |
|------|---------|------|------|------|------|
| OpenAI | `/v1/chat/completions` | OpenAI | ✅ | ✅ SSE | 主要适配 |
| Claude | `/v1/messages` | Anthropic | ✅ | ✅ SSE | 系统消息独立 |
| DeepSeek | `/v1/chat/completions` | OpenAI Compatible | ❌ | ✅ SSE | 复用 OpenAI 实现 |
| Qwen | `/v1/services/aigc/text-generation/generation` | DashScope | ✅(VL) | ✅ SSE | 字段差异较大 |
| Ollama | `/api/chat` | Ollama | 取决于模型 | ✅ NDJSON | 本地无 Key |

**通用错误码归一**：

```typescript
type AdapterError =
  | 'AUTH_FAILED'        // 401 / Key 失效
  | 'RATE_LIMITED'       // 429 / 限流
  | 'CONTEXT_OVERFLOW'   // 上下文超限
  | 'CONTENT_FILTER'     // 内容审核拦截
  | 'NETWORK_TIMEOUT'    // 网络超时
  | 'SERVER_ERROR'       // 5xx
  | 'UNKNOWN';
```

每个 Adapter 内部把厂商错误转换为统一错误码,UI 层只感知统一码。

### 4.3 OutputAdapter（路线分发）

```typescript
interface OutputAdapter<TInput, TResult> {
  readonly route: 'A' | 'B' | 'D+';
  execute(input: TInput, ctx: ExecutionContext): Promise<TResult>;
}

// Route A
class FileWriter implements OutputAdapter<FFSYSchema, { path: string }> {
  async execute(schema, ctx) {
    const dir = ctx.outputDir ?? '~/Downloads/ffsy-exports';
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(`${dir}/${schema.artboard.name}.json`, JSON.stringify(schema, null, 2));
    await fs.writeFile(`${dir}/README.txt`, README_TEMPLATE);
    return { path: dir };
  }
}

// Route B
class APIClient implements OutputAdapter<{schema, prompt}, AsyncIterable<string>> {
  constructor(private adapter: LLMAdapter) {}
  async *execute({ schema, prompt }, ctx) {
    for await (const chunk of this.adapter.stream({ schema, prompt }, ctx.signal)) {
      if (chunk.type === 'delta') yield chunk.content;
    }
  }
}

// Route D+
class ZipPacker implements OutputAdapter<PackInput, Blob> {
  async execute({ original, annotated, infoCard, schema }) {
    const zip = new JSZip();
    zip.file('original.png', original);
    zip.file('annotated.png', annotated);
    zip.file('info-card.png', infoCard);
    zip.file('schema.json', JSON.stringify(schema));
    zip.file('README.txt', README_TEMPLATE);
    return await zip.generateAsync({ type: 'blob' });
  }
}
```

### 4.4 ExecutionContext（贯穿全链路的上下文）

```typescript
type ExecutionContext = {
  signal: AbortSignal;            // 用户可随时中断
  onProgress: (p: number, msg: string) => void;
  onLog: (level: 'info'|'warn'|'error', msg: string) => void;
  outputDir?: string;
  config: AppConfig;
};
```

每个 UseCase 创建一个 Context，向下透传到所有 Adapter，实现统一的进度上报、日志、取消能力。

---

## 五、接口规范

### 5.1 FFSY Schema v1（数据契约）

> 详细字段定义见 [技术选型文档 - 4.3](./mvp_tech_selection.md#43-ffsy-json-schema-v1精简版)

**JSON Schema 形式定义**：

```typescript
type FFSYSchema = {
  version: '1.0';
  meta: {
    generator: 'sketch2ai-plugin';
    generatedAt: string;       // ISO 8601
    sourceFile?: string;
    pluginVersion: string;
  };
  artboard: {
    id: string;
    name: string;
    width: number;
    height: number;
    background: ColorString;
  };
  layers: Layer[];
  assets?: {
    images: { id: string; base64: string; width: number; height: number }[];
    fonts:  { family: string; fallback: string[] }[];
  };
};

type Layer = {
  id: string;                  // L_xxx
  type: 'rectangle'|'ellipse'|'path'|'text'|'image'|'container'|'component';
  name: string;
  frame: { x: number; y: number; w: number; h: number };
  style?: Style;
  text?: TextContent;
  parent: string | null;
  z: number;                   // 同级 z-index
  children?: string[];         // 仅 container 类型
};

type ColorString = `#${string}`;  // 8-digit hex (含 alpha)
```

### 5.2 内部消息总线（UI ↔ Application）

```typescript
type AppEvent =
  | { type: 'SELECTION_CHANGED'; payload: { artboardId: string } }
  | { type: 'CONFIG_UPDATED';   payload: { provider: string; model: string } }
  | { type: 'EXPORT_REQUESTED'; payload: { mode: 'A'|'B'|'D+'; outputDir?: string } }
  | { type: 'GENERATION_PROGRESS'; payload: { stage: string; progress: number } }
  | { type: 'GENERATION_COMPLETED'; payload: { result: any } }
  | { type: 'GENERATION_FAILED'; payload: { error: AdapterError; message: string } }
  | { type: 'CANCEL_REQUESTED' };
```

### 5.3 Sketch 插件入口契约（manifest.json）

```json
{
  "name": "Sketch2AI",
  "identifier": "io.ffsy.sketch2ai",
  "version": "1.0.0",
  "compatibleVersion": "97",
  "menu": {
    "title": "Sketch2AI",
    "items": ["openMainPanel", "exportSelected", "settings"]
  },
  "commands": [
    { "name": "Open Sketch2AI", "identifier": "openMainPanel",
      "shortcut": "cmd shift k", "script": "main.js", "handler": "openMainPanel" },
    { "name": "Quick Export Selected", "identifier": "exportSelected",
      "shortcut": "cmd shift e", "script": "main.js", "handler": "quickExport" }
  ]
}
```

### 5.4 Prompt 模板契约

```typescript
type PromptTemplate = {
  id: string;
  version: string;
  systemPrompt: string;        // 角色定义 + 约束
  userPromptTpl: string;       // 含 {{schema}} {{instructions}} 占位
  outputContract: {
    format: 'html' | 'jsx' | 'vue';
    requiredTags: string[];    // ['<style>', '</style>']
    forbiddenContent: string[];// 禁止 inline event handler
  };
};
```

V1.0 内置 3 套模板：`html-tailwind` / `react-tsx` / `vue3-sfc`，可在配置页切换。

---

## 六、扩展性设计

### 6.1 三个扩展维度

```
┌──────────────────────────────────────────────────────────────┐
│  维度 1：新增 LLM 厂商    →   实现 LLMAdapter 接口            │
│  维度 2：新增输出路线     →   实现 OutputAdapter 接口         │
│  维度 3：新增 Prompt 模板 →   注册 PromptTemplate 到模板库    │
└──────────────────────────────────────────────────────────────┘
```

### 6.2 新增 LLM 厂商示例（如接入 Moonshot）

只需新增一个文件 `adapters/llm/moonshot.js`：

```javascript
import { OpenAICompatAdapter } from './openai-compat'

export class MoonshotAdapter extends OpenAICompatAdapter {
  name = 'moonshot'
  endpoint = 'https://api.moonshot.cn/v1/chat/completions'
  capabilities = { vision: false, streaming: true, maxTokens: 128000 }

  defaultModel = 'moonshot-v1-128k'
}
```

并在 `adapters/llm/index.js` 注册即可，**不修改任何上层代码**。

### 6.3 V2 路线扩展点（预留接口）

| V2 特性 | 扩展点 | 影响范围 |
|---------|--------|---------|
| MCP Server | 新增 `OutputAdapter`(MCPServerAdapter) | 仅 Adapter 层 |
| URL 中转 | 新增 `OutputAdapter`(CloudUploadAdapter) + 后端服务 | Adapter 层 + 新增 Infra |
| 多画板批量 | 新增 `BatchUseCase` | App 层 |
| Figma 支持 | 替换 `infra/sketch` 为 `infra/figma` | Infra 层 |
| 设计版本管理 | 新增 `infra/storage` + `domain/versioning` | 全栈 |

**关键点**：5 项 V2 特性中，4 项都只新增模块，不修改既有代码（开闭原则）。

### 6.4 配置驱动的特性开关

```typescript
type FeatureFlags = {
  routes: { A: boolean; B: boolean; 'D+': boolean; E?: boolean; F?: boolean };
  providers: { openai: boolean; claude: boolean; deepseek: boolean; qwen: boolean };
  templates: string[];
  experimental: { batchMode: boolean; multiArtboard: boolean };
};
```

通过 `~/.ffsy/flags.json` 读取，便于灰度发布与 A/B 测试。

---

## 七、部署与发布架构

### 7.1 V1.0 部署模型

```
┌──────────────────────────────────────────────────────────────┐
│              V1.0：纯客户端架构（无服务端）                   │
│                                                              │
│   开发机 ──build──► .sketchplugin (zip)                      │
│                          │                                   │
│                          ▼                                   │
│                  GitHub Releases                             │
│                          │                                   │
│                          ▼                                   │
│                    用户 Mac (Sketch)                         │
│                    ├─ 双击安装                               │
│                    └─ 直接连各 LLM API                       │
└──────────────────────────────────────────────────────────────┘
```

**优势**：
- 零运维成本
- 隐私合规：用户数据不经过 FFSY 服务器
- 故障域小：插件本地崩溃不影响其他用户

### 7.2 CI/CD 流水线

```
┌──────────────────────────────────────────────────────────┐
│  GitHub Actions Workflow                                 │
│                                                          │
│  push → lint → test → build → sign → release            │
│   │      │      │      │       │       │                │
│   │      │      │      │       │       └─ Releases 上传 │
│   │      │      │      │       └─ codesign + notarize  │
│   │      │      │      └─ skpm build → .sketchplugin   │
│   │      │      └─ jest + 4 个画板回归测试              │
│   │      └─ eslint + prettier check                    │
│   └─ 触发条件：tag v*.*.* 或 main 分支                  │
└──────────────────────────────────────────────────────────┘
```

### 7.3 版本号策略（语义化）

```
v MAJOR . MINOR . PATCH
   │        │       │
   │        │       └─ Bug 修复，向后兼容
   │        └────────── 新增功能，向后兼容（如新增厂商/路线）
   └─────────────────── 不兼容变更（如 Schema v2）
```

V1.0 范围内的版本路径：
- `v0.1.0` ~ `v0.4.0`：每周内部里程碑
- `v1.0.0`：正式发布
- `v1.0.x`：bug 修复
- `v1.1.0`：增加新模板/新厂商

### 7.4 V2 服务端架构预留

V2 引入 Route F（URL 中转）时的预期架构：

```
┌─────────────┐    HTTPS    ┌──────────────┐
│  Plugin     │ ──────────► │ FFSY Gateway │
│  (Client)   │             │ (Cloudflare) │
└─────────────┘             └──────┬───────┘
                                   │
                  ┌────────────────┼────────────────┐
                  ▼                ▼                ▼
            ┌─────────┐      ┌─────────┐     ┌─────────┐
            │ R2/OSS  │      │ KV Store│     │ Analytics│
            │(JSON存储)│      │(短链映射)│     │ (PostHog)│
            └─────────┘      └─────────┘     └─────────┘
```

**核心组件**：Cloudflare Workers + R2 + KV + Turnstile 防滥用。

### 7.5 监控与可观测性

| 维度 | V1.0 实现 | V2 增强 |
|------|----------|---------|
| 客户端错误上报 | Sentry SDK（用户可关闭）| 增加 trace 上下文 |
| 性能指标 | console 日志 | OpenTelemetry |
| 用户行为 | 不收集 | 匿名 PostHog |
| API 调用统计 | 本地累计 | 云端聚合 |

---

## 八、安全模型

### 8.1 威胁建模（STRIDE）

| 威胁类型 | 场景 | 缓解措施 |
|---------|------|---------|
| **Spoofing** | 仿冒插件分发 | macOS 代码签名 + 公证（notarize）|
| **Tampering** | 插件被篡改 | GitHub Release SHA256 校验 |
| **Repudiation** | 用户否认调用 | 本地日志 + 时间戳（可选）|
| **Info Disclosure** | API Key 泄露 | macOS Keychain + 永不日志化 |
| **DoS** | LLM API 滥用 | 客户端限流 + 用户自有 Key |
| **Elevation of Privilege** | LLM 注入 `<script>` 危害本机 | iframe sandbox 全隔离 |

### 8.2 凭证管理

```
┌──────────────────────────────────────────────────────┐
│  用户输入 API Key                                    │
│         │                                            │
│         ▼                                            │
│   Keychain.setPassword(service, account, key)        │
│         │                                            │
│         ▼                                            │
│   运行时按需读取（仅在内存中存活一次调用周期）       │
│         │                                            │
│         ▼                                            │
│   调用结束后立即覆写内存变量                         │
└──────────────────────────────────────────────────────┘
```

**禁止**：
- ❌ 写入磁盘文件
- ❌ 写入日志
- ❌ 通过 URL 参数传递
- ❌ 存入 localStorage / sessionStorage

### 8.3 LLM 输出沙盒

```html
<iframe
  sandbox="allow-same-origin"      <!-- 禁用 scripts/forms/popups -->
  srcdoc="<生成的 HTML>"
  csp="default-src 'self'; script-src 'none'"
></iframe>
```

V1.0 默认完全禁用 JavaScript 执行；V2 可在用户显式确认下放开。

---

## 九、关键决策记录（ADR）

> 完整 ADR 应建立独立目录 `prd/adr/`，本节仅列摘要

| ADR | 决策 | 备选方案 | 选择理由 |
|-----|------|---------|---------|
| ADR-001 | 用 skpm 而非纯 CocoaScript | CocoaScript / Swift | 学习成本最低 |
| ADR-002 | 用 Preact 而非 React | React / Vue / Svelte | 包体积小 95% |
| ADR-003 | UnoCSS 运行时而非构建时 | Tailwind / styled-components | 插件无构建产物 |
| ADR-004 | 客户端纯本地架构 | C/S 架构 | V1.0 零运维 + 隐私合规 |
| ADR-005 | OpenAI Compatible 优先 | 各厂商独立 SDK | 一套适配多家 |
| ADR-006 | iframe sandbox 全隔离 | 沙盒 worker / 完全开放 | 安全优先 |
| ADR-007 | FFSY Schema v1 扁平结构 | 嵌套层级 | LLM 解析友好 |
| ADR-008 | 同步生成 + 流式响应 | 异步队列 | 简化 V1，无后端依赖 |

---

## 📎 附录

### A. 关键文件路径

```
prd/
├── main_prd.md                  # 产品需求文档
├── mvp_tech_selection.md        # 技术选型文档
├── architecture_design.md       # 本文档
└── adr/                         # （建议建立）架构决策记录
    ├── 001-skpm.md
    └── ...
```

### B. 参考架构模式

- **Hexagonal Architecture（六边形/端口与适配器）** —— 核心思想来源
- **Clean Architecture** —— 层级依赖规则借鉴
- **Adapter Pattern (GoF)** —— LLMAdapter / OutputAdapter
- **Strategy Pattern** —— Route 路由策略

### C. 与 PRD/技术选型文档的对应关系

| 本文档章节 | PRD 章节 | 技术选型章节 |
|-----------|---------|------------|
| 一、架构总览 | 4.2 系统架构流程 | 一、MVP 边界 |
| 二、分层架构 | - | 三、核心技术栈 |
| 三、数据流 | 4.1/4.2 流程图 | - |
| 四、核心组件 | 5.x 页面原型 | 四、模块拆分 |
| 五、接口规范 | - | 4.3 Schema |
| 六、扩展性 | 附录：迭代规划 | 八、V2 延期清单 |
| 七、部署架构 | - | 六、里程碑 |
| 八、安全模型 | 6.x 异常处理 | 七、风险预案 |

---

**文档 Owner**：技术负责人
**审阅周期**：每个里程碑节点更新；架构变更需提交 ADR 并经评审