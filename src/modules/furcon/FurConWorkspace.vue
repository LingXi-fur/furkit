<script setup lang="ts">
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  Hotel,
  ImageDown,
  MapPin,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wallet,
} from 'lucide-vue-next'
import { computed, reactive, ref, watch } from 'vue'
import { useLocale } from '../../i18n'
import {
  buildScheduleShareText,
  calculateConBudget,
  CON_DAY_META,
  CON_DAYS,
  CON_PRESETS,
  createDefaultConBudget,
  createDefaultConProfile,
  createSampleConSchedule,
  parseFurConBackupJson,
  serializeFurConBackup,
  SLOT_TYPE_META,
  sortScheduleItems,
  type ConBudgetInput,
  type ConDay,
  type ConEventProfile,
  type ConPreset,
  type ConScheduleItem,
  type ConSlotType,
} from './core/conLogic'
import { conDate, findOverlaps, makeCalendar, validSlot } from './core/conCalendar'
import { renderConSchedulePoster } from './core/conPosterRenderer'

const { t, isZh } = useLocale()

const STORAGE_KEY = 'furkit-furcon-v1'

type FurConTab = 'schedule' | 'budget'
const activeTab = ref<FurConTab>('schedule')
const dayFilter = ref<'all' | ConDay>('all')
const onlyOpenFilter = ref(false)
const copiedSchedule = ref(false)
const copiedBudget = ref(false)
const importNotice = ref('')
const importNoticeIsError = ref(false)
const importInputRef = ref<HTMLInputElement | null>(null)

function loadInitialState(): {
  profile: ConEventProfile
  items: ConScheduleItem[]
  budget: ConBudgetInput
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = parseFurConBackupJson(raw)
      if (parsed) {
        return {
          profile: parsed.profile,
          items: parsed.items,
          budget: parsed.budget,
        }
      }
    }
  } catch {
    // ignore storage failures
  }
  return {
    profile: createDefaultConProfile(),
    items: [],
    budget: createDefaultConBudget(),
  }
}

const initial = loadInitialState()
const profile = reactive<ConEventProfile>({ ...initial.profile })
const scheduleItems = ref<ConScheduleItem[]>(initial.items)
const budget = reactive<ConBudgetInput>({ ...initial.budget })

watch(
  [() => ({ ...profile }), scheduleItems, () => ({ ...budget })],
  () => {
    try {
      localStorage.setItem(STORAGE_KEY, serializeFurConBackup(profile, scheduleItems.value, budget))
    } catch {
      // ignore quota failures
    }
  },
  { deep: true },
)

const slotTypeEntries = Object.entries(SLOT_TYPE_META) as Array<
  [ConSlotType, (typeof SLOT_TYPE_META)[ConSlotType]]
>

// Quick Add Slot form
const newSlot = reactive({
  day: 'D1' as ConDay,
  startTime: '14:00',
  endTime: '15:30',
  type: 'fursuit' as ConSlotType,
  title: '',
  location: '',
  partner: '',
  openForShoot: false,
})

const editing = ref('')
const conflicts = computed(() => findOverlaps(scheduleItems.value))
const exportable = computed(() => conDate(profile.startDate ?? '', 'D1') && scheduleItems.value.length && scheduleItems.value.every(validSlot))
const includePartners = ref(false)
const publicItems = computed(() => filteredItems.value.map(slot =>
  includePartners.value ? slot : { ...slot, partner: '' },
))

function updateDates() {
  const start = profile.startDate ?? ''
  profile.dateRange = start ? start + ' — ' + conDate(start, 'D3') : ''
}

function downloadCalendar() {
  if (!exportable.value) return
  const blob = new Blob([makeCalendar(profile.startDate!, scheduleItems.value)], { type: 'text/calendar;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'FurCon-' + profile.startDate + '.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1200)
}

function editSlot(item: ConScheduleItem) {
  editing.value = item.id
  Object.assign(newSlot, item)
  document.getElementById('con-edit-slot')?.scrollIntoView({ block: 'center' })
}

function applyConPreset(preset: ConPreset) {
  profile.startDate = conDate(preset.dateRange.slice(0, 10).replaceAll('.', '-'), 'D1')
  profile.conName = isZh.value ? preset.conName : preset.conNameEn
  profile.city = isZh.value ? preset.city : preset.cityEn
  profile.dateRange = preset.dateRange
}

function addScheduleItem() {
  if (!newSlot.title.trim() || !validSlot(newSlot)) return
  const item: ConScheduleItem = {
    id: editing.value || `slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    day: newSlot.day,
    startTime: newSlot.startTime || '10:00',
    endTime: newSlot.endTime || '11:30',
    type: newSlot.type,
    title: newSlot.title.trim(),
    location: newSlot.location.trim(),
    partner: newSlot.partner.trim(),
    openForShoot: newSlot.openForShoot,
  }
  if (editing.value) scheduleItems.value = scheduleItems.value.filter(row => row.id !== editing.value)
  scheduleItems.value.push(item)
  editing.value = ''
  dayFilter.value = 'all'
  onlyOpenFilter.value = false
  newSlot.openForShoot = false
  newSlot.title = ''
  newSlot.location = ''
  newSlot.partner = ''
}

function toggleOpenForShoot(item: ConScheduleItem) {
  item.openForShoot = !item.openForShoot
}

function deleteScheduleItem(id: string) {
  if (editing.value === id) editing.value = ''
  scheduleItems.value = scheduleItems.value.filter((item) => item.id !== id)
}

function restoreSampleSchedule() {
  if (scheduleItems.value.length && !confirm(t('载入示例会替换当前日程，继续吗？', 'Replace your schedule with the sample?'))) return
  editing.value = ''
  scheduleItems.value = createSampleConSchedule()
}

const sortedItems = computed(() => sortScheduleItems(scheduleItems.value))

const openSlotsCount = computed(() => scheduleItems.value.filter((i) => i.openForShoot).length)

const dayCounts = computed<Record<ConDay, number>>(() => ({
  D1: scheduleItems.value.filter((i) => i.day === 'D1').length,
  D2: scheduleItems.value.filter((i) => i.day === 'D2').length,
  D3: scheduleItems.value.filter((i) => i.day === 'D3').length,
}))

const filteredItems = computed(() =>
  sortedItems.value.filter((item) => {
    if (dayFilter.value !== 'all' && item.day !== dayFilter.value) return false
    if (onlyOpenFilter.value && !item.openForShoot) return false
    return true
  }),
)

const groupedVisibleDays = computed<Array<{ day: ConDay; items: ConScheduleItem[] }>>(() =>
  CON_DAYS.map((day) => ({
    day,
    items: filteredItems.value.filter((i) => i.day === day),
  })).filter((group) => group.items.length > 0),
)

const shareText = computed(() =>
  buildScheduleShareText(profile, publicItems.value, isZh.value),
)

const budgetSummary = computed(() => calculateConBudget(budget))

const budgetBarColors: Record<string, string> = {
  ticket: 'bg-amber-400',
  transport: 'bg-sky-400',
  hotel: 'bg-emerald-400',
  food: 'bg-orange-400',
  freebies: 'bg-pink-400',
  shoot: 'bg-violet-400',
  misc: 'bg-zinc-400',
}

function budgetPercent(amount: number): number {
  if (budgetSummary.value.grandTotal <= 0) return 0
  return Math.round((amount / budgetSummary.value.grandTotal) * 100)
}

function applyBudgetPreset(kind: 'local' | 'standard' | 'deluxe') {
  if (kind === 'local') {
    Object.assign(budget, {
      ticketPrice: 280,
      transportPrice: 60,
      hotelPerNight: 480,
      hotelNights: 1,
      roommates: 2,
      foodPerDay: 100,
      days: 2,
      freebiesCost: 120,
      photoShootBudget: 0,
      miscBudget: 150,
    })
  } else if (kind === 'standard') {
    Object.assign(budget, createDefaultConBudget())
  } else {
    Object.assign(budget, {
      ticketPrice: 680,
      transportPrice: 1280,
      hotelPerNight: 880,
      hotelNights: 3,
      roommates: 2,
      foodPerDay: 180,
      days: 3,
      freebiesCost: 360,
      photoShootBudget: 680,
      miscBudget: 500,
    })
  }
}

function downloadSchedulePoster() {
  const canvas = renderConSchedulePoster(profile, publicItems.value, isZh.value)
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `FurCon_Schedule_${new Date().toISOString().slice(0, 10)}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }, 'image/png')
}

async function copyScheduleText() {
  try {
    await navigator.clipboard.writeText(shareText.value)
    copiedSchedule.value = true
    setTimeout(() => (copiedSchedule.value = false), 2000)
  } catch {
    // clipboard unavailable
  }
}

async function copyBudgetSummary() {
  const s = budgetSummary.value
  const lines = isZh.value
    ? [
        `【💰 ${profile.conName || '兽聚'} · 参展拼房预算分摊】`,
        `🏨 酒店总房费：¥${budget.hotelPerNight}/晚 × ${budget.hotelNights}晚 = ¥${s.hotelTotal}`,
        `👥 拼房人数：${budget.roommates} 人 → 人均房费 ¥${s.sharedHotelPerPerson}${s.sharedSavings > 0 ? `（拼房立省 ¥${s.sharedSavings}/人）` : ''}`,
        ...s.items.map((item) => `  · ${item.zh}：¥${item.amount}`),
        `——————————————`,
        `✨ 人均参展总预算：¥${s.grandTotal}`,
      ]
    : [
        `[💰 ${profile.conName || 'Furry Con'} · Room-Split Budget]`,
        `🏨 Hotel Total: ¥${budget.hotelPerNight}/night × ${budget.hotelNights} nights = ¥${s.hotelTotal}`,
        `👥 Roommates: ${budget.roommates} → ¥${s.sharedHotelPerPerson}/person${s.sharedSavings > 0 ? ` (saves ¥${s.sharedSavings}/person)` : ''}`,
        ...s.items.map((item) => `  - ${item.en}: ¥${item.amount}`),
        `------------------------------`,
        `✨ Estimated Total Per Person: ¥${s.grandTotal}`,
      ]

  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    copiedBudget.value = true
    setTimeout(() => (copiedBudget.value = false), 2000)
  } catch {
    // clipboard unavailable
  }
}

function exportJsonBackup() {
  const json = serializeFurConBackup(profile, scheduleItems.value, budget)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `furcon-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

async function onImportJson(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const text = await file.text()
  const parsed = parseFurConBackupJson(text)
  if (!parsed) {
    importNoticeIsError.value = true
    importNotice.value = t(
      '备份文件格式无效，请检查是否为 FurCon JSON 文件',
      'Invalid FurCon JSON backup file',
    )
    setTimeout(() => (importNotice.value = ''), 4000)
    return
  }
  Object.assign(profile, parsed.profile)
  editing.value = ''
  scheduleItems.value = parsed.items
  Object.assign(budget, parsed.budget)
  importNoticeIsError.value = false
  importNotice.value = t(
    `已成功恢复 ${parsed.items.length} 条兽聚日程与拼房预算`,
    `Restored ${parsed.items.length} schedule slots and budget`,
  )
  setTimeout(() => (importNotice.value = ''), 3500)
}
</script>

<template>
  <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Top Header + Tabs + Live Summary -->
    <section class="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-center gap-3">
          <span
            class="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs shrink-0"
          >
            <CalendarDays class="w-5 h-5" />
          </span>
          <div>
            <h1 class="text-xl sm:text-2xl font-extrabold text-stone-900">
              {{ t('兽聚日程排程表 & 拼房预算助手 · FurCon', 'Furry Con Schedule & Room-Split Budget · FurCon') }}
            </h1>
            <p class="text-xs sm:text-sm text-stone-500">
              {{
                t(
                  '整理 D1-D3 出毛/约拍/大合照/换无料档期，一键导出 1080px 约拍空档长图，并精准算清拼房分摊预算。',
                  'Plan your D1–D3 fursuit, shoot, group photo & freebie slots, export a crisp 1080px PNG schedule poster, and split hotel & con expenses cleanly.',
                )
              }}
            </p>
          </div>
        </div>

        <!-- 2 Clean Tabs -->
        <div class="flex flex-wrap items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer"
            :class="
              activeTab === 'schedule'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            "
            @click="activeTab = 'schedule'"
          >
            <CalendarDays class="w-3.5 h-3.5" />
            {{ t('🗓️ 兽聚档期表 & 约拍空档长图', '🗓️ Schedule & Open-Slot Poster') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer"
            :class="
              activeTab === 'budget'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            "
            @click="activeTab = 'budget'"
          >
            <Wallet class="w-3.5 h-3.5" />
            {{ t('💰 参展拼房 & 预算分摊计算器', '💰 Room-Split & Con Budget') }}
          </button>
        </div>
      </div>

      <!-- 4-Card Live Overview Strip -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-100">
        <div class="rounded-2xl bg-stone-50 border border-stone-200/70 p-3.5">
          <p class="text-[11px] font-bold text-stone-500">{{ t('已排日程总数', 'Scheduled Slots') }}</p>
          <p class="text-xl font-extrabold text-stone-900 mt-0.5 font-mono">
            {{ scheduleItems.length }}
          </p>
        </div>
        <div class="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-3.5">
          <p class="text-[11px] font-bold text-emerald-700">{{ t('✨ 可约拍/可抓空档', '✨ Open Shoot Slots') }}</p>
          <p class="text-xl font-extrabold text-emerald-800 mt-0.5 font-mono">
            {{ openSlotsCount }}
          </p>
        </div>
        <div class="rounded-2xl bg-amber-50/70 border border-amber-200/70 p-3.5">
          <p class="text-[11px] font-bold text-amber-800">{{ t('人均参展总预算', 'Per-Person Budget') }}</p>
          <p class="text-xl font-extrabold text-amber-900 mt-0.5 font-mono">
            ¥{{ budgetSummary.grandTotal }}
          </p>
        </div>
        <div class="rounded-2xl bg-sky-50/70 border border-sky-200/70 p-3.5">
          <p class="text-[11px] font-bold text-sky-700">{{ t('拼房人均立省', 'Hotel Split Savings') }}</p>
          <p class="text-xl font-extrabold text-sky-900 mt-0.5 font-mono">
            ¥{{ budgetSummary.sharedSavings }}
          </p>
        </div>
      </div>
    </section>

    <!-- TAB 1: CON SCHEDULE & OPEN-SLOT POSTER -->
    <div v-if="activeTab === 'schedule'" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left: Presets + Add Slot + Interactive Timeline -->
      <section class="lg:col-span-8 space-y-4">
        <section class="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
          <div class="flex flex-wrap items-end gap-3 text-sm">
            <label class="min-w-32 flex-1 font-bold">{{ t('活动名称', 'Convention') }}
              <input v-model="profile.conName" class="w-full mt-1 p-2 border border-stone-200 rounded-xl font-normal" :placeholder="t('填写你的场次', 'Your convention')" />
            </label>
            <label class="font-bold max-w-full">{{ t('D1 日期', 'D1 date') }}
              <input v-model="profile.startDate" type="date" class="block w-full mt-1 p-2 border border-stone-200 rounded-xl font-normal" @change="updateDates" />
            </label>
            <button type="button" class="rounded-xl bg-emerald-700 text-white px-4 py-2.5 font-bold disabled:opacity-40 cursor-pointer" :disabled="!exportable" @click="downloadCalendar">
              {{ t('导出日历 .ics', 'Export calendar .ics') }}
            </button>
          </div>
          <p class="text-xs text-stone-600">{{ t('选择首日并添加行程后，可一次导出全部时段。日历使用设备当地时间，含标题和地点，不写入搭子或联系方式。', 'Choose D1 and add a slot. Calendar export includes all titles and places in local time. Partner and contact fields are omitted.') }}</p>
          <p v-if="conflicts.size" role="status" class="text-xs font-bold text-amber-800">{{ t(`有 ${conflicts.size} 条行程时间重叠，点下方“编辑”调整。`, `${conflicts.size} slots overlap. Edit them below.`) }}</p>
          <details class="text-xs text-stone-600">
            <summary class="cursor-pointer py-2">{{ t('往届活动名称与日期示例（2026）', 'Past examples from 2026') }}</summary>
            <p class="pb-2">{{ t('只作历史参考，当期日期请以主办方为准。', 'Past dates only. Confirm the current dates with the organizer.') }}</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="preset in CON_PRESETS"
              :key="preset.id"
              type="button"
              class="px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer"
              :class="
                profile.conName === preset.conName || profile.conName === preset.conNameEn
                  ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-2xs'
                  : 'border-stone-200 bg-stone-50/60 text-stone-700 hover:border-stone-300 hover:bg-white'
              "
              @click="applyConPreset(preset)"
            >
              {{ t(preset.conName, preset.conNameEn) }}
              <span class="ml-1 text-[10px] text-stone-400 font-normal">
                {{ t(preset.city, preset.cityEn) }}
              </span>
            </button>
          </div>
          </details>
        </section>

        <!-- Quick Add Slot Form -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h2 class="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
            <Plus id="con-edit-slot" class="w-4 h-4 text-amber-600" />
            {{ editing ? t('编辑行程', 'Edit slot') : t('新增兽聚日程时段', 'Add Schedule Slot') }}
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
            <select
              v-model="newSlot.day"
              class="sm:col-span-2 px-3 py-2 rounded-xl border border-stone-200 bg-white font-bold focus:border-amber-500 focus:outline-none"
            >
              <option value="D1">D1</option>
              <option value="D2">D2</option>
              <option value="D3">D3</option>
            </select>
            <input
              v-model="newSlot.startTime"
              type="time"
              class="sm:col-span-3 px-3 py-2 rounded-xl border border-stone-200 font-mono focus:border-amber-500 focus:outline-none"
            />
            <input
              v-model="newSlot.endTime"
              type="time"
              class="sm:col-span-3 px-3 py-2 rounded-xl border border-stone-200 font-mono focus:border-amber-500 focus:outline-none"
            />
            <select
              v-model="newSlot.type"
              class="sm:col-span-4 px-3 py-2 rounded-xl border border-stone-200 bg-white font-semibold focus:border-amber-500 focus:outline-none"
            >
              <option v-for="[key, meta] in slotTypeEntries" :key="key" :value="key">
                {{ meta.emoji }} {{ t(meta.zh, meta.en) }}
              </option>
            </select>

            <input
              v-model="newSlot.title"
              type="text"
              class="sm:col-span-5 px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
              :placeholder="t('日程标题（例：大厅出毛巡游 / 花园外景约拍）*', 'Slot title (e.g. Hallway fursuiting)*')"
              @keyup.enter="addScheduleItem"
            />
            <input
              v-model="newSlot.location"
              type="text"
              class="sm:col-span-4 px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
              :placeholder="t('地点（例：2F 连廊 / 主舞台）', 'Location (e.g. Atrium)')"
            />
            <input
              v-model="newSlot.partner"
              type="text"
              class="sm:col-span-3 px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
              :placeholder="t('摄影/搭子（可选）', 'Partner / Photog')"
            />
          </div>

          <p v-if="!validSlot(newSlot)" role="alert" class="text-xs text-rose-800">{{ t('结束时间需晚于开始时间。跨日请分两段填写。', 'End must be later on the same day. Split overnight events.') }}</p>
          <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label
              class="inline-flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-3 py-1.5 rounded-xl cursor-pointer select-none"
            >
              <input v-model="newSlot.openForShoot" type="checkbox" class="rounded accent-emerald-600" />
              <Sparkles class="w-3.5 h-3.5 text-emerald-600" />
              <span>{{ t('标记为「可约拍/可抓」空档', 'Mark as "Open for Shoot / Meet"') }}</span>
            </label>

            <button
              type="button"
              :disabled="!newSlot.title.trim() || !validSlot(newSlot)"
              class="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-extrabold transition cursor-pointer"
              @click="addScheduleItem"
            >
              <Plus class="w-4 h-4" />
              {{ editing ? t('保存修改', 'Save changes') : t('加入日程表', 'Add Slot') }}
            </button>
          </div>
        </div>

        <!-- Day Filter Bar -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-for="tab in ([
                { id: 'all', zh: `全部 (${scheduleItems.length})`, en: `All (${scheduleItems.length})` },
                { id: 'D1', zh: `D1 (${dayCounts.D1})`, en: `D1 (${dayCounts.D1})` },
                { id: 'D2', zh: `D2 (${dayCounts.D2})`, en: `D2 (${dayCounts.D2})` },
                { id: 'D3', zh: `D3 (${dayCounts.D3})`, en: `D3 (${dayCounts.D3})` },
              ] as const)"
              :key="tab.id"
              type="button"
              class="px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer"
              :class="
                dayFilter === tab.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white border border-stone-200 text-stone-600 hover:border-stone-300'
              "
              @click="dayFilter = tab.id"
            >
              {{ t(tab.zh, tab.en) }}
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer"
              :class="
                onlyOpenFilter
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50'
              "
              @click="onlyOpenFilter = !onlyOpenFilter"
            >
              <Sparkles class="w-3 h-3" />
              {{ t('只看可约拍/可抓', 'Open Only') }}
            </button>
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1 text-xs font-bold text-stone-500 hover:text-amber-700 transition cursor-pointer"
            @click="restoreSampleSchedule"
          >
            <RotateCcw class="w-3.5 h-3.5" />
            {{ t('重置示例行程', 'Restore Demo') }}
          </button>
        </div>

        <!-- Grouped Interactive Timeline -->
        <div v-if="groupedVisibleDays.length > 0" class="space-y-5">
          <div v-for="group in groupedVisibleDays" :key="group.day" class="space-y-2.5">
            <div class="flex items-center justify-between px-1">
              <div class="flex items-center gap-2">
                <span
                  class="px-2.5 py-0.5 rounded-lg bg-zinc-900 text-amber-400 font-mono text-xs font-extrabold"
                >
                  {{ group.day }} {{ conDate(profile.startDate || '', group.day) }}
                </span>
                <h3 class="text-sm font-extrabold text-stone-800">
                  {{
                    t(
                      CON_DAY_META[group.day].zh.replace(`${group.day} · `, ''),
                      CON_DAY_META[group.day].en.replace(`${group.day} · `, ''),
                    )
                  }}
                </h3>
              </div>
              <span class="text-[11px] font-semibold text-stone-400">
                {{ t(`${group.items.length} 项日程`, `${group.items.length} slots`) }}
              </span>
            </div>

            <div class="space-y-2.5">
              <div
                v-for="item in group.items"
                :key="item.id"
                class="rounded-2xl bg-white border p-4 shadow-xs transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                :class="
                  item.openForShoot
                    ? 'border-emerald-200 hover:border-emerald-400'
                    : 'border-stone-200 hover:border-amber-300'
                "
              >
                <div class="flex items-start gap-3.5 min-w-0">
                  <!-- Left Colored Accent + Time -->
                  <div class="flex items-stretch gap-2.5 shrink-0">
                    <span
                      class="w-1.5 rounded-full self-stretch"
                      :style="{ backgroundColor: SLOT_TYPE_META[item.type].accentHex }"
                    />
                    <div class="w-16 font-mono leading-tight pt-0.5">
                      <p class="text-sm font-extrabold text-stone-900">{{ item.startTime }}</p>
                      <p class="text-[11px] text-stone-400">~ {{ item.endTime }}</p>
                    </div>
                  </div>

                  <!-- Content -->
                  <div class="space-y-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span
                        class="px-2 py-0.5 rounded-full text-[11px] font-bold"
                        :class="SLOT_TYPE_META[item.type].badgeCls"
                      >
                        {{ SLOT_TYPE_META[item.type].emoji }}
                        {{ t(SLOT_TYPE_META[item.type].zh, SLOT_TYPE_META[item.type].en) }}
                      </span>
                      <span class="font-extrabold text-sm text-stone-900 break-words">
                        {{ item.title }}
                        <small v-if="conflicts.has(item.id)" class="text-amber-800 bg-amber-50 px-2 rounded">{{ t('重叠', 'Overlap') }}</small>
                        <small v-if="!validSlot(item)" class="text-rose-700">{{ t('时间无效', 'Invalid times') }}</small>
                      </span>
                    </div>

                    <div class="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                      <span v-if="item.location" class="inline-flex items-center gap-1">
                        <MapPin class="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        {{ item.location }}
                      </span>
                      <span v-if="item.partner" class="inline-flex items-center gap-1">
                        <Users class="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        {{ item.partner }}
                      </span>
                    </div>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-1.5 shrink-0 self-end sm:self-center">
                  <button type="button" class="text-xs px-2 py-2 text-stone-700 underline cursor-pointer" @click="editSlot(item)">{{ t('编辑', 'Edit') }}</button>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer"
                    :class="
                      item.openForShoot
                        ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-xs shadow-emerald-500/25'
                        : 'bg-stone-100 hover:bg-emerald-50 text-stone-500 hover:text-emerald-700'
                    "
                    :title="t('点击切换是否开放约拍/抓毛', 'Toggle open for shoot/meet badge')"
                    @click="toggleOpenForShoot(item)"
                  >
                    <Sparkles class="w-3 h-3" />
                    {{
                      item.openForShoot
                        ? t('可约拍/可抓', 'Open / Shoot')
                        : t('设为可约拍', 'Mark Open')
                    }}
                  </button>

                  <button
                    type="button"
                    class="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    :title="t('删除此日程', 'Delete slot')"
                    @click="deleteScheduleItem(item.id)"
                  >
                    <Trash2 class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          v-else
          class="rounded-2xl bg-white border border-dashed border-stone-300 p-10 text-center space-y-2"
        >
          <p class="text-xs font-semibold text-stone-500">
            {{
              t(
                '当前筛选下没有日程安排。可在上方新增时段，或点击恢复示例行程。',
                'No slots match this filter. Add a slot above or restore sample data.',
              )
            }}
          </p>
        </div>
      </section>

      <!-- Right: Poster Config + 1-Click PNG/Copy + Local JSON Backup -->
      <aside class="lg:col-span-4 space-y-4">
        <div class="rounded-2xl bg-zinc-950 text-white p-5 space-y-4 shadow-md">
          <div class="space-y-1">
            <h2 class="text-sm font-extrabold flex items-center gap-2">
              <ImageDown class="w-4 h-4 text-amber-400" />
              {{ t('导出 1080px 兽聚档期海报 & 扩列文案', 'Export 1080px Schedule Poster & Copy') }}
            </h2>
            <p class="text-xs text-zinc-400">
              {{
                t(
                  `海报和文案只导出当前筛选的 ${publicItems.length} 条。可先选“只看可约拍/可抓”再分享。请检查标题与地点。`,
                  `Poster and text include ${publicItems.length} filtered slots. Choose Open Only to share availability. Check titles and locations.`,
                )
              }}
            </p>
          </div>

          <div class="space-y-2.5 text-xs">
            <label class="block space-y-1">
              <span class="text-zinc-400 font-semibold">{{ t('兽聚名称', 'Convention Name') }}</span>
              <input
                v-model="profile.conName"
                type="text"
                class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:border-amber-400 focus:outline-none"
              />
            </label>
            <div class="grid grid-cols-2 gap-2">
              <label class="block space-y-1">
                <span class="text-zinc-400 font-semibold">{{ t('城市', 'City') }}</span>
                <input
                  v-model="profile.city"
                  type="text"
                  class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
              <label class="block space-y-1">
                <span class="text-zinc-400 font-semibold">{{ t('日期档期', 'Dates') }}</span>
                <input
                  v-model="profile.dateRange"
                  type="text"
                  class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-mono focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <label class="block space-y-1">
                <span class="text-zinc-400 font-semibold">{{ t('参展昵称 / CN', 'Your Handle') }}</span>
                <input
                  v-model="profile.ownerName"
                  type="text"
                  class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
              <label class="block space-y-1">
                <span class="text-zinc-400 font-semibold">{{ t('出毛角色 / 毛名', 'Fursuit Name') }}</span>
                <input
                  v-model="profile.fursuitName"
                  type="text"
                  class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>
            <label class="block space-y-1">
              <span class="text-zinc-400 font-semibold">{{ t('约拍 / 抓毛联系方式', 'Contact Hint') }}</span>
              <input
                v-model="profile.contactHint"
                type="text"
                class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:border-amber-400 focus:outline-none"
              />
            </label>
            <label class="flex items-center gap-2 pt-1 cursor-pointer text-zinc-200">
              <input
                v-model="profile.showOpenSlotsBadge"
                type="checkbox"
                class="rounded accent-emerald-500"
              />
              <span>{{ t('海报与文案高亮「✨ 可约拍/可抓」空档角标', 'Highlight glowing "Open / Shoot" badges') }}</span>
            </label>
          </div>

          <div class="space-y-2 pt-1">
            <button
              type="button"
              class="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm transition cursor-pointer"
              :disabled="!publicItems.length" @click="downloadSchedulePoster"
            >
              <ImageDown class="w-4 h-4" />
              {{ t('一键导出 1080px 档期长图 PNG', 'Export 1080px Schedule Poster PNG') }}
            </button>
            <button
              type="button"
              class="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold text-xs transition cursor-pointer"
              :disabled="!publicItems.length" @click="copyScheduleText"
            >
              <Check v-if="copiedSchedule" class="w-3.5 h-3.5 text-emerald-400" />
              <Copy v-else class="w-3.5 h-3.5" />
              {{
                copiedSchedule
                  ? t('已复制扩列档期文案！', 'Schedule Text Copied!')
                  : t('一键复制空间 / 小红书档期文案', 'Copy Schedule Share Text')
              }}
            </button>
          </div>

          <details class="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 text-[11px] text-zinc-300">
            <summary class="cursor-pointer font-bold text-zinc-400 select-none">
              {{ t('预览可复制的行程纯文本', 'Preview shareable schedule text') }}
            </summary>
            <label class="flex gap-2 items-center"><input v-model="includePartners" type="checkbox" />{{ t('海报和文案附带搭子姓名', 'Include partner names on poster and text') }}</label>
            <pre class="mt-2 whitespace-pre-wrap font-sans leading-relaxed text-zinc-200 max-h-56 overflow-y-auto">{{ shareText }}</pre>
          </details>
        </div>

        <!-- Local JSON Backup & Restore -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 space-y-3 shadow-xs">
          <h3 class="text-xs font-extrabold text-stone-800">
            💾 {{ t('本地 JSON 备份与恢复（纯前端离线）', 'Local JSON Backup & Restore') }}
          </h3>
          <p class="text-[11px] text-stone-500 leading-relaxed">
            {{
              t(
                '档期表与拼房预算自动保存在当前浏览器；更换设备或备份给领毛/搭子前可导出 JSON 文件。',
                'Schedule & budget auto-save locally in your browser. Export JSON to share or back up anytime.',
              )
            }}
          </p>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-bold text-stone-700 cursor-pointer"
              @click="exportJsonBackup"
            >
              <Download class="w-3.5 h-3.5" />
              {{ t('导出备份', 'Export JSON') }}
            </button>
            <button
              type="button"
              class="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-bold text-stone-700 cursor-pointer"
              @click="importInputRef?.click()"
            >
              <Upload class="w-3.5 h-3.5" />
              {{ t('恢复备份', 'Import JSON') }}
            </button>
            <input
              ref="importInputRef"
              type="file"
              accept=".json,application/json"
              class="hidden"
              @change="onImportJson"
            />
          </div>
          <p
            v-if="importNotice"
            class="text-[11px] font-bold"
            :class="importNoticeIsError ? 'text-rose-600' : 'text-emerald-700'"
          >
            {{ importNotice }}
          </p>
        </div>
      </aside>
    </div>

    <!-- TAB 2: ROOM-SPLIT & CON BUDGET CALCULATOR -->
    <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left: Inputs & Roommate Slider -->
      <section class="lg:col-span-7 rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-extrabold text-stone-900">
            {{ t('参展费用与拼房分摊设置', 'Convention Costs & Room-Split Setup') }}
          </h2>
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-[11px] font-bold text-stone-700 transition cursor-pointer"
              @click="applyBudgetPreset('local')"
            >
              {{ t('本地轻装', 'Local Light') }}
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-[11px] font-bold text-stone-700 transition cursor-pointer"
              @click="applyBudgetPreset('standard')"
            >
              {{ t('跨省标准3天', 'Standard 3-Day') }}
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-[11px] font-bold text-stone-700 transition cursor-pointer"
              @click="applyBudgetPreset('deluxe')"
            >
              {{ t('重装精修满配', 'Full Experience') }}
            </button>
          </div>
        </div>

        <!-- Highlighted Hotel & Roommates Slider Card -->
        <div class="rounded-2xl bg-amber-50/75 border border-amber-200/80 p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
              <Hotel class="w-4 h-4 text-amber-700" />
              {{ t('🏨 酒店拼房分摊（最大头支出）', '🏨 Hotel Room-Split Calculator') }}
            </h3>
            <span class="text-xs font-mono font-extrabold text-amber-900">
              {{ t('整间总价', 'Room Total') }} ¥{{ budgetSummary.hotelTotal }} ÷ {{ budget.roommates }} =
              ¥{{ budgetSummary.sharedHotelPerPerson }}/{{ t('人', 'pp') }}
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label class="space-y-1">
              <span class="font-bold text-amber-950/80">{{ t('酒店每晚房价 (¥)', 'Hotel Per Night (¥)') }}</span>
              <input
                v-model.number="budget.hotelPerNight"
                type="number"
                min="0"
                step="20"
                class="w-full px-3 py-2.5 rounded-xl bg-white border border-amber-200 font-mono text-sm font-bold focus:border-amber-500 focus:outline-none"
              />
            </label>
            <label class="space-y-1">
              <span class="font-bold text-amber-950/80">{{ t('入住晚数（晚）', 'Hotel Nights') }}</span>
              <input
                v-model.number="budget.hotelNights"
                type="number"
                min="0"
                max="14"
                class="w-full px-3 py-2.5 rounded-xl bg-white border border-amber-200 font-mono text-sm font-bold focus:border-amber-500 focus:outline-none"
              />
            </label>
          </div>

          <!-- Roommates Slider -->
          <div class="space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-amber-950 flex items-center gap-1.5">
                <Users class="w-3.5 h-3.5 text-amber-700" />
                {{ t('拼房总人数（含自己）', 'Total Roommates (incl. you)') }}
              </span>
              <span class="px-2.5 py-0.5 rounded-full bg-amber-600 text-white font-extrabold font-mono text-xs">
                {{
                  budget.roommates === 1
                    ? t('1 人独享', '1 (Solo)')
                    : t(`${budget.roommates} 人拼房`, `${budget.roommates} Roommates`)
                }}
              </span>
            </div>
            <input
              v-model.number="budget.roommates"
              type="range"
              min="1"
              max="6"
              step="1"
              class="w-full accent-amber-600 cursor-pointer"
            />
            <div class="flex justify-between text-[10px] font-mono font-bold text-amber-900/60 px-0.5">
              <span>1{{ t('人', 'p') }}</span>
              <span>2{{ t('人', 'p') }}</span>
              <span>3{{ t('人', 'p') }}</span>
              <span>4{{ t('人', 'p') }}</span>
              <span>5{{ t('人', 'p') }}</span>
              <span>6{{ t('人', 'p') }}</span>
            </div>
          </div>
        </div>

        <!-- Other Con Expenses -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('门票 / 参展通行证 (¥)', 'Con Ticket / Pass (¥)') }}</span>
            <input
              v-model.number="budget.ticketPrice"
              type="number"
              min="0"
              step="10"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('往返高铁 / 机票 / 打车 (¥)', 'Round-Trip Transport (¥)') }}</span>
            <input
              v-model.number="budget.transportPrice"
              type="number"
              min="0"
              step="20"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('每日餐饮 & 补水电解质 (¥/天)', 'Daily Food & Drinks (¥/day)') }}</span>
            <input
              v-model.number="budget.foodPerDay"
              type="number"
              min="0"
              step="10"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('参展餐饮天数（天）', 'Con Days (for food)') }}</span>
            <input
              v-model.number="budget.days"
              type="number"
              min="0"
              max="14"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('无料印制（吧唧 / 明信片 / 挂件 ¥）', 'Freebies & Swag Printing (¥)') }}</span>
            <input
              v-model.number="budget.freebiesCost"
              type="number"
              min="0"
              step="10"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('约拍 / 场照精修预算 (¥)', 'Photo Shoot & Retouching (¥)') }}</span>
            <input
              v-model.number="budget.photoShootBudget"
              type="number"
              min="0"
              step="20"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label class="sm:col-span-2 space-y-1">
            <span class="font-bold text-stone-700">{{ t('摊位周边 / 寄毛顺丰 / 应急备用金 (¥)', 'Merch, Fursuit Shipping & Misc (¥)') }}</span>
            <input
              v-model.number="budget.miscBudget"
              type="number"
              min="0"
              step="20"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold focus:border-amber-500 focus:outline-none"
            />
          </label>
        </div>
      </section>

      <!-- Right: Live Per-Person Total + Roommate Savings Callout + Breakdown Bars -->
      <aside class="lg:col-span-5 rounded-3xl bg-zinc-950 text-white p-6 space-y-5 shadow-lg">
        <div class="space-y-1">
          <p class="text-xs font-bold text-amber-400 uppercase tracking-wider">
            {{ t('人均参展预算总览', 'Per-Person Budget Summary') }}
          </p>
          <div class="flex items-baseline justify-between gap-2 pt-1">
            <span class="text-sm font-bold text-zinc-300">{{ t('预计人均总花费', 'Total Per Person') }}</span>
            <span class="text-3xl sm:text-4xl font-extrabold text-amber-400 font-mono">
              ¥{{ budgetSummary.grandTotal }}
            </span>
          </div>
        </div>

        <!-- Roommate Savings Callout -->
        <div
          v-if="budgetSummary.sharedSavings > 0"
          class="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 p-4 space-y-1"
        >
          <p class="text-xs font-extrabold text-emerald-300">
            🎉 {{ t(`${budget.roommates} 人拼房成功！人均立省 ¥${budgetSummary.sharedSavings}`, `Splitting ${budget.roommates} ways saves ¥${budgetSummary.sharedSavings}/person!`) }}
          </p>
          <p class="text-[11px] text-emerald-100/80 leading-relaxed">
            {{
              t(
                `酒店 ${budget.hotelNights} 晚整间共 ¥${budgetSummary.hotelTotal}，分摊后每人仅需 ¥${budgetSummary.sharedHotelPerPerson}。`,
                `Full hotel cost ¥${budgetSummary.hotelTotal} (${budget.hotelNights} nights) drops to ¥${budgetSummary.sharedHotelPerPerson} per person.`,
              )
            }}
          </p>
        </div>
        <div
          v-else-if="budgetSummary.hotelTotal > 0"
          class="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 text-[11px] text-zinc-300"
        >
          💡
          {{
            t(
              `当前为单人独享酒店（¥${budgetSummary.hotelTotal}）。如果找 1 位同好拼房，人均立省 ¥${Math.round(budgetSummary.hotelTotal / 2)}！`,
              `Solo hotel costs ¥${budgetSummary.hotelTotal}. Splitting with 1 roommate would save ¥${Math.round(budgetSummary.hotelTotal / 2)}!`,
            )
          }}
        </div>

        <!-- Visual Breakdown Bars -->
        <div class="space-y-3 border-t border-zinc-800 pt-4">
          <p class="text-xs font-bold text-zinc-400">
            {{ t('各项花费占比明细', 'Expense Breakdown') }}
          </p>
          <div v-for="item in budgetSummary.items" :key="item.key" class="space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="text-zinc-200 font-semibold">{{ t(item.zh, item.en) }}</span>
              <span class="font-mono text-zinc-300">
                ¥{{ item.amount }}
                <span class="text-zinc-500 text-[11px] ml-1">({{ budgetPercent(item.amount) }}%)</span>
              </span>
            </div>
            <div class="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="budgetBarColors[item.key] || 'bg-amber-400'"
                :style="{ width: `${budgetPercent(item.amount)}%` }"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          class="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs sm:text-sm transition cursor-pointer"
          @click="copyBudgetSummary"
        >
          <Check v-if="copiedBudget" class="w-4 h-4" />
          <Copy v-else class="w-4 h-4" />
          {{
            copiedBudget
              ? t('已复制预算明细（可发拼房群）！', 'Budget Summary Copied!')
              : t('一键复制拼房预算明细发群核对', 'Copy Budget Breakdown for Roommates')
          }}
        </button>
      </aside>
    </div>
  </main>
</template>
