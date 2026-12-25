# 🐾 FurKit · 毛毛工具箱

> 永久免费 · 开源 · 无广告 · 无需注册 · **100% 浏览器本地处理** 的 Furry 兽圈实用工具箱

🌐 **在线使用**：[https://lingxi-fur.github.io/furkit/](https://lingxi-fur.github.io/furkit/) · [English README](./README_EN.md) · [参与贡献](./CONTRIBUTING.md)

FurKit 致力于用小而精的开源前端工具解决兽迷、毛摄与画师的日常真实痛点。所有图片、RAW 文件与兽设资料**仅在你的浏览器本地处理，绝不上传任何服务器**，保护兽设与拍摄原片隐私。

---

## ✨ 已上线工具：🐾 毛选片 FurSelect（毛摄选片返图助手）

专为兽聚毛摄（也完全适用于漫展 / Cosplay 摄影）打造的选片返图全流程工作台：

1. **📁 拖入照片 / 拍摄文件夹自动配对**
   - 支持 `JPG / PNG / WEBP` 以及主流相机 RAW（`NEF / ARW / CR2 / CR3 / RAF / DNG / RW2 / ORF / PEF / SRW`）与 `.XMP` 附属文件。
   - 支持 **`JPG/` 与 `RAW/` 分目录自动同名配对**，自动忽略 `.DS_Store`、`._*` 等系统隐藏垃圾文件。
   - **纯前端 RAW 内嵌预览提取**：即使只拍了纯 RAW（如 Nikon `.NEF`、Sony `.ARW`、Canon `.CR2/.CR3`、Fuji `.RAF`），也能直接在浏览器本地秒级提取内嵌高清预览图。
   - 内置原创 AI 演示毛片样例，零素材即可一键体验完整流程。

2. **🖼️ 一键生成带编号与水印的选片预览图**
   - **高清拼图联系表（Contact Sheet）**：自由调节列数、每页行数、暗房深灰/暖纸/纯白主题、水印样式与透明度、高对比度编号角标，自动完整保留横竖图构图（绝不裁掉兽耳和尾巴！）。
   - 支持**一键复制联系表图片直接粘贴发 QQ**、单页下载或全部打包 ZIP。
   - 同时支持**单张带编号水印预览图批量打包 ZIP**。

3. **💬 中文自然语言选片回复智能解析**
   - 直接整段复制粘贴 QQ / 微信 / Telegram 聊天记录！
   - 自动剔除聊天时间戳、QQ 号、`共 X 张` 统计数字干扰。
   - 支持中文顿号/逗号/空格/全角数字、范围（`12-15`、`12到15`、`12~15`）、前缀编号（`A01`、`P03`、`#08`、`第一张`）、**全选与反选排除**（`除了 3、14 以外全都要`、`14号闭眼了不要`）以及原文件名直配。

4. **🎯 4 种方式极速找回原片（支持同名 RAW）**
   - **直接复制到本地新文件夹**（Chrome / Edge 桌面端 File System Access API，安全无损只复制不删除）。
   - **Lightroom Classic / Capture One 图库筛选文件名** 一键复制。
   - **macOS/Linux (`.sh`) 与 Windows PowerShell (`.ps1`) 一键挑片脚本**（支持仅拖入 JPG 时勾选额外匹配同名 `.NEF / .ARW / .CR3` 等 RAW 后缀！）。
   - **浏览器直接打包下载 ZIP**。

5. **💝 返图署名信息一键生成**
   - 内置毛毛、设子名、装师/工作室、摄影、后期（支持一键勾选同摄影）、兽聚活动与日期。
   - 提供 QQ 简洁版、小红书/微博带话题版、B站/空间优雅版、国际英文版（X / Bluesky）4 套模板，并自动本地记住你的常用摄影署名。

---

## 🗺️ FurKit 工具箱路线图

```text
🐾 FurKit 毛毛工具箱
├── 📸 FurSelect   毛摄选片助手      ✅ 已上线
├── 🎨 FurRef      兽设说明书生成器   🚧 下一阶段
├── 🐺 PawTalk     毛爪大字板        📋 规划中
├── 🎁 FurPrint    兽聚无料制作工坊   📋 规划中
├── 🖼️ FurAvatar   兽设头像裁剪器     🤝 欢迎 PR 共建
└── 🧳 FurPack     出毛行李检查清单   🤝 欢迎 PR 共建
```

---

## 🚀 本地运行与测试

环境要求：Node.js 20+

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# 运行核心引擎单元测试（回复解析 / JPG+RAW配对 / RAW预览提取 / 导出与署名）
npm test

# 构建生产静态包
npm run build
```

---

## 🌐 一键部署到 GitHub Pages

本项目已内置 `.github/workflows/deploy.yml` 自动测试与部署工作流：

1. 将仓库推送至你的 GitHub（默认分支 `main`）。
2. 打开仓库的 **Settings → Pages → Build and deployment**，将 **Source** 选择为 **GitHub Actions**。
3. 推送代码后，Actions 会自动运行单元测试、打包 `dist/` 并发布到你的 `https://<你的用户名>.github.io/<仓库名>/`！

---

## 🛠️ 技术栈

- **Vue 3** (`<script setup lang="ts">`) + **TypeScript** + **Vite**
- **Tailwind CSS v4** + **Lucide Icons** + **JSZip**
- **Vitest**（覆盖选片回复解析、JPG/RAW 智能配对、TIFF/NEF/CR3/RAF 内嵌预览提取与导出脚本核心单测）

---

## 📄 开源协议

基于 [MIT License](./LICENSE) 开源。欢迎所有兽迷、毛摄、画师和开发者提交 Issue、模板与 Pull Request！
