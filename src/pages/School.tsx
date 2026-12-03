import { useState } from 'react'
import { Icon } from '../icons'
import { DAY_NAMES, t, useLang } from '../i18n'
import { addMandatorySubjects, dayPeriods, periodTime, SCHOOL_TYPES, type Period, type SchoolType } from '../model'
import { setDayPeriods, setDayTime, setDayTimes, setTimeShape, update, useProject } from '../store'
import { AvailabilityEditor, PageTitle, toast } from '../ui'

const pad = (n: number) => String(n).padStart(2, '0')
const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0) }
const fmt = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`

function setSchoolType(type: SchoolType) {
  let added = 0
  update(d => { d.schoolType = type; added = addMandatorySubjects(d, type) })
  if (added) toast(t('{n} mandatory subjects added to Subjects', { n: added }))
}

export function SchoolPage() {
  const p = useProject()
  const lang = useLang()
  const [gen, setGen] = useState({ start: '08:30', len: 40, brk: 10, lunchAfter: 5, lunch: 40 })
  // -1 = all days (the shared times); a day index edits that day's own times.
  const [picked, setPicked] = useState(-1)
  const sel = Math.min(picked, p.days.length - 1)
  const all = sel < 0
  const selHours = all ? p.periods.length : dayPeriods(p, sel)

  const setDays = (days: string[]) => setTimeShape(days, p.periods)
  const setPeriods = (periods: Period[]) => setTimeShape(p.days, periods)
  const setTime = (i: number, time: string) =>
    all ? setPeriods(p.periods.map((x, j) => (j === i ? { ...x, time } : x))) : setDayTime(sel, i, time)

  // Builds the shared or the picked day's times from its start; the lesson count stays as it is.
  const generateTimes = () => {
    let m = toMin(gen.start)
    const times = p.periods.map((_, i) => {
      const s = m
      m += gen.len
      const time = `${fmt(s)}-${fmt(m)}`
      m += i + 1 === gen.lunchAfter ? gen.lunch : gen.brk
      return time
    })
    if (all) setPeriods(p.periods.map((per, i) => ({ ...per, time: times[i] })))
    else setDayTimes(sel, times)
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page-head"><PageTitle title={t('School & schedule')} sub={t('Days, lesson hours and times')} /></div>
      <div className="grid2">
        <div className="card pad stack">
          <h3>{t('School')}</h3>
          <label className="field">{t('School name')}
            <input value={p.school.name} onChange={e => update(d => { d.school.name = e.target.value }, 'school.name')} />
          </label>
          <label className="field">{t('School type')}
            <select value={p.schoolType} onChange={e => setSchoolType(e.target.value as SchoolType)}>
              {!p.schoolType && <option value="">{t('Choose…')}</option>}
              {SCHOOL_TYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </label>
          {p.schoolType === 'ilkokul' && (
            <label className="check">
              <input type="checkbox" checked={p.doubleShift} onChange={e => update(d => { d.doubleShift = e.target.checked })} />
              <span>{t('Double-shift schooling (sabahçı / öğlenci duty)')}</span>
            </label>
          )}
          <div className="row">
            <label className="field" style={{ flex: 1 }}>{t('School year')}
              <input value={p.school.year} placeholder="2026-2027" onChange={e => update(d => { d.school.year = e.target.value }, 'school.year')} />
            </label>
            <label className="field" style={{ flex: 1 }}>{t('Principal')}
              <input value={p.school.principal} onChange={e => update(d => { d.school.principal = e.target.value }, 'school.principal')} />
            </label>
            <label className="field" style={{ flex: 1 }}>{t('Vice principal')}
              <input value={p.school.vice} onChange={e => update(d => { d.school.vice = e.target.value }, 'school.vice')} />
            </label>
          </div>
          <h3 style={{ marginTop: 8 }}>{t('Days')}</h3>
          <div className="row">
            {p.days.map((day, i) => (
              <input key={i} value={day} style={{ width: 110 }} onChange={e => { const a = [...p.days]; a[i] = e.target.value; setDays(a) }} />
            ))}
          </div>
          <div className="row">
            <button className="btn small" disabled={p.days.length >= 7} onClick={() => setDays([...p.days, DAY_NAMES[lang][p.days.length] ?? `${t('Day')} ${p.days.length + 1}`])}>+ {t('Add day')}</button>
            <button className="btn small" disabled={p.days.length <= 1} onClick={() => setDays(p.days.slice(0, -1))}><Icon n="minus" /> {t('Remove last day')}</button>
            <button className="btn small ghost" onClick={() => setDays(DAY_NAMES[lang].slice(0, p.days.length))}>{t('Use default day names')}</button>
          </div>
        </div>

        <div className="card pad stack">
          <h3>{t('Periods (lesson hours per day)')}</h3>
          <p className="hint" style={{ margin: 0 }}>{t('Pick a day to give it its own lesson count and times.')}</p>
          <div className="row">
            <button className={`btn small ${all ? '' : 'ghost'}`} onClick={() => setPicked(-1)}>{t('All days')}</button>
            {p.days.map((day, i) => (
              <button key={i} className={`btn small ${i === sel ? '' : 'ghost'}`} onClick={() => setPicked(i)}>{day}</button>
            ))}
          </div>
          {!all && <div className="row" style={{ alignItems: 'end' }}>
            <label className="field">{t('Lesson hours')}
              <input type="number" min={1} max={p.periods.length} value={selHours} style={{ width: 70 }}
                onChange={e => setDayPeriods(sel, Math.min(p.periods.length, Math.max(1, Math.round(+e.target.value) || 1)))} />
            </label>
          </div>}
          <table className="data">
            <thead><tr><th>#</th><th>{t('Label')}</th><th>{t('Time')}</th></tr></thead>
            <tbody>
              {p.periods.map((per, i) => (
                <tr key={i} style={{ opacity: i < selHours ? 1 : 0.45 }}>
                  <td style={{ width: 30 }}>{i + 1}</td>
                  <td><input value={per.label} onChange={e => setPeriods(p.periods.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} /></td>
                  <td><input value={all ? per.time : periodTime(p, sel, i)} placeholder="08:30-09:10" onChange={e => setTime(i, e.target.value)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row">
            <button className="btn small" disabled={p.periods.length >= 16} onClick={() => setPeriods([...p.periods, { label: String(p.periods.length + 1), time: '' }])}>+ {t('Add period')}</button>
            <button className="btn small" disabled={p.periods.length <= 1} onClick={() => setPeriods(p.periods.slice(0, -1))}><Icon n="minus" /> {t('Remove last period')}</button>
            {!all && <button className="btn small ghost" disabled={!p.dayTimes[sel]?.length} onClick={() => setDayTimes(sel, [])}>{t('Use shared times for this day')}</button>}
          </div>
          <details>
            <summary className="hint" style={{ cursor: 'pointer' }}>{t(all ? 'Generate times automatically' : 'Generate times for this day')}</summary>
            <div className="row" style={{ marginTop: 8, alignItems: 'end' }}>
              <label className="field">{t('First lesson starts')}<input value={gen.start} style={{ width: 80 }} onChange={e => setGen({ ...gen, start: e.target.value })} /></label>
              <label className="field">{t('Lesson (min)')}<input type="number" value={gen.len} onChange={e => setGen({ ...gen, len: +e.target.value })} style={{ width: 70 }} /></label>
              <label className="field">{t('Break (min)')}<input type="number" value={gen.brk} onChange={e => setGen({ ...gen, brk: +e.target.value })} style={{ width: 70 }} /></label>
              <label className="field">{t('Lunch after period')}<input type="number" value={gen.lunchAfter} onChange={e => setGen({ ...gen, lunchAfter: +e.target.value })} style={{ width: 70 }} /></label>
              <label className="field">{t('Lunch (min)')}<input type="number" value={gen.lunch} onChange={e => setGen({ ...gen, lunch: +e.target.value })} style={{ width: 70 }} /></label>
              <button className="btn" onClick={generateTimes}>{t('Apply')}</button>
            </div>
          </details>
        </div>
      </div>

      <div className="card pad stack">
        <h3>{t('School-wide availability')}</h3>
        <p className="hint" style={{ margin: 0 }}>{t('Close slots when no lessons may happen at all (e.g. Friday afternoon).')}</p>
        <AvailabilityEditor days={p.days} periods={p.periods} value={p.avail} onChange={g => update(d => { d.avail = g })} />
      </div>

      <div className="card pad stack">
        <h3>{t('Rules')}</h3>
        <label className="check">
          <input type="checkbox" checked={p.strictClasses} onChange={e => update(d => { d.strictClasses = e.target.checked })} />
          <span><b>{t('No blank periods in class schedules (MEB rule)')}</b><br />
            <span className="hint">{t('Every class day starts at the first lesson period and has no empty periods between lessons. The distribution treats any blank period as an error.')}</span></span>
        </label>
        <label className="check">
          <input type="checkbox" checked={p.useRooms} onChange={e => update(d => { d.useRooms = e.target.checked })} />
          <span><b>{t('Use rooms (derslik)')}</b><br />
            <span className="hint">{t('Leave off if every class has its own fixed classroom. Turn on only to share special rooms such as labs or the gym.')}</span></span>
        </label>
      </div>

      <div className="card pad stack">
        <h3>{t('Distribution preferences')}</h3>
        <p className="hint" style={{ margin: 0 }}>{t('Higher numbers mean the generator tries harder to avoid it. Conflicts and availability are always respected.')}</p>
        <div className="row" style={{ alignItems: 'end', gap: 16 }}>
          {([
            ...(p.strictClasses ? [] : [['classGap', 'Gaps in class schedules'] as const]),
            ['teacherGap', 'Gaps in teacher schedules'] as const,
            ...(p.strictClasses ? [] : [['classLateStart', 'Classes starting late'] as const]),
            ['spread', 'Same lesson on consecutive days'] as const,
          ]).map(([k, label]) => (
            <label key={k} className="field">{t(label)}
              <input type="number" min={0} value={p.weights[k]} style={{ width: 110 }} onChange={e => update(d => { d.weights[k] = Math.max(0, +e.target.value || 0) }, 'w.' + k)} />
            </label>
          ))}
        </div>
      </div>
    </div>
  )
}
