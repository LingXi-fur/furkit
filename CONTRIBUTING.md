# 欢迎一起共建 FurKit · 毛毛工具箱 🐾

无论你是开发者、毛摄、画师还是热爱兽圈的小伙伴，都非常欢迎参与 FurKit 的开源建设！

## 你可以贡献什么

1. **新模板**：
   - 在 `src/modules/furselect/core/creditBuilder.ts` 中新增返图署名模板。
   - 在 `src/modules/furselect/core/replyParser.ts` 中补充更多真实世界遇到的选片回复语法与测试用例。
2. **更多相机 RAW 兼容性**：
   - 在 `src/modules/furselect/core/rawPreview.ts` 中完善更多型号相机的内嵌预览图提取，并在 `rawPreview.test.ts` 中添加结构化测试。
3. **开发路线图中的新工具模块**：
   - 每个独立工具放在 `src/modules/<tool-id>/` 目录下，保持纯前端本地运行、零隐私上传的原则。

## 开发规范

```bash
npm install
npm test        # 提交 PR 前请确保所有单测通过
npm run build   # 确保 TypeScript 类型检查与 Vite 打包通过
```

感谢你为兽圈开源生态添砖加瓦！
