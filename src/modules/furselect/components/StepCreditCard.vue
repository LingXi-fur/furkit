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
      selectedCount: includeSelectedCount.value ? props.store.selectedCount.value : undefined,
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
            :placeholder="t('例：极兽聚 2026', 'e.g. SuperFurryFusion 2026')"
            class="w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
          />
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
        {{ t(`附带本次已选张数（当前 ${store.selectedCount.value} 张）`, `Include selected count (${store.selectedCount.value})`) }}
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
