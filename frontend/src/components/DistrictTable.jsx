export default function DistrictTable({ districts, selectedId, onSelect }) {
  const totals = districts.map(district => district.total).sort((a, b) => a - b)
  const mediumCutoff = totals[Math.floor(totals.length * 0.6)] || 0
  const highCutoff = totals[Math.floor(totals.length * 0.85)] || 0

  return (
    <div className="glass-card overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-gray-500 uppercase tracking-wider border-b border-white/5">
            <th className="pb-3 font-medium">District</th>
            <th className="pb-3 font-medium">Year</th>
            <th className="pb-3 font-medium">IPC Total</th>
            <th className="pb-3 font-medium">YoY</th>
            <th className="pb-3 font-medium">Relative Load</th>
          </tr>
        </thead>
        <tbody>
          {districts.map(d => {
            const heatDot = d.total >= highCutoff ? '#ef4444' : d.total >= mediumCutoff ? '#fbbf24' : '#22c55e'
            const heatLabel = d.total >= highCutoff ? 'High' : d.total >= mediumCutoff ? 'Medium' : 'Low'
            return (
              <tr
                key={d.id}
                className={`table-row border-b border-white/[0.03] ${selectedId === d.id ? 'bg-blue-500/10' : ''}`}
              >
                <td className="py-3 pr-4 font-medium text-white">
                  <button type="button" className="text-left hover:text-blue-300" onClick={() => onSelect(d.id)}>
                    {d.name}
                  </button>
                </td>
                <td className="py-3 pr-4 text-gray-400 font-mono">{d.year}</td>
                <td className="py-3 pr-4 text-gray-300 font-mono">{d.total.toLocaleString()}</td>
                <td className={`py-3 pr-4 font-mono ${d.change_pct >= 0 ? 'text-amber-300' : 'text-green-400'}`}>
                  {d.change_pct >= 0 ? '+' : ''}{d.change_pct}%
                </td>
                <td className="py-3">
                  <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ background: heatDot }} />
                  <span className="text-xs text-gray-500">{heatLabel}</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
