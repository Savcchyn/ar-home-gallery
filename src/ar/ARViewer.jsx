import { useEffect } from 'react'

export default function ARViewer() {
  useEffect(() => {
    const url = import.meta.env.VITE_SUPABASE_URL
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY
    window.location.replace(
      `/ar-viewer.html?u=${encodeURIComponent(url)}&k=${encodeURIComponent(key)}`
    )
  }, [])

  return (
    <div style={{ background: '#000', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: '#c8a97e', fontSize: 15 }}>Lädt...</div>
    </div>
  )
}
