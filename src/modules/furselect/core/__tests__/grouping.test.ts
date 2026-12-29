import { describe, expect, it } from 'vitest'
import {
  autoClusterByTimeGap,
  buildSessionSnapshot,
  getInclusiveIdRange,
  getScopedPhotos,
  parseSessionSnapshot,
  reconcileSnapshotWithPhotos,
} from '../grouping'
import type { FursuiterGroup, PhotoItem } from '../../types'

function makePhoto(id: string, index: number, lastModified: number, groupIds: string[] = []): PhotoItem {
  return {
    id,
    index,
    code: String(index).padStart(2, '0'),
    stem: `DSC_${1000 + index}`,
    directory: 'Con',
    jpgName: `DSC_${1000 + index}.JPG`,
    rawFiles: [],
    rawNames: [`DSC_${1000 + index}.NEF`],
    rawRelativePaths: [`DSC_${1000 + index}.NEF`],
    rawFormats: ['NEF'],
    sidecarFiles: [],
    sidecarNames: [],
    pairedAcrossFolders: false,
    lastModified,
    previewSource: 'jpg',
    previewStatus: 'ready',
    groupIds,
    selected: false,
  }
}

describe('grouping (毛毛分组、时间间隔预分簇与会话持久化)', () => {
  it('clusters photos automatically by shooting time gap', () => {
    const t0 = 1700000000000
    const photos = [
      makePhoto('p1', 1, t0),
      makePhoto('p2', 2, t0 + 30_000),
      makePhoto('p3', 3, t0 + 60_000),
      // 5 minute walk to next fursuiter
      makePhoto('p4', 4, t0 + 360_000),
      makePhoto('p5', 5, t0 + 390_000),
      // 10 minute walk to third fursuiter
      makePhoto('p6', 6, t0 + 990_000),
    ]

    const clusters = autoClusterByTimeGap(photos, 3)
    expect(clusters).toHaveLength(3)
    expect(clusters[0].photoIds).toEqual(['p1', 'p2', 'p3'])
    expect(clusters[1].photoIds).toEqual(['p4', 'p5'])
    expect(clusters[2].photoIds).toEqual(['p6'])
  })

  it('computes inclusive Shift+Click range regardless of direction', () => {
    const photos = [makePhoto('a', 1, 1), makePhoto('b', 2, 2), makePhoto('c', 3, 3), makePhoto('d', 4, 4)]
    expect(getInclusiveIdRange(photos, 'b', 'd')).toEqual(['b', 'c', 'd'])
    expect(getInclusiveIdRange(photos, 'd', 'b')).toEqual(['b', 'c', 'd'])
  })

  it('scopes photos to a single fursuiter group with clean 1-based local codes and supports duo photos', () => {
    const photos = [
      makePhoto('p1', 1, 1, ['fox']),
      makePhoto('p2', 2, 2, ['leopard']),
      makePhoto('p3', 3, 3, ['fox', 'leopard']), // duo photo!
      makePhoto('p4', 4, 4, []),
    ]

    const foxView = getScopedPhotos(photos, 'fox', { prefix: '', minDigits: 2, startAt: 1 }, true)
    expect(foxView.map((p) => p.id)).toEqual(['p1', 'p3'])
    expect(foxView.map((p) => p.code)).toEqual(['01', '02'])

    const ungrouped = getScopedPhotos(photos, 'ungrouped', { prefix: '', minDigits: 2, startAt: 1 })
    expect(ungrouped.map((p) => p.id)).toEqual(['p4'])

    const multi = getScopedPhotos(photos, 'multi', { prefix: '', minDigits: 2, startAt: 1 })
    expect(multi.map((p) => p.id)).toEqual(['p3'])
  })

  it('serializes, parses, and reconciles a session snapshot across browser reloads', () => {
    const groups: FursuiterGroup[] = [
      {
        id: 'g1',
        name: '极地白狐',
        characterName: '雪团',
        maker: '绒绒星工坊',
        color: '#d97706',
        status: 'finding',
        contacts: [{ platform: 'xhs', handle: '@白茶狐' }],
        replyInput: '01',
        notes: '中庭戴条纹围巾',
      },
    ]
    const photos = [
      { ...makePhoto('p1', 1, 1000, ['g1']), selected: true },
      makePhoto('p2', 2, 2000, []),
    ]

    const snapshot = buildSessionSnapshot({
      eventName: '极兽聚 2026',
      photographer: '@星野毛摄',
      sortMode: 'name-asc',
      numbering: { prefix: '', minDigits: 2, startAt: 1 },
      groups,
      photos,
    })

    const restored = parseSessionSnapshot(JSON.stringify(snapshot))
    expect(restored.groups[0].name).toBe('极地白狐')

    // Re-import fresh files later and reconcile
    const freshPhotos = [makePhoto('new-1', 1, 1000), makePhoto('new-2', 2, 2000)]
    const { matchedCount, updatedPhotos } = reconcileSnapshotWithPhotos(freshPhotos, restored)
    expect(matchedCount).toBe(2)
    expect(updatedPhotos[0].groupIds).toEqual(['g1'])
    expect(updatedPhotos[0].selected).toBe(true)
    expect(updatedPhotos[1].groupIds).toEqual([])
  })

  it('never guesses a moved file when two cameras shared the same name', () => {
    const first = { ...makePhoto('a', 1, 1, ['a']), directory: 'Cam-A', selected: true }
    const second = { ...makePhoto('b', 1, 2, ['b']), directory: 'Cam-B' }
    const moved = { ...makePhoto('new', 1, 3), directory: 'Moved' }
    const same = { ...moved, directory: 'cam-a' }
    const saved = buildSessionSnapshot({
      photos: [first, second], eventName: '', photographer: '', groups: [],
      sortMode: 'name-asc', numbering: { prefix: '', minDigits: 2, startAt: 1 },
    })
    for (const photos of [saved.photos, [...saved.photos].reverse()]) {
      const { matchedCount, updatedPhotos } = reconcileSnapshotWithPhotos([moved, same], {
        ...saved, photos,
      })
      expect(matchedCount).toBe(1)
      expect(updatedPhotos[0].groupIds).toEqual([])
      expect(updatedPhotos[0].selected).toBe(false)
      expect(updatedPhotos[1].groupIds).toEqual(['a'])
      expect(updatedPhotos[1].selected).toBe(true)
    }
  })

  it('uses a unique moved stem once, never copying a single saved selection to two live files', () => {
    const original = { ...makePhoto('a', 1, 1, ['a']), directory: 'cam-A', selected: true }
    const moved = { ...makePhoto('new', 1, 2), directory: 'cam-B' }
    const saved = buildSessionSnapshot({
      photos: [original], eventName: '', photographer: '', groups: [],
      sortMode: 'name-asc', numbering: { prefix: '', minDigits: 2, startAt: 1 },
    })
    expect(reconcileSnapshotWithPhotos([moved], saved).matchedCount).toBe(1)
    const extra = { ...moved, id: 'extra', directory: 'cam-C' }
    expect(reconcileSnapshotWithPhotos([moved, extra], saved).matchedCount).toBe(0)
    const same = { ...moved, directory: 'cam-a' }
    expect(reconcileSnapshotWithPhotos([same, extra], saved).matchedCount).toBe(1)
    expect(reconcileSnapshotWithPhotos([same, { ...same, id: 'copy' }], saved).matchedCount).toBe(0)
    const bad = { ...saved, photos: [...saved.photos, ...saved.photos] }
    expect(reconcileSnapshotWithPhotos([same], bad).matchedCount).toBe(0)
  })
})
