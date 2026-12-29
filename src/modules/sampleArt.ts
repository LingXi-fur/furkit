/** Local vector swatches keep examples usable with the network disconnected. */
export function sampleArt(variant: 0 | 1 | 2 = 0) {
  const [bg, fur, ear, ink, mouth] = [
    ['#d4f0e9', '#68cbbd', '#2f8579', '#153f48', '<path d="M173 283Q182 310 210 290Q238 309 247 283"/>'],
    ['#fce1be', '#ee9658', '#c5472b', '#662c24', '<path d="M181 284Q212 327 245 276Z" fill="#fa7880"/>'],
    ['#f6d7e6', '#deb1da', '#b75b95', '#502f64', '<ellipse cx="210" cy="297" rx="12" ry="15" fill="#f78890"/>'],
  ][variant]
  const ears = ['M83 185L48 48Q137 67 170 147Z', 'M65 184Q10 24 178 146Z', 'M90 185C-11 -2 125 -50 149 151Z'][variant]
  const eye = variant === 1 ? '<path d="M116 232Q138 198 161 232"/>' : '<ellipse cx="137" cy="224" rx="13" ry="20" fill="' + ink + '"/><circle cx="140" cy="215" r="6" fill="white" stroke="none"/>'
  const half = '<path fill="' + ear + '" d="' + ears + '"/>'
  const mirror = (s: string) => s + '<g transform="translate(420 0) scale(-1 1)">' + s + '</g>'
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420" viewBox="0 0 420 420">' +
    '<path fill="' + bg + '" d="M0 0H420V420H0Z"/><g stroke="' + ink + '" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">' +
    mirror(half) + '<path fill="' + fur + '" d="M53 241Q68 94 210 107Q352 94 367 241L385 259L359 263Q339 346 210 360Q81 346 61 263L35 259Z"/>' +
    '<ellipse cx="210" cy="293" rx="84" ry="48" fill="#fff9eb" stroke="none"/>' + mirror(eye) +
    '<path fill="' + ink + '" d="M188 252Q210 243 232 252L210 272Z"/><g fill="none">' + mouth + '</g></g></svg>'
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}
