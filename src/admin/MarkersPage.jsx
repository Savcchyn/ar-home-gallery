import { useState, useEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { getMarkers } from '../lib/markers'

const AR_URL = (import.meta.env.VITE_APP_URL || window.location.origin).replace(/\/$/, '')

function MarkerCard({ marker }) {
  const qrRef = useRef(null)

  function downloadQR() {
    const svg = qrRef.current?.querySelector('svg')
    if (!svg) return
    const svgData = new XMLSerializer().serializeToString(svg)
    const size = 400
    const canvas = document.createElement('canvas')
    canvas.width = size; canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    const img = new Image()
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    img.onload = () => {
      ctx.drawImage(img, 0, 0, size, size)
      URL.revokeObjectURL(url)
      const a = document.createElement('a')
      a.download = `qr-${marker.title.replace(/\s+/g, '-').toLowerCase()}.png`
      a.href = canvas.toDataURL('image/png')
      a.click()
    }
    img.src = url
  }

  return (
    <div className="card flex flex-col gap-4">
      {/* Target image */}
      <div className="relative rounded-lg overflow-hidden bg-gallery-bg aspect-[4/3]">
        <img
          src={marker.image_url}
          alt={marker.title}
          className="w-full h-full object-cover"
        />
        <div className={`absolute top-2 right-2 flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium ${
          marker.active
            ? 'bg-green-900/80 text-green-400'
            : 'bg-gallery-surface/80 text-gallery-muted'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${marker.active ? 'bg-green-400' : 'bg-gallery-muted'}`} />
          {marker.active ? 'Aktiv' : 'Inaktiv'}
        </div>
      </div>

      {/* Title + type */}
      <div>
        <p className="text-sm font-medium text-gallery-text truncate">{marker.title}</p>
        <p className="text-xs text-gallery-muted mt-0.5 uppercase tracking-wide">
          {marker.media_type === 'gif' ? 'GIF' : 'Video (MP4)'}
        </p>
      </div>

      {/* QR code */}
      <div ref={qrRef} className="flex justify-center bg-white rounded-xl p-3">
        <QRCodeSVG
          value={AR_URL}
          size={140}
          level="H"
          includeMargin={false}
        />
      </div>

      {/* Download */}
      <button
        onClick={downloadQR}
        className="btn-secondary w-full flex items-center justify-center gap-2 text-sm"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        QR herunterladen
      </button>
    </div>
  )
}

export default function MarkersPage() {
  const [markers, setMarkers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    getMarkers()
      .then(setMarkers)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gallery-text">Marker-Übersicht</h1>
        <p className="text-gallery-muted text-sm mt-1">
          Alle Marker mit QR Code zum Ausdrucken und Testen
        </p>
      </div>

      {/* Info banner */}
      <div className="mb-6 bg-gallery-surface border border-gallery-border rounded-xl p-4 flex items-start gap-3">
        <svg className="w-4 h-4 text-gallery-accent mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className="text-sm text-gallery-muted">
          Der QR Code öffnet den AR-Viewer mit allen aktiven Markern. Halte das Handy nach dem Scan auf das jeweilige Bild — das Video erscheint automatisch.
        </p>
      </div>

      {loading && (
        <div className="text-center py-16 text-gallery-muted">
          <div className="w-8 h-8 border-2 border-gallery-border border-t-gallery-accent rounded-full animate-spin mx-auto mb-3" />
          Lade Marker...
        </div>
      )}

      {error && (
        <div className="card border-red-900/50 text-red-400 text-sm">Fehler: {error}</div>
      )}

      {!loading && !error && markers.length === 0 && (
        <div className="text-center py-16 text-gallery-muted">
          <p className="font-medium text-gallery-text mb-1">Noch keine Marker</p>
          <p className="text-sm">Lade zuerst Bilder und Videos hoch.</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {!loading && markers.map(marker => (
          <MarkerCard key={marker.id} marker={marker} />
        ))}
      </div>
    </div>
  )
}
