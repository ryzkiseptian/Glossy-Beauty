// ============================================================
// FILE: src/components/layout/Layout.jsx
// ============================================================
import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import React from 'react'

export default function Layout() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
