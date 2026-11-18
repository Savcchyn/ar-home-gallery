import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { createMarker } from '../lib/markers'
import { checkMedia, isGifFile, MEDIA_ACCEPT } from '../lib/mediaCheck'
import MindFileCompiler from '../components/MindFileCompiler.jsx'

const STEPS = ['Dateien', 'Kompilieren', 'Hochladen']

// Above these the overlay takes long to load on a phone (it is downloaded when the
// picture is recognised).
const MAX_VIDEO_MB = 8
const MAX_GIF_MB = 10

function Notice({ tone = 'warn', children }) {
  const colors = {
    warn:  { color: '#fbbf24', background: 'rgba(255,180,50,0.08)', border: '1px solid rgba(255,180,50,0.25)' },
    ok:    { color: '#7dffa0', background: 'rgba(100,255,150,0.08)', border: '1px solid rgba(100,255,150,0.25)' },
    error: { color: '#ff9090', background: 'rgba(255,60,60,0.08)', border: '1px solid rgba(255,60,60,0.25)' },
  }
  return <div style={{ fontSize: 11, borderRadius: 10, padding: '12px 16px', ...colors[tone] }}>{children}</div>
}

// Format check of the selected overlay file (null until done)
function useMediaCheck(file) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    setResult(null)
    if (!file) return
    let cancelled = false
    checkMedia(file)
      .then(r => { if (!cancelled) setResult(r) })
      .catch(() => { if (!cancelled) setResult({ kind: null, problems: [] }) })
    return () => { cancelled = true }
  }, [file])
  return result
}

// Object URL for a preview, revoked when the file changes
function useObjectUrl(file) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!file) { setUrl(null); return }
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  return url
}

// Dropped files bypass the input's `accept`, so check them the same way
function matchesAccept(file, accept) {
  return accept.split(',').some(a => {
    a = a.trim().toLowerCase()
    if (a.startsWith('.')) return file.name.toLowerCase().endsWith(a)
    if (a.endsWith('/*')) return file.type.startsWith(a.slice(0, -1))
    return file.type === a
  })
}

function FileDropzone({ accept, label, hint, file, onFile, icon }) {
  const ref = useRef()
  const [dragging, setDragging] = useState(false)
  const [rejected, setRejected] = useState(null)
  const previewUrl = useObjectUrl(file)

  function pick(f) {
    if (!f) return
    if (!matchesAccept(f, accept)) { setRejected(f.name); return }
    setRejected(null)
    onFile(f)
  }

  function handleDrop(e) {
    e.preventDefault()
    setDragging(false)
    pick(e.dataTransfer.files[0])
  }

  return (
    <div
      style={{
        position: 'relative',
        border: `1.5px dashed ${dragging || file ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.25)'}`,
        borderRadius: 14,
        padding: '24px',
        textAlign: 'center',
        cursor: 'pointer',
        background: dragging || file ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.04)',
        transition: 'all 0.2s',
      }}
      onClick={() => ref.current.click()}
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={e => { pick(e.target.files[0]); e.target.value = '' }} />

      {rejected && (
        <p style={{ fontSize: 11, color: '#ff9090', marginBottom: 8 }}>„{rejected}“ hat kein passendes Format.</p>
      )}

      {file ? (
        <div className="space-y-2">
          {previewUrl && file.type.startsWith('image') && (
            <img
              src={previewUrl}
              alt="Preview"
              className="w-32 h-24 object-cover rounded-lg mx-auto"
            />
          )}
          {previewUrl && file.type.startsWith('video') && (
            <video
              src={previewUrl}
              className="w-32 h-24 object-cover rounded-lg mx-auto"
              muted
            />
          )}
          <p style={{ fontSize: 13, fontWeight: 500, color: '#fff' }}>{file.name}</p>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>{(file.size / 1024 / 1024).toFixed(1)} MB</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {icon}
          </div>
          <p style={{ fontSize: 12, fontWeight: 500, letterSpacing: '0.06em', color: '#fff' }}>{label}</p>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>{hint}</p>
        </div>
      )}
    </div>
  )
}

function StepIndicator({ current }) {
  return (
    <div className="flex items-center gap-0 mb-8">
      {STEPS.map((step, i) => (
        <div key={step} className="flex items-center">
          <div className="flex items-center gap-2">
            <div style={{
              width: 28, height: 28, borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 11, fontWeight: 600,
              background: i < current ? '#7dffa0' : i === current ? '#ffffff' : 'rgba(255,255,255,0.15)',
              color: i < current ? '#003820' : i === current ? '#2300FB' : 'rgba(255,255,255,0.5)',
              transition: 'all 0.2s',
            }}>
              {i < current ? (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              ) : i + 1}
            </div>
            <span style={{ fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', color: i === current ? '#fff' : 'rgba(255,255,255,0.45)', fontWeight: 500 }}>
              {step}
            </span>
          </div>
          {i < STEPS.length - 1 && (
            <div style={{ width: 48, height: 1, margin: '0 12px', background: i < current ? '#7dffa0' : 'rgba(255,255,255,0.18)' }} />
          )}
        </div>
      ))}
    </div>
  )
}

export default function UploadPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [title, setTitle] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [videoFile, setVideoFile] = useState(null)
  const [mindFile, setMindFile] = useState(null)
  const [quality, setQuality] = useState(null)
  const [trackedCrop, setTrackedCrop] = useState(null)
  const [compiling, setCompiling] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [error, setError] = useState(null)
  const media = useMediaCheck(videoFile)

  const mediaBlocked = media?.problems.some(p => p.tone === 'error')
  const canProceedStep0 = title.trim() && imageFile && videoFile && media && !mediaBlocked
  const isGif = videoFile && isGifFile(videoFile)
  const mediaMB = videoFile ? videoFile.size / 1024 / 1024 : 0

  async function handleCompileComplete(blob, rating, crop) {
    setMindFile(blob)
    setQuality(rating)
    setTrackedCrop(crop)
    setCompiling(false)
    setStep(2)
  }

  function startCompile() {
    setStep(1)
    setCompiling(true)
  }

  async function handleUpload() {
    setUploading(true)
    setError(null)
    try {
      setUploadProgress('Lade Dateien hoch...')
      await createMarker({
        title: title.trim(),
        imageFile,
        videoFile,
        mindFile,
      })
      setUploadProgress('Fertig!')
      setTimeout(() => navigate('/admin'), 800)
    } catch (e) {
      setError(e.message)
      setUploading(false)
      setUploadProgress('')
    }
  }

  return (
    <div style={{ padding: 'clamp(16px, 4vw, 32px)', maxWidth: '42rem', margin: '0 auto' }}>
      <div style={{ marginBottom: 'clamp(20px, 4vw, 40px)' }}>
        <h1 style={{ fontSize: 26, fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Neuer Marker</h1>
        <p style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>
          Bild + Video hochladen · .mind-Datei wird automatisch generiert
        </p>
      </div>

      <StepIndicator current={step} />

      {/* Step 0: Dateien */}
      {step === 0 && (
        <div className="space-y-6">
          <div>
            <label className="label">Titel</label>
            <input
              className="input"
              placeholder="z.B. Portrait Nr. 3"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 16 }}>
            <div>
              <label className="label">Marker-Bild</label>
              <FileDropzone
                accept="image/*"
                label="Bild wählen"
                hint="JPG, PNG — das Bild an der Wand"
                file={imageFile}
                onFile={setImageFile}
                icon={
                  <svg style={{ width: 20, height: 20, color: 'rgba(255,255,255,0.5)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                }
              />
            </div>

            <div>
              <label className="label">AR-Video oder GIF</label>
              <FileDropzone
                accept={MEDIA_ACCEPT}
                label="Video oder GIF wählen"
                hint="MP4 (H.264) oder GIF — GIF auch mit transparentem Hintergrund"
                file={videoFile}
                onFile={setVideoFile}
                icon={
                  <svg style={{ width: 20, height: 20, color: 'rgba(255,255,255,0.5)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                      d="M15 10l4.553-2.069A1 1 0 0121 8.81v6.38a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                }
              />
            </div>
          </div>

          {videoFile && !isGif && (
            <Notice>
              Hinweis: MP4 hat keinen transparenten Hintergrund, und WebM-Transparenz zeigt Safari auf dem iPhone nicht an.
              Für Transparenz auf allen Geräten GIF verwenden.
            </Notice>
          )}

          {isGif && (
            <Notice tone="ok">GIF erkannt — wird automatisch als animiertes AR-Overlay geladen.</Notice>
          )}

          {videoFile && mediaMB > (isGif ? MAX_GIF_MB : MAX_VIDEO_MB) && (
            <Notice>
              {isGif ? 'Großes GIF' : 'Großes Video'} ({mediaMB.toFixed(1)} MB) — es wird erst beim Erkennen des Bildes
              geladen und braucht auf dem Handy entsprechend lange.
              Empfehlung: unter {isGif ? MAX_GIF_MB : MAX_VIDEO_MB} MB{isGif ? ' (weniger Frames oder kleinere Abmessungen)' : ', z. B. mit niedrigerer Bitrate exportieren'}.
            </Notice>
          )}

          {media?.problems.map(p => (
            <Notice key={p.text} tone={p.tone}>{p.text}</Notice>
          ))}

          {error && (
            <div style={{ fontSize: 12, color: '#ff9090', background: 'rgba(255,60,60,0.08)', border: '1px solid rgba(255,60,60,0.25)', borderRadius: 10, padding: '12px 16px' }}>
              {error}
            </div>
          )}

          <button
            className="btn-primary w-full"
            disabled={!canProceedStep0}
            onClick={startCompile}
          >
            Weiter → .mind-Datei generieren
          </button>
        </div>
      )}

      {/* Step 1: Kompilieren */}
      {step === 1 && imageFile && (
        <MindFileCompiler
          imageFile={imageFile}
          onComplete={handleCompileComplete}
          onError={e => { setError(e); setStep(0); setCompiling(false) }}
        />
      )}

      {/* Step 2: Upload */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(100,255,150,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg style={{ width: 16, height: 16, color: '#7dffa0' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <p style={{ fontSize: 13, fontWeight: 500, color: '#fff' }}>.mind-Datei generiert</p>
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>{(mindFile?.size / 1024).toFixed(0)} KB</p>
              </div>
            </div>
            {quality && (
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 16 }}>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
                  Tracking-Qualität: <span style={{ color: quality.color, fontWeight: 500 }}>{quality.label}</span>
                  {' '}({quality.detectionPoints} Erkennungsmerkmale, {quality.trackingPoints} Tracking-Punkte)
                </p>
                <p style={{ fontSize: 11, color: quality.level === 'good' ? 'rgba(255,255,255,0.5)' : quality.color, marginTop: 4 }}>
                  {quality.hint}
                </p>
                {trackedCrop && (
                  <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 4 }}>
                    Erkannt wird der detailreichste Bildausschnitt — das Video liegt trotzdem über dem ganzen Bild.
                  </p>
                )}
              </div>
            )}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[['Titel', title], ['Bild', imageFile?.name], ['Video', videoFile?.name]].map(([k, v]) => (
                <p key={k} style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
                  {k}: <span style={{ color: '#fff' }}>{v}</span>
                </p>
              ))}
            </div>
          </div>

          {error && (
            <div style={{ fontSize: 12, color: '#ff9090', background: 'rgba(255,60,60,0.08)', border: '1px solid rgba(255,60,60,0.25)', borderRadius: 10, padding: '12px 16px' }}>
              {error}
            </div>
          )}

          {uploadProgress && (
            <div style={{ fontSize: 12, color: '#fff', textAlign: 'center', letterSpacing: '0.06em' }}>{uploadProgress}</div>
          )}

          <div className="flex gap-3">
            <button className="btn-secondary flex-1" onClick={() => setStep(0)} disabled={uploading}>
              Zurück
            </button>
            <button className="btn-primary flex-1" onClick={handleUpload} disabled={uploading}>
              {uploading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-gallery-bg/30 border-t-gallery-bg rounded-full animate-spin" />
                  Hochladen...
                </span>
              ) : 'In Gallery hochladen'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
