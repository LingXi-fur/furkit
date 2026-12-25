<script setup lang="ts">
import {
  ArrowRight,
  Backpack,
  Camera,
  CheckCircle2,
  Crop,
  Gift,
  Heart,
  Lock,
  MessageSquareText,
  Palette,
  Sparkles,
  Zap,
} from 'lucide-vue-next'
import { useLocale } from '../i18n'

const emit = defineEmits<{
  openFurSelect: []
}>()

const { t } = useLocale()

const upcomingTools = [
  {
    id: 'furref',
    code: 'FurRef',
    icon: Palette,
    color: 'bg-rose-50 text-rose-700 border-rose-200/70',
    titleZh: '兽设说明书生成器',
    titleEn: 'Fursona Ref Sheet Builder',
    descZh: '吸取设图毛色瞳色生成色卡，标注异瞳、花纹与左右对称提醒，导出高清约稿说明卡。',
    descEn: 'Extract fur/eye palettes, annotate markings & asymmetry, and export crisp commission ref sheets.',
    stageZh: '下一阶段 · 规划中',
    stageEn: 'Up Next',
  },
  {
    id: 'pawtalk',
    code: 'PawTalk',
    icon: MessageSquareText,
    color: 'bg-sky-50 text-sky-700 border-sky-200/70',
    titleZh: '毛爪大字板',
    titleEn: 'Fursuit PawTalk Board',
    descZh: '专为戴爪子操作设计的超大按钮离线网页：可合影、请勿摸头、需要休息，一键全屏大字。',
    descEn: 'Big paw-friendly offline fullscreen message buttons for fursuiters at conventions.',
    stageZh: '开发中路线图',
    stageEn: 'Roadmap',
  },
  {
    id: 'furprint',
    code: 'FurPrint',
    icon: Gift,
    color: 'bg-violet-50 text-violet-700 border-violet-200/70',
    titleZh: '兽聚无料制作工坊',
    titleEn: 'Con Freebie Print Studio',
    descZh: '圆形徽章、兽名牌、贴纸 A4 自动拼版，自带出血线与裁切线 PDF 导出，免 PS 排版。',
    descEn: 'Auto-impose badges, name tags & stickers onto A4 PDFs with bleed & crop marks.',
    stageZh: '开发中路线图',
    stageEn: 'Roadmap',
  },
  {
    id: 'furavatar',
    code: 'FurAvatar',
    icon: Crop,
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    titleZh: '兽设头像裁剪器',
    titleEn: 'Ear-Safe Avatar Cropper',
    descZh: '同时预览圆形 / 方形 / 社交平台裁切框，再也不怕把兽耳和龙角切掉。',
    descEn: 'Preview circular and square platform crops simultaneously so ears and horns stay safe.',
    stageZh: '社区共建征集中',
    stageEn: 'Open for PRs',
  },
  {
    id: 'furpack',
    code: 'FurPack',
    icon: Backpack,
    color: 'bg-amber-50 text-amber-800 border-amber-200/70',
    titleZh: '出毛行李检查清单',
    titleEn: 'Fursuit Packing Checklist',
    descZh: '按半身/全身/全装生成出行清单：风扇、头套、梳子、消毒喷雾与维修针线一网打尽。',
    descEn: 'Smart convention packing lists for fans, balaclavas, brushes, sprays, and repair kits.',
    stageZh: '社区共建征集中',
    stageEn: 'Open for PRs',
  },
]
</script>

<template>
  <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-14">
    <!-- Hero Banner -->
    <section class="relative overflow-hidden rounded-3xl bg-zinc-950 text-white p-7 sm:p-12 shadow-xl">
      <div
        class="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-amber-500/20 blur-3xl"
      />
      <div
        class="pointer-events-none absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-orange-500/15 blur-3xl"
      />

      <div class="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div class="lg:col-span-7 space-y-5">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
            <Sparkles class="w-3.5 h-3.5" />
            {{ t('开源 · 永久免费 · 无广告 · 无需注册', 'Open Source · Free Forever · Local-Only') }}
          </div>

          <h1 class="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.14]">
            FurKit · {{ t('毛毛工具箱', 'Furry Toolbox') }}
          </h1>

          <p class="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl">
            {{
              t(
                '为 Furry 兽圈打造的本地优先开源小工具集合。所有图片均在你的浏览器本地完成处理，保护兽设与原片隐私。首推「毛选片 FurSelect」，一键打通兽聚拍毛、带编号水印发选片、QQ 回复智能解析与同名 RAW 原片找回。',
                'A local-first open-source toolbox crafted for the furry community. Every image stays strictly in your browser. Starting with FurSelect — streamlined fursuit photo proofing, smart reply parsing, and JPG+RAW original recovery.',
              )
            }}
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              class="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm sm:text-base shadow-lg shadow-amber-500/20 transition cursor-pointer"
              @click="emit('openFurSelect')"
            >
              <Camera class="w-5 h-5" />
              {{ t('立即使用 · 毛选片 FurSelect', 'Launch FurSelect Now') }}
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>

          <div class="grid grid-cols-3 gap-3 pt-3 max-w-lg text-xs text-zinc-400">
            <div class="flex items-center gap-1.5">
              <Lock class="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{{ t('照片绝不上传', 'Zero Uploads') }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <Zap class="w-4 h-4 text-amber-400 shrink-0" />
              <span>{{ t('支持 NEF/ARW/CR3', 'NEF/ARW/CR3 RAW') }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <Heart class="w-4 h-4 text-rose-400 shrink-0" />
              <span>{{ t('MIT 开源共建', 'MIT Open Source') }}</span>
            </div>
          </div>
        </div>

        <!-- Featured FurSelect Quick Highlight Card -->
        <div class="lg:col-span-5">
          <div class="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between">
              <span class="inline-flex items-center gap-2 text-sm font-bold text-white">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                🐾 {{ t('已上线 · 毛选片 FurSelect', 'Live Now · FurSelect') }}
              </span>
              <span class="text-[11px] font-mono text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md">
                v0.3
              </span>
            </div>

            <ul class="space-y-2.5 text-xs sm:text-sm text-zinc-300">
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{{ t('✨ 本地视觉识别按不同毛毛自动分组：自动分析毛头/身躯配色与纹理，拖动精细度滑块毫秒级预览，支持跨时段「找同只毛」', '✨ Local visual auto-grouping by fursuit: head/body fur color & pattern clustering, instant sensitivity slider & Find Similar Fursuit') }}</span>
              </li>
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{{ t('专治「找不到毛毛社媒账号」：一键生成带 A/B/C 编号的兽聚捞毛寻人拼图、各平台配文与本地毛毛通讯录', 'Solve missing handles: auto-generate Find-This-Fursuiter collages, social captions & local contact book') }}</span>
              </li>
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{{ t('Lightroom Classic 无缝联动：导出 .XMP 毛毛关键词与星标侧车、一键复制 LR 筛选串或按毛分目录挑片脚本', 'Lightroom Classic sync: export .XMP keyword/star sidecars, LR Library filter strings & grouped copy scripts') }}</span>
              </li>
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{{ t('支持 JPG+RAW 配对、纯 RAW 内嵌预览提取、水印联系表、QQ 中文回复解析与返图署名卡片', 'JPG+RAW pairing, embedded RAW previews, watermarked contact sheets, QQ reply parser & credits') }}</span>
              </li>
            </ul>

            <button
              type="button"
              class="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-amber-300 text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              @click="emit('openFurSelect')"
            >
              {{ t('进入毛选片工作台（含演示毛片）', 'Open FurSelect Workspace (Includes Demo)') }}
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Roadmap & Toolbox Modules -->
    <section class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-xl sm:text-2xl font-extrabold text-stone-900">
            {{ t('FurKit 工具箱生态路线图', 'FurKit Toolbox Roadmap') }}
          </h2>
          <p class="text-sm text-stone-600 mt-1">
            {{
              t(
                '模块化 Vue 3 + TypeScript 架构，先打磨最常用的毛选片，再逐步生长为完整兽圈工具箱，欢迎在 GitHub 一起提 PR！',
                'Modular Vue 3 + TypeScript architecture designed for community templates and tools via GitHub PRs.',
              )
            }}
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <!-- Active Tool Card -->
        <button
          type="button"
          class="group text-left rounded-2xl bg-white border-2 border-amber-400 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between cursor-pointer"
          @click="emit('openFurSelect')"
        >
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <div class="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                <Camera class="w-5 h-5" />
              </div>
              <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                {{ t('立即可用', 'Ready') }}
              </span>
            </div>
            <div>
              <h3 class="text-base font-extrabold text-stone-900 group-hover:text-amber-700 transition">
                {{ t('毛选片 · FurSelect', 'FurSelect · Proofing') }}
              </h3>
              <p class="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                {{
                  t(
                    '兽聚毛摄选片返图全流程：JPG+RAW 配对、RAW 内嵌预览提取、水印联系表、中文回复解析、一键挑原片与署名卡片。',
                    'End-to-end fursuit photo proofing: JPG+RAW pairing, embedded RAW previews, watermarked sheets, reply parser & delivery credits.',
                  )
                }}
              </p>
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-bold text-amber-700">
            <span>{{ t('打开工具', 'Open Tool') }}</span>
            <ArrowRight class="w-4 h-4 group-hover:translate-x-1 transition" />
          </div>
        </button>

        <!-- Upcoming Roadmap Tool Cards -->
        <div
          v-for="tool in upcomingTools"
          :key="tool.id"
          class="rounded-2xl bg-white/80 border border-stone-200 p-5 flex flex-col justify-between"
        >
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <div class="w-11 h-11 rounded-xl border flex items-center justify-center" :class="tool.color">
                <component :is="tool.icon" class="w-5 h-5" />
              </div>
              <span class="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-stone-100 text-stone-600">
                {{ t(tool.stageZh, tool.stageEn) }}
              </span>
            </div>
            <div>
              <h3 class="text-base font-bold text-stone-900">
                {{ t(tool.titleZh, tool.titleEn) }}
                <span class="ml-1 font-mono text-xs font-medium text-stone-400">{{ tool.code }}</span>
              </h3>
              <p class="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                {{ t(tool.descZh, tool.descEn) }}
              </p>
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-stone-100 text-[11px] text-stone-400 font-medium">
            {{ t('欢迎在 GitHub Discussions / PR 一起共建模板与功能', 'Contributions & templates welcome on GitHub') }}
          </div>
        </div>
      </div>
    </section>
  </main>
</template>
