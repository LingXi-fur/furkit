<script setup lang="ts">
import { computed, watch, onUnmounted, ref } from 'vue'
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Merge,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserSearch,
} from 'lucide-vue-next'
import {
  buildFindPostCaption,
  collectFindPosterItems,
  renderFindFursuiterPoster,
  type FindPostPlatform,
  type RenderedFindPoster,
} from '../core/findPosterRenderer'
import { permissionFor } from '../core/deliveryTracker'
import { resolveGroupCoverPhoto } from '../core/grouping'
import type { FurSelectStore } from '../composables/useFurSelect'
import type { FursuiterGroup, FursuiterStatus, SocialPlatform } from '../types'
import { useLocale } from '../../../i18n'

const props = defineProps<{
  store: FurSelectStore
}>()

const emit = defineEmits<{
  goToStep: [step: 1 | 2 | 3 | 4]
}>()

const { t } = useLocale()

const statusFilter = ref<'all' | FursuiterStatus>('all')
const posterScope = ref<'finding-only' | 'all-groups'>('finding-only')
const captionPlatform = ref<FindPostPlatform>('xhs-weibo')
const renderedPoster = ref<RenderedFindPoster | null>(null)
const isRenderingPoster = ref(false)
const copiedKey = ref('')
const showDirectoryModal = ref(false)
const activeDirectoryTargetGroupId = ref<string | null>(null)
const directoryQuery = ref('')
const directoryFileInputRef = ref<HTMLInputElement | null>(null)
const directoryNotice = ref('')
const mergingGroupId = ref<string | null>(null)

function handleExportDirectory() {
  const json = props.store.exportDirectoryJson()
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `FurKit_毛毛通讯录_${props.store.savedDirectory.value.length}位.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function handleImportDirectory(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const added = props.store.importDirectoryJson(await file.text())
    directoryNotice.value = t(`成功导入 ${added} 条毛毛通讯录记录！`, `Imported ${added} profile(s)!`)
  } catch (err) {
    directoryNotice.value = err instanceof Error ? err.message : t('导入失败', 'Import failed')
  }
  input.value = ''
}

const STATUS_OPTIONS: Array<{ value: FursuiterStatus; zh: string; en: string; badgeClass: string }> = [
  { value: 'finding', zh: '🔍 待捞毛（找账号）', en: '🔍 Finding', badgeClass: 'bg-amber-100 text-amber-900 border-amber-300' },
  { value: 'selecting', zh: '💬 已联系 / 选片中', en: '💬 Selecting', badgeClass: 'bg-sky-100 text-sky-900 border-sky-300' },
  { value: 'editing', zh: '🎨 LR 修图中', en: '🎨 Editing', badgeClass: 'bg-violet-100 text-violet-900 border-violet-300' },
  { value: 'delivered', zh: '✅ 已返图', en: '✅ Delivered', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
]

const PLATFORMS: Array<{ value: SocialPlatform; label: string }> = [
  { value: 'xhs', label: '小红书' },
  { value: 'bilibili', label: 'B站' },
  { value: 'qq', label: 'QQ' },
  { value: 'weibo', label: '微博' },
  { value: 'douyin', label: '抖音' },
  { value: 'twitter', label: 'X / Twitter' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'other', label: '其他' },
]

const filteredGroups = computed(() => {
  if (statusFilter.value === 'all') return props.store.groups.value
  return props.store.groups.value.filter((g) => g.status === statusFilter.value)
})

const posterPhotos = computed(() => {
  const lookup = new Map(props.store.groups.value.map(g => [g.id, g]))
  return props.store.photos.value.filter(p =>
    (p.previewUrl || p.demoUrl) && permissionFor(p, lookup) === 'public',
  )
})

const posterGroups = computed(() => {
  const base =
    posterScope.value === 'finding-only'
      ? props.store.groups.value.filter((g) => g.status === 'finding')
      : props.store.groups.value
  const ok = new Set(posterPhotos.value.flatMap(p => p.groupIds))
  return base.filter(g => ok.has(g.id)).map(g => ({
    ...g, notes: props.store.findPosterOptions.showNotes ? g.notes : '',
  }))
})

const posterItems = computed(() =>
  collectFindPosterItems(
    posterGroups.value,
    posterPhotos.value,
    props.store.findPosterOptions.badgeStyle,
  ),
)

const findCaptionText = computed(() =>
  buildFindPostCaption(posterItems.value, {
    eventName: props.store.creditInfo.eventName || props.store.findPosterOptions.title.replace(/^🐾\s*/, ''),
    photographerHandle:
      props.store.findPosterOptions.photographerHandle || props.store.creditInfo.photographer,
    contactHint: props.store.findPosterOptions.contactHint,
    platform: captionPlatform.value,
  }),
)

const statusCounts = computed(() => {
  const map: Record<FursuiterStatus, number> = {
    finding: 0,
    selecting: 0,
    editing: 0,
    delivered: 0,
  }
  for (const g of props.store.groups.value) {
    map[g.status]++
  }
  return map
})

const filteredDirectory = computed(() => {
  const q = directoryQuery.value.trim().toLowerCase()
  if (!q) return props.store.savedDirectory.value
  return props.store.savedDirectory.value.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.characterName.toLowerCase().includes(q) ||
      p.maker.toLowerCase().includes(q) ||
      p.contacts.some((c) => c.handle.toLowerCase().includes(q)),
  )
})

function getCoverSrc(group: FursuiterGroup): string | undefined {
  const photo = resolveGroupCoverPhoto(group, props.store.photos.value)
  return photo?.previewUrl || photo?.demoUrl
}

function getGroupPhotos(groupId: string) {
  return props.store.photos.value.filter((p) => p.groupIds.includes(groupId))
}

function cycleCoverPhoto(group: FursuiterGroup) {
  const list = getGroupPhotos(group.id)
  if (list.length <= 1) return
  const curIdx = list.findIndex((p) => p.id === (group.coverPhotoId || list[0].id))
  const next = list[(curIdx + 1) % list.length]
  props.store.setGroupCoverPhoto(group.id, next.id)
}

async function downloadCoverForReverseSearch(group: FursuiterGroup) {
  const photo = resolveGroupCoverPhoto(group, props.store.photos.value)
  if (!photo) return
  const src = photo.previewUrl || photo.demoUrl
  if (!src) return
  const resp = await fetch(src)
  const blob = await resp.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `识图_${group.name}_${photo.stem}.jpg`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function addContact(group: FursuiterGroup) {
  group.contacts.push({ platform: 'xhs', handle: '', url: '' })
  // Automatically advance from "finding" once a contact is being added
  if (group.status === 'finding') {
    group.status = 'selecting'
  }
}

function removeContact(group: FursuiterGroup, idx: number) {
  group.contacts.splice(idx, 1)
}

function openDirectoryPickerFor(groupId: string) {
  activeDirectoryTargetGroupId.value = groupId
  directoryQuery.value = ''
  showDirectoryModal.value = true
}

function handleSaveToDirectory(group: FursuiterGroup) {
  props.store.saveGroupToDirectory(group)
  copiedKey.value = `saved-${group.id}`
  setTimeout(() => {
    if (copiedKey.value === `saved-${group.id}`) copiedKey.value = ''
  }, 1800)
}

async function handleRenderPoster() {
  if (posterGroups.value.length === 0) return
  isRenderingPoster.value = true
  try {
    if (renderedPoster.value?.dataUrl.startsWith('blob:')) {
      URL.revokeObjectURL(renderedPoster.value.dataUrl)
    }
    const revision = posterRevision
    const poster = await renderFindFursuiterPoster(
      posterGroups.value,
      posterPhotos.value,
      { ...props.store.findPosterOptions },
    )
    if (revision === posterRevision) renderedPoster.value = poster
    else if (poster) URL.revokeObjectURL(poster.dataUrl)
  } finally {
    isRenderingPoster.value = false
  }
}

function downloadPoster() {
  if (!renderedPoster.value) return
  const a = document.createElement('a')
  a.href = renderedPoster.value.dataUrl
  a.download = renderedPoster.value.filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

async function copyPosterImage() {
  if (!renderedPoster.value) return
  try {
    if (navigator.clipboard && 'ClipboardItem' in window) {
      const bitmap = await createImageBitmap(renderedPoster.value.blob)
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
      bitmap.close()
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      )
      if (pngBlob) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })])
        copiedKey.value = 'poster-img'
        setTimeout(() => {
          if (copiedKey.value === 'poster-img') copiedKey.value = ''
        }, 2000)
      }
    }
  } catch {
    // Fallback to download
  }
}

async function copyText(text: string, key: string) {
  await navigator.clipboard.writeText(text)
  copiedKey.value = key
  setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = ''
  }, 1800)
}

function jumpToGroupStep(groupId: string, step: 3 | 4) {
  props.store.setActiveGroup(groupId)
  emit('goToStep', step)
}

let posterRevision = 0
function discardPoster() {
  posterRevision++
  if (renderedPoster.value) URL.revokeObjectURL(renderedPoster.value.dataUrl)
  renderedPoster.value = null
}
watch([posterGroups, props.store.findPosterOptions], discardPoster, { deep: true })
onUnmounted(discardPoster)
</script>

<template>
  <div class="space-y-6">
    <!-- Empty Groups Prompt -->
    <div
      v-if="store.groups.value.length === 0"
      class="rounded-2xl bg-white border border-dashed border-stone-300 p-10 text-center space-y-3"
    >
      <UserSearch class="w-10 h-10 mx-auto text-amber-500" />
      <h2 class="text-lg font-bold text-stone-900">
        {{ t('还没有建立毛毛分组', 'No Fursuiter Groups Yet') }}
      </h2>
      <p class="text-sm text-stone-600 max-w-lg mx-auto">
        {{
          t(
            '先在第 1 步用「按时间间隔自动预分组」或「Shift+点击连选」把照片分给不同毛毛，这里就能自动帮你追踪谁没找到账号，并一键生成兽聚捞毛寻人拼图！',
            'Group your shots in Step 1 (or auto-cluster by shooting time), then manage social contacts and generate Find-This-Fursuiter collages here.',
          )
        }}
      </p>
      <div class="flex justify-center gap-3 pt-2">
        <button
          type="button"
          class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
          @click="emit('goToStep', 1)"
        >
          {{ t('返回第 1 步分组', 'Back to Step 1') }}
        </button>
        <button
          type="button"
          class="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-sm font-semibold cursor-pointer"
          @click="store.createGroup()"
        >
          + {{ t('手动新建毛毛档案', 'Create Empty Group') }}
        </button>
      </div>
    </div>

    <template v-else>
      <!-- Top Status Filter & Quick Reverse Image Search Bar -->
      <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer"
              :class="statusFilter === 'all' ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'"
              @click="statusFilter = 'all'"
            >
              {{ t(`全部毛毛 (${store.groups.value.length})`, `All (${store.groups.value.length})`) }}
            </button>
            <button
              v-for="st in STATUS_OPTIONS"
              :key="st.value"
              type="button"
              class="px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer"
              :class="statusFilter === st.value ? st.badgeClass : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'"
              @click="statusFilter = st.value"
            >
              {{ t(st.zh, st.en) }} ({{ statusCounts[st.value] }})
            </button>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
              @click="
                () => {
                  activeDirectoryTargetGroupId = null
                  showDirectoryModal = true
                }
              "
            >
              <UserCheck class="w-3.5 h-3.5 text-amber-600" />
              {{ t(`毛毛通讯录 (${store.savedDirectory.value.length})`, `Directory (${store.savedDirectory.value.length})`) }}
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              @click="emit('goToStep', 4)"
            >
              {{ t('去 LR 导出与返图', 'LR Export & Credits') }}
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- Reverse-Image & Con Tag Quick Search Shortcuts -->
        <div class="pt-2.5 border-t border-stone-100 flex flex-wrap items-center gap-2 text-xs text-stone-600">
          <span class="inline-flex items-center gap-1 font-semibold text-stone-700">
            <Search class="w-3.5 h-3.5 text-amber-600" />
            {{ t('常用寻毛 / 以图搜毛入口：', 'Reverse Search & Find Tools:') }}
          </span>
          <a
            href="https://graph.baidu.com/"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-950 font-medium transition"
          >
            百度识图 <ExternalLink class="w-3 h-3" />
          </a>
          <a
            href="https://lens.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-950 font-medium transition"
          >
            Google Lens <ExternalLink class="w-3 h-3" />
          </a>
          <a
            href="https://yandex.com/images/"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-950 font-medium transition"
          >
            Yandex 搜图 <ExternalLink class="w-3 h-3" />
          </a>
          <a
            :href="`https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent((store.creditInfo.eventName || '极兽聚') + ' 捞毛')}`"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 font-medium transition"
          >
            小红书搜捞毛/返图 <ExternalLink class="w-3 h-3" />
          </a>
          <a
            :href="`https://search.bilibili.com/all?keyword=${encodeURIComponent((store.creditInfo.eventName || '极兽聚') + ' 返图')}`"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 font-medium transition"
          >
            B站搜兽聚返图 <ExternalLink class="w-3 h-3" />
          </a>
          <a
            :href="`https://s.weibo.com/weibo?q=${encodeURIComponent((store.creditInfo.eventName || '极兽聚') + ' 返图')}`"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-800 font-medium transition"
          >
            微博搜返图广场 <ExternalLink class="w-3 h-3" />
          </a>
          <a
            href="https://www.furtrack.com/"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-800 font-medium transition"
          >
            FurTrack 国际兽装库 <ExternalLink class="w-3 h-3" />
          </a>
        </div>
      </div>

      <!-- Fursuiter Contact & Delivery Cards Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          v-for="group in filteredGroups"
          :key="group.id"
          class="rounded-2xl bg-white border border-stone-200 p-4 shadow-xs flex flex-col gap-3.5"
        >
          <div class="flex gap-3.5">
            <!-- Representative Cover Photo -->
            <div class="w-24 sm:w-28 shrink-0 space-y-1.5">
              <div
                class="aspect-square rounded-xl bg-zinc-900 overflow-hidden relative border-2"
                :style="{ borderColor: group.color }"
              >
                <img
                  v-if="getCoverSrc(group)"
                  :src="getCoverSrc(group)"
                  :alt="group.name"
                  class="w-full h-full object-contain"
                />
                <div v-else class="w-full h-full flex items-center justify-center text-zinc-500 text-xs">
                  {{ t('无图', 'Empty') }}
                </div>
                <span class="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-zinc-950/80 text-white font-mono text-[10px] font-bold">
                  {{ store.groupPhotoCounts.value[group.id] ?? 0 }}张
                </span>
              </div>

              <div class="flex gap-1">
                <button
                  v-if="getGroupPhotos(group.id).length > 1"
                  type="button"
                  class="flex-1 py-1 rounded-md bg-stone-100 hover:bg-stone-200 text-[10px] font-semibold text-stone-700 cursor-pointer"
                  :title="t('切换捞毛封面图', 'Switch cover photo')"
                  @click="cycleCoverPhoto(group)"
                >
                  {{ t('换封面', 'Cover') }}
                </button>
                <button
                  type="button"
                  class="flex-1 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-[10px] font-semibold text-amber-900 cursor-pointer"
                  :title="t('下载单张封面用于识图找毛', 'Download cover for reverse image search')"
                  @click="downloadCoverForReverseSearch(group)"
                >
                  {{ t('存图识毛', 'Save') }}
                </button>
              </div>
            </div>

            <!-- Main Editable Fields -->
            <div class="flex-1 min-w-0 space-y-2">
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full shrink-0" :style="{ backgroundColor: group.color }" />
                <input
                  v-model="group.name"
                  type="text"
                  :placeholder="t('毛毛名称 / 临时备注名', 'Fursuiter name')"
                  class="flex-1 min-w-0 font-bold text-sm text-stone-900 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-500 focus:outline-none py-0.5"
                />
                <select
                  v-model="group.status"
                  class="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-bold text-stone-800 focus:outline-none"
                >
                  <option v-for="st in STATUS_OPTIONS" :key="st.value" :value="st.value">
                    {{ t(st.zh, st.en) }}
                  </option>
                </select>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <input
                  v-model="group.characterName"
                  type="text"
                  :placeholder="t('设子名（可选）', 'Fursona name')"
                  class="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs focus:border-amber-500 focus:bg-white focus:outline-none"
                />
                <input
                  v-model="group.maker"
                  type="text"
                  :placeholder="t('装师/工作室（可选）', 'Fursuit maker')"
                  class="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs focus:border-amber-500 focus:bg-white focus:outline-none"
                />
              </div>

              <label class="text-xs flex items-center flex-wrap gap-2">
                {{ group.fieldCode || '' }} {{ t('发布意愿', 'Posting') }}
                <select v-model="group.permission" class="rounded-lg bg-stone-100 px-2 py-2 border">
                  <option value="ask">{{ t('待确认', 'Ask first') }}</option>
                  <option value="private">{{ t('仅私发', 'Private') }}</option>
                  <option value="public">{{ t('已同意公开', 'Public OK') }}</option>
                </select>
              </label>

              <input
                v-model="group.notes"
                type="text"
                :placeholder="t('特征备注，默认不对外展示', 'Identifying notes for Find poster (e.g. blue scarf, atrium)')"
                class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs focus:border-amber-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <!-- Social Contacts List -->
          <div class="space-y-1.5 pt-2 border-t border-stone-100">
            <div class="flex items-center justify-between text-[11px]">
              <span class="font-semibold text-stone-600">
                {{ t('社媒账号 / 联系方式', 'Social Handles & Contacts') }}
              </span>
              <div class="flex items-center gap-2">
                <button
                  v-if="store.savedDirectory.value.length > 0"
                  type="button"
                  class="text-amber-700 hover:underline font-semibold cursor-pointer"
                  @click="openDirectoryPickerFor(group.id)"
                >
                  {{ t('从通讯录填入', 'Fill from Directory') }}
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-0.5 text-stone-700 hover:text-amber-700 font-semibold cursor-pointer"
                  @click="addContact(group)"
                >
                  <Plus class="w-3 h-3" />
                  {{ t('加账号', 'Add') }}
                </button>
              </div>
            </div>

            <div
              v-for="(contact, idx) in group.contacts"
              :key="idx"
              class="flex items-center gap-1.5"
            >
              <select
                v-model="contact.platform"
                class="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-medium text-stone-700"
              >
                <option v-for="pl in PLATFORMS" :key="pl.value" :value="pl.value">
                  {{ pl.label }}
                </option>
              </select>
              <input
                v-model="contact.handle"
                type="text"
                :placeholder="t('账号ID / QQ号 / 昵称', 'Handle / ID')"
                class="flex-1 min-w-0 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs focus:border-amber-500 focus:bg-white focus:outline-none"
              />
              <input
                v-model="contact.url"
                type="url"
                :placeholder="t('主页链接（可选）', 'Profile URL')"
                class="hidden sm:block w-36 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs focus:border-amber-500 focus:bg-white focus:outline-none"
              />
              <a
                v-if="contact.url"
                :href="contact.url"
                target="_blank"
                rel="noopener noreferrer"
                class="p-1 text-amber-700 hover:text-amber-900"
                title="打开主页"
              >
                <ExternalLink class="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                class="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                @click="removeContact(group, idx)"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>

            <p v-if="group.contacts.length === 0" class="text-[11px] text-amber-700/90 italic">
              {{ t('暂未登记账号 — 将自动列入下方「兽聚捞毛寻人拼图」', 'No social handle yet — included in the Find-Fursuiter collage below') }}
            </p>
          </div>

          <!-- Card Footer Actions -->
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-xs">
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold cursor-pointer"
                @click="handleSaveToDirectory(group)"
              >
                <BookmarkCheck v-if="copiedKey === `saved-${group.id}`" class="w-3.5 h-3.5 text-emerald-600" />
                <BookmarkPlus v-else class="w-3.5 h-3.5" />
                {{ copiedKey === `saved-${group.id}` ? t('已存通讯录', 'Saved!') : t('存通讯录', 'Save') }}
              </button>

              <!-- Merge into another group -->
              <template v-if="store.groups.value.length > 1">
                <button
                  v-if="mergingGroupId !== group.id"
                  type="button"
                  class="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
                  :title="t('若同一毛毛拆成了两组，点此合并', 'Merge into another group')"
                  @click="mergingGroupId = group.id"
                >
                  <Merge class="w-3.5 h-3.5" />
                  {{ t('合并', 'Merge') }}
                </button>
                <select
                  v-else
                  class="rounded-lg border border-amber-400 bg-amber-50 px-2 py-1 text-xs"
                  @change="
                    (e) => {
                      const val = (e.target as HTMLSelectElement).value
                      if (val) store.mergeGroupInto(group.id, val)
                      mergingGroupId = null
                    }
                  "
                >
                  <option value="">{{ t('合并到...', 'Merge into...') }}</option>
                  <option
                    v-for="other in store.groups.value.filter((x) => x.id !== group.id)"
                    :key="other.id"
                    :value="other.id"
                  >
                    {{ other.name }}
                  </option>
                </select>
              </template>

              <button
                type="button"
                class="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                :title="t('删除分组（不会删照片）', 'Delete group')"
                @click="store.deleteGroup(group.id)"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>

            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-white font-semibold cursor-pointer"
                @click="jumpToGroupStep(group.id, 3)"
              >
                {{ t('给TA选片', 'Proof') }}
              </button>
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                @click="jumpToGroupStep(group.id, 4)"
              >
                {{ t('LR导出/返图', 'Deliver') }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Find-This-Fursuiter Collage Generator ("兽聚捞毛寻人拼图工坊") -->
      <div class="rounded-2xl bg-white border-2 border-amber-300/80 p-5 sm:p-6 shadow-xs space-y-5">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full mb-1.5">
              <Sparkles class="w-3.5 h-3.5" />
              {{ t('专治找不到社媒账号', 'Find Missing Fursuiters Fast') }}
            </div>
            <h3 class="text-lg sm:text-xl font-extrabold text-stone-900">
              {{ t('🐾 一键生成「兽聚捞毛寻人拼图」与平台配文', '🐾 Find-This-Fursuiter Collage & Social Post Builder') }}
            </h3>
            <p class="text-xs sm:text-sm text-stone-500 mt-0.5">
              {{
                t(
                  '仅使用所有已标记者都同意公开的照片。请先核对画面中的其他人，确认后再发。',
                  'Only photos with public permission from everyone tagged are used. Check for untagged people before posting.',
                )
              }}
            </p>
          </div>

          <div class="flex items-center gap-2">
            <select
              v-model="posterScope"
              class="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-800"
            >
              <option value="finding-only">
                {{ t(`仅「待捞毛」(${statusCounts.finding} 位)`, `Finding Only (${statusCounts.finding})`) }}
              </option>
              <option value="all-groups">
                {{ t(`全部毛毛分组 (${store.groups.value.length} 位)`, `All Groups (${store.groups.value.length})`) }}
              </option>
            </select>

            <button
              type="button"
              :disabled="isRenderingPoster || posterGroups.length === 0"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
              @click="handleRenderPoster"
            >
              <Loader2 v-if="isRenderingPoster" class="w-4 h-4 animate-spin" />
              <RefreshCw v-else class="w-4 h-4" />
              {{ t(`生成捞毛拼图 (${posterGroups.length} 位)`, `Render Collage (${posterGroups.length})`) }}
            </button>
          </div>
        </div>

        <!-- Poster Controls -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label class="block">
            <span class="block text-stone-500 font-medium mb-1">{{ t('拼图主标题', 'Poster Title') }}</span>
            <input
              v-model="store.findPosterOptions.title"
              type="text"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            />
          </label>
          <label class="block">
            <span class="block text-stone-500 font-medium mb-1">{{ t('摄影署名', 'Photographer') }}</span>
            <input
              v-model="store.findPosterOptions.photographerHandle"
              type="text"
              :placeholder="t('例：@星野毛摄', '@YourHandle')"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            />
          </label>
          <label class="block">
            <span class="block text-stone-500 font-medium mb-1">{{ t('领图联系方式提示', 'How to Claim') }}</span>
            <input
              v-model="store.findPosterOptions.contactHint"
              type="text"
              class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
            />
          </label>
          <div class="grid grid-cols-2 gap-2">
            <label class="block">
              <span class="block text-stone-500 font-medium mb-1">{{ t('编号样式', 'Badges') }}</span>
              <select
                v-model="store.findPosterOptions.badgeStyle"
                class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5 text-sm"
              >
                <option value="letters">A / B / C</option>
                <option value="numbers">01 / 02 / 03</option>
              </select>
            </label>
            <label class="block">
              <span class="block text-stone-500 font-medium mb-1">{{ t('每行列数', 'Columns') }}</span>
              <select
                v-model.number="store.findPosterOptions.columns"
                class="w-full rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5 text-sm"
              >
                <option :value="2">2 列</option>
                <option :value="3">3 列</option>
                <option :value="4">4 列</option>
              </select>
            </label>
          </div>
        </div>

        <label class="flex items-center gap-2 text-xs">
          <input type="checkbox" v-model="store.findPosterOptions.showNotes" />
          {{ t('在公开拼图及文案中附带特征备注（请先检查隐私）', 'Include identifying notes on the poster and caption. Check for private details first.') }}
        </label>

        <!-- Output: Poster Image + Ready-to-Post Caption Side by Side -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <!-- Rendered Poster -->
          <div class="lg:col-span-7 space-y-3">
            <div v-if="renderedPoster" class="rounded-xl overflow-hidden border border-stone-200 bg-zinc-900/5">
              <div class="px-3.5 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-2 text-xs">
                <span class="font-semibold text-stone-700">
                  {{ renderedPoster.width }} × {{ renderedPoster.height }}px · {{ renderedPoster.items.length }} 位毛毛
                </span>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
                    @click="copyPosterImage"
                  >
                    <Check v-if="copiedKey === 'poster-img'" class="w-3.5 h-3.5 text-emerald-600" />
                    <Copy v-else class="w-3.5 h-3.5" />
                    {{ copiedKey === 'poster-img' ? t('已复制图片!', 'Copied!') : t('复制图片', 'Copy Image') }}
                  </button>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                    @click="downloadPoster"
                  >
                    <Download class="w-3.5 h-3.5" />
                    {{ t('下载拼图 JPG', 'Download JPG') }}
                  </button>
                </div>
              </div>
              <div class="p-3">
                <img
                  :src="renderedPoster.dataUrl"
                  :alt="renderedPoster.filename"
                  class="w-full rounded-lg shadow-sm"
                />
              </div>
            </div>

            <div
              v-else
              class="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-10 text-center space-y-2 text-xs text-stone-500"
            >
              <ImageIcon class="w-8 h-8 mx-auto text-stone-400" />
              <p>{{ t('点击上方「生成捞毛拼图」即可一键合成高清寻人长图', 'Click "Render Collage" above to build your Find-Fursuiter poster') }}</p>
            </div>
          </div>

          <!-- Auto-generated Platform Find Caption -->
          <div class="lg:col-span-5 rounded-xl bg-zinc-900 text-zinc-100 p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap gap-1">
                <button
                  v-for="pl in [
                    { id: 'xhs-weibo', label: '小红书/微博' },
                    { id: 'qq-group', label: 'QQ返图群' },
                    { id: 'bilibili', label: 'B站动态' },
                    { id: 'en-global', label: 'English' },
                  ] as const"
                  :key="pl.id"
                  type="button"
                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer"
                  :class="captionPlatform === pl.id ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'"
                  @click="captionPlatform = pl.id"
                >
                  {{ pl.label }}
                </button>
              </div>

              <button
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white text-zinc-950 text-xs font-bold cursor-pointer"
                @click="copyText(findCaptionText, 'find-caption')"
              >
                <Check v-if="copiedKey === 'find-caption'" class="w-3.5 h-3.5 text-emerald-600" />
                <Copy v-else class="w-3.5 h-3.5" />
                {{ copiedKey === 'find-caption' ? t('已复制文案', 'Copied') : t('复制捞毛文案', 'Copy Caption') }}
              </button>
            </div>

            <pre class="rounded-lg bg-zinc-950 border border-zinc-800 p-3.5 text-xs text-zinc-100 whitespace-pre-wrap leading-relaxed font-sans max-h-72 overflow-y-auto fur-scroll">{{ findCaptionText }}</pre>
          </div>
        </div>
      </div>
    </template>

    <!-- Local Fursuiter Directory Modal (毛毛通讯录) -->
    <Teleport to="body">
      <div
        v-if="showDirectoryModal"
        class="fixed inset-0 z-50 bg-zinc-950/70 backdrop-blur-xs flex items-center justify-center p-4"
        @click.self="showDirectoryModal = false"
      >
        <div class="w-full max-w-xl rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
            <div>
              <h3 class="font-bold text-stone-900">
                📚 {{ t('本地毛毛社媒通讯录', 'Local Fursuiter Contact Directory') }}
              </h3>
              <p class="text-xs text-stone-500">
                {{ t('仅保存在当前浏览器本地，下次兽聚再拍到同一位毛毛可一键填入账号与装师', 'Stored locally in your browser for quick reuse at future cons') }}
              </p>
            </div>
            <button
              type="button"
              class="text-xs font-semibold text-stone-500 hover:text-stone-900 cursor-pointer"
              @click="showDirectoryModal = false"
            >
              {{ t('关闭', 'Close') }}
            </button>
          </div>

          <div class="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
            <input
              ref="directoryFileInputRef"
              type="file"
              accept=".json"
              class="hidden"
              @change="handleImportDirectory"
            />
            <div class="flex flex-wrap items-center gap-2">
              <input
                v-model="directoryQuery"
                type="text"
                :placeholder="t('搜索毛毛名 / 设子 / 装师 / 社媒账号...', 'Search fursuiter, maker, or handle...')"
                class="flex-1 min-w-[180px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                class="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
                v-if="!store.isDemoMode.value"
                @click="handleExportDirectory"
              >
                {{ t('备份导出', 'Export') }}
              </button>
              <button
                type="button"
                class="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
                v-if="!store.isDemoMode.value"
                @click="directoryFileInputRef?.click()"
              >
                {{ t('导入备份', 'Import') }}
              </button>
            </div>
            <p v-if="store.isDemoMode.value" class="text-xs font-semibold text-amber-800">{{ t('临时演示通讯录 · 退出后恢复原通讯录', 'Temporary directory. Exit to return to your contacts.') }}</p>
            <p v-if="directoryNotice" class="text-xs font-semibold text-emerald-700">{{ directoryNotice }}</p>

            <div
              v-if="filteredDirectory.length === 0"
              class="py-8 text-center text-xs text-stone-500"
            >
              {{ t('通讯录里还没有记录。在毛毛卡片点击「存通讯录」即可自动沉淀！', 'No saved fursuiters yet. Click "Save" on any fursuiter card.') }}
            </div>

            <div
              v-for="profile in filteredDirectory"
              :key="profile.id"
              class="rounded-xl border border-stone-200 p-3 flex items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="text-sm font-bold text-stone-900 truncate">
                  {{ profile.name }}
                  <span v-if="profile.characterName" class="font-normal text-stone-500">（{{ profile.characterName }}）</span>
                </p>
                <p v-if="profile.maker" class="text-xs text-stone-500">装师：{{ profile.maker }}</p>
                <div class="flex flex-wrap gap-1 mt-1">
                  <span
                    v-for="(c, i) in profile.contacts"
                    :key="i"
                    class="px-2 py-0.5 rounded bg-amber-50 text-amber-900 text-[11px] font-medium"
                  >
                    {{ c.platform }}: {{ c.handle }}
                  </span>
                </div>
              </div>

              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  v-if="activeDirectoryTargetGroupId"
                  type="button"
                  class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                  @click="
                    () => {
                      store.applyProfileToGroup(profile.id, activeDirectoryTargetGroupId!)
                      showDirectoryModal = false
                    }
                  "
                >
                  {{ t('一键填入', 'Apply') }}
                </button>
                <button
                  type="button"
                  class="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                  @click="store.removeProfileFromDirectory(profile.id)"
                >
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
