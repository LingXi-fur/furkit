<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Check,
  Clock,
  Eye,
  Loader2,
  Merge,
  Scissors,
  Sparkles,
  Wand2,
  X,
} from 'lucide-vue-next'
import { autoClusterByTimeGap } from '../core/grouping'
import {
  buildSimilarityMatrix,
  clusterByVisualSimilarity,
  type FurVisualSignature,
} from '../core/visualFurClusterer'
import type { FurSelectStore } from '../composables/useFurSelect'
import type { PhotoItem } from '../types'
import { useLocale } from '../../../i18n'

const props = defineProps<{
  open: boolean
  store: FurSelectStore
}>()

const emit = defineEmits<{
  close: []
  applied: [count: number]
}>()

const { t, isZh } = useLocale()

type ClusterMode = 'visual-hybrid' | 'visual-only' | 'time-only'

const mode = ref<ClusterMode>('visual-hybrid')
const scope = ref<'ungrouped' | 'all'>('all')
const sensitivity = ref(52)
const timeGapMinutes = ref(3)

const isScanning = ref(false)
const cachedSignatures = ref<FurVisualSignature[]>([])
const similarityMatrix = ref<Float32Array | null>(null)

interface EditableCluster {
  uid: string
  name: string
  photoIds: string[]
  swatches: string[]
  cohesion: number
}

const previewClusters = ref<EditableCluster[]>([])
const selectedMergeUid = ref<string | null>(null)

const photoMap = computed(() => new Map(props.store.photos.value.map((p) => [p.id, p])))

const targetPhotos = computed<PhotoItem[]>(() => {
  if (scope.value === 'ungrouped') {
    return props.store.photos.value.filter((p) => p.groupIds.length === 0)
  }
  return props.store.photos.value
})

function recomputePreviewClusters() {
  selectedMergeUid.value = null

  if (mode.value === 'time-only') {
    const timeClusters = autoClusterByTimeGap(targetPhotos.value, timeGapMinutes.value)
    previewClusters.value = timeClusters.map((c, idx) => ({
      uid: `tc-${idx}`,
      name: t(`待认领毛毛 #${idx + 1}`, `Fursuiter #${idx + 1}`),
      photoIds: [...c.photoIds],
      swatches: [],
      cohesion: 1,
    }))
    return
  }

  if (!similarityMatrix.value || cachedSignatures.value.length === 0) {
    previewClusters.value = []
    return
  }

  const raw = clusterByVisualSimilarity(
    cachedSignatures.value,
    similarityMatrix.value,
    sensitivity.value,
  )

  previewClusters.value = raw.map((c, idx) => ({
    uid: `vc-${idx}-${c.photoIds[0] ?? idx}`,
    name: isZh.value ? c.suggestedNameZh : c.suggestedNameEn,
    photoIds: [...c.photoIds],
    swatches: c.swatches,
    cohesion: c.cohesion,
  }))
}

async function runVisualAnalysis() {
  if (targetPhotos.value.length === 0) {
    previewClusters.value = []
    return
  }

  if (mode.value === 'time-only') {
    recomputePreviewClusters()
    return
  }

  isScanning.value = true
  try {
    const sigs = await props.store.ensureVisualSignatures(targetPhotos.value)
    cachedSignatures.value = sigs
    similarityMatrix.value = buildSimilarityMatrix(sigs, {
      useTimePrior: mode.value === 'visual-hybrid',
      timeWindowMinutes: 2.5,
    })
    recomputePreviewClusters()
  } finally {
    isScanning.value = false
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      scope.value = props.store.ungroupedCount.value > 0 ? 'ungrouped' : 'all'
      void runVisualAnalysis()
    }
  },
)

watch([mode, scope], () => {
  if (props.open) {
    void runVisualAnalysis()
  }
})

watch([sensitivity, timeGapMinutes], () => {
  if (props.open && !isScanning.value) {
    recomputePreviewClusters()
  }
})

function kickPhotoOutToNewCluster(clusterUid: string, photoId: string) {
  const cluster = previewClusters.value.find((c) => c.uid === clusterUid)
  if (!cluster || cluster.photoIds.length <= 1) return
  cluster.photoIds = cluster.photoIds.filter((id) => id !== photoId)
  previewClusters.value.push({
    uid: `split-${Date.now()}-${photoId}`,
    name: t(`拆分毛毛 #${previewClusters.value.length + 1}`, `Split Fursuiter #${previewClusters.value.length + 1}`),
    photoIds: [photoId],
    swatches: [],
    cohesion: 1,
  })
}

function handleMergeClick(uid: string) {
  if (!selectedMergeUid.value) {
    selectedMergeUid.value = uid
    return
  }
  if (selectedMergeUid.value === uid) {
    selectedMergeUid.value = null
    return
  }
  const first = previewClusters.value.find((c) => c.uid === selectedMergeUid.value)
  const second = previewClusters.value.find((c) => c.uid === uid)
  if (first && second) {
    first.photoIds = Array.from(new Set([...first.photoIds, ...second.photoIds]))
    previewClusters.value = previewClusters.value.filter((c) => c.uid !== second.uid)
  }
  selectedMergeUid.value = null
}

function handleConfirmApply() {
  const created = props.store.applyVisualClusters(
    previewClusters.value.map((c) => ({
      name: c.name,
      photoIds: c.photoIds,
      swatches: c.swatches,
    })),
    scope.value === 'all',
  )
  emit('applied', created)
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      @click.self="emit('close')"
    >
      <div class="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-3xl bg-white border border-stone-200 shadow-2xl overflow-hidden">
        <!-- Header -->
        <div class="px-5 sm:px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-4 bg-stone-50/80">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <Wand2 class="w-5 h-5" />
            </div>
            <div>
              <h2 class="text-base sm:text-lg font-extrabold text-stone-900">
                {{ t('✨ 按不同毛毛自动视觉分组', '✨ Auto Visual Fursuit Grouping') }}
              </h2>
              <p class="text-xs text-stone-500">
                {{
                  t(
                    '纯浏览器本地分析毛头/身躯配色与花纹纹理（自动抑制展馆背景），零上传不卡顿，拖动滑块实时预览分组结果。',
                    '100% browser-local head/body fur color & pattern clustering with automatic background suppression. Drag slider to preview live.',
                  )
                }}
              </p>
            </div>
          </div>

          <button
            type="button"
            class="p-2 rounded-xl hover:bg-stone-200/70 text-stone-500 cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Controls Strip -->
        <div class="px-5 sm:px-6 py-4 border-b border-stone-200 space-y-3.5 bg-white">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <!-- Recognition Mode -->
            <div class="inline-flex flex-wrap rounded-xl bg-stone-100 p-1 gap-1 text-xs font-bold">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer"
                :class="mode === 'visual-hybrid' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
                @click="mode = 'visual-hybrid'"
              >
                <Sparkles class="w-3.5 h-3.5 text-amber-600" />
                {{ t('视觉 + 时间辅助（推荐）', 'Visual + Time (Rec.)') }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer"
                :class="mode === 'visual-only' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
                @click="mode = 'visual-only'"
              >
                <Eye class="w-3.5 h-3.5 text-sky-600" />
                {{ t('纯视觉跨时段识毛', 'Pure Visual (Cross-Time)') }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer"
                :class="mode === 'time-only' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
                @click="mode = 'time-only'"
              >
                <Clock class="w-3.5 h-3.5 text-stone-600" />
                {{ t('纯拍摄时间间隔', 'Time Gap Only') }}
              </button>
            </div>

            <!-- Scope toggle -->
            <div class="flex items-center gap-2 text-xs">
              <label class="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-stone-700">
                <input v-model="scope" type="radio" value="all" class="accent-amber-600" />
                {{ t(`全部照片重新分组 (${store.photos.value.length})`, `All Photos (${store.photos.value.length})`) }}
              </label>
              <label
                v-if="store.ungroupedCount.value > 0"
                class="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-stone-700"
              >
                <input v-model="scope" type="radio" value="ungrouped" class="accent-amber-600" />
                {{ t(`仅未分组 (${store.ungroupedCount.value})`, `Ungrouped Only (${store.ungroupedCount.value})`) }}
              </label>
            </div>
          </div>

          <!-- Real-time Sensitivity Slider (Visual modes) or Time Gap Selector -->
          <div v-if="mode !== 'time-only'" class="flex flex-wrap items-center gap-4">
            <div class="flex-1 min-w-[240px]">
              <div class="flex items-center justify-between text-xs mb-1">
                <span class="font-semibold text-stone-700">
                  {{ t('分组精细度（拖动实时重算，毫秒级响应）', 'Clustering Sensitivity (Instant Preview)') }}
                </span>
                <span class="font-mono font-bold text-amber-700">
                  {{
                    sensitivity < 35
                      ? t('偏宽松 · 多合并', 'Loose · Fewer Groups')
                      : sensitivity > 70
                        ? t('偏严格 · 精细拆', 'Strict · More Groups')
                        : t('平衡推荐', 'Balanced')
                  }}
                  ({{ sensitivity }})
                </span>
              </div>
              <input
                v-model.number="sensitivity"
                type="range"
                min="10"
                max="95"
                step="2"
                class="w-full accent-amber-600"
              />
              <div class="flex justify-between text-[10px] text-stone-400">
                <span>{{ t('← 同一只毛换场景也尽量合并', '← Merge more aggressively') }}</span>
                <span>{{ t('拆得更细，避免不同毛混一起 →', 'Split finer →') }}</span>
              </div>
            </div>

            <div class="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2 text-center shrink-0">
              <p class="text-[11px] text-amber-800 font-semibold">{{ t('预计自动识别出', 'Detected') }}</p>
              <p class="text-xl font-extrabold text-amber-950 font-mono">
                {{ previewClusters.length }} <span class="text-xs font-sans font-bold">{{ t('位毛毛', 'fursuits') }}</span>
              </p>
            </div>
          </div>

          <div v-else class="flex items-center gap-3 text-xs">
            <span class="font-semibold text-stone-700">{{ t('相邻拍摄间隔超过多久拆为新毛毛：', 'Split when gap exceeds:') }}</span>
            <select
              v-model.number="timeGapMinutes"
              class="rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 font-semibold"
            >
              <option :value="1">1 分钟</option>
              <option :value="2">2 分钟</option>
              <option :value="3">3 分钟（推荐）</option>
              <option :value="5">5 分钟</option>
              <option :value="10">10 分钟</option>
            </select>
            <span class="font-bold text-amber-800">
              → {{ t(`预计拆分为 ${previewClusters.length} 组`, `${previewClusters.length} groups`) }}
            </span>
          </div>
        </div>

        <!-- Preview Body -->
        <div class="flex-1 overflow-y-auto p-5 sm:p-6 bg-stone-50/60 fur-scroll">
          <!-- Scanning Progress -->
          <div
            v-if="isScanning"
            class="py-16 flex flex-col items-center justify-center gap-3 text-center"
          >
            <Loader2 class="w-8 h-8 animate-spin text-amber-600" />
            <p class="text-sm font-bold text-stone-800">
              {{ t('正在本地提取每张毛片的毛色与头部主体特征...', 'Extracting local fur color & head visual signatures...') }}
            </p>
            <p class="text-xs font-mono text-stone-500">
              {{ store.visualScanProgress.done }} / {{ store.visualScanProgress.total }}
            </p>
          </div>

          <!-- Empty State -->
          <div
            v-else-if="previewClusters.length === 0"
            class="py-12 text-center text-sm text-stone-500"
          >
            {{ t('当前范围内没有可识别的预览图。', 'No previewable photos in selected scope.') }}
          </div>

          <!-- Live Preview Cluster Cards -->
          <div v-else class="space-y-3">
            <div
              v-if="selectedMergeUid"
              class="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2 text-xs text-sky-900 font-semibold flex items-center justify-between"
            >
              <span>{{ t('合并模式：请点击另一张分组卡片上的「合并」即可把两组并成同一只毛毛！', 'Merge mode: click "Merge" on another cluster card to combine them.') }}</span>
              <button type="button" class="underline cursor-pointer" @click="selectedMergeUid = null">
                {{ t('取消', 'Cancel') }}
              </button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div
                v-for="cluster in previewClusters"
                :key="cluster.uid"
                class="rounded-2xl bg-white border p-4 shadow-xs space-y-3 transition"
                :class="
                  selectedMergeUid === cluster.uid
                    ? 'border-sky-500 ring-2 ring-sky-500/25'
                    : 'border-stone-200'
                "
              >
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0 flex-1">
                    <!-- Auto-extracted fur color swatches -->
                    <div v-if="cluster.swatches.length > 0" class="flex items-center -space-x-1 shrink-0">
                      <span
                        v-for="(hex, i) in cluster.swatches.slice(0, 3)"
                        :key="i"
                        class="w-4 h-4 rounded-full border border-white shadow-xs"
                        :style="{ backgroundColor: hex }"
                        :title="hex"
                      />
                    </div>
                    <input
                      v-model="cluster.name"
                      type="text"
                      class="flex-1 min-w-0 font-bold text-sm text-stone-900 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-500 focus:outline-none py-0.5"
                    />
                  </div>

                  <div class="flex items-center gap-1.5 shrink-0 text-[11px]">
                    <span class="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-mono font-bold">
                      {{ cluster.photoIds.length }}张
                    </span>
                    <span
                      v-if="cluster.photoIds.length > 1 && mode !== 'time-only'"
                      class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-mono font-semibold"
                    >
                      {{ Math.round(cluster.cohesion * 100) }}%
                    </span>
                    <button
                      v-if="previewClusters.length > 1"
                      type="button"
                      class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer"
                      :class="
                        selectedMergeUid === cluster.uid
                          ? 'bg-sky-600 text-white border-sky-600'
                          : selectedMergeUid
                            ? 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100'
                            : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                      "
                      @click="handleMergeClick(cluster.uid)"
                    >
                      <Merge class="w-3 h-3" />
                      {{ selectedMergeUid === cluster.uid ? t('待合并', 'Selected') : selectedMergeUid ? t('并入此组', 'Merge Here') : t('合并', 'Merge') }}
                    </button>
                  </div>
                </div>

                <!-- Member Thumbnails -->
                <div class="flex flex-wrap gap-2">
                  <div
                    v-for="pid in cluster.photoIds"
                    :key="pid"
                    class="group relative w-16 h-16 rounded-lg overflow-hidden bg-zinc-900 border border-stone-200"
                  >
                    <img
                      v-if="photoMap.get(pid)?.previewUrl || photoMap.get(pid)?.demoUrl"
                      :src="photoMap.get(pid)?.previewUrl || photoMap.get(pid)?.demoUrl"
                      :alt="photoMap.get(pid)?.stem"
                      class="w-full h-full object-cover"
                    />
                    <span class="absolute bottom-0.5 left-0.5 px-1 rounded bg-zinc-950/80 text-white font-mono text-[9px] font-bold">
                      {{ photoMap.get(pid)?.code }}
                    </span>
                    <button
                      v-if="cluster.photoIds.length > 1"
                      type="button"
                      class="absolute top-0.5 right-0.5 p-0.5 rounded bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                      :title="t('将此张单独拆出为新组', 'Split this photo out')"
                      @click="kickPhotoOutToNewCluster(cluster.uid, pid)"
                    >
                      <Scissors class="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-5 sm:px-6 py-4 border-t border-stone-200 bg-white flex flex-wrap items-center justify-between gap-3">
          <p class="text-xs text-stone-500">
            {{ t('确认前可随时拖动滑块微调、改名、点击「合并」或悬停单张小图点击剪刀图标拆出。', 'Fine-tune with the slider, rename, merge clusters, or split individual outliers before applying.') }}
          </p>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="px-4 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-sm font-semibold cursor-pointer"
              @click="emit('close')"
            >
              {{ t('取消', 'Cancel') }}
            </button>
            <button
              type="button"
              :disabled="isScanning || previewClusters.length === 0"
              class="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
              @click="handleConfirmApply"
            >
              <Check class="w-4 h-4" />
              {{ t(`应用自动分组（${previewClusters.length} 位毛毛）`, `Apply (${previewClusters.length} Groups)`) }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
