"""우주선이 지나온 길을 모읍니다: python3 scripts/cosmos/paths.py <내려받은 자료 폴더>

JPL Horizons에 기록이 있으면 그 자리를 받고(jpl), 없으면 떠난 날·닿은 날의 두 천체 자리를 잇는 궤도를 풀어(sketch) 둡니다.
결과는 craft/paths.json(길)과 craft/extra.json(지금 자리)이고, build-data.mjs가 읽습니다. 95초마다 멈추므로 끝날 때까지 다시 돌립니다.
좌표는 적도 J2000, 단위는 AU입니다. from이 sun이면 태양, earth이면 지구가 가운데입니다.
"""
import datetime, json, math, os, re, sys, time, urllib.parse, urllib.request

SRC = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
facts = open(os.path.join(HERE, 'craft-facts.mjs')).read().split('`')[1]
FACTS = {line.split('|')[0]: line.split('|') for line in facts.strip().split('\n')}
NOW = '2027-01-01'
# 식별자:JPL 번호
SUN = 'messenger:-236 bepicolombo:-121 venus-express:-248 akatsuki:-5 mars-odyssey:-53 mars-express:-41 mro:-74 maven:-202 tgo:-143 hope:-62 curiosity:-76 perseverance:-168 insight:-189 phoenix:-84 opportunity:-253 spirit:-254 pathfinder:-530 galileo:-77 cassini:-82 osiris-rex:-64 hera:-91 near:-93 mmx:-239 roadster:-143205 stereo-a:-234 stereo-b:-235 ice:-111 spitzer:-79 kepler:-227 dawn:-203'
EARTH = 'gaia:-139479 euclid:-680 roman:-211 soho:-21 wind:-8 ace:-92 dscovr:-78 aditya-l1:-156 imap:-43 herschel:-486 planck:-489 wmap:-165 tess:-95 chandra:-151 integral:-198 lro:-85 danuri:-155 chandrayaan-2:-152 chandrayaan-3:-158 slim:-240 artemis-1:-1023 jwst:-170'
# 기록이 없는 행성 여행: 식별자 → (닿은 곳의 번호, 닿은 날, 태양을 더 돈 바퀴)
TRIPS = {
    'venera-7': ('299', '1970-12-15', 0), 'venera-9': ('299', '1975-10-22', 0), 'venera-13': ('299', '1982-03-01', 0),
    'magellan': ('299', '1990-08-10', 1), 'mariner-9': ('499', '1971-11-14', 0), 'mars-3': ('499', '1971-12-02', 0),
    'viking-1': ('499', '1976-06-19', 0), 'viking-2': ('499', '1976-08-07', 0), 'zhurong': ('499', '2021-02-10', 0),
    'tianwen-2': ('469219;', '2026-07-04', 1),
}
MOON = 'luna-9 surveyor-1 apollo-11 apollo-12 apollo-14 apollo-15 apollo-16 apollo-17 luna-16 lunokhod-1 lunokhod-2 change-3 change-4 change-5 change-6 odysseus blue-ghost'.split()
# 지구 둘레만 도는 것: 높이 km, 기울기 °
ROUND = {'hubble': (540, 28.5), 'wise': (500, 97.5)}
AU = 149597870.7
GM_SUN = 2.9591220828559e-4  # AU³/일²
MONTHS = {m: i + 1 for i, m in enumerate('JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split())}


def ask(body, center, start, stop, step):
    query = dict(format='text', COMMAND=f"'{body}'", OBJ_DATA='NO', MAKE_EPHEM='YES', EPHEM_TYPE='VECTORS',
                 CENTER=f"'{center}'", START_TIME=f"'{start}'", STOP_TIME=f"'{stop}'", STEP_SIZE=f"'{step}'",
                 VEC_TABLE='2', OUT_UNITS='AU-D', REF_SYSTEM='ICRF', REF_PLANE='FRAME', CSV_FORMAT='YES')
    url = 'https://ssd.jpl.nasa.gov/api/horizons.api?' + urllib.parse.urlencode(query)
    return urllib.request.urlopen(url, timeout=40).read().decode()


def fetch(body, center, start, stop, step):
    """기록이 모자란 쪽은 알려 주는 날짜로 줄여 다시 물음"""
    for _ in range(4):
        text = ask(body, center, start, stop, step)
        time.sleep(0.3)
        if '$$SOE' in text:
            lines = text.split('$$SOE')[1].split('$$EOE')[0].strip().split('\n')
            return [[float(v) for i, v in enumerate(line.split(',')[:8]) if i != 1] for line in lines]
        m = re.search(r'(prior to|after) A\.D\. (\d{4})-([A-Z]{3})-(\d\d) (\d\d):(\d\d)', text)
        if not m:
            raise ValueError(text[-200:])
        when = datetime.datetime(int(m[2]), MONTHS[m[3]], int(m[4]), int(m[5]))
        shift = datetime.timedelta(hours=2)
        if m[1] == 'prior to':
            start = (when + shift).strftime('%Y-%m-%d %H:%M')
        else:
            stop = (when - shift).strftime('%Y-%m-%d %H:%M')
    raise ValueError('자료의 기간을 맞추지 못함')


day = datetime.date.fromisoformat
later = lambda d, n: (day(d) + datetime.timedelta(days=n)).isoformat()
julian = lambda d: day(d).toordinal() + 1721424.5
dot = lambda a, b: sum(x * y for x, y in zip(a, b))
size = lambda a: math.sqrt(dot(a, a))
cross = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def stumpff(z):
    if z > 1e-6:
        r = math.sqrt(z)
        return (1 - math.cos(r)) / z, (r - math.sin(r)) / r**3
    if z < -1e-6:
        r = math.sqrt(-z)
        return (math.cosh(r) - 1) / -z, (math.sinh(r) - r) / r**3
    return 1 / 2, 1 / 6


def lambert(a, b, days):
    """태양 둘레에서 a를 떠나 days 뒤 b에 닿는 처음 속도(램버트 문제, 보편 변수)"""
    ra, rb = size(a), size(b)
    angle = math.acos(max(-1, min(1, dot(a, b) / ra / rb)))
    if cross(a, b)[2] < 0:
        angle = 2 * math.pi - angle
    A = math.sin(angle) * math.sqrt(ra * rb / (1 - math.cos(angle)))

    def span(z):
        c, s = stumpff(z)
        y = ra + rb + A * (z * s - 1) / math.sqrt(c)
        return (None, y) if y < 0 else (((y / c) ** 1.5 * s + A * math.sqrt(y)) / math.sqrt(GM_SUN), y)

    low, high = -30.0, 4 * math.pi**2 - 1e-6
    for _ in range(200):
        mid = (low + high) / 2
        t, y = span(mid)
        if t is None or t < days:
            low = mid
        else:
            high = mid
    f, g = 1 - y / ra, A * math.sqrt(y / GM_SUN)
    return [(q - f * p) / g for p, q in zip(a, b)]


def coast(p, v, days, n):
    """태양의 중력만으로 나아간 자리들"""
    out, h = [p], days / (n * 20)
    pull = lambda q: [-GM_SUN * x / size(q) ** 3 for x in q]
    for _ in range(n):
        for _ in range(20):
            v = [a + h / 2 * b for a, b in zip(v, pull(p))]
            p = [a + h * b for a, b in zip(p, v)]
            v = [a + h / 2 * b for a, b in zip(v, pull(p))]
        out.append(p)
    return out


def winding(a, b, turns, n):
    """한 바퀴 넘게 돈 여행: 각도와 거리를 고르게 이어 줌. 황도면 위에서 셈함"""
    tilt = math.radians(23.4393)
    flat = lambda p: (p[0], p[1] * math.cos(tilt) + p[2] * math.sin(tilt), -p[1] * math.sin(tilt) + p[2] * math.cos(tilt))
    (ax, ay, az), (bx, by, bz) = flat(a), flat(b)
    start, sweep = math.atan2(ay, ax), (math.atan2(by, bx) - math.atan2(ay, ax)) % (2 * math.pi) + 2 * math.pi * turns
    if turns and sweep > 3.2 * math.pi:
        sweep -= 2 * math.pi
    out = []
    for i in range(n + 1):
        s = i / n
        r = math.hypot(ax, ay) + (math.hypot(bx, by) - math.hypot(ax, ay)) * (1 - math.cos(math.pi * s)) / 2
        x, y, z = r * math.cos(start + sweep * s), r * math.sin(start + sweep * s), az + (bz - az) * s
        out.append([x, y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt)])
    return out


def moonshot(moon):
    """지구 가까이에서 떠나 달까지 길쭉한 타원을 반 바퀴 가고, 그 뒤는 달을 따라감. moon은 [날짜, 자리, 속도]의 줄"""
    days = moon[-1][0] - moon[0][0]
    flight = min(days, 4.5)
    meet = min(moon, key=lambda row: abs(row[0] - moon[0][0] - flight))
    far = size(meet[1:4])
    out_way = [v / far for v in meet[1:4]]
    normal = cross(meet[1:4], meet[4:7])
    ahead = cross(normal, out_way)
    ahead = [v / size(ahead) for v in ahead]
    near = 6600 / AU
    a, e = (near + far) / 2, (far - near) / (far + near)
    path = []
    for i in range(61):
        M, E = math.pi * i / 60, math.pi * i / 60
        for _ in range(60):
            E -= (E - e * math.sin(E) - M) / (1 - e * math.cos(E) + 1e-9)
        x, y = a * (math.cos(E) - e), a * math.sqrt(1 - e * e) * math.sin(E)
        path.append([moon[0][0] + (meet[0] - moon[0][0]) * i / 60] + [-x * u - y * w for u, w in zip(out_way, ahead)])
    return path + [row[:4] for row in moon if row[0] > meet[0]]


def main():
    began = time.time()
    place = os.path.join(SRC, 'craft/paths.json')
    done = json.load(open(place)) if os.path.exists(place) else {}
    for name, row in done.items():  # 예전 꼴을 지금 꼴로
        row['from'] = {'S': 'sun', 'E': 'earth'}.get(row['from'], row['from'])
        row.setdefault('kind', 'jpl')
    jobs = {}
    for group, center, origin in ((SUN, '500@10', 'sun'), (EARTH, '500@399', 'earth')):
        for job in group.split():
            name, body = job.split(':')
            _, _, up, reached = FACTS[name][:4]
            arrival = reached.split('@')[1] if reached else ''
            arrival += '-25' if len(arrival) == 7 else ''
            if origin == 'sun':
                stop = '2015-03-06' if name == 'dawn' else arrival or NOW
            elif arrival:
                stop = min(NOW, later(arrival, 20 if name == 'artemis-1' else 3 if reached.startswith('moon') else 400))
            else:
                stop = min(NOW, later(up, 60 if name in ('tess', 'chandra', 'integral') else 540))
            # 에이스의 기록은 2006년 7월부터 있음
            start, stop = ('2006-07-05', '2007-12-25') if name == 'ace' else (up, stop)
            jobs[name] = lambda b=body, c=center, s=start, t=stop, o=origin: {
                'from': o, 'kind': 'jpl', 'path': [r[:4] for r in fetch(b, c, s, t, 160 if o == 'sun' else 260)]}

    def trip(name):
        body, arrival, turns = TRIPS[name]
        up = FACTS[name][2]
        a = fetch('399', '500@10', up, later(up, 1), 1)[0][1:4]
        b = fetch(body, '500@10', arrival, later(arrival, 1), 1)[0][1:4]
        days, n = julian(arrival) - julian(up), 120
        line = winding(a, b, turns, n) if turns else coast(a, lambert(a, b, days), days, n)
        return {'from': 'sun', 'kind': 'sketch', 'path': [[julian(up) + days * i / n] + p for i, p in enumerate(line)]}

    def moon(name):
        up, arrival = FACTS[name][2], FACTS[name][3].split('@')[1]
        return {'from': 'earth', 'kind': 'sketch', 'path': moonshot(fetch('301', '500@399', up, arrival, 160))}

    def rounds(name):
        high, tilt = ROUND[name]
        r, i = (6378 + high) / AU, math.radians(tilt)
        # 처음 하루치. 한 바퀴는 95분 안팎
        period = 2 * math.pi * math.sqrt((6378 + high) ** 3 / 398600.4) / 86400
        turn = [2 * math.pi * k / 48 for k in range(48 * 3 + 1)]
        path = [[julian(FACTS[name][2]) + 1 + period * t / 2 / math.pi, r * math.cos(t), r * math.sin(t) * math.cos(i), r * math.sin(t) * math.sin(i)] for t in turn]
        return {'from': 'earth', 'kind': 'orbit', 'path': path}

    jobs.update({n: lambda n=n: trip(n) for n in TRIPS})
    jobs.update({n: lambda n=n: moon(n) for n in MOON})
    jobs.update({n: lambda n=n: rounds(n) for n in ROUND})
    for name, job in jobs.items():
        if name in done or time.time() - began > 95:
            continue
        try:
            done[name] = job()
            print(name, done[name]['kind'], len(done[name]['path']))
        except Exception as error:
            print(name, '실패:', str(error)[:160])
        json.dump(done, open(place, 'w'))
    json.dump(done, open(place, 'w'))
    print(len(done), '/', len(jobs))

    place = os.path.join(SRC, 'craft/extra.json')
    extra = json.load(open(place)) if os.path.exists(place) else {}
    for name, body in {'mmx': '-239', 'roadster': '-143205', 'philae': 'DES=67P;CAP', 'near': '433;', 'tianwen-2': '469219;'}.items():
        if name not in extra:
            extra[name] = fetch(body, '500@10', NOW, '2027-01-02', 1)[0]
        extra[name] = [v for v in extra[name] if not isinstance(v, str)]
    json.dump(extra, open(place, 'w'))


main()
