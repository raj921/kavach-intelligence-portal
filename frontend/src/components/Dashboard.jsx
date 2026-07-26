import { useEffect, useState } from 'react'
import KPICards from './KPICards'
import CrimeChart from './CrimeChart'
import DistrictTable from './DistrictTable'
import PriorityPanel from './PriorityPanel'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export default function Dashboard() {
  const [selectedDistrict, setSelectedDistrict] = useState('bangalore-commr')
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')
  const [exported, setExported] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setError('')

    fetch(`${API_BASE_URL}/api/dashboard?district_id=${encodeURIComponent(selectedDistrict)}`, {
      signal: controller.signal,
    })
      .then(async response => {
        const body = await response.json()
        if (!response.ok) throw new Error(body.detail || 'Dashboard request failed')
        return body
      })
      .then(setDashboard)
      .catch(requestError => {
        if (requestError.name !== 'AbortError') setError(requestError.message)
      })

    return () => controller.abort()
  }, [selectedDistrict])

  if (error) {
    return <main className="glass-card text-sm text-red-300">Backend unavailable: {error}</main>
  }
  if (!dashboard) {
    return <main className="glass-card text-sm text-gray-400">Loading NCRB archive…</main>
  }

  const selected = dashboard.selected

  const exportReport = () => {
    const report = [
      'Kavach Historical NCRB Report',
      `Source: ${dashboard.metadata.source}`,
      `Coverage: ${dashboard.metadata.coverage}`,
      `District: ${selected.name}`,
      `Latest year: ${selected.latest_year}`,
      ...selected.summary.map(item => `${item.label}: ${item.value}`),
      '',
      'Annual IPC trend',
      ...selected.annual_trend.map(item => `${item.label}: ${item.count}`),
      '',
      'Latest offence mix',
      ...selected.offence_mix.map(item => `${item.label}: ${item.count}`),
    ].join('\n')

    const url = URL.createObjectURL(new Blob([report], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `kavach-${selected.id}-ncrb-report.txt`
    link.click()
    URL.revokeObjectURL(url)
    setExported(true)
  }

  return (
    <main className="space-y-10 pb-16">
      <section id="dashboard" className="scroll-mt-28">
        <div className="flex items-center gap-3 mb-1">
          <span className="tag tag-medium">Historical</span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">NCRB Crime Intelligence</h2>
        </div>
        <p className="text-sm text-gray-500 mb-6">
          Official district-level IPC archive · {dashboard.metadata.coverage} · latest snapshot {dashboard.metadata.latest_year}
        </p>
        <KPICards items={dashboard.overview} />
      </section>

      <section id="analytics">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <span className="tag tag-medium">Archive Analytics</span>
            <h3 className="text-lg font-bold text-white mt-1">District History</h3>
          </div>
          <select
            className="filter-select"
            value={selected.id}
            onChange={event => setSelectedDistrict(event.target.value)}
            aria-label="Select district"
          >
            {dashboard.districts.map(district => (
              <option key={district.id} value={district.id}>{district.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="glass-card">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-400 pulse-dot" />
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {selected.name} · {selected.latest_year}
              </h4>
            </div>
            <div className="space-y-3.5">
              {selected.summary.map(row => (
                <div key={row.label} className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-500">{row.label}</span>
                  <span className="font-mono text-white font-medium">{row.value.toLocaleString?.() ?? row.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 glass-card">
            <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Annual IPC Trend</h4>
            <CrimeChart data={selected.annual_trend} height={140} />
          </div>
        </div>

        <div className="glass-card mt-4">
          <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Highest Annual Loads</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {selected.highest_years.map((year, index) => (
              <div key={year.label} className="rounded-md p-3 border border-white/[0.06] bg-white/[0.025] text-center">
                <div className="text-lg font-bold font-mono text-white">{year.count.toLocaleString()}</div>
                <div className="text-[0.65rem] text-gray-500">{year.label} · #{index + 1}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="network">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3">
            <PriorityPanel
              key={selected.id}
              districtName={selected.name}
              forecast={selected.forecast}
            />
          </div>
          <div className="lg:col-span-2">
            <div className="glass-card h-full">
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">
                {selected.latest_year} Offence Mix
              </h4>
              <div className="space-y-3">
                {selected.offence_mix.map((item, index) => {
                  const max = selected.offence_mix[0]?.count || 1
                  const percentage = (item.count / max) * 100
                  const hue = 190 + index * 24
                  return (
                    <div key={item.label} className="flex items-center gap-3">
                      <span className="text-xs text-gray-400 w-32 truncate">{item.label}</span>
                      <div className="flex-1 h-2 bg-white/[0.04] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${percentage}%`,
                            background: `hsl(${hue}, 55%, 52%)`,
                          }}
                        />
                      </div>
                      <span className="text-xs font-mono text-gray-300 w-12 text-right">{item.count.toLocaleString()}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
          Karnataka District and Commissionerate Series
        </h4>
        <DistrictTable
          districts={dashboard.districts}
          selectedId={selected.id}
          onSelect={setSelectedDistrict}
        />
      </section>

      <section className="flex flex-col sm:flex-row sm:items-center justify-end gap-3">
        <p className="text-xs text-gray-500" aria-live="polite">
          {exported ? `${selected.name} report exported` : `Generate a sourced ${dashboard.metadata.coverage} summary`}
        </p>
        <button className="btn-primary group" type="button" onClick={exportReport}>
          Export Report
          <span className="icon-wrap" aria-hidden="true">↓</span>
        </button>
      </section>
    </main>
  )
}
