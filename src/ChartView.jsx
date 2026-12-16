import { Children, isValidElement, useState } from 'react'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, ResponsiveContainer, XAxis,
  usePlotArea, useXAxisScale, useYAxisScale, ZIndexLayer, DefaultZIndexes,
} from 'recharts'
import { selectValueLabelIndices, spreadValueLabels, VALUE_LABEL_HEIGHT } from './chartLabelLayout'

const VIEWS = {
  bar: { label: 'Bar', Chart: BarChart, Series: Bar },
  line: { label: 'Line', Chart: LineChart, Series: Line },
  area: { label: 'Area', Chart: AreaChart, Series: Area },
}

const VALUE_FORMAT = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const LABEL_FORMAT = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1,
})
const SMALL_LABEL_FORMAT = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
})

function LineValueLabels({ data, series, xKey, indexAxis }) {
  const plot = usePlotArea()
  const xScale = useXAxisScale()
  const yScale = useYAxisScale()
  if (!plot || !xScale || !yScale) return null

  return (
    <ZIndexLayer zIndex={DefaultZIndexes.label}>
      <g className="chart-value-labels" pointerEvents="none">
        {selectValueLabelIndices(data.length, plot.width).map(index => {
          const pointX = xScale(indexAxis ? index : data[index][xKey])
          if (!Number.isFinite(pointX)) return null
          const labels = series.flatMap(item => {
            const value = data[index][item.dataKey]
            if (!Number.isFinite(value)) return []
            const pointY = yScale(value)
            if (!Number.isFinite(pointY)) return []
            const text = Math.abs(value) >= 1000 ? LABEL_FORMAT.format(value) : SMALL_LABEL_FORMAT.format(value)
            return [{ ...item, value, pointY, text, width: Math.max(50, text.length * 6.5 + 24) }]
          })
          const placed = spreadValueLabels(labels, plot.y + 12, plot.y + plot.height - 12).map(item => {
            const x = Math.max(plot.x, Math.min(pointX - item.width / 2, plot.x + plot.width - item.width))
            return { ...item, x }
          })
          return (
            <g key={index}>
              {placed.map(item => (
                <g key={item.dataKey}>
                  <line x1={pointX} y1={item.pointY} x2={item.x + item.width / 2} y2={item.y}
                    stroke={item.color} strokeOpacity={0.45} strokeWidth={1} />
                  <circle cx={pointX} cy={item.pointY} r={3} fill={item.color} stroke="var(--card-bg)" strokeWidth={1.5} />
                </g>
              ))}
              {placed.map(item => (
                <g key={item.dataKey} className="chart-value-label">
                  <title>{item.name ?? item.dataKey}: {VALUE_FORMAT.format(item.value)}</title>
                  <rect x={item.x} y={item.y - VALUE_LABEL_HEIGHT / 2} width={item.width}
                    height={VALUE_LABEL_HEIGHT} rx={6} className="chart-value-label-bg" />
                  <circle cx={item.x + 10} cy={item.y} r={2.5} fill={item.color} />
                  <text x={item.x + 18} y={item.y} dominantBaseline="central" className="chart-value-label-text">
                    {item.text}
                  </text>
                </g>
              ))}
            </g>
          )
        })}
      </g>
    </ZIndexLayer>
  )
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
  const [showValues, setShowValues] = useState(false)
  const { Chart, Series } = VIEWS[view]
  const valuesVisible = view === 'line' && showValues
  const xAxis = Children.toArray(children).find(child => isValidElement(child) && child.type === XAxis)
  const xKey = xAxis?.props.dataKey
  const formatX = xAxis?.props.tickFormatter ?? (value => value)
  const indexAxis = xKey == null || (
    xAxis.props.type !== 'number' && xAxis.props.allowDuplicatedCategory !== false
    && new Set(data.map(row => row[xKey])).size < data.length
  )

  return (
    <div className="chart-view">
      <div className="chart-view-toolbar">
        <ChartViewControls
          label={label}
          value={view}
          onChange={setView}
          options={Object.entries(VIEWS).map(([value, { label }]) => ({ value, label }))}
        />
        {view === 'line' && (
          <button type="button" className="chart-view-button chart-values-toggle"
            aria-label={`${showValues ? 'Hide' : 'Show'} values for ${label}`}
            aria-pressed={showValues}
            onClick={() => setShowValues(value => !value)}>
            <span className="chart-values-switch" aria-hidden="true" />
            Values
          </button>
        )}
      </div>
      <ResponsiveContainer width="100%" height={valuesVisible ? Math.max(height, series.length * 28 + 140) : height}>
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
              isAnimationActive={!valuesVisible}
              radius={view === 'bar' ? [3, 3, 0, 0] : undefined}
              {...props}
            />
          ))}
          {valuesVisible && <LineValueLabels data={data} series={series} xKey={xKey} indexAxis={indexAxis} />}
        </Chart>
      </ResponsiveContainer>
      {valuesVisible && (
        <details className="chart-values-details">
          <summary>
            <span>All values</span>
            <span className="chart-values-count">{data.length} {data.length === 1 ? 'point' : 'points'}</span>
            <span className="chart-values-chevron" aria-hidden="true" />
          </summary>
          <div className="chart-values-table-wrap" role="region" aria-label={`${label} exact values`} tabIndex={0}>
            <table className="chart-values-table">
              <caption className="chart-values-caption">{label} exact values</caption>
              <thead>
                <tr>
                  <th scope="col">Period</th>
                  {series.map(item => (
                    <th key={item.dataKey} scope="col">
                      <span className="chart-values-series-dot" style={{ background: item.color }} />
                      {item.name ?? item.dataKey}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((row, index) => (
                  <tr key={index}>
                    <th scope="row">{xKey ? formatX(row[xKey], index) : index + 1}</th>
                    {series.map(item => (
                      <td key={item.dataKey}>{Number.isFinite(row[item.dataKey]) ? VALUE_FORMAT.format(row[item.dataKey]) : '\u2014'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  )
}
