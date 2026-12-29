/** Keep individual names portable across ZIP, macOS and Windows. */
export function safeSegment(name: string, fallback = 'FurSelect'): string {
  const clean = name.normalize('NFC').trim().replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, '_')
    .replace(/^\.+|[. ]+$/g, '').replace(/^[~-]/, '_')
  return clean || fallback
}

/** Reserve real names first. DSC__2 on disk keeps its name even when DSC collides. */
export function uniqueNames(names: string[]): string[] {
  const originals = names.map(n => safeSegment(n))
  const reserved = new Set(originals.map(n => n.toLowerCase()))
  const counts = new Map<string, number>()
  return originals.map(name => {
    const key = name.toLowerCase()
    let count = (counts.get(key) ?? 0) + 1
    if (count === 1) {
      counts.set(key, count)
      return name
    }
    const dot = name.lastIndexOf('.')
    const base = dot < 0 ? name : name.slice(0, dot)
    const ext = dot < 0 ? '' : name.slice(dot)
    while (reserved.has((base + '__' + count + ext).toLowerCase())) count++
    counts.set(key, count)
    const out = base + '__' + count + ext
    reserved.add(out.toLowerCase())
    return out
  })
}
