// 우주 모드의 목록 자료를 만듭니다: node scripts/cosmos/build-data.mjs <내려받은 자료 폴더>
// 좌표는 모두 태양을 가운데 둔 적도 좌표(J2000), 단위는 파섹입니다. 먼 은하는 공변 거리(H0=70, Ωm=0.3)로 놓습니다.
// 원본 주소·라이선스는 docs/data-sources.md의 "우주 모드"에 있습니다. 먼저 pictures.py와 paths.py를 돌립니다.
// 뒤에 stars·worlds·galaxies·quasars·places·zodiac·craft를 적으면 그 자료만 다시 만듭니다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { FACTS, STOPS } from './craft-facts.mjs'
import { CRAFT } from './craft-list.mjs'
import { ABOUT, COUNTS, FAR, NEARBY, STRUCTURES, rows } from './places-list.mjs'

const [, , SRC, ...ONLY] = process.argv
const wants = (name) => !ONLY.length || ONLY.includes(name)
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

// ── 외계 행성: NASA Exoplanet Archive의 pscomppars
const WORLDS = (() => {
  const [head, ...lines] = read('misc/pscomppars.csv').trim().split('\n')
  const keys = splitCsv(head)
  return lines.map((line) => {
    const cells = splitCsv(line)
    return Object.fromEntries(keys.map((key, i) => [key, cells[i]]))
  })
})()
/** 표면 온도 → B−V 색지수. 화면이 쓰는 Ballesteros(2012) 식을 거꾸로 풂 */
const colourOf = (T) => {
  let [low, high] = [-0.4, 4]
  for (let k = 0; k < 40; k++) {
    const ci = (low + high) / 2
    const t = 4600 * (1 / (0.92 * ci + 1.7) + 1 / (0.92 * ci + 0.62))
    if (t > T) low = ci
    else high = ci
  }
  return low
}
/** 별 하나의 잰 값과 행성들. 빈 값은 0 */
const system = (list) => {
  const n = (v, k = 3) => (v === '' || v === undefined ? 0 : sig(+v, k))
  const w = list[0]
  return {
    // 온도 K, 반지름·밝기·질량은 태양의 배수
    star: [
      n(w.st_teff, 4),
      n(w.st_rad),
      w.st_lum ? sig(10 ** +w.st_lum, 3) : 0,
      n(w.st_mass),
    ],
    // 이름, 거리 AU, 한 해(일), 반지름·질량(지구의 배수), 평형 온도 K, 이심률, 찾은 방법, 찾은 해
    planets: list
      .toSorted((a, b) => (+a.pl_orbsmax || 1e9) - (+b.pl_orbsmax || 1e9))
      .map((p) => [
        p.pl_name,
        n(p.pl_orbsmax),
        n(p.pl_orbper, 4),
        n(p.pl_rade),
        n(p.pl_bmasse),
        n(p.pl_eqt),
        n(p.pl_orbeccen, 2),
        p.discoverymethod,
        +p.disc_year,
      ]),
  }
}

// ── 별: HYG 4.1, 거리를 잰 별만. 실제로 밝은 별부터 4,096개씩 묶어 가까운 묶음부터 받음
if (wants('stars')) {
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
  // NASA 외계 행성 목록의 별을 우리 별과 이음: 히파르코스·HD·글리제 번호, 안 되면 같은 방향·같은 거리
  const number = (text, head) =>
    new RegExp(`^${head} ?(\\d+)`).exec(text ?? '')?.[1]
  const near = (name) =>
    name.replace(/^(Gl|GJ|NN|Wo) ?/, 'GJ').replace(/ /g, '')
  const byId = new Map()
  stars.forEach((r, i) => {
    if (r[at.hip]) byId.set(`HIP${+r[at.hip]}`, i)
    if (r[at.hd]) byId.set(`HD${+r[at.hd]}`, i)
    if (r[at.gl]) byId.set(near(r[at.gl]), i)
  })
  const spots = stars.map((r) => [+r[at.x], +r[at.y], +r[at.z], +r[at.dist]])
  const close = (ra, dec, d) => {
    const p = toward(ra, dec, d)
    return spots.findIndex(
      ([x, y, z, far]) =>
        Math.abs(far / d - 1) < 0.1 &&
        (x * p[0] + y * p[1] + z * p[2]) / (far * d) > 1 - 1e-8,
    )
  }
  const hosts = new Map()
  const extra = []
  for (const [host, list] of Map.groupBy(WORLDS, (w) => w.hostname)) {
    const w = list[0]
    const hip = number(w.hip_name, 'HIP')
    const hd = number(w.hd_name, 'HD')
    const d = +w.sy_dist
    let i = byId.get(`HIP${hip}`) ?? byId.get(`HD${hd}`) ?? byId.get(near(host))
    if (i === undefined && d) i = close(+w.ra, +w.dec, d)
    if (i !== undefined && i >= 0) {
      hosts.set(i, [...(hosts.get(i) ?? []), ...list])
      continue
    }
    if (!d) continue
    const T = +w.st_teff || 5000
    // 겉보기 밝기가 없으면 반지름과 온도로 어림
    const M = w.sy_vmag
      ? +w.sy_vmag - 5 * Math.log10(d / 10)
      : 4.8 - 5 * Math.log10(+w.st_rad || 0.5) - 10 * Math.log10(T / 5772)
    extra.push({
      host,
      list,
      row: [
        host,
        ...toward(+w.ra, +w.dec, d),
        sig(M, 4),
        sig(colourOf(T), 3),
        w.st_spectype ?? '',
        w.sy_vmag ? sig(+w.sy_vmag, 4) : 0,
        list.length,
      ],
    })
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
    const planets = hosts.get(i)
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
  // 목록에 없는 별(트라피스트-1 등)은 따로. 번호는 h0, h1, …
  write(
    'hosts.json',
    extra.map(({ row }) => row),
  )
  const worlds = {}
  for (const [i, list] of hosts) worlds[i] = system(list)
  extra.forEach(({ list }, i) => (worlds[`h${i}`] = system(list)))
  write('worlds.json', worlds)
  console.log('행성을 거느린 별', hosts.size, '+', extra.length)
  console.log('별', stars.length, '이름', named.length)
}

// ── 은하: 2MRS(온 하늘, 가까운 은하) + SDSS DR18 분광 은하 표본. 16비트 좌표 셋 + 밝기 + 색
if (wants('galaxies')) {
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
if (wants('quasars')) {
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
if (wants('places')) {
  const pictures = JSON.parse(readFileSync(`${SRC}/pictures.json`, 'utf8'))
  const about = new Map(rows(ABOUT).map(([id, ...rest]) => [id, rest]))
  // 1.27.0에 더한 성운의 설명
  const more = readFileSync(
    new URL('nebulae-list.txt', import.meta.url),
    'utf8',
  )
  for (const row of rows(more.replace(/^#.*\n/gm, '')))
    about.set(row[1], row.slice(12))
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
  const counts = new Map(rows(COUNTS).map(([id, ...rest]) => [id, rest]))
  const structures = rows(STRUCTURES).map(
    ([id, ko, en, type, ra, dec, d, r, a, b]) => ({
      id,
      name: [ko, en],
      type,
      p: toward(+ra, +dec, +d * MLY),
      d: sig(+d * MLY),
      r: sig(+r * MLY),
      about: [a, b],
      count: counts.get(id),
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

// ── 왜소은하: Local Volume Database v1.1.3에서 은하로 확인된 것
if (wants('dwarfs')) {
  const [head, ...lines] = read('gal/comb_all.csv').trim().split('\n')
  const keys = splitCsv(head)
  const all = lines.map((line) => {
    const cells = splitCsv(line)
    return Object.fromEntries(keys.map((key, i) => [key, cells[i]]))
  })
  // 이미 다른 목록에 있는 은하는 이름의 글자와 숫자만 견주어 뺌
  const plain = (name) =>
    name
      .toLowerCase()
      .replace(/messier|^m(?= ?\d)/, 'm')
      .replace(/dwarf|galaxy|[^a-z0-9]/g, '')
  const taken = new Set(
    [
      ...rows(NEARBY).flatMap((r) => [r[0], ...r[2].split(/[()]/)]),
      ...JSON.parse(
        readFileSync(new URL('galaxy-names.json', OUT), 'utf8'),
      ).map((r) => r[0]),
      ...JSON.parse(
        readFileSync(`${SRC}/pictures.json`, 'utf8'),
      ).galaxies.flatMap((g) => [g.file, ...g.en.split(/[()]/)]),
      'ESO 356-04',
      'Sagittarius I',
    ].map(plain),
  )
  const HOSTS = {
    mw: ['우리 은하', 'the Milky Way'],
    lmc: ['대마젤란은하', 'the Large Magellanic Cloud'],
    m_031: ['안드로메다은하', 'the Andromeda Galaxy'],
    m_033: ['삼각형자리은하', 'the Triangulum Galaxy'],
    ngc_5128: ['센타우루스자리 A', 'Centaurus A'],
    ngc_4594: ['솜브레로은하', 'the Sombrero Galaxy'],
    ngc_5194: ['소용돌이은하', 'the Whirlpool Galaxy'],
    sagittarius_1: ['궁수자리 왜소은하', 'the Sagittarius Dwarf'],
  }
  const named = (key) => {
    const name = key.toUpperCase().replace(/^M_0*/, 'M').replace(/_0*/g, ' ')
    return [name, name]
  }
  const list = all
    .filter(
      (g) =>
        g.table.startsWith('dwarf') &&
        +g.distance > 0 &&
        g.confirmed_real !== '0' &&
        g.confirmed_galaxy === '1' &&
        !taken.has(plain(g.name)),
    )
    .map((g) => [
      g.name,
      ...toward(+g.ra, +g.dec, +g.distance * 1000).map((v) => sig(v, 6)),
      sig(+g.rhalf_physical || 300, 3),
      g.M_V ? sig(+g.M_V, 4) : -9,
      g.host,
    ])
  const hosts = [...new Set(list.map((g) => g[6]).filter(Boolean))]
  write('dwarfs.json', {
    hosts: Object.fromEntries(hosts.map((h) => [h, HOSTS[h] ?? named(h)])),
    list,
  })
  console.log('왜소은하', list.length)
}

// ── 황도 별자리 선
if (wants('zodiac')) {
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
if (wants('craft')) {
  const horizons = JSON.parse(read('craft/craft.json'))
  const paths = JSON.parse(read('craft/paths.json'))
  const here = JSON.parse(read('craft/extra.json'))
  const facts = new Map(rows(FACTS).map(([id, ...rest]) => [id, rest]))
  const stops = new Map(rows(STOPS).map(([id, list]) => [id, list.split(',')]))
  // 다른 우주선에 실려 간 것은 그 우주선의 길을 함께 씀
  const RIDES = {
    philae: 'rosetta',
    huygens: 'cassini',
    ingenuity: 'perseverance',
    'beagle-2': 'mars-express',
  }
  // 지구와 함께 태양을 도는 라그랑주점의 것은 태양을 늘 왼쪽에 두고 그림
  const BESIDE_SUN =
    'soho ace wind dscovr aditya-l1 imap jwst gaia euclid roman herschel planck wmap'.split(
      ' ',
    )
  const julian = (date) => Date.parse(date) / 86400000 + 2440587.5
  mkdirSync(new URL('paths/', OUT), { recursive: true })
  const thin = (path, most = 400) =>
    path.filter(
      (_, i) =>
        i % Math.ceil(path.length / most) === 0 || i === path.length - 1,
    )
  write(
    'craft.json',
    CRAFT.map(({ at, ko, en, aboutKo, aboutEn, ...c }) => {
      const fact = facts.get(c.id)
      if (!fact) throw new Error(`${c.id}의 사실이 없습니다`)
      const [state, launch, reached, nowKo, nowEn, nextKo, nextEn, more] = fact
      const visits = (stops.get(c.id) ?? []).map((stop) => {
        const [place, date] = stop.replace('!', '').split('@')
        return [place, date, stop.endsWith('!') ? 1 : 0]
      })
      if (reached) visits.push([...reached.split('@'), 1])
      visits.sort((a, b) => a[1].localeCompare(b[1]))

      const own = horizons[at]?.path && paths[c.id]?.from !== 'earth'
      const ride = RIDES[c.id]
      const trip = own
        ? { from: 'sun', kind: 'jpl', path: horizons[at].path }
        : (paths[ride ?? c.id] ??
          (ride && { from: 'sun', kind: 'jpl', path: horizons['-226'].path }))
      if (!trip) throw new Error(`${c.id}의 길이 없습니다`)
      // 실려 간 것은 제 도착일까지만
      const until = ride ? julian(reached.split('@')[1]) : Infinity
      const unit = trip.from === 'sun' ? 1000 : 1e7
      write(`paths/${c.id}.json`, {
        from: trip.from,
        kind: trip.kind,
        ...(BESIDE_SUN.includes(c.id) ? { beside: true } : {}),
        path: thin(trip.path.filter((r) => r[0] <= until)).map((r) => [
          Math.round(r[0] * 100) / 100,
          ...r.slice(1, 4).map((v) => Math.round(v * unit) / unit),
        ]),
      })

      const base = {
        ...c,
        name: [ko, en],
        about: [aboutKo, aboutEn],
        state,
        launch,
        stops: visits,
        now: [nowKo, nowEn],
        ...(nextKo ? { next: [nextKo, nextEn] } : {}),
        more,
      }
      if (at.includes('@')) {
        const [body, where] = at.split('@')
        const [lat, lon, km] = where.split(',').map(Number)
        return { ...base, on: { body, lat, lon, km: km ?? 0 } }
      }
      const h = at.startsWith('=')
        ? { pv: here[at.slice(1)].toSpliced(1, 0, '') }
        : horizons[at]
      if (!h?.pv) throw new Error(`${base.id}의 위치가 없습니다`)
      return {
        ...base,
        p: h.pv.slice(2, 5).map((v) => Number((v * AU).toPrecision(9))),
        v: h.pv.slice(5, 8).map((v) => Number((v * AU).toPrecision(6))),
        jd: h.pv[0],
        ...(h.end ? { end: h.end } : {}),
      }
    }),
  )
}
