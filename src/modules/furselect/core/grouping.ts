import type {
  FurSelectSessionSnapshot,
  FursuiterGroup,
  NumberingOptions,
  PhotoItem,
  ProofSheet,
  SortMode,
} from '../types'
import { computeRecommendedDigits, formatPhotoCode } from './filePairing'

import { pickedFor, useIssuedNumbers } from './proofing'

export const GROUP_COLORS = [
  '#d97706', // amber
  '#0284c7', // sky
  '#e11d48', // rose
  '#059669', // emerald
  '#7c3aed', // violet
  '#0d9488', // teal
  '#ea580c', // orange
  '#4f46e5', // indigo
  '#db2777', // pink
]

export function pickGroupColor(index: number): string {
  return GROUP_COLORS[index % GROUP_COLORS.length]
}

export interface TimeCluster {
  clusterIndex: number
  photoIds: string[]
  startTime: number
  endTime: number
}

/**
 * Automatically partition a mixed shoot into chronological clusters whenever the time gap
 * between consecutive photos exceeds `gapMinutes`.
 * Ideal for furry conventions where each fursuiter shoot lasts 1–3 minutes followed by walking.
 */
export function autoClusterByTimeGap(
  photos: PhotoItem[],
  gapMinutes = 3,
): TimeCluster[] {
  if (photos.length === 0) return []
  const gapMs = Math.max(0.1, gapMinutes) * 60 * 1000

  const chronological = [...photos].sort((a, b) => {
    if (a.lastModified !== b.lastModified) return a.lastModified - b.lastModified
    return a.index - b.index
  })

  const clusters: TimeCluster[] = []
  let current: TimeCluster = {
    clusterIndex: 0,
    photoIds: [chronological[0].id],
    startTime: chronological[0].lastModified,
    endTime: chronological[0].lastModified,
  }

  for (let i = 1; i < chronological.length; i++) {
    const prev = chronological[i - 1]
    const cur = chronological[i]
    if (cur.lastModified - prev.lastModified > gapMs) {
      clusters.push(current)
      current = {
        clusterIndex: clusters.length,
        photoIds: [cur.id],
        startTime: cur.lastModified,
        endTime: cur.lastModified,
      }
    } else {
      current.photoIds.push(cur.id)
      current.endTime = cur.lastModified
    }
  }
  clusters.push(current)

  return clusters
}

/**
 * Return inclusive photo IDs between `anchorId` and `targetId` in display order
 * (for Shift+Click rapid range selection across mixed convention shoots).
 */
export function getInclusiveIdRange(
  orderedPhotos: PhotoItem[],
  anchorId: string,
  targetId: string,
): string[] {
  const startIdx = orderedPhotos.findIndex((p) => p.id === anchorId)
  const endIdx = orderedPhotos.findIndex((p) => p.id === targetId)
  if (startIdx < 0 || endIdx < 0) return targetId ? [targetId] : []

  const low = Math.min(startIdx, endIdx)
  const high = Math.max(startIdx, endIdx)
  return orderedPhotos.slice(low, high + 1).map((p) => p.id)
}

/**
 * Return a scoped view of photos for a given group filter (`all`, `ungrouped`, or a `group.id`).
 * When viewing a specific fursuiter group and `useLocalNumbering` is true, assigns clean
 * group-local 1-based indices & codes (01..N) without mutating global indices.
 */
export function getScopedPhotos(
  photos: PhotoItem[],
  scopeGroupId: string,
  numbering: NumberingOptions,
  useLocalNumbering = true,
  proof?: ProofSheet,
): PhotoItem[] {
  const specific = !['all', 'ungrouped', 'multi'].includes(scopeGroupId)
  const groupPhotos = scopeGroupId === 'all' ? photos
    : scopeGroupId === 'ungrouped' ? photos.filter(p => !p.groupIds.length)
    : scopeGroupId === 'multi' ? photos.filter(p => p.groupIds.length > 1)
    : photos.filter(p => p.groupIds.includes(scopeGroupId))
        .map(p => ({ ...p, selected: pickedFor(p, scopeGroupId) }))
  if (proof?.scope === scopeGroupId) return useIssuedNumbers(groupPhotos, proof)
  if (!specific || !useLocalNumbering) return groupPhotos

  const minDigits = Math.max(
    numbering.minDigits,
    computeRecommendedDigits(groupPhotos.length),
  )

  return groupPhotos.map((photo, idx) => {
    const localIndex = idx + 1
    return {
      ...photo,
      index: localIndex,
      code: formatPhotoCode(localIndex, {
        prefix: numbering.prefix,
        minDigits,
        startAt: 1,
      }),
    }
  })
}

/**
 * Resolve the representative cover photo for a fursuiter group.
 * Uses explicit `coverPhotoId` if still present in that group; otherwise falls back to first photo.
 */
export function resolveGroupCoverPhoto(
  group: FursuiterGroup,
  photos: PhotoItem[],
): PhotoItem | undefined {
  const groupPhotos = photos.filter((p) => p.groupIds.includes(group.id))
  if (groupPhotos.length === 0) return undefined
  if (group.coverPhotoId) {
    const explicit = groupPhotos.find((p) => p.id === group.coverPhotoId)
    if (explicit) return explicit
  }
  return groupPhotos[0]
}

/**
 * Serialize current session metadata (groups, numbering, selections, contacts) into a compact JSON snapshot.
 * Lets photographers close the browser and resume days later without re-importing 300+ photos.
 */
export function buildSessionSnapshot(params: {
  eventName: string
  photographer: string
  sortMode: SortMode
  numbering: NumberingOptions
  groups: FursuiterGroup[]
  photos: PhotoItem[]
  proofs?: ProofSheet[]
}): FurSelectSessionSnapshot {
  return {
    version: 2,
    savedAt: new Date().toISOString(),
    eventName: params.eventName,
    photographer: params.photographer,
    sortMode: params.sortMode,
    numbering: { ...params.numbering },
    groups: params.groups.map((g) => ({
      ...g,
      contacts: g.contacts.map((c) => ({ ...c })),
    })),
    proofs: params.proofs?.map(sheet => ({ ...sheet, rows: [...sheet.rows] })),
    photos: params.photos.map((p) => ({
      pickedBy: p.pickedBy && [...p.pickedBy],
      manualPick: p.manualPick,
      proofTag: p.proofTag,
      stem: p.stem,
      directory: p.directory,
      jpgName: p.jpgName,
      rawNames: [...p.rawNames],
      rawFormats: [...p.rawFormats],
      index: p.index,
      code: p.code,
      groupIds: [...p.groupIds],
      selected: p.selected,
      lastModified: p.lastModified,
    })),
  }
}

export function parseSessionSnapshot(json: string): FurSelectSessionSnapshot {
  const parsed = JSON.parse(json) as Partial<FurSelectSessionSnapshot>
  if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.groups) || !Array.isArray(parsed.photos)) {
    throw new Error('无效的 FurSelect 工程文件格式（需要 version 2 JSON）')
  }
  const problem = () => new Error('工程数据不完整或编号冲突，已保留当前工程。Invalid project or duplicate identifiers.')
  const texts = (list: unknown): list is string[] => Array.isArray(list) && list.every(v => typeof v === 'string')
  const index = (i: number) => Number.isInteger(i) && i >= 1 && i <= 99999
  const digits = (n: number) => Number.isInteger(n) && n >= 1 && n <= 12
  if (!parsed.numbering || !index(parsed.numbering.startAt) || !digits(parsed.numbering.minDigits)
    || typeof parsed.numbering.prefix !== 'string' || parsed.numbering.prefix.length > 64
    || !['name-asc', 'name-desc', 'time-asc', 'time-desc'].includes(parsed.sortMode ?? '')
    || !texts([parsed.eventName, parsed.photographer]) || !Array.isArray(parsed.proofs ?? [])) throw problem()
  const ids = new Set<string>()
  const tags = new Set<string>()
  const reserved = ['all', 'ungrouped', 'multi', '__proto__', 'constructor', 'prototype']
  const codes = new Set<string>()
  for (const g of parsed.groups) {
    if (!g || !texts([g.id, g.name, g.characterName, g.maker, g.notes, g.replyInput]) || !g.id
      || ids.has(g.id) || reserved.includes(g.id)
      || !Array.isArray(g.contacts) || g.contacts.some(c => !c || !texts([c.platform, c.handle]))
      || (g.permission != null && !['ask', 'private', 'public'].includes(g.permission))) throw problem()
    if (g.fieldCode) {
      if (!/^[A-HJ-NP-Z]{2}[2-9]{2}$/.test(g.fieldCode) || codes.has(g.fieldCode)) throw problem()
      codes.add(g.fieldCode)
    }
    ids.add(g.id)
  }
  for (const p of parsed.photos) {
    if (!p || !texts([p.stem, p.directory, p.code, p.jpgName ?? '']) || !index(p.index)
      || !texts(p.rawNames) || !texts(p.rawFormats) || !texts(p.groupIds) || !texts(p.pickedBy ?? [])
      || typeof p.selected !== 'boolean' || p.groupIds.some(id => !ids.has(id))
      || p.pickedBy?.some(id => !p.groupIds.includes(id))) throw problem()
    if (p.proofTag != null) {
      if (typeof p.proofTag !== 'string' || !p.proofTag || tags.has(p.proofTag)) throw problem()
      tags.add(p.proofTag)
    }
  }
  const scopes = new Set<string>()
  for (const proof of parsed.proofs ?? []) {
    if (!proof || !Array.isArray(proof.rows) || !digits(proof.minDigits) || typeof proof.prefix !== 'string'
      || scopes.has(proof.scope) || (!ids.has(proof.scope) && !reserved.slice(0, 3).includes(proof.scope))) throw problem()
    scopes.add(proof.scope)
    const seen = new Set<string>()
    const used = new Set<number>()
    for (const row of proof.rows) {
      if (!Array.isArray(row) || typeof row[0] !== 'string' || !index(row[1]) || typeof row[2] !== 'string'
        || seen.has(row[0]) || used.has(row[1])) throw problem()
      seen.add(row[0])
      used.add(row[1])
    }
  }
  return parsed as FurSelectSessionSnapshot
}

/**
 * Re-apply saved groups & selections onto freshly imported local PhotoItems by matching
 * directory+stem (preferred) or unique stem fallback.
 */
export function reconcileSnapshotWithPhotos(
  livePhotos: PhotoItem[],
  snapshot: FurSelectSessionSnapshot,
): { matchedCount: number; updatedPhotos: PhotoItem[]; unmatched: FurSelectSessionSnapshot['photos'] } {
  type KeyFields = Pick<PhotoItem, 'directory' | 'stem'>
  const stemKey = (photo: KeyFields) => photo.stem.toLowerCase()
  const fullKey = (photo: KeyFields) =>
    JSON.stringify([photo.directory.toLowerCase(), stemKey(photo)])

  // Duplicate keys on either side cannot identify a photo uniquely.
  function uniqueIndex<T extends KeyFields>(items: T[], keyOf: (item: T) => string) {
    const index = new Map<string, T | null>()
    for (const item of items) {
      const key = keyOf(item)
      index.set(key, index.has(key) ? null : item)
    }
    return index
  }

  const oldPaths = uniqueIndex(snapshot.photos, fullKey)
  const newPaths = uniqueIndex(livePhotos, fullKey)
  const oldNames = uniqueIndex(snapshot.photos, stemKey)
  const newNames = uniqueIndex(livePhotos, stemKey)

  const unmatched = new Set(snapshot.photos)
  let matchedCount = 0
  const updatedPhotos = livePhotos.map((photo) => {
    const path = fullKey(photo)
    const name = stemKey(photo)
    const exact = newPaths.get(path) === photo && oldPaths.get(path)
    const fallback = newNames.get(name) === photo && oldNames.get(name)
    const hit = exact || fallback
    if (!hit) return photo

    unmatched.delete(hit)
    matchedCount++
    return {
      ...photo,
      groupIds: [...hit.groupIds],
      selected: hit.selected,
      pickedBy: hit.pickedBy && [...hit.pickedBy],
      manualPick: hit.manualPick,
      proofTag: hit.proofTag,
    }
  })

  return { matchedCount, updatedPhotos, unmatched: [...unmatched] }
}
