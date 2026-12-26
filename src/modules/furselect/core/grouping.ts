import type {
  FurSelectSessionSnapshot,
  FursuiterGroup,
  NumberingOptions,
  PhotoItem,
  SortMode,
} from '../types'
import { computeRecommendedDigits, formatPhotoCode } from './filePairing'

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
): PhotoItem[] {
  if (scopeGroupId === 'all') {
    return photos
  }
  if (scopeGroupId === 'ungrouped') {
    return photos.filter((p) => p.groupIds.length === 0)
  }
  if (scopeGroupId === 'multi') {
    return photos.filter((p) => p.groupIds.length >= 2)
  }

  const groupPhotos = photos.filter((p) => p.groupIds.includes(scopeGroupId))
  if (!useLocalNumbering) {
    return groupPhotos
  }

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
    photos: params.photos.map((p) => ({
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
  return parsed as FurSelectSessionSnapshot
}

/**
 * Re-apply saved groups & selections onto freshly imported local PhotoItems by matching
 * directory+stem (preferred) or unique stem fallback.
 */
export function reconcileSnapshotWithPhotos(
  livePhotos: PhotoItem[],
  snapshot: FurSelectSessionSnapshot,
): { matchedCount: number; updatedPhotos: PhotoItem[] } {
  const byDirStem = new Map<string, FurSelectSessionSnapshot['photos'][number]>()
  const byStem = new Map<string, FurSelectSessionSnapshot['photos'][number]>()

  for (const sp of snapshot.photos) {
    byDirStem.set(`${sp.directory.toLowerCase()}::${sp.stem.toLowerCase()}`, sp)
    byStem.set(sp.stem.toLowerCase(), sp)
  }

  let matchedCount = 0
  const updatedPhotos = livePhotos.map((photo) => {
    const exact = byDirStem.get(`${photo.directory.toLowerCase()}::${photo.stem.toLowerCase()}`)
    const fallback = byStem.get(photo.stem.toLowerCase())
    const hit = exact ?? fallback
    if (!hit) return photo

    matchedCount++
    return {
      ...photo,
      groupIds: [...hit.groupIds],
      selected: hit.selected,
    }
  })

  return { matchedCount, updatedPhotos }
}
