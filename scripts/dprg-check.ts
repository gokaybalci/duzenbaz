import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { readDprg } from '../src/dprg'
import { parseCardId, type Project } from '../src/model'

// Real .dprg samples are not in the repo: pass a folder (e.g. a Dağıtmatik install) as the first argument to check them too.
// Without one, only the built-in binary sample below runs.
const dir = process.argv[2]
const load = (f: string) => { const b = readFileSync(join(dir!, f)); return readDprg(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer) }

// Returns how many placed hours sit on a teacher's closed hour: Dağıtmatik keeps a stale solution when conditions change later.
function noClashes(p: Project, f: string) {
  const P = p.periods.length, busy = new Map<string, string>()
  let closed = 0
  for (const [card, pl] of Object.entries(p.placements)) {
    const { lessonId, part } = parseCardId(card), l = p.lessons.find(x => x.id === lessonId)!
    const len = l.split[part]
    assert.ok(pl.day < p.days.length && pl.period + len <= P, `${f}: ${card} fits inside the day`)
    const c = (classId: string, groupId: string | null) => { const g = p.classes.find(x => x.id === classId)!.groups; return groupId ? [`${classId}:${groupId}`] : g.length ? g.map(x => `${classId}:${x.id}`) : [classId] }
    for (let k = 0; k < len; k++) for (const who of [...l.teacherIds, ...l.classes.flatMap(x => c(x.classId, x.groupId))]) {
      const key = `${who}|${pl.day}|${pl.period + k}`
      assert.ok(!busy.has(key), `${f}: ${who} has ${busy.get(key)} and ${card} at the same time`)
      busy.set(key, card)
      const t = p.teachers.find(x => x.id === who)
      if (t?.avail[pl.day * P + pl.period + k] === '0') closed++
    }
  }
  return closed
}

if (dir) assert.ok(existsSync(dir), `${dir} does not exist`)
const files = dir ? readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.dprg')).sort() : []
if (dir) assert.ok(files.length, `no .dprg files in ${dir}`)
for (const f of files) {
  const p = await load(f)
  const blocks = p.lessons.reduce((a, l) => a + l.split.length, 0), hours = p.lessons.reduce((a, l) => a + l.split.reduce((x, y) => x + y, 0), 0)
  assert.ok(p.days.length && p.periods.length && p.avail.length === p.days.length * p.periods.length, `${f}: has a week`)
  if (f.includes('newest')) {
    // + subject Almanca, class 9-A (and its room), lesson Almanca 2+2 for Gökay in 1-2A, not placed
    assert.deepEqual([p.subjects.length, p.teachers.length, p.rooms.length, p.classes.length, p.lessons.length, hours, blocks, Object.keys(p.placements).length],
      [31, 7, 6, 6, 59, 166, 91, 75], `${f}: counts`)
    const l = p.lessons.at(-1)!
    assert.deepEqual([p.subjects.find(s => s.id === l.subjectId)?.name, p.teachers.find(x => x.id === l.teacherIds[0])?.name, p.classes.find(c => c.id === l.classes[0].classId)?.name, l.split],
      ['Almanca', 'Gökay BALCI', '1-2A', [2, 2]])
  } else if (f.startsWith('Bayramoğlu')) {
    assert.deepEqual([p.subjects.length, p.teachers.length, p.rooms.length, p.classes.length, p.lessons.length, hours, blocks, Object.keys(p.placements).length],
      [30, f.includes('new') ? 8 : 7, 5, 5, 58, 162, 89, 75], `${f}: counts`)
    assert.equal(p.school.name, 'BAYRAMOGLU ORTAOKULU')
    assert.equal(p.school.year, '2024-2025')
    assert.deepEqual([p.days.length, p.periods[0].time], [5, '08:30-09:10'])
  }
  if (f.startsWith('Şablonlar')) assert.deepEqual([p.subjects.length, p.classes.length], [27, 15], `${f}: counts`)
  if (f.startsWith('Örnekler')) assert.ok(p.lessons.length && [0, blocks].includes(Object.keys(p.placements).length), `${f}: all blocks placed, or none (unsolved sample)`)
  const closed = noClashes(p, f)
  console.log(`${f}: ${p.subjects.length} subjects, ${p.teachers.length} teachers, ${p.classes.length} classes, ${p.lessons.length} lessons, ${Object.keys(p.placements).length}/${blocks} placed${closed ? `, ${closed} on closed teacher hours` : ''}`)
}

// The binary layout has no committed sample, so build one: a v1 file with 2 days, 1 subject, 1 teacher, 1 class and one placed lesson.
{
  const out: number[] = []
  const u8 = (n: number) => out.push(n)
  const u16 = (n: number) => out.push(n & 255, n >> 8)
  const i32 = (n: number) => out.push(n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24)
  const str = (s: string) => { const b = [...new TextEncoder().encode(s)]; u16(b.length); out.push(...b) }
  const entity = (id: number, name: string, closed: number[]) => { i32(id); str(name); str(name.slice(0, 3)); u8(10); u8(20); u8(30); u16(closed.length); closed.forEach(i32) }
  u16(1); u16(40) // version, lesson minutes
  u8(2)
  for (const [id, name] of [[1, 'Pzt'], [2, 'Sal']] as const) { i32(id); str(name); u8(2); for (let k = 0; k < 2; k++) { i32(id * 10 + k); u8(8 + k); u8(30) } }
  u16(1); entity(1, 'Matematik', [])
  u16(1); entity(2, 'Ayşe Öğretmen', [20]) // closed on Salı period 1
  u16(0) // rooms
  u16(0) // room groups
  u16(1); entity(3, '5-A', []); u16(0); u16(0)
  u8(0); u8(0) // unknown byte, no labels
  u16(0) // no info rows
  u16(1) // one lesson
  i32(1); i32(1); u8(1); i32(2); u8(1); i32(3); u8(0)
  u8(1); i32(100); u8(2); u8(0); u8(0); u8(0); u8(0); u8(0)
  u16(0)
  u16(1); i32(100); i32(11); u8(0) // block 100 at Pzt period 2
  const bin = Uint8Array.from(out)
  const p = await readDprg(bin.buffer)
  assert.deepEqual([p.days, p.periods.map(x => x.time)], [['Pzt', 'Sal'], ['08:30-09:10', '09:30-10:10']], 'binary: week')
  assert.deepEqual([p.subjects[0].name, p.teachers[0].name, p.classes[0].name], ['Matematik', 'Ayşe Öğretmen', '5-A'], 'binary: entities')
  assert.equal(p.teachers[0].avail, '1101', 'binary: closed slot')
  assert.deepEqual(p.lessons.map(l => l.split), [[2]], 'binary: lesson')
  assert.deepEqual(Object.values(p.placements), [{ day: 0, period: 1, locked: false }], 'binary: placement')
}

console.log('dprg-check ok')
