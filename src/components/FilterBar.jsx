// Look-up filter bar — COPY of live CollabCRM Recruitment › Interviews (staging yopmail, 7-Dec-2026).
// Sources (CollabCrawl/modules/recruitment/dom/): lookup_live_2026-12-07_0_closed / 3_op / 5_valuemenu / 6_picked / 7_blur /
//   9_plus / 11_x / 12_sigma_open / 13_two_picked / 14_two_blur / 16_clear_all / 17_quick .html, steps*.json (API + computed styles).
// Behaviour seen live:
//   Σ select (45px) → menu "Look-up Filter" / "Quick Search".
//   Look-up: field list → operator list → value = multi-select with checkboxes ("Select..."), menu stays open while picking.
//   Click outside → the chip is made (field · op · one token per value · ✕) and a "+" button replaces the input.
//   "+" → input again with the field list open. The list filters ONLY on "Filter" (no call on pick).
//   Chip ✕ and the clear-all ✕ (w-8 box) filter at once. "Filter" is disabled until a value is picked.
//   Several values in one chip = any of them (API value "completed,pending").
//   Quick Search: one input "Search by candidate name or round name...", list filters while typing; Filter stays disabled when empty.
// NOT SEEN live: operators of fields other than Interview Status (only "Is" seen); what a mode switch does to chips (here: cleared);
//   clicking a made chip (live: nothing opened). Σ box shows the search icon while Quick Search is on (seen live, 17_quick.png).
import { useEffect, useRef, useState } from 'react'

const UL = 'absolute z-10 mt-2.5 left-0 rounded-md bg-white py-2 shadow-lg ring-1 ring-gray-900/5 focus:outline-none max-h-[calc(100vh-250px)] overflow-y-scroll'
const LI = 'cursor-pointer 2xl:min-w-[260px] 2xl-to-xl:min-w-[200px] min-w-[200px] 2xl:text-sm 2xl-to-xl:text-xs text-xs font-medium whitespace-nowrap 2xl:px-3 2xl-to-xl:px-2.5 px-2.5 2xl:py-2 2xl-to-xl:py-1.5 py-1.5'
const TOKEN_BUILD = '2xl:text-sm 2xl-to-xl:text-xs text-xs border border-gray-300 rounded py-0.5 px-1.5 bg-white text-gray-700 font-medium w-max'
const TOKEN = '2xl:text-sm 2xl-to-xl:text-xs text-xs border border-gray-300 rounded py-0.5 px-1.5 bg-white text-gray-700 font-medium w-full flex items-center justify-center'
const TOKEN_FIELD = '2xl:text-sm 2xl-to-xl:text-xs text-xs border border-gray-300 rounded py-0.5 px-1.5 bg-white text-gray-700 w-full flex items-center justify-center font-semibold'
const PART = 'flex items-start p-1 px-0.5 gap-0.5 bg-gray-100 rounded-md'
const ICON = (i) => `icon-${i} text-gray-600 2xl:text-lg 2xl-to-xl:text-base text-base pe-2`
const BTN_BASE = 'outline-none font-semibold rounded-lg disabled:cursor-not-allowed disabled:opacity-100 focus-visible:border-indigo-300 focus-visible:shadow-outline-purple'
const BTN_TAIL = 'py-2.5 px-4 bg-indigo-50 border border-indigo-200 text-indigo-700 disabled:bg-gray-100 disabled:text-gray-500 disabled:border-gray-400 2xl:text-sm 2xl-to-xl:text-xs text-xs 2xl:min-h-11 2xl-to-xl:min-h-10 min-h-10 flex justify-center items-center'
const PLUS = 'outline-none font-semibold disabled:cursor-not-allowed disabled:opacity-100 focus-visible:border-indigo-300 focus-visible:shadow-outline-purple hover:opacity-90 disabled:bg-indigo-200 icon-plus cursor-pointer rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-md p-1'
const CHECK = 'border border-gray-300 rounded 2xl:!size-4 2xl-to-xl:!size-3.5 !size-3.5 2xl:!min-h-4 2xl:!min-w-4 2xl-to-xl:!min-h-3.5 !min-h-3.5 2xl-to-xl:!min-w-3.5 !min-w-3.5 focus:border-indigo-300 focus:shadow-outline-purple after:!bg-cover 2xl:after:!size-2.5 2xl-to-xl:after:!size-1.5 after:!size-1.5 tick-checkbox'
const SMALL = '2xl:text-sm 2xl-to-xl:text-xs text-xs'
export const OPS = ['Is']
const MODES = [
  { key: 'lookup', label: 'Look-up Filter', icon: 'icon-sigma text-md', gap: 'gap-3' },
  { key: 'quick', label: 'Quick Search', icon: 'icon-search-md text-base', gap: 'gap-[9px]' },
]

const FieldName = ({ f }) => <span className=""><div className="flex items-center"><span className={ICON(f.icon)} /><span>{f.label}</span></div></span>
// a token while the chip is being built (3_op): one grey box per part, `w-max`
const BuildPart = ({ children }) => (
  <div className="w-max"><div className="w-full h-full flex items-start"><div className="flex items-center p-1 gap-0.5 bg-gray-100 rounded-md"><div className={TOKEN_BUILD}>{children}</div></div></div></div>
)

export function matchChips(chips, fields, row) {
  return chips.every((c) => {
    const field = fields.find((f) => f.key === c.field); const v = field.get(row)
    if (c.op === 'Is not') return !c.values.includes(v)
    if (c.op === 'Contains') return c.values.some((h) => String(v ?? '').toLowerCase().includes(h.toLowerCase()))
    return c.values.includes(v)                                   // Is: any of the picked values
  })
}

export default function FilterBar({ fields, chips, onApply, quickPlaceholder = 'Search by candidate name or round name...', onQuick = () => {} }) {
  const [mode, setMode] = useState('lookup')
  const [sigmaOpen, setSigmaOpen] = useState(false)
  const [draft, setDraft] = useState(chips)
  const [stage, setStage] = useState(null)          // null · { field } (pick op) · { field, op, values: [] } (pick values)
  const [adding, setAdding] = useState(false)       // "+" pressed: input shown after the chips
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [quick, setQuick] = useState('')
  const box = useRef(null); const sigma = useRef(null); const input = useRef(null)
  useEffect(() => setDraft(chips), [chips])

  const fieldOf = (k) => fields.find((f) => f.key === k)
  // click outside the bar: a stage with picked values becomes a chip (not applied yet); an unfinished stage is dropped
  const stageRef = useRef(stage); stageRef.current = stage
  useEffect(() => {
    const off = (e) => {
      if (sigma.current && !sigma.current.contains(e.target)) setSigmaOpen(false)
      if (!box.current || box.current.contains(e.target)) return
      const s = stageRef.current
      if (s?.values?.length) setDraft((d) => [...d, { field: s.field, op: s.op, values: s.values }])
      setStage(null); setOpen(false); setText(''); setAdding(false)
    }
    document.addEventListener('mousedown', off, true); return () => document.removeEventListener('mousedown', off, true)
  }, [])

  const withStage = () => (stage?.values?.length ? [...draft, { field: stage.field, op: stage.op, values: stage.values }] : draft)
  const apply = () => { const next = withStage(); setDraft(next); setStage(null); setOpen(false); setText(''); setAdding(false); onApply(next) }
  const removeChip = (i) => { const next = draft.filter((_, j) => j !== i); setDraft(next); onApply(next) }
  const clearAll = () => { setDraft([]); setStage(null); setText(''); setAdding(false); setOpen(false); onApply([]) }
  const switchMode = (m) => { setSigmaOpen(false); if (m === mode) return; setMode(m); setDraft([]); setStage(null); setText(''); setAdding(false); setQuick(''); onApply([]); onQuick('') }

  const q = text.trim().toLowerCase()
  const shownFields = fields.filter((f) => f.label.toLowerCase().includes(q))
  const opsShown = stage ? (fieldOf(stage.field).ops || OPS).filter((o) => o.toLowerCase().includes(q)) : []
  const pickField = (f) => { setStage({ field: f.key }); setText(''); setOpen(true) }
  const pickOp = (o) => { setStage({ ...stage, op: o, values: [] }); setText(''); setOpen(true) }
  const toggleValue = (v) => setStage((s) => ({ ...s, values: s.values.includes(v) ? s.values.filter((x) => x !== v) : [...s.values, v] }))
  const onKey = (e) => {
    if (e.key === 'Backspace' && !text && stage && !stage.op) { setStage(null); return }
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (!stage && shownFields[0]) pickField(shownFields[0])
    else if (stage && !stage.op && opsShown[0]) pickOp(opsShown[0])
  }
  const canFilter = mode === 'quick' ? quick.trim().length > 0 : withStage().length > 0
  const current = MODES.find((m) => m.key === mode)

  // ── Σ select (12_sigma_open) ──
  const sigmaSelect = (
    <div className="filter-option-menu text-sm rounded-lg border border-gray-300 p-[1px] focus:ring-indigo-700 text-gray-800 bg-white flex 2xl:max-h-[42px] 2xl-to-xl:max-h-10 max-h-10 justify-center items-center">
      <div><div className="" ref={sigma}>
        <div className={`border-none w-[45px] px-0.5 ${SMALL} css-b62m3t-container`}>
          <div className={`${SMALL} react-select__control ${sigmaOpen ? 'css-lyfcf-control' : 'css-1ff06q0-control'}`} onMouseDown={(e) => { e.preventDefault(); setSigmaOpen((o) => !o) }}>
            <div className={`${SMALL} react-select__value-container react-select__value-container--has-value css-1xz9i25`}>
              <div className={`${SMALL} react-select__single-value css-1dimb5e-singleValue`}><div className="flex items-center justify-center"><span className={`${current.icon.split(' ')[0]} text-indigo-700 text-[15px]`} /></div></div>
            </div>
            <div className={`${SMALL} react-select__indicators css-eybemu`}><span className="icon-chevron-down pe-0.5 text-[17px]" /></div>
          </div>
          {sigmaOpen && (
            <div className={`${SMALL} react-select__menu css-1nmdiq5-menu`} style={{ width: 170 }}>
              <div className={`${SMALL} react-select__menu-list css-qr46ko`} role="listbox">
                {MODES.map((m) => (
                  <div key={m.key} role="option" aria-selected={m.key === mode} style={{ cursor: 'pointer' }}
                    className={`${SMALL} react-select__option ${m.key === mode ? 'react-select__option--is-selected css-ts4ox6-option' : 'css-1lmhnew-option'}`}
                    onMouseDown={(e) => { e.preventDefault(); switchMode(m.key) }}>
                    <p className={`flex w-full items-center ${m.gap}`}><span className={m.icon} /><span>{m.label}</span></p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div></div>
    </div>
  )

  const filterButton = (
    <div className="h-full">
      <button type="button" disabled={!canFilter} onClick={() => (mode === 'quick' ? onQuick(quick.trim()) : apply())}
        className={`${BTN_BASE} ${canFilter ? 'hover:opacity-90 ' : ''}${BTN_TAIL}`}>
        <div className="flex items-center justify-center gap-2">Filter</div>
      </button>
    </div>
  )

  // ── Quick Search (17_quick) ──
  if (mode === 'quick') {
    return (
      <form className="relative z-0 flex gap-2 p-2 border-x border-gray-200" onSubmit={(e) => e.preventDefault()}>
        {sigmaSelect}
        <div className="text-sm rounded-lg border border-gray-300 p-1 focus:ring-indigo-700 text-gray-800 bg-white flex w-full">
          <input type="text" placeholder={quickPlaceholder} className="2xl:p-[7px] 2xl-to-xl:p-1 p-1 2xl:text-sm 2xl-to-xl:text-xs text-xs outline-none w-full"
            value={quick} onChange={(e) => { setQuick(e.target.value); onQuick(e.target.value.trim()) }} />
          <div className="w-8" />
        </div>
        {filterButton}
      </form>
    )
  }

  // ── Look-up Filter ──
  const fieldMenu = <ul className={UL}>{(shownFields.length ? shownFields : []).map((f) => <li key={f.key} className={LI} onMouseDown={(e) => { e.preventDefault(); pickField(f) }}><FieldName f={f} /></li>)}</ul>
  const opMenu = stage && !stage.op ? <ul className={UL}>{opsShown.map((o) => <li key={o} className={LI} onMouseDown={(e) => { e.preventDefault(); pickOp(o) }}><span className="">{o}</span></li>)}</ul> : null
  const menuWrap = (show, menu) => <div className={show ? 'transition-opacity duration-500 opacity-100 scale-100' : 'transition-opacity duration-500 scale-0 opacity-0'}>{menu}</div>

  // value step (5_valuemenu / 6_picked): multi-select with checkboxes; menu stays open while picking
  const valueSelect = stage?.op && (() => {
    const all = [...fieldOf(stage.field).options].sort((a, b) => a.localeCompare(b)).filter((o) => o.toLowerCase().includes(q))   // live lists values A–Z (Cancelled, Completed, Pending)
    return (
      <div className={stage.values.length ? 'flex relative' : 'flex relative w-full'}>
        <div className="w-full max-h-[78px] multi-select-controller responsive-dropdown css-b62m3t-container">
          <div className="rs-ms-control" onMouseDown={(e) => { if (e.target.tagName !== 'INPUT') { e.preventDefault(); input.current?.focus() } setOpen(true) }}>
            <div className="rs-ms-values">
              {stage.values.map((v) => (
                <div key={v} className={PART}><div className={TOKEN}><span className="">{v}</span>
                  <span className="icon-x-close h-[14px] w-[13px] cursor-pointer hover:bg-red-300 text-gray-400 rounded-sm ms-1 hover:text-white" onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); toggleValue(v) }} /></div></div>
              ))}
              <div style={{ display: 'inline-grid', flex: '1 1 auto', margin: 2, padding: '2px 0', color: 'rgb(51, 51, 51)', minWidth: 60 }}>
                {!stage.values.length && !text && <div className="css-1jqq78o-placeholder" style={{ gridArea: '1 / 1 / 2 / 3' }}>Select...</div>}
                <input ref={input} autoFocus type="text" value={text} onChange={(e) => { setText(e.target.value); setOpen(true) }} onKeyDown={(e) => { if (e.key === 'Backspace' && !text && !stage.values.length) setStage({ field: stage.field }) }}
                  style={{ gridArea: '1 / 1 / 2 / 3', font: 'inherit', border: 0, outline: 0, background: 'transparent', padding: 0, margin: 0, minWidth: 2, width: '100%' }} />
              </div>
            </div>
            {/* live shows no separator / chevron in this box (13_two_picked.png) */}
          </div>
          {open && (
            <div className="rs-ms-menu"><div className="css-qr46ko" role="listbox" aria-multiselectable="true">
              {all.length ? all.map((o) => {
                const on = stage.values.includes(o)
                return (
                  <div key={o} role="option" aria-selected={on} className="rs-ms-option" onMouseDown={(e) => { e.preventDefault(); toggleValue(o) }}>
                    <div className="flex items-center gap-2"><input type="checkbox" readOnly checked={on} className={CHECK} /><div className="flex flex-col" /></div>
                    <span className="ms-2">{o}</span>
                  </div>
                )
              }) : <div className="rs-ms-option" style={{ color: 'rgb(128, 128, 128)', justifyContent: 'center', cursor: 'default' }}>No options</div>}
            </div></div>
          )}
        </div>
      </div>
    )
  })()

  const showInput = !stage && (draft.length === 0 || adding)
  return (
    <form ref={box} className="relative z-0 flex gap-2 p-2 border-x border-gray-200" onSubmit={(e) => { e.preventDefault(); if (canFilter) apply() }}>
      {sigmaSelect}
      <div className="text-sm rounded-lg border border-gray-300 p-1 focus:ring-indigo-700 text-gray-800 bg-white flex w-full">
        <div className={draft.length ? 'flex w-full flex-wrap gap-2' : 'flex w-full flex-wrap'}>
          <div className="flex gap-2 flex-wrap flex-grow pr-12">
            {draft.map((c, i) => (
              <div key={i} className="bg-gray-100 cursor-pointer rounded-md flex px-0.5">
                <div className={PART}><div className={TOKEN_FIELD}><FieldName f={fieldOf(c.field)} /></div></div>
                <div className={PART}><div className={TOKEN}><span className="">{c.op}</span></div></div>
                {c.values.length === 1
                  ? <div className={PART}><div className={TOKEN}><span className="text-wrap break-all">{c.values[0]}</span></div></div>
                  : <div className="flex flex-wrap">{c.values.map((v) => <div key={v} className={PART}><div className={TOKEN}><span className="">{v}</span></div></div>)}</div>}
                <span className="icon-x-close text-base my-auto cursor-pointer hover:bg-red-300 hover:text-white p-0.5 rounded-sm m-1" onClick={() => removeChip(i)} />
              </div>
            ))}
            <div className="rounded-md flex-grow flex">
              {stage && <><div className="w-max"><div className="w-full h-full flex items-start"><div className="flex items-center p-1 gap-0.5 bg-gray-100 rounded-md"><div className={TOKEN_BUILD}><FieldName f={fieldOf(stage.field)} /></div></div></div>{menuWrap(false, fieldMenu)}</div></>}
              {stage && !stage.op && (
                <div className="w-full">
                  <div className="w-full h-full flex items-start"><div className="flex items-center w-full">
                    <input ref={input} autoFocus type="text" className="w-full 2xl:p-[7px] 2xl-to-xl:p-1 p-1 2xl:text-sm 2xl-to-xl:text-xs text-xs outline-none" value={text}
                      onChange={(e) => { setText(e.target.value); setOpen(true) }} onKeyDown={onKey} />
                  </div></div>
                  {menuWrap(true, opMenu)}
                </div>
              )}
              {stage?.op && <><BuildPart><span className="">{stage.op}</span></BuildPart>{valueSelect}</>}
              {!stage && draft.length > 0 && !adding && (
                <div className="flex items-center w-full"><div>
                  <button type="button" className={PLUS} onClick={() => { setAdding(true); setOpen(true); setText('') }}><div className="flex items-center justify-center gap-2" /></button>
                </div></div>
              )}
              {showInput && (
                <div className="w-full">
                  <div className="w-full h-full flex items-start"><div className="flex items-center w-full">
                    {draft.length === 0 && <span className="icon-search-lg text-xl text-gray-500 ms-2 me-1" />}
                    <input type="text" autoFocus={adding} className="w-full 2xl:p-[7px] 2xl-to-xl:p-1 p-1 2xl:text-sm 2xl-to-xl:text-xs text-xs outline-none" placeholder={draft.length ? '' : 'Filter Results...'}
                      value={text} onChange={(e) => { setText(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKey} />
                  </div></div>
                  {menuWrap(open, fieldMenu)}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="w-8">
          {(draft.length > 0 || stage) && <div className="h-full flex items-center w-full px-1 cursor-pointer" onClick={clearAll}><span className="icon-x-close text-lg hover:bg-red-300 rounded-sm ms-1 hover:text-white" /></div>}
        </div>
      </div>
      {filterButton}
    </form>
  )
}

// The list header + filter bar wrapper of People › Employees: title, "1 - 10 of 539 Employees" pill, buttons on the right; then the sticky grey band.
export function ListHead({ title, from, to, total, noun, children }) {
  return (
    <div className="2xl:py-4 2xl:px-5 2xl-to-xl:py-2 py-2 2xl-to-xl:px-3 px-3 bg-white sticky top-0 z-2 border rounded-tl-lg rounded-tr-lg border-gray-200 border-b after:absolute after:w-[calc(100%+16px)] after:h-4 after:-top-[18px] after:-left-2 after:bg-gray-100 after:-z-1">
      <div className="flex justify-between">
        <div className="flex gap-x-2.5 items-center">
          <p className="font-semibold text-gray-900 2xl:text-lg 2xl-to-xl:text-base text-base">{title}</p>
          <div className="rounded-2xl border flex w-max font-medium items-center border-indigo-200 bg-indigo-50 text-indigo-700 2xl:!text-xs 2xl-to-xl:!text-xxs !text-xxs 2xl:!py-0.5 2xl-to-xl:!py-0 !py-0 py-0.5 px-2 text-xs">
            <span><span className="font-bold">{from} - {to}</span><span className="font-medium"> of {total} {noun}</span></span>
          </div>
        </div>
        <div className="flex items-center gap-x-3">{children}</div>
      </div>
    </div>
  )
}
export const FilterBand = ({ children }) => (
  <>
    <div className="bg-gray-100 sticky -top-1 z-1 h-4 -mt-4 w-full" />
    <div className="bg-gray-200 sticky 2xl:top-[70px] 2xl-to-xl:top-[54px] top-[54px] z-1 border-l border-r">{children}</div>
  </>
)
