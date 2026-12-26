<script setup lang="ts">
import {
  AlertTriangle,
  Check,
  DatabaseBackup,
  Download,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-vue-next'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { FURKIT_VERSION } from '../config/community'
import {
  applySiteBackup,
  collectFurKitStorageEntries,
  describeBackupKey,
  formatByteSize,
  parseSiteBackupJson,
  serializeSiteBackup,
  type ParsedSiteBackup,
  type SiteBackupEntry,
} from '../config/siteBackup'
import { useLocale } from '../i18n'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const { t, isZh } = useLocale()

const entries = ref<SiteBackupEntry[]>([])
const fileInputRef = ref<HTMLInputElement | null>(null)
const pendingBackup = ref<ParsedSiteBackup | null>(null)
const restoreMode = ref<'merge' | 'replace'>('merge')
const statusMsg = ref('')
const errorMsg = ref('')
const restoredDone = ref(false)

function refreshEntries() {
  if (typeof window === 'undefined') return
  try {
    entries.value = collectFurKitStorageEntries(window.localStorage)
  } catch {
    entries.value = []
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      refreshEntries()
      pendingBackup.value = null
      statusMsg.value = ''
      errorMsg.value = ''
      restoredDone.value = false
    }
  },
)

const totalBytes = computed(() => entries.value.reduce((acc, e) => acc + e.bytes, 0))

function handleExportBackup() {
  refreshEntries()
  const json = serializeSiteBackup(entries.value, FURKIT_VERSION)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const today = new Date().toISOString().slice(0, 10)
  const a = document.createElement('a')
  a.href = url
  a.download = `furkit-backup-${today}.furkit-backup.json`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  statusMsg.value = isZh.value
    ? `✅ 已导出 ${entries.value.length} 项本地数据 (${formatByteSize(totalBytes.value)})`
    : `✅ Exported ${entries.value.length} local items (${formatByteSize(totalBytes.value)})`
  errorMsg.value = ''
}

function triggerImportFile() {
  fileInputRef.value?.click()
}

async function handleImportChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  errorMsg.value = ''
  statusMsg.value = ''
  try {
    const raw = await file.text()
    const parsed = parseSiteBackupJson(raw)
    if (!parsed || parsed.entries.length === 0) {
      errorMsg.value = isZh.value
        ? '未识别到有效的 FurKit 全站备份文件（请确认后缀为 .furkit-backup.json）'
        : 'Invalid or empty FurKit site backup file.'
      pendingBackup.value = null
      return
    }
    pendingBackup.value = parsed
  } catch {
    errorMsg.value = isZh.value ? '读取备份文件失败，请重试。' : 'Failed to read backup file.'
    pendingBackup.value = null
  }
}

function confirmRestore() {
  if (!pendingBackup.value || typeof window === 'undefined') return
  try {
    const count = applySiteBackup(window.localStorage, pendingBackup.value, restoreMode.value)
    refreshEntries()
    pendingBackup.value = null
    restoredDone.value = true
    statusMsg.value = isZh.value
      ? `✅ 成功恢复 ${count} 项数据！点击下方「立即刷新」即可在所有工具中生效。`
      : `✅ Restored ${count} items! Click Reload below to apply across all tools.`
    errorMsg.value = ''
  } catch {
    errorMsg.value = isZh.value
      ? '写入浏览器本地存储失败（可能是无痕模式或空间已满）。'
      : 'Failed to write to localStorage (private mode or quota full).'
  }
}

function reloadPage() {
  if (typeof window !== 'undefined') {
    window.location.reload()
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) emit('close')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs"
      @click.self="emit('close')"
    >
      <div
        class="w-full max-w-xl rounded-3xl bg-white border border-stone-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        <!-- Header -->
        <div class="px-6 py-4 bg-zinc-950 text-white flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-xl bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0">
              <DatabaseBackup class="w-5 h-5" />
            </span>
            <div>
              <h2 class="text-base font-extrabold">
                {{ t('全站本地数据备份与迁移中心', 'Global Local Data Backup & Restore') }}
              </h2>
              <p class="text-[11px] text-zinc-400">
                {{ t('换电脑、换手机或清理浏览器缓存前，一键打包带走全部 12 工具记录', 'Export & migrate all 12 tools’ localStorage data before switching devices') }}
              </p>
            </div>
          </div>
          <button
            type="button"
            class="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
            @click="emit('close')"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-5 sm:p-6 overflow-y-auto space-y-4">
          <!-- Privacy & Stats Bar -->
          <div class="rounded-2xl bg-emerald-50/80 border border-emerald-200/80 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2 text-emerald-900 font-bold">
              <ShieldCheck class="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {{
                  t(
                    `当前浏览器已存档 ${entries.length} 项数据 · 共 ${formatByteSize(totalBytes)}`,
                    `${entries.length} saved items · ${formatByteSize(totalBytes)} total`,
                  )
                }}
              </span>
            </div>
            <span class="text-[11px] text-emerald-700 font-semibold">
              {{ t('100% 本地文件，绝不上传服务器', '100% local file, zero upload') }}
            </span>
          </div>

          <!-- Stored Items List -->
          <div class="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-2">
            <p class="text-xs font-extrabold text-stone-700">
              {{ t('📦 本机已保存的 FurKit 模块数据', '📦 Saved FurKit Module Data on This Device') }}
            </p>
            <div v-if="entries.length > 0" class="max-h-44 overflow-y-auto space-y-1.5 pr-1">
              <div
                v-for="item in entries"
                :key="item.key"
                class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-stone-200/80 text-xs"
              >
                <span class="font-semibold text-stone-800 truncate">
                  {{ describeBackupKey(item.key, isZh).emoji }}
                  {{ describeBackupKey(item.key, isZh).label }}
                </span>
                <span class="font-mono text-[11px] text-stone-500 shrink-0">
                  {{ formatByteSize(item.bytes) }}
                </span>
              </div>
            </div>
            <p v-else class="text-xs text-stone-500 py-2">
              {{
                t(
                  '当前浏览器还没有存档记录（例如尚未添加毛毛通讯录、约稿单或名片）。你仍可以直接导入旧设备的备份文件！',
                  'No local data saved yet in this browser. You can still import a backup file from another device.',
                )
              }}
            </p>
          </div>

          <!-- Primary Export & Import Buttons -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-zinc-900 hover:bg-amber-600 text-white text-xs font-extrabold transition cursor-pointer shadow-xs"
              @click="handleExportBackup"
            >
              <Download class="w-4 h-4" />
              {{ t('一键导出全站备份 (.json)', 'Export Full Backup (.json)') }}
            </button>
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-2 border-dashed border-stone-300 hover:border-amber-500 hover:bg-amber-50/60 text-stone-800 text-xs font-extrabold transition cursor-pointer"
              @click="triggerImportFile"
            >
              <Upload class="w-4 h-4 text-amber-600" />
              {{ t('选择备份文件恢复数据', 'Import & Restore Backup') }}
            </button>
            <input
              ref="fileInputRef"
              type="file"
              accept=".json,.furkit-backup.json,application/json"
              class="hidden"
              @change="handleImportChange"
            />
          </div>

          <!-- Pending Restore Confirmation Card -->
          <div
            v-if="pendingBackup"
            class="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-3"
          >
            <div class="flex items-start gap-2.5">
              <AlertTriangle class="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div class="text-xs text-amber-950 space-y-1">
                <p class="font-extrabold">
                  {{
                    t(
                      `已解析备份文件：包含 ${pendingBackup.entries.length} 项模块数据（导出自 ${pendingBackup.appVersion}）`,
                      `Backup parsed: ${pendingBackup.entries.length} module items (from ${pendingBackup.appVersion})`,
                    )
                  }}
                </p>
                <p v-if="pendingBackup.exportedAt" class="text-[11px] text-amber-800/80 font-mono">
                  {{ t('导出时间：', 'Exported at: ') }}{{ pendingBackup.exportedAt.replace('T', ' ').slice(0, 19) }}
                </p>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2 text-xs">
              <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-amber-200 cursor-pointer font-semibold text-stone-800">
                <input v-model="restoreMode" type="radio" value="merge" class="accent-amber-600" />
                {{ t('合并恢复（保留未冲突项）', 'Merge (keep non-conflicting)') }}
              </label>
              <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-amber-200 cursor-pointer font-semibold text-stone-800">
                <input v-model="restoreMode" type="radio" value="replace" class="accent-rose-600" />
                {{ t('完全覆盖还原', 'Full Replace') }}
              </label>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                @click="confirmRestore"
              >
                <Check class="w-3.5 h-3.5" />
                {{ t('确认写入本地存储', 'Confirm Restore') }}
              </button>
              <button
                type="button"
                class="px-3 py-2 rounded-xl text-xs font-bold text-stone-600 hover:text-stone-900 cursor-pointer"
                @click="pendingBackup = null"
              >
                {{ t('取消', 'Cancel') }}
              </button>
            </div>
          </div>

          <!-- Status / Error Messages -->
          <div
            v-if="statusMsg"
            class="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-emerald-900"
          >
            <span>{{ statusMsg }}</span>
            <button
              v-if="restoredDone"
              type="button"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
              @click="reloadPage"
            >
              <RefreshCw class="w-3.5 h-3.5" />
              {{ t('立即刷新生效', 'Reload Now') }}
            </button>
          </div>
          <div
            v-if="errorMsg"
            class="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-rose-800"
          >
            {{ errorMsg }}
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
