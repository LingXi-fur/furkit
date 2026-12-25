<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Backpack,
  Check,
  Copy,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-vue-next'
import { useLocale } from '../../i18n'

type SuitType = 'fullsuit' | 'partial' | 'head-only'
type TripMode = 'day' | 'overnight'

interface PackItem {
  id: string
  category: 'suit' | 'cooling' | 'care' | 'con' | 'photo' | 'handler' | 'custom'
  zh: string
  en: string
  requiredFor?: SuitType[]
  overnightOnly?: boolean
  photoOnly?: boolean
  handlerOnly?: boolean
}

const BASE_ITEMS: PackItem[] = [
  // Suit body
  { id: 'head', category: 'suit', zh: '毛头（检查眼睛/磁吸配饰完好）', en: 'Fursuit Head (check eyes & magnetic props)' },
  { id: 'paws', category: 'suit', zh: '毛爪（左右一对）', en: 'Hand Paws (pair)' },
  { id: 'tail', category: 'suit', zh: '尾巴 + 腰带/皮带', en: 'Tail + Belt / Kidney Belt', requiredFor: ['fullsuit', 'partial'] },
  { id: 'bodysuit', category: 'suit', zh: '连体兽身（检查拉链顺滑）', en: 'Bodysuit (check zipper)', requiredFor: ['fullsuit'] },
  { id: 'padding', category: 'suit', zh: '兽腿垫棉 / 兽装内衬', en: 'Digitigrade Padding / Pillows', requiredFor: ['fullsuit'] },
  { id: 'feet', category: 'suit', zh: '脚爪 + 室内外鞋套/底垫', en: 'Feet Paws + Outdoor Sandals', requiredFor: ['fullsuit', 'partial'] },
  { id: 'sleeve', category: 'suit', zh: '臂套 / 搭配日常服装', en: 'Arm Sleeves & Casual Outfit', requiredFor: ['partial'] },

  // Cooling & comfort
  { id: 'balaclava', category: 'cooling', zh: '速干吸汗头套（建议带 2 个换洗）', en: 'Balaclava / Head Sock (bring 2)' },
  { id: 'underarmour', category: 'cooling', zh: '速干紧身打底衣裤（防闷汗粘毛）', en: 'Moisture-Wicking UnderArmour', requiredFor: ['fullsuit'] },
  { id: 'fan', category: 'cooling', zh: '便携小风扇 / 挂脖风扇（充满电！）', en: 'Neck / Handheld Fan (charged!)' },
  { id: 'powerbank', category: 'cooling', zh: '大容量充电宝 + 快充线', en: 'Power Bank + Cables' },
  { id: 'water', category: 'cooling', zh: '吸管水杯 + 电解质水/宝矿力', en: 'Straw Bottle + Electrolytes' },
  { id: 'antifog', category: 'cooling', zh: '眼镜防雾湿巾 / 吸汗额头贴', en: 'Anti-fog Wipes / Sweat Pads' },

  // Care & emergency
  { id: 'brush', category: 'care', zh: '钢针排梳 / 宠物顺毛梳', en: 'Slicker Brush / Fur Comb' },
  { id: 'spray', category: 'care', zh: '75% 酒精除味消毒喷雾（分装瓶）', en: 'Fursuit Disinfectant Spray' },
  { id: 'repair', category: 'care', zh: '应急针线包 + 别针 + 备用心爱配饰', en: 'Mini Sewing Kit & Safety Pins' },
  { id: 'bag', category: 'care', zh: '超大透气收纳袋 / 毛箱', en: 'Large Breathable Suit Bag / Tote' },
  { id: 'dry', category: 'care', zh: '吹风机（冷风档）/ 折叠晾衣架', en: 'Cool-Air Dryer / Hanger', overnightOnly: true },

  // Con & social
  { id: 'ticket', category: 'con', zh: '身份证 + 展会电子票二维码', en: 'ID Card + Convention Ticket' },
  { id: 'badge', category: 'con', zh: '挂绳兽名牌（带社媒二维码方便返图！）', en: 'Fursuit Badge + Lanyard' },
  { id: 'freebies', category: 'con', zh: '交换用无料（吧唧/贴纸/明信片）', en: 'Freebies / Stickers / Cards to Trade' },
  { id: 'clothes', category: 'con', zh: '出毛后换洗干爽衣物 + 拖鞋', en: 'Fresh Dry Clothes & Slippers', overnightOnly: true },

  // Optional Photographer Kit
  { id: 'cam', category: 'photo', zh: '相机机身 + 常用人像镜头（35/50/85mm）', en: 'Camera Body + Portrait Lenses', photoOnly: true },
  { id: 'sd', category: 'photo', zh: '高速 SD 卡（已清空格式化）+ 备用电池', en: 'Formatted SD Cards + Spare Batteries', photoOnly: true },
  { id: 'flash', category: 'photo', zh: '机顶闪光灯 / 便携 LED 补光棒', en: 'Speedlight / Portable LED Light', photoOnly: true },
  { id: 'cloth', category: 'photo', zh: '镜头纸 / 气吹', en: 'Lens Cloth / Blower', photoOnly: true },

  // Optional Handler Kit
  { id: 'h-bag', category: 'handler', zh: '毛保双肩包（替毛毛装手机/钥匙/水）', en: 'Handler Backpack (phone/keys/water)', handlerOnly: true },
  { id: 'h-towel', category: 'handler', zh: '干湿纸巾 + 降温冰凉贴', en: 'Tissues + Cooling Patches', handlerOnly: true },
  { id: 'h-card', category: 'handler', zh: '替毛毛发名片 / 记录摄影老师联系方式', en: 'Cards & Photographer Contact Notes', handlerOnly: true },
]

const STATE_KEY = 'furkit:furpack:v1'

interface SavedPackState {
  suitType: SuitType
  tripMode: TripMode
  includePhoto: boolean
  includeHandler: boolean
  checkedIds: string[]
  customItems: Array<{ id: string; text: string }>
}

function loadState(): SavedPackState {
  const fallback: SavedPackState = {
    suitType: 'fullsuit',
    tripMode: 'day',
    includePhoto: true,
    includeHandler: false,
    checkedIds: [],
    customItems: [],
  }
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(STATE_KEY)
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<SavedPackState>) } : fallback
  } catch {
    return fallback
  }
}

const { t, isZh } = useLocale()
const state = ref<SavedPackState>(loadState())
const newCustomText = ref('')
const copied = ref(false)

watch(
  state,
  (val) => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify(val))
  },
  { deep: true },
)

const activeItems = computed<PackItem[]>(() => {
  const filtered = BASE_ITEMS.filter((item) => {
    if (item.requiredFor && !item.requiredFor.includes(state.value.suitType)) return false
    if (item.overnightOnly && state.value.tripMode !== 'overnight') return false
    if (item.photoOnly && !state.value.includePhoto) return false
    if (item.handlerOnly && !state.value.includeHandler) return false
    return true
  })

  const customs: PackItem[] = state.value.customItems.map((c) => ({
    id: c.id,
    category: 'custom',
    zh: c.text,
    en: c.text,
  }))

  return [...filtered, ...customs]
})

const categories = computed(() => [
  { id: 'suit', titleZh: '🐾 兽装本体', titleEn: '🐾 Fursuit Parts' },
  { id: 'cooling', titleZh: '❄️ 降温与防暑', titleEn: '❄️ Cooling & Hydration' },
  { id: 'care', titleZh: '🧰 梳毛与应急', titleEn: '🧰 Grooming & Repair' },
  { id: 'con', titleZh: '🪪 参展与社交', titleEn: '🪪 Con & Social' },
  { id: 'photo', titleZh: '📸 毛摄器材包', titleEn: '📸 Photography Gear' },
  { id: 'handler', titleZh: '🛡️ 毛保协助包', titleEn: '🛡️ Handler Kit' },
  { id: 'custom', titleZh: '✨ 自定义物品', titleEn: '✨ Custom Items' },
] as const)

const checkedSet = computed(() => new Set(state.value.checkedIds))

const progress = computed(() => {
  const total = activeItems.value.length
  const done = activeItems.value.filter((i) => checkedSet.value.has(i.id)).length
  return {
    done,
    total,
    pct: total > 0 ? Math.round((done / total) * 100) : 0,
  }
})

function toggleItem(id: string) {
  if (checkedSet.value.has(id)) {
    state.value.checkedIds = state.value.checkedIds.filter((x) => x !== id)
  } else {
    state.value.checkedIds = [...state.value.checkedIds, id]
  }
}

function addCustomItem() {
  const txt = newCustomText.value.trim()
  if (!txt) return
  state.value.customItems.push({ id: `custom-${Date.now()}`, text: txt })
  newCustomText.value = ''
}

function removeCustomItem(id: string) {
  state.value.customItems = state.value.customItems.filter((c) => c.id !== id)
  state.value.checkedIds = state.value.checkedIds.filter((x) => x !== id)
}

function resetAllChecks() {
  state.value.checkedIds = []
}

async function copyAsChecklistText() {
  const lines: string[] = ['🧳 FurPack 兽聚出毛行李检查清单', '']
  for (const cat of categories.value) {
    const items = activeItems.value.filter((i) => i.category === cat.id)
    if (items.length === 0) continue
    lines.push(isZh.value ? cat.titleZh : cat.titleEn)
    for (const item of items) {
      const box = checkedSet.value.has(item.id) ? '[x]' : '[ ]'
      lines.push(`- ${box} ${isZh.value ? item.zh : item.en}`)
    }
    lines.push('')
  }
  await navigator.clipboard.writeText(lines.join('\n'))
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 1800)
}
</script>

<template>
  <section class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <!-- Header -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full mb-2">
          <Backpack class="w-3.5 h-3.5" />
          FurPack · {{ t('兽聚出毛防忘带智能清单', 'Smart Fursuit Convention Packing List') }}
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900">
          🧳 {{ t('出毛行李检查器 · 出发前打完勾绝不漏爪子', 'FurPack · Never Forget Paws or Fans') }}
        </h1>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 cursor-pointer"
          @click="copyAsChecklistText"
        >
          <Check v-if="copied" class="w-3.5 h-3.5 text-emerald-600" />
          <Copy v-else class="w-3.5 h-3.5" />
          {{ copied ? t('已复制清单', 'Copied!') : t('复制文字清单', 'Copy Text') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold text-stone-700 cursor-pointer"
          @click="resetAllChecks"
        >
          <RotateCcw class="w-3.5 h-3.5" />
          {{ t('重置勾选', 'Reset') }}
        </button>
      </div>
    </div>

    <!-- Preset Switches + Progress Bar -->
    <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-4">
      <div class="flex flex-wrap items-center gap-4 text-xs">
        <div class="flex items-center gap-1.5">
          <span class="font-bold text-stone-600">{{ t('兽装形态：', 'Suit:') }}</span>
          <button
            v-for="opt in [
              { id: 'fullsuit', zh: '全装', en: 'Fullsuit' },
              { id: 'partial', zh: '半装', en: 'Partial' },
              { id: 'head-only', zh: '仅毛头+爪', en: 'Head & Paws' },
            ] as const"
            :key="opt.id"
            type="button"
            class="px-3 py-1 rounded-lg font-bold border transition cursor-pointer"
            :class="state.suitType === opt.id ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'"
            @click="state.suitType = opt.id"
          >
            {{ t(opt.zh, opt.en) }}
          </button>
        </div>

        <div class="flex items-center gap-1.5">
          <span class="font-bold text-stone-600">{{ t('行程：', 'Trip:') }}</span>
          <button
            type="button"
            class="px-3 py-1 rounded-lg font-bold border transition cursor-pointer"
            :class="state.tripMode === 'day' ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'"
            @click="state.tripMode = 'day'"
          >
            {{ t('一日展', 'Day Trip') }}
          </button>
          <button
            type="button"
            class="px-3 py-1 rounded-lg font-bold border transition cursor-pointer"
            :class="state.tripMode === 'overnight' ? 'bg-stone-900 text-white border-stone-900' : 'bg-stone-50 text-stone-700 border-stone-200'"
            @click="state.tripMode = 'overnight'"
          >
            {{ t('跨城过夜/住酒店', 'Overnight Con') }}
          </button>
        </div>

        <label class="inline-flex items-center gap-1.5 font-semibold text-stone-700 cursor-pointer">
          <input v-model="state.includePhoto" type="checkbox" class="rounded accent-amber-600" />
          📸 {{ t('带相机拍毛', 'Photo Gear') }}
        </label>
        <label class="inline-flex items-center gap-1.5 font-semibold text-stone-700 cursor-pointer">
          <input v-model="state.includeHandler" type="checkbox" class="rounded accent-amber-600" />
          🛡️ {{ t('毛保包', 'Handler Kit') }}
        </label>
      </div>

      <!-- Progress Bar -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between text-xs font-bold">
          <span class="text-stone-700">
            {{
              progress.pct === 100
                ? t('🎉 全部装箱完成！可以快乐去兽聚啦！', '🎉 100% Packed! Ready for the con!')
                : t(`打包进度：已装好 ${progress.done} / ${progress.total} 项`, `Packed ${progress.done} / ${progress.total}`)
            }}
          </span>
          <span class="font-mono text-amber-700">{{ progress.pct }}%</span>
        </div>
        <div class="h-2.5 w-full rounded-full bg-stone-100 overflow-hidden">
          <div
            class="h-full rounded-full transition-all duration-300"
            :class="progress.pct === 100 ? 'bg-emerald-500' : 'bg-amber-500'"
            :style="{ width: `${progress.pct}%` }"
          />
        </div>
      </div>

      <!-- Add Custom Item -->
      <div class="flex gap-2 pt-1">
        <input
          v-model="newCustomText"
          type="text"
          :placeholder="t('补充个人专属物品（例：假发发网、隐形眼镜盒、定制小道具...）', 'Add custom item (e.g. props, contacts...)')"
          class="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          @keyup.enter="addCustomItem"
        />
        <button
          type="button"
          class="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold cursor-pointer"
          @click="addCustomItem"
        >
          <Plus class="w-4 h-4" />
          {{ t('添加', 'Add') }}
        </button>
      </div>
    </div>

    <!-- Categorized Checklist Cards -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <template v-for="cat in categories" :key="cat.id">
        <div
          v-if="activeItems.some((i) => i.category === cat.id)"
          class="rounded-2xl bg-white border border-stone-200 p-4 sm:p-5 shadow-xs space-y-2.5"
        >
          <h2 class="font-extrabold text-sm text-stone-900 pb-1.5 border-b border-stone-100">
            {{ isZh ? cat.titleZh : cat.titleEn }}
          </h2>

          <div
            v-for="item in activeItems.filter((i) => i.category === cat.id)"
            :key="item.id"
            class="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition cursor-pointer"
            :class="checkedSet.has(item.id) ? 'bg-emerald-50/70' : 'hover:bg-stone-50'"
            @click="toggleItem(item.id)"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <span
                class="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition"
                :class="
                  checkedSet.has(item.id)
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'bg-white border-stone-300 text-transparent'
                "
              >
                <Check class="w-3.5 h-3.5" />
              </span>
              <span
                class="text-xs sm:text-sm transition"
                :class="checkedSet.has(item.id) ? 'line-through text-stone-400' : 'text-stone-800 font-medium'"
              >
                {{ isZh ? item.zh : item.en }}
              </span>
            </div>

            <button
              v-if="item.category === 'custom'"
              type="button"
              class="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
              @click.stop="removeCustomItem(item.id)"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>
