import { describe, expect, it } from 'vitest'
import {
  buildSimilarityMatrix,
  clusterByVisualSimilarity,
  computeFurVisualSimilarity,
  extractFurVisualSignatureFromRgba,
  findSimilarFursuitPhotos,
} from '../visualFurClusterer'

/**
 * Synthesize a 64x64 RGBA test image representing a fursuiter centered in front of a background:
 * - Outer border: `bgRgb`
 * - Upper center (head/ears): `headRgb` + optional `accentRgb`
 * - Lower center (torso/outfit): `torsoRgb`
 */
function createSyntheticFursuitImage(params: {
  bgRgb: [number, number, number]
  headRgb: [number, number, number]
  torsoRgb: [number, number, number]
  accentRgb?: [number, number, number]
  spotted?: boolean
  warmShift?: number
}): Uint8ClampedArray {
  const w = 64
  const h = 64
  const data = new Uint8ClampedArray(w * h * 4)
  const shift = params.warmShift ?? 0

  const writePixel = (x: number, y: number, rgb: [number, number, number]) => {
    const idx = (y * w + x) * 4
    data[idx] = Math.max(0, Math.min(255, rgb[0] + shift))
    data[idx + 1] = Math.max(0, Math.min(255, rgb[1]))
    data[idx + 2] = Math.max(0, Math.min(255, rgb[2] - shift))
    data[idx + 3] = 255
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let rgb = params.bgRgb
      // Head ellipse in upper center
      const hdx = (x - 32) / 14
      const hdy = (y - 20) / 13
      if (hdx * hdx + hdy * hdy <= 1) {
        rgb = params.headRgb
        if (params.accentRgb && y < 14 && Math.abs(x - 32) > 5) {
          rgb = params.accentRgb
        }
      }
      // Torso rectangle in lower center
      if (x >= 18 && x <= 46 && y >= 33 && y <= 58) {
        rgb = params.torsoRgb
        if (params.spotted && ((x + y) % 5 === 0 || (x - y + 64) % 7 === 0)) {
          rgb = [35, 35, 38]
        }
      }
      writePixel(x, y, rgb)
    }
  }
  return data
}

describe('visualFurClusterer (纯前端毛毛视觉特征自动分组)', () => {
  it('groups the SAME fursuiter across different backgrounds & lighting while separating different fursuiters shot seconds apart', () => {
    const t0 = 1766640000000

    // Fursuiter 1: Sky-blue & white arctic fox (shot morning atrium + afternoon hallway!)
    const fox1 = extractFurVisualSignatureFromRgba(
      createSyntheticFursuitImage({
        bgRgb: [210, 212, 215], // bright indoor atrium
        headRgb: [242, 246, 250],
        accentRgb: [90, 175, 240],
        torsoRgb: [110, 185, 245],
      }),
      64,
      64,
      { photoId: 'fox-morning', lastModified: t0 },
    )
    const fox2 = extractFurVisualSignatureFromRgba(
      createSyntheticFursuitImage({
        bgRgb: [60, 62, 68], // completely different dark hallway background + slight warm lighting!
        headRgb: [240, 244, 248],
        accentRgb: [85, 170, 238],
        torsoRgb: [105, 180, 242],
        warmShift: 12,
      }),
      64,
      64,
      { photoId: 'fox-afternoon', lastModified: t0 + 3 * 3600_000 }, // 3 hours later!
    )

    // Fursuiter 2: Pastel pink bunny (shot only 10 seconds after fox-morning!)
    const bunny1 = extractFurVisualSignatureFromRgba(
      createSyntheticFursuitImage({
        bgRgb: [80, 125, 70], // garden green background
        headRgb: [248, 175, 205],
        accentRgb: [255, 245, 250],
        torsoRgb: [245, 165, 198],
      }),
      64,
      64,
      { photoId: 'bunny-1', lastModified: t0 + 10_000 },
    )
    const bunny2 = extractFurVisualSignatureFromRgba(
      createSyntheticFursuitImage({
        bgRgb: [95, 130, 80],
        headRgb: [245, 170, 200],
        accentRgb: [255, 240, 248],
        torsoRgb: [240, 160, 195],
      }),
      64,
      64,
      { photoId: 'bunny-2', lastModified: t0 + 25_000 },
    )

    // Fursuiter 3: Golden shiba in olive hoodie
    const shiba1 = extractFurVisualSignatureFromRgba(
      createSyntheticFursuitImage({
        bgRgb: [165, 125, 65],
        headRgb: [225, 160, 80],
        torsoRgb: [88, 102, 72],
      }),
      64,
      64,
      { photoId: 'shiba-1', lastModified: t0 + 40_000 },
    )

    // Verify same-fursuiter similarity beats cross-fursuiter similarity decisively
    const sameFoxSim = computeFurVisualSimilarity(fox1, fox2)
    const foxVsBunnySim = computeFurVisualSimilarity(fox1, bunny1, { useTimePrior: true })
    expect(sameFoxSim).toBeGreaterThan(0.72)
    expect(foxVsBunnySim).toBeLessThan(0.55)

    // Cluster all 5 photos purely by visual identity (no time prior)
    const sigs = [fox1, bunny1, bunny2, shiba1, fox2]
    const matrix = buildSimilarityMatrix(sigs, { useTimePrior: false })
    const clusters = clusterByVisualSimilarity(sigs, matrix, 52)

    expect(clusters).toHaveLength(3)
    expect(clusters[0].photoIds).toEqual(['fox-morning', 'fox-afternoon'])
    expect(clusters[1].photoIds).toEqual(['bunny-1', 'bunny-2'])
    expect(clusters[2].photoIds).toEqual(['shiba-1'])

    // Verify readable Chinese fur color labels
    expect(fox1.colorLabelZh).toContain('蓝')
    expect(bunny1.colorLabelZh).toContain('粉')
  })

  it('finds all matching shots of a target fursuiter ranked by similarity', () => {
    const foxA = extractFurVisualSignatureFromRgba(
      createSyntheticFursuitImage({
        bgRgb: [200, 200, 200],
        headRgb: [245, 248, 252],
        torsoRgb: [70, 150, 240],
      }),
      64,
      64,
      { photoId: 'fox-a', lastModified: 1000 },
    )
    const foxB = extractFurVisualSignatureFromRgba(
      createSyntheticFursuitImage({
        bgRgb: [40, 40, 45],
        headRgb: [242, 246, 250],
        torsoRgb: [65, 145, 238],
      }),
      64,
      64,
      { photoId: 'fox-b', lastModified: 900000 },
    )
    const redDragon = extractFurVisualSignatureFromRgba(
      createSyntheticFursuitImage({
        bgRgb: [200, 200, 200],
        headRgb: [220, 45, 45],
        torsoRgb: [195, 35, 35],
      }),
      64,
      64,
      { photoId: 'dragon', lastModified: 2000 },
    )

    const matches = findSimilarFursuitPhotos('fox-a', [foxA, redDragon, foxB], 0.65)
    expect(matches.length).toBe(1)
    expect(matches[0].photoId).toBe('fox-b')
  })
})
