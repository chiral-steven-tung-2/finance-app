import { useState } from 'react'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, ResponsiveContainer,
} from 'recharts'

const VIEWS = {
  bar: { label: 'Bar', Chart: BarChart, Series: Bar },
  line: { label: 'Line', Chart: LineChart, Series: Line },
  area: { label: 'Area', Chart: AreaChart, Series: Area },
}

export function ChartViewControls({ label, value, onChange, options }) {
  return (
    <div className="chart-view-controls" role="group" aria-label={`${label} view`}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          className="chart-view-button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function ChartView({
  label, data, series, children, defaultView = 'line', height = 220,
  margin = { top: 8, right: 12, left: 0, bottom: 0 },
}) {
  const [view, setView] = useState(defaultView)
  const { Chart, Series } = VIEWS[view]

  return (
    <div className="chart-view">
      <ChartViewControls
        label={label}
        value={view}
        onChange={setView}
        options={Object.entries(VIEWS).map(([value, { label }]) => ({ value, label }))}
      />
      <ResponsiveContainer width="100%" height={height}>
        <Chart data={data} margin={margin} barCategoryGap="30%" barGap={3}>
          {children}
          {series.map(({ color, fill, fillOpacity, ...props }) => (
            <Series
              key={props.dataKey}
              type="monotone"
              stroke={color}
              strokeWidth={2}
              fill={view === 'area' ? (fill ?? color) : color}
              fillOpacity={view === 'area' ? (fillOpacity ?? 0.15) : 1}
              dot={data.length === 1}
              radius={view === 'bar' ? [3, 3, 0, 0] : undefined}
              {...props}
            />
          ))}
        </Chart>
      </ResponsiveContainer>
    </div>
  )
}
