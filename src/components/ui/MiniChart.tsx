const defaultHeights = [30, 45, 37, 61, 50, 76, 62, 88, 59, 71, 48, 82]

export default function MiniChart({ tall = false, values }: { tall?: boolean; values?: number[] }) {
  const heights =
    values && values.length
      ? (() => {
          const max = Math.max(...values, 1)
          return values.map((value) => Math.max(6, Math.round((value / max) * 100)))
        })()
      : defaultHeights
  const highlightIndex = heights.length - 1

  return (
    <div className={`relative px-2 pt-2.5 pb-[23px] ${tall ? 'h-[245px]' : 'h-[136px]'}`}>
      <div className="absolute inset-[10px_8px_24px] flex flex-col justify-between">
        <i className="h-px border-t border-dashed border-line-soft" />
        <i className="h-px border-t border-dashed border-line-soft" />
        <i className="h-px border-t border-dashed border-line-soft" />
        <i className="h-px border-t border-dashed border-line-soft" />
      </div>
      <div className="absolute inset-[11px_12px_25px] flex items-end justify-around gap-2">
        {heights.map((height, index) => (
          <span
            key={index}
            style={{ height: `${height}%` }}
            className={`w-[5%] min-w-[3px] rounded-t-[2px] ${
              index === highlightIndex ? 'bg-chart-highlight' : 'bg-chart-bar'
            }`}
          />
        ))}
      </div>
      <div className="absolute inset-x-2 bottom-0 flex justify-between text-[8px] text-subtle">
        {values && values.length
          ? values.map((_, index) => <span key={index}>D{index + 1}</span>)
          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <span key={day}>{day}</span>)}
      </div>
    </div>
  )
}
