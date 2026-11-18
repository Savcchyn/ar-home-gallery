import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { getMarkers, toggleMarker, deleteMarker, updateMarkerTitle, replaceMarkerVideo, replaceMarkerMind } from '../lib/markers'
import { rateMindFile } from '../lib/markerQuality'
import { compileMarkerTarget, loadImage } from '../lib/compileTarget'
import { checkMedia, MEDIA_ACCEPT } from '../lib/mediaCheck'

function StatCard({ label, value, sub }) {
  return (
    <div className="card" style={{ padding: 'clamp(12px, 3vw, 24px)' }}>
      <p style={{ fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)' }}>{label}</p>
      <p style={{ fontSize: 'clamp(22px, 5vw, 40px)', fontWeight: 300, lineHeight: 1, marginTop: 6 }}>{value}</p>
      {sub && <p className="hidden sm:block" style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', marginTop: 4, letterSpacing: '0.04em' }}>{sub}</p>}
    </div>
  )
}

const mediaOverlayStyle = {
  position: 'absolute', inset: 0, width: '100%', height: '100%',
  objectFit: 'contain', display: 'block', background: 'transparent',
}

function MarkerCard({ marker, onToggle, onDelete, onRename, onReplaceVideo, onReplaceMind }) {
  const [editing, setEditing]           = useState(false)
  const [title, setTitle]               = useState(marker.title)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [replacing, setReplacing]       = useState(false)
  const [replaceError, setReplaceError] = useState(null)
  const [quality, setQuality]           = useState(null)
  const [showMedia, setShowMedia]       = useState(false)
  const [improving, setImproving]       = useState(null)   // progress text while recompiling
  const [improveResult, setImproveResult] = useState(null)
  const [mediaError, setMediaError]     = useState(false)
  const fileRef = useRef()

  // Recompile the target, also from crops of the busiest image parts, and keep it if
  // it tracks better than the current one
  async function handleImproveTracking() {
    setImproveResult(null)
    setImproving('Bild wird geladen…')
    try {
      const img = await loadImage(marker.image_url)
      const result = await compileMarkerTarget(img, (step, total) =>
        setImproving(`Kompiliere Variante ${step}/${total}…`))
      const before = quality?.trackingPoints ?? 0
      const after = result.quality.trackingPoints
      // Detection can't be improved from the same photo — say so if it stays the problem
      const detectionNote = result.quality.detectionPoints < 30
        ? ' Die Erkennung bleibt schwach: Das Foto hat kaum Merkmale, die auch die Kamera sieht. Abhilfe schafft ein neues Marker-Foto vom Ausstellungsort (gleiches Licht, ohne Spiegelungen, mit Rahmen oder Umgebung).'
        : ''
      if (after > before) {
        setImproving('Wird gespeichert…')
        await onReplaceMind(marker, result.blob)
        setImproveResult({ ok: true, text: `Verbessert: ${before} → ${after} Tracking-Punkte${result.crop ? ' (detailreichster Bildausschnitt)' : ''}.${detectionNote}` })
      } else {
        setImproveResult({ ok: false, text: `Keine bessere Variante gefunden (${before} Tracking-Punkte).${detectionNote || ' Das Motiv hat zu wenig Struktur – hier hilft nur ein anderes Marker-Bild, z. B. mit Rahmen oder Umgebung.'}` })
      }
    } catch (err) {
      setImproveResult({ ok: false, text: 'Fehler: ' + err.message })
    } finally {
      setImproving(null)
    }
  }

  useEffect(() => {
    let cancelled = false
    rateMindFile(marker.mind_url)
      .then(q => { if (!cancelled) setQuality(q) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [marker.mind_url])

  async function handleRename() {
    if (title.trim() && title !== marker.title) {
      const ok = await onRename(marker.id, title.trim())
      if (!ok) setTitle(marker.title)
    }
    setEditing(false)
  }

  async function handleVideoFile(e) {
    const file = e.target.files[0]
    if (!file) return
    setReplacing(true)
    setReplaceError(null)
    try {
      const check = await checkMedia(file)
      const blocking = check.problems.find(p => p.tone === 'error')
      if (blocking) throw new Error(blocking.text)
      const warnings = check.problems.map(p => p.text)
      if (warnings.length && !window.confirm(warnings.join('\n\n') + '\n\nTrotzdem verwenden?')) return
      await onReplaceVideo(marker, file)
      setMediaError(false)
    } catch (err) {
      setReplaceError(err.message)
    } finally {
      setReplacing(false)
      e.target.value = ''
    }
  }

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      {/* Target image */}
      <div style={{ position: 'relative', background: 'rgba(255,255,255,0.04)', minHeight: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <img
          src={marker.image_url}
          alt={marker.title}
          style={{ width: '100%', height: 'auto', objectFit: 'contain', display: 'block' }}
        />
        {/* AR overlay preview — placed like in the AR viewer: fitted into the picture, nothing cropped */}
        {showMedia && (
          marker.media_type === 'gif' ? (
            <img src={marker.video_url} alt="" style={mediaOverlayStyle} onError={() => setMediaError(true)} />
          ) : (
            <video src={marker.video_url} style={mediaOverlayStyle} autoPlay muted loop playsInline controls onError={() => setMediaError(true)} />
          )
        )}
        <button
          onClick={() => setShowMedia(s => !s)}
          style={{
            position: 'absolute', top: 40, left: 10, zIndex: 2,   // below the badges, clear of the video controls
            padding: '6px 12px', borderRadius: 100, cursor: 'pointer', fontFamily: 'inherit',
            fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase',
            background: 'rgba(35,0,251,0.75)', border: '1px solid rgba(255,255,255,0.3)', color: '#fff',
          }}
        >
          {showMedia ? '✕ Bild zeigen' : `▶ ${marker.media_type === 'gif' ? 'GIF' : 'Video'} ansehen`}
        </button>
        {/* Active badge */}
        <div style={{
          position: 'absolute', top: 10, right: 10,
          display: 'flex', alignItems: 'center', gap: 5,
          padding: '4px 10px', borderRadius: 100,
          fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase',
          ...(marker.active
            ? { background: 'rgba(100,255,150,0.15)', border: '1px solid rgba(100,255,150,0.35)', color: '#7dffa0' }
            : { background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.5)' }
          )
        }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: marker.active ? '#7dffa0' : 'rgba(255,255,255,0.35)' }} />
          {marker.active ? 'Aktiv' : 'Inaktiv'}
        </div>
        {/* Tracking quality badge */}
        {quality && (
          <div title={quality.hint} style={{
            position: 'absolute', top: 10, left: 10,
            padding: '4px 10px', borderRadius: 100,
            fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase',
            background: 'rgba(0,0,0,0.45)', border: `1px solid ${quality.color}`, color: quality.color,
          }}>
            Tracking: {quality.label}
          </div>
        )}
      </div>

      {/* Info + actions */}
      <div style={{ padding: '14px 16px', borderTop: '1px solid rgba(255,255,255,0.10)', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* Title */}
        {editing ? (
          <input
            className="input"
            style={{ padding: '6px 10px', fontSize: 12 }}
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
              fontFamily: 'inherit', padding: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}
          >
            {marker.title}
          </button>
        )}

        <p style={{ fontSize: 10, letterSpacing: '0.10em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', marginTop: -4 }}>
          {marker.media_type === 'gif' ? 'GIF' : 'Video (MP4)'} · {new Date(marker.created_at).toLocaleDateString('de-DE', { day: '2-digit', month: 'short' })}
        </p>

        {quality && quality.level !== 'good' && (
          <p style={{ fontSize: 10, color: quality.color, lineHeight: 1.5 }}>
            {quality.hint} ({quality.detectionPoints} Erkennungsmerkmale, {quality.trackingPoints} Tracking-Punkte)
          </p>
        )}

        {mediaError && (
          <p style={{ fontSize: 10, color: '#ff9090', lineHeight: 1.5 }}>
            Die Datei lässt sich nicht abspielen (fehlt oder falsches Format) — bitte das Video ersetzen.
          </p>
        )}

        {quality && quality.level !== 'good' && (
          <button
            className="btn-secondary"
            style={{ width: '100%', fontSize: 10, padding: '8px', justifyContent: 'center' }}
            onClick={handleImproveTracking}
            disabled={!!improving}
          >
            {improving || '✦ Tracking verbessern'}
          </button>
        )}
        {improveResult && (
          <p style={{ fontSize: 10, lineHeight: 1.5, color: improveResult.ok ? '#7dffa0' : '#fbbf24' }}>{improveResult.text}</p>
        )}

        {/* Replace video */}
        <input ref={fileRef} type="file" accept={MEDIA_ACCEPT} style={{ display: 'none' }} onChange={handleVideoFile} />
        <button
          className="btn-secondary"
          style={{ width: '100%', fontSize: 10, padding: '8px', justifyContent: 'center' }}
          onClick={() => fileRef.current.click()}
          disabled={replacing}
        >
          {replacing ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, border: '1.5px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 1s linear infinite', display: 'inline-block' }} />
              Wird ersetzt…
            </span>
          ) : '↑ Video / GIF ersetzen'}
        </button>

        {replaceError && <p style={{ fontSize: 10, color: '#ff9090' }}>{replaceError}</p>}

        {/* Toggle + Delete */}
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn-secondary" style={{ flex: 1, fontSize: 10, padding: '7px 8px', justifyContent: 'center' }}
            onClick={() => onToggle(marker.id, !marker.active)}>
            {marker.active ? 'Deaktivieren' : 'Aktivieren'}
          </button>
          {confirmDelete ? (
            <>
              <button className="btn-danger" style={{ flex: 1, fontSize: 10, padding: '7px 8px', justifyContent: 'center' }}
                onClick={() => onDelete(marker)}>Ja, löschen</button>
              <button className="btn-secondary" style={{ fontSize: 10, padding: '7px 8px', justifyContent: 'center' }}
                onClick={() => setConfirmDelete(false)}>✕</button>
            </>
          ) : (
            <button className="btn-danger" style={{ padding: '7px 12px', fontSize: 10, justifyContent: 'center' }}
              onClick={() => setConfirmDelete(true)}>Löschen</button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [markers, setMarkers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const [actionError, setActionError] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    try {
      setLoading(true)
      setMarkers(await getMarkers())
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  // Runs a card action; a failure is shown above the grid instead of vanishing silently.
  // Returns whether it worked.
  async function run(action) {
    setActionError(null)
    try {
      await action()
      return true
    } catch (e) {
      setActionError(e.message || String(e))
      return false
    }
  }

  const handleToggle = (id, active) => run(async () => {
    await toggleMarker(id, active)
    setMarkers(ms => ms.map(m => m.id === id ? { ...m, active } : m))
  })

  const handleDelete = (marker) => run(async () => {
    await deleteMarker(marker)
    setMarkers(ms => ms.filter(m => m.id !== marker.id))
  })

  const handleRename = (id, title) => run(async () => {
    await updateMarkerTitle(id, title)
    setMarkers(ms => ms.map(m => m.id === id ? { ...m, title } : m))
  })

  async function handleReplaceVideo(marker, file) {
    const update = await replaceMarkerVideo(marker, file)
    setMarkers(ms => ms.map(m => m.id === marker.id ? { ...m, ...update } : m))
  }

  async function handleReplaceMind(marker, blob) {
    const update = await replaceMarkerMind(marker, blob)
    setMarkers(ms => ms.map(m => m.id === marker.id ? { ...m, ...update } : m))
  }

  const active = markers.filter(m => m.active).length

  return (
    <div style={{ padding: 'clamp(16px, 4vw, 32px)', maxWidth: '72rem', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 'clamp(20px, 4vw, 40px)', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(18px, 4vw, 26px)', fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Dashboard</h1>
          <p style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>
            Verwalte deine AR-Marker
          </p>
        </div>
        <Link to="/admin/upload" className="btn-primary" style={{ flexShrink: 0 }}>+ Neuer Marker</Link>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'clamp(8px, 2vw, 16px)', marginBottom: 'clamp(24px, 5vw, 48px)' }}>
        <StatCard label="Gesamt" value={markers.length} sub="Max. 15 Marker" />
        <StatCard label="Aktiv" value={active} sub="Im AR-Viewer geladen" />
        <StatCard label="Inaktiv" value={markers.length - active} sub="Ausgeblendet" />
      </div>

      {/* Marker Grid */}
      <p style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginBottom: 12 }}>
        Alle Marker
      </p>

      {loading && (
        <div style={{ textAlign: 'center', padding: '64px 0', color: 'rgba(255,255,255,0.4)' }}>
          <div style={{ width: 28, height: 28, border: '2px solid rgba(255,255,255,0.15)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
          Lade Marker...
        </div>
      )}

      {error && (
        <div className="card" style={{ borderColor: 'rgba(255,60,60,0.3)', color: '#ff9090', fontSize: 13 }}>Fehler: {error}</div>
      )}

      {actionError && (
        <div className="card" style={{ borderColor: 'rgba(255,60,60,0.3)', color: '#ff9090', fontSize: 13, marginBottom: 16, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span>Aktion fehlgeschlagen: {actionError}</span>
          <button onClick={() => setActionError(null)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>✕</button>
        </div>
      )}

      {!loading && !error && markers.length === 0 && (
        <div style={{ textAlign: 'center', padding: '64px 0', color: 'rgba(255,255,255,0.4)' }}>
          <p style={{ fontWeight: 500, color: '#fff', marginBottom: 4 }}>Noch keine Marker</p>
          <p style={{ fontSize: 13 }}>Lade dein erstes Bild + Video hoch.</p>
          <Link to="/admin/upload" className="btn-primary" style={{ display: 'inline-flex', marginTop: 20 }}>Jetzt hochladen</Link>
        </div>
      )}

      {!loading && markers.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px, 100%), 1fr))', gap: 'clamp(12px, 3vw, 20px)' }}>
          {markers.map(marker => (
            <MarkerCard
              key={marker.id}
              marker={marker}
              onToggle={handleToggle}
              onDelete={handleDelete}
              onRename={handleRename}
              onReplaceVideo={handleReplaceVideo}
              onReplaceMind={handleReplaceMind}
            />
          ))}
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
