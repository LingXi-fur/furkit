<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Copy, Sparkles } from 'lucide-vue-next'
import { buildCreditText, CREDIT_TEMPLATES } from '../core/creditBuilder'
import type { FurSelectStore } from '../composables/useFurSelect'
import { useLocale } from '../../../i18n'

const props = defineProps<{
  store: FurSelectStore
}>()

const { t, isZh } = useLocale()
const copied = ref(false)
const includeSelectedCount = ref(true)

const generatedText = computed(() =>
  buildCreditText(
    {
      ...props.store.creditInfo,
      selectedCount: includeSelectedCount.value ? props.store.scopedSelectedCount.value : undefined,
    },
    props.store.creditTemplate.value,
  ),
)

async function handleCopyCredit() {
  await navigator.clipboard.writeText(generatedText.value)
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 2000)
}
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <!-- Form Panel -->
    <div class="lg:col-span-6 rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div>
        <h2 class="text-lg font-bold text-stone-900">
          {{ t('返图署名信息填写', 'Delivery Credit Details') }}
        </h2>
        <p class="text-xs text-stone-500 mt-0.5">
          {{
            t(
              '填一次摄影师署名后浏览器会自动记住，下次返图只需改毛毛与装师即可一键发给对方。',
              'Your photographer handle & event name are saved locally for future shoots.',
            )
          }}
        </p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">🐾 {{ t('出镜毛毛（ID / 昵称）', 'Fursuiter Handle') }}</span>
          <input
            v-model="store.creditInfo.fursuiter"
            type="text"
            :placeholder="t('例：@白茶狐', 'e.g. @ArcticFox')"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </label>

        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">✨ {{ t('设子 / 角色名（可选）', 'Fursona Name (Optional)') }}</span>
          <input
            v-model="store.creditInfo.characterName"
            type="text"
            :placeholder="t('例：雪团', 'e.g. Snowball')"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </label>

        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">🧵 {{ t('装师 / 工作室', 'Fursuit Maker') }}</span>
          <input
            v-model="store.creditInfo.maker"
            type="text"
            :placeholder="t('例：绒绒星工坊', 'e.g. FluffyStar Studio')"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </label>

        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">📸 {{ t('摄影（自动记忆）', 'Photographer (Saved)') }}</span>
          <input
            v-model="store.creditInfo.photographer"
            type="text"
            :placeholder="t('例：@星野毛摄', 'e.g. @HoshinoPhoto')"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </label>
      </div>

      <div class="space-y-2">
        <label class="inline-flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
          <input
            v-model="store.creditInfo.sameEditorAsPhotographer"
            type="checkbox"
            class="rounded accent-amber-600"
          />
          {{ t('后期调色同摄影师（合并显示为「摄影/后期」）', 'Retouching by same photographer (Photo & Edit)') }}
        </label>

        <label v-if="!store.creditInfo.sameEditorAsPhotographer" class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">🎨 {{ t('后期 / 精修', 'Editor / Retoucher') }}</span>
          <input
            v-model="store.creditInfo.editor"
            type="text"
            :placeholder="t('例：@调色小狼', 'e.g. @WolfEdit')"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </label>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-stone-100">
        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">🎪 {{ t('兽聚 / 拍摄活动', 'Event / Convention') }}</span>
          <input
            v-model="store.creditInfo.eventName"
            type="text"
            :placeholder="t('例：极兽聚 2026 / 冬兽聚 / 你好兽聚', 'e.g. SuperFurryFusion 2026')"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
          <div class="flex flex-wrap gap-1 mt-1.5">
            <button
              v-for="ev in ['极兽聚 2026', '冬兽聚 2026', '你好兽聚 2026', '万兽吉', '得闲兽聚']"
              :key="ev"
              type="button"
              class="px-2 py-0.5 rounded bg-stone-100 hover:bg-amber-100 text-[10px] font-semibold text-stone-600 hover:text-amber-950 cursor-pointer"
              @click="store.creditInfo.eventName = ev"
            >
              {{ ev }}
            </button>
          </div>
        </label>

        <label class="block">
          <span class="block text-xs font-medium text-stone-600 mb-1">📅 {{ t('拍摄日期', 'Date') }}</span>
          <input
            v-model="store.creditInfo.shootDate"
            type="date"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
        </label>
      </div>

      <!-- Optional Netdisk Delivery Link + Extraction Code (Quark / Baidu / CowTransfer) -->
      <div class="rounded-xl bg-stone-50 border border-stone-200/80 p-3.5 space-y-2.5">
        <span class="block text-xs font-bold text-stone-700">
          📦 {{ t('附带高清原图网盘交付链接（可选：夸克 / 百度 / 奶牛快传）', 'Cloud Delivery Link (Optional)') }}
        </span>
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <select
            v-model="store.creditInfo.deliveryPlatform"
            class="sm:col-span-3 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-semibold text-stone-700"
          >
            <option value="夸克网盘">夸克网盘</option>
            <option value="百度网盘">百度网盘</option>
            <option value="奶牛快传">奶牛快传</option>
            <option value="蓝奏云">蓝奏云</option>
            <option value="Google Drive">Google Drive</option>
          </select>
          <input
            v-model="store.creditInfo.deliveryLink"
            type="url"
            :placeholder="t('粘贴网盘分享链接...', 'Paste share URL...')"
            class="sm:col-span-6 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
          />
          <input
            v-model="store.creditInfo.deliveryCode"
            type="text"
            :placeholder="t('提取码（可选）', 'Code')"
            class="sm:col-span-3 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-mono focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      <label class="block">
        <span class="block text-xs font-medium text-stone-600 mb-1">🏷️ {{ t('自定义话题标签（空格分隔，社交模板生效）', 'Custom Hashtags (Space separated)') }}</span>
        <input
          v-model="store.creditInfo.customTags"
          type="text"
          :placeholder="t('留空自动填入：furry 兽装 兽聚返图', 'Leave blank for default Fursuit tags')"
          class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
        />
      </label>

      <label class="block">
        <span class="block text-xs font-medium text-stone-600 mb-1">💬 {{ t('返图备注 / 授权说明', 'Extra Note / Usage Permission') }}</span>
        <input
          v-model="store.creditInfo.extraNote"
          type="text"
          :placeholder="t('例：可自由发布动态，禁商用及二次改色', 'e.g. Free to repost with credits!')"
          class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
        />
      </label>

      <label class="inline-flex items-center gap-2 text-xs text-stone-600 cursor-pointer">
        <input v-model="includeSelectedCount" type="checkbox" class="rounded accent-amber-600" />
        {{ t(`附带本次已选张数（当前 ${store.scopedSelectedCount.value} 张）`, `Include selected count (${store.scopedSelectedCount.value})`) }}
      </label>
    </div>

    <!-- Template Picker & Live Output Card -->
    <div class="lg:col-span-6 space-y-4">
      <div class="rounded-2xl bg-white border border-stone-200 p-5 shadow-xs space-y-3">
        <span class="block text-xs font-bold uppercase tracking-wider text-stone-500">
          {{ t('选择返图平台风格模板', 'Choose Credit Format Template') }}
        </span>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            v-for="tpl in CREDIT_TEMPLATES"
            :key="tpl.id"
            type="button"
            class="text-left p-3 rounded-xl border transition cursor-pointer"
            :class="
              store.creditTemplate.value === tpl.id
                ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/30'
                : 'border-stone-200 hover:bg-stone-50'
            "
            @click="store.creditTemplate.value = tpl.id"
          >
            <p class="text-sm font-bold text-stone-900">
              {{ isZh ? tpl.labelZh : tpl.labelEn }}
            </p>
            <p class="text-xs text-stone-500 mt-0.5">
              {{ isZh ? tpl.descriptionZh : tpl.descriptionEn }}
            </p>
          </button>
        </div>
      </div>

      <div class="rounded-2xl bg-zinc-900 text-zinc-100 p-5 sm:p-6 shadow-md space-y-4">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2 text-amber-400 text-xs font-bold tracking-wide uppercase">
            <Sparkles class="w-4 h-4" />
            {{ t('实时署名预览（可直接发给毛毛）', 'Live Credit Preview') }}
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs sm:text-sm transition cursor-pointer"
            @click="handleCopyCredit"
          >
            <Check v-if="copied" class="w-4 h-4" />
            <Copy v-else class="w-4 h-4" />
            {{ copied ? t('已复制到剪贴板！', 'Copied!') : t('一键复制署名', 'Copy Credits') }}
          </button>
        </div>

        <pre
          class="rounded-xl bg-zinc-950/90 border border-zinc-800 p-4 text-sm text-zinc-100 whitespace-pre-wrap leading-relaxed font-sans"
        >{{ generatedText }}</pre>
      </div>
    </div>
  </div>
</template>
