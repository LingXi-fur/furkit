<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Droplets,
  Plus,
  Scissors,
  Trash2,
} from 'lucide-vue-next'
import {
  countWearsSinceLastWash,
  estimateFursuitYardageAndCost,
  FURSUIT_CARE_GUIDES,
  type CarePart,
  type MaintenanceLogEntry,
  type YardageInput,
} from './core/furCareLogic'
import { useLocale } from '../../i18n'

const LOG_STORAGE_KEY = 'furkit:furcare:logs:v1'

function loadLogs(): MaintenanceLogEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(LOG_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as MaintenanceLogEntry[]) : []
  } catch {
    return []
  }
}

const { t, isZh } = useLocale()
const activeTab = ref<'yardage' | 'care' | 'diary'>('yardage')
const selectedCarePart = ref<CarePart>('head-foam')
const copied = ref(false)

const form = reactive<YardageInput>({
  scope: 'fullsuit',
  bodySize: 'standard',
  tailSize: 'medium',
  complexity: 'two-tone',
  fabricWidthMeters: 1.5,
  furPricePerMeter: 160,
  materialsBudget: 950,
  laborHours: 50,
  hourlyRate: 0,
})

const estimate = computed(() => estimateFursuitYardageAndCost(form))

const activeGuide = computed(
  () => FURSUIT_CARE_GUIDES.find((g) => g.part === selectedCarePart.value) ?? FURSUIT_CARE_GUIDES[0],
)

// Maintenance Diary
const logs = ref<MaintenanceLogEntry[]>(loadLogs())
const newLog = reactive({
  date: new Date().toISOString().slice(0, 10),
  suitName: '',
  eventName: '',
  actions: ['wear', 'spray', 'brush'] as MaintenanceLogEntry['actions'],
  note: '',
})

watch(
  logs,
  (val) => {
    window.localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(val))
  },
  { deep: true },
)

const wearsSinceWash = computed(() => countWearsSinceLastWash(logs.value))

const ACTION_META: Array<{ id: MaintenanceLogEntry['actions'][number]; zh: string; en: string }> = [
  { id: 'wear', zh: '🐾 出毛穿戴', en: '🐾 Worn' },
  { id: 'spray', zh: '🧴 酒精除味', en: '🧴 Disinfected' },
  { id: 'brush', zh: '🪮 顺毛梳理', en: '🪮 Brushed' },
  { id: 'deep-wash', zh: '🫧 深度清洗', en: '🫧 Deep Wash' },
  { id: 'repair', zh: '🪡 补胶/维修', en: '🪡 Repaired' },
]

function toggleAction(id: MaintenanceLogEntry['actions'][number]) {
  if (newLog.actions.includes(id)) {
    newLog.actions = newLog.actions.filter((a) => a !== id)
  } else {
    newLog.actions = [...newLog.actions, id]
  }
}

function addMaintenanceLog() {
  if (!newLog.eventName.trim() && newLog.actions.length === 0) return
  logs.value.unshift({
    id: `log-${Date.now()}`,
    date: newLog.date || new Date().toISOString().slice(0, 10),
    suitName: newLog.suitName.trim() || '我的兽装',
    eventName: newLog.eventName.trim() || '日常维护',
    actions: [...newLog.actions],
    note: newLog.note.trim(),
  })
  newLog.eventName = ''
  newLog.note = ''
}

function removeLog(id: string) {
  logs.value = logs.value.filter((l) => l.id !== id)
}

async function copyYardagePlan() {
  const lines = [
    '🧵 FurCare 兽装毛料用量与成本估算单',
    ...estimate.value.breakdown.map((b) => `• ${isZh.value ? b.partZh : b.partEn}：约 ${b.meters} 米`),
    `• 基础小计：${estimate.value.rawSubtotalMeters} 米 × 花纹损耗 ${estimate.value.complexityFactor}x + 容错余量 ${estimate.value.safetyBufferMeters} 米`,
    `✅ 建议采购毛料总量：${estimate.value.recommendedTotalMeters} 米（门幅 ${form.fabricWidthMeters}m）`,
    `💰 预估毛料费：¥${estimate.value.furCost}｜底座辅料：¥${estimate.value.materialsCost}${estimate.value.laborCost ? `｜人工工时：¥${estimate.value.laborCost}` : ''}`,
    `📌 总成本参考：¥${estimate.value.totalEstimatedCost}`,
  ]
  await navigator.clipboard.writeText(lines.join('\n'))
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 1800)
}
</script>

<template>
  <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 bg-teal-100 px-2.5 py-1 rounded-full mb-2">
          <Droplets class="w-3.5 h-3.5" />
          FurCare · {{ t('兽装毛料估算 · 洗护避坑 · 保养日记', 'Fursuit Yardage, Care Guide & Log') }}
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
          🧼 {{ t('兽装养护 & 毛料成本计算器', 'FurCare · Yardage Estimator & Fursuit Care') }}
        </h1>
      </div>

      <div class="inline-flex rounded-xl bg-stone-200/70 p-1 gap-1 text-xs font-bold">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer"
          :class="activeTab === 'yardage' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
          @click="activeTab = 'yardage'"
        >
          <Calculator class="w-3.5 h-3.5" />
          {{ t('毛料用量 & 成本', 'Yardage & Cost') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer"
          :class="activeTab === 'care' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
          @click="activeTab = 'care'"
        >
          <Droplets class="w-3.5 h-3.5" />
          {{ t('洗护禁忌速查', 'Care & Wash') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer"
          :class="activeTab === 'diary' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'"
          @click="activeTab = 'diary'"
        >
          <BookOpen class="w-3.5 h-3.5" />
          {{ t(`保养日记 (${logs.length})`, `Care Log (${logs.length})`) }}
        </button>
      </div>
    </div>

    <!-- Tab 1: Fur Yardage & Making Cost Calculator -->
    <div v-if="activeTab === 'yardage'" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div class="lg:col-span-7 rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-5">
        <div class="space-y-2 text-xs">
          <span class="block font-bold text-stone-700">{{ t('制作范围', 'Build Scope') }}</span>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              v-for="opt in [
                { id: 'fullsuit', zh: '全装 Fullsuit', en: 'Fullsuit' },
                { id: 'partial', zh: '半装 Partial', en: 'Partial' },
                { id: 'head-only', zh: '仅兽头 Head', en: 'Head Only' },
                { id: 'paws-tail', zh: '仅爪 + 尾巴', en: 'Paws & Tail' },
              ] as const"
              :key="opt.id"
              type="button"
              class="py-2 px-3 rounded-xl border font-bold transition cursor-pointer"
              :class="form.scope === opt.id ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'"
              @click="form.scope = opt.id"
            >
              {{ t(opt.zh, opt.en) }}
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label class="block">
            <span class="block font-semibold text-stone-600 mb-1">{{ t('体型规模（全装生效）', 'Body Build') }}</span>
            <select v-model="form.bodySize" class="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm">
              <option value="slim">{{ t('偏瘦/娇小 (<165cm)', 'Slim / Petite') }}</option>
              <option value="standard">{{ t('标准身材 (165-178cm)', 'Standard') }}</option>
              <option value="large">{{ t('高大/壮硕/丰满垫棉', 'Tall / Digitigrade Heavy') }}</option>
            </select>
          </label>

          <label class="block">
            <span class="block font-semibold text-stone-600 mb-1">{{ t('尾巴尺寸', 'Tail Size') }}</span>
            <select v-model="form.tailSize" class="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm">
              <option value="none">{{ t('无尾巴', 'None') }}</option>
              <option value="small">{{ t('小短尾（猫/兔/柴犬）', 'Small / Nub') }}</option>
              <option value="medium">{{ t('常规大尾（狐/狼）', 'Medium / Wolf-Fox') }}</option>
              <option value="floor-drag">{{ t('巨型拖地尾（龙/雪豹）', 'Floor-Dragger') }}</option>
            </select>
          </label>

          <label class="block">
            <span class="block font-semibold text-stone-600 mb-1">{{ t('花纹拼接复杂度（含毛流损耗）', 'Marking Complexity') }}</span>
            <select v-model="form.complexity" class="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm">
              <option value="solid">{{ t('纯色 / 极简 (1.0x)', 'Solid (1.0x)') }}</option>
              <option value="two-tone">{{ t('2-3色常规拼接 (1.18x)', '2-3 Colors (1.18x)') }}</option>
              <option value="complex">{{ t('复杂斑点/条纹/多色 (1.35x)', 'Complex Spots/Stripes (1.35x)') }}</option>
            </select>
          </label>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-stone-100 text-xs">
          <label class="block">
            <span class="block font-semibold text-stone-600 mb-1">{{ t('毛料门幅 (米)', 'Fabric Width (m)') }}</span>
            <input v-model.number="form.fabricWidthMeters" type="number" step="0.1" min="0.8" max="2.2" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-mono" />
          </label>
          <label class="block">
            <span class="block font-semibold text-stone-600 mb-1">{{ t('毛料单价 (¥/米)', 'Fur Price / m') }}</span>
            <input v-model.number="form.furPricePerMeter" type="number" step="10" min="0" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-mono" />
          </label>
          <label class="block">
            <span class="block font-semibold text-stone-600 mb-1">{{ t('底座/海绵/辅料 (¥)', 'Base & Supplies') }}</span>
            <input v-model.number="form.materialsBudget" type="number" step="50" min="0" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-mono" />
          </label>
          <label class="block">
            <span class="block font-semibold text-stone-600 mb-1">{{ t('装师工时费 (¥/时)', 'Labor Rate / hr') }}</span>
            <input v-model.number="form.hourlyRate" type="number" step="10" min="0" placeholder="自制填 0" class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-mono" />
          </label>
        </div>

        <label v-if="form.hourlyRate > 0" class="block text-xs">
          <div class="flex justify-between font-semibold text-stone-600 mb-1">
            <span>{{ t('预计制作工时（小时）', 'Estimated Craft Hours') }}</span>
            <span class="font-mono text-amber-700">{{ form.laborHours }} h</span>
          </div>
          <input v-model.number="form.laborHours" type="range" min="10" max="180" step="5" class="w-full accent-amber-600" />
        </label>
      </div>

      <!-- Right Result Card -->
      <div class="lg:col-span-5 rounded-2xl bg-zinc-900 text-white p-6 shadow-md space-y-5">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-amber-400">
              <Scissors class="w-3.5 h-3.5 inline mr-1" />
              {{ t('建议采购人造毛总量', 'Recommended Faux Fur') }}
            </p>
            <p class="text-4xl font-black font-mono mt-1">
              {{ estimate.recommendedTotalMeters }} <span class="text-lg font-sans font-bold text-zinc-300">{{ t('米', 'm') }}</span>
            </p>
            <p class="text-xs text-zinc-400 mt-1">
              {{ t(`已含毛流损耗 ${estimate.complexityFactor}x 与 +${estimate.safetyBufferMeters}m 修补容错余量`, `Includes ${estimate.complexityFactor}x grain factor + ${estimate.safetyBufferMeters}m buffer`) }}
            </p>
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer"
            @click="copyYardagePlan"
          >
            <Check v-if="copied" class="w-3.5 h-3.5" />
            <Copy v-else class="w-3.5 h-3.5" />
            {{ copied ? t('已复制', 'Copied') : t('复制清单', 'Copy') }}
          </button>
        </div>

        <div class="space-y-2 pt-3 border-t border-zinc-800 text-xs">
          <div v-for="item in estimate.breakdown" :key="item.partEn" class="flex justify-between text-zinc-300">
            <span>{{ isZh ? item.partZh : item.partEn }}</span>
            <span class="font-mono font-bold text-white">{{ item.meters }} m</span>
          </div>
        </div>

        <div class="rounded-xl bg-zinc-950 border border-zinc-800 p-4 space-y-2 text-xs">
          <div class="flex justify-between text-zinc-400">
            <span>{{ t('毛料预算', 'Fur Fabric') }}</span>
            <span class="font-mono text-zinc-200">¥{{ estimate.furCost }}</span>
          </div>
          <div class="flex justify-between text-zinc-400">
            <span>{{ t('底座 / 海绵 / 配件', 'Base & Supplies') }}</span>
            <span class="font-mono text-zinc-200">¥{{ estimate.materialsCost }}</span>
          </div>
          <div v-if="estimate.laborCost > 0" class="flex justify-between text-zinc-400">
            <span>{{ t(`人工工时 (${form.laborHours}h)`, `Labor (${form.laborHours}h)`) }}</span>
            <span class="font-mono text-zinc-200">¥{{ estimate.laborCost }}</span>
          </div>
          <div class="flex justify-between pt-2 border-t border-zinc-800 text-sm font-extrabold text-amber-400">
            <span>{{ t('总成本参考', 'Total Estimate') }}</span>
            <span class="font-mono">¥{{ estimate.totalEstimatedCost }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Tab 2: Fursuit Care & Washing Do's / Don'ts -->
    <div v-else-if="activeTab === 'care'" class="space-y-5">
      <div class="flex flex-wrap gap-2">
        <button
          v-for="guide in FURSUIT_CARE_GUIDES"
          :key="guide.part"
          type="button"
          class="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer"
          :class="selectedCarePart === guide.part ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'"
          @click="selectedCarePart = guide.part"
        >
          {{ isZh ? guide.titleZh : guide.titleEn }}
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="rounded-2xl bg-white border border-emerald-200 p-5 sm:p-6 shadow-xs space-y-3">
          <h2 class="text-base font-extrabold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 class="w-5 h-5 text-emerald-600" />
            {{ t('✅ 正确清洗与养护步骤', '✅ Recommended Steps') }}
          </h2>
          <ol class="space-y-2.5 text-sm text-stone-700 leading-relaxed list-decimal list-inside">
            <li v-for="(step, i) in isZh ? activeGuide.stepsZh : activeGuide.stepsEn" :key="i">
              {{ step }}
            </li>
          </ol>
        </div>

        <div class="rounded-2xl bg-rose-50/70 border border-rose-200 p-5 sm:p-6 shadow-xs space-y-3">
          <h2 class="text-base font-extrabold text-rose-900 flex items-center gap-2">
            <AlertTriangle class="w-5 h-5 text-rose-600" />
            {{ t('🚫 绝对红线禁忌（防毁毛）', '🚫 Strict Don\'ts (Prevent Damage)') }}
          </h2>
          <ul class="space-y-2.5 text-sm text-rose-950 leading-relaxed list-disc list-inside">
            <li v-for="(dont, i) in isZh ? activeGuide.dontsZh : activeGuide.dontsEn" :key="i">
              {{ dont }}
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- Tab 3: Local Maintenance Diary -->
    <div v-else class="space-y-5">
      <div
        v-if="wearsSinceWash >= 3"
        class="rounded-2xl bg-amber-50 border border-amber-300 px-5 py-3.5 text-xs sm:text-sm font-bold text-amber-950 flex items-center gap-2"
      >
        <AlertTriangle class="w-4 h-4 text-amber-600 shrink-0" />
        {{
          t(
            `温馨提示：已连续记录出毛 ${wearsSinceWash} 次尚未深度清洗，建议近期安排一次冷水手洗与通风阴干保持毛毛香香蓬松！`,
            `Heads up: ${wearsSinceWash} wears logged since your last deep wash — consider giving your suit a fresh bath soon!`,
          )
        }}
      </div>

      <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
        <h2 class="text-sm sm:text-base font-bold text-stone-900">
          {{ t('记录本次出毛 / 清洗 / 维修', 'Log Wear, Cleaning, or Repair') }}
        </h2>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <input v-model="newLog.date" type="date" class="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm" />
          <input v-model="newLog.suitName" type="text" :placeholder="t('兽装名字（如 雪团）', 'Suit name')" class="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm" />
          <input v-model="newLog.eventName" type="text" :placeholder="t('活动/场合（如 冬兽聚 2026）', 'Con / occasion')" class="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm" />
        </div>

        <div class="flex flex-wrap gap-2 text-xs">
          <button
            v-for="act in ACTION_META"
            :key="act.id"
            type="button"
            class="px-3 py-1.5 rounded-xl border font-bold transition cursor-pointer"
            :class="newLog.actions.includes(act.id) ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-600 border-stone-200'"
            @click="toggleAction(act.id)"
          >
            {{ isZh ? act.zh : act.en }}
          </button>
        </div>

        <div class="flex gap-2">
          <input
            v-model="newLog.note"
            type="text"
            :placeholder="t('备注（例：右脚爪底开胶已补热熔胶 / 尾巴沾草已梳净）', 'Notes (e.g. glued paw pad, brushed tail)')"
            class="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm"
            @keyup.enter="addMaintenanceLog"
          />
          <button
            type="button"
            class="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold cursor-pointer"
            @click="addMaintenanceLog"
          >
            <Plus class="w-4 h-4" />
            {{ t('记一笔', 'Log') }}
          </button>
        </div>
      </div>

      <div class="space-y-2.5">
        <div
          v-if="logs.length === 0"
          class="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-xs text-stone-500"
        >
          {{ t('还没有保养记录，出完毛随手记一笔，轻松追踪清洗与维修周期～', 'No care logs yet. Record wears, washes, and repairs here!') }}
        </div>

        <div
          v-for="entry in logs"
          :key="entry.id"
          class="rounded-2xl bg-white border border-stone-200 p-4 flex items-start justify-between gap-3 shadow-xs"
        >
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center gap-2 text-sm">
              <span class="font-mono text-xs font-bold text-stone-500">{{ entry.date }}</span>
              <span class="font-extrabold text-stone-900">{{ entry.suitName }}</span>
              <span class="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 font-semibold">
                {{ entry.eventName }}
              </span>
            </div>
            <div class="flex flex-wrap gap-1.5 text-[11px]">
              <span
                v-for="act in entry.actions"
                :key="act"
                class="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-semibold"
              >
                {{ ACTION_META.find((m) => m.id === act)?.[isZh ? 'zh' : 'en'] }}
              </span>
            </div>
            <p v-if="entry.note" class="text-xs text-stone-600">{{ entry.note }}</p>
          </div>

          <button
            type="button"
            class="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
            @click="removeLog(entry.id)"
          >
            <Trash2 class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
