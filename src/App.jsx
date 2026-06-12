import { Routes, Route, Navigate } from 'react-router-dom'
import ARViewer from './ar/ARViewer.jsx'
import AdminApp from './admin/AdminApp.jsx'

export default function App() {
  return (
    <Routes>
      {/* Public AR Experience */}
      <Route path="/" element={<ARViewer />} />

      {/* Admin CMS */}
      <Route path="/admin/*" element={<AdminApp />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
