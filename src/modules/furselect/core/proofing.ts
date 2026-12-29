import type { PhotoItem, ProofSheet, SelectionState } from '../types'
import { formatPhotoCode } from './filePairing'

type Selectable = SelectionState & Pick<PhotoItem, 'selected' | 'groupIds'>

export function recipients(p: Selectable): string[] {
  return p.pickedBy ?? (p.selected && p.groupIds.length === 1 ? p.groupIds : [])
}

export function isManual(p: Selectable): boolean {
  return p.manualPick ?? (p.selected && recipients(p).length === 0)
}

export function pickedFor(p: Selectable, group: string): boolean {
  return recipients(p).includes(group)
}

export function assignPicks(p: Selectable, ids: string[], manual: boolean) {
  p.pickedBy = [...new Set(ids.filter(id => p.groupIds.includes(id)))]
  p.manualPick = manual
  p.selected = manual || p.pickedBy.length > 0
}

/** A photographer can change their own picks without revoking someone else's reply. */
export function setPick(p: Selectable, group: string | null, value: boolean) {
  const ids = recipients(p)
  if (group === null) return assignPicks(p, ids, value)
  if (!p.groupIds.includes(group)) return
  assignPicks(p, value ? [...ids, group] : ids.filter(id => id !== group), isManual(p))
}

export function changeGroups(p: Selectable, next: string[], mergeInto?: string) {
  const manual = isManual(p)
  const before = recipients(p)
  p.groupIds = [...new Set(next)]
  const ids = before.flatMap(id => p.groupIds.includes(id) ? [id] : mergeInto ? [mergeInto] : [])
  // A detached pick is still worth editing, but does not belong to the new recipient.
  assignPicks(p, ids, manual || (before.length > 0 && !ids.length))
}

export function useIssuedNumbers(photos: PhotoItem[], proof: ProofSheet): PhotoItem[] {
  const known = new Map(proof.rows.map(row => [row[0], row]))
  let next = proof.rows.reduce((m, row) => Math.max(m, row[1]), 0)
  return photos.map(p => {
    const old = p.proofTag && known.get(p.proofTag)
    if (old) return { ...p, index: old[1], code: old[2] }
    const index = ++next
    return { ...p, index, code: formatPhotoCode(index, { ...proof, startAt: 1 }) }
  })
}

/** Only frames that appeared on the last issued sheet can be picked by chat. */
export function issuedPhotos(photos: PhotoItem[], proof?: ProofSheet): PhotoItem[] {
  if (!proof) return photos
  const tags = new Set(proof.rows.map(row => row[0]))
  return photos.filter(p => p.proofTag && tags.has(p.proofTag))
}
