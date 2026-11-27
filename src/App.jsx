import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import * as XLSX from 'xlsx'
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { LayoutDashboard, ArrowLeftRight, BarChart3, Users, Settings, Plus, Search, Filter, Calendar, Download, Pencil, Trash2, Eye, X, Wallet } from 'lucide-react'

const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
const TZ = 'Asia/Jakarta'
const BLUE = '#4A6CF7'
const CATS = ['Transportasi', 'Bakar-bakar', 'Makan', 'Coban Talun', 'Kajoetangan', 'Lainnya']
const num = new Intl.NumberFormat('id-ID')
const rp = (n) => 'Rp' + num.format(n || 0)
const tsFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, dateStyle: 'short', timeStyle: 'medium' })
const dayFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, dateStyle: 'short' })
const ts = (d) => tsFmt.format(new Date(d))
const dayKey = (d) => dayFmt.format(new Date(d))
const NAV = [['Dashboard', LayoutDashboard], ['Transactions', ArrowLeftRight], ['Report Analytics', BarChart3], ['Members / Payers', Users], ['Settings', Settings]]
const card = 'bg-white border border-[#E5E7EB] rounded-xl'
const btn = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium'
const input = 'w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#4A6CF7]'

export default function App() {
  const [rows, setRows] = useState([])
  const [page, setPage] = useState('Report Analytics')
  const [modal, setModal] = useState(null) // null | {} (new) | row (edit)
  const [q, setQ] = useState(''), [fType, setFType] = useState(''), [fCat, setFCat] = useState(''), [fDate, setFDate] = useState('')
  const [showFilter, setShowFilter] = useState(false), [open, setOpen] = useState({}), [sel, setSel] = useState({})
  const [err, setErr] = useState('')

  const load = async () => {
    const { data, error } = await sb.from('transactions').select('*').order('created_at', { ascending: false })
    if (error) setErr(error.message); else setRows(data)
  }
  useEffect(() => {
    load()
    const ch = sb.channel('tx').on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, load).subscribe()
    return () => { sb.removeChannel(ch) }
  }, [])

  const filtered = useMemo(() => rows.filter((r) => {
    const s = q.toLowerCase()
    return (!s || [r.title, r.category, r.paid_by, r.created_by, ...r.splits.map((x) => x.name)].join(' ').toLowerCase().includes(s))
      && (!fType || r.type === fType) && (!fCat || r.category === fCat) && (!fDate || dayKey(r.created_at) === fDate)
  }), [rows, q, fType, fCat, fDate])

  const income = rows.filter((r) => r.type === 'income').reduce((a, r) => a + r.amount, 0)
  const expense = rows.filter((r) => r.type === 'expense').reduce((a, r) => a + r.amount, 0)

  const week = useMemo(() => {
    const days = [...Array(7)].map((_, i) => dayKey(Date.now() - (6 - i) * 864e5))
    return days.map((k) => ({
      d: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(k + 'T00:00:00+07:00').getDay()],
      expense: rows.filter((r) => r.type === 'expense' && dayKey(r.created_at) === k).reduce((a, r) => a + r.amount, 0),
      income: rows.filter((r) => r.type === 'income' && dayKey(r.created_at) === k).reduce((a, r) => a + r.amount, 0),
    }))
  }, [rows])

  const byCat = useMemo(() => {
    const m = {}; rows.filter((r) => r.type === 'expense').forEach((r) => (m[r.category] = (m[r.category] || 0) + r.amount))
    return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([c, v]) => [c, expense ? Math.round((v / expense) * 100) : 0])
  }, [rows, expense])

  const members = useMemo(() => {
    const m = {}
    rows.filter((r) => r.type === 'expense').forEach((r) => {
      m[r.paid_by] = m[r.paid_by] || { paid: 0, owes: 0 }; m[r.paid_by].paid += r.amount
      r.splits.forEach((s) => { m[s.name] = m[s.name] || { paid: 0, owes: 0 }; m[s.name].owes += s.amount })
    })
    return Object.entries(m)
  }, [rows])

  const remove = async (id) => { if (confirm('Delete this transaction?')) { const { error } = await sb.from('transactions').delete().eq('id', id); if (error) setErr(error.message) } }

  const exportXlsx = () => {
    const data = filtered.map((r) => ({
      Timestamp: ts(r.created_at) + ' WIB', 'Type (Income/Expense)': r.type === 'income' ? 'Income' : 'Expense', Category: r.category,
      'Title/Description': r.title, 'Total Amount': r.amount, 'Paid By': r.paid_by, 'Created By': r.created_by,
      'Split Breakdown (Person & Amount)': r.splits.map((s) => `${s.name}: ${num.format(s.amount)}`).join('; '),
    }))
    const ws = XLSX.utils.json_to_sheet(data)
    ws['!cols'] = [20, 20, 16, 32, 14, 14, 14, 40].map((wch) => ({ wch }))
    data.forEach((_, i) => { const c = ws['E' + (i + 2)]; if (c) c.z = '#,##0' })
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Transactions')
    XLSX.writeFile(wb, `transactions-${dayKey(Date.now())}.xlsx`)
  }

  const showCharts = page === 'Dashboard' || page === 'Report Analytics'
  const showTableAlways = page === 'Report Analytics' || page === 'Dashboard' || page === 'Transactions'

  return (
    <div className="min-h-screen md:pl-60">
      <aside className="md:fixed md:inset-y-0 md:left-0 md:w-60 bg-white border-r border-[#E5E7EB] p-4 flex md:flex-col gap-1 overflow-x-auto">
        <div className="flex items-center gap-2 px-2 py-3 md:mb-4 font-semibold shrink-0"><span className="grid place-items-center size-8 rounded-lg text-white" style={{ background: BLUE }}><Wallet size={16} /></span>Investo</div>
        {NAV.map(([n, Icon]) => (
          <button key={n} onClick={() => setPage(n)} className={`${btn} md:w-full shrink-0 ${page === n ? 'text-white' : 'text-gray-600 hover:bg-gray-50'}`} style={page === n ? { background: BLUE } : {}}><Icon size={16} />{n}</button>
        ))}
      </aside>

      <main className="p-4 md:p-8 space-y-6 max-w-[1400px]">
        <header className="flex items-start justify-between gap-4">
          <div><h1 className="text-2xl font-semibold">{page}</h1><p className="text-sm text-gray-500">Home / {page}</p></div>
          <button className={`${btn} text-white`} style={{ background: BLUE }} onClick={() => setModal({})}><Plus size={16} />Add Transaction</button>
        </header>
        {err && <div className="rounded-lg bg-red-50 text-red-700 text-sm p-3">{err}</div>}

        {showCharts && <>
          <section className="grid gap-4 md:grid-cols-3">
            {[['Total Income', income, '#2563EB', 'All time'], ['Total Expense', expense, '#D97706', 'All time'], ['Remaining Balance', income - expense, '#C2410C', income - expense >= 0 ? 'Funds available' : 'Overspent']].map(([t, v, c, sub]) => (
              <div key={t} className={`${card} p-5`}><p className="text-sm text-gray-500">{t}</p><p className="text-3xl font-semibold mt-1" style={{ color: c }}>{rp(v)}</p><p className="text-xs text-gray-400 mt-1">{sub}</p></div>
            ))}
          </section>
          <section className="grid gap-4 lg:grid-cols-3">
            <div className={`${card} p-5`}><h3 className="font-medium mb-3">Daily Expenses</h3>
              <ResponsiveContainer width="100%" height={200}><BarChart data={week}><XAxis dataKey="d" tickLine={false} axisLine={false} fontSize={11} /><Tooltip formatter={rp} /><Bar dataKey="expense" fill={BLUE} radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
            <div className={`${card} p-5`}><h3 className="font-medium mb-3">Income vs. Expense</h3>
              <ResponsiveContainer width="100%" height={200}><AreaChart data={week}>
                <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={BLUE} stopOpacity=".35" /><stop offset="1" stopColor="#2DD4BF" stopOpacity=".05" /></linearGradient></defs>
                <XAxis dataKey="d" tickLine={false} axisLine={false} fontSize={11} /><YAxis hide /><Tooltip formatter={rp} />
                <Area type="monotone" dataKey="income" stroke={BLUE} fill="url(#g1)" strokeWidth={2} />
                <Area type="monotone" dataKey="expense" stroke="#14B8A6" fill="url(#g1)" strokeWidth={2} /></AreaChart></ResponsiveContainer></div>
            <div className={`${card} p-5`}><h3 className="font-medium mb-3">Expenses by Category</h3>
              <div className="space-y-3">{byCat.length ? byCat.map(([c, p]) => (
                <div key={c}><div className="flex justify-between text-sm"><span>{c}</span><span className="text-gray-500">{p}%</span></div>
                  <div className="h-2 rounded-full bg-gray-100 mt-1"><div className="h-2 rounded-full" style={{ width: p + '%', background: BLUE }} /></div></div>
              )) : <p className="text-sm text-gray-400">No expenses yet. Add a transaction to see the breakdown.</p>}</div></div>
          </section>
        </>}

        {showTableAlways && page !== 'Members / Payers' && (
          <section className={card}>
            <div className="flex flex-wrap items-center gap-2 p-4 border-b border-[#E5E7EB]">
              <div className="relative flex-1 min-w-48"><Search size={14} className="absolute left-3 top-3 text-gray-400" /><input className={`${input} pl-9`} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <button className={`${btn} border border-[#E5E7EB]`} onClick={() => setShowFilter(!showFilter)}><Filter size={14} />Filter</button>
              <label className={`${btn} border border-[#E5E7EB]`}><Calendar size={14} /><input type="date" className="outline-none text-sm" value={fDate} onChange={(e) => setFDate(e.target.value)} /></label>
              <button className={`${btn} text-white`} style={{ background: BLUE }} onClick={exportXlsx}><Download size={14} />Export</button>
              {showFilter && <div className="w-full flex gap-2">
                <select className={input} value={fType} onChange={(e) => setFType(e.target.value)}><option value="">All types</option><option value="expense">Expense</option><option value="income">Income</option></select>
                <select className={input} value={fCat} onChange={(e) => setFCat(e.target.value)}><option value="">All categories</option>{[...new Set(rows.map((r) => r.category))].map((c) => <option key={c}>{c}</option>)}</select>
                <button className="text-sm text-gray-500 px-2" onClick={() => { setFType(''); setFCat(''); setFDate(''); setQ('') }}>Clear</button></div>}
            </div>
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead className="text-left text-gray-500"><tr>{['', 'Transaction', 'Category', 'Paid By', 'Created By', 'Total Amount', 'Timestamp (WIB)', 'Action'].map((h) => <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{filtered.map((r) => (
                <tr key={r.id} className="border-t border-[#E5E7EB] align-top">
                  <td className="px-4 py-3"><input type="checkbox" checked={!!sel[r.id]} onChange={() => setSel({ ...sel, [r.id]: !sel[r.id] })} /></td>
                  <td className="px-4 py-3"><div className="font-medium">{r.title}</div>
                    {r.splits.length > 0 && <div className="text-xs text-gray-500 mt-0.5">{(open[r.id] ? r.splits : r.splits.slice(0, 2)).map((s) => `${s.name} ${rp(s.amount)}`).join(' · ')}{!open[r.id] && r.splits.length > 2 && ` +${r.splits.length - 2}`}</div>}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-blue-50 text-blue-700 px-2.5 py-1 text-xs whitespace-nowrap">{r.category}</span></td>
                  <td className="px-4 py-3">{r.paid_by}</td><td className="px-4 py-3">{r.created_by}</td>
                  <td className={`px-4 py-3 font-medium whitespace-nowrap ${r.type === 'income' ? 'text-blue-600' : 'text-amber-600'}`}>{r.type === 'income' ? '+' : '-'}{rp(r.amount)}</td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{ts(r.created_at)}</td>
                  <td className="px-4 py-3"><div className="flex gap-2 text-gray-500">
                    <button title="Edit" onClick={() => setModal(r)}><Pencil size={15} /></button>
                    <button title="Delete" onClick={() => remove(r.id)}><Trash2 size={15} /></button>
                    <button title="View details" onClick={() => setOpen({ ...open, [r.id]: !open[r.id] })}><Eye size={15} /></button></div></td>
                </tr>))}
                {!filtered.length && <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-400">No transactions match. Adjust the filters or add a new one.</td></tr>}
              </tbody></table></div>
          </section>
        )}

        {page === 'Members / Payers' && (
          <section className={`${card} p-5`}><h3 className="font-medium mb-3">Who paid and who owes (expenses)</h3>
            <table className="w-full text-sm"><thead className="text-left text-gray-500"><tr><th className="py-2">Person</th><th>Paid</th><th>Share</th><th>Net</th></tr></thead>
              <tbody>{members.map(([n, m]) => <tr key={n} className="border-t border-[#E5E7EB]"><td className="py-2">{n}</td><td>{rp(m.paid)}</td><td>{rp(m.owes)}</td><td className={m.paid - m.owes >= 0 ? 'text-blue-600' : 'text-amber-600'}>{rp(m.paid - m.owes)}</td></tr>)}</tbody></table>
            {!members.length && <p className="text-sm text-gray-400">No data yet.</p>}</section>
        )}
        {page === 'Settings' && <section className={`${card} p-5 text-sm space-y-1`}><p>Currency: Indonesian Rupiah (IDR), dot thousand separators</p><p>Timezone: Asia/Jakarta (WIB, UTC+7), fixed for every device</p><p>Storage: Supabase PostgreSQL with realtime sync</p></section>}
      </main>

      {modal && <TxModal init={modal} onClose={() => setModal(null)} onError={setErr} />}
    </div>
  )
}

function TxModal({ init, onClose, onError }) {
  const edit = !!init.id
  const known = !init.category || CATS.includes(init.category)
  const [type, setType] = useState(init.type || 'expense')
  const [title, setTitle] = useState(init.title || '')
  const [cat, setCat] = useState(known ? init.category || CATS[0] : 'Lainnya')
  const [custom, setCustom] = useState(known ? '' : init.category)
  const [paidBy, setPaidBy] = useState(init.paid_by || '')
  const [createdBy, setCreatedBy] = useState(init.created_by || localStorage.getItem('createdBy') || '')
  const [amount, setAmount] = useState(init.amount ? String(init.amount) : '')
  const [splits, setSplits] = useState((init.splits || []).map((s) => ({ name: s.name, amount: String(s.amount) })))
  const [busy, setBusy] = useState(false)

  const total = parseInt(amount || '0', 10)
  const alloc = splits.reduce((a, s) => a + (parseInt(s.amount || '0', 10) || 0), 0)
  const hasSplit = splits.length > 0
  const balanced = !hasSplit || alloc === total
  const finalCat = type === 'income' ? 'Pemasukan' : cat === 'Lainnya' ? custom.trim() : cat
  const valid = title.trim() && paidBy.trim() && createdBy.trim() && total > 0 && finalCat && balanced && splits.every((s) => s.name.trim())
  const setS = (i, k, v) => setSplits(splits.map((s, j) => (j === i ? { ...s, [k]: v } : s)))

  const save = async () => {
    setBusy(true)
    const payload = { type, title: title.trim(), category: finalCat, amount: total, paid_by: paidBy.trim(), created_by: createdBy.trim(),
      splits: splits.map((s) => ({ name: s.name.trim(), amount: parseInt(s.amount, 10) })) }
    localStorage.setItem('createdBy', payload.created_by)
    const { error } = edit ? await sb.from('transactions').update(payload).eq('id', init.id) : await sb.from('transactions').insert(payload)
    setBusy(false)
    if (error) onError(error.message); else onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-xl w-full max-w-lg p-6 space-y-4">
        <div className="flex justify-between"><h2 className="font-semibold text-lg">{edit ? 'Edit Transaction' : 'Add Transaction'}</h2><button onClick={onClose}><X size={18} /></button></div>
        <div className="grid grid-cols-2 gap-2">{['expense', 'income'].map((t) => (
          <label key={t} className={`text-center rounded-lg border py-2 text-sm cursor-pointer capitalize ${type === t ? 'text-white border-transparent' : 'border-[#E5E7EB]'}`} style={type === t ? { background: BLUE } : {}}>
            <input type="radio" className="hidden" checked={type === t} onChange={() => setType(t)} />{t}</label>))}</div>
        <input className={input} placeholder="Title / description" value={title} onChange={(e) => setTitle(e.target.value)} />
        {type === 'expense' && <select className={input} value={cat} onChange={(e) => setCat(e.target.value)}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>}
        {type === 'expense' && cat === 'Lainnya' && <input className={input} placeholder="Custom category name" value={custom} onChange={(e) => setCustom(e.target.value)} />}
        <div className="grid grid-cols-2 gap-2"><input className={input} placeholder="Paid by" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} /><input className={input} placeholder="Created by" value={createdBy} onChange={(e) => setCreatedBy(e.target.value)} /></div>
        <input className={input} inputMode="numeric" placeholder="Total amount (e.g. 20000)" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
        {!hasSplit && <button type="button" className="text-sm font-medium" style={{ color: BLUE }} onClick={() => setSplits([{ name: '', amount: '' }])}>+ Add Detail</button>}
        {hasSplit && <div className="space-y-2">
          {splits.map((s, i) => (
            <div key={i} className="flex gap-2"><input className={input} placeholder="Person name" value={s.name} onChange={(e) => setS(i, 'name', e.target.value)} />
              <input className={input} inputMode="numeric" placeholder="Split amount" value={s.amount} onChange={(e) => setS(i, 'amount', e.target.value.replace(/\D/g, ''))} />
              <button onClick={() => setSplits(splits.filter((_, j) => j !== i))}><X size={16} /></button></div>))}
          <button className="text-sm font-medium" style={{ color: BLUE }} onClick={() => setSplits([...splits, { name: '', amount: '' }])}>+ Add Person</button>
          <p className={`text-sm ${balanced ? 'text-green-600' : 'text-red-600'}`}>Allocated: {rp(alloc)} / {rp(total)} - {balanced ? 'Balanced' : alloc > total ? `Over by ${rp(alloc - total)}` : `${rp(total - alloc)} left`}</p></div>}
        {!edit && <p className="text-xs text-gray-400">Date and time (WIB) are recorded automatically when you save.</p>}
        <button disabled={!valid || busy} onClick={save} className={`${btn} w-full justify-center text-white disabled:opacity-40`} style={{ background: BLUE }}>{busy ? 'Saving…' : 'Save transaction'}</button>
      </div>
    </div>
  )
}
