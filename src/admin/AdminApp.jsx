import { useState, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { getSession, onSessionChange } from '../lib/auth'
import LoginPage from './LoginPage.jsx'
import Dashboard from './Dashboard.jsx'
import UploadPage from './UploadPage.jsx'
import QRPage from './QRPage.jsx'
import AdminLayout from './AdminLayout.jsx'

function ProtectedRoute({ children }) {
  const [session, setSession] = useState(undefined)   // undefined = still checking

  useEffect(() => {
    getSession().then(setSession)
    return onSessionChange(setSession)
  }, [])

  if (session === undefined) return null
  if (!session) return <Navigate to="/admin/login" replace />
  return children
}

export default function AdminApp() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route
        path="*"
        element={
          <ProtectedRoute>
            <AdminLayout>
              <Routes>
                <Route index element={<Dashboard />} />
                <Route path="upload" element={<UploadPage />} />
                <Route path="qr" element={<QRPage />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            </AdminLayout>
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}
