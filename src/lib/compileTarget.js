import { encode, decode } from '@msgpack/msgpack'
import { rateTarget, TRACKING_KEYFRAME } from './markerQuality'
import { extract as extractDensePoints } from './mindar/extract-dense.js'

// MindAR tracks a recognised picture on a 128 px version of the *whole* target. Plain
// borders (passe-partout, white margins) or large flat areas leave the actual motif only
// a few dozen of those pixels and therefore few tracking points. So when the full image
// rates weak, a few crops of its busiest parts are compiled as well and the one with the
// most tracking points wins. The crop is stored in the .mind file, so the AR viewer still
// lays the overlay over the complete picture.

const MIN_GAIN = 2        // tracking points a crop must add over the full image
const MIN_AREA = 0.2      // smallest crop, as share of the image area
const MAX_AREA = 0.92     // larger crops are not worth it

export async function compileMarkerTarget(img, onStep = () => {}) {
  await import('mind-ar/dist/mindar-image.prod.js')
  const Compiler = window.MINDAR?.IMAGE?.Compiler
  if (!Compiler) throw new Error('Compiler nicht gefunden (window.MINDAR.IMAGE.Compiler)')

  const compile = async (crop) => {
    const compiler = new Compiler()
    await compiler.compileImageTargets([crop ? cropToCanvas(img, crop) : img], () => {})
    const quality = rateTarget(compiler.data[0])
    return { compiler, quality, crop, area: crop ? crop.width * crop.height : img.width * img.height }
  }

  const crops = cropCandidates(img)
  onStep(1, crops.length + 1)
  const full = await compile(null)
  let best = full
  if (full.quality.level !== 'good') {
    const results = []
    for (let i = 0; i < crops.length; i++) {
      onStep(i + 2, crops.length + 1)
      results.push(await compile(crops[i]))
    }
    const better = results.filter(r => r.quality.trackingPoints >= full.quality.trackingPoints + MIN_GAIN)
    if (better.length) {
      // among (nearly) equal results take the largest crop — it covers more of the picture
      const top = Math.max(...better.map(r => r.quality.trackingPoints))
      best = better.filter(r => r.quality.trackingPoints >= top - 1).sort((a, b) => b.area - a.area)[0]
    }
  }

  const content = decode(new Uint8Array(await best.compiler.exportData()))
  if (best.crop) {
    const { x, y, width, height } = best.crop
    content.crop = { x, y, width, height, imageWidth: img.width, imageHeight: img.height }
  }
  let quality = best.quality
  if (quality.level !== 'good' && densifyTracking(content.dataList[0])) quality = rateTarget(content.dataList[0])
  return { blob: new Blob([encode(content)]), quality, crop: best.crop, fullQuality: full.quality }
}

// Last resort for motifs with very few corners (rings, smooth shapes, flat colours):
// MindAR tracks on its 128 px keyframe with points that look unique within 10 px. On such
// images that leaves 4–5 points, and the tracker needs 4 matching ones in every frame —
// so it loses the picture almost at once. The 256 px keyframe with a less strict
// uniqueness test (extract-dense.js) yields several times more points; it takes the
// place of the 128 px keyframe. In a synthetic test with the Nazar tile the overlay
// error dropped from ~23 px to ~8 px. The AR viewer handles keyframes of any size.
const DENSE_MIN_GAIN = 4

function densifyTracking(target) {
  const keyframe = target.trackingData[0]
  const current = target.trackingData[TRACKING_KEYFRAME].points.length
  const points = extractDensePoints({ data: keyframe.data, width: keyframe.width, height: keyframe.height, scale: keyframe.scale })
  if (points.length < current + DENSE_MIN_GAIN) return false
  target.trackingData[TRACKING_KEYFRAME] = { ...keyframe, points }
  return true
}

function cropToCanvas(img, r) {
  const canvas = document.createElement('canvas')
  canvas.width = r.width
  canvas.height = r.height
  canvas.getContext('2d').drawImage(img, r.x, r.y, r.width, r.height, 0, 0, r.width, r.height)
  return canvas
}

// Crop candidates from an edge map of the image: the bounding box of the busy rows and
// columns (cuts plain borders) plus the densest windows in three size classes.
export function cropCandidates(img) {
  const N = 64, F = 4, W = N * F
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = W
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, W, W)
  const px = ctx.getImageData(0, 0, W, W).data
  const gray = new Float32Array(W * W)
  for (let i = 0; i < W * W; i++) gray[i] = (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 3

  const cell = new Float32Array(N * N), rows = new Float32Array(N), cols = new Float32Array(N)
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    const gx = gray[y * W + x + 1] - gray[y * W + x - 1]
    const gy = gray[(y + 1) * W + x] - gray[(y - 1) * W + x]
    if (Math.hypot(gx, gy) > 12) {
      cell[Math.floor(y / F) * N + Math.floor(x / F)]++
      rows[Math.floor(y / F)]++
      cols[Math.floor(x / F)]++
    }
  }

  const sx = img.width / N, sy = img.height / N
  const toRect = (x, y, w, h) => ({
    x: Math.round(x * sx), y: Math.round(y * sy),
    width: Math.round(Math.min(w, N - x) * sx), height: Math.round(Math.min(h, N - y) * sy),
  })
  const rects = []

  // 1. bounding box of rows/columns with edges in at least 4 % of their length (+ 2 % margin)
  const span = (a) => {
    const t = Math.max(2, 0.04 * W)
    let lo = 0, hi = N - 1
    while (lo < hi && a[lo] < t) lo++
    while (hi > lo && a[hi] < t) hi--
    return [Math.max(0, lo - 1), Math.min(N, hi + 2)]
  }
  const [y0, y1] = span(rows), [x0, x1] = span(cols)
  rects.push(toRect(x0, y0, x1 - x0, y1 - y0))

  // 2. densest windows: most edges per sqrt(area), at 20–40 %, 40–60 % and 60–85 % of the area
  const I = new Float32Array((N + 1) * (N + 1))
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
    I[(y + 1) * (N + 1) + x + 1] = cell[y * N + x] + I[y * (N + 1) + x + 1] + I[(y + 1) * (N + 1) + x] - I[y * (N + 1) + x]
  const sum = (x0, y0, x1, y1) => I[y1 * (N + 1) + x1] - I[y0 * (N + 1) + x1] - I[y1 * (N + 1) + x0] + I[y0 * (N + 1) + x0]
  for (const [minA, maxA] of [[0.2, 0.4], [0.4, 0.6], [0.6, 0.85]]) {
    let best = null
    for (let h = 19; h <= N; h += 3) for (let w = 19; w <= N; w += 3) {
      const a = (w * h) / (N * N)
      if (a < minA || a > maxA) continue
      for (let y = 0; y + h <= N; y += 2) for (let x = 0; x + w <= N; x += 2) {
        const s = sum(x, y, x + w, y + h) / Math.sqrt(w * h)
        if (!best || s > best.s) best = { s, x, y, w, h }
      }
    }
    if (best) rects.push(toRect(best.x, best.y, best.w, best.h))
  }

  const area = img.width * img.height
  const out = []
  for (const r of rects) {
    const share = (r.width * r.height) / area
    if (share < MIN_AREA || share > MAX_AREA || r.width < 0.3 * img.width || r.height < 0.3 * img.height) continue
    const dup = out.some(o => Math.abs(o.x - r.x) + Math.abs(o.y - r.y) + Math.abs(o.width - r.width) + Math.abs(o.height - r.height) < 0.05 * img.width)
    if (!dup) out.push(r)
  }
  return out
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Bild konnte nicht geladen werden'))
    img.src = src
  })
}
