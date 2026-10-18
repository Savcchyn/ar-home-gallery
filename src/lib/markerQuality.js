import { decode } from '@msgpack/msgpack'

// MindAR 1.2.5 tracks a found image on its 128 px keyframe (tracker.js TRACKING_KEYFRAME = 1)
// and drops the target as soon as fewer than 4 of those points match in a camera frame.
// Images with only a handful of tracking points are therefore detected but hardly ever shown.
const TRACKING_KEYFRAME = 1

export const QUALITY = {
  good:     { label: 'Gut',      color: '#7dffa0', hint: 'Genug Merkmale für stabiles Tracking.' },
  weak:     { label: 'Schwach',  color: '#fbbf24', hint: 'Wenige Merkmale – Erkennung kann abbrechen oder zittern.' },
  critical: { label: 'Kritisch', color: '#ff9090', hint: 'Zu wenige Merkmale – das Bild wird kaum erkannt. Besser ein Motiv mit mehr Details und Kontrast verwenden.' },
}

function rating(trackingPoints) {
  const level = trackingPoints < 8 ? 'critical' : trackingPoints < 16 ? 'weak' : 'good'
  return { level, trackingPoints, ...QUALITY[level] }
}

// Rate one compiled target (an entry of the MindAR compiler's data / a .mind dataList)
export function rateTarget(target) {
  return rating(target.trackingData?.[TRACKING_KEYFRAME]?.points?.length ?? 0)
}

const CACHE_PREFIX = 'mind-tracking-points:'

// Rate a marker from its uploaded .mind file. The point count is cached per URL —
// a marker's .mind file never changes.
export async function rateMindFile(url) {
  try {
    const cached = localStorage.getItem(CACHE_PREFIX + url)
    if (cached !== null) return rating(Number(cached))
  } catch { /* storage unavailable */ }

  const res = await fetch(url)
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const target = decode(new Uint8Array(await res.arrayBuffer())).dataList?.[0]
  if (!target) throw new Error('Leere .mind-Datei')
  const result = rateTarget(target)

  try { localStorage.setItem(CACHE_PREFIX + url, String(result.trackingPoints)) } catch { /* ignore */ }
  return result
}
