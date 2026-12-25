import { describe, expect, it } from 'vitest'
import { pairPhotoFiles, resortAndRenumberPhotos } from '../filePairing'
import type { FileEntryLike } from '../../types'

function mockEntry(name: string, relativePath?: string, lastModified = 1000): FileEntryLike {
  return {
    name,
    relativePath: relativePath ?? name,
    size: 1024,
    lastModified,
  }
}

describe('pairPhotoFiles (JPG 与 RAW 智能配对)', () => {
  it('pairs JPG + NEF + XMP in the same directory case-insensitively', () => {
    const result = pairPhotoFiles([
      mockEntry('DSC_0001.JPG', 'shoot/DSC_0001.JPG'),
      mockEntry('dsc_0001.nef', 'shoot/dsc_0001.nef'),
      mockEntry('DSC_0001.xmp', 'shoot/DSC_0001.xmp'),
      mockEntry('DSC_0002.JPG', 'shoot/DSC_0002.JPG'),
      mockEntry('DSC_0003.ARW', 'shoot/DSC_0003.ARW'),
    ])

    expect(result.stats.totalPhotos).toBe(3)
    expect(result.stats.pairedJpgAndRaw).toBe(1)
    expect(result.stats.jpgOnly).toBe(1)
    expect(result.stats.rawOnly).toBe(1)
    expect(result.stats.withSidecars).toBe(1)

    expect(result.items[0].code).toBe('01')
    expect(result.items[0].jpgName).toBe('DSC_0001.JPG')
    expect(result.items[0].rawNames).toEqual(['dsc_0001.nef'])
    expect(result.items[0].rawFormats).toEqual(['NEF'])
    expect(result.items[0].sidecarNames).toEqual(['DSC_0001.xmp'])

    expect(result.items[2].previewSource).toBe('raw-embedded')
    expect(result.items[2].rawFormats).toEqual(['ARW'])
  })

  it('auto-pairs JPG and RAW split across JPG/ and RAW/ subfolders', () => {
    const result = pairPhotoFiles([
      mockEntry('IMG_1001.JPG', 'ConDay1/JPG/IMG_1001.JPG'),
      mockEntry('IMG_1002.JPG', 'ConDay1/JPG/IMG_1002.JPG'),
      mockEntry('IMG_1001.CR3', 'ConDay1/RAW/IMG_1001.CR3'),
      mockEntry('IMG_1002.CR3', 'ConDay1/RAW/IMG_1002.CR3'),
    ])

    expect(result.stats.totalPhotos).toBe(2)
    expect(result.stats.pairedJpgAndRaw).toBe(2)
    expect(result.stats.pairedAcrossFolders).toBe(2)
    expect(result.items[0].pairedAcrossFolders).toBe(true)
    expect(result.items[0].rawNames).toEqual(['IMG_1001.CR3'])
  })

  it('keeps same-named files in distinct folders separate without overwriting', () => {
    const result = pairPhotoFiles([
      mockEntry('DSC_0001.JPG', 'Day1/DSC_0001.JPG'),
      mockEntry('DSC_0001.NEF', 'Day1/DSC_0001.NEF'),
      mockEntry('DSC_0001.JPG', 'Day2/DSC_0001.JPG'),
      mockEntry('DSC_0001.NEF', 'Day2/DSC_0001.NEF'),
    ])

    expect(result.stats.totalPhotos).toBe(2)
    expect(result.stats.pairedJpgAndRaw).toBe(2)
    expect(result.items[0].directory).toBe('Day1')
    expect(result.items[1].directory).toBe('Day2')
  })

  it('ignores macOS resource forks, .DS_Store, Thumbs.db, and non-image files', () => {
    const result = pairPhotoFiles([
      mockEntry('._DSC_0001.JPG'),
      mockEntry('.DS_Store'),
      mockEntry('Thumbs.db'),
      mockEntry('notes.txt'),
      mockEntry('DSC_0001.JPG'),
    ])

    expect(result.stats.totalPhotos).toBe(1)
    expect(result.stats.ignoredFiles).toBe(4)
  })

  it('sorts naturally (IMG_2 before IMG_10) and supports re-sorting + custom prefix', () => {
    const result = pairPhotoFiles([
      mockEntry('IMG_10.JPG', undefined, 100),
      mockEntry('IMG_2.JPG', undefined, 300),
      mockEntry('IMG_1.JPG', undefined, 200),
    ])

    expect(result.items.map((i) => i.stem)).toEqual(['IMG_1', 'IMG_2', 'IMG_10'])
    expect(result.items.map((i) => i.code)).toEqual(['01', '02', '03'])

    const resorted = resortAndRenumberPhotos(result.items, 'time-asc', {
      prefix: 'F',
      minDigits: 3,
      startAt: 1,
    })
    expect(resorted.map((i) => i.stem)).toEqual(['IMG_10', 'IMG_1', 'IMG_2'])
    expect(resorted.map((i) => i.code)).toEqual(['F001', 'F002', 'F003'])
  })
})
