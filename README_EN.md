# 🐾 FurKit — Local-First Open-Source Furry Toolbox

> Free forever · Ad-free · No sign-up · **100% browser-local processing** for fursuiters, fursuit photographers, and artists.

🌐 **Live App**: [https://lingxi-fur.github.io/furkit/](https://lingxi-fur.github.io/furkit/) · [中文文档](./README.md) · [Contributing](./CONTRIBUTING.md)

## ✨ Live Tools (4 Practical Modules Ready Today)

1. **📸 FurSelect v0.4 (Fursuit Grouping · Finder · Lightroom Delivery)**
   - **4-Zone Local Visual Auto-Grouping & EXIF Timestamps**: Zero-download local fursuit clustering (ears/face/collar/body + background suppression), instant sensitivity slider, Find Similar Fursuit, real EXIF shutter time & camera model extraction, Shift+Click & `1–9` lightbox keys, and `.furselect.json` sessions.
   - **Find-This-Fursuiter Collage & Backupable Directory**: Auto-generate `A/B/C` "Looking for Fursuiter" collages + social captions and manage an exportable local fursuiter contact directory.
   - **Batch Proofing & Lightroom Classic Sync**: Batch-export individual contact sheets for every fursuiter in one ZIP, parse chat selection replies, export Lightroom `.XMP` sidecars (fursuiter keywords + stars + color labels), LR filter strings, grouped copy scripts, and delivery credits.
2. **🐺 PawTalk (Fursuit Billboard & Digital Con Badge)**: Oversized paw-friendly offline buttons in CN/EN/JP, fullscreen high-contrast mode, speech synthesis, custom phrases, and digital con interaction badge.
3. **🖼️ FurAvatar (Ear-Safe Avatar Cropper)**: Simultaneous circle/squircle/frame-safe preview with automatic blurred backdrop padding when zooming out so tall ears & horns stay intact, exporting crisp 1024×1024 PNG/JPG.
4. **🧳 FurPack (Con Packing Checklist)**: Smart checklists for fullsuit/partial, overnight trips, photography & handler kits with saved progress and text export.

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
