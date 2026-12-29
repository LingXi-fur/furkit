import { describe, expect, it } from 'vitest'
import { parseSelectionReply } from '../replyParser'

describe('parseSelectionReply (中文/自然语言选片回复解析)', () => {
  it('parses basic Chinese punctuation and zero-padded numbers', () => {
    const res = parseSelectionReply('03、17、28、66', { maxIndex: 100 })
    expect(res.selected).toEqual([3, 17, 28, 66])
    expect(res.outOfRange).toEqual([])
    expect(res.warnings).toEqual([])
  })

  it('parses mixed spaces, commas, slashes, fullwidth digits, and prefixes', () => {
    const res = parseSelectionReply('０３, 08，#12 / P15 | No.19 图21 第24张 30号', {
      maxIndex: 50,
    })
    expect(res.selected).toEqual([3, 8, 12, 15, 19, 21, 24, 30])
  })

  it('parses custom prefix codes like A01 and A05-A08', () => {
    const res = parseSelectionReply('我要 A01、A05-A08 和 A12', {
      maxIndex: 20,
      codePrefix: 'A',
    })
    expect(res.selected).toEqual([1, 5, 6, 7, 8, 12])
  })

  it('parses all range styles (-, ~, ～, 到, 至, to)', () => {
    const res = parseSelectionReply('1-3、05~07、10～12、15到17、20至21、25 to 26', {
      maxIndex: 30,
    })
    expect(res.selected).toEqual([1, 2, 3, 5, 6, 7, 10, 11, 12, 15, 16, 17, 20, 21, 25, 26])
  })

  it('strips QQ / WeChat chat history headers, dates, times, QQ IDs, and photo counts', () => {
    const qqPaste = `
白茶狐(284910293) 2026/12/25 14:20:33
老师拍得太好看了！！我选 03、08、12-15
白茶狐(284910293) 2026/12/25 14:21:05
这6张都很喜欢！再补个 22号，一共7张，12月25日晚上有空发我就行，辛苦啦！
    `
    const res = parseSelectionReply(qqPaste, { maxIndex: 50 })
    expect(res.selected).toEqual([3, 8, 12, 13, 14, 15, 22])
  })

  it('handles postfix exclusions and chronological edits in Chinese', () => {
    const text = '我要 1-6，3号闭眼了不要，再加个 9 和 12'
    const res = parseSelectionReply(text, { maxIndex: 20 })
    expect(res.selected).toEqual([1, 2, 4, 5, 6, 9, 12])
    expect(res.excluded).toEqual([3])
  })

  it('handles select-all combined with exclusions before or after', () => {
    const before = parseSelectionReply('除了 03 和 07-09 之外全都要', { maxIndex: 10 })
    expect(before.usedSelectAll).toBe(true)
    expect(before.selected).toEqual([1, 2, 4, 5, 6, 10])
    expect(before.excluded).toEqual([3, 7, 8, 9])

    const after = parseSelectionReply('全都要，不要 2、5', { maxIndex: 6 })
    expect(after.usedSelectAll).toBe(true)
    expect(after.selected).toEqual([1, 3, 4, 6])
    expect(after.excluded).toEqual([2, 5])
  })

  it('handles re-including a previously excluded photo', () => {
    const text = '全要，不要 5、7-9，但 8 还是要的'
    const res = parseSelectionReply(text, { maxIndex: 10 })
    expect(res.selected).toEqual([1, 2, 3, 4, 6, 8, 10])
    expect(res.excluded).toEqual([5, 7, 9])
  })

  it('supports Chinese ordinal numerals like 第一张、图三、第十二号', () => {
    const res = parseSelectionReply('我喜欢第一张、图三和第十二号', { maxIndex: 20 })
    expect(res.selected).toEqual([1, 3, 12])
  })

  it('matches original camera filenames / stems accurately without misreading digits', () => {
    const res = parseSelectionReply('我要 DSC_9042 和 DSC_9088.NEF 还有 01', {
      maxIndex: 5,
      photos: [
        { index: 1, stem: 'DSC_9001', filenames: ['DSC_9001.JPG'] },
        { index: 2, stem: 'DSC_9042', filenames: ['DSC_9042.JPG', 'DSC_9042.NEF'] },
        { index: 3, stem: 'DSC_9088', filenames: ['DSC_9088.JPG', 'DSC_9088.NEF'] },
      ],
    })
    expect(res.selected).toEqual([1, 2, 3])
    expect(res.outOfRange).toEqual([])
  })

  it('detects out-of-range numbers and duplicates with helpful warnings', () => {
    const res = parseSelectionReply('02、02、05、99、0', { maxIndex: 10 })
    expect(res.selected).toEqual([2, 5])
    expect(res.duplicates).toEqual([2])
    expect(res.outOfRange).toEqual([0, 99])
    expect(res.warnings.length).toBeGreaterThan(0)
  })

  it('distinguishes enumerated picks, global exclusions and unrelated chat numbers', () => {
    const parse = (text: string) => parseSelectionReply(text, { maxIndex: 5 }).selected
    expect(parse('1、3 都要')).toEqual([1, 3])
    expect(parse('除了2、4全都要')).toEqual([1, 3, 5])
    expect(parse('全都要，去掉 2，4')).toEqual([1, 3, 5])
    expect(parse('全都不要')).toEqual([])
    expect(parse('QQ 12345678 https://example.org/02 我要 3')).toEqual([3])
  })

  it('handles reversed ranges gracefully with a warning', () => {
    const res = parseSelectionReply('8-5', { maxIndex: 10 })
    expect(res.selected).toEqual([5, 6, 7, 8])
    expect(res.warnings.some((w) => w.includes('倒序范围'))).toBe(true)
  })
})
