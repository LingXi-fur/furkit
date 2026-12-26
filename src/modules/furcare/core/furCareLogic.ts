export type SuitBuildScope = 'fullsuit' | 'partial' | 'head-only' | 'paws-tail'
export type BodySizeClass = 'slim' | 'standard' | 'large'
export type TailSizeClass = 'none' | 'small' | 'medium' | 'floor-drag'
export type PatternComplexity = 'solid' | 'two-tone' | 'complex'

export interface YardageInput {
  scope: SuitBuildScope
  bodySize: BodySizeClass
  tailSize: TailSizeClass
  complexity: PatternComplexity
  /** Standard faux fur fabric width is 1.5m (60 inches) */
  fabricWidthMeters: number
  /** Price per meter in CNY (or user currency) */
  furPricePerMeter: number
  /** Base materials (3D head base, foam, lining, zipper, eyes, fan) */
  materialsBudget: number
  /** Estimated labor hours (optional, for makers pricing commissions) */
  laborHours: number
  hourlyRate: number
}

export interface YardageBreakdownItem {
  partZh: string
  partEn: string
  meters: number
}

export interface YardageEstimate {
  breakdown: YardageBreakdownItem[]
  rawSubtotalMeters: number
  complexityFactor: number
  safetyBufferMeters: number
  recommendedTotalMeters: number
  furCost: number
  materialsCost: number
  laborCost: number
  totalEstimatedCost: number
}

const COMPLEXITY_MULTIPLIER: Record<PatternComplexity, number> = {
  solid: 1.0,
  'two-tone': 1.18,
  complex: 1.35,
}

const BODY_BASE_METERS: Record<BodySizeClass, number> = {
  slim: 3.2,
  standard: 4.0,
  large: 5.2,
}

const TAIL_BASE_METERS: Record<TailSizeClass, number> = {
  none: 0,
  small: 0.6,
  medium: 1.1,
  'floor-drag': 2.2,
}

function roundHalfMeter(val: number): number {
  return Math.ceil(val * 2) / 2
}

/**
 * Estimate faux-fur fabric yardage (in meters at standard 1.5m width) and fursuit making cost.
 * Accounts for fur nap/grain direction waste, multi-color marking complexity (+18% to +35%),
 * and a +0.5m to +1.0m safety margin for matching grain and future repairs.
 */
export function estimateFursuitYardageAndCost(input: YardageInput): YardageEstimate {
  const breakdown: YardageBreakdownItem[] = []
  const widthScale = input.fabricWidthMeters > 0 ? 1.5 / input.fabricWidthMeters : 1

  if (input.scope === 'fullsuit' || input.scope === 'partial' || input.scope === 'head-only') {
    breakdown.push({
      partZh: '兽头（含耳朵与颈毛）',
      partEn: 'Fursuit Head (ears & neck)',
      meters: Number((1.2 * widthScale).toFixed(2)),
    })
  }

  if (input.scope === 'fullsuit') {
    breakdown.push({
      partZh: '连体兽身（Body）',
      partEn: 'Bodysuit',
      meters: Number((BODY_BASE_METERS[input.bodySize] * widthScale).toFixed(2)),
    })
  }

  if (input.scope === 'partial') {
    breakdown.push({
      partZh: '臂套 / 腿套（可选半装配件）',
      partEn: 'Arm / Leg Sleeves',
      meters: Number((0.6 * widthScale).toFixed(2)),
    })
  }

  if (input.scope !== 'head-only') {
    const pawsMeters = input.scope === 'fullsuit' ? 0.9 : 0.7
    breakdown.push({
      partZh: input.scope === 'fullsuit' ? '手爪 + 脚爪' : '手爪（及脚爪）',
      partEn: 'Hand & Feet Paws',
      meters: Number((pawsMeters * widthScale).toFixed(2)),
    })

    const tailMeters = TAIL_BASE_METERS[input.tailSize]
    if (tailMeters > 0) {
      breakdown.push({
        partZh: '尾巴',
        partEn: 'Tail',
        meters: Number((tailMeters * widthScale).toFixed(2)),
      })
    }
  }

  const rawSubtotalMeters = Number(
    breakdown.reduce((sum, item) => sum + item.meters, 0).toFixed(2),
  )
  const complexityFactor = COMPLEXITY_MULTIPLIER[input.complexity]
  const adjustedMeters = rawSubtotalMeters * complexityFactor
  const safetyBufferMeters = input.scope === 'fullsuit' ? 1.0 : 0.5
  const recommendedTotalMeters = roundHalfMeter(adjustedMeters + safetyBufferMeters)

  const furCost = Math.round(recommendedTotalMeters * Math.max(0, input.furPricePerMeter))
  const materialsCost = Math.max(0, Math.round(input.materialsBudget))
  const laborCost = Math.round(Math.max(0, input.laborHours) * Math.max(0, input.hourlyRate))
  const totalEstimatedCost = furCost + materialsCost + laborCost

  return {
    breakdown,
    rawSubtotalMeters,
    complexityFactor,
    safetyBufferMeters,
    recommendedTotalMeters,
    furCost,
    materialsCost,
    laborCost,
    totalEstimatedCost,
  }
}

export type CarePart = 'head-foam' | 'head-3d-resin' | 'bodysuit' | 'paws-tail'

export interface CareGuideDetail {
  part: CarePart
  titleZh: string
  titleEn: string
  stepsZh: string[]
  stepsEn: string[]
  dontsZh: string[]
  dontsEn: string[]
}

export const FURSUIT_CARE_GUIDES: CareGuideDetail[] = [
  {
    part: 'head-foam',
    titleZh: '海绵底座兽头（日系 / 美系常见）',
    titleEn: 'Foam-Base Fursuit Head',
    stepsZh: [
      '每次出毛前务必戴吸汗速干头套，脱下后立刻用 75% 酒精或稀释宠物/衣物除菌喷雾轻喷内衬。',
      '用微湿毛巾沾少量稀释婴儿洗发水/中性洗液，顺毛轻轻擦拭外部汗渍或灰尘，再用清水毛巾拭净。',
      '放置于阴凉通风处正立阴干，或配合冷风吹风机/小型循环扇彻底吹干内部海绵，防止发霉异味。',
      '干透后用宠物排梳/针梳顺着毛流梳理蓬松，切勿重压耳朵或堆放杂物。',
    ],
    stepsEn: [
      'Always wear a clean balaclava. Spray interior lightly with 70–75% isopropyl alcohol after each wear.',
      'Spot-clean exterior fur gently with diluted mild soap / baby shampoo on a damp cloth, then rinse-wipe.',
      'Air-dry upright in a cool shaded area with a fan (cool air only) until interior foam is 100% dry.',
      'Brush gently along the fur grain with a slicker brush once completely dry.',
    ],
    dontsZh: [
      '严禁热风吹干或太阳暴晒！人造毛遇高温会瞬间烫卷、变硬熔化（不可逆损伤）。',
      '严禁机洗！若兽头含手绘眼片、亚克力/防水不确定的睫毛或内置风扇电池，切勿整颗泡水。',
      '严禁使用含漂白剂、柔顺剂或强碱性洗衣粉（会破坏毛丝光泽与热熔胶粘性）。',
    ],
    dontsEn: [
      'NEVER use hot air or direct sunlight — synthetic faux fur melts and permanently frizzes with heat!',
      'NEVER machine wash or submerge if painted eyes, glue-on lashes, or electronics/fans are installed.',
      'Avoid bleach, fabric softeners, or harsh detergents.',
    ],
  },
  {
    part: 'head-3d-resin',
    titleZh: '3D 打印 / 树脂底座兽头（Kig / 写实系）',
    titleEn: '3D-Printed / Resin Head (Kig / Realistic)',
    stepsZh: [
      '先取下可拆卸内衬海绵垫、磁吸配饰和风扇电池，内衬垫单独用冷水+中性洗液手洗阴干。',
      '底座内部用酒精湿巾或稀释除菌喷雾擦拭汗带与下巴托，确保无积水残留。',
      '外表面毛料与脸壳仅做局部微湿擦拭，眼网与亚克力眼片用镜头布轻擦防刮花。',
      '正立放置于头托或硬质收纳箱中保存，远离暖气与车内高温（PLA 3D打印壳超 55°C 易软化变形）。',
    ],
    stepsEn: [
      'Remove velcro padding, magnetic accessories, and fan batteries before cleaning.',
      'Wipe interior resin/3D shell with alcohol wipes; hand-wash removable foam pads separately.',
      'Spot-clean exterior fur only; wipe acrylic/mesh eyes gently with a microfiber lens cloth.',
      'Store upright away from heat (PLA 3D shells warp above 55°C / 130°F, never leave in hot cars!).',
    ],
    dontsZh: [
      '严禁整颗浸水，且严禁将 3D 打印（尤其是 PLA）底座留在夏季暴晒的车厢或暖气旁！',
      '切勿用高浓度丙酮/去光水擦拭手绘眼妆与树脂壳体，会直接溶掉颜料。',
    ],
    dontsEn: [
      'Never submerge or leave 3D-printed shells in hot cars or near heaters.',
      'Never use acetone or strong solvents near painted eyes or resin faces.',
    ],
  },
  {
    part: 'bodysuit',
    titleZh: '连体兽身（Bodysuit）',
    titleEn: 'Full Bodysuit',
    stepsZh: [
      '取出所有可拆卸腿部/胸腹部海绵垫棉，拉上拉链并将衣服翻到反面（或确认无硬骨后）。',
      '在浴缸或大盆中用冷水或不超过 30°C 微温水 + 中性洗液轻柔按压/踩洗，重点轻搓腋下与颈口。',
      '多次换清水漂净泡沫，绝不拧绞！用干浴巾卷压吸干水分后平铺或宽肩衣架通风阴干。',
      '干到九成时顺毛梳通，彻底干透后再装回垫棉收纳。',
    ],
    stepsEn: [
      'Remove all removable leg/torso foam pillows before washing.',
      'Hand-wash in cool water (<30°C) with gentle detergent in a tub by pressing gently.',
      'Rinse thoroughly, press water out with towels (never wring!), and air-dry with fans in shade.',
      'Brush along the fur nap once nearly dry to restore fluffiness.',
    ],
    dontsZh: [
      '严禁烘干机热烘、严禁热水浸泡、严禁大力拧干（会导致缝线崩裂与长毛打结）。',
      '不可带垫棉直接塞滚筒洗衣机暴力甩干。',
    ],
    dontsEn: [
      'NEVER tumble dry with heat, soak in hot water, or wring aggressively.',
      'Do not spin-wash with thick foam pillows still inside.',
    ],
  },
  {
    part: 'paws-tail',
    titleZh: '手爪 / 脚爪 / 尾巴',
    titleEn: 'Hand Paws, Feet Paws & Tail',
    stepsZh: [
      '手爪与无硬底脚爪可用冷水+中性洗液轻柔手洗；室外鞋底款脚爪先用软毛刷刷净鞋底泥沙，再局部清洗毛面。',
      '尾巴先彻底梳掉在展馆或草地沾到的草屑灰尘，若无铁丝/骨架可冷水手洗后平放滴干。',
      '配合小风扇对准爪口内部直吹，确保指尖深处彻底干透不发酸。',
    ],
    stepsEn: [
      'Hand-wash hand paws in cool water; brush mud off outdoor feet-paw soles before spot-cleaning fur.',
      'Comb grass and debris out of tails first; hand-wash foam/stuffed tails only if wire-free.',
      'Aim a fan directly into paw openings so fingertips dry completely without odor.',
    ],
    dontsZh: [
      '含铝丝/钢丝骨架或电机摆动结构的尾巴禁止整条泡水。',
      '肉垫若为 PU 皮或硅胶材质，禁止用强酒精反复擦拭以免脱皮发粘。',
    ],
    dontsEn: [
      'Do not soak wired or motorized wagging tails.',
      'Avoid rubbing PU leather or silicone paw pads repeatedly with strong alcohol.',
    ],
  },
]

export interface MaintenanceLogEntry {
  id: string
  date: string
  eventName: string
  suitName: string
  actions: Array<'wear' | 'spray' | 'brush' | 'deep-wash' | 'repair'>
  note: string
}

/**
 * Count how many wears have occurred since the last deep-wash entry so FurCare can remind owners to wash!
 */
export function countWearsSinceLastWash(logs: MaintenanceLogEntry[]): number {
  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date))
  let count = 0
  for (const entry of sorted) {
    if (entry.actions.includes('deep-wash')) break
    if (entry.actions.includes('wear')) count++
  }
  return count
}
