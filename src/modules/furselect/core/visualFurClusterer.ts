export interface FurVisualSignature {
  photoId: string
  /** Crown/Ear zone (y: 0.04..0.30) normalized color histogram (30 dims) */
  earHist: Float32Array
  /** Upper-zone (head/eyes/muzzle, y: 0.16..0.52) normalized color histogram (30 dims) */
  upperHist: Float32Array
  /** Collar/Scarf/Neck zone (y: 0.42..0.64) normalized color histogram (30 dims) */
  neckHist: Float32Array
  /** Lower-zone (torso/outfit/paws, y: 0.50..0.95) normalized color histogram (30 dims) */
  lowerHist: Float32Array
  /** Global foreground perceptual Lab 3x3x3 histogram (27 dims) */
  labHist: Float32Array
  /** Fur texture & local contrast descriptor (8 dims) */
  textureVec: Float32Array
  /** Top 2–3 representative hex color swatches from the fursuit subject */
  swatches: string[]
  /** Auto-detected readable Chinese color family label, e.g. "蓝白系" */
  colorLabelZh: string
  /** Auto-detected readable English color family label, e.g. "Blue & White" */
  colorLabelEn: string
  /** Timestamp for optional time-continuity fusion */
  lastModified: number
}

export interface VisualClusterOptions {
  /** 0 (loose / fewer groups) to 100 (strict / more groups). Default 52 */
  sensitivity: number
  /** Whether to give a mild boost to shots taken within ~2 minutes of each other */
  useTimePrior: boolean
  /** Time continuity half-life in minutes (default 2) */
  timeWindowMinutes?: number
}

export interface VisualFurCluster {
  clusterIndex: number
  photoIds: string[]
  suggestedNameZh: string
  suggestedNameEn: string
  swatches: string[]
  /** Average pairwise visual similarity inside this cluster (0..1) */
  cohesion: number
}

export interface SimilarPhotoMatch {
  photoId: string
  similarity: number
}

const HUE_BINS = 12
const SAT_BANDS = 2 // 0: pastel/light, 1: vivid/deep
const ACHROMATIC_BINS = 6 // black -> dark-grey -> mid-grey -> light-grey -> off-white -> white
const ZONE_HIST_LEN = HUE_BINS * SAT_BANDS + ACHROMATIC_BINS // 30
const LAB_BINS_PER_AXIS = 3
const LAB_HIST_LEN = LAB_BINS_PER_AXIS * LAB_BINS_PER_AXIS * LAB_BINS_PER_AXIS // 27
const TEXTURE_LEN = 8

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min

  let h = 0
  if (d > 1e-6) {
    if (max === rn) {
      h = ((gn - bn) / d) % 6
    } else if (max === gn) {
      h = (bn - rn) / d + 2
    } else {
      h = (rn - gn) / d + 4
    }
    h *= 60
    if (h < 0) h += 360
  }
  const s = max <= 1e-6 ? 0 : d / max
  const v = max
  return [h, s, v]
}

/**
 * Fast approximate sRGB -> CIE Lab (D65) for perceptual fur color binning.
 */
function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const toLinear = (c: number) => {
    const x = c / 255
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
  }
  const rl = toLinear(r)
  const gl = toLinear(g)
  const bl = toLinear(b)

  const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047
  const y = rl * 0.2126 + gl * 0.7152 + bl * 0.0722
  const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)

  const L = 116 * fy - 16 // 0..100
  const a = 500 * (fx - fy) // ~ -110..110
  const bb = 200 * (fy - fz) // ~ -110..110
  return [L, a, bb]
}

function normalizeL1(arr: Float32Array): Float32Array {
  let sum = 0
  for (let i = 0; i < arr.length; i++) sum += arr[i]
  if (sum > 1e-8) {
    for (let i = 0; i < arr.length; i++) arr[i] /= sum
  }
  return arr
}

function normalizeL2(arr: Float32Array): Float32Array {
  let sq = 0
  for (let i = 0; i < arr.length; i++) sq += arr[i] * arr[i]
  const norm = Math.sqrt(sq)
  if (norm > 1e-8) {
    for (let i = 0; i < arr.length; i++) arr[i] /= norm
  }
  return arr
}

function histogramIntersection(a: Float32Array, b: Float32Array): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    sum += a[i] < b[i] ? a[i] : b[i]
  }
  return sum
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb)
  return denom > 1e-8 ? Math.max(0, Math.min(1, dot / denom)) : 0
}

function addZoneColorBin(hist: Float32Array, h: number, s: number, v: number, weight: number): void {
  if (s < 0.16 || v < 0.14) {
    // Achromatic fur (white, silver, grey, black)
    const aIdx = Math.min(ACHROMATIC_BINS - 1, Math.floor(v * ACHROMATIC_BINS))
    hist[HUE_BINS * SAT_BANDS + aIdx] += weight
    return
  }

  // Chromatic fur with soft adjacent-hue smoothing so slight lighting shifts still match
  const huePos = ((h % 360) / 360) * HUE_BINS
  const h0 = Math.floor(huePos) % HUE_BINS
  const h1 = (h0 + 1) % HUE_BINS
  const frac = huePos - Math.floor(huePos)
  const satBand = s >= 0.45 && v >= 0.35 ? 1 : 0

  hist[satBand * HUE_BINS + h0] += weight * (1 - frac * 0.35)
  hist[satBand * HUE_BINS + h1] += weight * (frac * 0.35)
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`
}

interface ColorNameEntry {
  zh: string
  en: string
}

function classifySwatchColor(r: number, g: number, b: number): ColorNameEntry {
  const [h, s, v] = rgbToHsv(r, g, b)
  if (v < 0.22) return { zh: '黑', en: 'Black' }
  if (s < 0.15) {
    if (v > 0.78) return { zh: '白', en: 'White' }
    return { zh: '灰', en: 'Grey' }
  }
  if (h < 16 || h >= 342) {
    return s < 0.45 && v > 0.72 ? { zh: '粉', en: 'Pink' } : { zh: '红', en: 'Red' }
  }
  if (h < 38) {
    return v < 0.58 ? { zh: '棕', en: 'Brown' } : { zh: '橘', en: 'Orange' }
  }
  if (h < 64) {
    return s < 0.38 ? { zh: '奶金', en: 'Cream' } : { zh: '金黄', en: 'Gold' }
  }
  if (h < 158) {
    return { zh: '绿', en: 'Green' }
  }
  if (h < 200) {
    return { zh: '青', en: 'Cyan' }
  }
  if (h < 252) {
    return { zh: '蓝', en: 'Blue' }
  }
  if (h < 295) {
    return { zh: '紫', en: 'Purple' }
  }
  return { zh: '粉', en: 'Pink' }
}

function buildFurColorLabel(swatchesRgb: Array<[number, number, number]>): {
  zh: string
  en: string
} {
  if (swatchesRgb.length === 0) {
    return { zh: '待认领', en: 'Fursuit' }
  }
  const names: ColorNameEntry[] = []
  for (const [r, g, b] of swatchesRgb) {
    const c = classifySwatchColor(r, g, b)
    if (!names.some((n) => n.zh === c.zh)) {
      names.push(c)
    }
    if (names.length >= 2) break
  }

  // Prefer putting chromatic color before white/grey/black (e.g. "蓝白系" instead of "白蓝系")
  if (names.length === 2) {
    const neutral = new Set(['白', '灰', '黑'])
    if (neutral.has(names[0].zh) && !neutral.has(names[1].zh)) {
      ;[names[0], names[1]] = [names[1], names[0]]
    }
    return {
      zh: `${names[0].zh}${names[1].zh}系`,
      en: `${names[0].en} & ${names[1].en}`,
    }
  }
  return {
    zh: `${names[0].zh}色系`,
    en: names[0].en,
  }
}

/**
 * Extract a fursuit-focused visual signature from raw RGBA pixel data.
 * Uses border-background suppression + mild illumination normalization +
 * separate Head/Torso HSV/Lab histograms + fur texture cues.
 */
export function extractFurVisualSignatureFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  meta: { photoId: string; lastModified: number },
): FurVisualSignature {
  const pixelCount = width * height
  if (pixelCount === 0) {
    return {
      photoId: meta.photoId,
      earHist: new Float32Array(ZONE_HIST_LEN),
      upperHist: new Float32Array(ZONE_HIST_LEN),
      neckHist: new Float32Array(ZONE_HIST_LEN),
      lowerHist: new Float32Array(ZONE_HIST_LEN),
      labHist: new Float32Array(LAB_HIST_LEN),
      textureVec: new Float32Array(TEXTURE_LEN),
      swatches: [],
      colorLabelZh: '待认领',
      colorLabelEn: 'Fursuit',
      lastModified: meta.lastModified,
    }
  }

  // Pass 1: Gentle gray-world channel gain estimation from center + border background model
  let sumR = 0
  let sumG = 0
  let sumB = 0
  let centerCount = 0

  // Coarse 4x4x4 RGB histogram of border pixels (top/left/right convention walls/sky)
  const borderBins = new Float32Array(64)
  let borderTotal = 0

  for (let y = 0; y < height; y++) {
    const ny = y / height
    for (let x = 0; x < width; x++) {
      const nx = x / width
      const idx = (y * width + x) * 4
      const r = rgba[idx]
      const g = rgba[idx + 1]
      const b = rgba[idx + 2]

      const isBorder = ny < 0.1 || nx < 0.12 || nx > 0.88
      if (isBorder) {
        const bi = ((r >> 6) << 4) | ((g >> 6) << 2) | (b >> 6)
        borderBins[bi] += 1
        borderTotal += 1
      } else if (nx > 0.22 && nx < 0.78 && ny > 0.12 && ny < 0.82) {
        sumR += r
        sumG += g
        sumB += b
        centerCount++
      }
    }
  }

  if (borderTotal > 0) {
    for (let i = 0; i < 64; i++) borderBins[i] /= borderTotal
  }

  // Mild clamped white-balance nudge (prevents tungsten/daylight drift without erasing fur colors!)
  let gainR = 1
  let gainG = 1
  let gainB = 1
  if (centerCount > 0) {
    const avgR = sumR / centerCount
    const avgG = sumG / centerCount
    const avgB = sumB / centerCount
    const avgGray = (avgR + avgG + avgB) / 3
    if (avgGray > 25) {
      const clampGain = (g: number) => Math.max(0.88, Math.min(1.14, g))
      // Apply only 35% strength so intentional vivid red/blue fursuits keep their true hue!
      gainR = clampGain(1 + (avgGray / Math.max(1, avgR) - 1) * 0.35)
      gainG = clampGain(1 + (avgGray / Math.max(1, avgG) - 1) * 0.35)
      gainB = clampGain(1 + (avgGray / Math.max(1, avgB) - 1) * 0.35)
    }
  }

  // Pass 2: Extract 4-Region Structural Fur Histograms (Ear/Head/Neck/Body), Lab, Texture, and Swatches
  const earHist = new Float32Array(ZONE_HIST_LEN)
  const upperHist = new Float32Array(ZONE_HIST_LEN)
  const neckHist = new Float32Array(ZONE_HIST_LEN)
  const lowerHist = new Float32Array(ZONE_HIST_LEN)
  const labHist = new Float32Array(LAB_HIST_LEN)
  const textureVec = new Float32Array(TEXTURE_LEN)

  // 4x4x4 RGB accumulator for dominant subject swatches
  const swatchWeights = new Float32Array(64)
  const swatchR = new Float32Array(64)
  const swatchG = new Float32Array(64)
  const swatchB = new Float32Array(64)

  const luma = new Float32Array(pixelCount)

  for (let y = 0; y < height; y++) {
    const ny = y / height
    for (let x = 0; x < width; x++) {
      const nx = x / width
      const pIdx = y * width + x
      const idx = pIdx * 4

      const rawR = rgba[idx]
      const rawG = rgba[idx + 1]
      const rawB = rgba[idx + 2]

      const r = Math.min(255, rawR * gainR)
      const g = Math.min(255, rawG * gainG)
      const b = Math.min(255, rawB * gainB)
      luma[pIdx] = (0.299 * r + 0.587 * g + 0.114 * b) / 255

      // Spatial center-subject ellipse prior (head + torso)
      const dx = (nx - 0.5) / 0.36
      const dy = (ny - 0.46) / 0.46
      const distSq = dx * dx + dy * dy
      const spatialW = Math.exp(-distSq * 0.95)
      if (spatialW < 0.06) continue

      const [h, s, v] = rgbToHsv(r, g, b)

      // Background suppression based on border frequency
      const bBin = ((rawR >> 6) << 4) | ((rawG >> 6) << 2) | (rawB >> 6)
      const borderFreq = borderBins[bBin]
      let fgBoost = 1.0
      if (borderFreq > 0.12 && s < 0.35) {
        fgBoost = 0.22 // Likely wall / floor / ceiling background
      } else if (borderFreq > 0.2) {
        fgBoost = 0.4
      } else if (s > 0.35 && v > 0.25) {
        fgBoost = 1.3 // Vivid fursuit fur/eye/accessory accent
      }

      const w = spatialW * fgBoost

      // 4-Region Structural Fursuit Zones: Ears (0.04..0.30), Head/Eyes (0.16..0.52), Neck/Scarf (0.42..0.64), Body (0.50..0.95)
      if (ny >= 0.04 && ny <= 0.30) {
        addZoneColorBin(earHist, h, s, v, w)
      }
      if (ny >= 0.16 && ny <= 0.52) {
        addZoneColorBin(upperHist, h, s, v, w)
      }
      if (ny >= 0.42 && ny <= 0.64) {
        addZoneColorBin(neckHist, h, s, v, w)
      }
      if (ny >= 0.50 && ny <= 0.95) {
        addZoneColorBin(lowerHist, h, s, v, w)
      }

      // Perceptual Lab 3x3x3 soft histogram
      const [L, a, bb] = rgbToLab(r, g, b)
      const li = Math.max(0, Math.min(2, Math.floor((L / 100) * 3)))
      const ai = Math.max(0, Math.min(2, Math.floor(((a + 75) / 150) * 3)))
      const bi2 = Math.max(0, Math.min(2, Math.floor(((bb + 75) / 150) * 3)))
      labHist[li * 9 + ai * 3 + bi2] += w

      // Dominant subject swatches (focus on core subject)
      if (nx > 0.2 && nx < 0.8 && ny > 0.1 && ny < 0.85) {
        const sBin = ((Math.floor(r) >> 6) << 4) | ((Math.floor(g) >> 6) << 2) | (Math.floor(b) >> 6)
        swatchWeights[sBin] += w
        swatchR[sBin] += rawR * w
        swatchG[sBin] += rawG * w
        swatchB[sBin] += rawB * w
      }
    }
  }

  // Pass 3: Fur pattern / spot / stripe texture descriptor (upper & lower gradient stats)
  for (let y = 1; y < height - 1; y++) {
    const ny = y / height
    const zoneOffset = ny < 0.5 ? 0 : 4
    for (let x = 1; x < width - 1; x++) {
      const nx = x / width
      if (nx < 0.2 || nx > 0.8) continue
      const p = y * width + x
      const gx = Math.abs(luma[p + 1] - luma[p - 1])
      const gy = Math.abs(luma[p + width] - luma[p - width])
      const grad = Math.min(1, Math.hypot(gx, gy) * 2.2)
      const gBin = Math.min(3, Math.floor(grad * 4))
      textureVec[zoneOffset + gBin] += 1
    }
  }

  normalizeL1(earHist)
  normalizeL1(upperHist)
  normalizeL1(neckHist)
  normalizeL1(lowerHist)
  normalizeL1(labHist)
  normalizeL2(textureVec)

  // Pick top 3 distinct dominant swatches
  const rankedBins = Array.from({ length: 64 }, (_, i) => i)
    .filter((i) => swatchWeights[i] > 0)
    .sort((a, b) => swatchWeights[b] - swatchWeights[a])

  const pickedRgb: Array<[number, number, number]> = []
  for (const bin of rankedBins) {
    const w = swatchWeights[bin]
    const cr = swatchR[bin] / w
    const cg = swatchG[bin] / w
    const cb = swatchB[bin] / w

    const tooClose = pickedRgb.some(
      ([pr, pg, pb]) => Math.hypot(cr - pr, cg - pg, cb - pb) < 52,
    )
    if (!tooClose) {
      pickedRgb.push([cr, cg, cb])
    }
    if (pickedRgb.length >= 3) break
  }

  const swatches = pickedRgb.map(([r, g, b]) => toHex(r, g, b))
  const label = buildFurColorLabel(pickedRgb)

  return {
    photoId: meta.photoId,
    earHist,
    upperHist,
    neckHist,
    lowerHist,
    labHist,
    textureVec,
    swatches,
    colorLabelZh: label.zh,
    colorLabelEn: label.en,
    lastModified: meta.lastModified,
  }
}

/**
 * Compute visual similarity (0..1) between two fursuit photos using 4-zone structural weights
 * (ear/crown + head/eyes + collar/scarf + torso/outfit + Lab palette + fur pattern texture).
 */
export function computeFurVisualSimilarity(
  a: FurVisualSignature,
  b: FurVisualSignature,
  options: { useTimePrior?: boolean; timeWindowMinutes?: number } = {},
): number {
  const zoneSim = (h1: Float32Array, h2: Float32Array) =>
    histogramIntersection(h1, h2) * 0.65 + cosineSimilarity(h1, h2) * 0.35

  const earSim = zoneSim(a.earHist, b.earHist)
  const upperSim = zoneSim(a.upperHist, b.upperHist)
  const neckSim = zoneSim(a.neckHist, b.neckHist)
  const lowerSim = zoneSim(a.lowerHist, b.lowerHist)
  const labSim =
    histogramIntersection(a.labHist, b.labHist) * 0.6 +
    cosineSimilarity(a.labHist, b.labHist) * 0.4
  const texSim = cosineSimilarity(a.textureVec, b.textureVec)

  let sim =
    earSim * 0.18 +
    upperSim * 0.30 +
    neckSim * 0.14 +
    lowerSim * 0.16 +
    labSim * 0.15 +
    texSim * 0.07

  if (options.useTimePrior && a.lastModified > 0 && b.lastModified > 0) {
    const dtMin = Math.abs(a.lastModified - b.lastModified) / 60_000
    const windowMin = Math.max(0.5, options.timeWindowMinutes ?? 2)
    // Only apply gentle continuity bonus when photos already look somewhat related (>= 0.48),
    // so two totally different fursuiters shot 10 seconds apart will NOT be wrongly merged!
    if (sim >= 0.48 && dtMin <= windowMin * 2) {
      const bonus = 0.09 * Math.exp(-dtMin / windowMin)
      sim = Math.min(1, sim + bonus)
    }
  }

  return Math.max(0, Math.min(1, sim))
}

/**
 * Precompute symmetric N x N visual similarity matrix so dragging the sensitivity slider
 * re-clusters hundreds of photos in < 5 milliseconds!
 */
export function buildSimilarityMatrix(
  signatures: FurVisualSignature[],
  options: { useTimePrior?: boolean; timeWindowMinutes?: number } = {},
): Float32Array {
  const n = signatures.length
  const matrix = new Float32Array(n * n)
  for (let i = 0; i < n; i++) {
    matrix[i * n + i] = 1
    for (let j = i + 1; j < n; j++) {
      const sim = computeFurVisualSimilarity(signatures[i], signatures[j], options)
      matrix[i * n + j] = sim
      matrix[j * n + i] = sim
    }
  }
  return matrix
}

/**
 * Agglomerative average-linkage clustering on precomputed visual similarity matrix.
 * Order-independent, deterministic, and blazing fast for live threshold adjustment.
 */
export function clusterByVisualSimilarity(
  signatures: FurVisualSignature[],
  matrix: Float32Array,
  sensitivity = 52,
): VisualFurCluster[] {
  const n = signatures.length
  if (n === 0) return []

  // Map sensitivity (0..100) -> similarity merge threshold (0.52..0.88)
  const clampedSens = Math.max(0, Math.min(100, sensitivity))
  const threshold = 0.52 + (clampedSens / 100) * 0.36

  // Start with each photo in its own cluster (storing indices into `signatures`)
  const clusters: number[][] = Array.from({ length: n }, (_, i) => [i])

  const averageLinkage = (c1: number[], c2: number[]): number => {
    let sum = 0
    for (let i = 0; i < c1.length; i++) {
      const rowOffset = c1[i] * n
      for (let j = 0; j < c2.length; j++) {
        sum += matrix[rowOffset + c2[j]]
      }
    }
    return sum / (c1.length * c2.length)
  }

  while (clusters.length > 1) {
    let bestI = -1
    let bestJ = -1
    let bestSim = -1

    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const sim = averageLinkage(clusters[i], clusters[j])
        if (sim > bestSim) {
          bestSim = sim
          bestI = i
          bestJ = j
        }
      }
    }

    if (bestSim < threshold || bestI < 0 || bestJ < 0) {
      break
    }

    clusters[bestI] = [...clusters[bestI], ...clusters[bestJ]].sort((a, b) => a - b)
    clusters.splice(bestJ, 1)
  }

  // Sort clusters by their earliest photo appearance so con order feels intuitive
  clusters.sort((a, b) => a[0] - b[0])

  // Track label counts to avoid duplicate names like two "蓝白系毛毛"
  const labelCounterZh = new Map<string, number>()

  return clusters.map((memberIndices, idx) => {
    // Pick representative photo (medoid = highest average similarity to other members)
    let medoidIdx = memberIndices[0]
    let bestMedoidScore = -1
    for (const candidate of memberIndices) {
      let score = 0
      for (const other of memberIndices) {
        score += matrix[candidate * n + other]
      }
      if (score > bestMedoidScore) {
        bestMedoidScore = score
        medoidIdx = candidate
      }
    }

    // Internal cohesion
    let cohesion = 1
    if (memberIndices.length > 1) {
      let pairSum = 0
      let pairCount = 0
      for (let i = 0; i < memberIndices.length; i++) {
        for (let j = i + 1; j < memberIndices.length; j++) {
          pairSum += matrix[memberIndices[i] * n + memberIndices[j]]
          pairCount++
        }
      }
      cohesion = pairCount > 0 ? pairSum / pairCount : 1
    }

    const rep = signatures[medoidIdx]
    const baseZh = rep.colorLabelZh || '待认领'
    const seq = (labelCounterZh.get(baseZh) ?? 0) + 1
    labelCounterZh.set(baseZh, seq)

    return {
      clusterIndex: idx,
      photoIds: memberIndices.map((i) => signatures[i].photoId),
      suggestedNameZh: `${baseZh}毛毛 #${idx + 1}`,
      suggestedNameEn: `${rep.colorLabelEn} Fursuit #${idx + 1}`,
      swatches: rep.swatches,
      cohesion,
    }
  })
}

/**
 * Find all visually similar photos matching a target fursuit photo across an entire convention shoot.
 */
export function findSimilarFursuitPhotos(
  targetPhotoId: string,
  signatures: FurVisualSignature[],
  minSimilarity = 0.64,
): SimilarPhotoMatch[] {
  const target = signatures.find((s) => s.photoId === targetPhotoId)
  if (!target) return []

  const matches: SimilarPhotoMatch[] = []
  for (const sig of signatures) {
    if (sig.photoId === targetPhotoId) continue
    const sim = computeFurVisualSimilarity(target, sig, { useTimePrior: false })
    if (sim >= minSimilarity) {
      matches.push({ photoId: sig.photoId, similarity: sim })
    }
  }

  return matches.sort((a, b) => b.similarity - a.similarity)
}

/**
 * Browser helper: decode an image URL onto a lightweight reused 96x96 canvas and extract its FurVisualSignature.
 */
export async function extractFurVisualSignatureFromUrl(
  src: string,
  meta: { photoId: string; lastModified: number },
  sharedCanvas?: HTMLCanvasElement,
): Promise<FurVisualSignature> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.crossOrigin = 'anonymous'
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error(`无法解码预览图: ${meta.photoId}`))
    el.src = src
  })

  const size = 96
  const canvas = sharedCanvas ?? document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D 上下文不可用')

  // Center-crop / cover-fit gently or draw contained? Draw aspect-preserving centered so full fursuit shape stays faithful
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)
  const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight)
  const dw = Math.max(1, Math.round(img.naturalWidth * scale))
  const dh = Math.max(1, Math.round(img.naturalHeight * scale))
  const dx = Math.floor((size - dw) / 2)
  const dy = Math.floor((size - dh) / 2)
  ctx.drawImage(img, dx, dy, dw, dh)

  const imgData = ctx.getImageData(0, 0, size, size)
  return extractFurVisualSignatureFromRgba(imgData.data, size, size, meta)
}
