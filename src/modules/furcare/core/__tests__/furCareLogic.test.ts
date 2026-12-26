import { describe, expect, it } from 'vitest'
import {
  countWearsSinceLastWash,
  estimateFursuitYardageAndCost,
  type MaintenanceLogEntry,
} from '../furCareLogic'

describe('furCareLogic (兽装毛料用量估算、成本计算与保养日记)', () => {
  it('estimates fullsuit yardage with complexity multiplier and +1m grain buffer', () => {
    const est = estimateFursuitYardageAndCost({
      scope: 'fullsuit',
      bodySize: 'standard',
      tailSize: 'medium',
      complexity: 'complex',
      fabricWidthMeters: 1.5,
      furPricePerMeter: 180,
      materialsBudget: 1200,
      laborHours: 60,
      hourlyRate: 80,
    })

    // Head(1.2) + Body(4.0) + Paws(0.9) + Tail(1.1) = 7.2m * 1.35 + 1.0 = 10.72 -> rounded up to 11.0m
    expect(est.rawSubtotalMeters).toBe(7.2)
    expect(est.recommendedTotalMeters).toBe(11)
    expect(est.furCost).toBe(11 * 180)
    expect(est.laborCost).toBe(4800)
    expect(est.totalEstimatedCost).toBe(11 * 180 + 1200 + 4800)
  })

  it('estimates head-only yardage cleanly with 0.5m buffer', () => {
    const est = estimateFursuitYardageAndCost({
      scope: 'head-only',
      bodySize: 'standard',
      tailSize: 'none',
      complexity: 'solid',
      fabricWidthMeters: 1.5,
      furPricePerMeter: 200,
      materialsBudget: 500,
      laborHours: 20,
      hourlyRate: 0,
    })

    // 1.2 * 1.0 + 0.5 = 1.7 -> 2.0m
    expect(est.breakdown).toHaveLength(1)
    expect(est.recommendedTotalMeters).toBe(2)
  })

  it('counts wears since the most recent deep wash accurately', () => {
    const logs: MaintenanceLogEntry[] = [
      { id: '1', date: '2026-08-02', eventName: '极兽聚', suitName: '雪团', actions: ['wear', 'spray'], note: '' },
      { id: '2', date: '2026-08-05', eventName: '洗毛', suitName: '雪团', actions: ['deep-wash'], note: '' },
      { id: '3', date: '2026-10-02', eventName: '你好兽聚', suitName: '雪团', actions: ['wear', 'brush'], note: '' },
      { id: '4', date: '2026-12-19', eventName: '冬兽聚', suitName: '雪团', actions: ['wear', 'spray'], note: '' },
    ]
    expect(countWearsSinceLastWash(logs)).toBe(2)
  })
})
