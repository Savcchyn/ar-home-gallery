import { decode } from '@msgpack/msgpack'

// Two things decide whether a picture works in the AR viewer:
//
// - Detection: MindAR finds a picture by matching feature points of the camera image
//   against the target's matching keyframes. At normal viewing distance the picture covers
//   roughly 200–450 px of the 640×480 camera image, so the keyframes of that size count.
// - Tracking: once found, MindAR 1.2.5 follows the picture with the points of its tracking
//   keyframe (tracker.js TRACKING_KEYFRAME = 1) and drops it as soon as fewer than 4 of
//   them match in a camera frame.
//
// A picture with few points in either is detected rarely or lost at once.
export const TRACKING_KEYFRAME = 1
const DETECTION_SIZE = [200, 450]

export const QUALITY = {
  good:     { label: 'Gut',      color: '#7dffa0', hint: 'Genug Merkmale für stabiles Tracking.' },
  weak:     { label: 'Schwach',  color: '#fbbf24', hint: 'Wenige Merkmale – Erkennung kann abbrechen oder zittern.' },
  critical: { label: 'Kritisch', color: '#ff9090', hint: 'Zu wenige Merkmale – das Bild wird kaum erkannt. Besser ein Motiv mit mehr Details und Kontrast verwenden.' },
}

const DETECTION_HINT = {
  weak:     'Wenige Erkennungsmerkmale – das Bild wird eventuell erst aus der Nähe oder nach einigen Sekunden erkannt.',
  critical: 'Kaum Erkennungsmerkmale – das Bild wird kaum gefunden. Glatte Flächen, Kreise oder Spiegelungen im Foto sind typische Ursachen. Ein Foto des Bildes am Ausstellungsort (gleiches Licht, mit Rahmen oder Umgebung) hilft meist.',
}

const levelOf = (n, critical, weak) => (n < critical ? 2 : n < weak ? 1 : 0)
const LEVELS = ['good', 'weak', 'critical']

function rating(trackingPoints, detectionPoints) {
  const t = levelOf(trackingPoints, 8, 16)
  const d = levelOf(detectionPoints, 30, 80)
  const level = LEVELS[Math.max(t, d)]
  const hint = d > 0 && d >= t ? DETECTION_HINT[level] : QUALITY[level].hint
  return { level, trackingPoints, detectionPoints, ...QUALITY[level], hint }
}

// Median number of matching points over the keyframes a camera sees at viewing distance
function countDetectionPoints(target) {
  const counts = (target.matchingData || [])
    .filter(m => { const s = Math.max(m.width, m.height); return s >= DETECTION_SIZE[0] && s <= DETECTION_SIZE[1] })
    .map(m => (m.maximaPoints?.length || 0) + (m.minimaPoints?.length || 0))
    .sort((a, b) => a - b)
  return counts.length ? counts[counts.length >> 1] : 0
}

// Rate one compiled target (an entry of the MindAR compiler's data / a .mind dataList)
export function rateTarget(target) {
  return rating(target.trackingData?.[TRACKING_KEYFRAME]?.points?.length ?? 0, countDetectionPoints(target))
}

const CACHE_PREFIX = 'mind-quality-v2:'

// Rate a marker from its uploaded .mind file. The counts are cached per URL —
// a marker's .mind file never changes.
export async function rateMindFile(url) {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_PREFIX + url))
    if (cached) return rating(cached.t, cached.d)
  } catch { /* storage unavailable or old entry */ }

  const res = await fetch(url)
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const target = decode(new Uint8Array(await res.arrayBuffer())).dataList?.[0]
  if (!target) throw new Error('Leere .mind-Datei')
  const result = rateTarget(target)

  try { localStorage.setItem(CACHE_PREFIX + url, JSON.stringify({ t: result.trackingPoints, d: result.detectionPoints })) } catch { /* ignore */ }
  return result
}
