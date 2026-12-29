import { describe, expect, it } from 'vitest'
import { useFurSelect } from '../../composables/useFurSelect'
import { pairPhotoFiles } from '../filePairing'
import { parseSelectionReply } from '../replyParser'
import { buildDeliverySummary, buildPickListCsv } from '../deliveryTracker'
import { generateGroupedPosixCopyScript, generateGroupedPowerShellCopyScript } from '../exportHelper'
import { buildXmpEntriesForPhotos, zipLightroomXmpSidecars } from '../xmpBuilder'
import { uniqueNames } from '../outputNames'

function shoot() {
  const s = useFurSelect()
  for (const id of ['A', 'B']) s.createGroup({ id, name: id, contacts: [{ platform: 'qq', handle: 'never-publish' }] })
  s.photos.value = pairPhotoFiles(['DSC_010.jpg', 'DSC_020.jpg', 'DSC_030.jpg'].map(
    name => ({ name, size: 42, lastModified: 1 }),
  )).items
  const [both, a, b] = s.photos.value
  s.assignPhotosToGroup([both.id, a.id], 'A')
  s.assignPhotosToGroup([both.id, b.id], 'B', 'add')
  s.setActiveGroup('A')
  return s
}

describe('two recipients, one shared shot', () => {
  it('previews safely, preserves earlier replies, adds and undoes', () => {
    const s = shoot()
    s.replyInput.value = '001'
    expect(s.replyMatches.value[0].stem).toBe('DSC_010')
    expect(s.selectedCount.value).toBe(0)
    s.applyParsedReply()
    s.setActiveGroup('B')
    expect(s.scopedSelectedCount.value).toBe(0)
    s.replyInput.value = '002'
    s.applyParsedReply()
    expect(s.selectedPhotos.value.map(p => p.stem)).toEqual(['DSC_010', 'DSC_030'])
    for (const text of ['', '不确定', '99', '都不要', 'QQ 12345678', 'DSC_0001.JPG']) {
      s.replyInput.value = text
      expect(s.applyParsedReply()).toBe(false)
    }
    s.replyInput.value = '1'
    s.applyParsedReply('add')
    expect(s.requestedCopies.value).toBe(3)
    expect(s.selectedCount.value).toBe(2)
    s.undoReply()
    expect(s.requestedCopies.value).toBe(2)
    expect(s.replyInput.value).toBe('002')
    s.setActiveGroup('all')
    s.selectAllPhotos(false)
    expect(s.selectedCount.value).toBe(2)
    s.setActiveGroup('A')
    expect(s.scopedSelectedPhotos.value[0].stem).toBe('DSC_010')
  })

  it('keeps numbers through sorting and a project round trip, reserves deleted slots', () => {
    const s = shoot()
    s.issueNumbers('A', s.scopeFor('A'))
    s.sortMode.value = 'name-desc'
    s.numbering.prefix = 'X'
    s.applySortAndNumbering()
    const next = useFurSelect()
    next.importSessionJson(s.exportSessionJson())
    next.setActiveGroup('A')
    next.replyInput.value = '01'
    next.applyParsedReply()
    expect(next.scopedSelectedPhotos.value[0].stem).toBe('DSC_010')
    next.assignPhotosToGroup([next.photos.value[0].id], 'A', 'add')
    expect(next.newPhotoCount.value).toBe(1)
    next.replyInput.value = '全都要'
    expect(next.replyMatches.value.length).toBe(2)
    next.assignPhotosToGroup([next.photos.value[1].id], 'A', 'remove')
    expect(next.scopeFor('A').map(p => p.index)).toEqual([3, 1])
    next.issueNumbers('A', next.scopeFor('A'))
    expect(next.replyMatches.value.length).toBe(2)
    next.replyInput.value = '02'
    expect(next.applyParsedReply()).toBe(false)
    next.resetNumbers()
    expect(next.scopeFor('A')[0].code).toMatch(/^X0*1$/)
  })

  it('uses per-person picks for scripts, DM totals and contact-free delivery checklist', () => {
    const s = shoot()
    s.updateGroup('A', { name: '=SUM(A1)', permission: 'public' })
    s.updateGroup('B', { permission: 'private' })
    s.replyInput.value = '01'
    s.applyParsedReply()
    s.creditInfo.deliveryLink = 'private'
    s.setActiveGroup('B')
    expect(s.creditInfo.deliveryLink).toBe('')
    s.replyInput.value = '02'
    s.applyParsedReply()
    const groups = s.groups.value
    const photos = s.photos.value
    expect(buildDeliverySummary(groups, photos).rows.map(r => r.selectedCount)).toEqual([1, 1])
    const csv = buildPickListCsv(groups, photos)
    expect(csv).toContain("'=SUM(A1)")
    expect(csv).toContain('仅私发')
    expect(csv).not.toContain('never-publish')
    const options = { scope: 'all' as const, includeSidecars: false, extraRawExtensions: [], targetFolderName: 'Test', onlySelected: true }
    for (const write of [generateGroupedPosixCopyScript, generateGroupedPowerShellCopyScript]) {
      const script = write(photos, groups, options)
      expect(script.match(/DSC_010.jpg/g)).toHaveLength(1)
      expect(script).not.toContain('DSC_020')
      expect(script).toContain('DSC_030')
    }
    const copy = useFurSelect()
    copy.importSessionJson(s.exportSessionJson())
    expect(copy.requestedCopies.value).toBe(2)
    copy.mergeGroupInto('A', 'B')
    expect(copy.scopeFor('B').filter(p => p.selected)).toHaveLength(2)
  })

  it('does not infer the recipient of an old shared pick, ignores duplicate stems and sparse codes', () => {
    const s = shoot()
    const p = s.photos.value[0]
    delete p.pickedBy
    delete p.manualPick
    p.selected = true
    expect(s.scopedSelectedCount.value).toBe(0)
    expect(s.selectedCount.value).toBe(1)
    const result = parseSelectionReply('DSC_010, 02', {
      minIndex: 1, maxIndex: 3, photos: [{ index: 1, stem: 'DSC_010' }, { index: 3, stem: 'DSC_010' }],
    })
    expect(result.selected).toEqual([])
    expect(result.warnings.join()).toContain('同名')
    expect(result.outOfRange).toEqual([2])
  })

  it('keeps metadata across partial reattachment and rejects conflicting projects atomically', async () => {
    const s = shoot()
    s.replyInput.value = '全都要'
    s.applyParsedReply()
    const next = useFurSelect()
    next.importSessionJson(s.exportSessionJson())
    await next.importEntries([{ name: 'DSC_010.jpg', size: 10, lastModified: 1 }], 'append')
    expect(next.photos.value).toHaveLength(3)
    expect(next.selectedCount.value).toBe(2)
    const invalid = JSON.parse(next.exportSessionJson())
    invalid.proofs[0].rows.push(invalid.proofs[0].rows[0])
    expect(() => next.importSessionJson(JSON.stringify(invalid))).toThrow()
    expect(next.scopeFor('A').filter(p => p.selected)).toHaveLength(2)
  })

  it('avoids name collisions and excludes contact info from XMP', async () => {
    expect(uniqueNames(['A.JPG', 'a.jpg', 'a__2.jpg'])).toEqual(['A.JPG', 'a__3.jpg', 'a__2.jpg'])
    const s = shoot()
    const options = { mode: 'all-grouped' as const, selectedRating: 5 as const, selectedLabel: 'Green' as const, includeGroupKeywords: true, eventKeyword: '' }
    const p = s.photos.value[0]
    expect(buildXmpEntriesForPhotos([p], s.groups.value, options)[0].xml).not.toContain('never-publish')
    await expect(zipLightroomXmpSidecars([p, p], s.groups.value, options)).rejects.toThrow(/同名/)
  })
})
