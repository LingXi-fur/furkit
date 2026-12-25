import JSZip from 'jszip'
import type { FursuiterGroup, PhotoItem } from '../types'

export type ExportScope = 'all' | 'raw-only' | 'jpg-only'

export interface ScriptExportOptions {
  scope: ExportScope
  includeSidecars: boolean
  /**
   * Extra RAW extensions to pick even if the photographer only imported JPG previews
   * (e.g. ["NEF"] so copying DSC_0003.JPG also grabs DSC_0003.NEF from disk).
   */
  extraRawExtensions: string[]
  targetFolderName: string
}

export interface LightroomFilterResult {
  stemsComma: string
  filenamesComma: string
  rawFilenamesComma: string
  lineList: string
}

function normalizeExt(ext: string): string {
  return ext.replace(/^\./, '').trim().toUpperCase()
}

/**
 * Collect the exact target filenames for selected photos according to scope + optional extra RAW matching.
 */
export function collectTargetFilenames(
  selectedPhotos: PhotoItem[],
  options: Pick<ScriptExportOptions, 'scope' | 'includeSidecars' | 'extraRawExtensions'>,
): string[] {
  const names: string[] = []
  const seen = new Set<string>()
  const extraExts = options.extraRawExtensions.map(normalizeExt).filter(Boolean)

  const addUnique = (name: string) => {
    const key = name.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      names.push(name)
    }
  }

  for (const photo of selectedPhotos) {
    if (options.scope === 'all' || options.scope === 'jpg-only') {
      if (photo.jpgName) {
        addUnique(photo.jpgName)
      }
    }

    if (options.scope === 'all' || options.scope === 'raw-only') {
      for (const rawName of photo.rawNames) {
        addUnique(rawName)
      }
      // If photographer only imported JPGs, synthesize matching RAW filenames (e.g. DSC_0003.NEF)
      for (const ext of extraExts) {
        addUnique(`${photo.stem}.${ext}`)
      }
    }

    if (options.includeSidecars) {
      for (const sc of photo.sidecarNames) {
        addUnique(sc)
      }
    }
  }

  return names
}

/**
 * Generate Lightroom Classic / Capture One / Adobe Bridge copy-paste filter strings.
 */
export function buildLightroomFilters(
  selectedPhotos: PhotoItem[],
  extraRawExtensions: string[] = [],
): LightroomFilterResult {
  const stems = selectedPhotos.map((p) => p.stem)
  const allNames = collectTargetFilenames(selectedPhotos, {
    scope: 'all',
    includeSidecars: false,
    extraRawExtensions,
  })
  const rawNames = collectTargetFilenames(selectedPhotos, {
    scope: 'raw-only',
    includeSidecars: false,
    extraRawExtensions,
  })

  return {
    stemsComma: stems.join(', '),
    filenamesComma: allNames.join(', '),
    rawFilenamesComma: rawNames.join(', '),
    lineList: allNames.join('\n'),
  }
}

function escapePosixSingleQuote(str: string): string {
  return str.replace(/'/g, "'\\''")
}

function escapePowerShellSingleQuote(str: string): string {
  return str.replace(/'/g, "''")
}

/**
 * Generate a safe, non-destructive macOS / Linux Bash/Zsh copy script.
 * Matches files recursively (case-insensitive) inside the current directory so separated JPG/ and RAW/ folders both work!
 */
export function generatePosixCopyScript(
  selectedPhotos: PhotoItem[],
  options: ScriptExportOptions,
): string {
  const folder = (options.targetFolderName.trim() || 'FurSelect_已选原片').replace(/[/\\]/g, '_')
  const targets = collectTargetFilenames(selectedPhotos, options)

  const lines: string[] = [
    '#!/usr/bin/env bash',
    '# FurKit · 毛选片 FurSelect 自动挑片脚本 (macOS / Linux)',
    '# 使用方法：在包含原片的文件夹中打开终端，运行本脚本（只复制不删除，安全无损）',
    'set -euo pipefail',
    `OUT_DIR='${escapePosixSingleQuote(folder)}'`,
    'mkdir -p "$OUT_DIR"',
    'COPIED=0',
    'MISSING=0',
    '',
    'copy_match() {',
    '  local name="$1"',
    '  local found=0',
    '  while IFS= read -r -d "" file; do',
    '    cp -n "$file" "$OUT_DIR/"',
    '    found=1',
    '    COPIED=$((COPIED + 1))',
    '  done < <(find . -path "./$OUT_DIR" -prune -o -type f -iname "$name" -print0)',
    '  if [ "$found" -eq 0 ]; then',
    '    echo "[未找到] $name"',
    '    MISSING=$((MISSING + 1))',
    '  fi',
    '}',
    '',
  ]

  for (const name of targets) {
    lines.push(`copy_match '${escapePosixSingleQuote(name)}'`)
  }

  lines.push(
    '',
    'echo "----------------------------------------"',
    'echo "✅ 挑片完成！已复制到: $OUT_DIR (共复制 $COPIED 个文件，未找到 $MISSING 个)"',
  )

  return lines.join('\n')
}

/**
 * Generate a safe, non-destructive Windows PowerShell copy script.
 */
export function generatePowerShellCopyScript(
  selectedPhotos: PhotoItem[],
  options: ScriptExportOptions,
): string {
  const folder = (options.targetFolderName.trim() || 'FurSelect_已选原片').replace(/[/\\]/g, '_')
  const targets = collectTargetFilenames(selectedPhotos, options)
  const quotedItems = targets.map((t) => `  '${escapePowerShellSingleQuote(t)}'`).join(',\n')

  return [
    '# FurKit · 毛选片 FurSelect 自动挑片脚本 (Windows PowerShell)',
    '# 使用方法：在原片文件夹右键 -> 在终端中打开 -> 粘贴运行（只复制不删除，安全无损）',
    `$OutDir = Join-Path (Get-Location) '${escapePowerShellSingleQuote(folder)}'`,
    'New-Item -ItemType Directory -Force -Path $OutDir | Out-Null',
    '',
    '$Targets = @(',
    quotedItems,
    ')',
    '',
    '$Lookup = @{}',
    'Get-ChildItem -File -Recurse | Where-Object { $_.FullName -notlike "$OutDir*" } | ForEach-Object {',
    '  $key = $_.Name.ToLowerInvariant()',
    '  if (-not $Lookup.ContainsKey($key)) { $Lookup[$key] = @() }',
    '  $Lookup[$key] += $_',
    '}',
    '',
    '$Copied = 0; $Missing = 0',
    'foreach ($Name in $Targets) {',
    '  $Key = $Name.ToLowerInvariant()',
    '  if ($Lookup.ContainsKey($Key)) {',
    '    foreach ($File in $Lookup[$Key]) {',
    '      Copy-Item -LiteralPath $File.FullName -Destination $OutDir -Force',
    '      $Copied++',
    '    }',
    '  } else {',
    '    Write-Host "[未找到] $Name" -ForegroundColor Yellow',
    '    $Missing++',
    '  }',
    '}',
    '',
    'Write-Host "✅ 挑片完成！已复制到 $OutDir（共复制 $Copied 个文件，未找到 $Missing 个）" -ForegroundColor Green',
  ].join('\n')
}

/**
 * Collect actual Browser File handles from selected PhotoItems for direct folder copy or ZIP download.
 */
export function collectSelectedBrowserFiles(
  selectedPhotos: PhotoItem[],
  scope: ExportScope,
  includeSidecars: boolean,
): File[] {
  const files: File[] = []
  for (const photo of selectedPhotos) {
    if ((scope === 'all' || scope === 'jpg-only') && photo.jpgFile) {
      files.push(photo.jpgFile)
    }
    if (scope === 'all' || scope === 'raw-only') {
      files.push(...photo.rawFiles)
    }
    if (includeSidecars) {
      files.push(...photo.sidecarFiles)
    }
  }
  return files
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window
}

/**
 * Directly copy selected original File objects into a user-chosen local folder
 * using the browser File System Access API (Chrome / Edge desktop).
 */
export async function copySelectedFilesToLocalDirectory(
  files: File[],
  onProgress?: (current: number, total: number, filename: string) => void,
): Promise<{ copiedCount: number; folderName: string }> {
  const picker = (window as unknown as {
    showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>
  }).showDirectoryPicker

  if (!picker) {
    throw new Error('当前浏览器不支持直接写入本地文件夹，请使用 Chrome / Edge，或改用下方挑片脚本 / ZIP 打包。')
  }

  const dirHandle = await picker({ mode: 'readwrite' })
  let copiedCount = 0

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    onProgress?.(i, files.length, file.name)
    const fileHandle = await dirHandle.getFileHandle(file.name, { create: true })
    const writable = await fileHandle.createWritable()
    await file.stream().pipeTo(writable)
    copiedCount++
    onProgress?.(i + 1, files.length, file.name)
  }

  return { copiedCount, folderName: dirHandle.name }
}

/**
 * Package selected original browser File objects into a ZIP archive.
 */
export async function zipSelectedOriginals(
  files: File[],
  onProgress?: (current: number, total: number) => void,
): Promise<Blob> {
  const zip = new JSZip()
  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    zip.file(file.name, file)
    onProgress?.(i + 1, files.length)
  }
  return zip.generateAsync({ type: 'blob' })
}

function sanitizeFolderSegment(name: string): string {
  const cleaned = name.trim().replace(/[\\/:*?"<>|]+/g, '_').replace(/^\.+/, '')
  return cleaned || '未命名毛毛'
}

/**
 * Generate a macOS / Linux script that copies photos organized into per-fursuiter subfolders!
 * E.g. FurSelect_按毛毛分组/极地白狐/DSC_8012.NEF
 */
export function generateGroupedPosixCopyScript(
  photos: PhotoItem[],
  groups: FursuiterGroup[],
  options: ScriptExportOptions & { onlySelected?: boolean },
): string {
  const rootFolder = sanitizeFolderSegment(options.targetFolderName || 'FurSelect_按毛毛分组')
  const lines: string[] = [
    '#!/usr/bin/env bash',
    '# FurKit · 毛选片 FurSelect 按毛毛分文件夹挑片脚本 (macOS / Linux)',
    '# 使用方法：在包含原片的文件夹中运行本脚本（只复制不删除，安全无损）',
    'set -euo pipefail',
    `ROOT_DIR='${escapePosixSingleQuote(rootFolder)}'`,
    'mkdir -p "$ROOT_DIR"',
    'COPIED=0',
    '',
    'copy_to_sub() {',
    '  local sub="$1"',
    '  local name="$2"',
    '  mkdir -p "$ROOT_DIR/$sub"',
    '  while IFS= read -r -d "" file; do',
    '    cp -n "$file" "$ROOT_DIR/$sub/"',
    '    COPIED=$((COPIED + 1))',
    '  done < <(find . -path "./$ROOT_DIR" -prune -o -type f -iname "$name" -print0)',
    '}',
    '',
  ]

  for (const group of groups) {
    const groupPhotos = photos.filter(
      (p) => p.groupIds.includes(group.id) && (!options.onlySelected || p.selected),
    )
    if (groupPhotos.length === 0) continue
    const sub = sanitizeFolderSegment(group.name)
    const targets = collectTargetFilenames(groupPhotos, options)
    lines.push(`# === ${group.name} (${groupPhotos.length} 张) ===`)
    for (const name of targets) {
      lines.push(`copy_to_sub '${escapePosixSingleQuote(sub)}' '${escapePosixSingleQuote(name)}'`)
    }
    lines.push('')
  }

  lines.push('echo "✅ 按毛毛分目录挑片完成！已输出至 $ROOT_DIR（共复制 $COPIED 个文件）"')
  return lines.join('\n')
}

/**
 * Generate a Windows PowerShell script that copies photos organized into per-fursuiter subfolders.
 */
export function generateGroupedPowerShellCopyScript(
  photos: PhotoItem[],
  groups: FursuiterGroup[],
  options: ScriptExportOptions & { onlySelected?: boolean },
): string {
  const rootFolder = sanitizeFolderSegment(options.targetFolderName || 'FurSelect_按毛毛分组')
  const entries: string[] = []

  for (const group of groups) {
    const groupPhotos = photos.filter(
      (p) => p.groupIds.includes(group.id) && (!options.onlySelected || p.selected),
    )
    if (groupPhotos.length === 0) continue
    const sub = sanitizeFolderSegment(group.name)
    const targets = collectTargetFilenames(groupPhotos, options)
    for (const name of targets) {
      entries.push(
        `  @{ Sub = '${escapePowerShellSingleQuote(sub)}'; Name = '${escapePowerShellSingleQuote(name)}' }`,
      )
    }
  }

  return [
    '# FurKit · 毛选片 FurSelect 按毛毛分文件夹挑片脚本 (Windows PowerShell)',
    `$RootDir = Join-Path (Get-Location) '${escapePowerShellSingleQuote(rootFolder)}'`,
    'New-Item -ItemType Directory -Force -Path $RootDir | Out-Null',
    '',
    '$Lookup = @{}',
    'Get-ChildItem -File -Recurse | Where-Object { $_.FullName -notlike "$RootDir*" } | ForEach-Object {',
    '  $k = $_.Name.ToLowerInvariant()',
    '  if (-not $Lookup.ContainsKey($k)) { $Lookup[$k] = @() }',
    '  $Lookup[$k] += $_',
    '}',
    '',
    '$Plan = @(',
    entries.join(',\n'),
    ')',
    '',
    '$Copied = 0',
    'foreach ($Item in $Plan) {',
    '  $Dest = Join-Path $RootDir $Item.Sub',
    '  New-Item -ItemType Directory -Force -Path $Dest | Out-Null',
    '  $Key = $Item.Name.ToLowerInvariant()',
    '  if ($Lookup.ContainsKey($Key)) {',
    '    foreach ($File in $Lookup[$Key]) {',
    '      Copy-Item -LiteralPath $File.FullName -Destination $Dest -Force',
    '      $Copied++',
    '    }',
    '  }',
    '}',
    'Write-Host "✅ 按毛毛分目录挑片完成！已输出至 $RootDir（共复制 $Copied 个文件）" -ForegroundColor Green',
  ].join('\n')
}
