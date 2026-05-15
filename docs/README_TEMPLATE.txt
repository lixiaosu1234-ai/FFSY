# Sketch2AI Design Export

## 使用方法

1. 将本目录中的 JSON 文件通过 Trae / Cursor 的 @ 功能引用
2. 向 LLM 发送以下 Prompt：

```
请根据以下设计稿 JSON 数据，生成像素级还原的 HTML/CSS 代码。
Json数据：
@/path/to/{filename}.json

要求：
- 像素级还原设计稿
- 使用语义化 HTML 标签
- CSS 内嵌在 <style> 标签中
- 支持 mobile 视口
```

3. 微调生成的代码，完成开发

---

生成工具: Sketch2AI Plugin v1.0.0
官网: https://github.com/ffsy/sketch2ai
