import { it, expect } from 'vitest'
import { useFurSelect } from '../../composables/useFurSelect'
import { fieldLabel, parseRoster, nextFieldCode, serializeRoster } from '../fieldRoster'

it('distinguishes the same nickname while avoiding duplicate fallback codes', () => {
  const same = { name: '薄荷' }
  expect(fieldLabel(same)).toBe('薄荷')
  expect(fieldLabel({ ...same, fieldCode: 'AB23' })).toBe('薄荷 · AB23')
  expect(fieldLabel({ ...same, fieldCode: 'CD45' })).toBe('薄荷 · CD45')
  expect(fieldLabel({ name: 'CD45', fieldCode: 'CD45' })).toBe('CD45')
})

it('moves only alias, code and permission notes between devices', () => {
  const s = useFurSelect()
  const code = nextFieldCode([], 0)
  s.createGroup({ name: '阿白', fieldCode: code, permission: 'private', notes: 'sensitive', contacts: [{ platform: 'qq', handle: 'personal' }] })
  expect(nextFieldCode(s.groups.value, 0)).not.toBe(code)
  const text = serializeRoster(s.groups.value)
  expect(text).not.toMatch(/personal|sensitive|contacts|notes|replyInput/)
  expect(parseRoster(text, []).rows[0]).toEqual({ name: '阿白', permission: 'private', code })
  expect(parseRoster(text, s.groups.value)).toEqual({ rows: [], skipped: 1 })
  expect(() => parseRoster(text.replace(code, '1111'), [])).toThrow()
  const next = useFurSelect()
  next.importSessionJson(s.exportSessionJson())
  expect(next.groups.value[0].fieldCode).toBe(code)
})
