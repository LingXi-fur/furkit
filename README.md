# 🐾 FurKit · 毛毛工具箱

> 永久免费 · 开源 · 无广告 · 无需注册 · **100% 浏览器本地处理** 的 Furry 兽圈实用工具箱

🌐 **在线使用**：[https://lingxi-fur.github.io/furkit/](https://lingxi-fur.github.io/furkit/) · [English README](./README_EN.md) · [参与贡献](./CONTRIBUTING.md)

FurKit 致力于用小而精的开源前端工具解决兽迷、毛摄与画师的日常真实痛点。所有图片、RAW 文件与兽设资料**仅在你的浏览器本地处理，绝不上传任何服务器**，保护兽设与拍摄原片隐私。

---

## ✨ 已上线工具：🐾 毛选片 FurSelect v0.2（毛摄分组 · 捞毛 · Lightroom 返图助手）

专为兽聚毛摄（也完全适用于漫展 / Cosplay 摄影）打造的实拍返图全流程工作台：

1. **📁 几百张混拍极速按毛毛分组 & JPG+RAW 配对**
   - 支持 `JPG / PNG / WEBP` 以及主流相机 RAW（`NEF / ARW / CR2 / CR3 / RAF / DNG / RW2 / ORF / PEF / SRW`）与 `.XMP` 附属文件，支持纯 RAW 本地秒级提取内嵌预览图。
   - **按拍摄时间间隔自动预分组**（如间隔 > 3 分钟自动拆组），搭配 **Shift+点击连选批量归组**、**大图 1~9 数字键极速归组**以及**多人合照多标签**。
   - **自动保存分组会话历史 + 导出/导入 `.furselect.json` 工程文件**，关掉网页隔几天再回来依然无缝接续。

2. **🔍 兽聚捞毛寻人拼图 & 本地毛毛社媒通讯录（专治找不到社媒账号）**
   - 每位毛毛独立追踪返图状态（`待捞毛` → `选片中` → `LR 修图中` → `已返图`）与多平台社媒账号（小红书 / B站 / QQ / 微博 / 抖音 / X / Telegram）。
   - **一键合成「兽聚捞毛寻人拼图」**：自动挑出所有「待捞毛」毛毛的代表封面图，打上大号 `A/B/C` 编号与辨识备注，同步生成小红书/微博/B站/QQ群捞毛文案一键复制！
   - 内置常用以图搜毛快捷入口（百度识图 / Google Lens / Yandex / 小红书 / B站）+ 单毛封面一键存图。
   - **本地毛毛通讯录**：找到一次社媒账号与装师即可一键沉淀，下次兽聚再拍直接联想填入。

3. **🖼️ 按毛毛独立出选片联系表 & QQ 中文回复解析**
   - 可切换任意毛毛独立从 `01` 编号生成高清带编号水印拼图联系表（绝不裁掉兽耳和尾巴），支持直接复制图片粘 QQ 或单张打包 ZIP。
   - 整段粘贴 QQ / 微信聊天记录自动过滤时间戳与“共 X 张”，支持范围（`12-15`、`12到15`）、中文序号、全选与反选排除（`除了 3、14 以外全都要`）。

4. **⚡ Lightroom Classic 深度联动 & 返图署名卡片**
   - **一键导出 Lightroom `.XMP` 侧车包**：将毛毛分组名 + 兽聚名写入 Lightroom 关键词，选中精修写入 5 星与绿色色标，解压放原片目录点「元数据 → 从文件读取元数据」即可零拷贝按毛毛筛图开修！
   - 支持一键复制 **Lightroom 图库文件名筛选串**、**按毛毛自动建子文件夹的 macOS/Windows 挑片脚本**（支持仅拖入 JPG 时勾选额外匹配同名 `.NEF/.ARW/.CR3`）、直拷文件夹与 ZIP。
   - 切换毛毛自动带入署名与装师信息，提供 QQ / 小红书微博 / B站 / 英文 4 套模板，一键复制并标记「已返图」。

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
