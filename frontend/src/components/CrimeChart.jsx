export default function CrimeChart({ data, height = 180 }) {
  const max = Math.max(...data.map(d => d.count), 1)

  return (
    <div className="w-full" style={{ height }}>
      <div className="bar-chart h-full items-end">
        {data.map((item, i) => {
          const pct = (item.count / max) * 100
          const hue = 220 + i * 10
          return (
            <div key={i} className="flex flex-col items-center gap-1 flex-1 group">
              <div className="text-[0.55rem] text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity duration-200 font-mono">
                {item.count}
              </div>
              <div
                className="bar w-full min-h-1 rounded-t-md group-hover:opacity-100 opacity-80 transition-opacity duration-200"
                style={{
                  height: `${Math.max(pct, 2)}%`,
                  background: `linear-gradient(to top, hsl(${hue},55%,40%), hsl(${hue},60%,55%))`,
                }}
              />
              <div className="text-[0.5rem] text-gray-600 mt-0.5 text-center leading-none">
                {item.label}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
