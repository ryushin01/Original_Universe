// 우주 모드의 목록 자료를 만듭니다: node scripts/cosmos/build-data.mjs <내려받은 자료 폴더>
// 좌표는 모두 태양을 가운데 둔 적도 좌표(J2000), 단위는 파섹입니다. 먼 은하는 공변 거리(H0=70, Ωm=0.3)로 놓습니다.
// 원본 주소·라이선스는 docs/data-sources.md의 "우주 모드"에 있습니다. 먼저 pictures.py를 돌립니다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { CRAFT } from './craft-list.mjs'
import { ABOUT, FAR, NEARBY, STRUCTURES, rows } from './places-list.mjs'

const SRC = process.argv[2]
const OUT = new URL('../../public/cosmos/', import.meta.url)
mkdirSync(OUT, { recursive: true })
const read = (path) => readFileSync(`${SRC}/${path}`, 'utf8')
const write = (name, data) => {
  const body = ArrayBuffer.isView(data) ? data : JSON.stringify(data)
  writeFileSync(new URL(name, OUT), body)
  console.log(name, Math.round((body.length ?? body.byteLength) / 1024), 'KB')
}
const MLY = 1e6 / 3.26156
const AU = 1 / 206264.806
const sig = (n, k = 6) => Number(n.toPrecision(k))
const toward = (ra, dec, d) => {
  const a = (ra * Math.PI) / 180
  const b = (dec * Math.PI) / 180
  return [
    d * Math.cos(b) * Math.cos(a),
    d * Math.cos(b) * Math.sin(a),
    d * Math.sin(b),
  ].map((v) => sig(v, 7))
}
// 적색이동 → 공변 거리(파섹). 작은 구간으로 나눠 미리 더해 둔 표에서 찾음
const table = [0]
const STEP = 0.001
for (let i = 1; i <= 15000; i++) {
  const z = (i - 0.5) * STEP
  table.push(
    table[i - 1] +
      ((299792.458 / 70) * STEP * 1e6) / Math.sqrt(0.3 * (1 + z) ** 3 + 0.7),
  )
}
const comoving = (z) => {
  const i = Math.min(14999, Math.floor(z / STEP))
  return table[i] + (table[i + 1] - table[i]) * (z / STEP - i)
}
// 씨앗이 정해진 난수: 다시 만들어도 같은 표본이 나오게
let seed = 20270101
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647

// 은하단 안의 은하는 저마다 빠르게 움직여, 적색이동으로 잰 거리가 시선 방향으로 길게 늘어짐("신의 손가락").
// 이름난 은하단에서는 그 늘어짐을 은하단의 실제 크기로 되돌림
const clusters = rows(STRUCTURES)
  .filter((r) => r[3] === 'cluster')
  .map((r) => ({
    way: toward(+r[4], +r[5], 1),
    d: +r[6] * MLY,
    r: +r[7] * MLY,
  }))
const settle = (ra, dec, d) => {
  const way = toward(ra, dec, 1)
  for (const c of clusters) {
    const cos = way[0] * c.way[0] + way[1] * c.way[1] + way[2] * c.way[2]
    const off = c.d * Math.acos(Math.min(1, cos))
    if (off < c.r * 1.1 && Math.abs(d - c.d) < 2.6e7)
      return c.d + ((d - c.d) / 2.6e7) * c.r * 1.3
  }
  return d
}

/** 따옴표가 있는 CSV 한 줄 */
const splitCsv = (line) =>
  [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)]
    .slice(0, -1)
    .map((m) => m[2] ?? m[1])

// ── 별: HYG 4.1, 거리를 잰 별만. 실제로 밝은 별부터 4,096개씩 묶어 가까운 묶음부터 받음
{
  const [head, ...lines] = read('stars/hyg.csv').trim().split('\n')
  const keys = splitCsv(head)
  const col = (name) => keys.indexOf(name)
  const at = Object.fromEntries(
    [
      'hip',
      'hd',
      'gl',
      'proper',
      'dist',
      'mag',
      'absmag',
      'spect',
      'ci',
      'x',
      'y',
      'z',
      'bayer',
      'flam',
      'con',
    ].map((k) => [k, col(k)]),
  )
  const stars = lines
    .map(splitCsv)
    .filter((r) => +r[at.dist] > 0 && +r[at.dist] < 99999)
    .sort((a, b) => +a[at.absmag] - +b[at.absmag])
  const hosts = new Map()
  for (const r of read('misc/exo.csv')
    .trim()
    .split('\n')
    .slice(1)
    .map(splitCsv)) {
    const hip = Number(r[0].replace(/\D+/g, ''))
    hosts.set(hip, [...(hosts.get(hip) ?? []), r[3]])
  }
  const data = new DataView(new ArrayBuffer(stars.length * 20))
  const named = []
  const GREEK = {
    Alp: 'Alpha',
    Bet: 'Beta',
    Gam: 'Gamma',
    Del: 'Delta',
    Eps: 'Epsilon',
    Zet: 'Zeta',
    Eta: 'Eta',
    The: 'Theta',
    Iot: 'Iota',
    Kap: 'Kappa',
    Lam: 'Lambda',
    Mu: 'Mu',
    Nu: 'Nu',
    Xi: 'Xi',
    Omi: 'Omicron',
    Pi: 'Pi',
    Rho: 'Rho',
    Sig: 'Sigma',
    Tau: 'Tau',
    Ups: 'Upsilon',
    Phi: 'Phi',
    Chi: 'Chi',
    Psi: 'Psi',
    Ome: 'Omega',
  }
  stars.forEach((r, i) => {
    data.setFloat32(i * 20, +r[at.x], true)
    data.setFloat32(i * 20 + 4, +r[at.y], true)
    data.setFloat32(i * 20 + 8, +r[at.z], true)
    data.setInt16(i * 20 + 12, Math.round(+r[at.absmag] * 100), true)
    data.setInt16(i * 20 + 14, Math.round((+r[at.ci] || 0.6) * 1000), true)
    data.setUint32(i * 20 + 16, +r[at.hip] || 0, true)
    const planets = hosts.get(+r[at.hip])
    // 이름을 따로 적는 별: 고유 이름, 맨눈에 보이는 바이어 이름, 25파섹 안, 행성을 거느린 별
    const greek = r[at.bayer] && GREEK[r[at.bayer].split('-')[0]]
    if (
      r[at.proper] ||
      (greek && +r[at.mag] < 5.2) ||
      planets ||
      (+r[at.dist] < 9 && r[at.gl]) ||
      +r[at.mag] < 4.5
    ) {
      const name =
        r[at.proper] ||
        (greek && `${greek} ${r[at.con]}`) ||
        (r[at.flam] && `${r[at.flam]} ${r[at.con]}`) ||
        r[at.gl].replace(/\s+/g, ' ') ||
        (r[at.hd] ? `HD ${r[at.hd]}` : `HIP ${r[at.hip]}`)
      named.push([
        i,
        name,
        r[at.spect],
        +r[at.mag],
        ...(planets ? [planets.length] : []),
      ])
    }
  })
  write('stars.bin', new Uint8Array(data.buffer))
  write('star-names.json', named)
  console.log('별', stars.length, '이름', named.length)
}

// ── 은하: 2MRS(온 하늘, 가까운 은하) + SDSS DR18 분광 은하 표본. 16비트 좌표 셋 + 밝기 + 색
{
  const pack = (list, scale, name) => {
    const data = new DataView(new ArrayBuffer(list.length * 8))
    list.forEach(({ p, a, b }, i) => {
      p.forEach((v, k) =>
        data.setInt16(i * 8 + k * 2, Math.round((v / scale) * 32767), true),
      )
      data.setUint8(i * 8 + 6, Math.max(0, Math.min(255, a)))
      data.setUint8(i * 8 + 7, Math.max(0, Math.min(255, b)))
    })
    write(name, new Uint8Array(data.buffer))
    return list.length
  }
  const near = []
  const names = []
  const known = new Map(
    rows(NEARBY).flatMap((r) =>
      [...r[2].matchAll(/(NGC|IC|M|Messier) ?(\d+)/g)].map((m) => [
        `${m[1][0] === 'M' ? 'MESSIER_' : `${m[1]}_`}${m[2].padStart(m[1][0] === 'M' ? 3 : 4, '0')}`,
        1,
      ]),
    ),
  )
  const taken = new Set([
    'MESSIER_031',
    'MESSIER_033',
    'NGC_5128',
    'NGC_0253',
    'MESSIER_083',
    'MESSIER_104',
    'NGC_1232',
    'NGC_0300',
    'NGC_4945',
    'NGC_0247',
    'NGC_0055',
    'MESSIER_051',
    'MESSIER_101',
    'MESSIER_081',
    'MESSIER_082',
    'NGC_4594',
    'NGC_5236',
    'NGC_5457',
    'NGC_5194',
    'NGC_3031',
    'NGC_3034',
    ...known.keys(),
  ])
  for (const line of read('gal/t2/catalog/2mrs_1175_done.dat').split('\n')) {
    if (!line || line[0] === '#') continue
    const c = line.trim().split(/\s+/)
    const cz = +c[24]
    if (!(cz > 250)) continue
    const d = settle(+c[1], +c[2], comoving(cz / 299792.458))
    const M = +c[8] - 5 * Math.log10(d / 10)
    // 2MRS의 K 밝기를 눈에 보이는 밝기로 어림(은하는 K에서 약 3등급 밝음)
    const Mv = M + 3
    near.push({
      p: toward(+c[1], +c[2], d),
      a: (-Mv - 15) * 25,
      b: 128 + (+c[7] - +c[5] + 0.9) * 0 + (random() - 0.5) * 120,
      d,
    })
    const id = c.at(-1)
    if (
      /^(NGC|IC|UGC|ESO|MESSIER)_/.test(id) &&
      !taken.has(id) &&
      !/NED|\d_[A-Z]/.test(id.replace(/^ESO_\d+-_?I?G_?/, ''))
    ) {
      taken.add(id)
      names.push({
        n: id
          .replace('MESSIER_', 'Messier ')
          .replace('_', ' ')
          .replace(/ 0+/, ' ')
          .replace(/^(ESO) 0*(\d+)[-_IG ]+0*(\d+).*$/, '$1 $2-$3'),
        p: toward(+c[1], +c[2], d).map((v) => sig(v, 5)),
        M: sig(Mv, 4),
        r: sig(Math.tan((10 ** +c[18] / 3600) * (Math.PI / 180)) * d || 1e4, 3),
      })
    }
  }
  // 이름표로 쓸 은하: 가까운 것과 밝은 것을 거리 칸마다 고르게
  const bins = new Map()
  for (const g of names) {
    const d = Math.hypot(...g.p)
    const key = Math.floor(Math.log(d) * 2.5)
    bins.set(key, [...(bins.get(key) ?? []), g])
  }
  const picked = [...bins.values()].flatMap((list) =>
    list.sort((a, b) => a.M - b.M).slice(0, 110),
  )
  write(
    'galaxy-names.json',
    picked.map((g) => [g.n, ...g.p, g.M, g.r]),
  )
  const NEAR = 3.2e8
  const FARTHEST = 1.1e9
  const inner = near.filter((g) => Math.max(...g.p.map(Math.abs)) < NEAR)
  const outer = near.filter(
    (g) => Math.max(...g.p.map(Math.abs)) >= NEAR && g.d < FARTHEST,
  )
  const sloan = read('gal/sdss.csv')
    .trim()
    .split('\n')
    .slice(2)
    .map((l) => l.split(',').map(Number))
    .filter((r) => r[2] > 0.012 && r[3] > 5 && r[3] < 25)
  const far = [
    ...outer,
    ...sloan.map(([ra, dec, z, r, gr]) => {
      const d = comoving(z)
      return {
        p: toward(ra, dec, d),
        a: (-(r - 5 * Math.log10((d * (1 + z)) / 10)) - 15) * 25,
        b: ((gr - 0.3) / 0.9) * 255,
      }
    }),
  ]
  // 섞어 두면 앞부분만 받아도(휴대폰) 온 하늘이 고르게 나옴
  for (let i = far.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[far[i], far[j]] = [far[j], far[i]]
  }
  const a = pack(inner, NEAR, 'galaxies-near.bin')
  const b = pack(far, FARTHEST, 'galaxies-far.bin')
  console.log('은하', a, b, a + b, '이름', picked.length)
}

// ── 퀘이사: Milliquas v8에서 온 하늘 고르게 6만 개
{
  const list = []
  for (const line of read('gal/mqd/milliquas.txt').split('\n')) {
    const ra = +line.slice(0, 11)
    const dec = +line.slice(12, 23)
    const z = +line.slice(76, 82)
    if (!(z > 0.2 && z < 7.6) || random() > 0.068) continue
    list.push([toward(ra, dec, comoving(z)), z])
  }
  const SCALE = 9.5e9
  const data = new DataView(new ArrayBuffer(list.length * 8))
  list.forEach(([p, z], i) => {
    p.forEach((v, k) =>
      data.setInt16(i * 8 + k * 2, Math.round((v / SCALE) * 32767), true),
    )
    data.setUint16(i * 8 + 6, Math.round(z * 1000), true)
  })
  write('quasars.bin', new Uint8Array(data.buffer))
  console.log('퀘이사', list.length)
}

// ── 이름난 곳
{
  const pictures = JSON.parse(readFileSync(`${SRC}/pictures.json`, 'utf8'))
  const about = new Map(rows(ABOUT).map(([id, ...rest]) => [id, rest]))
  const picture = (m) => ({
    id: m.file,
    name: [m.ko, m.en],
    p: toward(m.ra, m.dec, m.d),
    d: m.d,
    r: m.r,
    half: m.half,
    credit: m.credit,
    src: m.src,
    about: about.get(m.file),
  })
  const clusters = []
  const text = read('gal/mwgc.dat')
  const section = text.slice(
    text.indexOf('ID        Name'),
    text.indexOf('Part II'),
  )
  const metal = new Map()
  const second = text.slice(text.indexOf('Part II'), text.indexOf('Part III'))
  for (const line of second.split('\n')) {
    const m = line.match(/^ (\S+ ?\S*)\s+(.*)$/)
    const M =
      m && line.slice(0, 60).match(/-\d+\.\d\d\s*$|\s(-\d\.\d\d|-1\d\.\d\d)\s/)
    if (M) metal.set(line.slice(1, 11).trim(), +M[0])
  }
  for (const line of section.split('\n')) {
    const id = line.slice(1, 11).trim()
    const nums = line.slice(25).trim().split(/\s+/).map(Number)
    if (!id || nums.length < 9 || nums.some(Number.isNaN)) continue
    const [h, mi, s, , , , l, b, sun] = nums
    const sign = /-\d/.test(line.slice(36, 42)) ? -1 : 1
    const dec = sign * (Math.abs(nums[3]) + nums[4] / 60 + nums[5] / 3600)
    void l
    void b
    const other = line.slice(11, 25).trim()
    const messier = other.match(/^M ?(\d+)/)
    clusters.push({
      n: messier
        ? `M${messier[1]} (${id})`
        : other === '47 Tuc'
          ? '47 Tucanae (NGC 104)'
          : other === 'omega Cen'
            ? 'Omega Centauri (NGC 5139)'
            : id,
      p: toward((h + mi / 60 + s / 3600) * 15, dec, sun * 1000),
      M: metal.get(id) ?? -7,
    })
  }
  const galaxies = [
    ...pictures.galaxies.map((m) => ({
      ...picture(m),
      M: m.M,
      e: m.e,
      pa: m.pa,
      flat: m.flat,
    })),
    ...rows(NEARBY).map(([id, ko, en, ra, dec, d, r, M, a, b]) => ({
      id,
      name: [ko, en],
      p: toward(+ra, +dec, (+d * 1000) / 3.26156),
      d: sig((+d * 1000) / 3.26156),
      r: sig((+r * 1000) / 3.26156),
      M: +M,
      about: [a, b],
    })),
  ]
  const structures = rows(STRUCTURES).map(
    ([id, ko, en, type, ra, dec, d, r, a, b]) => ({
      id,
      name: [ko, en],
      type,
      p: toward(+ra, +dec, +d * MLY),
      d: sig(+d * MLY),
      r: sig(+r * MLY),
      about: [a, b],
    }),
  )
  const far = rows(FAR).map(([id, ko, en, type, ra, dec, z, a, b]) => ({
    id,
    name: [ko, en],
    type,
    z: +z,
    p: toward(+ra, +dec, comoving(+z)),
    d: sig(comoving(+z)),
    about: [a, b],
  }))
  const nebulae = pictures.nebulae.map((m) => ({ ...picture(m), type: m.type }))
  write('places.json', { nebulae, galaxies, structures, far, clusters })
  console.log(
    '성운',
    nebulae.length,
    '은하',
    galaxies.length,
    '성단',
    clusters.length,
  )
}

// ── 황도 별자리 선
{
  const ids = [
    'Ari',
    'Tau',
    'Gem',
    'Cnc',
    'Leo',
    'Vir',
    'Lib',
    'Sco',
    'Sgr',
    'Cap',
    'Aqr',
    'Psc',
  ]
  const features = JSON.parse(read('misc/lines.json')).features
  write(
    'zodiac.json',
    ids.map((id) => ({
      id,
      lines: features
        .find((f) => f.id === id)
        .geometry.coordinates.map((l) =>
          l.map((c) => c.map((v) => Math.round(v * 100) / 100)),
        ),
    })),
  )
}

// ── 우주선: JPL Horizons의 2027-01-01 위치(끝난 임무는 마지막 자료). 다른 천체 위의 것은 위도·경도
{
  const horizons = JSON.parse(read('craft/craft.json'))
  write(
    'craft.json',
    CRAFT.map(({ at, ko, en, aboutKo, aboutEn, ...c }) => {
      const base = { ...c, name: [ko, en], about: [aboutKo, aboutEn] }
      if (at.includes('@')) {
        const [body, where] = at.split('@')
        const [lat, lon, km] = where.split(',').map(Number)
        return { ...base, on: { body, lat, lon, km: km ?? 0 } }
      }
      const h = horizons[at]
      if (!h?.pv) throw new Error(`${base.id}의 위치가 없습니다`)
      return {
        ...base,
        p: h.pv.slice(2, 5).map((v) => Number((v * AU).toPrecision(9))),
        v: h.pv.slice(5, 8).map((v) => Number((v * AU).toPrecision(6))),
        jd: h.pv[0],
        ...(h.end ? { end: h.end } : {}),
        ...(h.path
          ? {
              path: h.path.map((r) => [
                Math.round(r[0]),
                ...r.slice(1).map((v) => Math.round(v * 1000) / 1000),
              ]),
            }
          : {}),
      }
    }),
  )
}
