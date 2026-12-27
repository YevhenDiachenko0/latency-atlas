#!/usr/bin/env python3
"""Recalculates the numbers of the web page "The latency atlas" and compares them with the page.

The page is written in JavaScript. This script shares no code with it. It reads the page's data files as text, works
everything out again from textbook formulas and from the page's own description of its method, and reports every
difference. It needs only Python 3.8 or newer.

How to run it
    python3 recompute.py                 the page's files are in ../src, seen from this script
    SRC=FOLDER python3 recompute.py      the page's files are in FOLDER
    python3 recompute.py --parts 1,3     only some parts
    python3 recompute.py --save FILE     also keep the page's own results in FILE
    python3 recompute.py --page FILE     take the page's own results from FILE
    python3 recompute.py --others        also simulate 40 other moments, to see how much the times depend on the choice

The page does not store its distances, sums and routes: it works them out in the browser. To get these results for the
comparison, a few lines at the end of this file run the page's own code with Node.js. Without Node.js use a file made
with --save. With neither, the script compares only what is printed or stored in the files.

What it checks, and how far two values may be apart
    1  distances between all pairs of cities on the WGS 84 ellipsoid (50 m) and the time of light (0.001 ms)
    2  speeds, ideal times, wavelengths, decibels, sending times and other sums in the texts and notes (the printed digits)
    3  drawn paths and calculated times (0.01 %), the two detours (1 percentage point from the best fit) and the error
       band (1.5 percentage points)
    4  the quickest route for every ordered pair of cities in four kinds of weather, by the rule in the text (0.01 ms)
    5  the simulated satellites, built from the text, for every pair of cities more than 1,000 km apart (the last stored
       digit), and what the texts say about them
    6  the sentences of the method text against what the page does
The text does not say which 40 moments the page simulates. With the start and the spacing below (MOMENTS) all stored
values come out to the last digit.

The exit code is 0 when everything agrees. It is 1 when something differs, or when the script cannot find a sentence any
more because its wording changed: then its pattern below has to change too. The run takes about 15 seconds with four
processes, and twice as long with --others.
"""
import argparse, functools, heapq, html, itertools, json, math, multiprocessing, os, re, shutil, statistics, subprocess, sys, time

# ---------- constants from textbooks and data sheets
C = 299.792458                                         # light in vacuum, km per ms (exact)
EQUATOR, FLAT = 6378.137, 1 / 298.257223563            # WGS 84: radius at the equator in km, flattening
RADIUS = 6371.0088                                     # mean radius of the Earth, km
AIR, GLASS, HOLLOW = C / 1.0003, C / 1.468, C * .997   # refractive index of air, group index of fiber, hollow-core fiber
GM, SPIN = 398600.4418, 7.2921159e-5                   # Earth: gravity in km3/s2, turning rate in radians a second
MIRROR = 300                                           # height at which shortwave turns back, km

# ---------- the satellites as the text describes them
PLANES, PER, TILT, HEIGHT = 72, 22, 53, 550            # orbits, satellites in each, angle to the equator, km above the equator
STAGGER = -7                                           # each orbit runs 7/1584 of a turn behind its neighbor: the value that keeps all satellites farthest apart
LOWEST, CLEAR = 25, 80                                 # a dish looks at least 25 degrees above the horizon, a laser beam stays 80 km above the ground
SHELL = EQUATOR + HEIGHT                               # radius of the orbits, km
PERIOD = 2 * math.pi * math.sqrt(SHELL ** 3 / GM)      # Kepler: seconds for one orbit
REACH = 2 * math.sqrt(SHELL ** 2 - (EQUATOR + CLEAR) ** 2)      # longest laser beam, km
MOMENTS = [i * 1.07 * PERIOD / 40 for i in range(40)]  # seconds after the start. The text only says 40 moments during about one orbit
OTHERS = [(i + .5) * PERIOD / 40 for i in range(40)]   # another 40, evenly over one orbit, for --others

# ---------- how far two values may be apart, and the four kinds of weather
TOL_KM, TOL_LIGHT, TOL_ESTIMATE, TOL_ROUTE = .05, .001, .0001, .01
WEATHER = {'clear': (True, True), 'rain': (False, True), 'storm': (True, False), 'both': (False, False)}  # towers work, shortwave works

# Cables whose time is known but whose path no source confirms, from the project's research notes. The fit leaves them out.
NO_PATH = set('''osl-lon lon-dxb syd-tlv syd-bom was-tyo lax-hkg chi-sha chi-sin chi-syd chi-hkg chi-bom lon-tyo fra-tyo sto-tyo
    nyc-tlv akl-mex syd-mex mex-tyo mad-mex mad-doh waw-tlv mad-tlv dxb-jnb
    bog-lim chi-lax lax-mex tor-was ala-fra mrs-bkk mrs-sgn nbo-sin khi-sin fra-pek dal-tor cmh-tor mil-ruh ala-sto pek-szx fra-ruh'''.split())


# ---------- the report
class Part:
    def __init__(self, number, title, unit='', most=6):
        self.number, self.title, self.unit, self.most = number, title, unit, most
        self.count, self.worst, self.worst_name, self.bad, self.lines, self.lost = 0, 0., '', [], [], []

    def compare(self, name, ours, theirs, tolerance, relative=False, keep=True):
        self.count += 1
        gap = abs(ours - theirs) / (abs(ours) or 1) if relative else abs(ours - theirs)
        if keep and gap > self.worst:
            self.worst, self.worst_name = gap, name
        if gap > tolerance:
            self.bad.append((gap, f'{name}: here {ours:.6g}, page {theirs:.6g}'))

    def check(self, name, ok, detail=''):
        self.count += 1
        if not ok:
            self.bad.append((math.inf, f'{name}: {detail}'))

    def say(self, text):
        self.lines.append(text)

    def largest(self):
        """The largest difference in words. Below a millionth it is only the rounding of the computer."""
        return f'{self.worst * (100 if self.unit == "%" else 1):.3g} {self.unit}, {self.worst_name}' if self.worst > 1e-6 else 'none' if self.worst_name else ''

    def show(self):
        print(f'\n{self.number}. {self.title}')
        for text in self.lines:
            print('   ' + text)
        for _, text in sorted(self.bad, key=lambda q: -q[0])[:self.most]:
            print('   DIFFERS  ' + text)
        if 0 < self.most < len(self.bad):
            print(f'   ... and {len(self.bad) - self.most} more')
        if self.lost:
            print(f'   NOT CHECKED: {len(self.lost)} sentences were not found, perhaps because the wording changed:')
            for text in self.lost:
                print('      ' + text)


# ---------- the page's files, read as text
def figure(text):
    return float(text.replace(',', ''))


def numbers(text):
    """All numbers in a quote; 8,63 and 8.63 are the same."""
    return [float(x.replace(',', '.')) for x in re.findall(r'\d+(?:[.,]\d+)?', text)]


def plain(t):
    """A page or a script without its tags. {n}, {sea} and so on stand for numbers that the page fills in."""
    t = re.sub(r'<span class="fit" data-v="(\w+)"></span>', r'{\1}', t)
    t = re.sub(r'</?(?:sup|a|b|i|em|span)\b[^>]*>', '', t)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]*>', ' ', t)))


class Source:
    def __init__(self, folder):
        self.folder = folder
        self.data, self.app, self.learn, self.page = (self.read(n) for n in ('data.js', 'app.js', 'learn.js', 'index.html')); self.app = self.read('lists.js') + self.app
        num = r'(-?[\d.]+)'
        found = list(re.finditer(rf"Y\('(\w+)', '((?:[^'\\]|\\.)*)', {num}, {num}, \d", self.data))
        self.city = {m[1]: (float(m[4]), float(m[3])) for m in found}              # longitude, latitude
        self.name = {m[1]: m[2].replace("\\'", "'") for m in found}
        nodes = list(re.finditer(rf"(\w+): \[{num}, {num}, '((?:[^'\\]|\\.)*)'", self.between(self.data, 'DATA.nodes = {', '};')))
        self.place = {**{m[1]: (float(m[2]), float(m[3])) for m in nodes}, **self.city}      # cities, landing points and hubs
        self.title = {**{m[1]: m[4] for m in nodes}, **self.name}
        # round trips on ordinary networks: ms, source, and a third entry if one end is far from its city
        net = self.between(self.data, 'DATA.net = {', '};')
        self.net = {(m[1], m[2]): (float(m[3]), m[4], bool(m[5])) for m in re.finditer(r'"(\w+)-(\w+)": \[([\d.]+), "([^"]+)"(, [^\]]+)?\]', net)}
        self.links = [json.loads(line.rstrip().rstrip(',')) for line in self.read('links.js').split('\n') if line.startswith('{"id"')]
        self.satms = json.loads(self.read('satms.js').split('const SATMS = ')[1].strip().rstrip(';'))
        self.text = plain(re.sub(r'<svg.*?</svg>', ' ', self.page, flags=re.S))
        self.method = plain(self.page[self.page.index('id="how">') + 9:])
        self.lesson = plain(self.learn)
        # the numbers that the page puts into the method text; nothing else is read from this file
        constants = self.read('routes.js')
        self.detour, self.fit = ({k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', self.between(constants, start, '}'))} for start in ('const DETOUR = {', 'const FIT = {'))
        facts = json.loads(self.read('facts.js').split('window.FACTS=')[1].strip().rstrip(';'))
        self.proof, self.papers = facts['links'], [s[0] for s in facts['src']]      # the evidence for each link, and the titles of the sources
        manual = os.path.join(folder, '..', 'DEVELOPMENT.md')
        self.manual = open(manual, encoding='utf8').read() if os.path.exists(manual) else ''
        self.note = {k: re.sub(r'\s+', ' ', v[0] or '') for k, v in facts['fact'].items()}      # the numbered notes under the texts

    def read(self, name):
        with open(os.path.join(self.folder, name), encoding='utf8') as f:
            return f.read()

    @staticmethod
    def between(t, start, end):
        t = t[t.index(start) + len(start):]
        return t[:t.index(end)]


# ---------- distances on the ellipsoid. A point is (longitude, latitude) in degrees
def vincenty(p, q):
    """Vincenty's inverse formula (Survey Review, 1975): kilometers and the starting direction in radians.
    None where the iteration does not settle, which can happen for nearly opposite points."""
    if p == q:
        return 0., 0.
    polar = EQUATOR * (1 - FLAT)
    u1, u2 = (math.atan((1 - FLAT) * math.tan(math.radians(x[1]))) for x in (p, q))
    s1, c1, s2, c2 = math.sin(u1), math.cos(u1), math.sin(u2), math.cos(u2)
    lon = lam = math.radians((q[0] - p[0] + 180) % 360 - 180)
    for _ in range(1000):
        sl, cl = math.sin(lam), math.cos(lam)
        ss, cs = math.hypot(c2 * sl, c1 * s2 - s1 * c2 * cl), s1 * s2 + c1 * c2 * cl
        if ss == 0:
            return 0., 0.
        sigma, sa = math.atan2(ss, cs), c1 * c2 * sl / ss
        ca2 = 1 - sa * sa
        mid = cs - 2 * s1 * s2 / ca2 if ca2 > 1e-14 else 0.
        k = FLAT / 16 * ca2 * (4 + FLAT * (4 - 3 * ca2))
        new = lon + (1 - k) * FLAT * sa * (sigma + k * ss * (mid + k * cs * (2 * mid * mid - 1)))
        if abs(new) > math.pi:
            return None
        if abs(new - lam) < 1e-13:
            break
        lam = new
    else:
        return None
    u = ca2 * (EQUATOR ** 2 - polar ** 2) / polar ** 2
    a = 1 + u / 16384 * (4096 + u * (u * (320 - 175 * u) - 768))
    b = u / 1024 * (256 + u * (u * (74 - 47 * u) - 128))
    less = b * ss * (mid + b / 4 * (cs * (2 * mid * mid - 1) - b / 6 * mid * (4 * ss * ss - 3) * (4 * mid * mid - 3)))
    return polar * a * (sigma - less), math.atan2(c2 * math.sin(new), c1 * s2 - s1 * c2 * math.cos(new))


def unit(p):
    a, b = math.radians(p[0]), math.radians(p[1])
    return math.cos(b) * math.cos(a), math.cos(b) * math.sin(a), math.sin(b)


def halfway(p, q):
    """The shortest way as the best of all ways in two halves. It also works for nearly opposite points."""
    def total(m):
        one, two = vincenty(p, m), vincenty(m, q)
        return one[0] + two[0] if one and two else 1e9
    half = math.acos(max(-1, min(1, sum(x * y for x, y in zip(unit(p), unit(q)))))) / 2
    la, lo, best = math.radians(p[1]), math.radians(p[0]), 1e9
    for turn in range(0, 360, 20):   # start half way in every direction, then go downhill
        t = math.radians(turn)
        y = math.asin(math.sin(la) * math.cos(half) + math.cos(la) * math.sin(half) * math.cos(t))
        x = lo + math.atan2(math.sin(t) * math.sin(half) * math.cos(la), math.cos(half) - math.sin(la) * math.sin(y))
        m, step = (math.degrees(x), math.degrees(y)), 8.
        d = total(m)
        while step > 1e-6 and d < best + 60:
            for dx, dy in ((step, 0), (-step, 0), (0, step), (0, -step), (step, step), (-step, -step), (step, -step), (-step, step)):
                n = (m[0] + dx, max(-89.9, min(89.9, m[1] + dy)))
                e = total(n)
                if e < d:
                    m, d = n, e
                    break
            else:
                step /= 2
        best = min(best, d)
    return best


@functools.lru_cache(None)
def distance(p, q):
    d = vincenty(p, q)
    return d[0] if d else halfway(p, q)


def northmost(p, q):
    """How far north the shortest way climbs. Clairaut: cos(latitude) x sin(direction) stays the same all the way."""
    low = math.atan((1 - FLAT) * math.tan(math.radians(p[1])))
    return math.degrees(math.acos(abs(math.sin(vincenty(p, q)[1])) * math.cos(low)))


def part1(src, page):
    part = Part(1, 'Distances on the WGS 84 ellipsoid and the time of light', 'km')
    dms = lambda d, m, s: d + m / 60 + s / 3600   # the test line in the manual of the Australian geodetic datum
    test = distance((dms(144, 25, 29.52440), -dms(37, 57, 3.72030)), (dms(143, 55, 35.38390), -dms(37, 39, 10.15610)))
    part.check('test line Flinders Peak to Buninyong, 54.972271 km', abs(test - 54.972271) < 2e-6, test)
    ids = list(src.city)
    pairs = {(a, b): distance(src.city[a], src.city[b]) for i, a in enumerate(ids) for b in ids[i + 1:]}
    failed = [k for k in pairs if not vincenty(src.city[k[0]], src.city[k[1]])]
    far = [k for k, d in pairs.items() if d > 19000]
    second = max(abs(halfway(src.city[a], src.city[b]) - pairs[a, b]) for a, b in far)
    part.check('a second method for nearly opposite cities', second < .001, second)
    part.say(f'{len(ids)} cities, {len(pairs):,} pairs. ' + (f'The formula does not settle for {len(failed)} of them, which take the second method. ' if failed else 'The formula settles for every pair. ')
             + f'For the {len(far)} pairs over 19,000 km a second method agrees within {max(1, math.ceil(second * 1e6))} mm')
    if not page:
        part.say('the values of the page are missing (see --page), so only the test lines were compared')
        return part
    far_off = [0, 0, 0]
    slow = (0, '')
    for (a, b), d in pairs.items():
        theirs, name = page['dist'][f'{a}-{b}'], f'{src.name[a]} to {src.name[b]}'
        part.compare(name + ', km', d, theirs, TOL_KM)
        part.count += 1
        gap = abs(d / C - page['light'][f'{a}-{b}'])
        slow = max(slow, (gap, name))
        for i, bad in enumerate((abs(d - theirs) > TOL_KM, gap > TOL_LIGHT, round(d) != round(theirs))):
            far_off[i] += bad
    part.check('time of light', slow[0] <= TOL_LIGHT, f'{far_off[1]} pairs, by up to {slow[0]:.4f} ms ({slow[1]})')
    part.count -= 1
    part.say(f'largest difference {part.worst * 1000:.0f} m{f" ({part.worst_name[:-4]})" if part.worst > 1e-6 else ""}; time of light {slow[0]:.4f} ms')
    part.say(f'{far_off[0]} pairs differ by more than 50 m and {far_off[1]} by more than 0.001 ms of light; {far_off[2]} print another whole kilometer')
    return part


# ---------- links, estimates and the shortest-path search
class Link:
    """One line of the map. ms runs from a to b, back from b to a."""

    def __init__(self, a, b, kind, km, ms, back=None, length=None, sea=0., name='', **flags):
        self.a, self.b, self.kind, self.km, self.ms, self.back = a, b, kind, km, ms, ms if back is None else back
        self.length, self.sea, self.name = length, sea, name
        for k in ('calculated', 'ordinary', 'quoted', 'limit', 'mixed', 'one_way', 'stops'):
            setattr(self, k, bool(flags.get(k)))

    def radio(self):
        return self.kind != 'fib' or self.mixed

    def works(self, weather):
        towers, shortwave = WEATHER[weather]
        return shortwave if self.kind == 'hf' else towers or not (self.kind == 'mw' or self.mixed)

    def about(self):
        return self.calculated or self.ordinary or self.quoted


class Route:
    def __init__(self, legs):          # legs: (link, does it run from a to b?)
        self.legs = legs
        self.ms = sum(k.ms if ahead else k.back for k, ahead in legs)

    def radio(self):
        return any(k.radio() for k, _ in self.legs)

    def label(self):
        """What stands in front of the time: 'about', 'under' or nothing."""
        return 'about' if len(self.legs) > 1 or self.legs[0][0].about() else 'under' if self.legs[0][0].limit else ''

    def places(self):
        return [self.legs[0][0].a if self.legs[0][1] else self.legs[0][0].b] + [k.b if ahead else k.a for k, ahead in self.legs]


def estimate(raw, km, detour):
    """The time of a link that nobody publishes, by the method text. Returns the length in km and the time in ms."""
    if raw['m'] == 'fib':
        if 'cab' in raw or 'cabms' in raw:      # the length or the time of the cable is known, the land ends are added
            length = raw.get('cab', raw.get('cabms', 0) * GLASS) + raw.get('land', 0) * detour['land']
        else:
            sea = raw.get('sea', 0)
            length = km * raw.get('k', sea * detour['sea'] + (1 - sea) * detour['land'])
        return length, length / GLASS
    length = km * raw.get('k', detour[raw['m']])
    return length, length / AIR


def make_links(src):
    out, joins, order = [], {}, {raw['id']: i for i, raw in enumerate(src.links)}
    for raw in sorted(src.links, key=lambda r: 'stops' in r):       # first the links with a path of their own
        a, b, km = raw['a'], raw['b'], 0.
        if 'stops' in raw:                      # the path of other links, from stop to stop: of several cables the quickest
            for p, q in zip(raw['stops'], raw['stops'][1:]):
                join = joins.get(frozenset((p, q))) if isinstance(p, str) and isinstance(q, str) else None
                km += min(join, key=lambda k: k.ms).km if join else distance(*(tuple(src.place[x] if isinstance(x, str) else x) for x in (p, q)))
        else:
            points = [src.place[a], *(tuple(v) for v in raw.get('via', [])), src.place[b]]
            km = sum(distance(p, q) for p, q in zip(points, points[1:]))
        length, ms = estimate(raw, km, src.detour)
        known = 'ms' in raw
        if known:   # the length shown with a known time: the usual detour, but no more than the time allows
            length, ms = max(km, min(length, raw['ms'] * (GLASS if raw['m'] == 'fib' else AIR))), raw['ms']
        link = Link(a, b, raw['m'], km, ms, raw.get('back'), length, raw.get('sea', 0.), raw['id'], calculated=not known, ordinary=raw.get('ord'), quoted=raw.get('qt'),
                    limit=raw.get('lim'), mixed=raw.get('hy'), one_way=raw.get('one'), stops='stops' in raw)
        out.append(link)
        if link.kind == 'fib' and not link.stops and not link.mixed:
            joins.setdefault(frozenset((a, b)), []).append(link)
    return sorted(out, key=lambda k: order[k.name])


class Network:
    def __init__(self, links):
        self.near, self.memo = {}, {}
        for k in links:
            self.near.setdefault(k.a, []).append((k.b, k, True))
            if not k.one_way:
                self.near.setdefault(k.b, []).append((k.a, k, False))

    def tree(self, start, weather):
        """Dijkstra: the quickest chain of working links from one place to every other place."""
        if (start, weather) not in self.memo:
            best, last, done, heap = {start: 0.}, {}, set(), [(0., start)]
            while heap:
                t, here = heapq.heappop(heap)
                if here in done:
                    continue
                done.add(here)
                for there, k, ahead in self.near.get(here, []):
                    if k.works(weather) and t + (k.ms if ahead else k.back) < best.get(there, math.inf):
                        best[there] = t + (k.ms if ahead else k.back)
                        last[there] = here, k, ahead
                        heapq.heappush(heap, (best[there], there))
            self.memo[start, weather] = best, last
        return self.memo[start, weather]

    def chain(self, a, b, weather):
        best, last = self.tree(a, weather)
        if b not in best:
            return None
        legs, here = [], b
        while here != a:
            before, k, ahead = last[here]
            legs.append((k, ahead))
            here = before
        return Route(legs[::-1])

    def known(self, a, b, weather):
        """Known times for the whole trip on one link, the quickest first."""
        return sorted((Route([(k, ahead)]) for there, k, ahead in self.near.get(a, []) if there == b and not k.calculated and k.works(weather)), key=lambda q: q.ms)

    @staticmethod
    def guessed(chain):
        """Which share of a chain is calculated cable."""
        return sum(k.ms if ahead else k.back for k, ahead in chain.legs if k.calculated and k.kind == 'fib') / chain.ms

    def route(self, a, b, weather, ordinary=True, quickest=True, near=1.06, far=1.10, share=.15):
        """The rule in the words of the page. A known time for the whole trip is shown if it is at most 6 % longer than the
        quickest chain, or if more than 15 % of the chain is calculated cable. If only one of the two uses radio, more than
        15 % must be calculated and the known time may be at most 10 % longer.
        Two cases were open in the first version of that text, and the page treats them like this. ordinary: a time measured
        on an ordinary network does not replace a chain with radio. quickest: if several times are known, the quickest counts."""
        chain, known = self.chain(a, b, weather), self.known(a, b, weather)
        if not known:
            return chain
        unsure, good = self.guessed(chain) > share, []
        for q in known:
            if q.radio() == chain.radio():
                fits = unsure or q.ms <= chain.ms * near
            else:
                fits = unsure and q.ms <= chain.ms * far and not (ordinary and chain.radio() and q.legs[0][0].ordinary)
            if fits:
                good.append(q)
        return (known if quickest else good)[0] if good else chain


def make_network(src):
    links = make_links(src)
    return Network(links), links


def all_routes(net, cities):
    return {w: {(a, b): net.route(a, b, w) for a in cities for b in cities if a != b} for w in WEATHER}


# ---------- part 2: the sums in the texts
def rain_loss(ghz, mm, level=True):
    """Loss in rain, dB per km: ITU-R P.838-3, equations 1 to 3 with tables 1 to 4. level: the waves swing sideways."""
    def curve(rows, m, c):
        x = math.log10(ghz)
        return sum(a * math.exp(-((x - b) / w) ** 2) for a, b, w in rows) + m * x + c
    if level:
        k = curve([(-5.33980, -.10008, 1.13098), (-.35351, 1.26970, .45400), (-.23789, .86036, .15354), (-.94158, .64552, .16817)], -.18961, .71147)
        alpha = curve([(-.14318, 1.82442, -.55187), (.29591, .77564, .19822), (.32177, .63773, .13164), (-5.37610, -.96230, 1.47828), (16.1721, -3.29980, 3.43990)], .67849, -1.95537)
    else:
        k = curve([(-3.80595, .56934, .81061), (-3.44965, -.22911, .51059), (-.39902, .73042, .11899), (.50167, 1.07319, .27195)], -.16398, .63297)
        alpha = curve([(-.07771, 2.33840, -.76284), (.56727, .95545, .54039), (-.20238, 1.14520, .26809), (-48.2991, .791669, .116226), (48.5833, .791459, .116479)], -.053739, .83433)
    return 10 ** k * mm ** alpha


def fog_loss(ghz, celsius, water):
    """Loss in fog, dB per km, for so many grams of water in a cubic meter: ITU-R P.840, double Debye model of water."""
    x = 300 / (273.15 + celsius) - 1
    e0, e2 = 77.66 + 103.3 * x, 3.52
    e1, fp = .0671 * e0, 20.20 - 146 * x + 316 * x * x
    fs = 39.8 * fp
    loss = ghz * (e0 - e1) / (fp * (1 + (ghz / fp) ** 2)) + ghz * (e1 - e2) / (fs * (1 + (ghz / fs) ** 2))
    real = (e0 - e1) / (1 + (ghz / fp) ** 2) + (e1 - e2) / (1 + (ghz / fs) ** 2) + e2
    return .819 * ghz / (loss * (1 + ((2 + real) / loss) ** 2)) * water


def zigzag(d, hops, height=MIRROR):
    """Length of a shortwave path that bounces between a round Earth and a mirror at this height."""
    half = d / hops / 2 / RADIUS
    return 2 * hops * math.sqrt(RADIUS ** 2 + (RADIUS + height) ** 2 - 2 * RADIUS * (RADIUS + height) * math.cos(half))


def printed_time(text):
    """'2.3 µs', '6 hours' or 'under 1 ns' in seconds, and the size of its last digit."""
    size = {'s': 1, 'ms': 1e-3, 'µs': 1e-6, 'ns': 1e-9, 'hours': 3600, 'days': 86400}
    m = re.fullmatch(r'(under )?([\d.,]+) (\S+)', text)
    return figure(m[2]) * size[m[3]], 10. ** -(len(m[2].split('.')[1]) if '.' in m[2] else 0) * size[m[3]], bool(m[1])


class Claims:
    """Finds a sentence of the page and compares the numbers in it with ours."""

    def __init__(self, part):
        self.part = part

    def find(self, where, pattern):
        """The sentence and the numbers in it, as they are printed."""
        m = re.search(pattern, where)
        if not m:
            self.part.lost.append(re.sub(r'\\|\(\?:|\[\\d[^]]*\]\+?|[()]', '', pattern)[:90])
            return '', []
        return f'"{m[0][:80]}"', [v.rstrip('.,') for v in m.groups()]

    def digits(self, where, pattern, *ours):
        """The printed number must be ours, rounded to the digits that are printed."""
        sentence, numbers = self.find(where, pattern)
        for shown, value in zip(numbers, ours):
            one = 10 ** (len(shown.split('.')[1]) if '.' in shown else 0)
            self.part.compare(f'{sentence}, {shown}, in units of the last digit', value * one, figure(shown) * one, .5 + 1e-6, keep=self.part.number == 2)

    def about(self, where, pattern, *ours, slack=.05):
        """A round number: ours may differ by this share."""
        sentence, numbers = self.find(where, pattern)
        for shown, value in zip(numbers, ours):
            self.part.check(sentence, abs(value / figure(shown) - 1) <= slack, f'here {value:.6g}')

    def true(self, where, pattern, test):
        """A comparison in words. The test gets the numbers in the sentence."""
        sentence, numbers = self.find(where, pattern)
        if sentence:
            self.part.check(sentence, test(*map(figure, numbers)), 'not so')


def part2(src, page, net):
    part = Part(2, 'Speeds, ideal times, wavelengths, decibels and other sums in the texts', 'last digits')
    say, at, text, lesson, method = Claims(part), src.city, src.text, src.lesson, src.method
    note = lambda key: src.note.get(key, '')
    ocean = distance(at['nyc'], at['lon'])
    cable, tower = net.route('chi', 'lon', 'both').ms, net.route('chi', 'nyc', 'clear').ms
    # speeds and ideal times
    say.digits(text, r'a thousandth of a second\. Light covers (\d+) km', C)
    say.digits(text, r'Light covers (\d+) m\b', C)
    say.digits(text, r'Light covers (\d+) cm', C / 10)
    say.digits(text, r'in air both cover about (\d+) km in a millisecond', AIR)
    say.digits(text, r'a thread of glass, light covers only about (\d+) km', GLASS)
    say.about(text, r'calculated for about ([\d,]+) km', ocean, slack=.001)
    say.digits(text, r'Microwave towers ([\d.]+) ms A radio signal in air', ocean / AIR)
    say.digits(text, r'Hollow-core fiber ([\d.]+) ms The light runs', ocean / HOLLOW)
    say.digits(text, r'Shortwave radio ([\d.]+) ms Shortwave crosses', zigzag(ocean, 2) / AIR)
    say.digits(text, r'Glass fiber ([\d.]+) ms A cable holds a bundle', ocean / GLASS)
    say.true(text, r'the glass slows light down by about a third', lambda: .3 < 1 - GLASS / C < .35)
    say.digits(method, r'speed of light in glass, ([\d.]+) km per millisecond', GLASS)
    for shown, ours in zip(re.findall(r'data-ms="([\d.]+)"', src.page), (ocean / AIR, ocean / HOLLOW, zigzag(ocean, 2) / AIR, None, ocean / GLASS)):
        if ours:
            part.compare(f'length of the bar for {shown} ms', ours, float(shown), .0051)
    say.digits(note('glass-group-index'), r'([\d.]+) km per ms in space ÷ 1\.468 = ([\d.]+)', C, GLASS)
    say.digits(note('hcf-speed'), r'covers ([\d.]+) km in a millisecond \(([\d.]+) ÷ 1\.003\)', C / 1.003, C)
    say.digits(note('radio-index-air'), r'covers ([\d.]+) km in a millisecond, about ([\d.]+)% less', AIR, 100 - 100 * AIR / C)
    # shortwave and towers
    part.compare('shortwave path factor: New York to London, two hops, 300 km high', zigzag(ocean, 2) / ocean, src.detour['hf'], .0005)
    say.digits(method, r'for towers or ([\d.]+)% for shortwave', 100 * zigzag(ocean, 2) / ocean - 100)
    say.digits(note('hf-extra-path'), r'300 km up, the path is ([\d.]+)% longer than along the ground, so the signal needs ([\d.]+) ms instead of ([\d.]+)', 100 * zigzag(ocean, 2) / ocean - 100, zigzag(ocean, 2) / AIR, ocean / AIR)
    say.about(note('hf-extra-path'), r'With a layer 400 km up it’s ([\d.]+)%', 100 * zigzag(ocean, 2, 400) / ocean - 100, slack=.01)
    say.about(text, r'in hops of up to about ([\d,]+) km', 2 * RADIUS * math.acos(RADIUS / (RADIUS + MIRROR)))
    say.digits(text, r'shortest path climbs to (\d+)° north, the other(?: one)? only to (\d+)°', northmost(at['chi'], at['tyo']), northmost(at['nyc'], at['lon']))
    say.about(note('horizon-formula'), r'two towers of 100 m can stand up to about (\d+) km apart', 2 * 4.12 * 10, slack=.01)
    # sending bits
    say.true(lesson, r'a (\d+)-bit code every (\d+) ms', lambda n, ms: n / ms == 1.2)
    say.digits(note('hf-audit-rate'), r'6 bits ÷ 0\.005 s = ([\d,]+) bits a second', 6 / .005)
    say.digits(text, r'because sending it by radio at 1\.2 kbit/s takes about (\d+) ms', 36 * 8 / 1.2)
    say.digits(text, r'Six bits are enough for (\d+) such codes', 2 ** 6)
    say.digits(note('trim-bits'), r'2 × 2 × 2 × 2 × 2 × 2 = (\d+)', 2 ** 6)
    say.true(text, r'a channel (\d+) to \d+ MHz wide\. All of shortwave, from (\d+) to (\d+) MHz, is only (\d+) MHz wide', lambda channel, low, high, width: high - low == width < channel)
    say.true(note('msg-itch-add'), r'(\d+) bytes before the price and (\d+) for the price', lambda a, b: a + b == 36)
    say.digits(note('feed-opra-plan'), r'0\.511 gigabits ÷ 0\.01 s = (\d+) Gbit/s', .511 / .01)
    bits = {k: float(n) for k, n in re.findall(r"(\w+): \[([\d.e+]+), '", src.between(src.learn, 'const MSGS = {', '};'))}
    for key, ours in (('code', 6), ('add', 36 * 8), ('fix', 150 * 8), ('burst', .511e9)):
        part.compare(f'bits of the message "{key}"', ours, bits[key], .5)
    rates = [(float(r), t) for r, t in re.findall(r", ([\d.e]+), '([\d.]+ [kMGT]bit/s)'", src.between(src.learn, 'const RATES = [', '];'))]
    size = {'kbit/s': 1e3, 'Mbit/s': 1e6, 'Gbit/s': 1e9, 'Tbit/s': 1e12}
    for rate, shown in rates:
        part.compare(f'printed rate {shown}', rate, float(shown.split()[0]) * size[shown.split()[1]], rate * 1e-9)
    if page:
        for key, n in bits.items():
            for (rate, shown), theirs in zip(rates, page['send'][key]):
                ours = n / (8e11 if rate > 1e13 else rate)     # the last three rows: one color of light at 800 Gbit/s
                value, digit, under = printed_time(theirs)
                part.check(f'time to send "{key}" at {shown}, printed {theirs}', ours < value if under else abs(ours - value) <= digit / 2 * 1.0001, f'here {ours:.4g} s')
    # waves, rain and fog
    say.digits(text, r'At 6 GHz \(6 billion swings a second\) a wave is (\d+) mm long', C / 6)
    say.digits(text, r'At 80 GHz a wave is about (\d+) mm long', C / 80)
    say.digits(note('rain-size'), r'swings 6 billion times, so one swing is (\d+) mm long\. At 80 GHz it’s ([\d.]+) mm', C / 6, C / 80)
    for ghz, loss in re.findall(r'\[(\d+), ([\d.]+)\]', re.search(r'\[\[6, [\d.]+\](?:, \[\d+, [\d.]+\])+\]', src.app)[0]):
        one = 10 ** (len(loss.split('.')[1]) if '.' in loss else 0)
        part.compare(f'rain of 50 mm an hour at {ghz} GHz, dB per km, last digits', rain_loss(float(ghz), 50) * one, float(loss) * one, .5)
    lost = lambda ghz, km: km * rain_loss(ghz, 50)
    left = lambda db: 100 * 10 ** (-db / 10)
    say.digits(text, r'an 80 GHz signal loses about (\d+)% of its power in 1 km', 100 - left(lost(80, 1)))
    say.digits(text, r'An 11 GHz signal loses as much \(about (\d+) dB\) only after 10 km', lost(11, 10))
    say.digits(text, r'A loss of 10 dB leaves one tenth of the power, (?:and )?a loss of 20 dB leaves (\d+)%', left(20))
    say.digits(note('db-meaning'), r'so 30 dB leaves ([\d.]+)%\. A loss of 3 dB leaves about half', left(30))
    say.digits(note('rain-cell-example'), r'loses about (\d+) dB per km at 80 GHz and (\d+) dB at 11 GHz\. At 6 GHz it loses only ([\d.]+) dB in 10 km', lost(80, 1), lost(11, 1), lost(6, 10))
    say.about(note('rain-cell-example'), r'so about (\d+)% of the power arrives', left(lost(6, 10)))
    say.digits(note('rain-80ghz'), r'([\d.]+) dB per km instead of ([\d.]+) at 80 GHz', rain_loss(80, 50, False), rain_loss(80, 50))
    say.digits(note('laser-fog'), r'only 200 m in the fog, a laser loses (\d+) dB per km, and at 50 m about (\d+) dB', 17 / .2, 17 / .05)
    say.true(note('hybrid-laser-radio'), r'only about (\d+) m, a radio at 80 GHz loses less than (\d+) dB per km', lambda see, limit: max(fog_loss(80, 20, .5), fog_loss(80, 0, .5)) < limit)     # thick fog holds half a gram of water
    # chips, races, orders and prices
    say.true(text, r'every incoming order by (\d+) µs, mostly with a coil of about (\d+) km of fiber', lambda us, km: .95 < km / GLASS * 1000 / us < 1)
    say.true(text + lesson, r'takes (\d+) milliseconds, that’s about ([\d,]+) times the typical lead of a race winner.*ahead by (\d+) microseconds or less', lambda ms, n, us: .9 < ms * 1000 / us / n < 1.1)
    say.true(text, r'had (\d+) races a day, about one a minute', lambda n: .9 < n / (8.5 * 60) < 1.1)
    say.true(lesson, r'bought ([\d,]+) shares at ([\d.]+) and ([\d,]+) at ([\d.]+)\. At the new price of ([\d.]+) that’s a gain of (\d+) dollars', lambda m, p, n, q, v, gain: abs((v - p) * m + (v - q) * n - gain) < 1e-6)
    say.true(lesson, r'for sale at ([\d,]+\.\d+)\. The next seller wants ([\d,]+\.\d+), so for a moment the spread is (\d+\.\d+)', lambda old, new, gap: abs(new - 5000 - gap) < 1e-9)
    say.true(lesson, r'The future went up by ([\d.]+)\. One share of the fund costs about a tenth of the index, so its value went up by about ([\d.]+) cents', lambda a, b: abs(a / 10 * 100 - b) < 1e-9)
    say.true(lesson, r'only the cable is more than (\d+) ms late', lambda late: late < net.route('chi', 'nyc', 'both').ms - tower < late + 1)
    say.true(lesson + note('do-not-race'), r'about (\d+) pounds on a trade of ([\d,]+) pounds.*cost of races at about ([\d.]+)% of a trade', lambda cost, size, share: abs(size * share / 100 - cost) < 1e-6)
    say.true(note('mw-sla'), r'allowed about (\d+) minutes a month without service: (\d+) days × (\d+) hours × ([\d.]+)%', lambda out, days, hours, share: round(days * hours * 60 * share / 100) == out)
    if page:                                                    # the order book: what an order of n shares costs
        book = {'ask': [(10.02, 300), (10.03, 500), (10.04, 700), (10.05, 1000), (10.06, 1500)], 'bid': [(10., 400), (9.99, 600), (9.98, 700), (9.97, 1100), (9.96, 1400)]}
        for side, levels in book.items():
            for n in range(100, 4001, 100):
                rest, cost = n, 0.
                for price, size_here in levels:
                    cost, rest = cost + min(rest, size_here) * price, rest - min(rest, size_here)
                part.compare(f'{side} of {n} shares, dollars', cost, page['book'][side][str(n)], 1e-6)
    # New Jersey, London, Tokyo Bay and one ocean cable
    spot = {m[1]: (float(m[3]), float(m[2])) for m in re.finditer(r"\w: \[(?=[\d.-]+, [\d.-]+, '(\w+)')([\d.]+), (-?[\d.]+)", src.between(src.app, 'const METRO = {', '\n};'))}
    us = lambda a, b, speed=C: distance(spot[a], spot[b]) / speed * 1000
    towns = ('Mahwah', 'Secaucus', 'Carteret')
    say.digits(text, r'within (\d+) km of each other', max(distance(spot[a], spot[b]) for a in towns for b in towns if a != b))
    say.digits(note('three-towns'), r'the (\d+) km from Mahwah to Carteret', distance(spot['Mahwah'], spot['Carteret']))
    metro = src.between(src.app, 'const METRO = {', '\n};')
    for city, spots, lines in re.findall(r"n: '([^']+)', p: \{(.*?)\}, l: \[(\[.*?\])\] \}", metro, flags=re.S):
        at_ = {k: (float(lo), float(la)) for k, la, lo in re.findall(r"(\w+): \[([\d.]+), (-?[\d.]+)", spots)}
        for a, b, radio, fiber in re.findall(r"\['(\w+)', '(\w+)', (\d+), (\d+)", lines):
            km = distance(at_[a], at_[b])
            for kind, time, speed in (('radio', float(radio), C), ('fiber', float(fiber), GLASS)):
                if time:
                    part.check(f'{city}, short link {a}-{b} by {kind}: {time:.0f} µs is not faster than a straight line', time >= km / speed * 1000 - 1, f'{km / speed * 1000:.0f} µs')
    say.true(note('nj-radio'), r'from (\d+) to (\d+) µs', lambda old, new: old > new > us('Mahwah', 'Carteret'))
    say.about(text, r'one second (?:on screen )?is about (\d+) microseconds in real life', 1000 / 16)    # the dots need 16 ms for 1 µs
    bay = {m[1]: (float(m[2]), float(m[3])) for m in re.finditer(r'(\w+): \[(1\d\d\.\d+), (\d\d\.\d+)', src.between(src.app, 'const BAY = {', '\n};'))}
    if page:
        part.compare('light across Tokyo Bay, µs', distance(bay['land'], bay['toy']) / C * 1000, page['bay'], .5)
    direct = distance((-75.98, 36.85), (-2.98, 43.39))          # Virginia Beach to Sopelana near Bilbao
    say.about(note('cable-longer-sea'), r'at ([\d,]+) km it’s about 10% longer than the shortest line', direct * 1.1, slack=.01)
    # other sums
    say.true(text, r'published \W{0,2}under ([\d.]+) ms\W{0,2} for New York to London is there and back\W{1,2}One way is under ([\d.]+) ms', lambda trip, one: one - .1 < trip / 2 < one)
    say.true(text, r'between (\d+) cities', lambda n: n == len(src.city))
    say.digits(text, r'We simulate ([\d,]+) satellites', PLANES * PER)
    say.digits(note('shell-1-plan'), r'(\d+) orbits with (\d+) satellites each, (\d+) km up, at an angle of (\d+) degrees', PLANES, PER, HEIGHT, TILT)
    say.true(note('delay-beyond-travel'), r'reported ([\d.]+) ms there and back.*?four trips between ground and satellite, ([\d.]+) to ([\d.]+) ms each, and halved the rest: ([\d.]+) to ([\d.]+) ms', lambda all_, short, long_, low, high: abs((all_ - 4 * long_) / 2 - low) < .051 and abs((all_ - 4 * short) / 2 - high) < .051)
    part.say(f'{part.count} sums; New York to London {ocean:.1f} km: air {ocean / AIR:.2f}, hollow {ocean / HOLLOW:.2f}, shortwave {zigzag(ocean, 2) / AIR:.2f}, glass {ocean / GLASS:.2f} ms')
    return part


# ---------- part 3: drawn paths, calculated times and the fit
def miss(cables, sea, land):
    """Mean error of the calculated times, as a logarithm: .1 is about 10 %."""
    return sum(abs(math.log(k.ms * GLASS / (k.km * (k.sea * sea + (1 - k.sea) * land)))) for k in cables) / len(cables)


def fit_detours(cables):
    """The two detours, in whole per cent, that bring the calculated times closest to the known ones."""
    return min((miss(cables, 1 + i / 100, 1 + j / 100), 1 + i / 100, 1 + j / 100) for i in range(5, 36) for j in range(25, 86))


def band(cables, sea, land):
    """Known time divided by calculated time: the limits that hold eight of ten."""
    q = sorted(k.ms * GLASS / (k.km * (k.sea * sea + (1 - k.sea) * land)) for k in cables)
    at = lambda share: q[round(share * (len(q) - 1))]
    return (1 - at(.1)) * 100, (at(.9) - 1) * 100, q


def known_cables(links):
    return [k for k in links if k.kind == 'fib' and not k.calculated and not k.mixed]


def confirmed(cables):
    return [k for k in cables if k.name.rsplit('-', 1)[0] not in NO_PATH]


def part3(src, page, links):
    part = Part(3, 'Drawn paths, calculated times and the fit of the detours', '%')
    if page:
        theirs = {k['id']: k for k in page['links']}
        for k in links:
            other = theirs.get(k.name)
            if not other:
                part.check('the page has the link', False, k.name)
                continue
            name = f'{src.title[k.a]} to {src.title[k.b]} ({k.name})'
            part.compare(f'{name}, km drawn', k.km, other['geo'], TOL_ESTIMATE, True)
            part.compare(f'{name}, km shown', k.length, other['len'], TOL_ESTIMATE, True)
            for way, ours in (('calculated ms' if k.calculated else 'ms', k.ms), ('ms on the way back', k.back)):
                part.compare(f'{name}, {way}', ours, other['ms' if ours is k.ms else 'back'], TOL_ESTIMATE, True)
        part.check('number of links', len(links) == len(page['links']), (len(links), len(page['links'])))
    slow = [k.name for k in links if min(k.ms, k.back) < distance(src.place[k.a], src.place[k.b]) / C]
    part.check('no link is faster than light', not slow, slow)
    guessed = [k for k in links if k.calculated]
    part.say(f'{len(links)} links, {len(guessed)} of them calculated ({sum(k.kind == "fib" for k in guessed)} cables, {sum(k.kind == "mw" for k in guessed)} tower lines)' + (f'; largest difference to the page: {part.largest()}' if page else ''))
    every = known_cables(links)
    used = confirmed(every)
    error, sea, land = fit_detours(used)
    theirs = src.detour['sea'], src.detour['land']
    low, high, q = band(used, *theirs)
    part.say(f'{len(every)} cables have a known time, {len(used)} of them a confirmed path. Best fit: {sea * 100 - 100:.0f} % at sea, {land * 100 - 100:.0f} % on land, mean error {error * 100:.2f} %')
    part.say(f'the page takes {theirs[0] * 100 - 100:.0f} % and {theirs[1] * 100 - 100:.0f} %, mean error {miss(used, *theirs) * 100:.2f} %; eight of ten known times lie between {low:.1f} % below and {high:.1f} % above')
    other = fit_detours(every)
    part.say(f'with all {len(every)} cables the fit gives {other[1] * 100 - 100:.0f} % and {other[2] * 100 - 100:.0f} %; the largest known time is {q[-1]:.2f} times the calculated one, {sum(v > 1.5 for v in q)} are more than half longer')
    part.check('detours at sea and on land', abs(theirs[0] - sea) < .011 and abs(theirs[1] - land) < .011, f'{sea * 100 - 100:.0f} % and {land * 100 - 100:.0f} % fit best')
    part.check('number of cables in the fit', len(used) == src.fit['n'], f'{len(used)}, page {src.fit["n"]:.0f}')
    part.check('eight of ten, % below', abs(low - src.fit['lo']) <= 1.5, f'{low:.1f}, page {src.fit["lo"]:.0f}')
    part.check('eight of ten, % above', abs(high - src.fit['hi']) <= 1.5, f'{high:.1f}, page {src.fit["hi"]:.0f}')
    return part


# ---------- part 4: routes
def part4(src, page, net, routes):
    part = Part(4, 'The quickest route for every ordered pair of cities in four kinds of weather', 'ms')
    total = sum(len(v) for v in routes.values())
    part.check('every pair of cities is connected in every weather', all(r for v in routes.values() for r in v.values()))
    fast = [(w, k) for w, v in routes.items() for k, r in v.items() if r.ms < distance(src.city[k[0]], src.city[k[1]]) / C]
    part.check('no route is faster than light', not fast, fast[:3])
    odd = [(a, b, w) for w, better in (('rain', 'clear'), ('storm', 'clear'), ('both', 'rain'), ('both', 'storm')) for (a, b), r in routes[w].items() if r.ms < routes[better][a, b].ms - 1e-9]
    part.check('no route gets faster in worse weather', not odd, odd[:3])
    part.say(f'{total:,} routes, {total // 4:,} ordered pairs of cities')
    if not page:
        part.say('the values of the page are missing (see --page), so nothing was compared')
        return part
    for w, v in routes.items():
        for (a, b), r in v.items():
            part.compare(f'{src.name[a]} to {src.name[b]}, {w}', r.ms, page['routes'][w][f'{a}-{b}'][0], TOL_ROUTE)
    part.say('largest difference: ' + part.largest())
    return part


# ---------- part 5: satellites, built from the text
def sky(t):
    """Where the satellites are t seconds after the start, seen from the turning Earth. A satellite is counted as orbit x 22 + place.
    At the start the first one stands over the equator at 0 degrees east. The text leaves this open."""
    ci, si, out = math.cos(math.radians(TILT)), math.sin(math.radians(TILT)), []
    for p in range(PLANES):
        node = 2 * math.pi * p / PLANES - SPIN * t
        cn, sn = math.cos(node), math.sin(node)
        for s in range(PER):
            u = 2 * math.pi * (s / PER + p * STAGGER / (PLANES * PER) + t / PERIOD)
            x, y = SHELL * math.cos(u), SHELL * math.sin(u)
            out.append((cn * x - sn * y * ci, sn * x + cn * y * ci, y * si))
    return out


def four(i):
    """The fixed neighbors of satellite i: in front, behind and one on each side."""
    def number(p, s):
        turns, p = divmod(p, PLANES)                    # after a full turn around the equator the stagger adds up
        return p * PER + (s + turns * STAGGER) % PER
    p, s = divmod(i, PER)
    return number(p, s + 1), number(p, s - 1), number(p + 1, s), number(p - 1, s)


def closest(stagger):
    """Closest pass of any two satellites, km: closed form for circular orbits of one size (Speckman, Lang and Boyce, 1990)."""
    best, tilt = math.inf, math.radians(TILT)
    for m in range(PLANES):
        d = 2 * math.pi * m / PLANES
        between = math.cos(tilt) ** 2 + math.sin(tilt) ** 2 * math.cos(d)       # cosine of the angle between the two orbits
        shift = 2 * math.atan2(-math.cos(tilt) * math.sin(d / 2), math.cos(d / 2))
        for n in range(PER):
            if m or n:
                phase = 2 * math.pi * (n / PER + m * stagger / (PLANES * PER)) - shift
                best = min(best, 2 * SHELL * abs(math.sin(phase / 2)) * math.sqrt((1 + between) / 2))
    return best


def in_view(sats, p):
    """The satellites that a dish at this place can use, with their distances in km."""
    x, y, z = up = unit(p)
    n = EQUATOR / math.sqrt(1 - FLAT * (2 - FLAT) * z * z)                      # sea level on the ellipsoid
    here, lowest = (n * x, n * y, n * (1 - FLAT) ** 2 * z), math.sin(math.radians(LOWEST))
    far = list(map(math.dist, sats, itertools.repeat(here)))
    return [(d, i) for i, d in enumerate(far) if d < 2000 and sum((s - h) * u for s, h, u in zip(sats[i], here, up)) >= lowest * d]


def simulate(job):
    """One moment: the shortest chain up, along the lasers and down, for every pair of cities. Runs in its own process.
    Returns two values for each pair, one with free aim and one on the grid: ms and number of satellites, or None without a satellite."""
    t, cities, pairs = job
    sats = sky(t)
    free = [[(j, d) for j, d in enumerate(map(math.dist, sats, itertools.repeat(s))) if 0 < d <= REACH] for s in sats]
    grid = [[(j, math.dist(sats[i], sats[j])) for j in four(i)] for i in range(len(sats))]
    view, ends, out = {c: in_view(sats, p) for c, p in cities.items()}, {}, {}
    for a, b in pairs:
        ends.setdefault(a, []).append(b)
    for a, others in ends.items():
        for beams in (free, grid):
            best, count = [math.inf] * len(sats), [0] * len(sats)
            for d, i in view[a]:
                best[i], count[i] = d, 1
            heap = sorted(view[a])
            while heap:                                 # Dijkstra
                d, i = heapq.heappop(heap)
                if d <= best[i]:
                    for j, w in beams[i]:
                        if d + w < best[j]:
                            best[j], count[j] = d + w, count[i] + 1
                            heapq.heappush(heap, (d + w, j))
            for b in others:
                km, n = min(((best[i] + d, count[i]) for d, i in view[b]), default=(math.inf, 0))
                out.setdefault((a, b), []).append((km / C, n) if km < math.inf else None)
    return out


def middle(values):
    """Middle value, lowest and highest of one pair. A moment without a satellite above one of the two cities is left out."""
    ms = sorted(v[0] for v in values if v)
    return statistics.median(ms), ms[0], ms[-1]


def part5(src, page, routes, jobs, others):
    part = Part(5, 'Simulated satellites, built from the text', 'ms')
    say, text, city, clear = Claims(part), src.text, src.city, routes['clear']
    far = [(a, b) for i, a in enumerate(city) for b in list(city)[i + 1:] if distance(city[a], city[b]) >= 1000]
    stored = {tuple(k.split('-')): v for k, v in src.satms.items() if set(k.split('-')) <= set(city)}
    part.check('stored pairs are all pairs from 1,000 km', set(far) == set(stored), f'{len(far)} and {len(stored)}')
    with multiprocessing.Pool(min(max(jobs, 1), 4, os.cpu_count() or 1)) as pool:
        found = pool.map(simulate, [(t, city, list(stored)) for t in MOMENTS + (OTHERS if others else [])], 1)
    def table(moments):
        """Middle value, lowest and highest with free aim, and the middle value on the grid."""
        return {k: (*middle([m[k][0] for m in moments]), middle([m[k][1] for m in moments])[0]) for k in stored}
    ours = table(found[:40])
    wrong = [0] * 4
    for (a, b), row in stored.items():
        for i, what in enumerate(('middle value', 'lowest', 'highest', 'middle value on the grid')):
            digit = .1 if row[i] >= 10 else .01         # what the page stores
            part.compare(f'{src.name[a]} to {src.name[b]}, {what}', ours[a, b][i], row[i], digit / 2 + 1e-6)
            wrong[i] += abs(ours[a, b][i] - row[i]) > digit / 2 + 1e-6
    part.say(f'{len(stored):,} pairs, 40 moments, two ways to aim the lasers. Of {4 * len(stored):,} stored values {sum(wrong) or "none"} are off by more than their last digit' + (f' (middle {wrong[0]}, lowest {wrong[1]}, highest {wrong[2]}, grid {wrong[3]})' if any(wrong) else ''))
    other = table(found[40:]) if others else {}
    for i, name in ((0, 'best case'), (3, 'grid')) if others else ():
        v = sorted(abs(other[k][i] / ours[k][i] - 1) * 100 for k in stored)
        part.say(f'with another 40 moments the middle value ({name}) changes by {v[len(v) // 2]:.2f} % for the median pair, by up to {v[int(.95 * len(v))]:.1f} % for 95 of 100 pairs, by {v[-1]:.0f} % at most')
    # what the texts say
    one = lambda a, b: (a, b) if (a, b) in ours else (b, a)
    time_of = lambda a, b, i=0: ours[one(a, b)][i]
    chain = lambda a, b, w: [m[one(a, b)][w][1] for m in found[:40]]
    say.digits(text, r'Laser satellites \(simulated\) ([\d.]+) ms', time_of('nyc', 'lon'))
    say.digits(text, r'London to Johannesburg takes ([\d.]+) ms instead of ([\d.]+)', time_of('lon', 'jnb', 3), time_of('lon', 'jnb'))
    say.digits(text, r'simulation of ([\d,]+) satellites', PLANES * PER)
    say.digits(text, r'We simulate ([\d,]+) satellites', PLANES * PER)
    say.digits(text, r'the path goes up (\d+) km', HEIGHT)
    say.about(text, r'a laser can point at any satellite up to about ([\d,]+) km away', REACH, slack=.01)
    say.about(src.note.get('laser-range', ''), r'calculates ([\d,]+) km if the beam stays 80 km above the ground', REACH, slack=.0002)
    free, grid = chain('nyc', 'lon', 0), chain('nyc', 'lon', 1)
    say.true(text, r'New York to London passes two satellites in the best case and up to (\d+) in the grid', lambda most: set(free) == {2} and max(grid) == most)
    say.true(text, r'If each of the two added (\d+) ms, the trip would take ([\d.]+) ms instead of ([\d.]+)\. Shortwave, sold as under (\d+) ms', lambda each, trip, now, limit: abs(time_of('nyc', 'lon') + 2 * each - trip) < .051 and abs(time_of('nyc', 'lon') - now) < .051 and 0 <= limit - trip < .5)
    say.true(text, r'(\d+) to (\d+) ms, a Starlink home link in the US', lambda low, high: round((25.7 - 4 * 3.6) / 2) == low and round((25.7 - 4 * 1.8) / 2) == high)
    say.digits(src.note.get('delay-beyond-travel', ''), r'halved the rest: ([\d.]+) to ([\d.]+) ms', (25.7 - 4 * 3.6) / 2 + 1e-9, (25.7 - 4 * 1.8) / 2 + 1e-9)
    wrap, extra = lambda d: abs((d + 180) % 360 - 180), {'north': [], 'east': []}
    for (a, b), v in ours.items():                      # mostly means here: at least twice as far, in km
        up, along = abs(city[a][1] - city[b][1]), wrap(city[a][0] - city[b][0]) * math.cos(math.radians((city[a][1] + city[b][1]) / 2))
        if max(up, along) >= 2 * min(up, along):
            extra['north' if up > along else 'east'].append(100 * v[3] / v[0] - 100)
    say.digits(src.note.get('grid-choice', ''), r'for ([\d,]+) pairs of cities', len(ours))
    say.digits(src.note.get('grid-choice', ''), r'mainly north to south take (\d+)% longer .{0,80}mainly east to west (\d+)% longer', *(statistics.median(v) for v in extra.values()))
    # against the best known routes
    stored_digits = lambda v: round(v, 1 if v >= 10 else 2)
    count = lambda i, lag: sum(stored_digits(ours[k][i]) + lag < clear[k].ms for k in ours)
    wins = [count(i, lag) for i in (0, 3) for lag in (0, 7.5)]
    part.say(f'faster than the best known route: {wins[0]:,} of {len(ours):,} pairs, with 7.5 ms more {wins[1]:,}; on the grid {wins[2]:,} and {wins[3]:,}')
    if page:
        for name, mine, theirs in zip(('best case', 'best case and 7.5 ms', 'grid', 'grid and 7.5 ms'), wins, page['wins']):
            part.check(f'pairs that satellites win, {name}', mine == theirs, f'{mine}, page {theirs}')
        lead = {k: clear[tuple(k.split('-'))].ms - time_of(*k.split('-')) for k in page['lead']}
        for k, theirs in page['lead'].items():
            part.compare(f'lead of the satellites, {k}', lead[k], theirs, .051)
        part.say('lead of the satellites in the list, ms: ' + ', '.join(f'{src.name[k.split("-")[0]]} to {src.name[k.split("-")[1]]} {v:.1f}' for k, v in lead.items()))
    skies = [sky(t) for t in MOMENTS]
    blind = {c: sum(not in_view(sats, p) for sats in skies) for c, p in city.items() if abs(p[1]) > 50}
    part.say('moments of the 40 without a satellite 25 degrees above the horizon: ' + (', '.join(f'{src.name[c]} {n}' for c, n in blind.items() if n) or 'none') + '. These are left out')
    low = one('nyc', 'lon')
    part.say(f'New York to London {ours[low][1]:.2f}, {ours[low][0]:.2f}, {ours[low][2]:.2f} ms (lowest, middle, highest) through {" to ".join(map(str, sorted({min(free), max(free)})))} satellites; on the grid {ours[low][3]:.2f} through {min(grid)} to {max(grid)}. London to Johannesburg {time_of("lon", "jnb"):.2f}, on the grid {time_of("lon", "jnb", 3):.2f}')
    return part


# ---------- part 6: the method text, sentence by sentence
def worked_out(text):
    """'(100 km at sea × 1.16 + 50 km on land × 1.52) ÷ 204.2 km per ms = 0.940 ms': the result of the left side, and the printed one."""
    left, right = text.replace(',', '').split('=')
    top, speed = left.split('÷')
    number = lambda t: [float(v) for v in re.findall(r'\d+(?:\.\d+)?', t)]
    value, digit, _ = printed_time(right.strip())
    return sum(math.prod(number(term)) for term in top.split('+')) / number(speed)[0], value * 1000


def part6(src, page, net, links, routes):
    part = Part(6, 'The sentences of the method text against what the page does', most=0)
    text, raw, by = src.method, {r['id']: r for r in src.links}, {k.name: k for k in links}
    name = lambda k: f'{src.title[k.a]} to {src.title[k.b]}'
    some = lambda v: '; '.join(v[:4]) + (f' and {len(v) - 4} more' if len(v) > 4 else '')
    proof = lambda k: src.proof.get(k.name, {})
    timed = lambda k: proof(k).get('t') or {}
    every, guessed = known_cables(links), [k for k in links if k.calculated]

    def row(sentence, wrong='', note=''):
        part.count += 1
        part.say(('DIFFERS  ' if wrong else 'matches  ') + sentence + (': ' + (wrong or note) if wrong or note else ''))
        if wrong:
            part.bad.append((1, sentence))

    def says(pattern, where=''):
        """Does the method text say this, or one sentence of it: the one with these words?"""
        m = re.search(r'(?:[^.]|\.\d)*' + where + r'(?:[^.]|\.\d)*', text) if where else None
        return bool(re.search(pattern, m[0] if m else '' if where else text))

    # what the labels mean
    if src.proof:
        same = rest = 0
        for k in links:
            for ms, quote in ([(timed(k)['ms'], timed(k)['p'])] if timed(k) else []) + [(c[0], c[1]) for c in proof(k).get('c', [])]:
                fits = any(abs(v / f - ms) <= .051 for v in numbers(quote) for f in (1, 2, 1000, 2000))
                same, rest = same + fits, rest + (not fits)
        row('half of a round trip', note=f'{same} quoted figures are the time shown or twice that; {rest} are words, sums or measurements without a quote, to be read by hand')
        known = [k for k in links if k.name in src.proof and not k.calculated]
        other = [f'{name(k)}, {k.ms:g} shown, {timed(k).get("ms", 0):g} in the evidence' for k in known if abs(timed(k).get('ms', 0) - k.ms) > .006]
        row('the time of a link is the time in its evidence', some(other), f'{len(known)} links')
        kind = lambda k: None if k.calculated else 'measured' if k.ordinary else 'quoted' if k.quoted else 'limit' if k.limit else 'published'
        wrong = [name(k) for k in links if k.name in src.proof and kind(k) != timed(k).get('k')]
        row('Published, Upper limit, Rough figure, Ordinary network, Calculated', f'other evidence for {some(wrong)}' if wrong else '', f'the evidence for {len(src.proof)} links is of the kind that the label says')
        private = [name(k) for k in links if k.ordinary and any(re.search('private (backbone|network)', src.papers[i], re.I) for i in timed(k).get('s', []))]
        cards = {r['id'] for r in src.links if 'public network' in r.get('op', '') and 'private network' not in r.get('op', '')}
        public = [where for where, wrong in (('the label', says('Measured [^.]*public network')), ('the cards (app.js)', 'Measured on an ordinary public network' in src.app),
                                             ('the note on “about” (app.js)', 'measured on a public network' in src.app), ('the note at the table of cities', 'measured on a public network' in src.text),
                                             ('links.js', any(k.name in cards for k in links if name(k) in private))) if wrong]
        row('Measured: which networks were timed', f'{", ".join(public)} say public, but {len(private)} times come from a table for the private network of a carrier, for example {some(private[:2])}' if private and public else '')
    wrong = [name(k) for k in links if k.name in raw and not k.calculated and not k.ordinary and 'ordinary public network' in raw[k.name].get('op', '')]
    row('Published: a number from the operator', f'the cards of {len(wrong)} published links say “Measured on an ordinary public network”: {some(wrong)}' if wrong else '')
    if page:
        wrong = [f'{src.name[a]} to {src.name[b]}, {w}' for w in routes for (a, b), r in routes[w].items() if r.label() != page['routes'][w][f'{a}-{b}'][1]]
        row('“about” and “under” in front of a time', some(wrong), f'{sum(map(len, routes.values())):,} routes')
        sums = [(k, *worked_out(k['sum'])) for k in page['links'] if k['sum']]      # whole kilometers are printed, which may cost 8 µs
        wrong = [f'the card of {name(by[k["id"]])} prints a sum that gives {ours:.4g} ms, not {shown:.4g}' for k, ours, shown in sums if abs(ours - shown) > .005 * shown + .008]
        row('Calculated: the sum is shown with the link', some(wrong), f'{len(sums)} sums give the time shown')
    # satellites (the rest of these sentences is tested in part 5)
    near = [closest(f) for f in range(PLANES)]              # for every possible stagger
    ranks = sorted(range(PLANES), key=near.__getitem__, reverse=True)
    row('the stagger that keeps all satellites farthest apart', '' if ranks[0] == STAGGER % PLANES else f'{ranks[0]} of 72, not {STAGGER}',
        f'{ranks[0]} of 72, the same as {ranks[0] - PLANES}: no two satellites pass closer than {near[ranks[0]]:.1f} km. The next best value, {ranks[1]}, gives {near[ranks[1]]:.1f} km')
    blamed = [k for k, v in src.satms.items() for d in [distance(*(src.city[c] for c in k.split('-')))] if v[0] > 1.4 * d / C and d >= 1700]
    row('why a laser chain takes a detour (the lead text in app.js)', f'{len(blamed)} trips say that “each satellite can aim only at its neighbors”, but in the best case it can aim at any other in sight' if 'can aim only at its neighbors' in src.app and blamed else '')
    # calculated times
    wrong = []
    for k in guessed:
        length = proof(k).get('km', 0)
        if k.kind == 'fib' and not {'cab', 'cabms'} & set(raw[k.name]) and .7 < length / k.length < 1.4:      # other lengths belong to much longer cables
            wrong.append(f'{name(k)}, {length:,} km published, but {k.length:,.0f} km used: {k.ms:.2f} ms instead of {length / GLASS:.2f}')
    row('a published length is used where there is one', some(wrong), f'{sum("cab" in raw[k.name] for k in guessed)} cables')
    wrong = [f'{name(k)}, {raw[k.name]["cab"]:,} km' for k in guessed if 'cab' in raw[k.name] and raw[k.name]['cab'] not in (proof(k).get('km'), *numbers(re.sub(r'(?<=\d),(?=\d{3})', '', proof(k).get('l') or '')))]
    row('the published length stands in the evidence', f'no source with this length for {some(wrong)}' if wrong else '')
    wrong = [name(k) for k in guessed if 'cabms' in raw[k.name]]
    row('a published delay of a sea cable is used too', f'for {some(wrong)}, but the text speaks only of the length' if wrong and not says(r'\b(?:delay|time)\b', 'length [^.]*of a (?:sea )?cable') else '')
    wrong = [f'{name(k)}, {100 * k.length / k.km - 100:.1f}% over the drawn path' for k in guessed if k.kind == 'mw' and abs(k.length / k.km - 1.03) > 1e-6]
    row('tower lines get 3% over the straight path', some(wrong) if wrong and not says(r'0\.5%') else '', f'{sum(k.kind == "mw" for k in guessed)} calculated tower lines')
    late = sum(v > 1.5 for v in band(confirmed(every), src.detour['sea'], src.detour['land'])[2])
    row('a few known times are more than half longer than the calculated ones', '' if 0 < late < 10 else f'{late} are', f'{late} of {len(confirmed(every))}')
    theory = [100 * float(v) - 100 for v in re.findall(r'ms: d \* (1\.\d+) / AIR', src.app)]
    wrong = [f'{v:.1f}% in app.js' for v in theory if not says(f'{v:.1f}%'.replace('.', r'\.'))]
    row('dashed lines: the straight path plus 1.5% for towers, plus 4.4% for shortwave', some(wrong) if theory else 'the numbers were not found in app.js')
    # when numbers disagree
    slow, chains = [], []
    for (a, b), (trip, _, elsewhere) in src.net.items():
        r = net.route(a, b, 'both')
        if not elsewhere and r.ms > trip / 2 * 1.01:
            (chains if len(r.legs) > 1 else slow).append(f'{src.name[a]} to {src.name[b]}, {r.ms:.2f} shown, {trip / 2:.2f} measured')
    row('an ordinary network that is more than 1% faster than an operator’s time is shown', some(slow))
    row('no chain of several links is slower than an ordinary network', some(chains), f'{len(src.net)} measured pairs of cities')
    ratio = {k.name: k.ms * GLASS / (k.km * raw[k.name].get('k', k.sea * src.detour['sea'] + (1 - k.sea) * src.detour['land'])) for k in confirmed(every)}
    slow = [f'{name(k)}, {ratio[k.name]:.2f} times' for k in every if ratio.get(k.name, 0) > 1.5 and k.ordinary]
    rest = [f'{name(k)} {ratio[k.name]:.2f}' for k in every if ratio.get(k.name, 0) > 1.5 and not k.ordinary]
    row('an ordinary network’s time of more than one and a half times our sum is not shown', some(slow), f'operators’ own times above that limit stay: {some(rest)}' if rest else '')
    other = []
    for k in guessed:
        for (a, b), (trip, _, elsewhere) in src.net.items():
            if {a, b} == {k.a, k.b} and k.kind == 'fib' and not elsewhere and trip / 2 <= 1.5 * k.ms and not {'cab', 'cabms'} & set(raw[k.name]):
                other.append(f'{name(k)}, {trip / 2:g} measured, {k.ms:.2f} shown')
    row('a known time below that limit is shown, unless the traffic took another way or the length is published', note=f'neither reason stands in the data for {some(other)}' if other else '')
    # routes over several links
    wrong = [q for q in ('6%', '15%', '10%') if not says(r'\b' + q) and not re.search(r'\b' + q, src.manual)]
    differ = lambda **rule: sum(abs(net.route(a, b, w, **rule).ms - r.ms) > TOL_ROUTE for w in routes for (a, b), r in routes[w].items())
    row('when a known time for the whole trip replaces a chain', f'the limit of {" and of ".join(wrong)} is neither in the text nor in DEVELOPMENT.md (Network.route has the whole rule)' if wrong else '',
        f'two details matter. If several times are known, the quickest counts ({differ(quickest=False)} routes). An ordinary network does not replace a chain with radio ({differ(ordinary=False)} routes)')
    early = []
    for w in routes:
        for (a, c), r in routes[w].items():
            t = 0.
            for (k, ahead), b in zip(r.legs[:-1], r.places()[1:-1]):
                t += k.ms if ahead else k.back
                if b in src.city and routes[w][a, b].ms > t + 1e-6:
                    early.append((routes[w][a, b].ms - t, 100 * routes[w][a, b].ms / t - 100, a, b))
    ms, share, a, b = max(early, default=(0., 0., 'nyc', 'lon'))
    row('a longer route can pass a city earlier than that city’s own card says', f'on the way from {src.name[a]} {src.name[b]} is passed {ms:.1f} ms earlier than the {routes["both"][a, b].ms:.1f} ms of its card' if says('slightly earlier') and share > 10 else '',
        f'{len({q[2:] for q in early})} trips, by up to {ms:.1f} ms')
    return part


# ---------- the page's own values
NODE = r"""
const fs = require('fs'), vm = require('vm'), dir = process.argv[2] + '/';
globalThis.document = { createElement() { return {}; } };
const code = ['data.js', 'links.js', 'earth.js', 'routes.js', 'satms.js', 'sat.js', 'learn.js'].map(f => fs.readFileSync(dir + f, 'utf8')).join('\n');
const app = fs.readFileSync(dir + 'lists.js', 'utf8') + fs.readFileSync(dir + 'app.js', 'utf8'), cut = r => r.exec(app)[0];
const some = [/^const num = .*$/m, /^const fmt = .*$/m, /^const kmf = .*$/m, /^const kmq = .*$/m, /const BAY = \{[\s\S]*?\n\};/, /const KSPACE = \[.*?\];/, /^function sumOf\(E\) \{[\s\S]*?\n\}/m].map(cut).join('\n');
vm.runInThisContext(code + '\n' + some + `;globalThis.X = { DATA, EDGES, SATMS, SCEN, RATES, MSGS, BAY, KSPACE, C, km, at, route, straight, long, fill, sumOf, satStats };`);
const ids = X.DATA.cities.map(c => c.id), out = { dist: {}, light: {}, routes: {}, send: {}, book: { ask: {}, bid: {} }, lead: {} };
ids.forEach((a, i) => ids.slice(i + 1).forEach(b => { out.dist[a + '-' + b] = X.km(X.at(a), X.at(b)); out.light[a + '-' + b] = X.straight(a, b).ms; }));
for (const w in X.SCEN) { out.routes[w] = {}; for (const a of ids) for (const b of ids) if (a !== b) { const r = X.route(a, b, w); out.routes[w][a + '-' + b] = [r.ms, r.est || r.sum ? 'about' : r.lim ? 'under' : '']; } }
out.links = X.EDGES.map(E => ({ id: E.id || '', a: E.a, b: E.b, ms: E.ms, back: E.back ?? E.ms, geo: E.geo, len: E.len, sum: E.est ? X.sumOf(E) : '' }));
for (const k in X.MSGS) out.send[k] = X.RATES.map(r => X.long(X.MSGS[k][0] / (r[2] > 1e13 ? 8e11 : r[2])));
for (const side of ['ask', 'bid']) for (let n = 100; n <= 4000; n += 100) out.book[side][n] = X.fill(side, n).paid;
out.bay = Math.round(X.km(X.BAY.p.land, X.BAY.p.toy) / X.C * 1000);
const all = Object.entries(X.SATMS).map(([k, v]) => [v[0], v[3], X.route(...k.split('-'), 'clear').ms]);
out.wins = [0, 1].flatMap(i => [0, 7.5].map(lag => all.filter(q => q[i] + lag < q[2]).length));
for (const k of X.KSPACE) out.lead[k] = X.route(...k.split('-'), 'clear').ms - X.satStats(...k.split('-')).ms;
process.stdout.write(JSON.stringify(out));
"""


def ask_page(folder):
    node = shutil.which('node')
    if not node:
        return None
    done = subprocess.run([node, '-', os.path.abspath(folder)], input=NODE, capture_output=True, text=True, encoding='utf8')
    if done.returncode:
        sys.exit('The code of the page does not run:\n' + done.stderr[-1500:])
    return json.loads(done.stdout)


def main():
    ask = argparse.ArgumentParser(description='Recalculates the numbers of "The latency atlas".')
    ask.add_argument('folder', nargs='?', default=os.environ.get('SRC') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src'),
                     help="the page's source folder (default: SRC, or ../src seen from this script)")
    ask.add_argument('--parts', default='1,2,3,4,5,6', help='for example 1,3')
    ask.add_argument('--page', help="file with the page's own values, made with --save")
    ask.add_argument('--save', help="write the page's own values to this file")
    ask.add_argument('--others', action='store_true', help='also simulate 40 other moments')
    ask.add_argument('--jobs', type=int, default=4, help='processes for the satellites, at most 4')
    opt = ask.parse_args()
    if not os.path.exists(os.path.join(opt.folder, 'links.js')):
        sys.exit(f'No links.js in {opt.folder}. Name the source folder of the page: SRC=FOLDER python3 {os.path.basename(__file__)}')
    begin, src = time.time(), Source(opt.folder)
    if opt.page:
        with open(opt.page, encoding='utf8') as f:
            page = json.load(f)
    else:
        page = ask_page(opt.folder)
    if opt.save and page:
        with open(opt.save, 'w', encoding='utf8') as f:
            json.dump(page, f)
    if not page:
        print('Node.js was not found and there is no --page file: only values that are printed or stored in the files are compared.')
    net, links = make_network(src)
    routes = all_routes(net, src.city)
    work = {'1': lambda: part1(src, page), '2': lambda: part2(src, page, net), '3': lambda: part3(src, page, links), '4': lambda: part4(src, page, net, routes),
            '5': lambda: part5(src, page, routes, opt.jobs, opt.others), '6': lambda: part6(src, page, net, links, routes)}
    parts = []
    for n in opt.parts.split(','):
        parts.append(work[n]())
        parts[-1].show()
    print('\nPart  compared  differ  not found  largest difference')
    for p in parts:
        print(f'{p.number:>4}  {p.count:>8,}  {len(p.bad):>6}  {len(p.lost):>9}  ' + p.largest())
    print(f'{time.time() - begin:.0f} s')
    sys.exit(1 if any(p.bad or p.lost for p in parts) else 0)


if __name__ == '__main__':
    main()
