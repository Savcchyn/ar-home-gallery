// Checks an overlay file before upload: what plays on iPhone (Safari) and Android (Chrome)
// is H.264 video in MP4/MOV, and GIF. The video header is read directly from the file, so
// the result doesn't depend on what the admin's own browser can play.

export const MEDIA_ACCEPT = 'video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm,image/gif,.gif'
export const MAX_VIDEO_PX = 1920   // longer side; larger frames strain the phone's decoder and GPU
const PHONE_LIMIT_PX = 2160        // above 4K-UHD height many phone decoders give up
const MAX_LEVEL = 5.1              // H.264 level phones decode for sure

export function isGifFile(file) {
  return file.type === 'image/gif' || /\.gif$/i.test(file.name)
}

const PRORES = ['apcn', 'apch', 'apcs', 'apco', 'ap4h', 'ap4x']

// → { kind: 'gif' | 'video' | null, codec, width, height, level, problems: [{ tone: 'error' | 'warn', text }] }
export async function checkMedia(file) {
  if (isGifFile(file)) return { kind: 'gif', problems: [] }
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const tag = String.fromCharCode(...head.slice(4, 8))
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return { kind: 'video', codec: 'webm', problems: [{ tone: 'warn', text:
      'WebM-Video: Safari spielt WebM nicht auf allen iPhones ab, und WebM-Transparenz zeigt kein iPhone. Für alle Geräte als MP4 (H.264) exportieren.' }] }
  }
  if (tag !== 'ftyp') {
    return { kind: null, problems: [{ tone: 'error', text: 'Kein unterstütztes Format — bitte ein MP4-Video (H.264) oder ein GIF wählen.' }] }
  }

  let info = null
  try { info = await readMp4Video(file) } catch { /* unreadable header — judged below */ }
  const result = { kind: 'video', ...info, problems: [] }
  const warn = text => result.problems.push({ tone: 'warn', text })
  if (!info) { warn('Das Video-Format konnte nicht geprüft werden. Sicher funktioniert MP4 mit H.264.'); return result }

  const { codec, width, height, level } = info
  const longSide = Math.max(width, height)
  if (PRORES.includes(codec)) {
    result.problems.push({ tone: 'error', text: 'ProRes-Video — wird von Handy-Browsern nicht abgespielt. Bitte als MP4 (H.264) exportieren.' })
  } else if (codec === 'hvc1' || codec === 'hev1') {
    warn('HEVC/H.265-Video (z. B. iPhone-Aufnahme) — läuft auf iPhones, aber nicht auf allen Android-Handys. Für alle Geräte als MP4 (H.264) exportieren.')
  } else if (codec !== 'avc1' && codec !== 'avc3') {
    warn(`Ungewöhnlicher Video-Codec (${codec}) — spielt evtl. nicht auf allen Handys. Sicher funktioniert MP4 mit H.264.`)
  }
  if (longSide > PHONE_LIMIT_PX || (level && level > MAX_LEVEL)) {
    warn(`Das Video ist ${width}×${height} px${level ? ` (H.264 Level ${level})` : ''} — viele Handys können das nicht abspielen. Bitte auf höchstens ${MAX_VIDEO_PX} px an der längeren Seite verkleinern.`)
  } else if (longSide > MAX_VIDEO_PX) {
    warn(`Das Video ist ${width}×${height} px groß — mehr als ein Handy als AR-Overlay flüssig darstellt. Empfehlung: höchstens ${MAX_VIDEO_PX} px an der längeren Seite.`)
  }
  return result
}

// Codec, size and H.264 level of the first video track of an MP4/MOV file
async function readMp4Video(file) {
  // find the 'moov' box among the top-level boxes (it may sit before or after the media data)
  let pos = 0, moov = null
  while (pos + 8 <= file.size) {
    const h = new DataView(await file.slice(pos, pos + 16).arrayBuffer())
    let size = h.getUint32(0)
    const type = String.fromCharCode(h.getUint8(4), h.getUint8(5), h.getUint8(6), h.getUint8(7))
    let header = 8
    if (size === 1) { size = Number(h.getBigUint64(8)); header = 16 } else if (size === 0) size = file.size - pos
    if (size < header) break
    if (type === 'moov') { moov = new DataView(await file.slice(pos + header, pos + size).arrayBuffer()); break }
    pos += size
  }
  if (!moov) return null

  const CONTAINERS = ['trak', 'mdia', 'minf', 'stbl']
  const boxes = (view, start, end) => {
    const list = []
    for (let p = start; p + 8 <= end;) {
      const size = view.getUint32(p)
      if (size < 8 || p + size > end) break
      list.push({ type: String.fromCharCode(view.getUint8(p + 4), view.getUint8(p + 5), view.getUint8(p + 6), view.getUint8(p + 7)), start: p, size })
      p += size
    }
    return list
  }
  const find = (view, start, end, path) => {
    for (const b of boxes(view, start, end)) {
      if (b.type !== path[0]) continue
      if (path.length === 1) return b
      if (CONTAINERS.includes(b.type)) { const r = find(view, b.start + 8, b.start + b.size, path.slice(1)); if (r) return r }
    }
    return null
  }

  for (const trak of boxes(moov, 0, moov.byteLength).filter(b => b.type === 'trak')) {
    const hdlr = find(moov, trak.start + 8, trak.start + trak.size, ['mdia', 'hdlr'])
    if (!hdlr || String.fromCharCode(...new Uint8Array(moov.buffer, moov.byteOffset + hdlr.start + 16, 4)) !== 'vide') continue
    const stsd = find(moov, trak.start + 8, trak.start + trak.size, ['mdia', 'minf', 'stbl', 'stsd'])
    if (!stsd) continue
    const entry = stsd.start + 16   // full box header + entry count
    const entrySize = moov.getUint32(entry)
    const codec = String.fromCharCode(moov.getUint8(entry + 4), moov.getUint8(entry + 5), moov.getUint8(entry + 6), moov.getUint8(entry + 7))
    const width = moov.getUint16(entry + 32), height = moov.getUint16(entry + 34)
    let level = null
    const avcC = boxes(moov, entry + 86, entry + entrySize).find(b => b.type === 'avcC')
    if (avcC) level = moov.getUint8(avcC.start + 11) / 10
    return { codec, width, height, level }
  }
  return null
}
