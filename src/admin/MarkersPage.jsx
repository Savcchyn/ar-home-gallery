import { useState, useEffect } from 'react'
import { getMarkers } from '../lib/markers'

function MarkerCard({ marker }) {
  return (
    <div className="card flex flex-col gap-3">
      {/* Target image — full format, no crop */}
      <div className="rounded-lg overflow-hidden bg-gallery-bg flex items-center justify-center" style={{ minHeight: '208px' }}>
        <img
          src={marker.image_url}
          alt={marker.title}
          className="w-full h-auto object-contain"
        />
      </div>

      {/* Title + type + status */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gallery-text truncate">{marker.title}</p>
          <p className="text-xs text-gallery-muted mt-0.5 uppercase tracking-wide">
            {marker.media_type === 'gif' ? 'GIF' : 'Video (MP4)'}
          </p>
        </div>
        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium flex-shrink-0 ${
          marker.active ? 'bg-green-900/40 text-green-400' : 'bg-gallery-surface text-gallery-muted'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${marker.active ? 'bg-green-400' : 'bg-gallery-muted'}`} />
          {marker.active ? 'Aktiv' : 'Inaktiv'}
        </div>
      </div>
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {!loading && markers.map(marker => (
          <MarkerCard key={marker.id} marker={marker} />
        ))}
      </div>
    </div>
  )
}
