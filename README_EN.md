# 🐾 FurKit — Local-First Open-Source Furry Toolbox

> Free forever · Ad-free · No sign-up · **100% browser-local processing** for fursuiters, fursuit photographers, and artists.

🌐 **Live App**: [https://lingxi-fur.github.io/furkit/](https://lingxi-fur.github.io/furkit/) · [中文文档](./README.md) · [Contributing](./CONTRIBUTING.md)

## ✨ Live Module: 🐾 FurSelect (Fursuit Photo Proofing & Delivery)

Designed for convention fursuit photographers (and cosplay/event photographers):

- **Smart JPG + RAW Pairing**: Drop entire shoot folders (`JPG / PNG / WEBP` + `NEF / ARW / CR2 / CR3 / RAF / DNG / RW2 / ORF` + `.XMP`). Automatically pairs same-stem files even across separate `JPG/` and `RAW/` subfolders.
- **Pure-Browser RAW Embedded Preview Extraction**: Extracts high-res embedded JPEG previews directly from Nikon `.NEF`, Sony `.ARW`, Canon `.CR2/.CR3`, Fujifilm `.RAF`, `.DNG`, `.RW2`, `.ORF` in-browser with zero uploads.
- **Numbered & Watermarked Contact Sheets**: Render customizable darkroom/paper contact sheets or individual numbered preview ZIPs with aspect-ratio preservation (never crops ears or tails!).
- **Natural-Language Selection Reply Parser**: Paste chat logs from QQ, WeChat, Telegram, or Discord — automatically strips timestamps and totals, understands ranges (`12-15`), exclusions (`except 04`), select-all, and original filenames.
- **4 Ways to Recover Originals**: Direct copy to a local folder (File System Access API), Lightroom / Capture One filter strings, macOS/Linux & PowerShell copy scripts (with matching RAW extension lookup), or ZIP download.
- **Delivery Credit Builder**: One-click formatted credits for Fursuiter, Maker, Photographer, Editor, and Convention in Chinese & English social templates.

## 🚀 Quick Start

```bash
npm install
npm run dev     # Local dev server
npm test        # Run Vitest unit tests
npm run build   # Build static site for GitHub Pages
```

## 🌐 Deploy to GitHub Pages

Push to `main`, then enable **Settings → Pages → Source: GitHub Actions**. The included `.github/workflows/deploy.yml` runs tests, builds, and deploys automatically.

## 📄 License

[MIT](./LICENSE)
