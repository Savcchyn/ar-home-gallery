import { useState, useEffect } from 'react'
import { getMarkers } from '../lib/markers'

function MarkerCard({ marker }) {
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      {/* Target image — full format, no crop */}
      <div style={{ background: 'rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 200 }}>
        <img
          src={marker.image_url}
          alt={marker.title}
          style={{ width: '100%', height: 'auto', objectFit: 'contain', display: 'block' }}
        />
      </div>

      {/* Footer */}
      <div style={{
        padding: '16px 20px',
        borderTop: '1px solid rgba(255,255,255,0.12)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
      }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontSize: 13, fontWeight: 500, letterSpacing: '0.04em', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {marker.title}
          </p>
          <p style={{ fontSize: 10, letterSpacing: '0.10em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', marginTop: 3 }}>
            {marker.media_type === 'gif' ? 'GIF' : 'Video (MP4)'}
          </p>
        </div>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '5px 12px', borderRadius: 100, flexShrink: 0,
          fontSize: 10, letterSpacing: '0.10em', textTransform: 'uppercase',
          ...(marker.active
            ? { background: 'rgba(100,255,150,0.12)', border: '1px solid rgba(100,255,150,0.3)', color: '#7dffa0' }
            : { background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.5)' }
          )
        }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: marker.active ? '#7dffa0' : 'rgba(255,255,255,0.35)' }} />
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
      <div className="mb-10">
        <h1 style={{ fontSize: 26, fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Marker-Übersicht</h1>
        <p style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>
          Alle aktiven Image Marker
        </p>
      </div>

      {loading && (
        <div style={{ textAlign: 'center', padding: '64px 0', color: 'rgba(255,255,255,0.4)' }}>
          <div style={{
            width: 32, height: 32, border: '2px solid rgba(255,255,255,0.15)',
            borderTopColor: '#fff', borderRadius: '50%',
            animation: 'spin 1s linear infinite', margin: '0 auto 12px',
          }} />
          Lade Marker...
        </div>
      )}

      {error && (
        <div className="card" style={{ borderColor: 'rgba(255,60,60,0.3)', color: '#ff9090', fontSize: 13 }}>
          Fehler: {error}
        </div>
      )}

      {!loading && !error && markers.length === 0 && (
        <div style={{ textAlign: 'center', padding: '64px 0', color: 'rgba(255,255,255,0.4)' }}>
          <p style={{ fontWeight: 500, color: '#fff', marginBottom: 4 }}>Noch keine Marker</p>
          <p style={{ fontSize: 13 }}>Lade zuerst Bilder und Videos hoch.</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {!loading && markers.map(marker => (
          <MarkerCard key={marker.id} marker={marker} />
        ))}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
