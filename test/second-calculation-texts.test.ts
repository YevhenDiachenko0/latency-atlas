// The numbers in the texts of the page, worked out a second time. second-calculation.test.ts explains why.
import test from 'node:test';
import { cityIds, detour, pointOf } from './second-calculation/data.ts';
import {
  distance,
  IN_AIR,
  IN_GLASS,
  IN_HOLLOW_FIBER,
  LIGHT,
  MEAN_RADIUS,
  northernmostLatitude,
} from './second-calculation/earth.ts';
import { routeOf } from './second-calculation/network.ts';
import { figure, Part } from './second-calculation/part.ts';
import { HEIGHT, ORBITS, PER_ORBIT, TILT } from './second-calculation/satellites.ts';
import { draw, element, use } from './second-calculation/screen.ts';
import { fogLoss, longestHop, percentLeft, rainLoss, shortwavePath } from './second-calculation/signals.ts';
import { code, html, method, note, page, written } from './second-calculation/texts.ts';

const OCEAN = distance(pointOf('nyc'), pointOf('lon'));
const SHORTWAVE = shortwavePath(OCEAN, 2);

/** The number that stands in front of a text in the code, as in [1200, '1.2 kbit/s'] or { bits: 6, text: 'a 6-bit code' }. */
function numberBefore(text: string): number {
  const literal = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const found = new RegExp(`([\\d._]+(?:e\\d+)?),\\s*(?:\\w+: )?'${literal}'`, 'i').exec(code);
  return found ? Number(found[1].replaceAll('_', '')) : Number.NaN;
}

test('speeds and ideal times', (t) => {
  const part = new Part();
  part.digits(page, /a thousandth of a second\. Light covers (\d+) km/, LIGHT);
  part.digits(page, /Light covers (\d+) m\b/, LIGHT);
  part.digits(page, /Light covers (\d+) cm/, LIGHT / 10);
  part.digits(page, /in air both cover about (\d+) km in a millisecond/, IN_AIR);
  part.digits(page, /a thread of glass, light covers only about (\d+) km/, IN_GLASS);
  part.about(page, /calculated for about ([\d,]+) km/, OCEAN, 0.001);
  part.digits(page, /Microwave towers ([\d.]+) ms A radio signal in air/, OCEAN / IN_AIR);
  part.digits(page, /Hollow-core fiber ([\d.]+) ms The light runs/, OCEAN / IN_HOLLOW_FIBER);
  part.digits(page, /Shortwave radio ([\d.]+) ms Shortwave crosses/, SHORTWAVE / IN_AIR);
  part.digits(page, /Glass fiber ([\d.]+) ms A cable holds a bundle/, OCEAN / IN_GLASS);
  const slower = 1 - IN_GLASS / LIGHT;
  part.holds(page, /the glass slows light down by about a third/, () => slower > 0.3 && slower < 0.35);
  part.digits(method, /speed of light in glass, ([\d.]+) km per millisecond/, IN_GLASS);
  // The bars of the race: air, hollow-core fiber, shortwave, satellites (their own test checks them) and glass.
  const bars = [...html.matchAll(/data-ms="([\d.]+)"/g)].map(([, ms]) => Number(ms));
  part.compare('bar of the towers', OCEAN / IN_AIR, bars[0], 0.0051);
  part.compare('bar of the hollow-core fiber', OCEAN / IN_HOLLOW_FIBER, bars[1], 0.0051);
  part.compare('bar of the shortwave', SHORTWAVE / IN_AIR, bars[2], 0.0051);
  part.compare('bar of the glass fiber', OCEAN / IN_GLASS, bars[4], 0.0051);
  part.digits(note('glass-group-index'), /([\d.]+) km per ms in space ÷ 1\.468 = ([\d.]+)/, LIGHT, IN_GLASS);
  part.digits(note('hcf-speed'), /covers ([\d.]+) km in a millisecond \(([\d.]+) ÷ 1\.003\)/, LIGHT / 1.003, LIGHT);
  const inAir = /covers ([\d.]+) km in a millisecond, about ([\d.]+)% less/;
  part.digits(note('radio-index-air'), inAir, IN_AIR, 100 - (100 * IN_AIR) / LIGHT);
  part.finish(t);
});

test('the way of shortwave, of the shortest routes and of the towers', (t) => {
  const part = new Part();
  const longer = 100 * (SHORTWAVE / OCEAN) - 100;
  // Two hops from New York to London, 300 km high.
  part.compare('detour of shortwave', SHORTWAVE / OCEAN, detour.hf, 0.0005);
  part.digits(method, /for towers or ([\d.]+)% for shortwave/, longer);
  const path = note('hf-extra-path');
  const ms =
    /300 km up, the path is ([\d.]+)% longer than along the ground, so the signal needs ([\d.]+) ms instead of ([\d.]+)/;
  part.digits(path, ms, longer, SHORTWAVE / IN_AIR, OCEAN / IN_AIR);
  part.about(path, /With a layer 400 km up it’s ([\d.]+)%/, 100 * (shortwavePath(OCEAN, 2, 400) / OCEAN) - 100, 0.01);
  part.about(page, /in hops of up to about ([\d,]+) km/, longestHop());
  part.digits(
    note('route-latitudes'),
    /from Chicago to Tokyo climbs to (\d+)° north, the one from New York to London only to (\d+)°/,
    northernmostLatitude(pointOf('chi'), pointOf('tyo')),
    northernmostLatitude(pointOf('nyc'), pointOf('lon')),
  );
  // The air bends radio a little around the Earth, as if its radius were 4/3 as large.
  const horizon = Math.sqrt(2 * (4 / 3) * MEAN_RADIUS * 0.1);
  part.about(note('horizon-formula'), /two towers of 100 m can stand up to about (\d+) km apart/, 2 * horizon, 0.01);
  part.finish(t);
});

test('how long it takes to send a message', async (t) => {
  const part = new Part();
  const rateInWords = /with ([\d,]+) bits a second sends a (\d+)-bit code in (\d+) ms/;
  part.holds(page, rateInWords, (rate, bits, ms) => (bits / ms) * 1000 === rate);
  part.digits(note('hf-audit-rate'), /6 bits ÷ 0\.005 s = ([\d,]+) bits a second/, 6 / 0.005);
  part.digits(page, /A 36-byte message takes about (\d+) ms/, (36 * 8) / 1.2);
  part.digits(page, /Six bits are enough for (\d+) such codes/, 2 ** 6);
  part.digits(note('trim-bits'), /2 × 2 × 2 × 2 × 2 × 2 = (\d+)/, 2 ** 6);
  part.holds(
    note('hf-band') + note('mw-radio-rate'),
    /from (\d+) to (\d+) MHz, so all of it is (\d+) MHz wide.*?One channel was (\d+) to \d+ MHz wide/,
    (low, high, width, channel) => high - low === width && width < channel,
  );
  part.holds(note('msg-itch-add'), /(\d+) bytes before the price and (\d+) for the price/, (a, b) => a + b === 36);
  part.digits(note('feed-opra-plan'), /0\.511 gigabits ÷ 0\.01 s = (\d+) Gbit\/s/, 0.511 / 0.01);

  await draw('startBandwidth');
  const messages: Record<string, number> = { code: 6, add: 36 * 8, fix: 150 * 8, burst: 0.511e9 };
  const buttons = [...element('msgs').innerHTML.matchAll(/data-k="(\w+)">([^<]+)</g)];
  part.compare('number of messages', Object.keys(messages).length, buttons.length, 0);
  for (const [, key, words] of buttons) {
    part.compare(`bits of “${words}”`, messages[key], numberBefore(words), 0.5);
    use('msgs', 'click', { k: key });
    for (const [shownRate, shownTime] of ratesOnScreen()) {
      const rate = numberBefore(shownRate);
      if (key === 'code') part.compareShare(`rate ${shownRate}`, rate, inBits(shownRate), 1e-9);
      // A whole fiber or cable carries many colors of light. One message uses one of them, with 800 Gbit/s.
      const seconds = messages[key] / (rate > 1e13 ? 8e11 : rate);
      const { value, half, under } = readTime(shownTime);
      const right = under ? seconds < value : Math.abs(seconds - value) <= half * 1.0001;
      part.check(`time to send “${words}” at ${shownRate}, ${shownTime}`, right, `here ${seconds} s`);
    }
  }
  part.finish(t);
});

/** The rows of the list: a rate and the time to send the message. */
const ratesOnScreen = (): [rate: string, time: string][] =>
  [...element('rates').innerHTML.matchAll(/<em>([^<]+)<\/em>.*?<span class="tt">([^<]+)</g)].map((row) => [
    row[1],
    row[2],
  ]);

/** '10 Gbit/s' as a number of bits a second. */
function inBits(shown: string): number {
  const [number, unit] = shown.split(' ');
  return Number(number) * 1000 ** (1 + 'kMGT'.indexOf(unit[0]));
}

const SECONDS: Record<string, number> = { days: 86400, hours: 3600, s: 1, ms: 1e-3, µs: 1e-6, ns: 1e-9 };
/** '2.3 µs', '6 hours' or 'under 1 ns' in seconds, and half of its last digit. */
function readTime(shown: string): { value: number; half: number; under: boolean } {
  const [, under, number, unit] = /^(under )?([\d.,]+) (\S+)$/.exec(shown) ?? [];
  if (!number) throw new Error(`"${shown}" is no time`);
  const digits = number.split('.')[1]?.length ?? 0;
  return { value: figure(number) * SECONDS[unit], half: (10 ** -digits * SECONDS[unit]) / 2, under: !!under };
}

test('waves, rain and fog', (t) => {
  const part = new Part();
  const HEAVY = 50;
  part.digits(page, /At 6 GHz \(6 billion swings a second\) a wave is (\d+) mm long/, LIGHT / 6);
  part.digits(page, /At 80 GHz a wave is about (\d+) mm long/, LIGHT / 80);
  const swings = /swings 6 billion times, so one swing is (\d+) mm long\. At 80 GHz it’s ([\d.]+) mm/;
  part.digits(note('rain-size'), swings, LIGHT / 6, LIGHT / 80);
  // The chart of the rain: a list of pairs that starts at 6 GHz, each with a frequency and a loss in dB per km.
  const pair = String.raw`[[{]\s*(?:\w+: )?\d+,\s*(?:\w+: )?[\d.]+,?\s*[\]}]`;
  const chart = new RegExp(String.raw`[[{]\s*(?:\w+: )?6,[^\]}]*[\]}](?:,\s*${pair}){4}`).exec(code)?.[0] ?? '';
  const losses = [...chart.matchAll(/(\d+),\s*(?:\w+: )?([\d.]+)/g)];
  part.compare('number of bars in the chart of the rain', 5, losses.length, 0);
  for (const [, ghz, loss] of losses) {
    const half = 0.5 * 10 ** -(loss.split('.')[1]?.length ?? 0);
    part.compare(`rain of 50 mm an hour at ${ghz} GHz, dB per km`, rainLoss(Number(ghz), HEAVY), Number(loss), half);
  }
  const at80 = rainLoss(80, HEAVY);
  part.digits(note('rain-80ghz'), /instead of ([\d.]+) at 80 GHz/, at80);
  part.digits(
    note('rain-80ghz'),
    /([\d.]+) dB per km instead of ([\d.]+) at 80 GHz/,
    rainLoss(80, HEAVY, 'upright'),
    at80,
  );
  const tenth = /A loss of 10 dB leaves one tenth of the power, (?:and )?a loss of 20 dB leaves (\d+)%/;
  part.digits(page, tenth, percentLeft(20));
  part.digits(note('db-meaning'), /so 30 dB leaves ([\d.]+)%\. A loss of 3 dB leaves about half/, percentLeft(30));
  const cell = note('rain-cell-example');
  const threeLosses =
    /loses about (\d+) dB per km at 80 GHz and (\d+) dB at 11 GHz\. At 6 GHz it loses only ([\d.]+) dB in 10 km/;
  part.digits(cell, threeLosses, at80, rainLoss(11, HEAVY), 10 * rainLoss(6, HEAVY));
  part.about(cell, /so about (\d+)% of the power arrives/, percentLeft(10 * rainLoss(6, HEAVY)));
  // A rule of thumb: 17 dB divided by the distance in km at which you can still see.
  const laser = /only 200 m in the fog, a laser loses (\d+) dB per km, and at 50 m about (\d+) dB/;
  part.digits(note('laser-fog'), laser, 17 / 0.2, 17 / 0.05);
  // Thick fog holds half a gram of water in a cubic meter.
  const fog = Math.max(fogLoss(80, 20, 0.5), fogLoss(80, 0, 0.5));
  const radio = /only about (\d+) m, a radio at 80 GHz loses less than (\d+) dB per km/;
  part.holds(note('hybrid-laser-radio'), radio, (_see, limit) => fog < limit);
  part.finish(t);
});

test('races, orders and prices in the lessons', (t) => {
  const part = new Part();
  const same = (p: number, q: number) => Math.abs(p - q) < 1e-6;
  const coil = /every incoming order by (\d+) µs, mostly with a coil of about (\d+) km of fiber/;
  part.holds(page, coil, (us, km) => {
    const share = ((km / IN_GLASS) * 1000) / us;
    return share > 0.95 && share < 1;
  });
  // London trades for eight and a half hours a day.
  part.holds(page, /had (\d+) races a day, about one a minute/, (n) => Math.abs(n / (8.5 * 60) - 1) < 0.1);
  part.holds(
    written,
    /bought ([\d,]+) shares at \$([\d.]+) and ([\d,]+) at \$([\d.]+)\. At the new price of \$([\d.]+) that’s a gain of \$(\d+)/,
    (first, price1, second, price2, now, gain) => same((now - price1) * first + (now - price2) * second, gain),
  );
  part.holds(
    written,
    /for sale at ([\d,]+\.\d+)\. The next seller wants ([\d,]+\.\d+), so for a moment the spread is (\d+\.\d+)/,
    // The best buyer still offers 5,000.
    (_old, next, spread) => same(next - 5000, spread),
  );
  part.holds(
    written,
    /The future went up by ([\d.]+)\. One share of the fund costs about a tenth of the index, so its value went up by about ([\d.]+) cents/,
    (points, cents) => same((points / 10) * 100, cents),
  );
  const late = routeOf('chi-nyc', 'both').ms - routeOf('chi-nyc', 'clear').ms;
  part.holds(written, /only the cable is more than (\d+) ms late/, (ms) => ms < late && late < ms + 1);
  part.holds(
    written + note('do-not-race'),
    /about £(\d+) on a trade of £([\d,]+)\..*cost of races at about ([\d.]+)% of a trade/,
    (cost, size, share) => same((size * share) / 100, cost),
  );
  part.holds(
    note('mw-sla'),
    /allowed about (\d+) minutes a month without service: (\d+) days × (\d+) hours × ([\d.]+)%/,
    (out, days, hours, share) => Math.round((days * hours * 60 * share) / 100) === out,
  );
  part.finish(t);
});

test('what an order costs', async (t) => {
  const part = new Part();
  // The order book on the page: price and number of shares, the best price first.
  const book = {
    ask: [10.02, 300, 10.03, 500, 10.04, 700, 10.05, 1000, 10.06, 1500],
    bid: [10, 400, 9.99, 600, 9.98, 700, 9.97, 1100, 9.96, 1400],
  };
  element('size').value = '100';
  await draw('startCosts');
  for (const side of ['ask', 'bid'] as const) {
    use('side', 'click', { k: side });
    for (let shares = 100; shares <= 4000; shares += 100) {
      let left = shares;
      let dollars = 0;
      for (let i = 0; i < book[side].length; i += 2) {
        const taken = Math.min(left, book[side][i + 1]);
        dollars += taken * book[side][i];
        left -= taken;
      }
      use('size', 'input', { value: String(shares) });
      const bill = /You (?:pay|get) \$([\d,.]+) for ([\d,]+) shares/.exec(element('bill').innerHTML);
      const shown = bill && figure(bill[2]) === shares ? figure(bill[1]) : Number.NaN;
      part.compare(`${side === 'ask' ? 'buying' : 'selling'} ${shares} shares, dollars`, dollars, shown, 0.005);
    }
  }
  part.finish(t);
});

test('short links in New Jersey, London and Tokyo', async (t) => {
  const part = new Part();
  await draw('drawTriangles');
  await draw('drawTokyo');
  const towns = ['Mahwah', 'Secaucus', 'Carteret'];
  const widest = Math.max(...towns.flatMap((a) => towns.map((b) => distance(spot(a), spot(b)))));
  part.digits(page, /within (\d+) km of each other/, widest);
  const across = distance(spot('Mahwah'), spot('Carteret'));
  part.digits(note('three-towns'), /the (\d+) km from Mahwah to Carteret/, across);
  const label =
    /(\w+) to (\w+)(?:, (?:about )?([\d.]+) microseconds by radio)?(?:, ([\d.]+) microseconds by cable)?(?=\.|"|$)/g;
  for (const map of ['metro-nj', 'metro-ldn']) {
    const words = /aria-label="([^"]+)"/.exec(element(map).innerHTML)?.[1] ?? '';
    for (const [, a, b, radio, cable] of words.matchAll(label)) {
      const km = distance(spot(a), spot(b));
      for (const [us, speed, kind] of [[radio, LIGHT, 'radio'] as const, [cable, IN_GLASS, 'cable'] as const]) {
        if (!us) continue;
        const least = (km / speed) * 1000;
        part.check(`${a} to ${b}, ${us} µs by ${kind}`, Number(us) >= least - 1, `a straight line needs ${least} µs`);
      }
    }
  }
  const newer = /from (\d+) to (\d+) µs/;
  part.holds(note('nj-radio'), newer, (old, now) => old > now && now > (across / LIGHT) * 1000);
  // The dots need 16 ms for 1 µs.
  const slow = /one second (?:on screen )?is about (\d+) microseconds in real life/;
  part.about(page, slow, 1000 / 16);
  const bay = (distance(spot('landing'), spot('toyosu')) / LIGHT) * 1000;
  part.compare('light across Tokyo Bay, µs', bay, Number(element('bayus').textContent), 0.5);
  part.finish(t);
});

/** A place on a small map: the two numbers in front of its name in the code, or behind the name of a constant. A longitude over 90 may stand first. */
function spot(name: string): [lon: number, lat: number] {
  const found =
    new RegExp(`(-?\\d+\\.\\d+),\\s*(?:\\w+: )?(-?\\d+\\.\\d+),\\s*(?:\\w+: )?'${name}'`).exec(code) ??
    new RegExp(`const ${name}: Point = \\[(-?\\d+\\.\\d+), (-?\\d+\\.\\d+)\\]`).exec(code);
  if (!found) throw new Error(`No small map has a place "${name}"`);
  const [first, second] = [Number(found[1]), Number(found[2])];
  return Math.abs(first) > 90 ? [first, second] : [second, first];
}

test('other numbers in the texts', (t) => {
  const part = new Part();
  // From Virginia Beach to Sopelana near Bilbao, plus 10%.
  const cable = 1.1 * distance([-75.98, 36.85], [-2.98, 43.39]);
  part.about(note('cable-longer-sea'), /at ([\d,]+) km it’s about 10% longer than the shortest line/, cable, 0.01);
  part.holds(
    page,
    /published \W{0,2}under ([\d.]+) ms\W{0,2} for New York to London is there and back\W{1,2}One way is under ([\d.]+) ms/,
    (trip, oneWay) => trip / 2 < oneWay && trip / 2 > oneWay - 0.1,
  );
  part.holds(page, /between (\d+) cities/, (n) => n === cityIds.length);
  part.digits(page, /We simulate ([\d,]+) satellites/, ORBITS * PER_ORBIT);
  const plan = /(\d+) orbits with (\d+) satellites each, (\d+) km up, at an angle of (\d+) degrees/;
  part.digits(note('shell-1-plan'), plan, ORBITS, PER_ORBIT, HEIGHT, TILT);
  // Four trips between ground and satellite are part of the reported time there and back. Half of the rest is one way.
  part.holds(
    note('delay-beyond-travel'),
    /reported ([\d.]+) ms there and back.*?four trips between ground and satellite, ([\d.]+) to ([\d.]+) ms each, and halved the rest: ([\d.]+) to ([\d.]+) ms/,
    (all, short, long, low, high) =>
      Math.abs((all - 4 * long) / 2 - low) < 0.051 && Math.abs((all - 4 * short) / 2 - high) < 0.051,
  );
  part.finish(t);
});
