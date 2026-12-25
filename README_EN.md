# 🐾 FurKit — Local-First Open-Source Furry Toolbox

> Free forever · Ad-free · No sign-up · **100% browser-local processing** for fursuiters, fursuit photographers, and artists.

🌐 **Live App**: [https://lingxi-fur.github.io/furkit/](https://lingxi-fur.github.io/furkit/) · [中文文档](./README.md) · [Contributing](./CONTRIBUTING.md)

## ✨ Live Module: 🐾 FurSelect v0.2 (Fursuit Grouping · Finder · Lightroom Delivery)

Designed for convention fursuit photographers (and cosplay/event photographers):

- **Fast Multi-Fursuiter Grouping**: Auto-cluster mixed convention shoots by shooting time gap, Shift+Click ranges, use keys `1–9` in the fullscreen lightbox, tag duo photos across multiple fursuiters, and save/restore `.furselect.json` sessions.
- **Find-This-Fursuiter Collage & Local Contact Directory**: Track unfound vs. delivered fursuiters, generate clean `A/B/C` "Looking for Fursuiter" collages with ready-to-post captions, download single cover shots for reverse image search, and build a local reusable fursuiter directory.
- **Lightroom Classic Native Sync**: Export `.XMP` sidecar ZIPs with fursuiter keywords, event tags, star ratings, and color labels, copy LR Library filename filter strings, or run per-fursuiter subfolder copy scripts (`.sh` / `.ps1`).
- **JPG + RAW Pairing & Pure-Browser RAW Previews**: Auto-pairs `NEF / ARW / CR2 / CR3 / RAF / DNG / RW2 / ORF` across subfolders and extracts embedded JPEG previews locally.
- **Per-Fursuiter Contact Sheets, Reply Parser & Credits**: Render numbered watermarked contact sheets per fursuiter, parse natural-language selection replies, and copy formatted delivery credits.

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
