import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getMarkers, toggleMarker, deleteMarker, updateMarkerTitle } from '../lib/markers'

function StatCard({ label, value, sub }) {
  return (
    <div className="card">
      <p className="text-gallery-muted text-sm">{label}</p>
      <p className="text-3xl font-semibold text-gallery-text mt-1">{value}</p>
      {sub && <p className="text-xs text-gallery-muted mt-1">{sub}</p>}
    </div>
  )
}

function MarkerRow({ marker, onToggle, onDelete, onRename }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(marker.title)
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function handleRename() {
    if (title.trim() && title !== marker.title) {
      await onRename(marker.id, title.trim())
    }
    setEditing(false)
  }

  return (
    <div className="flex items-center gap-4 p-4 rounded-xl border border-gallery-border bg-gallery-surface hover:border-gallery-accent/40 transition-colors group">
      {/* Thumbnail */}
      <div className="w-16 h-12 rounded-lg overflow-hidden bg-gallery-bg flex-shrink-0">
        <img src={marker.image_url} alt={marker.title} className="w-full h-full object-cover" />
      </div>

      {/* Title */}
      <div className="flex-1 min-w-0">
        {editing ? (
          <input
            className="input text-sm py-1"
            value={title}
            onChange={e => setTitle(e.target.value)}
            onBlur={handleRename}
            onKeyDown={e => { if (e.key === 'Enter') handleRename(); if (e.key === 'Escape') setEditing(false) }}
            autoFocus
          />
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="text-sm font-medium text-gallery-text truncate hover:text-gallery-accent transition-colors text-left w-full"
          >
            {marker.title}
          </button>
        )}
        <p className="text-xs text-gallery-muted mt-0.5">
          {new Date(marker.created_at).toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' })}
        </p>
      </div>

      {/* Status */}
      <div className="flex items-center gap-2">
        <span className={`status-dot ${marker.active ? 'bg-green-400' : 'bg-gallery-muted'}`} />
        <span className="text-xs text-gallery-muted">{marker.active ? 'Aktiv' : 'Inaktiv'}</span>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={() => onToggle(marker.id, !marker.active)}
          className="text-xs px-3 py-1.5 rounded-lg border border-gallery-border text-gallery-muted hover:text-gallery-text hover:border-gallery-accent/50 transition-colors"
        >
          {marker.active ? 'Deaktivieren' : 'Aktivieren'}
        </button>

        {confirmDelete ? (
          <div className="flex gap-1.5">
            <button
              onClick={() => onDelete(marker)}
              className="text-xs px-3 py-1.5 rounded-lg bg-red-900/40 text-red-400 hover:bg-red-900/60 transition-colors"
            >
              Bestätigen
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="text-xs px-3 py-1.5 rounded-lg border border-gallery-border text-gallery-muted hover:text-gallery-text transition-colors"
            >
              Abbrechen
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmDelete(true)}
            className="text-xs px-3 py-1.5 rounded-lg border border-red-900/40 text-red-400 hover:border-red-900/70 transition-colors"
          >
            Löschen
          </button>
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
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-gallery-text">Dashboard</h1>
          <p className="text-gallery-muted text-sm mt-1">Verwalte deine AR-Marker</p>
        </div>
        <Link to="/admin/upload" className="btn-primary flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Neuer Marker
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <StatCard label="Gesamt" value={markers.length} sub={`Max. 15 Marker`} />
        <StatCard label="Aktiv" value={active} sub="Im AR-Viewer geladen" />
        <StatCard label="Inaktiv" value={markers.length - active} sub="Ausgeblendet" />
      </div>

      {/* Marker List */}
      <div className="space-y-3">
        {loading && (
          <div className="text-center py-16 text-gallery-muted">
            <div className="w-8 h-8 border-2 border-gallery-border border-t-gallery-accent rounded-full animate-spin mx-auto mb-3" />
            Lade Marker...
          </div>
        )}

        {error && (
          <div className="card border-red-900/50 text-red-400 text-sm">
            Fehler: {error} — Ist Supabase korrekt konfiguriert?
          </div>
        )}

        {!loading && !error && markers.length === 0 && (
          <div className="text-center py-16 text-gallery-muted">
            <svg className="w-12 h-12 mx-auto mb-4 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="font-medium text-gallery-text mb-1">Noch keine Marker</p>
            <p className="text-sm">Lade dein erstes Bild + Video hoch.</p>
            <Link to="/admin/upload" className="btn-primary inline-flex mt-4">Jetzt hochladen</Link>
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
    </div>
  )
}
