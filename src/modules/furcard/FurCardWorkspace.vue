<script setup lang="ts">
import {
  Check,
  Contact,
  Copy,
  CreditCard,
  Download,
  FileJson,
  ImagePlus,
  Loader2,
  QrCode,
  RotateCcw,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-vue-next'
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { useLocale } from '../../i18n'
import {
  BOUNDARY_PRESETS,
  buildFurCardCreditSnippet,
  buildSafeCardFilename,
  CARD_THEMES,
  createDefaultFurCardProfile,
  DEMO_AVATAR_URL,
  LAYOUT_DIMENSIONS,
  parseFurCardJson,
  serializeFurCardJson,
  SOCIAL_PLATFORMS,
  type BoundaryLevel,
  type FurCardLayout,
  type FurCardProfile,
  type FurCardTheme,
} from './core/cardLogic'
import { canvasToPngBlob, renderFurCardCanvas } from './core/cardRenderer'

const STORAGE_KEY = 'furkit:furcard:profile:v1'

const { t, isZh } = useLocale()

function loadInitialProfile(): FurCardProfile {
  if (typeof window === 'undefined') return createDefaultFurCardProfile()
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = parseFurCardJson(saved)
      if (parsed) return parsed
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return createDefaultFurCardProfile()
}

const initialProfile = loadInitialProfile()
const profile = reactive<FurCardProfile>({
  ...initialProfile,
  socials: { ...initialProfile.socials },
  selectedBoundaryIds: [...initialProfile.selectedBoundaryIds],
})

const avatarSrc = ref<string | null>(DEMO_AVATAR_URL)
const avatarIsObjectUrl = ref(false)
const avatarLabel = ref<string>('DSC_8012.jpg')

const qrSrc = ref<string | null>(null)
const qrIsObjectUrl = ref(false)
const qrLabel = ref<string>('')

const previewDataUrl = ref<string | null>(null)
const previewError = ref<string | null>(null)
const isRendering = ref(false)
const isExporting = ref(false)

const copiedSnippet = ref(false)
const backupMessage = ref<{ type: 'ok' | 'err'; text: string } | null>(null)

const avatarInputRef = ref<HTMLInputElement | null>(null)
const qrInputRef = ref<HTMLInputElement | null>(null)
const jsonInputRef = ref<HTMLInputElement | null>(null)

const themeList = computed(() =>
  (['neon-night', 'cream-studio', 'cyber-ice', 'sakura-plush'] as FurCardTheme[]).map(
    (id) => CARD_THEMES[id],
  ),
)

const activeDims = computed(() => LAYOUT_DIMENSIONS[profile.layout])

const creditSnippet = computed(() => buildFurCardCreditSnippet(profile, isZh.value))

const boundariesByLevel = computed(() => ({
  yes: BOUNDARY_PRESETS.filter((b) => b.level === 'yes'),
  ask: BOUNDARY_PRESETS.filter((b) => b.level === 'ask'),
  no: BOUNDARY_PRESETS.filter((b) => b.level === 'no'),
}))

const boundaryGroupMeta: Array<{
  level: BoundaryLevel
  zh: string
  en: string
  dotClass: string
  activeClass: string
  idleClass: string
}> = [
  {
    level: 'yes',
    zh: '欢迎互动',
    en: 'Welcome / OK',
    dotClass: 'bg-emerald-500',
    activeClass: 'border-emerald-500 bg-emerald-50 text-emerald-900 shadow-2xs',
    idleClass: 'border-stone-200 bg-white text-stone-600 hover:border-emerald-300',
  },
  {
    level: 'ask',
    zh: '请先询问',
    en: 'Please Ask First',
    dotClass: 'bg-amber-500',
    activeClass: 'border-amber-500 bg-amber-50 text-amber-900 shadow-2xs',
    idleClass: 'border-stone-200 bg-white text-stone-600 hover:border-amber-300',
  },
  {
    level: 'no',
    zh: '请勿触碰 / 避免',
    en: 'Do Not / Avoid',
    dotClass: 'bg-rose-500',
    activeClass: 'border-rose-500 bg-rose-50 text-rose-900 shadow-2xs',
    idleClass: 'border-stone-200 bg-white text-stone-600 hover:border-rose-300',
  },
]

function isBoundarySelected(id: string): boolean {
  return profile.selectedBoundaryIds.includes(id)
}

function toggleBoundary(id: string) {
  const idx = profile.selectedBoundaryIds.indexOf(id)
  if (idx >= 0) {
    profile.selectedBoundaryIds.splice(idx, 1)
  } else {
    profile.selectedBoundaryIds.push(id)
  }
}

function setLayout(layout: FurCardLayout) {
  profile.layout = layout
}

function setTheme(theme: FurCardTheme) {
  profile.theme = theme
}

function applyProfileObject(next: FurCardProfile) {
  profile.name = next.name
  profile.species = next.species
  profile.maker = next.maker
  profile.homeCon = next.homeCon
  profile.bio = next.bio
  profile.layout = next.layout
  profile.theme = next.theme
  profile.customBoundaryText = next.customBoundaryText
  profile.qrCaption = next.qrCaption
  profile.selectedBoundaryIds = [...next.selectedBoundaryIds]
  for (const meta of SOCIAL_PLATFORMS) {
    profile.socials[meta.id] = next.socials[meta.id] ?? ''
  }
}

function setAvatarObjectUrl(file: File) {
  if (avatarSrc.value && avatarIsObjectUrl.value) {
    URL.revokeObjectURL(avatarSrc.value)
  }
  avatarSrc.value = URL.createObjectURL(file)
  avatarIsObjectUrl.value = true
  avatarLabel.value = file.name
}

function loadDemoAvatar() {
  if (avatarSrc.value && avatarIsObjectUrl.value) {
    URL.revokeObjectURL(avatarSrc.value)
  }
  avatarSrc.value = DEMO_AVATAR_URL
  avatarIsObjectUrl.value = false
  avatarLabel.value = 'DSC_8012.jpg'
}

function clearAvatar() {
  if (avatarSrc.value && avatarIsObjectUrl.value) {
    URL.revokeObjectURL(avatarSrc.value)
  }
  avatarSrc.value = null
  avatarIsObjectUrl.value = false
  avatarLabel.value = ''
}

function onAvatarChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file && file.type.startsWith('image/')) {
    setAvatarObjectUrl(file)
  }
  input.value = ''
}

function setQrObjectUrl(file: File) {
  if (qrSrc.value && qrIsObjectUrl.value) {
    URL.revokeObjectURL(qrSrc.value)
  }
  qrSrc.value = URL.createObjectURL(file)
  qrIsObjectUrl.value = true
  qrLabel.value = file.name
}

function clearQr() {
  if (qrSrc.value && qrIsObjectUrl.value) {
    URL.revokeObjectURL(qrSrc.value)
  }
  qrSrc.value = null
  qrIsObjectUrl.value = false
  qrLabel.value = ''
}

function onQrChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file && file.type.startsWith('image/')) {
    setQrObjectUrl(file)
  }
  input.value = ''
}

function resetDemoProfile() {
  applyProfileObject(createDefaultFurCardProfile())
  loadDemoAvatar()
  showBackupMessage('ok', t('已恢复默认演示名片', 'Demo profile restored'))
}

let backupMsgTimer: ReturnType<typeof setTimeout> | null = null
function showBackupMessage(type: 'ok' | 'err', text: string) {
  backupMessage.value = { type, text }
  if (backupMsgTimer) clearTimeout(backupMsgTimer)
  backupMsgTimer = setTimeout(() => {
    backupMessage.value = null
  }, 3500)
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function exportProfileJson() {
  const jsonText = serializeFurCardJson(profile)
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' })
  const baseName = buildSafeCardFilename(profile.name, profile.layout).replace(/\.png$/i, '.json')
  triggerBlobDownload(blob, baseName)
  showBackupMessage('ok', t('配置 JSON 已导出到本地', 'Profile JSON exported'))
}

async function onJsonImportChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const raw = await file.text()
    const parsed = parseFurCardJson(raw)
    if (!parsed) {
      showBackupMessage(
        'err',
        t('JSON 格式无效，请确认是 FurCard 导出的备份文件', 'Invalid FurCard JSON backup file'),
      )
      return
    }
    applyProfileObject(parsed)
    showBackupMessage('ok', t('名片配置已成功恢复', 'Profile restored from JSON'))
  } catch {
    showBackupMessage('err', t('读取 JSON 文件失败', 'Failed to read JSON file'))
  }
}

let copyTimer: ReturnType<typeof setTimeout> | null = null
async function copyCreditSnippet() {
  const text = creditSnippet.value
  if (!text) return
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
    } else {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    copiedSnippet.value = true
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copiedSnippet.value = false
    }, 2200)
  } catch {
    // Fallback ignore if clipboard blocked
  }
}

async function downloadCardPng() {
  if (isExporting.value) return
  isExporting.value = true
  try {
    const canvas = await renderFurCardCanvas(profile, avatarSrc.value, qrSrc.value, isZh.value)
    const blob = await canvasToPngBlob(canvas)
    triggerBlobDownload(blob, buildSafeCardFilename(profile.name, profile.layout))
  } finally {
    isExporting.value = false
  }
}

let renderTicket = 0
let renderDebounceTimer: ReturnType<typeof setTimeout> | null = null
let saveDebounceTimer: ReturnType<typeof setTimeout> | null = null

async function refreshPreview() {
  const ticket = ++renderTicket
  isRendering.value = true
  previewError.value = null
  try {
    const canvas = await renderFurCardCanvas(profile, avatarSrc.value, qrSrc.value, isZh.value)
    if (ticket !== renderTicket) return
    previewDataUrl.value = canvas.toDataURL('image/png')
  } catch (err) {
    if (ticket !== renderTicket) return
    previewError.value = err instanceof Error ? err.message : 'Preview render failed'
  } finally {
    if (ticket === renderTicket) {
      isRendering.value = false
    }
  }
}

function schedulePreview() {
  if (renderDebounceTimer) clearTimeout(renderDebounceTimer)
  renderDebounceTimer = setTimeout(() => {
    void refreshPreview()
  }, 60)
}

function schedulePersist() {
  if (typeof window === 'undefined') return
  if (saveDebounceTimer) clearTimeout(saveDebounceTimer)
  saveDebounceTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeFurCardJson(profile))
    } catch {
      // Ignore quota errors
    }
  }, 240)
}

watch(
  () => [
    isZh.value,
    avatarSrc.value,
    qrSrc.value,
    profile.name,
    profile.species,
    profile.maker,
    profile.homeCon,
    profile.bio,
    profile.layout,
    profile.theme,
    profile.customBoundaryText,
    profile.qrCaption,
    ...profile.selectedBoundaryIds,
    ...SOCIAL_PLATFORMS.map((p) => profile.socials[p.id] ?? ''),
  ],
  () => {
    schedulePreview()
    schedulePersist()
  },
  { immediate: true },
)

onUnmounted(() => {
  if (renderDebounceTimer) clearTimeout(renderDebounceTimer)
  if (saveDebounceTimer) clearTimeout(saveDebounceTimer)
  if (copyTimer) clearTimeout(copyTimer)
  if (backupMsgTimer) clearTimeout(backupMsgTimer)
  if (avatarSrc.value && avatarIsObjectUrl.value) URL.revokeObjectURL(avatarSrc.value)
  if (qrSrc.value && qrIsObjectUrl.value) URL.revokeObjectURL(qrSrc.value)
})
</script>

<template>
  <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Top Header Banner -->
    <section class="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <span
            class="w-10 h-10 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center shadow-xs shrink-0"
          >
            <Contact class="w-5 h-5" />
          </span>
          <div class="space-y-1">
            <h1 class="text-xl sm:text-2xl font-extrabold text-stone-900">
              {{ t('毛毛电子名片 & 兽聚返图认领卡 · FurCard', 'Fursuiter ID & Return-Photo Card · FurCard') }}
            </h1>
            <p class="text-xs sm:text-sm text-stone-500">
              {{
                t(
                  '一键生成高清手机锁屏返图卡或横版兽聚 PVC 挂牌，标明互动边界、装师与社媒账号，并附赠评论区返图认领文案，全程浏览器本地渲染。',
                  'Generate crisp phone lockscreen photo-claim cards or landscape PVC con badges with interaction boundaries, maker credits & QR codes — 100% local.',
                )
              }}
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold transition cursor-pointer"
            @click="loadDemoAvatar"
          >
            <Sparkles class="w-3.5 h-3.5" />
            {{ t('加载演示毛片', 'Load Demo Photo') }}
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition cursor-pointer"
            @click="resetDemoProfile"
          >
            <RotateCcw class="w-3.5 h-3.5" />
            {{ t('恢复演示', 'Reset Demo') }}
          </button>
        </div>
      </div>
    </section>

    <!-- Main 2-Column Workspace -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left: Live Rendered Card Preview + Primary Actions + Claim Snippet -->
      <section class="lg:col-span-5 space-y-4 lg:sticky lg:top-6">
        <!-- Preview Stage -->
        <div class="rounded-3xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-extrabold text-stone-800">
              {{ t('实时高清预览', 'Live HD Preview') }}
            </span>
            <div class="flex items-center gap-2">
              <span
                class="font-mono text-[11px] px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200 text-stone-600"
              >
                {{ activeDims.width }}×{{ activeDims.height }} PNG
              </span>
              <Loader2 v-if="isRendering" class="w-3.5 h-3.5 animate-spin text-amber-600" />
            </div>
          </div>

          <div
            class="rounded-2xl bg-zinc-900/95 p-3 sm:p-4 flex items-center justify-center min-h-[340px] overflow-hidden"
          >
            <img
              v-if="previewDataUrl"
              :src="previewDataUrl"
              :alt="profile.name || 'FurCard preview'"
              class="w-auto object-contain rounded-xl shadow-2xl transition-all"
              :class="
                profile.layout === 'portrait-lockscreen'
                  ? 'max-h-[540px]'
                  : 'max-h-[360px] w-full'
              "
            />
            <div v-else-if="previewError" class="text-xs text-rose-400 py-10 text-center">
              {{ previewError }}
            </div>
            <div v-else class="py-16 text-zinc-400 flex items-center gap-2 text-xs">
              <Loader2 class="w-4 h-4 animate-spin" />
              {{ t('正在绘制电子名片...', 'Rendering card...') }}
            </div>
          </div>

          <!-- Primary Export CTA -->
          <div class="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              :disabled="isExporting"
              class="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs sm:text-sm font-extrabold shadow-xs transition cursor-pointer"
              @click="downloadCardPng"
            >
              <Loader2 v-if="isExporting" class="w-4 h-4 animate-spin" />
              <Download v-else class="w-4 h-4" />
              {{
                isExporting
                  ? t('正在导出高清 PNG...', 'Exporting PNG...')
                  : t('下载高清名片 PNG', 'Download HD Card PNG')
              }}
            </button>

            <button
              type="button"
              class="inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition cursor-pointer"
              @click="loadDemoAvatar"
            >
              <Sparkles class="w-4 h-4 text-amber-400" />
              {{ t('演示毛片', 'Demo Photo') }}
            </button>
          </div>
        </div>

        <!-- 1-Click Return-Photo Claim Text Card -->
        <div class="rounded-2xl bg-zinc-950 text-white p-4 sm:p-5 space-y-3 shadow-md">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-extrabold text-white">
                {{ t('兽聚返图认领文案', 'Return-Photo Claim Snippet') }}
              </h2>
              <p class="text-[11px] text-zinc-400">
                {{
                  t(
                    '一键复制，方便在 QQ 群 / 小红书 / B站返图评论区认领出镜毛毛',
                    '1-click copy for claiming con photos in comment sections & group chats',
                  )
                }}
              </p>
            </div>
          </div>

          <pre
            class="rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-xs text-zinc-200 whitespace-pre-wrap break-words font-sans leading-relaxed"
          >{{ creditSnippet || t('请先填写毛毛名或社媒联系方式...', 'Enter your name or socials to generate snippet...') }}</pre>

          <button
            type="button"
            :disabled="!creditSnippet"
            class="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-extrabold transition cursor-pointer disabled:opacity-40"
            :class="
              copiedSnippet
                ? 'bg-emerald-500 text-zinc-950'
                : 'bg-white hover:bg-amber-100 text-zinc-950'
            "
            @click="copyCreditSnippet"
          >
            <Check v-if="copiedSnippet" class="w-4 h-4" />
            <Copy v-else class="w-4 h-4" />
            {{
              copiedSnippet
                ? t('已复制到剪贴板！', 'Copied to Clipboard!')
                : t('复制返图认领文案', 'Copy Return-Photo Claim Text')
            }}
          </button>
        </div>
      </section>

      <!-- Right: Editor Controls -->
      <aside class="lg:col-span-7 space-y-4">
        <!-- 1. Layout & Theme -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
          <h2 class="text-sm font-extrabold text-stone-900">
            1. {{ t('版式与配色主题', 'Layout & Theme Style') }}
          </h2>

          <!-- Layout Toggle -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              class="flex items-start gap-3 p-3 rounded-xl border text-left transition cursor-pointer"
              :class="
                profile.layout === 'portrait-lockscreen'
                  ? 'border-amber-500 bg-amber-50/70 text-stone-900'
                  : 'border-stone-200 hover:border-stone-300 text-stone-700'
              "
              @click="setLayout('portrait-lockscreen')"
            >
              <span
                class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                :class="
                  profile.layout === 'portrait-lockscreen'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-stone-100 text-stone-500'
                "
              >
                <Smartphone class="w-4 h-4" />
              </span>
              <div>
                <p class="text-xs font-extrabold">
                  {{ t('竖版锁屏 / 返图认领卡', 'Portrait Lockscreen / Claim Card') }}
                </p>
                <p class="text-[11px] text-stone-500 mt-0.5">
                  1080×1520 · {{ t('手机锁屏展示、小红书/QQ 存图', 'Phone lockscreen & social card') }}
                </p>
              </div>
            </button>

            <button
              type="button"
              class="flex items-start gap-3 p-3 rounded-xl border text-left transition cursor-pointer"
              :class="
                profile.layout === 'landscape-badge'
                  ? 'border-amber-500 bg-amber-50/70 text-stone-900'
                  : 'border-stone-200 hover:border-stone-300 text-stone-700'
              "
              @click="setLayout('landscape-badge')"
            >
              <span
                class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                :class="
                  profile.layout === 'landscape-badge'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-stone-100 text-stone-500'
                "
              >
                <CreditCard class="w-4 h-4" />
              </span>
              <div>
                <p class="text-xs font-extrabold">
                  {{ t('横版兽聚 PVC 挂牌', 'Landscape PVC Con Badge') }}
                </p>
                <p class="text-[11px] text-stone-500 mt-0.5">
                  1200×750 · {{ t('挂绳卡套直出印刷、横向展示牌', 'Lanyard print ratio & ID badge') }}
                </p>
              </div>
            </button>
          </div>

          <!-- 4 Theme Swatches -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              v-for="th in themeList"
              :key="th.id"
              type="button"
              class="p-2.5 rounded-xl border text-left transition cursor-pointer space-y-2"
              :class="
                profile.theme === th.id
                  ? 'border-amber-500 bg-amber-50/60 ring-2 ring-amber-200/70'
                  : 'border-stone-200 hover:border-stone-300 bg-white'
              "
              @click="setTheme(th.id)"
            >
              <div class="flex items-center gap-1">
                <span
                  v-for="(hex, i) in th.swatch"
                  :key="i"
                  class="w-4 h-4 rounded-full border border-black/15"
                  :style="{ backgroundColor: hex }"
                />
              </div>
              <div>
                <p class="text-xs font-extrabold text-stone-900">{{ t(th.zh, th.en) }}</p>
                <p class="text-[10px] text-stone-500 leading-tight mt-0.5">
                  {{ t(th.descZh, th.descEn) }}
                </p>
              </div>
            </button>
          </div>
        </div>

        <!-- 2. Fursuit Portrait & Optional QR Code -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h2 class="text-sm font-extrabold text-stone-900">
            2. {{ t('毛毛照片 & 返图二维码', 'Fursuit Portrait & QR Code') }}
          </h2>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <!-- Avatar Uploader -->
            <div class="rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-stone-700">
                  {{ t('出镜头像 / 半身照', 'Fursuit Portrait') }}
                </span>
                <button
                  v-if="avatarSrc"
                  type="button"
                  class="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-rose-600 transition cursor-pointer"
                  @click="clearAvatar"
                >
                  <Trash2 class="w-3 h-3" />
                  {{ t('清除', 'Clear') }}
                </button>
              </div>

              <div class="flex items-center gap-3">
                <div
                  class="w-14 h-14 rounded-xl overflow-hidden border border-stone-200 bg-stone-200 flex items-center justify-center shrink-0"
                >
                  <img
                    v-if="avatarSrc"
                    :src="avatarSrc"
                    alt="Avatar thumbnail"
                    class="w-full h-full object-cover"
                  />
                  <ImagePlus v-else class="w-5 h-5 text-stone-400" />
                </div>
                <div class="min-w-0 flex-1 space-y-1.5">
                  <p class="text-[11px] text-stone-500 truncate">
                    {{
                      avatarSrc
                        ? avatarLabel
                        : t('未上传照片，将自动显示字母徽章', 'No photo (uses monogram badge)')
                    }}
                  </p>
                  <div class="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold transition cursor-pointer"
                      @click="avatarInputRef?.click()"
                    >
                      <Upload class="w-3 h-3" />
                      {{ t('上传照片', 'Upload') }}
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-bold transition cursor-pointer"
                      @click="loadDemoAvatar"
                    >
                      {{ t('演示图', 'Demo') }}
                    </button>
                  </div>
                </div>
              </div>
              <input
                ref="avatarInputRef"
                type="file"
                accept="image/*"
                class="hidden"
                @change="onAvatarChange"
              />
            </div>

            <!-- Optional QR Uploader -->
            <div class="rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-stone-700">
                  {{ t('个人二维码（可选）', 'QR Code (Optional)') }}
                </span>
                <button
                  v-if="qrSrc"
                  type="button"
                  class="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-rose-600 transition cursor-pointer"
                  @click="clearQr"
                >
                  <Trash2 class="w-3 h-3" />
                  {{ t('清除', 'Clear') }}
                </button>
              </div>

              <div class="flex items-center gap-3">
                <div
                  class="w-14 h-14 rounded-xl overflow-hidden border border-stone-200 bg-white flex items-center justify-center shrink-0 p-1"
                >
                  <img
                    v-if="qrSrc"
                    :src="qrSrc"
                    alt="QR thumbnail"
                    class="w-full h-full object-contain"
                  />
                  <QrCode v-else class="w-5 h-5 text-stone-400" />
                </div>
                <div class="min-w-0 flex-1 space-y-1.5">
                  <p class="text-[11px] text-stone-500 truncate">
                    {{
                      qrSrc
                        ? qrLabel
                        : t('自动加纯白留白底框，暗色名片也好扫', 'Auto white quiet-zone card')
                    }}
                  </p>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-stone-100 border border-stone-300 text-stone-800 text-[11px] font-bold transition cursor-pointer"
                    @click="qrInputRef?.click()"
                  >
                    <QrCode class="w-3 h-3" />
                    {{ qrSrc ? t('更换二维码', 'Replace QR') : t('上传二维码', 'Upload QR') }}
                  </button>
                </div>
              </div>

              <input
                v-model="profile.qrCaption"
                type="text"
                class="w-full px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 focus:border-amber-500 focus:outline-none text-[11px]"
                :placeholder="t('二维码下方说明，如：扫码加好友 / 投喂返图', 'QR caption, e.g. Scan for photos')"
              />
              <input
                ref="qrInputRef"
                type="file"
                accept="image/*"
                class="hidden"
                @change="onQrChange"
              />
            </div>
          </div>
        </div>

        <!-- 3. Basic Info -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h2 class="text-sm font-extrabold text-stone-900">
            3. {{ t('毛毛基本信息', 'Fursuiter Basic Info') }}
          </h2>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label class="space-y-1">
              <span class="font-bold text-stone-600">{{ t('毛毛名 / 圈名', 'Fursuiter Name') }}</span>
              <input
                v-model="profile.name"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
                :placeholder="t('例：白茶狐', 'e.g. Baicha Fox')"
              />
            </label>

            <label class="space-y-1">
              <span class="font-bold text-stone-600">{{ t('物种 / 设定', 'Species') }}</span>
              <input
                v-model="profile.species"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
                :placeholder="t('例：北极狐 / Arctic Fox', 'e.g. Arctic Fox')"
              />
            </label>

            <label class="space-y-1">
              <span class="font-bold text-stone-600">{{ t('装师 / 毛装工作室', 'Maker / Studio') }}</span>
              <input
                v-model="profile.maker"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
                :placeholder="t('例：雪境毛装工坊', 'e.g. Snowcraft Fursuits')"
              />
            </label>

            <label class="space-y-1">
              <span class="font-bold text-stone-600">{{ t('常驻兽聚 / 坐标', 'Home Con / City') }}</span>
              <input
                v-model="profile.homeCon"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
                :placeholder="t('例：极兽聚 · 上海', 'e.g. SFF · Shanghai')"
              />
            </label>

            <label class="sm:col-span-2 space-y-1">
              <span class="font-bold text-stone-600">{{ t('一句话简介 / 场内招呼', 'Short Bio / Con Note') }}</span>
              <textarea
                v-model="profile.bio"
                rows="2"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none resize-none"
                :placeholder="
                  t(
                    '例：爱拍返图也爱贴贴的雪地小狐狸，场内偶遇欢迎直接喊名字合照！',
                    'e.g. Friendly snow fox! Feel free to wave and ask for a photo.',
                  )
                "
              />
            </label>
          </div>
        </div>

        <!-- 4. Social Handles -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-extrabold text-stone-900">
              4. {{ t('社媒与返图联系账号', 'Social Handles & Photo Contacts') }}
            </h2>
            <span class="text-[11px] text-stone-400">
              {{ t('留空平台自动隐藏', 'Blank platforms are hidden') }}
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <label
              v-for="plat in SOCIAL_PLATFORMS"
              :key="plat.id"
              class="space-y-1"
            >
              <span class="inline-flex items-center gap-1.5 font-bold text-stone-600">
                <span
                  class="w-2 h-2 rounded-full"
                  :style="{ backgroundColor: plat.dotColor }"
                />
                {{ t(plat.zh, plat.en) }}
              </span>
              <input
                v-model="profile.socials[plat.id]"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
                :placeholder="t(plat.placeholderZh, plat.placeholderEn)"
              />
            </label>
          </div>
        </div>

        <!-- 5. Interaction Boundaries -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-sm font-extrabold text-stone-900">
              5. {{ t('兽聚互动边界标签', 'Con Interaction Boundaries') }}
            </h2>
            <span class="text-[11px] text-stone-500">
              {{
                t(
                  `已选 ${profile.selectedBoundaryIds.length} 项（点击切换）`,
                  `${profile.selectedBoundaryIds.length} selected (click to toggle)`,
                )
              }}
            </span>
          </div>

          <div class="space-y-3">
            <div v-for="group in boundaryGroupMeta" :key="group.level" class="space-y-1.5">
              <div class="flex items-center gap-1.5 text-[11px] font-bold text-stone-500">
                <span class="w-2 h-2 rounded-full" :class="group.dotClass" />
                <span>{{ t(group.zh, group.en) }}</span>
              </div>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="tag in boundariesByLevel[group.level]"
                  :key="tag.id"
                  type="button"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer"
                  :class="isBoundarySelected(tag.id) ? group.activeClass : group.idleClass"
                  @click="toggleBoundary(tag.id)"
                >
                  <span>{{ tag.emoji }}</span>
                  <span>{{ t(tag.zh, tag.en) }}</span>
                </button>
              </div>
            </div>
          </div>

          <label class="block space-y-1 text-xs pt-1 border-t border-stone-100">
            <span class="font-bold text-stone-600">
              {{ t('补充自定义提示（可选）', 'Custom Boundary Note (Optional)') }}
            </span>
            <input
              v-model="profile.customBoundaryText"
              type="text"
              class="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
              :placeholder="
                t('例：头套视野较小，打招呼请站在正前方挥手～', 'e.g. Limited vision — please wave from the front!')
              "
            />
          </label>
        </div>

        <!-- 6. Local Auto-Save & JSON Backup -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-extrabold text-stone-900">
                6. {{ t('本地自动保存 & JSON 备份', 'Local Auto-Save & JSON Backup') }}
              </h2>
              <p class="text-[11px] text-stone-500 mt-0.5">
                {{
                  t(
                    '所有文字与勾选会自动保存在当前浏览器，也可导出 JSON 方便多套毛装切换。',
                    'Edits auto-save in your browser; export JSON to switch between multiple fursuits.',
                  )
                }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition cursor-pointer"
              @click="exportProfileJson"
            >
              <FileJson class="w-3.5 h-3.5 text-amber-600" />
              {{ t('导出配置 JSON', 'Export JSON') }}
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition cursor-pointer"
              @click="jsonInputRef?.click()"
            >
              <Upload class="w-3.5 h-3.5 text-stone-600" />
              {{ t('导入 JSON 恢复', 'Import JSON') }}
            </button>
            <input
              ref="jsonInputRef"
              type="file"
              accept="application/json,.json"
              class="hidden"
              @change="onJsonImportChange"
            />

            <span
              v-if="backupMessage"
              class="text-xs font-semibold px-2.5 py-1 rounded-lg"
              :class="
                backupMessage.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              "
            >
              {{ backupMessage.text }}
            </span>
          </div>
        </div>
      </aside>
    </div>
  </main>
</template>
