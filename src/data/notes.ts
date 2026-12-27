// Remarks for single pairs and links.
import type { Note } from '../types.ts';

export const notes: Record<string, Note> = {
  'kyi-waw': ['The carrier RETN connects Kyiv to the world through Poland, Hungary and Moldova.', 'retnm'],
  'sel-pus': [
    'Korea trades its shares in Seoul and its futures in Busan, so firms once sent prices between the two by microwave. In 2013 the exchange asked its members not to use it. In 2016 an exchange official said that they had probably stopped.',
    ['krmw', 'krbb'],
  ],
  'sha-szx': [
    'In summer 2026 the Shanghai and Shenzhen stock exchanges closed the trading lines inside their data centers, the Chinese press reports. Lines from outside must now take at least 2 ms there and back.',
    ['cn2ms', 'cn2em'],
  ],
  'sin-syd': [
    'Both direct cables between Perth and Singapore broke in August and September 2026. They were reported repaired by November 12.',
    ['ipinfo', 'perth'],
  ],
  'hkg-szx': [
    'Since summer 2026 lines from outside into the stock exchanges of Shanghai and Shenzhen must take at least 2 ms there and back, so at least 1 ms one way. We don’t know if this applies to lines from Hong Kong.',
    'cn2em',
  ],
  'lon-sto': [
    'A microwave line, RF Nordic Express, opened here in 2020, but the company behind it was closed in 2026. McKay Brothers sells a mix of radio and cable but gives no time, so we show the time by cable.',
    ['rfne', 'rfgone', 'mksto'],
  ],
  'zrh-mil': [
    'The Swiss exchange SIX opened a tower line here in 2018, but no longer lists it.',
    ['six18', 'sixb', 'sixnow'],
  ],
  'hkg-sgn': ['Vietnam’s sea cables often break, and traffic then takes a longer route.', 'hsx'],
  'lon-jnb': [
    'A route through Lisbon is probably a little faster. The carrier Paratus advertises 123 ms between Lisbon and Johannesburg over the Equiano cable, most likely there and back.',
    'paratus',
  ],
  'nyc-lon': ['The published “under 58.95 ms” for the best cable is there and back.', ['eqx']],
  'nyc-tyo': [
    'The shortwave operator Raft also lists a direct New York to Tokyo radio link at under 53 ms. By our sum it’s faster by tower to Chicago and then by shortwave. We found no shortwave link for sale from Tokyo to New York, only test stations, so a reply crosses the Pacific by cable. Raft’s table gives 62 ms for the best cable but doesn’t name it.',
    ['raft', 'jpny'],
  ],
  'chi-nyc': [
    'In three weeks of March 2019 traders in New Jersey reacted to trades in Chicago within 4.3 ms, in every 15 minutes of market hours. Cable needs longer, so at least one tower network was working.',
    'nsdi',
  ],
  'tyo-sin': [
    'A website about sea cables gives about 30 ms one way, but we follow the operators, who give from under 31.5 to about 33 ms.',
    ['anas', 'ase', 'tel19', 'mkts'],
  ],
  'lon-dub': [
    'McKay Brothers also sells a link to crypto exchanges in Dublin, but gives no time and doesn’t say if it uses radio.',
    ['mkdub'],
  ],
  'lax-nyc': [
    'We know of no tower line from California. The only one in the west runs from Seattle to Chicago, and that way takes longer. We found nobody who sells cable and towers here as one route.',
    'gowest',
  ],
  'sfo-nyc': ['We found nobody who sells cable and towers here as one route.', 'gowest'],
  'lax-chi': [
    'We know of no tower line from California. The only one in the west runs from Seattle to Chicago, and that way takes longer.',
    'gowest',
  ],
  'fra-vie': ['The Vienna exchange has its computers in Frankfurt, so orders from Vienna go there.', 'wbfr'],
  'hel-sto': [
    'Nasdaq has the computers of all its Nordic markets near Stockholm, so orders from Helsinki go there.',
    'nqn',
  ],
  'tor-mtl': ['The futures exchange in Montreal has its computers in Markham, near Toronto.', 'mxcol'],
  'ams-mil': [
    'Euronext has the computers of its Amsterdam exchange near Bergamo, close to Milan, so orders from Amsterdam go there.',
    'enxmove',
  ],
  'chi-tyo': [
    'When the shortwave link from Chicago isn’t running, the fastest way we know is by tower to Seattle and from there by cable across the Pacific.',
    'gowest',
  ],
};

/** Doubts about a link that the card gives for every route over it. */
export const doubts: Record<string, string> = {
  'chi-sea-mw': 'We found no proof that the whole tower line between Chicago and Seattle works today.',
};
