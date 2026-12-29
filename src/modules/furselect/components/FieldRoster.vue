<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useLocale } from '../../../i18n'
import type { FurSelectStore } from '../composables/useFurSelect'
import type { FursuiterGroup } from '../types'
import { nextFieldCode, parseRoster, serializeRoster, type FieldEntry } from '../core/fieldRoster'

const props = defineProps<{ store: FurSelectStore, batchCount: number }>()
const emit = defineEmits<{ assign: [id: string] }>()
const { t } = useLocale()
const name = ref('')
const permission = ref<FieldEntry['permission']>('ask')
const current = ref<FursuiterGroup>()
const search = ref('')
const status = ref('')
const qr = ref('')
const board = ref<HTMLDialogElement>()
const roster = computed(() => props.store.groups.value.filter(g => g.fieldCode))
const matches = computed(() => {
  const term = search.value.toLowerCase().trim()
  return roster.value.filter(g => (g.fieldCode + ' ' + g.name).toLowerCase().includes(term)).slice().reverse()
})
const options = computed(() => [
  { key: 'ask', label: t('待确认', 'Ask first') },
  { key: 'private', label: t('仅私发', 'Private') },
  { key: 'public', label: t('已同意公开', 'Public OK') },
])

function show(g: FursuiterGroup) {
  current.value = g
  board.value?.showModal()
}
function guard() {
  if (props.store.isDemoMode.value) {
    status.value = t('请先退出演示，再记录真实名单。', 'Exit the demo to record a real roster.')
    return false
  }
  return props.store.groups.value.length || props.store.hasPhotos.value || !props.store.savedSession.value
    || window.confirm(t('上次工程还没恢复。继续会替换自动保存的工程，确定新开场次？', 'Begin a new shoot and replace the previous autosave?'))
}
function add() {
  if (!guard()) return
  const code = nextFieldCode(props.store.groups.value)
  const g = props.store.createGroup({ name: name.value.trim() || code, fieldCode: code, permission: permission.value })
  show(g)
  name.value = ''
  permission.value = 'ask'
  search.value = ''
  status.value = ''
}
function download() {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([serializeRoster(roster.value)], { type: 'application/json' }))
  a.download = 'FurSelect-' + new Date().toISOString().slice(0, 10) + '.field.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
async function readFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || file.size > 1024 * 1024) {
    status.value = t('请选择小于 1 MB 的现场名单', 'Choose a field roster under 1 MB')
    return
  }
  try {
    const { rows, skipped } = parseRoster(await file.text(), props.store.groups.value)
    if (!rows.length) {
      status.value = t('没有新短码，已保留现有名单。', 'No new codes. Your roster was kept.')
      return
    }
    const label = t(`新增 ${rows.length} 位，重码跳过 ${skipped} 位`, `Add ${rows.length} and skip ${skipped} duplicate codes`)
    if (!window.confirm(label + ' · ' + rows.slice(0, 4).map(r => r.code + ' ' + r.name).join(' / ')) || !guard()) return
    for (const row of rows) props.store.createGroup({ name: row.name, fieldCode: row.code, permission: row.permission })
    search.value = ''
    status.value = label
  } catch {
    status.value = t('名单格式不正确。请用此处导出的 .field.json 文件。', 'Invalid file. Choose a .field.json exported here.')
  }
}
function clearQr() {
  if (qr.value) URL.revokeObjectURL(qr.value)
  qr.value = ''
}
function loadQr(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    status.value = t('请用 5 MB 以内的 PNG、JPG 或 WebP', 'Choose a PNG, JPG or WebP up to 5 MB')
    return
  }
  clearQr()
  qr.value = URL.createObjectURL(file)
  status.value = ''
}
onBeforeUnmount(clearQr)
</script>

<template>
  <details id="field-roster" class="rounded-2xl border border-emerald-200 bg-emerald-50/70 text-stone-800">
    <summary class="px-4 py-4 cursor-pointer font-bold text-sm text-emerald-900">
      {{ t('现场码牌 · 先拍码，再拍人', 'Field board · Photograph a code first') }}
      <span class="font-normal text-xs ml-1">{{ t(`已记 ${roster.length} 位`, `${roster.length} registered`) }}</span>
    </summary>
    <div class="px-4 pb-4 space-y-3 text-sm">
      <p class="text-xs leading-relaxed">{{ t('每组开拍前，先拍一张大字码牌。请对方记下短码并私信你。回来选中照片，按码找到对应名字。短码只能找组，交付前仍需核对本人和合照意愿。', 'Photograph the board before each shoot. Ask them to send their code privately. Find their group by code when sorting. Verify identity and group consent before delivery.') }}</p>
      <form @submit.prevent="add" class="flex flex-wrap gap-2">
        <input v-model="name" maxlength="48" :aria-label="t('现场称呼', 'Alias')" :placeholder="t('称呼可留空，直接亮码', 'Alias (optional)')" class="field flex-1 min-w-32" />
        <select v-model="permission" class="field" :aria-label="t('公开意愿', 'Posting permission')">
          <option v-for="o in options" :key="o.key" :value="o.key">{{ o.label }}</option>
        </select>
        <button class="primary" type="submit">{{ t('新建并亮码', 'Make a code') }}</button>
      </form>
      <div class="flex items-center flex-wrap gap-2 text-xs">
        <label class="field cursor-pointer">
          {{ qr ? t('更换摄影师二维码', 'Change QR') : t('可选 · 放上我的联络二维码', 'Add my contact QR (optional)') }}
          <input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" @change="loadQr" />
        </label>
        <button v-if="qr" class="underline" type="button" @click="clearQr">{{ t('移除', 'Remove') }}</button>
        <button v-if="roster.length" class="field" type="button" @click="download">{{ t('带走现场名单', 'Export roster') }}</button>
        <label class="field cursor-pointer">{{ t('导入现场名单', 'Import roster') }}
          <input type="file" accept=".field.json,application/json" class="sr-only" @change="readFile" />
        </label>
      </div>
      <p class="text-xs text-stone-600">{{ t('名单只带称呼、短码与公开意愿。二维码仅本页临时显示，换步骤后清除。', 'Only aliases, codes and permission notes are exported. The QR clears when leaving this step.') }}</p>
      <p v-if="status" role="status" class="font-semibold">{{ status }}</p>
      <template v-if="roster.length">
        <input v-model="search" class="field w-full" :placeholder="t('输入短码或称呼找组', 'Find by code or name')" type="search" />
        <div class="max-h-64 overflow-y-auto space-y-2">
          <div v-for="g in matches" :key="g.id" class="bg-white p-2 rounded-xl flex gap-2 flex-wrap items-center">
            <button type="button" class="text-emerald-900 font-mono font-bold text-lg p-2 bg-emerald-50 rounded-lg" @click="show(g)">{{ g.fieldCode }}</button>
            <input class="field min-w-24 flex-1" v-model="g.name" maxlength="48" :aria-label="t('修改称呼', 'Change alias') + g.fieldCode" />
            <select v-model="g.permission" :aria-label="t('修改公开意愿', 'Edit consent') + g.fieldCode" class="field text-xs">
              <option v-for="o in options" :key="o.key" :value="o.key">{{ o.label }}</option>
            </select>
            <button v-if="batchCount" type="button" class="primary" @click="emit('assign', g.id)">{{ t(`加到这 ${batchCount} 张`, `Tag ${batchCount} frames`) }}</button>
            <button v-else type="button" class="field" @click="show(g)">{{ t('亮码', 'Show') }}</button>
          </div>
          <p v-if="!matches.length">{{ t('没有找到，请检查短码或导入名单。', 'No match. Check the code or import a roster.') }}</p>
        </div>
      </template>
    </div>

    <dialog ref="board" class="fixed inset-0 max-w-none max-h-none w-full h-full bg-white text-center text-zinc-950 m-0 p-0">
      <div class="flex flex-col justify-center items-center gap-3 min-h-full py-6 px-4">
        <p class="font-bold text-lg break-all">{{ current?.name === current?.fieldCode ? 'FurSelect' : current?.name }}</p>
        <b class="font-mono leading-none tracking-wide" style="font-size:min(32vw,32dvh)">{{ current?.fieldCode }}</b>
        <p>{{ t('记下这四位，私信摄影师找图', 'Send this code to your photographer') }}</p>
        <img v-if="qr" :src="qr" alt="QR" class="w-56 max-w-full max-h-[36dvh] object-contain" />
        <form method="dialog"><button class="primary">{{ t('收起码牌', 'Close') }}</button></form>
      </div>
    </dialog>
  </details>
</template>

<style scoped>
.field, .primary { min-height: 42px; max-width: 100%; padding: 8px 12px; background: white; border: 1px solid #d6d3d1; border-radius: 12px; }
.primary { color: white; background: #065f46; font-weight: 700; border-color: #065f46; }
button, select { cursor: pointer; }
label:focus-within { outline: 2px solid #065f46; }
</style>
