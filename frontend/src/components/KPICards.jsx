import { useState, useEffect, useRef } from 'react'

function KpiIcon({ type }) {
  const paths = {
    files: <><path d="M8 7h8M8 11h8M8 15h5" /><path d="M6 3h9l3 3v15H6z" /><path d="M15 3v4h4" /></>,
    check: <><path d="M20 6 9 17l-5-5" /><path d="M21 12a9 9 0 1 1-3-6.7" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m16.5 16.5 4 4" /></>,
    signal: <><path d="M4 19h16" /><path d="M7 16v-4" /><path d="M12 16V7" /><path d="M17 16v-6" /></>,
  }

  return (
    <svg className="kpi-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[type]}
    </svg>
  )
}

export default function KPICards({ items }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect() } }, { threshold: 0.2 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <div ref={ref} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map((kpi, i) => (
        <div
          key={kpi.label}
          className={`kpi-card reveal ${visible ? 'visible' : ''}`}
          style={{ transitionDelay: `${i * 60}ms` }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[0.65rem] font-medium text-gray-500 uppercase tracking-wider">{kpi.label}</span>
            <KpiIcon type={['files', 'check', 'signal', 'search'][i]} />
          </div>
          <div className="text-2xl font-bold tracking-tight text-white">{kpi.value}</div>
          <div className="text-xs font-medium mt-1 text-gray-400">
            {kpi.detail}
          </div>
        </div>
      ))}
    </div>
  )
}
