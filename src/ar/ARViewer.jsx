import { useEffect, useRef, useState } from 'react'
import { getMarkers } from '../lib/markers'

const MINDAR_CDN = 'https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js'
const AFRAME_CDN = 'https://aframe.io/releases/1.5.0/aframe.min.js'

export default function ARViewer() {
  const [state, setState] = useState('loading') // loading | ready | running | error
  const [markers, setMarkers] = useState([])
  const [loadError, setLoadError] = useState(null)
  const [muted, setMuted] = useState(true)
  const sceneRef = useRef(null)
  const mindarRef = useRef(null)
  const videoEls = useRef([])

  useEffect(() => {
    initAR()
    return () => cleanup()
  }, [])

  async function initAR() {
    try {
      setState('loading')

      // Load scripts sequentially (A-Frame must load before MindAR)
      await loadScript(AFRAME_CDN)
      await loadScript(MINDAR_CDN)

      // Fetch active markers from Supabase
      const data = await getMarkers()
      const active = data.filter(m => m.active)

      if (active.length === 0) {
        setState('error')
        setLoadError('Keine aktiven AR-Marker gefunden. Bitte zuerst Marker im Admin-Bereich anlegen.')
        return
      }

      setMarkers(active)
      setState('ready')
    } catch (e) {
      console.error('AR init error:', e)
      setState('error')
      const msg = e?.message || e?.error_description || JSON.stringify(e) || 'Unbekannter Fehler'
      setLoadError(
        msg.includes('placeholder') || msg.includes('fetch')
          ? 'Supabase noch nicht konfiguriert. Bitte .env.local mit echten Credentials ausfüllen.'
          : msg
      )
    }
  }

  async function startAR() {
    if (!markers.length) return
    setState('running')

    try {
      await buildScene(markers)
    } catch (e) {
      console.error('AR start error:', e)
      setState('error')
      setLoadError('Kamera konnte nicht gestartet werden: ' + e.message)
    }
  }

  function toggleMute() {
    const next = !muted
    setMuted(next)
    videoEls.current.forEach(v => { if (v) v.muted = next })
  }

  async function buildScene(activeMarkers) {
    // Remove any existing a-scene
    const existing = document.getElementById('ar-scene')
    if (existing) existing.remove()

    // Build comma-separated .mind URLs for MindAR
    const mindUrls = activeMarkers.map(m => m.mind_url).join(',')

    // Create A-Frame scene
    const scene = document.createElement('a-scene')
    scene.id = 'ar-scene'
    scene.setAttribute('mindar-image', `imageTargetSrc: ${mindUrls}; autoStart: true; uiLoading: no; uiError: no; uiScanning: no`)
    scene.setAttribute('color-space', 'sRGB')
    scene.setAttribute('renderer', 'colorManagement: true; physicallyCorrectLights: true; alpha: true')
    scene.setAttribute('vr-mode-ui', 'enabled: false')
    scene.setAttribute('device-orientation-permission-ui', 'enabled: false')
    scene.setAttribute('background', 'color: transparent; transparent: true')
    scene.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:10;background:transparent;'

    // Camera
    const assets = document.createElement('a-assets')

    // Create media elements and entities for each marker
    activeMarkers.forEach((marker, index) => {
      const mediaId = `ar-media-${index}`
      const isGif = marker.media_type === 'gif' ||
        marker.video_url?.endsWith('.gif')

      // Target entity
      const target = document.createElement('a-entity')
      target.setAttribute('mindar-image-target', `targetIndex: ${index}`)

      if (isGif) {
        // GIF: use <a-image> — A-Frame animates GIFs natively, supports alpha
        const img = document.createElement('img')
        img.id = mediaId
        img.src = marker.video_url
        img.crossOrigin = 'anonymous'
        assets.appendChild(img)

        const plane = document.createElement('a-image')
        plane.setAttribute('src', `#${mediaId}`)
        plane.setAttribute('width', '1')
        plane.setAttribute('height', '1')
        plane.setAttribute('position', '0 0 0')
        plane.setAttribute('transparent', 'true')
        target.appendChild(plane)

      } else {
        // WebM video with alpha channel
        const video = document.createElement('video')
        video.id = mediaId
        video.src = marker.video_url
        video.loop = true
        video.muted = true
        video.playsInline = true
        video.setAttribute('playsinline', '')
        video.setAttribute('webkit-playsinline', '')
        video.crossOrigin = 'anonymous'
        video.preload = 'auto'
        video.style.display = 'none'
        videoEls.current[index] = video
        assets.appendChild(video)

        const plane = document.createElement('a-video')
        plane.setAttribute('src', `#${mediaId}`)
        plane.setAttribute('width', '1')
        plane.setAttribute('height', '1')
        plane.setAttribute('position', '0 0 0')
        plane.setAttribute('transparent', 'true')
        target.appendChild(plane)

        // Play/pause on target found/lost
        target.addEventListener('targetFound', () => {
          video.play().catch(console.warn)
        })
        target.addEventListener('targetLost', () => {
          video.pause()
        })
      }

      scene.appendChild(target)
    })

    scene.appendChild(assets)

    // Camera rig
    const camera = document.createElement('a-camera')
    camera.setAttribute('position', '0 0 0')
    camera.setAttribute('look-controls', 'enabled: false')
    scene.appendChild(camera)

    sceneRef.current = scene
    document.body.appendChild(scene)
  }

  function cleanup() {
    const scene = document.getElementById('ar-scene')
    if (scene) scene.remove()
  }

  function handleStop() {
    cleanup()
    setState('ready')
    videoEls.current.forEach(v => { if (v) { v.pause(); v.currentTime = 0 } })
  }

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center relative">

      {/* Loading */}
      {state === 'loading' && (
        <div className="text-center px-8">
          <div className="w-12 h-12 border-2 border-gallery-border border-t-gallery-accent rounded-full animate-spin mx-auto mb-5" />
          <p className="text-gallery-text font-medium">AR Gallery wird geladen...</p>
          <p className="text-gallery-muted text-sm mt-2">Marker werden vorbereitet</p>
        </div>
      )}

      {/* Error */}
      {state === 'error' && (
        <div className="text-center px-8 max-w-sm">
          <div className="w-14 h-14 rounded-2xl bg-red-900/30 flex items-center justify-center mx-auto mb-5">
            <svg className="w-7 h-7 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <p className="text-gallery-text font-medium mb-2">Fehler beim Laden</p>
          <p className="text-gallery-muted text-sm">{loadError}</p>
          <button onClick={initAR} className="btn-secondary mt-5 text-sm">Erneut versuchen</button>
        </div>
      )}

      {/* Ready — Start Screen */}
      {state === 'ready' && (
        <div className="text-center px-8 max-w-xs">
          <div className="w-20 h-20 rounded-3xl bg-gallery-surface border border-gallery-border flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-gallery-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>

          <h1 className="text-xl font-semibold text-gallery-text mb-2">AR Home Gallery</h1>
          <p className="text-gallery-muted text-sm mb-2">
            {markers.length} Bild{markers.length !== 1 ? 'er' : ''} verfügbar
          </p>
          <p className="text-gallery-muted text-xs mb-8 leading-relaxed">
            Halte deine Kamera auf eines der Bilder an der Wand — das Bild erwacht zum Leben.
          </p>

          <button
            onClick={startAR}
            className="btn-primary w-full text-base py-3 flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.069A1 1 0 0121 8.81v6.38a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            Kamera starten
          </button>

          <p className="text-xs text-gallery-muted mt-4">
            Der Browser fragt nach Kamera-Erlaubnis — bitte erlauben.
          </p>
        </div>
      )}

      {/* Running — AR is active */}
      {state === 'running' && (
        <div className="fixed inset-0 z-20 pointer-events-none">
          {/* Scanning hint */}
          <div className="absolute top-0 left-0 right-0 flex justify-center pt-safe-top">
            <div className="mt-8 bg-black/50 backdrop-blur-sm rounded-full px-5 py-2.5 pointer-events-auto">
              <p className="text-white text-sm">Kamera auf ein Bild richten</p>
            </div>
          </div>

          {/* Bottom controls */}
          <div className="absolute bottom-0 left-0 right-0 flex justify-center items-center gap-4 pb-10 pointer-events-auto">
            <button
              onClick={toggleMute}
              className="bg-black/60 backdrop-blur-sm border border-white/20 text-white w-12 h-12 rounded-full flex items-center justify-center hover:bg-black/80 transition-colors"
            >
              {muted ? (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M15.536 8.464a5 5 0 010 7.072M12 6v12m-3.536-9.536a5 5 0 000 7.072M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                </svg>
              )}
            </button>
            <button
              onClick={handleStop}
              className="bg-black/60 backdrop-blur-sm border border-white/20 text-white px-6 py-3 rounded-full text-sm font-medium hover:bg-black/80 transition-colors"
            >
              Beenden
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(); return }
    const s = document.createElement('script')
    s.src = src
    s.onload = resolve
    s.onerror = () => reject(new Error(`Skript konnte nicht geladen werden: ${src}`))
    document.head.appendChild(s)
  })
}
