import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useFurSelect } from '../../composables/useFurSelect'
import { DEMO_PHOTOS } from '../../demoData'

const real = [{ name: 'REAL.JPG', size: 42, lastModified: 1 }]
const sample = () => new Response(new Uint8Array([1, 2, 3]), { status: 200 })

function holdRequest() {
  let finish!: () => void
  const wait = new Promise<void>(resolve => { finish = resolve })
  vi.stubGlobal('fetch', vi.fn(async () => {
    await wait // The response may already be in flight when aborted.
    return sample()
  }))
  return finish
}

beforeEach(() => { vi.stubGlobal('fetch', vi.fn(async () => sample())) })
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('temporary demo workspace', () => {
  it.each(['replace', 'append'] as const)('returns the photographer’s settings on %s', async mode => {
    const s = useFurSelect()
    Object.assign(s.creditInfo, { photographer: 'my-photo', eventName: 'my-event', extraNote: 'private' })
    s.contactOptions.title = 'my-title'
    s.findPosterOptions.photographerHandle = 'my-contact'
    s.numbering.prefix = 'LK'
    s.numbering.startAt = 31
    await s.loadDemoPhotos()
    expect(s.photos.value).toHaveLength(DEMO_PHOTOS.length)
    s.singleOptions.watermarkText = 'demo-edit'
    await s.importEntries(real, mode)
    expect(s.photos.value.map(p => p.stem)).toEqual(['REAL'])
    expect(s.groups.value).toEqual([])
    expect(s.creditInfo).toMatchObject({ photographer: 'my-photo', eventName: 'my-event', fursuiter: '', extraNote: 'private' })
    expect(s.contactOptions.title).toBe('my-title')
    expect(s.singleOptions.watermarkText).not.toBe('demo-edit')
    expect(s.findPosterOptions.photographerHandle).toBe('my-contact')
    expect(s.numbering).toMatchObject({ prefix: 'LK', startAt: 31 })
    expect(s.exportSessionJson()).not.toContain('极兽聚')
    expect(s.isDemoMode.value).toBe(false)
    s.dispose()
  })

  it('never treats demonstration files as original photos during project import', async () => {
    const src = useFurSelect()
    await src.importEntries(real)
    src.createGroup({ name: 'recipient' })
    const s = useFurSelect()
    await s.loadDemoPhotos()
    s.importSessionJson(src.exportSessionJson())
    expect(s.photos.value.map(p => p.stem)).toEqual(['REAL'])
    expect(s.groups.value.map(g => g.name)).toEqual(['recipient'])
    expect(s.creditInfo.characterName).toBe('')
    expect(s.creditInfo.fursuiter).toBe('')
    expect(s.isDemoMode.value).toBe(false)
    s.dispose()
  })

  it('isolates directory, watermark and delivery data in both directions and revokes previews on exit', async () => {
    const write = vi.fn()
    vi.stubGlobal('window', { localStorage: { getItem: () => null, setItem: write } })
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    const s = useFurSelect()
    const realGroup = s.createGroup({ name: 'original' })
    s.saveGroupToDirectory(realGroup)
    s.clearAll()
    s.creditInfo.deliveryCode = 'private'
    s.contactOptions.watermarkText = 'private'
    s.creditInfo.photographer = 'original'
    await nextTick()
    write.mockClear()
    await s.loadDemoPhotos()
    expect(s.savedDirectory.value).toEqual([])
    expect(s.creditInfo.deliveryCode).toBe('')
    expect(s.contactOptions.watermarkText).not.toBe('private')
    expect(s.exportSessionJson()).not.toContain('original')
    s.saveGroupToDirectory(s.groups.value[0])
    await nextTick()
    expect(write).not.toHaveBeenCalled()
    s.clearAll()
    await nextTick()
    expect(s.savedDirectory.value.map(g => g.name)).toEqual(['original'])
    expect(s.creditInfo.deliveryCode).toBe('private')
    expect(s.contactOptions.watermarkText).toBe('private')
    expect(s.creditInfo).toMatchObject({ photographer: 'original', eventName: '', maker: '' })
    expect(JSON.stringify(write.mock.calls)).not.toContain('星野')
    expect(revoke).toHaveBeenCalledTimes(DEMO_PHOTOS.length)
  })

  it.each(['import', 'restore', 'clear', 'dispose', 'roster'] as const)('ignores late demo completion after %s', async action => {
    const s = useFurSelect()
    const finish = holdRequest()
    const job = s.loadDemoPhotos()
    if (action === 'import') await s.importEntries(real)
    if (action === 'restore') {
      const src = useFurSelect()
      await src.importEntries(real)
      s.importSessionJson(src.exportSessionJson())
    }
    if (action === 'clear') s.clearAll()
    if (action === 'dispose') s.dispose()
    if (action === 'roster') s.createGroup({ name: 'real-roster' })
    finish()
    await job
    expect(s.photos.value.map(p => p.stem)).toEqual(['import', 'restore'].includes(action) ? ['REAL'] : [])
    expect(s.groups.value.map(g => g.name)).toEqual(action === 'roster' ? ['real-roster'] : [])
    expect(s.isDemoMode.value).toBe(false)
    expect(fetch).toHaveBeenCalledTimes(1)
    s.dispose()
  })

  it('preserves a roster even when no photos have been imported', async () => {
    const s = useFurSelect()
    s.createGroup({ name: 'first meeting' })
    await s.loadDemoPhotos()
    expect(fetch).not.toHaveBeenCalled()
    expect(s.groups.value.map(g => g.name)).toEqual(['first meeting'])
    s.dispose()
  })

  it('does not discard a demo when a folder contains no photos', async () => {
    const s = useFurSelect()
    await s.loadDemoPhotos()
    expect(await s.importEntries([{ name: 'notes.txt', size: 2, lastModified: 1 }])).toBe(false)
    expect(s.isDemoMode.value).toBe(true)
    expect(s.photos.value).toHaveLength(DEMO_PHOTOS.length)
    s.dispose()
  })

  it('uses the incoming event and credit on proofs, discarding stale recipient details', async () => {
    const src = useFurSelect()
    Object.assign(src.creditInfo, { photographer: 'second', eventName: 'new show' })
    await src.importEntries(real)
    const s = useFurSelect()
    Object.assign(s.creditInfo, { photographer: 'first', eventName: 'old', maker: 'maker', deliveryCode: '1234' })
    s.findPosterOptions.photographerHandle = 'first'
    await s.loadDemoPhotos()
    s.importSessionJson(src.exportSessionJson())
    expect(s.contactOptions.title).toContain('new show')
    expect(s.contactOptions.subtitle).toContain('second')
    expect(s.findPosterOptions.title).toContain('new show')
    expect(s.findPosterOptions.photographerHandle).toBe('second')
    expect(s.creditInfo).toMatchObject({ maker: '', deliveryCode: '' })
    s.dispose()
  })

  it('leaves the workspace untouched if sample photos are unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(sample()).mockRejectedValue(new Error('offline')))
    const s = useFurSelect()
    const before = s.exportSessionJson()
    await s.loadDemoPhotos()
    expect(s.isDemoMode.value).toBe(false)
    expect(s.photos.value).toEqual([])
    expect(s.groups.value).toEqual([])
    expect(JSON.parse(s.exportSessionJson()).eventName).toEqual(JSON.parse(before).eventName)
    s.dispose()
  })
})
