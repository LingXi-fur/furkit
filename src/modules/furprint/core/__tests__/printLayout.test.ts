import { describe, expect, it } from 'vitest'
import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  assignDesignsToSlots,
  computeA4Layout,
  FREEBIE_PRESETS,
  mmToPx,
} from '../printLayout'

describe('printLayout (A4 无料精准毫米拼版与出血计算)', () => {
  it('converts A4 millimeters to 300 DPI print pixels accurately', () => {
    expect(mmToPx(A4_WIDTH_MM, 300)).toBe(2480)
    expect(mmToPx(A4_HEIGHT_MM, 300)).toBe(3508)
  })

  it('fits optimal non-overlapping slots within A4 bounds for every preset', () => {
    for (const preset of FREEBIE_PRESETS) {
      const layout = computeA4Layout(preset)
      expect(layout.totalSlots).toBeGreaterThanOrEqual(4)
      expect(layout.slots).toHaveLength(layout.totalSlots)

      for (const slot of layout.slots) {
        expect(slot.bleedX).toBeGreaterThanOrEqual(0)
        expect(slot.bleedY).toBeGreaterThanOrEqual(0)
        expect(slot.bleedX + slot.bleedW).toBeLessThanOrEqual(layout.pageWidthMm + 0.01)
        expect(slot.bleedY + slot.bleedH).toBeLessThanOrEqual(layout.pageHeightMm + 0.01)
      }
    }
  })

  it('maximizes 90x54mm calling cards to 10 per A4 and 54x86mm photocards to 9 per A4', () => {
    const cardPreset = FREEBIE_PRESETS.find((p) => p.id === 'card-90x54')!
    const cardLayout = computeA4Layout(cardPreset)
    expect(cardLayout.totalSlots).toBe(10)

    const photoPreset = FREEBIE_PRESETS.find((p) => p.id === 'photocard-54x86')!
    const photoLayout = computeA4Layout(photoPreset)
    expect(photoLayout.totalSlots).toBe(9)
  })

  it('mirrors column indices for double-sided back printing alignment and cycles multi-design mixed imposition', () => {
    const cardPreset = FREEBIE_PRESETS.find((p) => p.id === 'card-90x54')!
    const front = computeA4Layout(cardPreset, { mirrorForBackSide: false })
    const back = computeA4Layout(cardPreset, { mirrorForBackSide: true })
    expect(front.slots[0].col).toBe(0)
    expect(back.slots[0].col).toBe(front.cols - 1)

    const mixed = assignDesignsToSlots(['Fox', 'Wolf', 'Bunny'], 5)
    expect(mixed).toEqual(['Fox', 'Wolf', 'Bunny', 'Fox', 'Wolf'])
  })

  it('aligns all nine FurDex card faces and mirrored backs without cropping the card aspect', () => {
    const preset = FREEBIE_PRESETS.find((p) => p.id === 'furdex-63x88')!
    const front = computeA4Layout(preset)
    const back = computeA4Layout(preset, { mirrorForBackSide: true })
    expect([front.orientation, front.cols, front.rows]).toEqual(['portrait', 3, 3])
    for (const [i, slot] of front.slots.entries()) {
      expect([slot.trimW, slot.trimH]).toEqual([63, 88])
      expect([mmToPx(slot.trimW), mmToPx(slot.trimH)]).toEqual([744, 1039])
      expect(slot.bleedX).toBeGreaterThanOrEqual(5)
      expect(slot.bleedX + slot.bleedW).toBeLessThanOrEqual(205)
      expect(slot.bleedY).toBeGreaterThanOrEqual(5)
      expect(slot.bleedY + slot.bleedH).toBeLessThanOrEqual(286)
      expect(slot.trimY).toBe(back.slots[i].trimY)
      expect(slot.trimX + slot.trimW + back.slots[i].trimX).toBe(210)
    }
  })
})
