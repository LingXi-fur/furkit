<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Copy } from 'lucide-vue-next'
import { useLocale } from '../../../i18n'
import { fieldLabel } from '../core/fieldRoster'
import { buildReturnPhotoDm, deliveryCount, initialDeliveryCount, type DeliveryRow } from '../core/deliveryTracker'

const props = defineProps<{ row: DeliveryRow; eventName: string; photographer: string }>()
const { t, isZh } = useLocale()
const quantity = ref(initialDeliveryCount(props.row))
const count = computed(() => deliveryCount(quantity.value, props.row.photoCount))
const preview = computed(() => count.value === null ? '' :
  buildReturnPhotoDm(props.row.group, count.value, props.eventName, props.photographer, isZh.value))
const state = ref<'idle' | 'copying' | 'copied' | 'manual'>('idle')
const field = ref<HTMLTextAreaElement | null>(null)
watch(preview, () => { state.value = 'idle' })

async function copyDraft() {
  const text = preview.value
  if (!text || state.value === 'copying') return
  state.value = 'copying'
  try {
    await navigator.clipboard.writeText(text)
    if (preview.value === text) state.value = 'copied'
  } catch {
    if (preview.value !== text) return
    state.value = 'manual'
    field.value?.focus()
    field.value?.select()
  }
}
</script>

<template>
  <section
    :aria-label="t('返图私信草稿', 'Delivery draft')"
    class="basis-full min-w-0 rounded-xl bg-amber-50/80 border border-amber-200 p-3 space-y-3 text-stone-800"
  >
    <p class="font-bold break-words">
      {{ t(`发给 ${fieldLabel(row.group)} · 已选 ${row.selectedCount} / ${row.photoCount} 张`, `For ${fieldLabel(row.group)} · ${row.selectedCount} of ${row.photoCount} picked`) }}
    </p>
    <details v-if="row.pickedFilenames.length" class="text-stone-600">
      <summary class="cursor-pointer py-1">{{ t('核对已选文件名（不会写入私信）', 'Check picked filenames (omitted from message)') }}</summary>
      <p class="max-h-24 overflow-auto mt-1 font-mono break-all">{{ row.pickedFilenames.join(' · ') }}</p>
    </details>
    <p v-else>{{ t('对方还没有选片记录，请先核对本次要发送的张数。', 'No picks recorded. Check the number of photos you will send.') }}</p>
    <div class="flex items-center flex-wrap gap-2">
      <label class="flex gap-2 items-center font-semibold">
        {{ t('本次实发张数', 'Photos to send') }}
        <input v-model="quantity" type="text" inputmode="numeric" autocomplete="off" maxlength="8"
          :aria-invalid="!!quantity && count === null"
          class="w-20 min-h-10 px-2 bg-white rounded-lg border border-amber-300 text-base text-center tabular-nums" />
      </label>
      <button type="button" class="min-h-10 px-2 rounded-lg border border-amber-300 bg-white cursor-pointer"
        @click="quantity = String(row.photoCount)">
        {{ t(`本组全返（${row.photoCount} 张）`, `All ${row.photoCount} photos`) }}
      </button>
      <button v-if="row.selectedCount && count !== row.selectedCount" type="button" class="min-h-10 px-2 underline cursor-pointer"
        @click="quantity = initialDeliveryCount(row)">{{ t('用已选张数', 'Use picked count') }}</button>
    </div>
    <p v-if="count === null" role="status" class="text-amber-900">
      {{ t(`请填 1 到 ${row.photoCount} 的整数。只影响这条草稿。`, `Enter 1 to ${row.photoCount}. Draft only.`) }}
    </p>
    <textarea v-else ref="field" readonly :value="preview" :aria-label="t('私信预览', 'Message preview')" rows="7"
      class="block w-full rounded-lg border border-amber-200 bg-white text-base leading-normal p-2 resize-y" />
    <div class="flex gap-2 items-center flex-wrap">
      <button type="button" class="inline-flex gap-1.5 min-h-10 items-center rounded-lg bg-stone-900 text-white font-bold px-3 cursor-pointer disabled:opacity-40"
        :disabled="!preview || state === 'copying'" @click="copyDraft">
        <Copy class="w-3.5 h-3.5" /> {{ t('复制返图私信', 'Copy message') }}
      </button>
      <span role="status" class="text-stone-700">
        {{ state === 'manual' ? t('请长按或手动复制上面的文字。', 'Select and copy the preview manually.')
          : state === 'copied' ? t('已复制，发送前请核对对象和附件。', 'Copied. Verify recipient and files before sending.')
          : t('只生成草稿，不会自动发送或改动选片。', 'Draft only. Picks stay unchanged. Nothing is sent.') }}
      </span>
    </div>
  </section>
</template>
