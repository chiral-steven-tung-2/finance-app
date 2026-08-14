import { ArrowDownRight, ArrowUpRight, CircleAlert, Info } from 'lucide-react'

const STYLES = {
  good: { icon: ArrowUpRight, color: '#10b981', bg: 'rgba(16,185,129,0.07)', border: 'rgba(16,185,129,0.18)' },
  warn: { icon: CircleAlert, color: '#f59e0b', bg: 'rgba(245,158,11,0.07)', border: 'rgba(245,158,11,0.18)' },
  info: { icon: Info, color: '#0ea5e9', bg: 'rgba(14,165,233,0.07)', border: 'rgba(14,165,233,0.18)' },
  bad:  { icon: ArrowDownRight, color: '#ef4444', bg: 'rgba(239,68,68,0.07)', border: 'rgba(239,68,68,0.18)' },
}

export function InsightPanel({ insights }) {
  if (!insights || insights.length === 0) return null
  return (
    <div className="insight-panel">
      <div className="insight-panel-hdr">
        <span className="insight-badge">AI</span>
        <span className="insight-panel-label">Financial signals</span>
      </div>
      <div className="insight-cards">
        {insights.map((ins, i) => {
          const s = STYLES[ins.type] ?? STYLES.info
          const Icon = s.icon
          return (
            <div key={i} className="insight-card"
              style={{ '--ic-color': s.color, '--ic-bg': s.bg, '--ic-border': s.border }}>
              <span className="insight-icon"><Icon size={14} /></span>
              <div className="insight-body">
                <div className="insight-text">{ins.text}</div>
                {ins.detail && <div className="insight-detail">{ins.detail}</div>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
