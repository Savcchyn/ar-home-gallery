import { useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { createMarker } from '../lib/markers'
import MindFileCompiler from '../components/MindFileCompiler.jsx'

const STEPS = ['Dateien', 'Kompilieren', 'Hochladen']

function FileDropzone({ accept, label, hint, file, onFile, icon }) {
  const ref = useRef()
  const [dragging, setDragging] = useState(false)

  function handleDrop(e) {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) onFile(f)
  }

  return (
    <div
      className={`relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
        dragging
          ? 'border-gallery-accent bg-gallery-accent/5'
          : file
          ? 'border-gallery-accent/50 bg-gallery-accent/5'
          : 'border-gallery-border hover:border-gallery-accent/50'
      }`}
      onClick={() => ref.current.click()}
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={e => onFile(e.target.files[0])} />

      {file ? (
        <div className="space-y-2">
          {file.type.startsWith('image') && (
            <img
              src={URL.createObjectURL(file)}
              alt="Preview"
              className="w-32 h-24 object-cover rounded-lg mx-auto"
            />
          )}
          {file.type.startsWith('video') && (
            <video
              src={URL.createObjectURL(file)}
              className="w-32 h-24 object-cover rounded-lg mx-auto"
              muted
            />
          )}
          <p className="text-sm font-medium text-gallery-text">{file.name}</p>
          <p className="text-xs text-gallery-muted">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-full bg-gallery-bg flex items-center justify-center mx-auto">
            {icon}
          </div>
          <p className="text-sm font-medium text-gallery-text">{label}</p>
          <p className="text-xs text-gallery-muted">{hint}</p>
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
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
              i < current ? 'bg-green-500 text-white' :
              i === current ? 'bg-gallery-accent text-gallery-bg' :
              'bg-gallery-border text-gallery-muted'
            }`}>
              {i < current ? (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              ) : i + 1}
            </div>
            <span className={`text-sm ${i === current ? 'text-gallery-text font-medium' : 'text-gallery-muted'}`}>
              {step}
            </span>
          </div>
          {i < STEPS.length - 1 && (
            <div className={`w-12 h-px mx-3 ${i < current ? 'bg-green-500' : 'bg-gallery-border'}`} />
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
  const [compiling, setCompiling] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [error, setError] = useState(null)

  const canProceedStep0 = title.trim() && imageFile && videoFile

  async function handleCompileComplete(blob) {
    setMindFile(blob)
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
    <div className="p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gallery-text">Neuer AR-Marker</h1>
        <p className="text-gallery-muted text-sm mt-1">Bild + Video hochladen, .mind-Datei wird automatisch generiert</p>
      </div>

      <StepIndicator current={step} />

      {/* Step 0: Dateien */}
      {step === 0 && (
        <div className="space-y-6">
          <div>
            <label className="label">Titel</label>
            <input
              className="input"
              placeholder="z.B. Landschaft im Wohnzimmer"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Marker-Bild</label>
              <FileDropzone
                accept="image/*"
                label="Bild wählen"
                hint="JPG, PNG — das Bild an der Wand"
                file={imageFile}
                onFile={setImageFile}
                icon={
                  <svg className="w-5 h-5 text-gallery-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                }
              />
            </div>

            <div>
              <label className="label">AR-Video oder GIF</label>
              <FileDropzone
                accept="video/webm,video/*,image/gif"
                label="Video oder GIF wählen"
                hint="WebM (Video) oder GIF — beide mit transparentem Hintergrund"
                file={videoFile}
                onFile={setVideoFile}
                icon={
                  <svg className="w-5 h-5 text-gallery-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                      d="M15 10l4.553-2.069A1 1 0 0121 8.81v6.38a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                }
              />
            </div>
          </div>

          {videoFile && !videoFile.name.endsWith('.webm') && !videoFile.name.endsWith('.gif') && (
            <div className="text-amber-400 text-xs bg-amber-900/20 border border-amber-900/30 rounded-lg px-4 py-3">
              Tipp: Für transparenten Hintergrund bitte WebM mit Alpha-Kanal oder animiertes GIF verwenden. MP4 hat keinen Alpha-Kanal.
            </div>
          )}

          {videoFile?.name.endsWith('.gif') && (
            <div className="text-green-400 text-xs bg-green-900/20 border border-green-900/30 rounded-lg px-4 py-3">
              GIF erkannt — wird automatisch als animiertes AR-Overlay geladen.
            </div>
          )}

          {error && (
            <div className="text-red-400 text-sm bg-red-900/20 border border-red-900/30 rounded-lg px-4 py-3">
              ⚠ {error}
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
          <div className="card space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center">
                <svg className="w-4 h-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-gallery-text">.mind-Datei generiert</p>
                <p className="text-xs text-gallery-muted">{(mindFile?.size / 1024).toFixed(0)} KB</p>
              </div>
            </div>

            <div className="border-t border-gallery-border pt-4 space-y-2 text-sm text-gallery-muted">
              <p>Titel: <span className="text-gallery-text">{title}</span></p>
              <p>Bild: <span className="text-gallery-text">{imageFile?.name}</span></p>
              <p>Video: <span className="text-gallery-text">{videoFile?.name}</span></p>
            </div>
          </div>

          {error && (
            <div className="text-red-400 text-sm bg-red-900/20 border border-red-900/30 rounded-lg px-4 py-3">
              {error}
            </div>
          )}

          {uploadProgress && (
            <div className="text-gallery-accent text-sm text-center">{uploadProgress}</div>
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
