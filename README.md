<div align="center">

<img src="./public/favicon.svg" width="84" height="84" alt="FurKit Logo" />

# 🐾 FurKit · 毛毛工具箱

**永久免费 · 开源 · 无广告 · 无需注册 · 100% 浏览器本地处理的 Furry 兽圈实用工具箱**

[![Live Demo](https://img.shields.io/badge/🌐_在线直接使用-lingxi--fur.github.io%2Ffurkit-f59e0b?style=for-the-badge)](https://lingxi-fur.github.io/furkit/)
[![GitHub Release](https://img.shields.io/github/v/release/LingXi-fur/furkit?style=for-the-badge&color=059669)](https://github.com/LingXi-fur/furkit/releases)
[![Unit Tests](https://img.shields.io/badge/Tests-Vitest-10b981?style=for-the-badge&logo=vitest&logoColor=white)](#%E6%9C%AC%E5%9C%B0%E5%BC%80%E5%8F%91%E4%B8%8E%E6%B5%8B%E8%AF%95)
[![License: MIT](https://img.shields.io/badge/License-MIT-2563eb?style=for-the-badge)](./LICENSE)

[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PWA Offline](https://img.shields.io/badge/PWA-展馆离线可用-7c3aed?logo=pwa&logoColor=white)](https://lingxi-fur.github.io/furkit/)
[![Privacy](https://img.shields.io/badge/Privacy-100%25_本地零上传-16a34a)](#%E9%9A%90%E7%A7%81%E4%B8%8E%E7%A6%BB%E7%BA%BF%E6%89%BF%E8%AF%BA)

[简体中文](./README.md) · [English](./README_EN.md) · [💬 同好交流区 Discussions](https://github.com/LingXi-fur/furkit/discussions) · [🐛 反馈 Bug / 许愿新工具](https://github.com/LingXi-fur/furkit/issues/new/choose) · [参与贡献](./CONTRIBUTING.md)

</div>

---

<p align="center">
  <img src="./docs/screenshots/01-home.jpg" alt="FurKit 毛毛工具箱主页" width="920" />
</p>

## v1.6.3 交付前核对返图私信

同名也能用现场短码区分。分组筛选、回号和交付时可以对照短码，私信不会自动附加短码。

第 4 步在收件人旁点「返图私信」。草稿只预填这位收件人已选的张数。没有回号时，先填本次实发张数，或明确选择「本组全返」。可展开已选文件名核对，改张数只影响本次草稿。复制后自行核对聊天对象和附件，没有自动发信。浏览器不允许访问剪贴板时，可手动复制预览。

## v1.6.2 演示试用与正式选片

打开[毛选片](https://lingxi-fur.github.io/furkit/#furselect)，联网时点「加载多毛演示样例」即可用 5 张虚构样片走一遍流程。演示中的通讯录、署名和设置临时生效。点「退出演示」或直接导入自己的照片、工程，演示样片不会合并到正式项目。已有现场名单时不显示演示入口，想同时试用可另开无痕窗口。

演示图按需下载，不包含在离线包里。导入真实照片后，可用「追加照片」从手机相册继续选图。工程文件记录分组和文件名，不含原片，请保留原文件。

## v1.6.1 按需加载

毛选片打开时先加载导入和现场码牌。找人、回选、交付分步加载，ZIP 库在打包时加载。如果要在无网场地工作，出发前在首页准备或更新离线包，确认提示「离线包已就绪」。包内包含 12 个工具的程序和 ZIP 导出功能，照片和工程请另行保存。

## v1.6 现场拍摄到交付

1. 在[毛选片](https://lingxi-fur.github.io/furkit/#furselect)打开「现场码牌」，每组开拍前拍下四位短码。对方可以记下短码，私信联系摄影师。可选的联络二维码只在当前步骤临时显示。
2. 手机导出现场名单，在电脑导入。名单只记录称呼、短码和公开意愿。框选照片后按码加组，合照可以标记多人。短码不能验证身份，交付前请另行核对。
3. 生成选片图后编号会锁定。更改排序不会重排旧编号。新增照片需要再次生成，重编号前先收齐旧回复。选择名字后粘贴回复，对照文件名确认、追加或撤销。
4. 导出时可按人核对，合照只修一次。逐张核对单不含联系方式。完整工程和返图进度表可能含个人信息，建议私存。旧工程里归属不明的合照保留在摄影师自选。
5. 公开寻人拼图仅收录所有已标记者都同意公开的照片。请另外检查路人和画面里的个人信息。仅靠文件名筛选无法区分两台相机的同名文件，复制脚本遇到歧义会跳过并提示。

[兽聚日程](https://lingxi-fur.github.io/furkit/#furcon)支持冲突检查、修改时间和导出本地时间日历。公开文案和海报跟随当前筛选，默认不列搭子姓名。用 [FurPrint](https://lingxi-fur.github.io/furkit/#furprint) 可将 63×88 mm 的 FurDex 卡面排到 A4，按 100% 比例先试印一张。

## 🚀 12 大工具直达（按身份筛选 / `⌘K` 全局直达 · 手机可添加至主屏幕离线运行）

| 工具 | 解决什么兽圈痛点 | 直达链接 |
| :--- | :--- | :---: |
| **📸 毛选片 `FurSelect`** | 兽聚拍几百张混片：4 分区本地视觉自动按毛毛分组、多毛合照一键筛选、灯箱双图并排挑连拍 (`C` 键)、JPG+RAW 配对与内嵌预览提取、兽聚捞毛寻人拼图、QQ 中文回复解析、Lightroom `.XMP` 与网盘返图署名 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furselect) |
| **🖼️ 画框防盗工坊 `FurFrame`** | 发返图/设图怕没署名、被盗设、被喂 AI 或泄露定位：自动读取相机 EXIF 生成徕卡白边/暗房黑边/拍立得画框，支持全图防盗水印、轻度防 AI 像素扰动、批量 ZIP 导出与 100% 自动剥离 GPS/EXIF 隐私信息 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furframe) |
| **📋 约拍/约稿排单 `FurComm`** | 接单总被问进度 & 怕约拍/约稿被鸽：纯本地排单看板、一键生成隐私打码 `1080px` 排单进度公示长图 PNG、智能计算加急/商用报价，并一键生成可复制的防鸽约单确认函 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furcomm) |
| **🪪 毛毛电子名片 `FurCard`** | 展后返图找不到账号 & 怕现场被突袭拍头：30 秒生成竖版「手机锁屏返图认领卡」或横版 PVC 实体挂牌，带社媒矩阵、二维码、绿/黄/红互动偏好红绿灯与一键返图认领文案 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furcard) |
| **🗓️ 兽聚日程与预算 `FurCon`** | 参展档期混乱 & 拼房算不清账：自选活动日期、查重叠、导出日历、一键导出带「✨可约拍/可抓」标记的 `1080px` 档期长图 PNG，配套酒店拼房 AA 与参展总预算计算器 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furcon) |
| **🧵 毛料色号配对 `FurPalette`** | 做毛/约装不知道设图颜色该买哪种人造毛：点图吸色/自动提取主色，用 CIE Lab 感知色差匹配 42 种常见人造毛料色号、做毛装对比度体检并导出 `1600px` 装师采购色卡 PNG | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furpalette) |
| **🎨 兽设说明书 `FurRef`** | 约稿设图散落：点图精准吸色 + 自动色板、插图钉标注异瞳与左右不对称红点提醒、导出 `2400px` 画师直用高清约稿说明图与文字单 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furref) |
| **🐺 毛爪大字板 `PawTalk`** | 戴毛头难说话、戴爪子难打字：超大防误触按钮、中/英/日三语全屏巨幅显示、语音播报、自定义短语与全屏电子兽名牌 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#pawtalk) |
| **🎁 无料拼版工坊 `FurPrint`** | 不会 PS 排无料：300 DPI 毫米级 A4 自动满排 `58/75/44mm` 吧唧（含卷边出血圈）、名片、小卡、明信片与贴纸多图混拼，带裁切线、50mm 标尺与 1:1 PDF 打印 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furprint) |
| **🖼️ 护耳头像裁剪 `FurAvatar`** | 头像总把兽耳/龙角切掉：同步预览正圆/圆角/挂件安全圈，缩小自动启用「同图虚化无缝补边」，导出 `1024px` 高清头像 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furavatar) |
| **🧳 出毛行李清单 `FurPack`** | 去兽聚老忘带风扇/毛爪/头套：按全装/半装/一日展/过夜/毛摄包/毛保包智能生成打勾清单并本地保存进度 | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furpack) |
| **🧼 养护与毛料计算 `FurCare`** | 买毛算不准米数 & 怕洗坏毛：毛料用量与制作成本估算、海绵/3D 打印兽头洗护禁忌速查、出毛保养日记（自动提醒深洗） | [**立即打开 →**](https://lingxi-fur.github.io/furkit/#furcare) |

> 🧭 首页还内置了**兽圈实用生态导航**，一键直达 **FEC·兽展日历 (`furrycons.cn`)**、**极兽聚/冬兽聚 (`furrychina.com`)**、**你好兽聚 (`hi-furry.cn`)**、**FurTrack**、**WikiFur 中文百科** 与 **WildDream 创作站**。

---

## 🖼️ 实机界面一览

### 1. 📸 毛选片 FurSelect — 本地视觉自动按毛毛分组 & 兽聚捞毛寻人拼图

- **零下载本地视觉识毛**：针对兽装高辨识度配色与结构，采用 **耳冠 / 面部眼睛 / 颈饰围巾 / 服装躯干** 4 分区特征 + 自动展馆背景抑制 + 轻度白平衡校正；拖动精细度滑块毫秒级实时预览分组，并支持悬停单图一键 **「🔎 找同只毛」**！
- **专治「返图找不到毛毛社媒账号」**：一键收集所有「待捞毛」毛毛封面生成 `A / B / C` 编号寻人拼图与小红书 / 微博 / B站 / QQ 返图群文案，配套可 JSON 备份的本地毛毛社媒通讯录。
- **深度联动 Lightroom Classic**：自动读取 JPG / RAW 前 64KB 内的 **EXIF 真实快门时间与机型**；一键导出 `.XMP` 侧车包（写入毛毛名关键词 + 兽聚名 + 5 星/色标）、一键复制 LR 筛选串、按毛毛建子目录挑片脚本，并支持附带**夸克网盘 / 百度网盘 / 奶牛快传**提取码与 **FurTrack 规范标签**。

| ✨ 按不同毛毛自动视觉分组（毫秒级精细度微调） | 🐾 一键生成「兽聚捞毛寻人拼图」与平台配文 |
| :---: | :---: |
| <img src="./docs/screenshots/02-furselect-autogroup.jpg" alt="视觉自动按毛毛分组" width="460" /> | <img src="./docs/screenshots/03-furselect-find.jpg" alt="兽聚捞毛寻人拼图" width="460" /> |

### 2. 🎨 兽设说明书 FurRef & 🎁 兽聚无料 A4 拼版工坊 FurPrint

| 🎨 兽设说明书（点图吸色 + 左右不对称图钉标注） | 🎁 无料工坊（58mm 吧唧含卷边出血 A4 满排） |
| :---: | :---: |
| <img src="./docs/screenshots/04-furref.jpg" alt="兽设说明书生成器" width="460" /> | <img src="./docs/screenshots/05-furprint.jpg" alt="兽聚无料A4拼版工坊" width="460" /> |

---

## 🔒 隐私与离线承诺

- **100% 浏览器本地处理**：所有设图、拍摄原片（包括 Nikon `.NEF`、Sony `.ARW`、Canon `.CR2/.CR3`、Fujifilm `.RAF`、`.DNG`、`.RW2`、`.ORF`）、通讯录与保养记录**完全在你的本地设备内存中运行或保存在浏览器 `localStorage`，绝不上传至任何服务器**。
- **展馆离线包** 在联网时打开[首页](https://lingxi-fur.github.io/furkit/)，点「准备离线包」并等到「离线包已就绪」。断网刷新试用。离线包包括工具代码和样式，示例照片需另行联网加载。浏览器可能清理存储，出发前请另存重要工程。

---

## 🛠️ 本地开发与测试

环境要求：Node.js 20+

```bash
# 克隆仓库
git clone https://github.com/LingXi-fur/furkit.git
cd furkit

# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# 运行全部单元测试
npm test

# 类型检查 + 生产构建
npm run build
```

### 🌐 30 秒 Fork 并部署你自己的版本

本项目已内置 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)：
1. 点击右上角 **Fork** 本仓库。
2. 在你的仓库打开 **Settings → Pages → Build and deployment**，将 **Source** 选择为 **GitHub Actions**。
3. 推送到 `main` 分支后，Actions 会自动执行单测、构建并发布到你的 GitHub Pages！

---

## 📂 项目结构

```text
furkit/
├── public/
│   ├── demo/                 # 内置原创 AI 兽聚演示样例图（零隐私风险）
│   ├── manifest.webmanifest  # PWA 清单
│   └── sw.js                 # 离线缓存 Service Worker
├── src/
│   ├── components/           # 工具箱主页、导航栏、反馈弹窗与兽圈生态导航
│   ├── config/               # 社区反馈链接与诊断模板生成
│   ├── i18n/                 # 中 / 英双语切换
│   └── modules/
│       ├── furselect/        # 📸 毛选片（回复解析 / JPG+RAW 配对 / RAW 预览 / EXIF / 4分区视觉聚类 / 多毛合照筛查 / 双图连拍对比 / 捞毛拼图 / LR XMP）
│       ├── furframe/         # 🖼️ 画框防盗工坊（自动 EXIF 徕卡/暗房/拍立得画框 / 防盗水印 / 防AI扰动 / GPS脱敏 / 批量ZIP）
│       ├── furcomm/          # 📋 约拍约稿排单（进度看板 / 隐私打码 1080px 公示长图 / 智能报价器 / 防鸽确认单 / JSON备份）
│       ├── furcard/          # 🪪 毛毛电子名片（竖版锁屏返图认领卡 / 横版挂牌 / 互动偏好红绿灯 / 二维码 / 认领文案）
│       ├── furcon/           # 🗓️ 兽聚日程与预算（2026 兽聚预设 / 1080px 约拍空档长图 / 酒店拼房 AA 预算计算器）
│       ├── furpalette/       # 🧵 兽设毛料色号配对（CIE Lab 42色人造毛料匹配 / 对比度体检 / 1600px 采购色卡）
│       ├── furref/           # 🎨 兽设说明书（色板提取 / 点图吸色 / 图钉标注 / 2400px PNG 导出）
│       ├── pawtalk/          # 🐺 毛爪大字板（三语 / 语音 / 全屏电子名牌）
│       ├── furprint/         # 🎁 兽聚无料 A4 300DPI 毫米级自动拼版
│       ├── furavatar/        # 🖼️ 护耳虚化补边头像裁剪器
│       ├── furpack/          # 🧳 出毛行李智能检查器
│       └── furcare/          # 🧼 兽装毛料用量成本估算、洗护指南与保养日记
└── .github/workflows/deploy.yml
```

---

## 💬 问题反馈、许愿新工具与参与共建

非常欢迎毛摄、兽装师、画师、毛毛与开发者一起把 FurKit 做得更顺手！你可以通过以下任意渠道联系与反馈：

- 🐛 **反馈 Bug / 某款相机 RAW 预览兼容问题**：[提交 Bug / RAW 报告 →](https://github.com/LingXi-fur/furkit/issues/new?template=bug_report.md)
- 💡 **许愿新工具 / 新兽聚预设 / 新模板**：[提交功能建议 →](https://github.com/LingXi-fur/furkit/issues/new?template=feature_request.md)
- 💬 **随便聊聊、提问或晒出你做的兽设卡/名片**：[前往 GitHub Discussions 交流区 →](https://github.com/LingXi-fur/furkit/discussions)
- 📋 **没有 GitHub 账号？** 在网页右上角点击 **「反馈」** 按钮，即可一键复制带环境信息的反馈单，直接发到 QQ 群、小红书、B站或微博私信！
- 🤝 开发者参与贡献详见 [CONTRIBUTING.md](./CONTRIBUTING.md)；如果 FurKit 帮你在兽聚省下了挑片、捞毛或排无料的时间，欢迎点一个免费的 **⭐ Star** 并分享给身边的同好！

## 📄 开源协议

基于 [MIT License](./LICENSE) 开源。
