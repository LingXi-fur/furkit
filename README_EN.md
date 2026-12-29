<div align="center">

<img src="./public/favicon.svg" width="84" height="84" alt="FurKit Logo" />

# 🐾 FurKit — Local-First Open-Source Furry Toolbox

**Free forever · Ad-free · No sign-up · 100% browser-local & offline-ready tools for fursuiters, photographers, makers, and artists**

[![Live App](https://img.shields.io/badge/🌐_Launch_App-lingxi--fur.github.io%2Ffurkit-f59e0b?style=for-the-badge)](https://lingxi-fur.github.io/furkit/)
[![GitHub Release](https://img.shields.io/github/v/release/LingXi-fur/furkit?style=for-the-badge&color=059669)](https://github.com/LingXi-fur/furkit/releases)
[![Unit Tests](https://img.shields.io/badge/Tests-Vitest-10b981?style=for-the-badge&logo=vitest&logoColor=white)](#local-development)
[![License: MIT](https://img.shields.io/badge/License-MIT-2563eb?style=for-the-badge)](./LICENSE)

[简体中文](./README.md) · [English](./README_EN.md) · [💬 Discussions](https://github.com/LingXi-fur/furkit/discussions) · [🐛 Feedback / Wishlist](https://github.com/LingXi-fur/furkit/issues/new/choose) · [Contributing](./CONTRIBUTING.md)

</div>

---

<p align="center">
  <img src="./docs/screenshots/01-home.jpg" alt="FurKit Home" width="920" />
</p>

## v1.6 at a convention

Use the [field board](https://lingxi-fur.github.io/furkit/#furselect) before each shoot. Move the alias, code and posting notes to a desktop with the roster file. Check identity and consent separately. Confirm each recipient's picks against filenames, then export a per-recipient checklist. Shared shots keep separate picks across sorting and project restore. Keep project files and full trackers private.

[FurCon](https://lingxi-fur.github.io/furkit/#furcon) now checks overlaps and exports a floating local-time calendar. [FurPrint](https://lingxi-fur.github.io/furkit/#furprint) fits nine 63×88 mm FurDex cards on one A4 sheet.

## ✨ 12 Live Local-First Tools (Role Filter · `⌘K` Quick Jump · Offline PWA)

| Tool | What It Solves | Direct Link |
| :--- | :--- | :---: |
| **📸 FurSelect** | Convention fursuit photo workflow: 4-zone local visual auto-grouping by fursuit, duo/group shot filter, side-by-side 2-up burst compare (`C`), EXIF timestamps, JPG+RAW pairing (`NEF/ARW/CR2/CR3/RAF/DNG/RW2/ORF`) & pure-browser RAW preview extraction, Find-This-Fursuiter collages, chat reply parser, Lightroom `.XMP` sidecars & FurTrack tags | [**Launch →**](https://lingxi-fur.github.io/furkit/#furselect) |
| **🖼️ FurFrame** | Gallery framing & OC art shield: auto-reads camera EXIF (model, focal length, aperture, shutter, ISO) for Leica/darkroom/polaroid frames, diagonal anti-steal watermarks, subtle anti-AI perturbation, batch ZIP export & 100% automatic GPS/EXIF privacy scrubbing | [**Launch →**](https://lingxi-fur.github.io/furkit/#furframe) |
| **📋 FurComm** | Local commission & shoot queue manager for photographers, artists & makers: 1080px privacy-masked public queue poster PNG renderer, transparent rush/buyout quote calculator, anti-flaking booking agreement generator & JSON backup | [**Launch →**](https://lingxi-fur.github.io/furkit/#furcomm) |
| **🪪 FurCard** | Fursuiter ID & return-photo claim card studio: generate 1080×1520 phone lockscreen cards or 1200×750 landscape PVC badges with social handles, optional QR code, color-coded interaction boundaries & 1-click photo-claim text | [**Launch →**](https://lingxi-fur.github.io/furkit/#furcard) |
| **🗓️ FurCon** | Multi-day convention schedule planner & room-split budget calculator: export 1080px shareable PNG timetables with open shoot slot badges & calculate hotel roommate splits | [**Launch →**](https://lingxi-fur.github.io/furkit/#furcon) |
| **🧵 FurPalette** | Fursona-to-faux-fur swatch matcher: click-eyedropper or auto-extract fur colors, match against 42 classic faux-fur shades via CIE Lab ΔE, check fursuit contrast & export 1600px maker swatch sheets | [**Launch →**](https://lingxi-fur.github.io/furkit/#furpalette) |
| **🎨 FurRef** | Commission-ready fursona ref sheets: click-to-sample eyedropper, auto palette extraction, numbered detail pins with asymmetry warnings, 2400px HD PNG export + copyable commission brief | [**Launch →**](https://lingxi-fur.github.io/furkit/#furref) |
| **🐺 PawTalk** | Oversized paw-friendly offline communication board (CN / EN / JP), fullscreen high-contrast billboard, speech synthesis, custom phrases & digital con interaction badge | [**Launch →**](https://lingxi-fur.github.io/furkit/#pawtalk) |
| **🎁 FurPrint** | Millimeter-accurate 300 DPI A4 imposition for round pin badges (`58/75/44mm` with wrap bleed), calling cards, photocards, postcards & stickers, multi-design mixing, crop marks, back-side mirror alignment, 50mm ruler & 1:1 PDF print | [**Launch →**](https://lingxi-fur.github.io/furkit/#furprint) |
| **🖼️ FurAvatar** | Ear-safe avatar cropper: simultaneous circle/squircle/frame-safe preview + automatic blurred backdrop padding when zooming out to save tall ears and horns (`1024×1024` HD export) | [**Launch →**](https://lingxi-fur.github.io/furkit/#furavatar) |
| **🧳 FurPack** | Smart convention packing checklist for fullsuit/partial, overnight cons, photographer & handler kits with saved progress | [**Launch →**](https://lingxi-fur.github.io/furkit/#furpack) |
| **🧼 FurCare** | Faux-fur yardage & cost estimator (accounting for fur grain & pattern waste), foam/3D-resin/bodysuit washing guides & strict don'ts, plus local wear/wash maintenance log | [**Launch →**](https://lingxi-fur.github.io/furkit/#furcare) |

---

## 🖼️ Screenshots

| ✨ Visual Auto-Grouping by Fursuit | 🐾 Find-This-Fursuiter Collage & Social Post |
| :---: | :---: |
| <img src="./docs/screenshots/02-furselect-autogroup.jpg" alt="Visual Auto Grouping" width="460" /> | <img src="./docs/screenshots/03-furselect-find.jpg" alt="Find Fursuiter Collage" width="460" /> |

| 🎨 FurRef Reference Sheet Builder | 🎁 FurPrint 300 DPI A4 Badge Imposition |
| :---: | :---: |
| <img src="./docs/screenshots/04-furref.jpg" alt="FurRef Builder" width="460" /> | <img src="./docs/screenshots/05-furprint.jpg" alt="FurPrint A4 Studio" width="460" /> |

---

## 🔒 Privacy & Offline First

- **Zero Server Uploads**: Every RAW photo, fursona image, and contact entry is processed strictly inside your browser memory or `localStorage`.
- **Offline pack** Select Download offline pack on the homepage before traveling. Wait for confirmation and test a reload offline. Demo photos require network access. Back up your projects separately.

## 🛠️ Local Development

```bash
git clone https://github.com/LingXi-fur/furkit.git
cd furkit
npm install
npm run dev    # Local dev server
npm test       # Run all Vitest tests
npm run build  # Type-check & build for GitHub Pages
```

## 💬 Feedback, Bug Reports & Feature Wishlist

- 🐛 **Bug / Camera RAW Compatibility**: [Open a Bug Issue →](https://github.com/LingXi-fur/furkit/issues/new?template=bug_report.md)
- 💡 **Feature & Tool Wishlist**: [Request a Feature →](https://github.com/LingXi-fur/furkit/issues/new?template=feature_request.md)
- 💬 **Community Q&A & Showcase**: [Join GitHub Discussions →](https://github.com/LingXi-fur/furkit/discussions)
- 📋 **In-App Feedback Button**: Click **Feedback** in the top bar of any tool to auto-fill diagnostics or copy a text template without needing a GitHub account.

## 📄 License

[MIT](./LICENSE) — Stars, issues, translations, and PRs are warmly welcomed!
