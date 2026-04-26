import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer,
  ScatterChart, Scatter, ZAxis,
  ReferenceArea, ReferenceLine,
} from 'recharts'

const ESP32_URL        = '/api/data'
const MAX_HISTORY      = 50
const FETCH_INTERVAL   = 1000

// ── AQI band info ────────────────────────────────────────────────────────────
function getAqiInfo(aqi) {
  if (aqi <= 50)  return { label: 'Good',           color: '#22c55e', bg: 'bg-green-900/40',  border: 'border-green-500/50',  text: 'text-green-400'  }
  if (aqi <= 100) return { label: 'Moderate',        color: '#eab308', bg: 'bg-yellow-900/40', border: 'border-yellow-500/50', text: 'text-yellow-400' }
  if (aqi <= 150) return { label: 'Unhealthy (S)',   color: '#f97316', bg: 'bg-orange-900/40', border: 'border-orange-500/50', text: 'text-orange-400' }
  if (aqi <= 200) return { label: 'Unhealthy',       color: '#ef4444', bg: 'bg-red-900/40',    border: 'border-red-500/50',   text: 'text-red-400'    }
  if (aqi <= 300) return { label: 'Very Unhealthy',  color: '#a855f7', bg: 'bg-purple-900/40', border: 'border-purple-500/50',text: 'text-purple-400' }
  return           { label: 'Hazardous',             color: '#dc2626', bg: 'bg-red-950/60',    border: 'border-red-800/50',   text: 'text-red-300'    }
}

// ── Inversion detection ──────────────────────────────────────────────────────
function detectInversions(history, minReadings = 4, minTempGain = 0.5) {
  if (history.length < 2) return []
  const sorted = history.slice().sort((a, b) => a.alt - b.alt)
  const grads = []
  for (let i = 1; i < sorted.length; i++) {
    const dAlt  = sorted[i].alt  - sorted[i - 1].alt
    const dTemp = sorted[i].temp - sorted[i - 1].temp
    if (dAlt < 0.5) continue
    grads.push({ altLo: sorted[i-1].alt, altHi: sorted[i].alt, dTdA: dTemp / dAlt })
  }
  const result = []
  let run = null, gain = 0, cnt = 0
  for (const g of grads) {
    if (g.dTdA > 0) {
      if (!run) run = g
      gain += g.dTdA * (g.altHi - g.altLo)
      cnt  += 1
    } else {
      if (run && cnt >= minReadings && gain >= minTempGain)
        result.push({ altLo: run.altLo, altHi: g.altLo, tempGain: gain, readingCount: cnt })
      run = null; gain = 0; cnt = 0
    }
  }
  if (run && cnt >= minReadings && gain >= minTempGain)
    result.push({ altLo: run.altLo, altHi: grads[grads.length - 1].altHi, tempGain: gain, readingCount: cnt })
  return result
}

// Translate altitude band → packet number range for time-series ReferenceArea
function altRangeToPacketRange(history, altLo, altHi) {
  const pts = history.filter(h => h.alt >= altLo && h.alt <= altHi)
  if (!pts.length) return null
  return { pktLo: Math.min(...pts.map(h => h.pkt)), pktHi: Math.max(...pts.map(h => h.pkt)) }
}

// ── Demo data (physically realistic balloon ascent) ───────────────────────────
let _demoPkt = 1, _demoAlt = 15

function resetDemoState() { _demoPkt = 1; _demoAlt = 15 }

function nextDemoFrame() {
  _demoAlt = Math.min(450, _demoAlt + 3 + Math.random() * 5)
  const alt  = _demoAlt
  const pkt  = _demoPkt++
  const inv  = alt > 80 && alt < 180
  const temp = 29 - alt * 0.0065
             + (inv ? 0.6 * (alt - 80) / 100 : 0)
             + (Math.random() - 0.5) * 0.3
  const pres  = 1013.25 * Math.pow(1 - alt / 44330, 5.255)
  const pitch = 8 * Math.sin(pkt / 12) + (Math.random() - 0.5) * 3
  const roll  = 6 * Math.cos(pkt / 9)  + (Math.random() - 0.5) * 2
  const aqi   = Math.round(Math.max(20, 180 - alt * 0.3 + (inv ? 60 : 0) + (Math.random() - 0.5) * 20))
  return { team: 'EEHOO', pkt, temp, pres, alt, pitch, roll, aqi }
}

// ── Generic arc gauge ────────────────────────────────────────────────────────
function Gauge({ value, min, max, unit, color }) {
  const pct = Math.min(Math.max((value - min) / (max - min), 0), 1)
  const SA = 220, SW = 280, r = 52, cx = 70, cy = 72
  const angle = SA - pct * SW

  function pxy(deg, rad) {
    const a = (deg * Math.PI) / 180
    return { x: cx + rad * Math.cos(a), y: cy - rad * Math.sin(a) }
  }
  function arc(s, e, rad) {
    const sp = pxy(s, rad), ep = pxy(e, rad)
    const lg = Math.abs(s - e) > 180 ? 1 : 0
    const sw = s > e ? 1 : 0
    return `M ${sp.x} ${sp.y} A ${rad} ${rad} 0 ${lg} ${sw} ${ep.x} ${ep.y}`
  }
  const nd = pxy(angle, r - 12)
  return (
    <svg viewBox="0 0 140 96" className="w-full max-w-[190px]">
      <path d={arc(SA, SA - SW, r)} fill="none" stroke="#1e293b" strokeWidth="10" strokeLinecap="round" />
      <path d={arc(SA, SA - pct * SW, r)} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" style={{ transition: 'all 0.6s ease' }} />
      <line x1={cx} y1={cy} x2={nd.x} y2={nd.y} stroke={color} strokeWidth="2.5" strokeLinecap="round" style={{ transition: 'all 0.6s ease' }} />
      <circle cx={cx} cy={cy} r="4.5" fill={color} />
      <text x={cx} y={cy + 20} textAnchor="middle" fill="#f1f5f9" fontSize="17" fontWeight="700">
        {typeof value === 'number' ? value.toFixed(1) : '--'}
      </text>
      <text x={cx} y={cy + 31} textAnchor="middle" fill="#94a3b8" fontSize="9">{unit}</text>
    </svg>
  )
}

// ── AQI gauge (colour-banded, 0–500) ─────────────────────────────────────────
const AQI_BANDS = [
  { lo: 0,   hi: 50,  color: '#22c55e' },
  { lo: 50,  hi: 100, color: '#eab308' },
  { lo: 100, hi: 150, color: '#f97316' },
  { lo: 150, hi: 200, color: '#ef4444' },
  { lo: 200, hi: 300, color: '#a855f7' },
  { lo: 300, hi: 500, color: '#dc2626' },
]

function AqiGauge({ value }) {
  const info = getAqiInfo(value ?? 0)
  const pct  = Math.min(Math.max((value ?? 0) / 500, 0), 1)
  const SA = 220, SW = 280, r = 52, cx = 70, cy = 72
  const angle = SA - pct * SW

  function pxy(deg, rad) {
    const a = (deg * Math.PI) / 180
    return { x: cx + rad * Math.cos(a), y: cy - rad * Math.sin(a) }
  }
  function arc(s, e, rad) {
    const sp = pxy(s, rad), ep = pxy(e, rad)
    const lg = Math.abs(s - e) > 180 ? 1 : 0
    const sw = s > e ? 1 : 0
    return `M ${sp.x} ${sp.y} A ${rad} ${rad} 0 ${lg} ${sw} ${ep.x} ${ep.y}`
  }
  const nd = pxy(angle, r - 12)
  return (
    <svg viewBox="0 0 140 96" className="w-full max-w-[190px]">
      <path d={arc(SA, SA - SW, r)} fill="none" stroke="#1e293b" strokeWidth="10" strokeLinecap="butt" />
      {AQI_BANDS.map((b, i) => (
        <path key={i}
          d={arc(SA - (b.lo / 500) * SW, SA - (b.hi / 500) * SW, r)}
          fill="none" stroke={b.color} strokeWidth="10" strokeLinecap="butt" opacity="0.25" />
      ))}
      <path d={arc(SA, SA - pct * SW, r)} fill="none" stroke={info.color} strokeWidth="10" strokeLinecap="round" style={{ transition: 'all 0.6s ease' }} />
      <line x1={cx} y1={cy} x2={nd.x} y2={nd.y} stroke={info.color} strokeWidth="2.5" strokeLinecap="round" style={{ transition: 'all 0.6s ease' }} />
      <circle cx={cx} cy={cy} r="4.5" fill={info.color} />
      <text x={cx} y={cy + 18} textAnchor="middle" fill="#f1f5f9" fontSize="17" fontWeight="700">
        {typeof value === 'number' ? value : '--'}
      </text>
      <text x={cx} y={cy + 29} textAnchor="middle" fill={info.color} fontSize="8" fontWeight="600">
        {info.label.toUpperCase()}
      </text>
    </svg>
  )
}

// ── Thin bar meter ────────────────────────────────────────────────────────────
function BarMeter({ value, min, max, color }) {
  const pct = Math.min(Math.max((value - min) / (max - min), 0), 1) * 100
  return (
    <div className="h-1.5 w-full rounded-full bg-slate-700/50 overflow-hidden mt-auto">
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

// ── Orientation widget — animated 3D can ──────────────────────────────────────
function OrientationWidget({ pitch, roll }) {
  const cp = Math.max(-45, Math.min(45, pitch ?? 0))
  const cr = Math.max(-45, Math.min(45, roll  ?? 0))
  const rollPx  = Math.round((cr / 45) * 26)
  const pitchPx = Math.round((cp / 45) * 18)

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      {/* 3D tilting can */}
      <div style={{ perspective: '260px' }}>
        <div style={{ transform: `rotateX(${-cp}deg) rotateZ(${-cr}deg)`, transition: 'transform 0.45s ease' }}>
          <svg viewBox="0 0 80 148" width="68" height="122">
            <defs>
              <linearGradient id="canBody" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%"   stopColor="#0f2744" />
                <stop offset="30%"  stopColor="#1d4ed8" stopOpacity="0.9" />
                <stop offset="62%"  stopColor="#1e3a8a" />
                <stop offset="100%" stopColor="#0c1a2e" />
              </linearGradient>
              <linearGradient id="canLid" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%"  stopColor="#334155" />
                <stop offset="50%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#1e293b" />
              </linearGradient>
            </defs>
            {/* Fins */}
            <polygon points="5,112 -5,136 5,128" fill="#1e3a8a" opacity="0.8" />
            <polygon points="75,112 85,136 75,128" fill="#1e3a8a" opacity="0.8" />
            {/* Body */}
            <rect x="5" y="20" width="70" height="108" rx="2" fill="url(#canBody)" />
            {/* Highlight stripe */}
            <rect x="5" y="20" width="12" height="108" rx="2" fill="white" fillOpacity="0.04" />
            {/* Mid band */}
            <rect x="5" y="62" width="70" height="16" fill="#3b82f6" fillOpacity="0.1" />
            <line x1="5" y1="62" x2="75" y2="62" stroke="#3b82f6" strokeWidth="0.5" strokeOpacity="0.4" />
            <line x1="5" y1="78" x2="75" y2="78" stroke="#3b82f6" strokeWidth="0.5" strokeOpacity="0.4" />
            {/* Bottom ellipse */}
            <ellipse cx="40" cy="128" rx="35" ry="9" fill="#0c1a2e" />
            <ellipse cx="40" cy="128" rx="35" ry="9" fill="none" stroke="#1e3a8a" strokeWidth="1" />
            {/* Top ellipse */}
            <ellipse cx="40" cy="20" rx="35" ry="10" fill="url(#canLid)" />
            <ellipse cx="40" cy="20" rx="35" ry="10" fill="none" stroke="#475569" strokeWidth="1" />
            {/* Antenna */}
            <line x1="40" y1="10" x2="40" y2="3" stroke="#94a3b8" strokeWidth="1.5" />
            <circle cx="40" cy="10" r="3" fill="#64748b" />
            <circle cx="40" cy="2"  r="1.5" fill="#94a3b8" />
          </svg>
        </div>
      </div>

      {/* Numeric readouts */}
      <div className="flex gap-5 text-center">
        <div>
          <p className="text-[9px] text-slate-500 uppercase tracking-widest">Pitch</p>
          <p className="text-sm font-bold font-mono text-indigo-300 leading-none mt-0.5">
            {pitch != null ? `${pitch >= 0 ? '▲' : '▼'} ${Math.abs(pitch).toFixed(1)}°` : '--'}
          </p>
        </div>
        <div>
          <p className="text-[9px] text-slate-500 uppercase tracking-widest">Roll</p>
          <p className="text-sm font-bold font-mono text-violet-300 leading-none mt-0.5">
            {roll != null ? `${roll >= 0 ? '►' : '◄'} ${Math.abs(roll).toFixed(1)}°` : '--'}
          </p>
        </div>
      </div>

      {/* Spirit level */}
      <div className="relative w-14 h-14 rounded-full border border-slate-600/50 bg-slate-900/60 flex items-center justify-center">
        <div className="absolute w-full h-px bg-slate-700/60" />
        <div className="absolute h-full w-px bg-slate-700/60" />
        <div
          className="w-4 h-4 rounded-full border-2 border-indigo-400 bg-indigo-500/30 absolute"
          style={{ transform: `translate(${rollPx}px, ${pitchPx}px)`, transition: 'transform 0.45s ease' }}
        />
      </div>
    </div>
  )
}

// ── Inversion badge ───────────────────────────────────────────────────────────
function InversionBadge({ inversions }) {
  if (!inversions.length) return null
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-amber-500/40 bg-amber-950/40 text-amber-300 text-xs font-semibold">
      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
      Inversion · {inversions.length} layer{inversions.length > 1 ? 's' : ''}
    </div>
  )
}

// ── Vertical AQI profile chart ────────────────────────────────────────────────
function ProfileTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-xl p-3 text-xs shadow-2xl">
      <p className="text-slate-400 mb-1">Alt  <strong className="text-white">{d.alt?.toFixed(1)} m</strong></p>
      <p className="text-slate-400 mb-1">AQI  <strong style={{ color: getAqiInfo(d.aqi).color }}>{d.aqi}</strong></p>
      <p className="text-slate-400">Temp <strong className="text-orange-300">{d.temp?.toFixed(1)} °C</strong></p>
    </div>
  )
}

function VerticalAqiProfile({ history, inversions }) {
  const maxAlt = Math.max(...history.map(h => h.alt), 100)

  if (history.length < 3) {
    return (
      <div className="flex items-center justify-center" style={{ height: 300 }}>
        <p className="text-slate-500 text-sm">Waiting for altitude data...</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <ScatterChart margin={{ top: 8, right: 20, bottom: 28, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" />
        <XAxis
          dataKey="aqi"
          type="number"
          domain={[0, 500]}
          tick={{ fill: '#475569', fontSize: 10 }}
          tickLine={false}
          axisLine={{ stroke: '#1e2a3a' }}
          label={{ value: 'AQI →', position: 'insideBottomRight', offset: -2, fill: '#475569', fontSize: 10 }}
        />
        <YAxis
          dataKey="alt"
          type="number"
          domain={[0, Math.ceil(maxAlt / 50) * 50 + 50]}
          tick={{ fill: '#475569', fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          width={46}
          label={{ value: 'Alt (m) ↑', angle: -90, position: 'insideLeft', fill: '#475569', fontSize: 10, offset: 12 }}
        />
        <ZAxis range={[28, 28]} />
        <Tooltip content={<ProfileTooltip />} />

        {/* AQI threshold markers */}
        <ReferenceLine x={100} stroke="#334155" strokeDasharray="4 3" strokeWidth={1} />
        <ReferenceLine x={200} stroke="#334155" strokeDasharray="4 3" strokeWidth={1} />

        {/* Inversion bands */}
        {inversions.map((inv, i) => (
          <ReferenceArea key={i}
            y1={inv.altLo} y2={inv.altHi} x1={0} x2={500}
            fill="#f59e0b" fillOpacity={0.12}
            stroke="#f59e0b" strokeOpacity={0.35} strokeWidth={1} />
        ))}

        {/* Scatter with connecting line */}
        <Scatter
          data={history}
          line={{ stroke: '#475569', strokeWidth: 1, strokeOpacity: 0.35 }}
          lineType="joint"
          shape={(props) => {
            const { cx, cy, payload } = props
            const color = getAqiInfo(payload.aqi).color
            return <circle cx={cx} cy={cy} r={4} fill={color} fillOpacity={0.85} stroke="none" />
          }}
        />
      </ScatterChart>
    </ResponsiveContainer>
  )
}

// ── Chart tooltip (time-series) ───────────────────────────────────────────────
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-xl p-3 text-xs shadow-2xl">
      <p className="text-slate-400 mb-1.5 font-mono">Pkt #{label}</p>
      {payload.map(p => (
        <p key={p.dataKey} style={{ color: p.color }} className="mb-0.5">
          {p.name}: <strong>{Number(p.value).toFixed(2)}</strong>
        </p>
      ))}
    </div>
  )
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [latest,    setLatest]    = useState(null)
  const [history,   setHistory]   = useState([])
  const [connected, setConnected] = useState(false)
  const [rxCount,   setRxCount]   = useState(0)
  const [demoMode,  setDemoMode]  = useState(false)
  const sessionData  = useRef([])
  const demoModeRef  = useRef(false)

  useEffect(() => { demoModeRef.current = demoMode }, [demoMode])

  const inversions = useMemo(() => detectInversions(history), [history])

  const ingestFrame = useCallback((json, isDemo = false) => {
    setConnected(!isDemo)
    setLatest(json)
    setRxCount(c => c + 1)
    const entry = {
      pkt:   json.pkt,
      temp:  json.temp,
      pres:  json.pres,
      alt:   json.alt,
      pitch: json.pitch ?? 0,
      roll:  json.roll  ?? 0,
      aqi:   json.aqi,
      ts:    new Date().toISOString(),
    }
    sessionData.current = [...sessionData.current, entry]
    setHistory(prev => {
      const next = [...prev, entry]
      return next.length > MAX_HISTORY ? next.slice(-MAX_HISTORY) : next
    })
  }, [])

  const fetchData = useCallback(async () => {
    if (demoModeRef.current) { ingestFrame(nextDemoFrame(), true); return }
    try {
      const res = await fetch(ESP32_URL, { signal: AbortSignal.timeout(900) })
      if (!res.ok) throw new Error()
      ingestFrame(await res.json(), false)
    } catch {
      setConnected(false)
    }
  }, [ingestFrame])

  useEffect(() => {
    fetchData()
    const id = setInterval(fetchData, FETCH_INTERVAL)
    return () => clearInterval(id)
  }, [fetchData])

  function toggleDemo() {
    setHistory([])
    sessionData.current = []
    setRxCount(0)
    setLatest(null)
    resetDemoState()
    setDemoMode(d => !d)
  }

  function exportCSV() {
    if (!sessionData.current.length) return
    const headers = ['timestamp','pkt','temp_C','pressure_hPa','altitude_m','pitch_deg','roll_deg','aqi']
    const rows = sessionData.current.map(d =>
      [d.ts, d.pkt, d.temp, d.pres, d.alt, d.pitch, d.roll, d.aqi].join(',')
    )
    const csv  = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url
    a.download = `vayu_eehoo_${new Date().toISOString().slice(0,19).replace(/:/g,'-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const aqiInfo = latest ? getAqiInfo(latest.aqi) : null

  return (
    <div className="min-h-screen bg-[#07080f] text-slate-100 p-4 lg:p-6 font-sans">

      {/* ── Header ── */}
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-xl select-none">🛰️</div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight leading-none">VayuMitra Ground Station</h1>
            <p className="text-xs text-slate-500 mt-0.5">Team EEHOO · KLEIT CanSAT 2026</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={toggleDemo}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all active:scale-95 ${
              demoMode ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30'
                       : 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:text-slate-300'}`}>
            {demoMode ? '⏹ Stop Demo' : '▶ Demo Mode'}
          </button>
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium ${
            demoMode    ? 'bg-amber-950/40 border-amber-600/40 text-amber-400'
            : connected ? 'bg-green-950/50 border-green-600/40 text-green-400'
                        : 'bg-red-950/50   border-red-600/40   text-red-400'}`}>
            <span className={`w-2 h-2 rounded-full ${
              demoMode    ? 'bg-amber-400 animate-pulse'
              : connected ? 'bg-green-400 animate-pulse'
                          : 'bg-red-500'}`} />
            {demoMode ? 'Demo' : connected ? 'Connected' : 'Disconnected'}
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-700/50 bg-slate-800/50 text-xs">
            <span className="text-slate-400">PKT</span>
            <span className="font-mono font-bold text-white">{latest?.pkt ?? '—'}</span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400">{rxCount} rx</span>
          </div>
          <button onClick={exportCSV} disabled={!sessionData.current.length}
            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 hover:bg-indigo-600/40 active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed">
            ↓ Export CSV
          </button>
        </div>
      </header>

      {demoMode && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-2 mb-4 flex items-center gap-2">
          <span className="text-amber-400 text-sm">⚠</span>
          <p className="text-xs text-amber-300/80">
            Demo mode — simulated balloon ascent with inversion layer at 80–180 m altitude.
            Click <strong>Stop Demo</strong> to connect to ESP32.
          </p>
        </div>
      )}

      {/* ── Row 1: Gauges ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">

        {/* Temperature */}
        <div className="rounded-2xl border border-slate-700/40 bg-slate-800/40 p-4 flex flex-col items-center gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Temperature</span>
          <Gauge value={latest?.temp ?? 0} min={-10} max={60} unit="°C" color="#f97316" />
          <span className="text-[10px] text-slate-600">-10 – 60 °C</span>
        </div>

        {/* Orientation */}
        <div className="rounded-2xl border border-slate-700/40 bg-slate-800/40 p-4 flex flex-col items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Orientation · MPU-6050</span>
          <OrientationWidget pitch={latest?.pitch ?? 0} roll={latest?.roll ?? 0} />
        </div>

        {/* AQI Gauge */}
        <div className={`rounded-2xl border p-4 flex flex-col items-center gap-1 transition-all duration-700 ${
          aqiInfo ? `${aqiInfo.border} ${aqiInfo.bg}` : 'border-slate-700/40 bg-slate-800/40'}`}>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Air Quality · MQ-135</span>
          <AqiGauge value={latest?.aqi ?? 0} />
          <div className="flex gap-0.5 w-full px-2 mt-0.5">
            {AQI_BANDS.map((b, i) => {
              const active = latest && latest.aqi > b.lo && latest.aqi <= b.hi
              return <div key={i} className="flex-1 h-1.5 rounded-full transition-all duration-500"
                style={{ background: b.color, opacity: active ? 1 : 0.18 }} />
            })}
          </div>
          <span className="text-[10px] text-slate-600">0 – 500+ AQI</span>
        </div>

        {/* Pressure + Altitude */}
        <div className="rounded-2xl border border-slate-700/40 bg-slate-800/40 p-4 flex flex-col gap-3">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Pressure</span>
            <div className="flex items-end gap-1 mt-1">
              <span className="text-2xl font-bold text-white font-mono tabular-nums">{latest ? latest.pres.toFixed(1) : '--'}</span>
              <span className="text-xs text-slate-400 mb-0.5">hPa</span>
            </div>
            <BarMeter value={latest?.pres ?? 980} min={900} max={1100} color="#a78bfa" />
          </div>
          <div className="border-t border-slate-700/40" />
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Altitude · BMP280</span>
            <div className="flex items-end gap-1 mt-1">
              <span className="text-2xl font-bold text-white font-mono tabular-nums">{latest ? latest.alt.toFixed(1) : '--'}</span>
              <span className="text-xs text-slate-400 mb-0.5">m</span>
            </div>
            <BarMeter value={latest?.alt ?? 0} min={0} max={500} color="#818cf8" />
          </div>
        </div>
      </div>

      {/* ── Row 2: AQI strip + Inversion Badge ── */}
      {aqiInfo && latest && (
        <div className={`rounded-2xl border ${aqiInfo.border} ${aqiInfo.bg} px-5 py-3 mb-3 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-3">
            <span className="text-3xl select-none">
              {latest.aqi <= 50 ? '😊' : latest.aqi <= 100 ? '😐' : latest.aqi <= 150 ? '😷' : latest.aqi <= 200 ? '🤧' : '☠️'}
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">AQI Reading</p>
              <p className={`text-2xl font-bold ${aqiInfo.text} leading-none`}>
                {latest.aqi} <span className="text-sm font-normal text-slate-400">AQI</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap justify-end">
            <InversionBadge inversions={inversions} />
            <div className="text-right">
              <span className={`text-base font-bold ${aqiInfo.text}`}>{aqiInfo.label}</span>
              <p className="text-[10px] text-slate-500 mt-0.5">0–50 Good · 51–100 Moderate · 101–150 Sensitive · 151+ Unhealthy</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Row 3: Vertical profile + Inversion summary ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 mb-3">

        {/* Vertical AQI profile */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-700/40 bg-slate-800/40 p-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Vertical AQI Profile</h2>
              <p className="text-[10px] text-slate-500">altitude cross-section · each dot = 1 reading · colour = AQI band</p>
            </div>
            <span className="text-[10px] font-mono text-slate-500">{history.length} pts</span>
          </div>
          <VerticalAqiProfile history={history} inversions={inversions} />
        </div>

        {/* Inversion summary */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-700/40 bg-slate-800/40 p-4">
          <h2 className="text-sm font-semibold text-white mb-0.5">Inversion Layers</h2>
          <p className="text-[10px] text-slate-500 mb-3">detected where temp rises with altitude (dT/dAlt &gt; 0)</p>

          {inversions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-36 gap-2">
              <span className="text-3xl">✅</span>
              <p className="text-xs text-slate-500 text-center">No inversion detected<br /><span className="text-slate-600">Normal lapse rate</span></p>
            </div>
          ) : (
            <div className="flex flex-col gap-2 overflow-y-auto max-h-72">
              {inversions.map((inv, i) => (
                <div key={i} className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-amber-300">Layer {i + 1}</span>
                    <span className="text-[10px] font-mono text-amber-500">{inv.readingCount} readings</span>
                  </div>
                  <p className="text-xs text-slate-300 mb-0.5">
                    <span className="text-slate-500">Altitude: </span>
                    <strong className="font-mono">{inv.altLo.toFixed(0)}–{inv.altHi.toFixed(0)} m</strong>
                  </p>
                  <p className="text-xs text-slate-300 mb-2">
                    <span className="text-slate-500">Temp gain: </span>
                    <strong className="text-amber-300">+{inv.tempGain.toFixed(2)} °C</strong>
                  </p>
                  <div className="h-1 w-full rounded-full bg-amber-900/40 overflow-hidden">
                    <div className="h-full rounded-full bg-amber-400 transition-all"
                      style={{ width: `${Math.min((inv.tempGain / 3) * 100, 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Row 4: Time-series chart ── */}
      <div className="rounded-2xl border border-slate-700/40 bg-slate-800/40 p-4 mb-3">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-white">Altitude vs AQI — Time Series</h2>
          <span className="text-[10px] text-slate-500 font-mono">{history.length}/{MAX_HISTORY} pts</span>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={history} margin={{ top: 4, right: 24, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" vertical={false} />
            <XAxis dataKey="pkt" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={{ stroke: '#1e2a3a' }} />
            <YAxis yAxisId="alt" orientation="left"  tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false} width={40} />
            <YAxis yAxisId="aqi" orientation="right" tick={{ fill: '#475569', fontSize: 10 }} tickLine={false} axisLine={false} width={40} />
            <Tooltip content={<ChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11, color: '#64748b', paddingTop: 10 }} iconType="circle" iconSize={7} />
            {/* Inversion overlays */}
            {inversions.map((inv, i) => {
              const range = altRangeToPacketRange(history, inv.altLo, inv.altHi)
              if (!range) return null
              return <ReferenceArea key={i} yAxisId="alt" x1={range.pktLo} x2={range.pktHi}
                fill="#f59e0b" fillOpacity={0.08} stroke="#f59e0b" strokeOpacity={0.25} strokeWidth={1} />
            })}
            <Line yAxisId="alt" type="monotone" dataKey="alt" name="Altitude (m)" stroke="#818cf8" strokeWidth={2} dot={false} activeDot={{ r: 3, fill: '#818cf8', strokeWidth: 0 }} />
            <Line yAxisId="aqi" type="monotone" dataKey="aqi" name="AQI"          stroke="#fb923c" strokeWidth={2} dot={false} activeDot={{ r: 3, fill: '#fb923c', strokeWidth: 0 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* ── Row 5: Stat strip ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Temperature', value: latest?.temp,  unit: '°C', color: '#f97316' },
          { label: 'Pressure',    value: latest?.pres,  unit: 'hPa',color: '#a78bfa' },
          { label: 'Pitch',       value: latest?.pitch, unit: '°',  color: '#a5b4fc' },
          { label: 'Altitude',    value: latest?.alt,   unit: 'm',  color: '#818cf8' },
        ].map(({ label, value, unit, color }) => (
          <div key={label} className="rounded-xl border border-slate-700/30 bg-slate-800/30 px-4 py-3 flex items-center gap-3">
            <div className="w-2 h-8 rounded-full shrink-0" style={{ background: color + '66' }} />
            <div>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</p>
              <p className="text-lg font-bold text-white font-mono tabular-nums leading-none mt-0.5">
                {typeof value === 'number' ? value.toFixed(1) : '--'}
                <span className="text-xs font-normal text-slate-400 ml-1">{unit}</span>
              </p>
            </div>
          </div>
        ))}
      </div>

      <footer className="mt-5 text-center text-[10px] text-slate-700 pb-2">
        VayuMitra · Team EEHOO · KLEIT CanSAT 2026 · {demoMode ? 'demo mode' : 'polling 192.168.4.1/data every 1 s'}
      </footer>
    </div>
  )
}
