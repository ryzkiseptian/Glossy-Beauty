import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import { ThemeContext } from './theme'

export default function Layout() {
  const [theme, setTheme] = useState('light')
  const location = useLocation()
  const noFooter = ['/keranjang', '/checkout'].includes(location.pathname)

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <div className="flex min-h-screen flex-col bg-surface-50 transition-colors duration-300">
        <Navbar />
        <main
          className="relative flex-1 border-t border-surface-200/80 bg-[radial-gradient(circle_at_top,_rgba(180,84,108,0.08),_transparent_42%)] bg-no-repeat [background-size:100%_640px]"
        >
          <Outlet />
        </main>
        {!noFooter && <Footer />}
      </div>
    </ThemeContext.Provider>
  )
}
