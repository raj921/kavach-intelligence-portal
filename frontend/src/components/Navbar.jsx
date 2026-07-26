import { useState, useEffect } from 'react'

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [signedIn, setSignedIn] = useState(false)

  const navItems = [
    { label: 'Dashboard', href: '#dashboard' },
    { label: 'Analytics', href: '#analytics' },
    { label: 'Network', href: '#network' },
  ]

  const authLabel = signedIn ? 'Officer demo' : 'Sign in'
  const toggleAuth = () => setSignedIn(value => !value)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 nav-frame transition-all duration-500 ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="nav-inner flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-500/15 border border-blue-500/20 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <span className="text-base font-semibold tracking-tight text-white">Kavach</span>
          <span className="text-[0.65rem] text-gray-500 font-medium hidden sm:inline border border-white/10 rounded-full px-2 py-0.5">Intelligence Portal</span>
        </div>

        <div className="hidden md:flex items-center gap-6 text-sm text-gray-400">
          {navItems.map(item => (
            <a key={item.href} href={item.href} className="hover:text-white transition-colors duration-300 relative group">
              {item.label}
              <span className="absolute -bottom-1 left-0 w-0 h-px bg-blue-400 transition-all duration-300 group-hover:w-full" />
            </a>
          ))}
          <button className="btn-primary ml-2" type="button" onClick={toggleAuth} aria-pressed={signedIn}>
            {authLabel}
            <span className="icon-wrap">
              {signedIn ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6 9 17l-5-5"/></svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              )}
            </span>
          </button>
        </div>

        <button className="md:hidden flex flex-col gap-1.5 p-2" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
          <span className={`w-5 h-0.5 bg-white transition-all duration-300 origin-center ${menuOpen ? 'rotate-45 translate-y-1' : ''}`} />
          <span className={`w-5 h-0.5 bg-white transition-all duration-300 ${menuOpen ? 'opacity-0 scale-0' : ''}`} />
          <span className={`w-5 h-0.5 bg-white transition-all duration-300 origin-center ${menuOpen ? '-rotate-45 -translate-y-1' : ''}`} />
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden mt-3 rounded-lg p-5 flex flex-col gap-3 text-sm border border-white/[0.06]" style={{ background: '#070909' }}>
          {navItems.map(item => (
            <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="text-gray-300 hover:text-white transition-colors py-1">
              {item.label}
            </a>
          ))}
          <button
            className="btn-primary mt-1"
            type="button"
            onClick={() => {
              toggleAuth()
              setMenuOpen(false)
            }}
            aria-pressed={signedIn}
          >
            {authLabel}
          </button>
        </div>
      )}
    </nav>
  )
}
