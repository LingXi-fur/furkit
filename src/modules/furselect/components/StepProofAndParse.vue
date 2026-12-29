<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Grid2x2,
  ListChecks,
  Sparkles,
  Users,
  ZoomIn,
} from 'lucide-vue-next'
import StepPreviewExport from './StepPreviewExport.vue'
import { isManual, recipients } from '../core/proofing'
import { DEMO_SAMPLE_REPLY_EN, DEMO_SAMPLE_REPLY_ZH } from '../demoData'
import type { FurSelectStore } from '../composables/useFurSelect'
import type { PhotoItem } from '../types'
import { useLocale } from '../../../i18n'
import { fieldLabel } from '../core/fieldRoster'

const props = defineProps<{
  store: FurSelectStore
}>()

const emit = defineEmits<{
  openLightbox: [photo: PhotoItem]
  goToStep: [step: 1 | 2 | 3 | 4]
}>()

const { t, isZh } = useLocale()
const subTab = ref<'sheet' | 'parse'>('sheet')
const filterView = ref<'all' | 'selected' | 'unselected'>('all')

const filteredScopedPhotos = computed(() => {
  const list = props.store.scopedPhotos.value
  if (filterView.value === 'selected') return list.filter((p) => p.selected)
  if (filterView.value === 'unselected') return list.filter((p) => !p.selected)
  return list
})

function handleUseDemoReply() {
  const sample = isZh.value ? DEMO_SAMPLE_REPLY_ZH : DEMO_SAMPLE_REPLY_EN
  props.store.replyInput.value = sample
}

function requestRenumber() {
  if (window.confirm(t('重新编号后，旧选片表的回复可能指向其他照片。请先收齐回复或重新发图。确认重新编号？', 'Old replies may point to different photos. Renumber and resend the proof sheet?'))) {
    props.store.resetNumbers()
  }
}
</script>

<template>
  <div class="space-y-5">
    <!-- Fursuiter Scope Selector Bar -->
    <div class="rounded-2xl bg-white border border-stone-200 p-4 shadow-xs space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 mr-1">
            <Users class="w-4 h-4 text-amber-600" />
            {{ t('当前选片对象：', 'Proofing Scope:') }}
          </span>

          <button
            type="button"
            class="px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer"
            :class="store.activeGroupId.value === 'all' ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'"
            @click="store.setActiveGroup('all')"
          >
            {{ t(`全部 (${store.photos.value.length})`, `All (${store.photos.value.length})`) }}
          </button>

          <button
            v-for="g in store.groups.value"
            :key="g.id"
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer"
            :class="store.activeGroupId.value === g.id ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-800 border-stone-200 hover:border-stone-400'"
            @click="store.setActiveGroup(g.id)"
          >
            <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: g.color }" />
            {{ fieldLabel(g) }} ({{ store.groupPhotoCounts.value[g.id] ?? 0 }})
          </button>
        </div>

        <label
          v-if="store.activeGroup.value && !store.activeProof.value"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 cursor-pointer"
        >
          <input
            v-model="store.useGroupLocalNumbering.value"
            type="checkbox"
            class="rounded accent-amber-600"
            @change="store.revokeRenderedPages()"
          />
          {{ t('该毛毛独立从 01 编号', 'Number 01..N per fursuiter') }}
        </label>
      </div>

      <div class="flex flex-wrap items-center gap-2 rounded-xl bg-stone-50 p-3 text-xs leading-relaxed text-stone-700">
        <strong>{{ t(`去重后 ${store.selectedCount.value} 张待修 · 按人返图 ${store.requestedCopies.value} 份`, `${store.selectedCount.value} unique edits · ${store.requestedCopies.value} requested copies`) }}</strong>
        <span v-if="!store.activeGroup.value">{{ t('这里显示所有人的并集，勾选只改摄影师自选。请先点上方名字再录入个人回复。', 'This view combines all picks. Edits here only affect personal picks. Choose a name for individual replies.') }}</span>
        <span v-if="store.activeProof.value" class="text-emerald-800">{{ t('编号已锁定，重排不会串号', 'Issued numbers are locked across sorts') }}</span>
        <span v-if="store.newPhotoCount.value" class="text-amber-800">{{ t(`另有 ${store.newPhotoCount.value} 张新照片。重新生成选片图后才纳入回复解析。`, `Regenerate the sheet to include ${store.newPhotoCount.value} new frames in replies.`) }}</span>
        <button v-if="store.activeProof.value" type="button" class="ml-auto underline underline-offset-4 cursor-pointer" @click="requestRenumber">{{ t('重新编号', 'Renumber') }}</button>
      </div>

      <!-- Sub-tabs: Generate Proof Sheet vs Parse Reply -->
      <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
        <div class="inline-flex rounded-xl bg-stone-100 p-1 gap-1">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer"
            :class="subTab === 'sheet' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'"
            @click="subTab = 'sheet'"
          >
            <Grid2x2 class="w-4 h-4" />
            {{ t('① 生成编号选片图', '1. Proof Contact Sheets') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer"
            :class="subTab === 'parse' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'"
            @click="subTab = 'parse'"
          >
            <ListChecks class="w-4 h-4" />
            {{ t(`② 粘贴回复打勾 (${store.scopedSelectedCount.value})`, `2. Parse Reply (${store.scopedSelectedCount.value})`) }}
          </button>
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
          @click="emit('goToStep', 4)"
        >
          {{ t('下一步：Lightroom 导出与署名', 'Next: Lightroom Export & Credits') }}
          <ArrowRight class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- Sub-tab 1: Contact Sheets -->
    <StepPreviewExport
      v-if="subTab === 'sheet'"
      :store="store"
      @next-step="subTab = 'parse'"
    />

    <!-- Sub-tab 2: Paste QQ Reply & Fine-tune Selections -->
    <div v-else class="space-y-5">
      <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold text-stone-900">
              {{
                store.activeGroup.value
                  ? t(`粘贴「${fieldLabel(store.activeGroup.value)}」的 QQ / 微信选片回复`, `Paste Reply from "${fieldLabel(store.activeGroup.value)}"`)
                  : t('粘贴毛毛的 QQ / 微信选片回复', 'Paste Fursuiter Selection Reply')
              }}
            </h2>
            <p class="text-xs sm:text-sm text-stone-500 mt-0.5">
              {{
                t(
                  '整段粘贴聊天记录即可，自动过滤时间与「共X张」，支持范围（12-15 / 12到15）、中文序号（第一张）、反选排除（除了3、14全都要）及原文件名。',
                  'Paste raw chat logs directly. Automatically strips timestamps & totals, supports ranges, exclusions, select-all, and original filenames.',
                )
              }}
            </p>
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold transition cursor-pointer"
            @click="handleUseDemoReply"
          >
            <Sparkles class="w-3.5 h-3.5 text-amber-600" />
            {{ t('填入示例 QQ 回复试试', 'Try Sample Reply') }}
          </button>
        </div>

        <textarea
          v-model="store.replyInput.value"
          rows="4"
          :placeholder="
            t(
              '示例：01、03-05，04号不要，谢谢老师！\n或直接从 QQ 整段复制粘贴进来...',
              'Example: 01, 03-05, except 04 please...',
            )
          "
          class="w-full rounded-xl border border-stone-300 bg-stone-50 px-4 py-3 text-sm text-stone-900 focus:border-amber-500 focus:bg-white focus:outline-none leading-relaxed"
          maxlength="8000"
          :aria-label="t('选片回复', 'Selection reply')"
        />

        <div
          v-if="store.lastParseResult.value"
          class="rounded-xl bg-stone-50 border border-stone-200/80 p-3.5 space-y-2 text-xs"
        >
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1 font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
              <CheckCircle2 class="w-3.5 h-3.5" />
              {{ t(`已识别选中 ${store.lastParseResult.value.selected.length} 张`, `Matched ${store.lastParseResult.value.selected.length} photo(s)`) }}
            </span>
            <span
              v-if="store.lastParseResult.value.excluded.length > 0"
              class="px-2.5 py-1 rounded-full font-semibold bg-rose-100 text-rose-800"
            >
              {{ t(`已自动排除：${store.lastParseResult.value.excluded.join('、')}`, `Excluded: ${store.lastParseResult.value.excluded.join(', ')}`) }}
            </span>
          </div>
          <div class="max-h-36 overflow-y-auto space-y-1" aria-live="polite">
            <p class="text-stone-600">{{ t('预览文件名，确认后才修改勾选。追加只会增加照片。', 'Check filenames before confirming. Add keeps earlier picks.') }}</p>
            <p v-for="p in store.replyMatches.value.slice(0, 50)" :key="p.id" class="break-all font-mono text-stone-800">
              <b class="text-emerald-800">{{ p.code }}</b> · {{ p.directory ? p.directory + '/' : '' }}{{ p.jpgName || p.rawNames[0] || p.stem }}
            </p>
            <p v-if="store.replyMatches.value.length > 50">{{ t('只预览前 50 张', 'Showing first 50') }}</p>
          </div>
          <div
            v-for="(warn, idx) in store.lastParseResult.value.warnings"
            :key="idx"
            class="flex items-center gap-1.5 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5"
          >
            <AlertTriangle class="w-3.5 h-3.5 shrink-0" />
            <span>{{ warn }}</span>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="px-4 py-3 font-bold bg-emerald-700 text-white rounded-xl cursor-pointer disabled:opacity-40"
              :disabled="!store.replyMatches.value.length" @click="store.applyParsedReply()">
              {{ store.activeGroup.value ? t('确认本组选择', 'Confirm picks') : t('确认摄影师自选', 'Confirm personal picks') }}
            </button>
            <button type="button" class="px-4 py-3 font-bold rounded-xl border border-stone-300 cursor-pointer disabled:opacity-40"
              :disabled="!store.replyMatches.value.length" @click="store.applyParsedReply('add')">{{ t('追加到已选', 'Add to picks') }}</button>
          </div>
        </div>
        <div v-if="store.undoLast.value" class="flex gap-3 text-xs items-center text-emerald-800" role="status">
          {{ t('已保存这次回选', 'Picks saved') }}
          <button type="button" class="font-bold underline underline-offset-4 cursor-pointer" @click="store.undoReply()">{{ t('撤销本次确认', 'Undo confirmation') }}</button>
        </div>
      </div>

      <!-- Selection Review Grid -->
      <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="inline-flex rounded-lg bg-stone-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              class="px-3 py-1.5 rounded-md cursor-pointer"
              :class="filterView === 'all' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
              @click="filterView = 'all'"
            >
              {{ t(`当前范围 (${store.scopedPhotos.value.length})`, `Scope (${store.scopedPhotos.value.length})`) }}
            </button>
            <button
              type="button"
              class="px-3 py-1.5 rounded-md cursor-pointer"
              :class="filterView === 'selected' ? 'bg-emerald-600 text-white shadow-xs' : 'text-stone-600'"
              @click="filterView = 'selected'"
            >
              {{ t(`已选 (${store.scopedSelectedCount.value})`, `Selected (${store.scopedSelectedCount.value})`) }}
            </button>
            <button
              type="button"
              class="px-3 py-1.5 rounded-md cursor-pointer"
              :class="filterView === 'unselected' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
              @click="filterView = 'unselected'"
            >
              {{ t(`未选 (${store.scopedPhotos.value.length - store.scopedSelectedCount.value})`, `Unselected (${store.scopedPhotos.value.length - store.scopedSelectedCount.value})`) }}
            </button>
          </div>

          <div class="flex items-center gap-2 text-xs">
            <button
              type="button"
              class="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-stone-700 font-medium cursor-pointer"
              @click="store.selectAllPhotos(true)"
            >
              {{ t('本组全选', 'Select All') }}
            </button>
            <button
              type="button"
              class="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-stone-700 font-medium cursor-pointer"
              @click="store.invertSelection()"
            >
              {{ t('反选', 'Invert') }}
            </button>
            <button
              type="button"
              class="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-stone-700 font-medium cursor-pointer"
              @click="store.selectAllPhotos(false)"
            >
              {{ store.activeGroup.value ? t('清空本组', 'Clear group') : t('清空自选', 'Clear own picks') }}
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <div
            v-for="photo in filteredScopedPhotos"
            :key="photo.id"
            class="group relative rounded-xl overflow-hidden border-2 transition cursor-pointer"
            tabindex="0" role="checkbox" :aria-checked="store.activeGroup.value ? photo.selected : isManual(photo)"
            @keydown.space.self.prevent="store.togglePhotoSelection(photo.id)"
            :class="
              photo.selected
                ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/30'
                : 'border-stone-200 bg-white opacity-75 hover:opacity-100'
            "
            @click="store.togglePhotoSelection(photo.id)"
          >
            <div class="aspect-[4/3] bg-zinc-900 relative flex items-center justify-center overflow-hidden">
              <img
                v-if="photo.previewUrl || photo.demoUrl"
                :src="photo.previewUrl || photo.demoUrl"
                :alt="photo.stem"
                loading="lazy"
                class="w-full h-full object-contain"
              />
              <span
                class="absolute top-2 left-2 px-2 py-0.5 rounded-md font-mono font-extrabold text-xs shadow"
                :class="photo.selected ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-zinc-950'"
              >
                {{ photo.code }}
              </span>
              <span
                class="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center border transition"
                :class="photo.selected ? 'bg-emerald-500 border-emerald-400 text-white shadow' : 'bg-zinc-950/60 border-white/60 text-transparent'"
              >
                <Check class="w-3.5 h-3.5" />
              </span>
              <button
                type="button"
                class="absolute bottom-2 right-2 p-2 rounded-lg bg-zinc-950/75 text-white cursor-pointer"
                :aria-label="t('放大预览', 'Zoom')"
                @click.stop="emit('openLightbox', photo)"
              >
                <ZoomIn class="w-3.5 h-3.5" />
              </button>
            </div>
            <div class="px-2.5 py-2 bg-white flex items-center justify-between gap-1">
              <span class="text-xs font-mono text-stone-700 truncate">{{ photo.stem }}</span>
              <span v-if="!store.activeGroup.value && photo.selected" class="text-[10px] font-bold text-emerald-800 shrink-0">
                {{ isManual(photo) ? t('自选 ', 'Me ') : '' }}{{ recipients(photo).length ? t(recipients(photo).length + ' 人', recipients(photo).length + '×') : '' }}
              </span>
              <span
                v-if="photo.rawFormats.length"
                class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 shrink-0"
              >
                {{ photo.rawFormats[0] }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
