import { DATA } from './base.ts';

// Who is at each end. dc: [exchange, where its matching engine sits]; firms are examples, not full lists.
// Hours: continuous trading by the usual timetable, local time. dst: hours while New York is on summer time. ses: sessions that one opening and one closing time cannot describe. next: [date, new closing time].
const I = (id, dc, firms, hours) =>
  Object.assign(
    DATA.cities.find((c) => c.id === id),
    { dc, firms, ...hours },
  );
const O = (mk, open, close, o) => ({ mk, open, close, ...o });
const NC = 'Data center not confirmed';
const EWIN = 'Aruba IT3 data center near Bergamo, Italy, since 2022';
const NIGHT_US =
  'Since December 2026 five exchanges, including Nasdaq, have also been open at night: 21:00 to 04:00 New York time.';
const CN = { lunch: ['11:30', '13:00'] };
const CNF = { lunch: ['11:30', '13:30'] };
const SUN5 = { days: 'Sun Mon Tue Wed Thu' };
I(
  'nyc',
  [
    ['NYSE', 'Data center of its owner ICE, Mahwah'],
    ['Nasdaq', 'Equinix NY11, Carteret'],
    ['Cboe: shares and options', 'Equinix NY5, Secaucus'],
    ['MIAX: options and shares', 'Equinix NY4, Secaucus'],
    ['Texas Stock Exchange, main computers', 'Equinix NY6, Secaucus'],
  ],
  ['Jane Street', 'Hudson River Trading', 'Goldman Sachs', 'JPMorgan', 'Two Sigma', 'Virtu Financial'],
  O('NYSE and Nasdaq shares', '09:30', '16:00', {
    more: 'Since December 2026 five exchanges, including Nasdaq, have also been open at night: 21:00 to 04:00, Sunday to Thursday.',
  }),
);
I(
  'chi',
  [
    ['CME: futures on the S&P 500, oil, gold and interest rates', 'CyrusOne data center, Aurora'],
    ['Coinbase Derivatives', 'Equinix CH4, 350 East Cermak, Chicago'],
    ['ICE Futures: Brent crude oil and other contracts', 'ICE data center, 350 East Cermak, Chicago'],
  ],
  ['Jump Trading', 'DRW', 'IMC', 'Citadel Securities', 'Optiver', 'Wolverine Trading'],
  {
    mk: 'CME futures on share indexes and interest rates',
    ses: [
      ['Sun', '17:00', '24:00'],
      ['Mon Tue Wed Thu', '00:00', '16:00'],
      ['Mon Tue Wed Thu', '17:00', '24:00'],
      ['Fri', '00:00', '16:00'],
    ],
    says: 'Sunday 17:00 to Friday 16:00, with a daily break from 16:00 to 17:00',
    more: 'Since May 2026 crypto futures have traded almost around the clock, seven days a week. CME plans to move its markets to a new Google cloud data center, also in Aurora, starting in late 2027.',
  },
);
I(
  'tor',
  [
    ['Toronto Stock Exchange (TMX)', 'TMX data center, Markham'],
    ['Nasdaq Canada', 'Equinix TR2, Toronto'],
    ['Cboe Canada', 'Equinix TR2, Toronto'],
  ],
  ['RBC', 'TD Bank', 'Scotiabank', 'BMO', 'CIBC'],
  O('Toronto Stock Exchange shares', '09:30', '16:00'),
);
I(
  'bos',
  [],
  ['Fidelity Investments', 'State Street', 'Putnam Investments'],
  O('US shares', '09:30', '16:00', { more: NIGHT_US }),
);
I(
  'was',
  [['Coinbase Exchange (crypto)', 'Amazon’s cloud in Northern Virginia (AWS us-east-1)']],
  ['Federal Reserve Board (US interest rate decisions)', 'Carlyle Group', 'Capital One'],
);
I(
  'cmh',
  [
    ['Kalshi (prediction market)', 'Traders reach it through Amazon’s cloud in Ohio (AWS us-east-2)'],
    ['Bitnomial (crypto futures)', 'Amazon’s cloud in Ohio (AWS us-east-2)'],
  ],
  [],
  {
    mk: 'Kalshi',
    ses: [
      ['Mon Tue Wed Fri Sat Sun', '00:00', '24:00'],
      ['Thu', '00:00', '03:00'],
      ['Thu', '05:00', '24:00'],
    ],
    says: 'around the clock, except Thursday 03:00 to 05:00',
  },
);
I(
  'mia',
  [],
  ['Citadel', 'Citadel Securities', 'MIAX (runs exchanges)'],
  O('US shares', '09:30', '16:00', { more: NIGHT_US }),
);
I(
  'dal',
  [
    ['Texas Stock Exchange, backup computers', 'Equinix DA11, Dallas'],
    ['NYSE Texas', NC],
  ],
  ['Goldman Sachs', 'JPMorgan (Plano)', 'Charles Schwab (Westlake)'],
  O('US shares', '08:30', '15:00', { more: NIGHT_US }),
);
I('lax', [], ['Capital Group', 'TCW Group'], O('US shares', '06:30', '13:00', { more: NIGHT_US }));
I('sfo', [], ['Wells Fargo', 'Dodge & Cox'], O('US shares', '06:30', '13:00', { more: NIGHT_US }));
I('sea', [], ['Russell Investments'], O('US shares', '06:30', '13:00', { more: NIGHT_US }));
I(
  'mex',
  [['Bolsa Mexicana de Valores (BMV) and BIVA', NC]],
  ['BBVA México', 'Banorte', 'GBM'],
  O('BMV shares', '08:30', '15:00', { dst: ['07:30', '14:00'] }),
);
I(
  'bog',
  [['Bolsa de Valores de Colombia', 'Same Equinix data center as Santiago and Lima, reported to be in Santiago']],
  [],
  O('Shares', '09:30', '16:00', { dst: ['08:30', '15:00'] }),
);
I(
  'sao',
  [['B3: shares and futures', 'B3 data center, Santana de Parnaíba']],
  ['BTG Pactual', 'Itaú BBA', 'Bradesco BBI'],
  O('Shares', '10:00', '17:55', { dst: ['10:00', '16:55'] }),
);
I(
  'scl',
  [
    [
      'nuam: the exchanges of Santiago, Lima and Bogotá',
      'One shared data center, reported to be Equinix ST1, Santiago',
    ],
  ],
  ['LarrainVial', 'Banchile', 'Bci'],
);
I(
  'bue',
  [
    ['BYMA, the stock exchange', 'BYMA data center, Buenos Aires'],
    ['A3: bonds, currencies and futures', NC],
  ],
  ['Allaria', 'Balanz', 'Cocos Capital'],
  O('Shares', '10:30', '18:00'),
);
I(
  'lon',
  [
    ['Cboe Europe (shares) and LMAX (currencies)', 'Equinix LD4, Slough'],
    [
      'ICE Futures Europe: some of its financial futures',
      'ICE data center, Basildon. ICE’s Brent crude oil futures trade in Chicago',
    ],
    ['London Stock Exchange', 'Telehouse North Two, Docklands'],
    ['London Metal Exchange', 'Digital Realty LON1, Brick Lane, Shoreditch'],
  ],
  ['XTX Markets', 'Jump Trading', 'Citadel Securities', 'Jane Street', 'G-Research'],
  O('London Stock Exchange shares', '08:00', '16:30'),
);
I(
  'dub',
  [['Euronext Dublin', EWIN]],
  ['Susquehanna (SIG)', 'Virtu Financial', 'Citadel Securities'],
  O('Shares', '08:00', '16:28'),
);
I(
  'ams',
  [['Euronext Amsterdam', EWIN]],
  ['Optiver', 'IMC', 'Flow Traders', 'Maven Securities'],
  O('Shares', '09:00', '17:30'),
);
I(
  'par',
  [['Euronext Paris', EWIN]],
  ['Capital Fund Management', 'Qube Research', 'Squarepoint', 'BNP Paribas'],
  O('Shares', '09:00', '17:30'),
);
I(
  'fra',
  [
    ['Eurex: futures on the DAX, the Euro Stoxx 50 and German government bonds', 'Equinix FR2, Frankfurt'],
    ['Xetra: shares', 'Equinix FR2, Frankfurt'],
  ],
  ['Deutsche Börse', 'Deutsche Bank', 'Commerzbank', 'European Central Bank'],
  O('Xetra shares', '09:00', '17:30', {
    more: 'The Eurex futures listed below trade from 01:10 to 22:00. Private investors can also trade shares from 08:00 to 22:00.',
  }),
);
I(
  'zrh',
  [['SIX Swiss Exchange', 'Equinix ZH4, Zurich']],
  ['UBS', 'Zürcher Kantonalbank'],
  O('Shares', '09:00', '17:20'),
);
I(
  'mil',
  [
    [
      'Euronext: Amsterdam, Brussels, Dublin, Lisbon, Milan, Oslo and Paris',
      'Aruba IT3 data center, Ponte San Pietro, near Bergamo',
    ],
  ],
  ['Intesa Sanpaolo', 'UniCredit', 'Mediobanca'],
  O('Shares', '09:00', '17:30'),
);
I(
  'mad',
  [
    [
      'BME: Spanish shares and futures',
      'BME data center, Las Rozas. A move to Equinix MD6, Alcobendas, is planned for late 2027',
    ],
  ],
  ['Santander', 'BBVA', 'CaixaBank'],
  O('Shares', '09:00', '17:30'),
);
I(
  'sto',
  [['Nasdaq’s Nordic and Baltic markets', 'STO01 data center, Upplands Väsby']],
  ['SEB', 'Handelsbanken', 'Lynx'],
  O('Stockholm shares', '09:00', '17:25'),
);
I(
  'waw',
  [['Warsaw Stock Exchange', 'Equinix WA3, Warsaw']],
  ['PKO Bank Polski', 'mBank', 'XTB'],
  O('Shares', '09:00', '16:50'),
);
I(
  'ist',
  [
    [
      'Borsa Istanbul',
      'Main data center, Istanbul. A new one was due to open in July 2026, but we don’t know if it did',
    ],
  ],
  ['Is Yatirim', 'Garanti BBVA', 'Akbank'],
  O('Shares', '10:00', '18:00'),
);
I('tlv', [['Tel Aviv Stock Exchange', 'Data center not confirmed']], ['Final', 'DRW', 'Susquehanna (SIG)'], {
  mk: 'Shares',
  ses: [
    ['Mon Tue Wed Thu', '10:00', '17:15'],
    ['Fri', '10:00', '13:35'],
  ],
  says: 'Monday to Thursday 10:00 to 17:15, Friday 10:00 to 13:35',
});
I(
  'dxb',
  [
    ['Dubai Gold and Commodities Exchange', 'Dubai, building not confirmed'],
    ['Dubai Financial Market and Nasdaq Dubai', NC],
    ['Gulf Mercantile Exchange: Oman crude oil', 'On CME’s computers in Aurora, near Chicago'],
  ],
  ['Millennium', 'Brevan Howard', 'Balyasny'],
  O('Dubai Financial Market shares', '10:00', '14:45'),
);
I(
  'ruh',
  [['Saudi Exchange', 'Tadawul Tower, Riyadh']],
  ['Al Rajhi Capital', 'Saudi National Bank', 'Riyad Bank'],
  O('Shares', '10:00', '15:00', SUN5),
);
I('cai', [['Egyptian Exchange', NC]], ['CIB', 'EFG Hermes'], O('Shares', '10:00', '14:15', SUN5));
I(
  'jnb',
  [
    ['Johannesburg Stock Exchange', 'Its own data center, Sandton'],
    ['A2X, a rival market', 'Teraco data center, as of 2018'],
  ],
  ['Standard Bank', 'RMB', 'Absa', 'Investec'],
  O('Johannesburg Stock Exchange shares', '09:00', '16:50'),
);
I('los', [['Nigerian Exchange', NC]], ['Access Bank', 'Zenith Bank', 'GTBank'], O('Shares', '09:30', '15:50'));
I(
  'nbo',
  [['Nairobi Securities Exchange', NC]],
  ['Equity Group', 'KCB Group'],
  O('Shares', '09:00', '15:00', { next: ['2027-01-04', '16:00'], more: 'From January 4, 2027 trading ends at 16:00.' }),
);
I(
  'bom',
  [
    ['National Stock Exchange (NSE)', 'Exchange Plaza, Bandra Kurla Complex'],
    ['BSE', 'P J Towers, Dalal Street'],
    ['MCX: commodity futures', 'Data center not confirmed'],
  ],
  ['Optiver', 'IMC', 'Jump Trading', 'Hudson River Trading'],
  O('NSE shares', '09:15', '15:30', {
    more: 'Since December 2026 futures and options on shares and indexes have traded until 15:45.',
  }),
);
I(
  'sin',
  [
    ['Singapore Exchange (SGX)', 'Its own data center, reported to be in Serangoon North'],
    ['LMAX (currencies)', 'Equinix SG1'],
  ],
  ['Jump Trading', 'Jane Street', 'Optiver', 'Flow Traders'],
  O('Shares', '09:00', '17:00', { lunch: ['12:00', '13:00'] }),
);
I(
  'kul',
  [
    ['Bursa Malaysia: shares', NC],
    ['Bursa Malaysia: futures', 'On CME’s computers in Aurora, near Chicago'],
  ],
  [],
  O('Shares', '09:00', '16:45', { lunch: ['12:30', '14:30'] }),
);
I('jkt', [['Indonesia Stock Exchange', NC]], []);
I(
  'bkk',
  [['Stock Exchange of Thailand', 'Its own data center, address not confirmed']],
  [],
  O('Shares', '10:00', '16:30', { lunch: ['12:30', '14:00'] }),
);
I(
  'hkg',
  [['HKEX: shares and futures', 'HKEX data center, Tseung Kwan O']],
  ['Jane Street', 'Optiver', 'IMC', 'Jump Trading', 'Flow Traders'],
  O('Shares', '09:30', '16:00', {
    lunch: ['12:00', '13:00'],
    more: 'Hang Seng index futures also trade from 17:00 to 03:00.',
  }),
);
I(
  'szx',
  [['Shenzhen Stock Exchange', 'Southern Center in Dongguan, just outside Shenzhen']],
  [],
  O('Shares', '09:30', '14:57', {
    ...CN,
    more: 'Since July 2026 you can also trade shares at the closing price from 15:05 to 15:30.',
  }),
);
I(
  'sha',
  [
    ['Shanghai Stock Exchange', 'Two data centers in Pudong: Jinqiao and Waigaoqiao'],
    ['Shanghai Futures Exchange', 'Zhangjiang data center, Pudong, as of 2018'],
    ['China Financial Futures Exchange', 'Tangzhen data center, Pudong, reported to be in use since October 2025'],
  ],
  ['Optiver', 'Jump Trading', 'Tower Research', 'Susquehanna (SIG)'],
  O('Shares', '09:30', '14:57', {
    ...CN,
    more: 'Shanghai futures also trade from 21:00: gold, silver and crude oil until 02:30, copper until 01:00.',
  }),
);
I('pek', [['Beijing Stock Exchange', NC]], ['Susquehanna (SIG)'], O('Shares', '09:30', '14:57', CN));
I(
  'tpe',
  [['Taiwan stock and futures exchanges', 'Banqiao data center, New Taipei']],
  ['Optiver'],
  O('Shares', '09:00', '13:25', { more: 'Index futures trade from 08:45 to 13:45 and from 15:00 to 05:00.' }),
);
I(
  'sel',
  [
    ['Korea Exchange: shares', 'Koscom data center, Yeouido, as of 2017'],
    ['Nextrade, a rival market', 'Trading firms connect in the KT data center, Yeouido'],
  ],
  ['IMC', 'Hudson River Trading'],
  O('Korea Exchange shares', '09:00', '15:20', {
    more: 'Since September 2026 the Korea Exchange has also traded shares from 16:00 to 20:00. Nextrade is open from 08:00 to 20:00.',
  }),
);
I(
  'tyo',
  [
    ['Tokyo Stock Exchange', '@Tokyo CC2 data center, Toyosu (Koto ward)'],
    ['Osaka Exchange: futures', 'Same building'],
    ['Binance, BitMEX, Bybit, KuCoin, OKX and other crypto exchanges', 'Amazon’s cloud in Tokyo (AWS ap-northeast-1)'],
  ],
  ['Citadel Securities', 'Susquehanna (SIG)'],
  O('Shares', '09:00', '15:25', { lunch: ['11:30', '12:30'], more: 'Index futures also trade from 17:00 to 06:00.' }),
);
I(
  'osa',
  [['Osaka Exchange: futures', 'Its computers are in Tokyo']],
  [],
  O('Index futures', '08:45', '15:40', { more: 'They also trade from 17:00 to 06:00.' }),
);
I(
  'syd',
  [
    ['ASX: shares and futures', 'Australian Liquidity Centre, Gore Hill'],
    ['TMX Australia Exchange, formerly Cboe Australia', 'Equinix SY5, Alexandria'],
  ],
  ['Optiver', 'IMC', 'Jump Trading'],
  O('ASX shares', '10:00', '16:00', {
    more: 'Index futures also trade from 17:10 to 08:00. From March to November they stop at 07:00.',
  }),
);
I(
  'osl',
  [
    ['Euronext Oslo Børs', EWIN],
    ['Nord Pool electricity futures', 'Listed at Euronext Amsterdam since February 2026'],
  ],
  [],
  O('Shares', '09:00', '16:20'),
);
I(
  'cph',
  [['Nasdaq Copenhagen', 'Nasdaq Nordic data center near Stockholm']],
  ['Danske Bank'],
  O('Shares', '09:00', '16:55'),
);
I('hel', [['Nasdaq Helsinki', 'Nasdaq Nordic data center near Stockholm']], [], O('Shares', '10:00', '18:25'));
I(
  'vie',
  [
    [
      'Vienna Stock Exchange',
      'Equinix FR2, Frankfurt, on a system shared with the exchanges in Prague, Budapest, Ljubljana and Zagreb',
    ],
  ],
  ['Erste Group', 'Raiffeisen Bank International'],
  O('Shares', '09:00', '17:30'),
);
I(
  'lis',
  [
    ['Euronext Lisbon', EWIN],
    ['OMIP: electricity futures for Spain and Portugal', 'Data center not confirmed'],
  ],
  [],
  O('Shares', '08:00', '16:30'),
);
I(
  'mtl',
  [['Montréal Exchange: futures and options', 'Data center of the Toronto Stock Exchange, Markham, near Toronto']],
  ['National Bank Capital Markets'],
  O('Index futures, main session', '09:30', '16:30', {
    more: 'Index futures and most bond futures start trading at 20:00 the evening before.',
  }),
);
I(
  'lim',
  [['Lima Stock Exchange', 'Same Equinix data center as Santiago and Bogotá, reported to be in Santiago']],
  ['Credicorp Capital'],
  O('Shares', '09:30', '15:50', { dst: ['08:30', '14:50'] }),
);
I('cpt', [['Cape Town Stock Exchange', NC]], []);
I(
  'auh',
  [
    ['Abu Dhabi Securities Exchange', NC],
    [
      'ICE Futures Abu Dhabi: Murban crude oil',
      'ICE data center, Chicago, according to ICE’s plan from before the launch',
    ],
  ],
  ['Brevan Howard', 'TCI', 'Marshall Wace', 'Balyasny'],
  O('Shares', '10:00', '14:45'),
);
I('doh', [['Qatar Stock Exchange', NC]], [], O('Shares', '09:30', '13:00', SUN5));
I(
  'kyi',
  [
    ['PFTS Stock Exchange: mostly government bonds', NC],
    ['Ukrainian Exchange, trading again since November 2026', NC],
  ],
  ['PrivatBank', 'Raiffeisen Bank', 'OTP Bank', 'ICU', 'Dragon Capital'],
  O('PFTS Stock Exchange', '10:00', '17:15', {
    more: 'These hours come from a timetable of 2020, the newest we found.',
  }),
);
I(
  'pus',
  [['Korea Exchange: futures and options', 'Busan, building not confirmed']],
  [],
  O('Index futures', '08:45', '15:45', { more: 'They also trade from 18:00 to 06:00.' }),
);
const PAUSE = 'Trading pauses from 10:15 to 10:30.';
const NIGHTF = PAUSE + ' Many contracts also trade from 21:00 to 23:00.';
I(
  'cgo',
  [['Zhengzhou Commodity Exchange', 'Its own technology center, Zhengzhou']],
  [],
  O('Futures', '09:00', '15:00', { ...CNF, more: NIGHTF }),
);
I(
  'dlc',
  [['Dalian Commodity Exchange', 'Dalian, building not confirmed']],
  [],
  O('Futures', '09:00', '15:00', { ...CNF, more: NIGHTF }),
);
I(
  'can',
  [['Guangzhou Futures Exchange', NC]],
  [],
  O('Futures', '09:00', '15:00', { ...CNF, more: PAUSE + ' There’s no night session.' }),
);
I('sgn', [['Ho Chi Minh Stock Exchange', NC]], [], O('Shares', '09:15', '14:30', CN));
I('han', [['Hanoi Stock Exchange: futures and bonds', NC]], [], O('Index futures', '09:00', '14:30', CN));
I('mnl', [['Philippine Stock Exchange', NC]], [], O('Shares', '09:30', '14:45', { lunch: ['12:00', '13:00'] }));
I('akl', [['NZX, New Zealand’s stock exchange', NC]], [], O('Shares', '10:00', '16:45'));
I('khi', [['Pakistan Stock Exchange', NC]], [], {
  mk: 'Shares',
  ses: [
    ['Mon Tue Wed Thu', '09:32', '15:30'],
    ['Fri', '09:17', '12:00'],
    ['Fri', '14:32', '16:30'],
  ],
  says: 'Monday to Thursday 09:32 to 15:30, Friday 09:17 to 12:00 and 14:32 to 16:30',
});
I('ala', [['Kazakhstan Stock Exchange', NC]], [], O('Shares', '11:30', '17:15'));
