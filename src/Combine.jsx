import { useState, useEffect, useMemo, useCallback } from 'react'

function fmt(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Math.abs(amount))
}
function signed(amount) {
  return (amount >= 0 ? '+' : '-') + fmt(amount)
}

// MM/DD/YYYY (CSV) → YYYY-MM-DD (date input) and back.
function toInputDate(mdy) {
  const [m, d, y] = (mdy || '').split('/')
  if (!m || !d || !y) return ''
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
}
function fromInputDate(ymd) {
  const [y, m, d] = (ymd || '').split('-')
  if (!y || !m || !d) return ''
  return `${m}/${d}/${y}`
}
function dateValue(mdy) {
  const [m, d, y] = (mdy || '').split('/')
  return new Date(+y, +m - 1, +d).getTime() || 0
}

let partSeq = 0
function blankPart() { return { key: `p${++partSeq}`, description: '', category: '', amount: '' } }

export function Combine({ onSaved }) {
  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [selectedFiles, setSelectedFiles] = useState(() => new Set())
  const [pickedTxIds, setPickedTxIds] = useState(() => new Set())
  const [combines, setCombines] = useState([])
  const [splits, setSplits] = useState([])
  const [deleted, setDeleted] = useState([])

  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [category, setCategory] = useState('')

  const [splitSourceId, setSplitSourceId] = useState('')
  const [splitParts, setSplitParts] = useState([])

  const [saveState, setSaveState] = useState('idle') // idle | saving | saved | error
  const [saveMsg, setSaveMsg] = useState('')

  useEffect(() => {
    setLoading(true)
    setError(null)
    fetch('/api/source-files')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(data => { setFiles(data); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [reloadKey])

  // All transactions from the currently selected source files.
  const pooled = useMemo(() => {
    const out = []
    for (const f of files) {
      if (selectedFiles.has(f.key)) out.push(...f.transactions)
    }
    return out
  }, [files, selectedFiles])

  // Transactions already absorbed into a combined row or replaced by a split.
  const consumed = useMemo(() => {
    const s = new Set()
    combines.forEach(c => c.txIds.forEach(id => s.add(id)))
    splits.forEach(sp => s.add(sp.sourceTxId))
    deleted.forEach(t => s.add(t.id))
    return s
  }, [combines, splits, deleted])

  const available = useMemo(
    () => pooled.filter(t => !consumed.has(t.id)),
    [pooled, consumed]
  )
  const sortedAvailable = useMemo(
    () => [...available].sort((a, b) => dateValue(b.date) - dateValue(a.date)),
    [available]
  )

  const pickedTxs = useMemo(
    () => available.filter(t => pickedTxIds.has(t.id)),
    [available, pickedTxIds]
  )
  const pickedSum = useMemo(
    () => pickedTxs.reduce((s, t) => s + t.amount, 0),
    [pickedTxs]
  )

  // Prefill the date field with the earliest picked transaction's date.
  useEffect(() => {
    if (!pickedTxs.length) return
    if (date) return
    const earliest = pickedTxs.reduce((a, b) => (dateValue(a.date) <= dateValue(b.date) ? a : b))
    setDate(toInputDate(earliest.date))
  }, [pickedTxs, date])

  // ── Split builder ────────────────────────────
  const splitSource = useMemo(
    () => available.find(t => t.id === splitSourceId) || null,
    [available, splitSourceId]
  )
  // Drop the chosen source if it got consumed by a combine meanwhile.
  useEffect(() => {
    if (splitSourceId && !splitSource) { setSplitSourceId(''); setSplitParts([]) }
  }, [splitSourceId, splitSource])

  const splitAssigned = useMemo(
    () => splitParts.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0),
    [splitParts]
  )
  const splitRemaining = splitSource ? splitSource.amount - splitAssigned : 0
  const splitReady = !!splitSource
    && splitParts.filter(p => p.description.trim() && p.amount !== '').length >= 2
    && Math.abs(splitRemaining) < 0.005

  const toggleFile = useCallback(key => {
    setSelectedFiles(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }, [])

  const togglePick = useCallback(id => {
    setPickedTxIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }, [])

  function createCombine() {
    if (pickedTxs.length < 2 || !name.trim() || !date) return
    const sum = pickedSum
    setCombines(prev => [...prev, {
      id: `cmb-${Date.now()}`,
      name: name.trim(),
      date: fromInputDate(date),
      category: category.trim(),
      type: sum >= 0 ? 'Payment' : 'Sale',
      amount: sum,
      memo: pickedTxs.map(t => t.description).join(' + '),
      txIds: pickedTxs.map(t => t.id),
    }])
    setPickedTxIds(new Set())
    setName(''); setDate(''); setCategory('')
  }

  function removeCombine(id) {
    setCombines(prev => prev.filter(c => c.id !== id))
  }

  function selectSplitSource(id) {
    setSplitSourceId(id)
    setSplitParts(id ? [blankPart(), blankPart()] : [])
  }
  function addPart() { setSplitParts(prev => [...prev, blankPart()]) }
  function removePart(key) {
    setSplitParts(prev => (prev.length <= 2 ? prev : prev.filter(p => p.key !== key)))
  }
  function updatePart(key, field, value) {
    setSplitParts(prev => prev.map(p => (p.key === key ? { ...p, [field]: value } : p)))
  }
  // Set this part's amount to whatever is left over so the parts sum to the original.
  function fillRest(key) {
    setSplitParts(prev => {
      const others = prev.filter(p => p.key !== key).reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
      const rest = splitSource ? +(splitSource.amount - others).toFixed(2) : 0
      return prev.map(p => (p.key === key ? { ...p, amount: String(rest) } : p))
    })
  }
  function createSplit() {
    if (!splitReady) return
    const parts = splitParts
      .filter(p => p.description.trim() && p.amount !== '')
      .map(p => {
        const amt = parseFloat(p.amount) || 0
        return { description: p.description.trim(), category: p.category.trim(), amount: amt, type: amt >= 0 ? 'Payment' : 'Sale' }
      })
    setSplits(prev => [...prev, {
      id: `spl-${Date.now()}`, sourceTxId: splitSource.id,
      sourceDesc: splitSource.description, date: splitSource.date, parts,
    }])
    setSplitSourceId(''); setSplitParts([])
  }
  function removeSplit(id) { setSplits(prev => prev.filter(s => s.id !== id)) }

  function deleteTx(tx) {
    setDeleted(prev => (prev.some(d => d.id === tx.id) ? prev : [...prev, tx]))
    setPickedTxIds(prev => { const n = new Set(prev); n.delete(tx.id); return n })
  }
  function restoreTx(id) { setDeleted(prev => prev.filter(d => d.id !== id)) }

  // Final rows written to combined.csv: pass-through transactions + combined rows.
  const resultRows = useMemo(() => {
    const passthrough = pooled
      .filter(t => !consumed.has(t.id))
      .map(t => ({
        date: t.date, postDate: t.postDate || t.date, description: t.description,
        category: t.category || '', type: t.type || '', amount: t.amount, memo: t.memo || '',
      }))
    const merged = combines.map(c => ({
      date: c.date, postDate: c.date, description: c.name,
      category: c.category, type: c.type, amount: c.amount, memo: c.memo,
    }))
    const splitRows = splits.flatMap(s => s.parts.map(p => ({
      date: s.date, postDate: s.date, description: p.description,
      category: p.category, type: p.type, amount: p.amount, memo: `Split from: ${s.sourceDesc}`,
    })))
    return [...passthrough, ...merged, ...splitRows].sort((a, b) => dateValue(b.date) - dateValue(a.date))
  }, [pooled, consumed, combines, splits])

  async function save() {
    setSaveState('saving'); setSaveMsg('')
    try {
      const res = await fetch('/api/combined', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: resultRows }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setSaveState('saved')
      setSaveMsg(`Wrote ${data.count} rows to combined.csv`)
      onSaved?.()
      setReloadKey(k => k + 1) // combined.csv becomes a selectable input
      setTimeout(() => setSaveState('idle'), 3000)
    } catch (e) {
      setSaveState('error')
      setSaveMsg(e.message)
    }
  }

  if (loading) return <div className="state-msg">Loading source files…</div>
  if (error)   return <div className="state-msg error">Failed to load: {error}</div>

  const canSave = selectedFiles.size > 0 && saveState !== 'saving'

  return (
    <div className="combine-page">
      <div className="cmb-intro">
        <h2 className="cmb-title">Combine</h2>
        <p className="cmb-sub">
          Pick the CSV files to include, merge related transactions (e.g. a shared
          bill and the Zelle repayments) into one named row, then save. The result
          is written to <code>statements/combined-csv-chase/combined.csv</code> and
          becomes what the rest of the app displays.
        </p>
      </div>

      {/* ── Step 1: choose source files ─────────────── */}
      <section className="cmb-section">
        <div className="cmb-section-hdr">
          <span className="cmb-section-title">1 · Source files</span>
          <span className="cmb-section-note">{selectedFiles.size} selected</span>
        </div>
        <div className="cmb-file-grid">
          {files.map(f => {
            const on = selectedFiles.has(f.key)
            return (
              <button
                key={f.key}
                className={`cmb-file-card${on ? ' on' : ''}`}
                onClick={() => toggleFile(f.key)}
              >
                <input type="checkbox" checked={on} readOnly tabIndex={-1} />
                <div className="cmb-file-meta">
                  <span className="cmb-file-name">
                    {f.file}
                    {f.isCombined && <span className="cmb-file-badge">combined</span>}
                  </span>
                  <span className="cmb-file-acct">{f.account} · {f.count} txns</span>
                </div>
              </button>
            )
          })}
          {files.length === 0 && <div className="cmb-empty">No CSV files found under statements/.</div>}
        </div>
      </section>

      {/* ── Step 2: build a combined transaction ─────── */}
      <section className="cmb-section">
        <div className="cmb-section-hdr">
          <span className="cmb-section-title">2 · Merge transactions</span>
          <span className="cmb-section-note">{available.length} available</span>
        </div>

        {selectedFiles.size === 0 ? (
          <div className="cmb-empty">Select one or more source files above to see transactions.</div>
        ) : (
          <>
            <div className="cmb-builder">
              <input
                className="cmb-input cmb-input-name"
                type="text"
                placeholder="Name (e.g. Dinner split at Little Skewer)"
                value={name}
                onChange={e => setName(e.target.value)}
              />
              <input
                className="cmb-input"
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                title="Date for the combined row"
              />
              <input
                className="cmb-input"
                type="text"
                placeholder="Category"
                value={category}
                onChange={e => setCategory(e.target.value)}
              />
              <span className={`cmb-picked-sum ${pickedSum >= 0 ? 'credit' : 'debit'}`}>
                {signed(pickedSum)}
              </span>
              <button
                className="cmb-combine-btn"
                onClick={createCombine}
                disabled={pickedTxs.length < 2 || !name.trim() || !date}
                title={pickedTxs.length < 2 ? 'Select at least 2 transactions' : !name.trim() ? 'Enter a name' : !date ? 'Pick a date' : 'Combine selected'}
              >
                Combine {pickedTxs.length || ''}
              </button>
            </div>

            <div className="tx-table-wrap cmb-table-wrap">
              <table className="tx-table">
                <thead>
                  <tr>
                    <th className="col-check" />
                    <th className="col-date">Date</th>
                    <th className="col-desc">Description</th>
                    <th className="col-account">Account</th>
                    <th className="col-amount">Amount</th>
                    <th className="col-del" />
                  </tr>
                </thead>
                <tbody>
                  {sortedAvailable.map(t => {
                    const on = pickedTxIds.has(t.id)
                    return (
                      <tr key={t.id} className={on ? 'cmb-picked' : ''} onClick={() => togglePick(t.id)}>
                        <td className="col-check">
                          <input type="checkbox" checked={on} onChange={() => togglePick(t.id)} onClick={e => e.stopPropagation()} />
                        </td>
                        <td className="col-date">{t.date}</td>
                        <td className="col-desc">{t.description}</td>
                        <td className="col-account">{t.account}</td>
                        <td className={`col-amount ${t.amount >= 0 ? 'credit' : 'debit'}`}>
                          {t.amount >= 0 ? '+' : ''}{fmt(t.amount)}
                        </td>
                        <td className="col-del">
                          <button className="cmb-del-btn" onClick={e => { e.stopPropagation(); deleteTx(t) }} title="Delete transaction">🗑</button>
                        </td>
                      </tr>
                    )
                  })}
                  {sortedAvailable.length === 0 && (
                    <tr><td colSpan={6} className="empty-row">All transactions from the selected files are already combined.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* ── Step 3: split a transaction ──────────────── */}
      <section className="cmb-section">
        <div className="cmb-section-hdr">
          <span className="cmb-section-title">3 · Split a transaction</span>
          {splitSource && (
            <span className="cmb-section-note">
              {fmt(splitAssigned)} of {fmt(splitSource.amount)} · {signed(splitRemaining)} left
            </span>
          )}
        </div>

        {selectedFiles.size === 0 ? (
          <div className="cmb-empty">Select one or more source files above to split a transaction.</div>
        ) : (
          <>
            <select
              className="cmb-input cmb-split-select"
              value={splitSourceId}
              onChange={e => selectSplitSource(e.target.value)}
            >
              <option value="">Choose a transaction to split…</option>
              {sortedAvailable.map(t => (
                <option key={t.id} value={t.id}>
                  {t.date} · {t.description} · {t.amount >= 0 ? '+' : ''}{fmt(t.amount)}
                </option>
              ))}
            </select>

            {splitSource && (
              <>
                <div className="cmb-split-parts">
                  {splitParts.map((p, i) => (
                    <div key={p.key} className="cmb-split-part">
                      <input className="cmb-input cmb-input-name" type="text" placeholder={`Part ${i + 1} name`} value={p.description} onChange={e => updatePart(p.key, 'description', e.target.value)} />
                      <input className="cmb-input" type="text" placeholder="Category" value={p.category} onChange={e => updatePart(p.key, 'category', e.target.value)} />
                      <input className="cmb-input cmb-amt-input" type="number" step="0.01" placeholder="0.00" value={p.amount} onChange={e => updatePart(p.key, 'amount', e.target.value)} />
                      <button className="cmb-rest-btn" onClick={() => fillRest(p.key)} title="Fill with the remaining amount">rest</button>
                      <button className="cmb-remove-btn" onClick={() => removePart(p.key)} disabled={splitParts.length <= 2} title="Remove part">✕</button>
                    </div>
                  ))}
                </div>
                <div className="cmb-split-actions">
                  <button className="cmb-secondary-btn" onClick={addPart}>+ Add part</button>
                  <button
                    className="cmb-combine-btn"
                    onClick={createSplit}
                    disabled={!splitReady}
                    title={!splitReady ? 'Add ≥2 named parts whose amounts sum to the original' : 'Split transaction'}
                  >
                    Split into {splitParts.filter(p => p.description.trim() && p.amount !== '').length || ''}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </section>

      {/* ── Combined rows so far ─────────────────────── */}
      {combines.length > 0 && (
        <section className="cmb-section">
          <div className="cmb-section-hdr">
            <span className="cmb-section-title">Combined rows</span>
            <span className="cmb-section-note">{combines.length}</span>
          </div>
          <div className="cmb-combines">
            {combines.map(c => (
              <div key={c.id} className="cmb-combine-row">
                <div className="cmb-combine-main">
                  <span className="cmb-combine-name">{c.name}</span>
                  <span className="cmb-combine-meta">
                    {c.date}{c.category && ` · ${c.category}`} · {c.txIds.length} merged
                  </span>
                </div>
                <span className={`cmb-combine-amt ${c.amount >= 0 ? 'credit' : 'debit'}`}>{signed(c.amount)}</span>
                <button className="cmb-remove-btn" onClick={() => removeCombine(c.id)} title="Un-combine">✕</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Split rows so far ────────────────────────── */}
      {splits.length > 0 && (
        <section className="cmb-section">
          <div className="cmb-section-hdr">
            <span className="cmb-section-title">Split rows</span>
            <span className="cmb-section-note">{splits.length}</span>
          </div>
          <div className="cmb-combines">
            {splits.map(s => (
              <div key={s.id} className="cmb-combine-row">
                <div className="cmb-combine-main">
                  <span className="cmb-combine-name">{s.sourceDesc}</span>
                  <span className="cmb-combine-meta">
                    {s.date} · split into {s.parts.map(p => `${p.description} (${signed(p.amount)})`).join(', ')}
                  </span>
                </div>
                <button className="cmb-remove-btn" onClick={() => removeSplit(s.id)} title="Un-split">✕</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Deleted rows ─────────────────────────── */}
      {deleted.length > 0 && (
        <section className="cmb-section">
          <div className="cmb-section-hdr">
            <span className="cmb-section-title">Deleted rows</span>
            <span className="cmb-section-note">{deleted.length}</span>
          </div>
          <div className="cmb-combines">
            {deleted.map(t => (
              <div key={t.id} className="cmb-combine-row cmb-deleted-row">
                <div className="cmb-combine-main">
                  <span className="cmb-combine-name">{t.description}</span>
                  <span className="cmb-combine-meta">{t.date} · {t.account}</span>
                </div>
                <span className={`cmb-combine-amt ${t.amount >= 0 ? 'credit' : 'debit'}`}>{signed(t.amount)}</span>
                <button className="cmb-remove-btn" onClick={() => restoreTx(t.id)} title="Restore">↩</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Save ─────────────────────────────────────── */}
      <div className="cmb-save-bar">
        <span className="cmb-save-summary">
          {resultRows.length} rows → combined.csv
          {combines.length > 0 && ` · ${combines.length} combined`}
          {splits.length > 0 && ` · ${splits.length} split`}
          {deleted.length > 0 && ` · ${deleted.length} deleted`}
        </span>
        {saveMsg && <span className={`cmb-save-msg ${saveState}`}>{saveMsg}</span>}
        <button className="cmb-save-btn" onClick={save} disabled={!canSave}>
          {saveState === 'saving' ? 'Saving…' : 'Save combined.csv'}
        </button>
      </div>
    </div>
  )
}
