import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getMarkers, toggleMarker, deleteMarker, updateMarkerTitle } from '../lib/markers'

function StatCard({ label, value, sub }) {
  return (
    <div className="card">
      <p style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)' }}>{label}</p>
      <p style={{ fontSize: 40, fontWeight: 300, lineHeight: 1, marginTop: 8 }}>{value}</p>
      {sub && <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 6, letterSpacing: '0.04em' }}>{sub}</p>}
    </div>
  )
}

function MarkerRow({ marker, onToggle, onDelete, onRename }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(marker.title)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [hovered, setHovered] = useState(false)

  async function handleRename() {
    if (title.trim() && title !== marker.title) {
      await onRename(marker.id, title.trim())
    }
    setEditing(false)
  }

  return (
    <div
      className="card"
      style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 20 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Thumbnail */}
      <div style={{
        width: 56, height: 42, borderRadius: 8, overflow: 'hidden', flexShrink: 0,
        border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.06)',
      }}>
        <img src={marker.image_url} alt={marker.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>

      {/* Title */}
      <div style={{ flex: 1, minWidth: 0 }}>
        {editing ? (
          <input
            className="input"
            style={{ padding: '6px 10px', fontSize: 13 }}
            value={title}
            onChange={e => setTitle(e.target.value)}
            onBlur={handleRename}
            onKeyDown={e => { if (e.key === 'Enter') handleRename(); if (e.key === 'Escape') setEditing(false) }}
            autoFocus
          />
        ) : (
          <button
            onClick={() => setEditing(true)}
            style={{
              fontSize: 13, fontWeight: 500, letterSpacing: '0.04em', color: '#fff',
              background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
              fontFamily: 'inherit', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              display: 'block', width: '100%', padding: 0,
            }}
          >
            {marker.title}
          </button>
        )}
        <p style={{ fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', marginTop: 4 }}>
          {marker.media_type === 'gif' ? 'GIF' : 'Video (MP4)'} · {new Date(marker.created_at).toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' })}
        </p>
      </div>

      {/* Status badge */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '5px 12px', borderRadius: 100,
        fontSize: 10, letterSpacing: '0.10em', textTransform: 'uppercase',
        flexShrink: 0,
        ...(marker.active
          ? { background: 'rgba(100,255,150,0.12)', border: '1px solid rgba(100,255,150,0.3)', color: '#7dffa0' }
          : { background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.5)' }
        )
      }}>
        <span style={{ width: 5, height: 5, borderRadius: '50%', background: marker.active ? '#7dffa0' : 'rgba(255,255,255,0.35)' }} />
        {marker.active ? 'Aktiv' : 'Inaktiv'}
      </div>

      {/* Actions */}
      <div style={{
        display: 'flex', gap: 8, flexShrink: 0,
        opacity: hovered ? 1 : 0, transition: 'opacity 0.2s',
      }}>
        <button className="btn-secondary" style={{ padding: '7px 14px', fontSize: 10 }}
          onClick={() => onToggle(marker.id, !marker.active)}>
          {marker.active ? 'Deaktivieren' : 'Aktivieren'}
        </button>

        {confirmDelete ? (
          <>
            <button className="btn-danger" style={{ padding: '7px 14px', fontSize: 10 }}
              onClick={() => onDelete(marker)}>Bestätigen</button>
            <button className="btn-secondary" style={{ padding: '7px 14px', fontSize: 10 }}
              onClick={() => setConfirmDelete(false)}>Abbrechen</button>
          </>
        ) : (
          <button className="btn-danger" style={{ padding: '7px 14px', fontSize: 10 }}
            onClick={() => setConfirmDelete(true)}>Löschen</button>
        )}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [markers, setMarkers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    try {
      setLoading(true)
      const data = await getMarkers()
      setMarkers(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleToggle(id, active) {
    await toggleMarker(id, active)
    setMarkers(ms => ms.map(m => m.id === id ? { ...m, active } : m))
  }

  async function handleDelete(marker) {
    await deleteMarker(marker)
    setMarkers(ms => ms.filter(m => m.id !== marker.id))
  }

  async function handleRename(id, title) {
    await updateMarkerTitle(id, title)
    setMarkers(ms => ms.map(m => m.id === id ? { ...m, title } : m))
  }

  const active = markers.filter(m => m.active).length

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-10">
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Dashboard</h1>
          <p style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>
            Verwalte deine AR-Marker
          </p>
        </div>
        <Link to="/admin/upload" className="btn-primary">
          + Neuer Marker
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-10">
        <StatCard label="Gesamt" value={markers.length} sub="Max. 15 Marker" />
        <StatCard label="Aktiv" value={active} sub="Im AR-Viewer geladen" />
        <StatCard label="Inaktiv" value={markers.length - active} sub="Ausgeblendet" />
      </div>

      {/* Marker list */}
      <p style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginBottom: 16 }}>
        Alle Marker
      </p>
      <div className="space-y-3">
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
            <svg style={{ width: 48, height: 48, margin: '0 auto 16px', opacity: 0.25 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p style={{ fontWeight: 500, color: '#fff', marginBottom: 4 }}>Noch keine Marker</p>
            <p style={{ fontSize: 13 }}>Lade dein erstes Bild + Video hoch.</p>
            <Link to="/admin/upload" className="btn-primary" style={{ display: 'inline-flex', marginTop: 20 }}>Jetzt hochladen</Link>
          </div>
        )}

        {!loading && markers.map(marker => (
          <MarkerRow
            key={marker.id}
            marker={marker}
            onToggle={handleToggle}
            onDelete={handleDelete}
            onRename={handleRename}
          />
        ))}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
