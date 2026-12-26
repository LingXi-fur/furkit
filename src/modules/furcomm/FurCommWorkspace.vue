<script setup lang="ts">
import {
  ArrowRight,
  Calculator,
  Check,
  ClipboardList,
  Copy,
  Download,
  FileCheck2,
  ImageDown,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-vue-next'
import { computed, reactive, ref, watch } from 'vue'
import { useLocale } from '../../i18n'
import {
  buildBookingConfirmationText,
  calculateCommissionQuote,
  CATEGORY_PRESETS,
  createSampleOrders,
  maskClientName,
  nextCommissionStage,
  parseCommBackupJson,
  serializeCommBackup,
  stageProgressPercent,
  summarizeQueueFinance,
  type BookingTermsInput,
  type CommissionCategory,
  type CommissionOrder,
  type CommissionQuoteInput,
  type CommissionStage,
  type PaymentStatus,
  type StudioProfile,
} from './core/commLogic'
import { renderCommQueuePoster } from './core/commPosterRenderer'

const { t, isZh } = useLocale()

const STORAGE_KEY = 'furkit-furcomm-v1'

type CommTab = 'queue' | 'quote' | 'agreement'
const activeTab = ref<CommTab>('queue')
const stageFilter = ref<'all' | CommissionStage>('all')
const copiedAgreement = ref(false)
const importNotice = ref('')
const importInputRef = ref<HTMLInputElement | null>(null)

const defaultProfile = (): StudioProfile => ({
  creatorName: '灵汐毛摄 · 约拍/约稿进度板',
  contactHint: '约拍/约稿请带档期或兽设私信 QQ / 小红书',
  openStatus: 'open',
  notice: '定金锁单，按排单顺序依次交付',
  maskClientNames: true,
  includeDeliveredInPoster: false,
})

function loadInitialState(): { profile: StudioProfile; orders: CommissionOrder[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = parseCommBackupJson(raw)
      if (parsed) return { profile: parsed.profile, orders: parsed.orders }
    }
  } catch {
    // ignore storage failures
  }
  return { profile: defaultProfile(), orders: createSampleOrders() }
}

const initial = loadInitialState()
const profile = reactive<StudioProfile>({ ...initial.profile })
const orders = ref<CommissionOrder[]>(initial.orders)

watch(
  [() => ({ ...profile }), orders],
  () => {
    try {
      localStorage.setItem(STORAGE_KEY, serializeCommBackup(profile, orders.value))
    } catch {
      // ignore quota failures
    }
  },
  { deep: true },
)

// Quick Add Form
const newOrder = reactive({
  clientName: '',
  category: 'photo-con' as CommissionCategory,
  title: '',
  totalPrice: 260,
  depositAmount: 130,
  paymentStatus: 'deposit' as PaymentStatus,
  dueDate: '',
  platform: 'QQ',
  contact: '',
  notes: '',
})

const categoryList = Object.entries(CATEGORY_PRESETS) as Array<
  [CommissionCategory, (typeof CATEGORY_PRESETS)[CommissionCategory]]
>

function onNewOrderCategoryChange() {
  const suggested = CATEGORY_PRESETS[newOrder.category].suggestedPrice
  newOrder.totalPrice = suggested
  newOrder.depositAmount = Math.round(suggested * 0.5)
}

function addOrder() {
  if (!newOrder.clientName.trim()) return
  const order: CommissionOrder = {
    id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    clientName: newOrder.clientName.trim(),
    category: newOrder.category,
    title: newOrder.title.trim() || t(CATEGORY_PRESETS[newOrder.category].zh, CATEGORY_PRESETS[newOrder.category].en),
    stage: 'queued',
    paymentStatus: newOrder.paymentStatus,
    totalPrice: Math.max(0, Number(newOrder.totalPrice) || 0),
    depositAmount: Math.max(0, Number(newOrder.depositAmount) || 0),
    dueDate: newOrder.dueDate.trim(),
    platform: newOrder.platform.trim() || 'QQ',
    contact: newOrder.contact.trim(),
    notes: newOrder.notes.trim(),
    createdAt: Date.now(),
  }
  orders.value.unshift(order)
  newOrder.clientName = ''
  newOrder.title = ''
  newOrder.contact = ''
  newOrder.notes = ''
}

function advanceStage(order: CommissionOrder) {
  order.stage = nextCommissionStage(order.stage)
}

function cyclePayment(order: CommissionOrder) {
  const next: Record<PaymentStatus, PaymentStatus> = {
    unpaid: 'deposit',
    deposit: 'paid',
    paid: 'unpaid',
  }
  order.paymentStatus = next[order.paymentStatus]
}

function deleteOrder(id: string) {
  orders.value = orders.value.filter((o) => o.id !== id)
}

function resetSamples() {
  orders.value = createSampleOrders()
}

const finance = computed(() => summarizeQueueFinance(orders.value))

const filteredOrders = computed(() =>
  stageFilter.value === 'all'
    ? orders.value
    : orders.value.filter((o) => o.stage === stageFilter.value),
)

function stageLabel(order: CommissionOrder): string {
  const idx =
    order.stage === 'queued'
      ? 0
      : order.stage === 'sketching'
        ? 1
        : order.stage === 'polishing'
          ? 2
          : 3
  return isZh.value
    ? CATEGORY_PRESETS[order.category].stageLabelsZh[idx]
    : ['Queued', 'Drafting', 'Polishing', 'Delivered'][idx]
}

function paymentBadge(status: PaymentStatus): { label: string; cls: string } {
  if (status === 'paid') {
    return { label: t('全款已清', 'Paid'), cls: 'bg-emerald-100 text-emerald-800' }
  }
  if (status === 'deposit') {
    return { label: t('已付定金', 'Deposit'), cls: 'bg-amber-100 text-amber-800' }
  }
  return { label: t('待付定金', 'Unpaid'), cls: 'bg-stone-100 text-stone-600' }
}

function downloadQueuePoster() {
  const canvas = renderCommQueuePoster(profile, orders.value, isZh.value)
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `FurComm_Queue_${new Date().toISOString().slice(0, 10)}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }, 'image/png')
}

function exportJsonBackup() {
  const json = serializeCommBackup(profile, orders.value)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `furcomm-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

async function onImportJson(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const text = await file.text()
  const parsed = parseCommBackupJson(text)
  if (!parsed) {
    importNotice.value = t('备份文件格式无效，请检查是否为 FurComm JSON', 'Invalid FurComm JSON backup')
    return
  }
  Object.assign(profile, parsed.profile)
  orders.value = parsed.orders
  importNotice.value = t(`已成功导入 ${parsed.orders.length} 条排单记录`, `Imported ${parsed.orders.length} orders`)
  setTimeout(() => (importNotice.value = ''), 3500)
}

// --- Tab 2: Smart Quote Calculator ---
const quoteInput = reactive<CommissionQuoteInput>({
  category: 'photo-con',
  basePrice: 260,
  extraCharacters: 0,
  extraCharacterRate: 0.7,
  complexityAddOn: 0,
  rushMultiplier: 1,
  usageMultiplier: 1,
  depositRatio: 0.5,
})

const quoteResult = computed(() => calculateCommissionQuote(quoteInput))

function selectQuoteCategory(cat: CommissionCategory) {
  quoteInput.category = cat
  quoteInput.basePrice = CATEGORY_PRESETS[cat].suggestedPrice
}

function pushQuoteToQueue() {
  newOrder.category = quoteInput.category
  newOrder.totalPrice = quoteResult.value.finalTotal
  newOrder.depositAmount = quoteResult.value.depositAmount
  newOrder.title = `${t(CATEGORY_PRESETS[quoteInput.category].zh, CATEGORY_PRESETS[quoteInput.category].en)}${
    quoteInput.extraCharacters > 0 ? ` (+${quoteInput.extraCharacters}${t('毛', ' chars')})` : ''
  }`
  activeTab.value = 'queue'
}

// --- Tab 3: Anti-Flaking Booking Confirmation ---
const bookingTerms = reactive<BookingTermsInput>({
  creatorName: profile.creatorName.split('·')[0].trim(),
  clientName: '@白茶狐',
  projectSummary: '极兽聚 D1 场照约拍 + 15 张精修',
  scheduleOrDeadline: '2026-08-22 前返图',
  freeRevisions: 2,
  allowPublicDisplay: true,
  usageScopeZh: '个人展示 / 社媒返图 / 少量自用无料（非商用）',
  usageScopeEn: 'Personal display / social media / non-commercial freebies',
  extraNote: '默认通过 FurSelect 发送带编号选片联系表，确认编号后进入精修。',
})

function syncQuoteToAgreement() {
  const cat = CATEGORY_PRESETS[quoteInput.category]
  bookingTerms.creatorName = profile.creatorName.split('·')[0].trim()
  bookingTerms.projectSummary = `${isZh.value ? cat.zh : cat.en}${
    quoteInput.extraCharacters > 0
      ? isZh.value
        ? `（双毛/多角色 +${quoteInput.extraCharacters}）`
        : ` (+${quoteInput.extraCharacters} extra char)`
      : ''
  }`
  if (quoteInput.usageMultiplier >= 2) {
    bookingTerms.usageScopeZh = '商用买断授权（可印制周边售卖/企业宣传）'
    bookingTerms.usageScopeEn = 'Commercial / buyout license'
  } else if (quoteInput.usageMultiplier >= 1.5) {
    bookingTerms.usageScopeZh = '含兽聚无料印制 / 少量周边拼团授权（非商业盈利）'
    bookingTerms.usageScopeEn = 'Personal + con freebie printing license'
  } else {
    bookingTerms.usageScopeZh = '个人展示 / 社媒返图（非商用、禁二次转售）'
    bookingTerms.usageScopeEn = 'Personal display only (non-commercial)'
  }
  activeTab.value = 'agreement'
}

const agreementText = computed(() =>
  buildBookingConfirmationText(bookingTerms, quoteResult.value, isZh.value),
)

async function copyAgreement() {
  try {
    await navigator.clipboard.writeText(agreementText.value)
    copiedAgreement.value = true
    setTimeout(() => (copiedAgreement.value = false), 2000)
  } catch {
    // fallback ignored
  }
}
</script>

<template>
  <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Top Header + Tabs -->
    <section class="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-center gap-3">
          <span class="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <ClipboardList class="w-5 h-5" />
          </span>
          <div>
            <h1 class="text-xl sm:text-2xl font-extrabold text-stone-900">
              {{ t('约拍/约稿排单管家 · FurComm', 'Commission & Shoot Queue · FurComm') }}
            </h1>
            <p class="text-xs sm:text-sm text-stone-500">
              {{
                t(
                  '专为毛摄、画师与装师打造的纯本地排单看板：一键生成隐私打码「进度公示长图」、智能计算加急/商用报价与防鸽确认单。',
                  '100% browser-local queue board for fursuit photographers, artists & makers: privacy-masked PNG queue posters, quote calculator & anti-flaking agreements.',
                )
              }}
            </p>
          </div>
        </div>

        <!-- Tabs -->
        <div class="flex flex-wrap items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer"
            :class="activeTab === 'queue' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'"
            @click="activeTab = 'queue'"
          >
            <ClipboardList class="w-3.5 h-3.5" />
            {{ t('排单看板 & 公示图', 'Queue & Poster') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer"
            :class="activeTab === 'quote' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'"
            @click="activeTab = 'quote'"
          >
            <Calculator class="w-3.5 h-3.5" />
            {{ t('智能报价器', 'Quote Builder') }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer"
            :class="activeTab === 'agreement' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'"
            @click="activeTab = 'agreement'"
          >
            <FileCheck2 class="w-3.5 h-3.5" />
            {{ t('防鸽确认单', 'Booking Terms') }}
          </button>
        </div>
      </div>

      <!-- Finance & Stage Summary Bar -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-100">
        <div class="rounded-2xl bg-stone-50 border border-stone-200/70 p-3.5">
          <p class="text-[11px] font-bold text-stone-500">{{ t('进行中排单', 'Active Slots') }}</p>
          <p class="text-xl font-extrabold text-stone-900 mt-0.5 font-mono">{{ finance.activeCount }}</p>
        </div>
        <div class="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-3.5">
          <p class="text-[11px] font-bold text-emerald-700">{{ t('累计已交付', 'Delivered') }}</p>
          <p class="text-xl font-extrabold text-emerald-800 mt-0.5 font-mono">{{ finance.deliveredCount }}</p>
        </div>
        <div class="rounded-2xl bg-amber-50/70 border border-amber-200/70 p-3.5">
          <p class="text-[11px] font-bold text-amber-800">{{ t('已收定金/全款', 'Collected') }}</p>
          <p class="text-xl font-extrabold text-amber-900 mt-0.5 font-mono">¥{{ finance.collectedAmount }}</p>
        </div>
        <div class="rounded-2xl bg-sky-50/70 border border-sky-200/70 p-3.5">
          <p class="text-[11px] font-bold text-sky-700">{{ t('待结尾款', 'Pending Balance') }}</p>
          <p class="text-xl font-extrabold text-sky-900 mt-0.5 font-mono">¥{{ finance.remainingAmount }}</p>
        </div>
      </div>
    </section>

    <!-- TAB 1: QUEUE BOARD & POSTER -->
    <div v-if="activeTab === 'queue'" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left: Order List -->
      <section class="lg:col-span-8 space-y-4">
        <!-- Quick Add Order Card -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h2 class="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
            <Plus class="w-4 h-4 text-amber-600" />
            {{ t('新增排单记录', 'Add New Slot') }}
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <input
              v-model="newOrder.clientName"
              type="text"
              class="px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
              :placeholder="t('委托方/毛毛昵称（例：@白茶狐）*', 'Client / Fursuiter Handle *')"
            />
            <select
              v-model="newOrder.category"
              class="px-3 py-2 rounded-xl border border-stone-200 bg-white focus:border-amber-500 focus:outline-none"
              @change="onNewOrderCategoryChange"
            >
              <option v-for="[key, meta] in categoryList" :key="key" :value="key">
                {{ t(meta.zh, meta.en) }}
              </option>
            </select>
            <input
              v-model="newOrder.title"
              type="text"
              class="px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
              :placeholder="t('项目备注（例：极兽聚D1场照15张）', 'Project summary')"
            />
            <div class="flex items-center gap-2">
              <label class="flex-1 flex items-center gap-1 px-2.5 py-2 rounded-xl border border-stone-200">
                <span class="text-stone-400 font-bold">¥</span>
                <input
                  v-model.number="newOrder.totalPrice"
                  type="number"
                  min="0"
                  class="w-full focus:outline-none font-mono"
                  :placeholder="t('总价', 'Total')"
                />
              </label>
              <label class="flex-1 flex items-center gap-1 px-2.5 py-2 rounded-xl border border-stone-200">
                <span class="text-stone-400 text-[11px]">{{ t('定', 'Dep') }}</span>
                <input
                  v-model.number="newOrder.depositAmount"
                  type="number"
                  min="0"
                  class="w-full focus:outline-none font-mono"
                  :placeholder="t('定金', 'Deposit')"
                />
              </label>
            </div>
            <input
              v-model="newOrder.dueDate"
              type="date"
              class="px-3 py-2 rounded-xl border border-stone-200 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="button"
              :disabled="!newOrder.clientName.trim()"
              class="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white font-extrabold transition cursor-pointer"
              @click="addOrder"
            >
              <Plus class="w-4 h-4" />
              {{ t('加入排单', 'Add Slot') }}
            </button>
          </div>
        </div>

        <!-- Filter Pills -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-for="tab in ([
                { id: 'all', zh: `全部 (${orders.length})`, en: `All (${orders.length})` },
                { id: 'queued', zh: `排队 (${finance.queuedCount})`, en: `Queued (${finance.queuedCount})` },
                { id: 'sketching', zh: `草稿/初选 (${finance.sketchingCount})`, en: `Draft (${finance.sketchingCount})` },
                { id: 'polishing', zh: `精修/细化 (${finance.polishingCount})`, en: `Polishing (${finance.polishingCount})` },
                { id: 'delivered', zh: `已交付 (${finance.deliveredCount})`, en: `Delivered (${finance.deliveredCount})` },
              ] as const)"
              :key="tab.id"
              type="button"
              class="px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer"
              :class="
                stageFilter === tab.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white border border-stone-200 text-stone-600 hover:border-stone-300'
              "
              @click="stageFilter = tab.id"
            >
              {{ t(tab.zh, tab.en) }}
            </button>
          </div>

          <button
            v-if="orders.length === 0"
            type="button"
            class="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:underline cursor-pointer"
            @click="resetSamples"
          >
            <RotateCcw class="w-3.5 h-3.5" />
            {{ t('恢复演示排单', 'Restore Demo Orders') }}
          </button>
        </div>

        <!-- Order Cards -->
        <div class="space-y-3">
          <div
            v-for="(order, idx) in filteredOrders"
            :key="order.id"
            class="rounded-2xl bg-white border border-stone-200 p-4 shadow-xs space-y-3 hover:border-amber-300 transition"
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="space-y-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-mono text-xs font-extrabold">
                    #{{ String(idx + 1).padStart(2, '0') }}
                  </span>
                  <span class="font-extrabold text-sm text-stone-900">
                    {{ order.clientName }}
                  </span>
                  <span v-if="profile.maskClientNames" class="text-[11px] text-stone-400 font-mono">
                    ({{ t('公示打码:', 'Poster:') }} {{ maskClientName(order.clientName) }})
                  </span>
                  <span class="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[11px] font-semibold">
                    {{ t(CATEGORY_PRESETS[order.category].zh, CATEGORY_PRESETS[order.category].en) }}
                  </span>
                </div>
                <p class="text-xs text-stone-600">
                  {{ order.title }}
                  <span v-if="order.dueDate" class="ml-2 font-mono text-stone-400">· ETA {{ order.dueDate }}</span>
                </p>
                <p v-if="order.notes" class="text-[11px] text-stone-400">{{ order.notes }}</p>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer"
                  :class="paymentBadge(order.paymentStatus).cls"
                  :title="t('点击切换收款状态', 'Click to cycle payment status')"
                  @click="cyclePayment(order)"
                >
                  {{ paymentBadge(order.paymentStatus).label }} · ¥{{ order.totalPrice }}
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-zinc-900 hover:bg-amber-600 text-white transition cursor-pointer"
                  :title="t('点击推进到下一阶段', 'Click to advance stage')"
                  @click="advanceStage(order)"
                >
                  {{ stageLabel(order) }}
                  <ArrowRight class="w-3 h-3" />
                </button>
                <button
                  type="button"
                  class="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  :title="t('删除', 'Delete')"
                  @click="deleteOrder(order.id)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <!-- Visual Progress Bar -->
            <div class="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="
                  order.stage === 'delivered'
                    ? 'bg-emerald-500'
                    : order.stage === 'polishing'
                      ? 'bg-amber-500'
                      : order.stage === 'sketching'
                        ? 'bg-sky-500'
                        : 'bg-stone-400'
                "
                :style="{ width: `${stageProgressPercent(order.stage)}%` }"
              />
            </div>
          </div>

          <div
            v-if="filteredOrders.length === 0"
            class="rounded-2xl bg-white border border-dashed border-stone-300 p-10 text-center text-xs text-stone-500"
          >
            {{ t('当前筛选下没有排单记录。可以在上方新增排单，或切换「全部」查看。', 'No orders in this filter.') }}
          </div>
        </div>
      </section>

      <!-- Right: Studio Poster Settings & Backup -->
      <aside class="lg:col-span-4 space-y-4">
        <div class="rounded-2xl bg-zinc-950 text-white p-5 space-y-4 shadow-md">
          <div class="space-y-1">
            <h2 class="text-sm font-extrabold flex items-center gap-2">
              <ImageDown class="w-4 h-4 text-amber-400" />
              {{ t('导出排单进度公示长图 PNG', 'Export Public Queue Poster PNG') }}
            </h2>
            <p class="text-xs text-zinc-400">
              {{ t('适合直接发 QQ 空间 / 微博 / 小红书 / 接单群，自动给客户昵称打码保护隐私。', 'Ready for QQ Zone, Weibo, Xiaohongshu or Discord with automatic client privacy masking.') }}
            </p>
          </div>

          <div class="space-y-2.5 text-xs">
            <label class="block space-y-1">
              <span class="text-zinc-400 font-semibold">{{ t('主页/接单招牌名称', 'Studio / Creator Name') }}</span>
              <input
                v-model="profile.creatorName"
                type="text"
                class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:border-amber-400 focus:outline-none"
              />
            </label>
            <label class="block space-y-1">
              <span class="text-zinc-400 font-semibold">{{ t('当前接单状态', 'Slot Status') }}</span>
              <select
                v-model="profile.openStatus"
                class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
              >
                <option value="open">🟢 {{ t('开放接单中 (OPEN)', 'Open for Commissions') }}</option>
                <option value="waitlist">🟡 {{ t('仅接排期/候补 (WAITLIST)', 'Waitlist Only') }}</option>
                <option value="closed">🔴 {{ t('暂时截单闭关 (CLOSED)', 'Closed') }}</option>
              </select>
            </label>
            <label class="block space-y-1">
              <span class="text-zinc-400 font-semibold">{{ t('联系提示 / 公告', 'Contact / Notice') }}</span>
              <input
                v-model="profile.contactHint"
                type="text"
                class="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white focus:border-amber-400 focus:outline-none"
              />
            </label>
            <div class="space-y-1.5 pt-1">
              <label class="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input v-model="profile.maskClientNames" type="checkbox" class="rounded accent-amber-500" />
                <span>{{ t('公示图自动打码客户昵称（如 @白*狐）', 'Privacy-mask client handles') }}</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input v-model="profile.includeDeliveredInPoster" type="checkbox" class="rounded accent-amber-500" />
                <span>{{ t('公示图中一并展示「已交付」记录', 'Include delivered orders') }}</span>
              </label>
            </div>
          </div>

          <button
            type="button"
            class="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm transition cursor-pointer"
            @click="downloadQueuePoster"
          >
            <ImageDown class="w-4 h-4" />
            {{ t('一键下载 1080px 进度公示图', 'Download 1080px Queue Poster') }}
          </button>
        </div>

        <!-- Local JSON Backup -->
        <div class="rounded-2xl bg-white border border-stone-200 p-4 space-y-3 shadow-xs">
          <h3 class="text-xs font-extrabold text-stone-800">
            💾 {{ t('本地数据备份与迁移（不经服务器）', 'Local JSON Backup & Restore') }}
          </h3>
          <p class="text-[11px] text-stone-500 leading-relaxed">
            {{ t('排单数据自动保存在当前浏览器；换电脑或清缓存前可导出 JSON 备份文件。', 'Orders are auto-saved in browser localStorage. Export JSON before switching devices.') }}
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
            <input ref="importInputRef" type="file" accept=".json,application/json" class="hidden" @change="onImportJson" />
          </div>
          <p v-if="importNotice" class="text-[11px] font-bold text-emerald-700">{{ importNotice }}</p>
        </div>
      </aside>
    </div>

    <!-- TAB 2: SMART QUOTE CALCULATOR -->
    <div v-else-if="activeTab === 'quote'" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section class="lg:col-span-7 rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-5">
        <div class="space-y-2">
          <h2 class="text-sm font-extrabold text-stone-900">
            1. {{ t('选择约拍 / 约稿 / 兽装品类', 'Select Commission Category') }}
          </h2>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              v-for="[key, meta] in categoryList"
              :key="key"
              type="button"
              class="p-2.5 rounded-xl border text-left transition cursor-pointer"
              :class="
                quoteInput.category === key
                  ? 'border-amber-500 bg-amber-50 text-amber-950'
                  : 'border-stone-200 hover:border-stone-300 text-stone-700'
              "
              @click="selectQuoteCategory(key)"
            >
              <p class="text-xs font-extrabold">{{ t(meta.zh, meta.en) }}</p>
              <p class="text-[11px] font-mono text-stone-500 mt-0.5">¥{{ meta.suggestedPrice }}+</p>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('基础单价 (¥)', 'Base Price (¥)') }}</span>
            <input
              v-model.number="quoteInput.basePrice"
              type="number"
              min="0"
              step="10"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold"
            />
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('复杂花纹/翅膀/道具/多套服装加价 (¥)', 'Complexity / Props Add-on (¥)') }}</span>
            <input
              v-model.number="quoteInput.complexityAddOn"
              type="number"
              min="0"
              step="20"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold"
            />
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('额外加毛 / 同框角色数', 'Extra Fursuiters / Characters') }}</span>
            <input
              v-model.number="quoteInput.extraCharacters"
              type="number"
              min="0"
              max="10"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono text-sm font-bold"
            />
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('加急倍率', 'Rush Multiplier') }}</span>
            <select
              v-model.number="quoteInput.rushMultiplier"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-white font-bold"
            >
              <option :value="1">{{ t('正常排期 (1.0×)', 'Standard Queue (1.0×)') }}</option>
              <option :value="1.3">{{ t('小加急 / 7天内出图 (1.3×)', 'Fast Track (1.3×)') }}</option>
              <option :value="1.5">{{ t('展前加急插队 (1.5×)', 'Pre-Con Rush (1.5×)') }}</option>
              <option :value="2">{{ t('24-48小时特急买断档 (2.0×)', 'Express 48h (2.0×)') }}</option>
            </select>
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('授权范围 / 商用倍率', 'Usage & Rights') }}</span>
            <select
              v-model.number="quoteInput.usageMultiplier"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-white font-bold"
            >
              <option :value="1">{{ t('个人展示 / 社媒返图 (1.0×)', 'Personal Display (1.0×)') }}</option>
              <option :value="1.5">{{ t('兽聚无料印制 / 拼团周边 (1.5×)', 'Con Freebies / Group Print (1.5×)') }}</option>
              <option :value="2">{{ t('商用 / 买断版权 / 禁公开展示 (2.0×)', 'Commercial / Buyout (2.0×)') }}</option>
            </select>
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-700">{{ t('定金比例', 'Deposit Split') }}</span>
            <select
              v-model.number="quoteInput.depositRatio"
              class="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-white font-bold"
            >
              <option :value="0.3">{{ t('30% 定金 + 70% 尾款', '30% Deposit / 70% Balance') }}</option>
              <option :value="0.5">{{ t('50% 定金 + 50% 尾款（推荐）', '50% Deposit / 50% Balance') }}</option>
              <option :value="1">{{ t('100% 全款排单', '100% Upfront') }}</option>
            </select>
          </label>
        </div>
      </section>

      <!-- Live Quote Summary Card -->
      <aside class="lg:col-span-5 rounded-3xl bg-zinc-950 text-white p-6 space-y-4 shadow-lg">
        <p class="text-xs font-bold text-amber-400 uppercase tracking-wider">
          {{ t('透明报价明细单', 'Itemized Quote Summary') }}
        </p>

        <div class="space-y-2 text-xs text-zinc-300 border-b border-zinc-800 pb-4">
          <div class="flex justify-between">
            <span>{{ t('基础项目费', 'Base Price') }}</span>
            <span class="font-mono">¥{{ quoteResult.baseSubtotal }}</span>
          </div>
          <div v-if="quoteResult.extraCharCost > 0" class="flex justify-between">
            <span>{{ t(`额外角色 ×${quoteInput.extraCharacters} (70%)`, `Extra Characters ×${quoteInput.extraCharacters}`) }}</span>
            <span class="font-mono">+¥{{ quoteResult.extraCharCost }}</span>
          </div>
          <div v-if="quoteResult.complexityAddOn > 0" class="flex justify-between">
            <span>{{ t('复杂花纹/道具加价', 'Complexity Add-on') }}</span>
            <span class="font-mono">+¥{{ quoteResult.complexityAddOn }}</span>
          </div>
          <div v-if="quoteResult.rushFee > 0" class="flex justify-between text-amber-300">
            <span>{{ t(`加急插队费 (${quoteInput.rushMultiplier}×)`, `Rush Fee (${quoteInput.rushMultiplier}×)`) }}</span>
            <span class="font-mono">+¥{{ quoteResult.rushFee }}</span>
          </div>
          <div v-if="quoteResult.usageFee > 0" class="flex justify-between text-sky-300">
            <span>{{ t(`授权/买断加价 (${quoteInput.usageMultiplier}×)`, `License Fee (${quoteInput.usageMultiplier}×)`) }}</span>
            <span class="font-mono">+¥{{ quoteResult.usageFee }}</span>
          </div>
        </div>

        <div class="flex items-baseline justify-between">
          <span class="text-sm font-bold text-zinc-200">{{ t('最终合计总价', 'Final Total') }}</span>
          <span class="text-3xl font-extrabold text-amber-400 font-mono">¥{{ quoteResult.finalTotal }}</span>
        </div>

        <div class="grid grid-cols-2 gap-2.5 text-center">
          <div class="rounded-xl bg-zinc-900 border border-zinc-800 p-3">
            <p class="text-[11px] text-zinc-400">{{ t('锁单定金', 'Deposit') }}</p>
            <p class="text-lg font-extrabold text-emerald-400 font-mono">¥{{ quoteResult.depositAmount }}</p>
          </div>
          <div class="rounded-xl bg-zinc-900 border border-zinc-800 p-3">
            <p class="text-[11px] text-zinc-400">{{ t('交付前尾款', 'Final Balance') }}</p>
            <p class="text-lg font-extrabold text-white font-mono">¥{{ quoteResult.balanceAmount }}</p>
          </div>
        </div>

        <div class="flex flex-col gap-2 pt-2">
          <button
            type="button"
            class="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs sm:text-sm transition cursor-pointer"
            @click="syncQuoteToAgreement"
          >
            📝 {{ t('带入报价 → 生成防鸽约单确认函', 'Generate Anti-Flaking Agreement') }}
          </button>
          <button
            type="button"
            class="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold text-xs transition cursor-pointer"
            @click="pushQuoteToQueue"
          >
            📋 {{ t('带入排单表单', 'Prefill New Queue Slot') }}
          </button>
        </div>
      </aside>
    </div>

    <!-- TAB 3: ANTI-FLAKING BOOKING CONFIRMATION -->
    <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section class="lg:col-span-5 rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-3 text-xs">
        <h2 class="text-sm font-extrabold text-stone-900">
          {{ t('自定义防鸽约单条款', 'Customize Booking Terms') }}
        </h2>
        <label class="block space-y-1">
          <span class="font-bold text-stone-600">{{ t('接单方（摄影/画师/装师）', 'Creator Name') }}</span>
          <input
            v-model="bookingTerms.creatorName"
            type="text"
            class="w-full px-3 py-2 rounded-xl border border-stone-200"
          />
        </label>
        <label class="block space-y-1">
          <span class="font-bold text-stone-600">{{ t('委托方（毛毛/金主）', 'Client Name') }}</span>
          <input
            v-model="bookingTerms.clientName"
            type="text"
            class="w-full px-3 py-2 rounded-xl border border-stone-200"
          />
        </label>
        <label class="block space-y-1">
          <span class="font-bold text-stone-600">{{ t('约单内容摘要', 'Project Summary') }}</span>
          <input
            v-model="bookingTerms.projectSummary"
            type="text"
            class="w-full px-3 py-2 rounded-xl border border-stone-200"
          />
        </label>
        <div class="grid grid-cols-2 gap-2.5">
          <label class="space-y-1">
            <span class="font-bold text-stone-600">{{ t('档期/截稿日', 'Schedule / ETA') }}</span>
            <input
              v-model="bookingTerms.scheduleOrDeadline"
              type="text"
              class="w-full px-3 py-2 rounded-xl border border-stone-200"
            />
          </label>
          <label class="space-y-1">
            <span class="font-bold text-stone-600">{{ t('免费小改次数', 'Free Revisions') }}</span>
            <input
              v-model.number="bookingTerms.freeRevisions"
              type="number"
              min="0"
              max="10"
              class="w-full px-3 py-2 rounded-xl border border-stone-200 font-mono"
            />
          </label>
        </div>
        <label class="block space-y-1">
          <span class="font-bold text-stone-600">{{ t('补充备注', 'Extra Notes') }}</span>
          <textarea
            v-model="bookingTerms.extraNote"
            rows="2"
            class="w-full px-3 py-2 rounded-xl border border-stone-200"
          />
        </label>
        <label class="flex items-center gap-2 pt-1 cursor-pointer font-semibold text-stone-700">
          <input v-model="bookingTerms.allowPublicDisplay" type="checkbox" class="rounded accent-amber-600" />
          <span>{{ t('允许接单方打水印公开展示作品', 'Allow watermarked portfolio display') }}</span>
        </label>
      </section>

      <section class="lg:col-span-7 rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-extrabold text-stone-900">
            {{ t('确认函预览（复制发给 QQ / 微信 / 微博直接核对）', 'Confirmation Preview (Ready to Paste)') }}
          </h2>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold transition cursor-pointer"
            @click="copyAgreement"
          >
            <Check v-if="copiedAgreement" class="w-3.5 h-3.5" />
            <Copy v-else class="w-3.5 h-3.5" />
            {{ copiedAgreement ? t('已复制确认函！', 'Copied!') : t('一键复制全文', 'Copy Agreement') }}
          </button>
        </div>

        <pre class="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-stone-800 bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5">{{ agreementText }}</pre>
      </section>
    </div>
  </main>
</template>
