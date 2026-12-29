import { createZip } from '../../zip'
import { safeSegment } from './outputNames'
import type { FursuiterGroup, PhotoItem } from '../types'

export type LightroomColorLabel = '' | 'Red' | 'Yellow' | 'Green' | 'Blue' | 'Purple'

export interface XmpExportOptions {
  /** Star rating written to selected photos (0–5, default 5) */
  selectedRating: number
  /** Optional color label for Lightroom Classic (e.g. "Green" or "Red") */
  selectedLabel: LightroomColorLabel
  /** Include fursuiter group names & character names as Lightroom Keywords (dc:subject) */
  includeGroupKeywords: boolean
  /** Include convention/event name as a Lightroom Keyword */
  eventKeyword: string
  /** Export XMP for selected photos only, or all grouped photos (selected get stars, others get keywords) */
  mode: 'selected-only' | 'all-grouped'
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Generate an Adobe Lightroom Classic / Camera Raw / Bridge compatible XMP sidecar XML document.
 * Placing `<stem>.xmp` beside `<stem>.NEF`/`.ARW`/`.CR3` and running
 * "Metadata -> Read Metadata from Files" in Lightroom immediately applies Rating, Color Label, and Keywords!
 */
export function buildLightroomXmpXml(params: {
  rating?: number
  label?: LightroomColorLabel
  keywords?: string[]
  description?: string
}): string {
  const rating =
    params.rating !== undefined && params.rating > 0
      ? Math.max(0, Math.min(5, Math.round(params.rating)))
      : undefined

  const label = params.label?.trim() || ''
  const keywords = Array.from(
    new Set((params.keywords ?? []).map((k) => k.trim()).filter(Boolean)),
  )
  const description = params.description?.trim() || ''

  const attrs: string[] = [
    'rdf:about=""',
    'xmlns:xmp="http://ns.adobe.com/xap/1.0/"',
    'xmlns:dc="http://purl.org/dc/elements/1.1/"',
    'xmlns:lr="http://ns.adobe.com/lightroom/1.0/"',
  ]

  if (rating !== undefined) {
    attrs.push(`xmp:Rating="${rating}"`)
  }
  if (label) {
    attrs.push(`xmp:Label="${escapeXml(label)}"`)
  }

  const children: string[] = []

  if (keywords.length > 0) {
    const liLines = keywords.map((kw) => `          <rdf:li>${escapeXml(kw)}</rdf:li>`).join('\n')
    children.push(
      `      <dc:subject>\n        <rdf:Bag>\n${liLines}\n        </rdf:Bag>\n      </dc:subject>`,
    )
    children.push(
      `      <lr:hierarchicalSubject>\n        <rdf:Bag>\n${liLines}\n        </rdf:Bag>\n      </lr:hierarchicalSubject>`,
    )
  }

  if (description) {
    children.push(
      `      <dc:description>\n        <rdf:Alt>\n          <rdf:li xml:lang="x-default">${escapeXml(description)}</rdf:li>\n        </rdf:Alt>\n      </dc:description>`,
    )
  }

  const body =
    children.length > 0
      ? `    <rdf:Description ${attrs.join('\n      ')}>\n${children.join('\n')}\n    </rdf:Description>`
      : `    <rdf:Description ${attrs.join('\n      ')}/>`

  return [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="FurKit FurSelect XMP Writer">',
    '  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    body,
    '  </rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="w"?>',
    '',
  ].join('\n')
}

export interface GeneratedXmpEntry {
  filename: string
  stem: string
  xml: string
  keywords: string[]
  rating?: number
}

/**
 * Generate XMP sidecar entries for Lightroom Classic workflow.
 */
export function buildXmpEntriesForPhotos(
  photos: PhotoItem[],
  groups: FursuiterGroup[],
  options: XmpExportOptions,
): GeneratedXmpEntry[] {
  const groupMap = new Map(groups.map((g) => [g.id, g]))
  const entries: GeneratedXmpEntry[] = []

  for (const photo of photos) {
    const photoGroups = photo.groupIds
      .map((id) => groupMap.get(id))
      .filter((g): g is FursuiterGroup => Boolean(g))

    const shouldInclude =
      options.mode === 'selected-only'
        ? photo.selected
        : photo.selected || photoGroups.length > 0

    if (!shouldInclude) continue

    const keywords: string[] = []
    if (options.eventKeyword.trim()) {
      keywords.push(options.eventKeyword.trim())
    }
    if (options.includeGroupKeywords) {
      for (const g of photoGroups) {
        if (g.name.trim()) keywords.push(g.name.trim())
        if (g.characterName.trim() && g.characterName.trim() !== g.name.trim()) {
          keywords.push(g.characterName.trim())
        }
      }
    }

    // Sidecars can later be embedded in a public photo. Never embed private handles.
    const descriptionParts = options.includeGroupKeywords ? photoGroups.map(g => g.name) : []

    const rating = photo.selected ? options.selectedRating : undefined
    const label = photo.selected ? options.selectedLabel : ''

    const xml = buildLightroomXmpXml({
      rating,
      label,
      keywords,
      description: descriptionParts.join(' / '),
    })

    entries.push({
      filename: `${safeSegment(photo.stem)}.xmp`,
      stem: photo.stem,
      xml,
      keywords,
      rating,
    })
  }

  return entries
}

/**
 * Bundle Lightroom .xmp sidecar files into a tiny ZIP archive ready to unzip into the RAW folder.
 */
export async function zipLightroomXmpSidecars(
  photos: PhotoItem[],
  groups: FursuiterGroup[],
  options: XmpExportOptions,
): Promise<{ blob: Blob; count: number }> {
  const entries = buildXmpEntriesForPhotos(photos, groups, options)
  const names = new Set(entries.map(e => e.filename.toLowerCase()))
  if (names.size !== entries.length) throw new Error('发现同名 XMP，请分相机或文件夹导出。Duplicate XMP names. Export each folder separately.')
  const zip = await createZip()
  for (const entry of entries) {
    zip.file(entry.filename, entry.xml)
  }
  const blob = await zip.generateAsync({ type: 'blob' })
  return { blob, count: entries.length }
}
