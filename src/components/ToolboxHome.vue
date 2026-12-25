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
import type { AppView } from './AppHeader.vue'
import { useLocale } from '../i18n'

const emit = defineEmits<{
  navigate: [view: AppView]
}>()

const { t } = useLocale()

const liveTools: Array<{
  id: AppView
  code: string
  icon: typeof Camera
  iconClass: string
  borderClass: string
  titleZh: string
  titleEn: string
  descZh: string
  descEn: string
  highlight?: boolean
}> = [
  {
    id: 'furselect',
    code: 'FurSelect v0.4',
    icon: Camera,
    iconClass: 'bg-amber-500 text-white',
    borderClass: 'border-2 border-amber-400 shadow-sm',
    titleZh: '毛选片 · FurSelect',
    titleEn: 'FurSelect · Proofing & Delivery',
    descZh:
      '几百张混拍按毛毛自动视觉分组、EXIF 真实时间读取、JPG+RAW 配对与内嵌预览、兽聚捞毛寻人拼图、批量全展选片表 ZIP、Lightroom .XMP 关键词星标与返图署名。',
    descEn:
      'Auto visual fursuit grouping, EXIF capture timestamps, JPG+RAW pairing, Find-Fursuiter collages, batch proof sheets, Lightroom .XMP sidecars & delivery credits.',
    highlight: true,
  },
  {
    id: 'pawtalk',
    code: 'PawTalk',
    icon: MessageSquareText,
    iconClass: 'bg-sky-600 text-white',
    borderClass: 'border border-stone-200 hover:border-sky-400',
    titleZh: '毛爪大字板 · PawTalk',
    titleEn: 'PawTalk · Fursuit Billboard',
    descZh:
      '专为戴兽爪操作设计的离线超大按钮交流板：可合影、请勿摸头、太热要休息，支持中/英/日切换、语音播报、自定义短语与全屏电子兽名牌。',
    descEn:
      'Paw-friendly offline fullscreen message buttons with CN/EN/JP toggle, speech synthesis, custom phrases, and digital con interaction badge.',
  },
  {
    id: 'furavatar',
    code: 'FurAvatar',
    icon: Crop,
    iconClass: 'bg-emerald-600 text-white',
    borderClass: 'border border-stone-200 hover:border-emerald-400',
    titleZh: '护耳头像裁剪器 · FurAvatar',
    titleEn: 'FurAvatar · Ear-Safe Cropper',
    descZh:
      '同时预览 QQ/B站正圆、微信圆角与挂件安全圈；缩小自动启用「同图虚化无缝补边」，再也不用担心把高耳朵和龙角切掉，一键导出 1024px 高清图。',
    descEn:
      'Preview circle, squircle & frame-safe rings at once with automatic blurred backdrop padding when zooming out to save tall ears and horns.',
  },
  {
    id: 'furpack',
    code: 'FurPack',
    icon: Backpack,
    iconClass: 'bg-orange-600 text-white',
    borderClass: 'border border-stone-200 hover:border-orange-400',
    titleZh: '出毛行李检查器 · FurPack',
    titleEn: 'FurPack · Con Packing List',
    descZh:
      '按全装/半装/一日展/跨城过夜/毛摄包/毛保包自动生成打勾清单，出发前检查毛爪、风扇、排梳、消毒喷雾与电池，支持自定义与文字导出。',
    descEn:
      'Smart packing checklists for fullsuit/partial, overnight cons, photography & handler kits with saved progress and text export.',
  },
]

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
    id: 'furprint',
    code: 'FurPrint',
    icon: Gift,
    color: 'bg-violet-50 text-violet-700 border-violet-200/70',
    titleZh: '兽聚无料制作工坊',
    titleEn: 'Con Freebie Print Studio',
    descZh: '圆形徽章、兽名牌、贴纸 A4 自动拼版，自带出血线与裁切线 PDF 导出，免 PS 排版。',
    descEn: 'Auto-impose badges, name tags & stickers onto A4 PDFs with bleed & crop marks.',
    stageZh: '欢迎 PR 共建',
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
            {{ t('开源 · 永久免费 · 无广告 · 4 大工具已上线', 'Open Source · Free Forever · 4 Live Tools') }}
          </div>

          <h1 class="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.14]">
            FurKit · {{ t('毛毛工具箱', 'Furry Toolbox') }}
          </h1>

          <p class="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl">
            {{
              t(
                '为 Furry 兽圈打造的本地优先开源工具集合：所有图片、RAW 原片与个人记录仅保存在你的浏览器本地，绝不上传任何服务器。已上线毛选片（自动视觉分毛 + 捞毛拼图 + Lightroom 联动）、毛爪大字板、护耳头像裁剪与出毛清单！',
                'A local-first open-source toolbox crafted for the furry community. Zero uploads — everything runs strictly in your browser. Includes FurSelect, PawTalk, FurAvatar, and FurPack.',
              )
            }}
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              class="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm sm:text-base shadow-lg shadow-amber-500/20 transition cursor-pointer"
              @click="emit('navigate', 'furselect')"
            >
              <Camera class="w-5 h-5" />
              {{ t('立即使用 · 毛选片 FurSelect', 'Launch FurSelect Now') }}
              <ArrowRight class="w-4 h-4" />
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-sm transition cursor-pointer"
              @click="emit('navigate', 'pawtalk')"
            >
              🐺 {{ t('打开毛爪大字板', 'Open PawTalk') }}
            </button>
          </div>

          <div class="grid grid-cols-3 gap-3 pt-3 max-w-lg text-xs text-zinc-400">
            <div class="flex items-center gap-1.5">
              <Lock class="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{{ t('100% 本地零上传', 'Zero Uploads') }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <Zap class="w-4 h-4 text-amber-400 shrink-0" />
              <span>{{ t('支持手机主屏离线', 'Mobile & Offline') }}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <Heart class="w-4 h-4 text-rose-400 shrink-0" />
              <span>{{ t('MIT 开源共建', 'MIT Open Source') }}</span>
            </div>
          </div>
        </div>

        <!-- Featured FurSelect v0.4 Highlight Card -->
        <div class="lg:col-span-5">
          <div class="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between">
              <span class="inline-flex items-center gap-2 text-sm font-bold text-white">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                🐾 {{ t('王牌工具 · 毛选片 FurSelect', 'Flagship · FurSelect') }}
              </span>
              <span class="text-[11px] font-mono text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md">
                v0.4
              </span>
            </div>

            <ul class="space-y-2.5 text-xs sm:text-sm text-zinc-300">
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{{ t('✨ 4 分区本地视觉自动按毛毛分组（耳冠/面部/领饰/服装）+ EXIF 真实快门时间 + 一键「找同只毛」', '✨ 4-zone local visual auto-grouping (ears/face/collar/body) + EXIF shutter timestamps + Find Similar') }}</span>
              </li>
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{{ t('专治找不到社媒账号：一键生成带 A/B/C 编号的兽聚捞毛寻人拼图、平台配文与可备份毛毛通讯录', 'Find missing fursuiters: A/B/C collage posters, social captions & exportable local contact book') }}</span>
              </li>
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{{ t('Lightroom Classic 无缝联动：导出 .XMP 毛毛关键词与星标侧车、一键批量导出全展各毛选片表 ZIP', 'Lightroom Classic sync: .XMP keyword/star sidecars & batch contact-sheet ZIP for all fursuiters') }}</span>
              </li>
              <li class="flex items-start gap-2.5">
                <CheckCircle2 class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{{ t('支持 JPG+RAW 自动配对、纯 RAW 内嵌预览提取、QQ 中文回复解析与返图署名卡片', 'JPG+RAW pairing, embedded RAW previews, QQ reply parser & delivery credit cards') }}</span>
              </li>
            </ul>

            <button
              type="button"
              class="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-amber-300 text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              @click="emit('navigate', 'furselect')"
            >
              {{ t('进入毛选片工作台（含多毛演示样例）', 'Open FurSelect Workspace (Includes Demo)') }}
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- All Tools Grid -->
    <section class="space-y-5">
      <div>
        <h2 class="text-xl sm:text-2xl font-extrabold text-stone-900">
          {{ t('FurKit 工具箱 · 打开即用', 'FurKit Tools · Ready to Use') }}
        </h2>
        <p class="text-sm text-stone-600 mt-1">
          {{
            t(
              '目前 4 款高频实用工具全部上线可用，手机可「添加到主屏幕」离线使用；后续工具欢迎在 GitHub 一起共建！',
              '4 practical tools live now — add to your phone home screen for offline con use. PRs welcome on GitHub!',
            )
          }}
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <!-- Live Tool Cards -->
        <button
          v-for="tool in liveTools"
          :key="tool.id"
          type="button"
          class="group text-left rounded-2xl bg-white p-5 hover:shadow-md transition flex flex-col justify-between cursor-pointer"
          :class="tool.borderClass"
          @click="emit('navigate', tool.id)"
        >
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <div class="w-11 h-11 rounded-xl flex items-center justify-center shadow-xs" :class="tool.iconClass">
                <component :is="tool.icon" class="w-5 h-5" />
              </div>
              <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                {{ t('立即可用', 'Ready') }}
              </span>
            </div>
            <div>
              <h3 class="text-base font-extrabold text-stone-900 group-hover:text-amber-700 transition">
                {{ t(tool.titleZh, tool.titleEn) }}
              </h3>
              <p class="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                {{ t(tool.descZh, tool.descEn) }}
              </p>
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-bold text-amber-700">
            <span>{{ t('立即打开', 'Open Tool') }}</span>
            <ArrowRight class="w-4 h-4 group-hover:translate-x-1 transition" />
          </div>
        </button>

        <!-- Upcoming Roadmap Tool Cards -->
        <div
          v-for="tool in upcomingTools"
          :key="tool.id"
          class="rounded-2xl bg-white/75 border border-stone-200 p-5 flex flex-col justify-between"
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
