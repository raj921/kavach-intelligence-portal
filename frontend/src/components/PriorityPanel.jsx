import { useState } from 'react'

export default function PriorityPanel({ districtName, forecast }) {
  const [prediction, setPrediction] = useState(null)
  const [loading, setLoading] = useState(false)

  const assessRisk = async () => {
    setLoading(true)
    setPrediction(null)
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'}/api/predict-risk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(forecast.input),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.detail || 'Prediction failed')
      setPrediction(body)
    } catch (error) {
      setPrediction({ error: error.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="glass-card h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-white">QuickML Risk Check</h3>
          <span className="tag tag-medium">Historical</span>
        </div>
        <span className="text-[0.6rem] text-gray-500 font-mono">{districtName}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Input year', forecast.input_year],
          ['Forecast year', forecast.target_year],
          ['Observed risk', forecast.observed_tier],
        ].map(([label, value]) => (
          <div key={label} className="bg-white/[0.03] border border-white/[0.05] rounded-md p-3">
            <div className="text-[0.6rem] uppercase text-gray-500">{label}</div>
            <div className="text-sm font-mono text-white mt-1">{value}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-gray-500">
        Observed {forecast.target_year} total: {forecast.observed_total.toLocaleString()} IPC crimes
      </p>
      <div className="mt-4 pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 text-xs text-gray-500" aria-live="polite">
          {prediction?.error && `QuickML unavailable: ${prediction.error}`}
          {prediction && !prediction.error && `Predicted ${prediction.tier}; observed ${forecast.observed_tier} (${Math.round(prediction.confidence * 100)}% confidence)`}
          {!prediction && 'Run the leakage-free retrospective forecast'}
        </div>
        <button className="btn-primary" type="button" onClick={assessRisk} disabled={loading}>
          {loading ? 'Assessing...' : 'Run QuickML Forecast'}
        </button>
      </div>
    </div>
  )
}
