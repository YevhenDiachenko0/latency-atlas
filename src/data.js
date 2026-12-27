// The network. Every time is ONE WAY in milliseconds. A link without ms is estimated from its drawn length.
// Link fields: a, b ends; m medium (mw microwave, hf shortwave, fib fiber); via [lon, lat] points; ms published time;
// lim 1 = published only as "under X"; hy 1 = fiber route that also needs radio legs; op operator; src source keys; one 1 = works from a to b only; k slack over the drawn path (default: see DETOUR in routes.js, worked out by tools/fit.js).
const DATA = { cities: [], nodes: {}, edges: [], pairs: {}, src: {}, presets: [] };

DATA.src = {
  nqn: ['Nasdaq Nordic notice on its data centers, 2025', 'https://attachment.news.eu.nasdaq.com/a60a26915b8b57a628764c6c5e1f32963'],
  anas: ['Anova inside Asia, October 2026', 'https://anovafn.com/wp-content/uploads/2026/10/AFN_Data_Sheet_Update-Intra_Asia-v4.pdf'],
  tel19: ['Telstra EPL Express sheet, 2019', 'https://telstrainternational.com/content/dam/shared-component-assets/tecom/networks/global-networks/epl-express/EPL%20Express_Datasheet.PDF'],
  zenp: ['Zenlayer private backbone table, December 2026', 'https://www.zenlayer.com/global-network/performance/'],
  sixnow: ['SIX connectivity page, 2026', 'https://www.six-group.com/en/products-services/the-swiss-stock-exchange/trading/trading-platform/connectivity.html'],
  rfgone: ['Allabolag company data on RF Nordic Express', 'https://www.allabolag.se/foretag/rf-nordic-express-ab/stockholm/-/5592214562'],
  mxcol: ['Montréal Exchange, connection and testing', 'https://m-x.ca/en/trading/connectivity/connection-and-testing'],
  krbb: ['Smallake blog, quoting Bloomberg of August 9, 2016 (in Korean)', 'https://smallake.kr/?p=23285'],
  wbfr: ['Vienna exchange emergency playbook', 'https://www.wienerborse.at/uploads/u/cms/files/technology/emergency-playbook.pdf'],
  cn2em: ['Eastmoney on the 2 ms rule, 2026', 'https://finance.eastmoney.com/a/202607283823501831.html'],
  ipinfo: ['IPinfo, state of the internet 2026', 'https://ipinfo.io/reports/state-of-the-internet-2026'],
  zen: ['Zenlayer public internet table, December 2026', 'https://www.zenlayer.com/global-network/performance/'],
  retnm: ['RETN network map, December 2026', 'https://rtt.retn.net/'],
  cn2ms: ['CLS on the new rule for exchange data lines, 2026', 'https://www.cls.cn/detail/2472292'],
  perth: ['Light Reading on the Perth cable break, 2026', 'https://www.lightreading.com/cable-technology/asc-cable-break-disrupts-key-australia-singapore-route'],
  hsx: ['VnExpress on Vietnam’s cable faults, 2026', 'https://e.vnexpress.net/news/tech/vietnam-innovation/4th-undersea-cable-failure-disrupts-vietnam-internet-services-5114439.html'],
  sixb: ['SIX microwave to Bergamo, 2022', 'https://www.six-group.com/en/newsroom/news/the-swiss-stock-exchange/2022/microwave-network-bergamo.html'],
  six18: ['SIX and 12H, 2018', 'https://six-group.com/en/newsroom/archive/2018/20180503-12H-start.html'],
  rfne: ['SIX on RF Nordic Express, 2020', 'https://six-group.com/en/newsroom/news/the-swiss-stock-exchange/2020/microwave-nordics-golive.html'],
  enxmove: ['Euronext, data center move completed, June 2022', 'https://www.euronext.com/en/about/media/euronext-press-releases/successful-completion-migration-euronexts-core-data-centre'],
  mksto: ['McKay London to Stockholm, 2024', 'https://hedgeweek.com/mckay-brothers-launches-fastest-london-stockholm-private-bandwidth'],
  mkdub: ['McKay Tokyo, London and Dublin, 2025', 'https://www.businesswirechina.com/en/news/56508.html'],
  jpny: ['JJ1WTL on the Ermis station, 2025', 'https://jj1wtl.seesaa.net/article/519392776.html'],
  krmw: ['Korea Exchange notice, October 31, 2013', 'http://www.smallake.kr/wp-content/uploads/2015/04/microwave.pdf'],
  raft: ['Raft Technologies route table', 'https://raft-tech.com/hf_shortwave-adoption/'],
  eqx: ['Equinix on Hibernia Express, 2015', 'https://www.prnewswire.com/news-releases/equinix-connects-hibernia-express-sub-sea-cable-between-new-york-and-london-300170989.html'],
  paratus: ['Paratus, carrier services, 2026', 'https://paratus.africa/services/carrier-services/'],
  gowest: ['McKay Brothers and Go West, 2025', 'https://www.quincy-data.com/media/20251218-mckay-brothers-teams-with-go-west'],
  ase: ['Submarine Networks on the ASE cable', 'https://submarinenetworks.com/en/systems/intra-asia/ase'],
  mkts: ['McKay Tokyo to Singapore, 2016', 'https://www.prnewswire.com/news-releases/mckay-brothers-slashes-latency-between-tokyo-and-singapore-300363739.html'],
  aws: ['AWS and Avelacom measurements, 2026', 'https://aws.amazon.com/blogs/industries/ultra-low-latency-cross-region-crypto-trading-with-avelacom-and-aws/'],
  hours: ['Raft on link availability, 2024', 'https://raft-tech.com/bulletin/record-high-availability/'],
  nsdi: ['Bhattacherjee et al., NSDI 2022', 'https://files.usenix.org/s3fs-public/cdn/nsdi22spring_prepub_bhattacherjee.pdf'],
  cping: ['CloudPing table for Amazon regions, 2026', 'https://www.cloudping.co/'],
  az: ['Microsoft Azure latency table, 2026', 'https://learn.microsoft.com/en-us/azure/networking/azure-network-latency'],
};

// Junctions that are not trading centers: landing points and overland hubs.
DATA.nodes = {
  mrs: [5.35, 43.30, 'Marseille'], alx: [29.90, 31.20, 'Alexandria'], suz: [32.55, 29.95, 'Suez'], jed: [38.90, 21.50, 'Jeddah'], adn: [44.60, 11.95, 'Gulf of Aden'], fjr: [56.38, 25.15, 'Fujairah'],
  che: [80.27, 13.08, 'Chennai'], for: [-38.50, -3.75, 'Fortaleza'], sns: [-8.87, 37.96, 'Sines'], lua: [13.20, -8.90, 'Luanda'], mtz: [31.75, -28.95, 'Mtunzini'], mba: [39.67, -4.05, 'Mombasa'],
  hil: [-122.98, 45.52, 'Hillsboro, Oregon'], per: [115.86, -31.95, 'Perth'], gum: [144.80, 13.45, 'Guam'],
  mow: [37.62, 55.75, 'Moscow'], nsk: [82.93, 55.03, 'Novosibirsk'], irk: [104.30, 52.29, 'Irkutsk'], khv: [135.07, 48.48, 'Khabarovsk'], kho: [80.40, 44.20, 'Khorgos'], xia: [108.94, 34.34, 'Xi’an']
};

DATA.presets = ['nyc-lon', 'chi-nyc', 'lax-nyc', 'nyc-tyo', 'lon-fra', 'chi-tyo', 'lon-sin', 'ams-mil', 'syd-chi', 'lon-jnb', 'kyi-lon'];
const Y = (id, n, lat, lon, tier, r, tz, o) => DATA.cities.push({ id, n, lat, lon, tier, r, tz, ...o });
Y('nyc', 'New York', 40.78, -74.07, 1, 'Americas', 'America/New_York', { site: 'New York (New Jersey)', mk: 'NYSE and Nasdaq', open: '09:30', close: '16:00' });
Y('chi', 'Chicago', 41.80, -88.24, 1, 'Americas', 'America/Chicago', { site: 'Chicago (Aurora)' });
Y('tor', 'Toronto', 43.82, -79.34, 2, 'Americas', 'America/Toronto', { site: 'Toronto (Markham)' }); Y('bos', 'Boston', 42.36, -71.06, 2, 'Americas', 'America/New_York', {}); Y('was', 'Washington', 39.04, -77.49, 2, 'Americas', 'America/New_York', { site: 'Ashburn' }); Y('cmh', 'Columbus', 40.03, -83.00, 3, 'Americas', 'America/New_York', { site: 'Columbus, Ohio' }); Y('mia', 'Miami', 25.78, -80.19, 2, 'Americas', 'America/New_York', {}); Y('dal', 'Dallas', 32.80, -96.82, 2, 'Americas', 'America/Chicago', {}); Y('lax', 'Los Angeles', 34.05, -118.26, 2, 'Americas', 'America/Los_Angeles', {}); Y('sfo', 'San Francisco', 37.36, -121.95, 2, 'Americas', 'America/Los_Angeles', { site: 'San Francisco area (Santa Clara)' }); Y('sea', 'Seattle', 47.61, -122.34, 2, 'Americas', 'America/Los_Angeles', {}); Y('mex', 'Mexico City', 19.43, -99.13, 2, 'Americas', 'America/Mexico_City', {}); Y('bog', 'Bogotá', 4.65, -74.10, 3, 'Americas', 'America/Bogota', {}); Y('sao', 'São Paulo', -23.45, -46.92, 1, 'Americas', 'America/Sao_Paulo', { site: 'São Paulo (Santana de Parnaíba)' }); Y('scl', 'Santiago', -33.45, -70.67, 3, 'Americas', 'America/Santiago', {}); Y('bue', 'Buenos Aires', -34.60, -58.38, 3, 'Americas', 'America/Argentina/Buenos_Aires', {});
Y('lon', 'London', 51.52, -0.63, 1, 'Europe', 'Europe/London', { site: 'London (Slough)' }); Y('dub', 'Dublin', 53.35, -6.26, 3, 'Europe', 'Europe/Dublin', {}); Y('ams', 'Amsterdam', 52.37, 4.90, 1, 'Europe', 'Europe/Amsterdam', {}); Y('par', 'Paris', 48.87, 2.35, 2, 'Europe', 'Europe/Paris', {}); Y('fra', 'Frankfurt', 50.12, 8.74, 1, 'Europe', 'Europe/Berlin', {}); Y('zrh', 'Zurich', 47.39, 8.52, 2, 'Europe', 'Europe/Zurich', {}); Y('mil', 'Milan', 45.70, 9.58, 2, 'Europe', 'Europe/Rome', { site: 'Milan (Bergamo)' }); Y('mad', 'Madrid', 40.42, -3.70, 2, 'Europe', 'Europe/Madrid', {}); Y('sto', 'Stockholm', 59.50, 17.92, 2, 'Europe', 'Europe/Stockholm', { site: 'Stockholm (Upplands Väsby)' }); Y('waw', 'Warsaw', 52.23, 21.01, 3, 'Europe', 'Europe/Warsaw', {}); Y('ist', 'Istanbul', 41.08, 29.02, 2, 'Europe', 'Europe/Istanbul', {});
Y('osl', 'Oslo', 59.91, 10.75, 3, 'Europe', 'Europe/Oslo', {}); Y('cph', 'Copenhagen', 55.68, 12.57, 3, 'Europe', 'Europe/Copenhagen', {}); Y('hel', 'Helsinki', 60.17, 24.94, 3, 'Europe', 'Europe/Helsinki', {}); Y('vie', 'Vienna', 48.21, 16.37, 3, 'Europe', 'Europe/Vienna', {}); Y('lis', 'Lisbon', 38.72, -9.14, 3, 'Europe', 'Europe/Lisbon', {});
Y('mtl', 'Montreal', 45.50, -73.57, 3, 'Americas', 'America/Toronto', {}); Y('lim', 'Lima', -12.05, -77.04, 3, 'Americas', 'America/Lima', {});
Y('cpt', 'Cape Town', -33.92, 18.42, 3, 'Middle East and Africa', 'Africa/Johannesburg', {}); Y('auh', 'Abu Dhabi', 24.45, 54.38, 3, 'Middle East and Africa', 'Asia/Dubai', {}); Y('doh', 'Doha', 25.29, 51.53, 3, 'Middle East and Africa', 'Asia/Qatar', {});
Y('kyi', 'Kyiv', 50.45, 30.52, 3, 'Europe', 'Europe/Kyiv', {});
Y('pus', 'Busan', 35.18, 129.04, 3, 'Asia and Pacific', 'Asia/Seoul', {}); Y('cgo', 'Zhengzhou', 34.75, 113.62, 3, 'Asia and Pacific', 'Asia/Shanghai', {}); Y('dlc', 'Dalian', 38.91, 121.61, 3, 'Asia and Pacific', 'Asia/Shanghai', {}); Y('can', 'Guangzhou', 23.13, 113.26, 3, 'Asia and Pacific', 'Asia/Shanghai', {}); Y('sgn', 'Ho Chi Minh City', 10.78, 106.70, 3, 'Asia and Pacific', 'Asia/Ho_Chi_Minh', {}); Y('han', 'Hanoi', 21.03, 105.85, 3, 'Asia and Pacific', 'Asia/Ho_Chi_Minh', {}); Y('mnl', 'Manila', 14.55, 121.05, 3, 'Asia and Pacific', 'Asia/Manila', {});
Y('akl', 'Auckland', -36.85, 174.76, 3, 'Asia and Pacific', 'Pacific/Auckland', {}); Y('khi', 'Karachi', 24.85, 67.00, 3, 'Asia and Pacific', 'Asia/Karachi', {}); Y('ala', 'Almaty', 43.24, 76.89, 3, 'Asia and Pacific', 'Asia/Almaty', {});
Y('tlv', 'Tel Aviv', 32.08, 34.78, 3, 'Middle East and Africa', 'Asia/Jerusalem', {}); Y('dxb', 'Dubai', 25.15, 55.22, 1, 'Middle East and Africa', 'Asia/Dubai', {}); Y('ruh', 'Riyadh', 24.76, 46.64, 2, 'Middle East and Africa', 'Asia/Riyadh', {}); Y('cai', 'Cairo', 30.05, 31.24, 3, 'Middle East and Africa', 'Africa/Cairo', {}); Y('jnb', 'Johannesburg', -26.10, 28.06, 1, 'Middle East and Africa', 'Africa/Johannesburg', {}); Y('los', 'Lagos', 6.45, 3.39, 2, 'Middle East and Africa', 'Africa/Lagos', {}); Y('nbo', 'Nairobi', -1.27, 36.81, 3, 'Middle East and Africa', 'Africa/Nairobi', {});
Y('bom', 'Mumbai', 19.07, 72.87, 1, 'Asia and Pacific', 'Asia/Kolkata', {}); Y('sin', 'Singapore', 1.30, 103.79, 1, 'Asia and Pacific', 'Asia/Singapore', { site: 'Singapore (Equinix SG1)' }); Y('kul', 'Kuala Lumpur', 3.14, 101.69, 3, 'Asia and Pacific', 'Asia/Kuala_Lumpur', {}); Y('jkt', 'Jakarta', -6.21, 106.85, 3, 'Asia and Pacific', 'Asia/Jakarta', {}); Y('bkk', 'Bangkok', 13.76, 100.50, 3, 'Asia and Pacific', 'Asia/Bangkok', {}); Y('hkg', 'Hong Kong', 22.28, 114.27, 1, 'Asia and Pacific', 'Asia/Hong_Kong', {}); Y('szx', 'Shenzhen', 22.60, 114.02, 2, 'Asia and Pacific', 'Asia/Shanghai', {}); Y('sha', 'Shanghai', 31.23, 121.50, 1, 'Asia and Pacific', 'Asia/Shanghai', {}); Y('pek', 'Beijing', 39.90, 116.40, 2, 'Asia and Pacific', 'Asia/Shanghai', {}); Y('tpe', 'Taipei', 25.04, 121.56, 2, 'Asia and Pacific', 'Asia/Taipei', {}); Y('sel', 'Seoul', 37.52, 126.93, 2, 'Asia and Pacific', 'Asia/Seoul', {}); Y('tyo', 'Tokyo', 35.68, 139.77, 1, 'Asia and Pacific', 'Asia/Tokyo', {}); Y('osa', 'Osaka', 34.69, 135.50, 3, 'Asia and Pacific', 'Asia/Tokyo', {}); Y('syd', 'Sydney', -33.82, 151.18, 1, 'Asia and Pacific', 'Australia/Sydney', {});

// Ordinary carrier and cloud networks: average ROUND TRIP in ms, and the source.
DATA.net = {
  "akl-mex": [166, "az", "The Mexican end is in Querétaro, about 180 km northwest of Mexico City"],
  "syd-mex": [178, "az", "The Mexican end is in Querétaro, about 180 km northwest of Mexico City"],
  "sea-mex": [71.5, "az", "The ends are in Quincy, about 190 km east of Seattle, and in Querétaro, about 180 km northwest of Mexico City"],
  "mex-tyo": [145, "az", "The Mexican end is in Querétaro, about 180 km northwest of Mexico City"],
  "mad-mex": [120, "az", "The Mexican end is in Querétaro, about 180 km northwest of Mexico City"],
  "mad-doh": [86, "az"],
  "waw-tlv": [57.5, "az"],
  "vie-tlv": [46, "az"],
  "mad-tlv": [56, "az"],
  "sfo-mex": [52, "az", "The ends are somewhere in California and in Querétaro, about 180 km northwest of Mexico City"],
  "dub-cph": [20, "az"],
  "cph-waw": [20, "az"],
  "sto-waw": [25, "az", "The Swedish end is in Gävle, about 160 km north of Stockholm"],
  "lon-kyi": [40.12, "ripe:82181227:6562"],
  "ams-kyi": [35.17, "ripe:82181227:7821"],
  "sto-kyi": [38.84, "ripe:82181227:7612"],
  "hel-kyi": [33.52, "ripe:82181227:7494"],
  "cph-kyi": [39.52, "ripe:82181227:7419"],
  "osl-kyi": [44.9, "ripe:82181227:7406"],
  "lis-kyi": [58.54, "ripe:82181227:6328"],
  "ala-kyi": [117.55, "ripe:82181227:7843"],
  "ruh-kyi": [109.95, "ripe:82181227:7009"],
  "was-kyi": [115.58, "ripe:82181227:6588"],
  "chi-kyi": [128.92, "ripe:82181227:6629"],
  "mia-kyi": [138.77, "ripe:82181227:6643"],
  "bom-kyi": [148.87, "ripe:82181227:7674"],
  "lax-kyi": [175.85, "ripe:82181227:7614"],
  "hkg-kyi": [209.2, "ripe:82181227:7292"],
  "osa-kyi": [254.83, "ripe:82181227:7558"],
  "syd-kyi": [274.17, "ripe:82181227:7830"],
  "sel-kyi": [288.64, "ripe:82181227:6792"],
  "vie-kyi": [21.85, "ripe:82181227:7225"],
  "waw-kyi": [14.25, "ripe:82181227:6731"],
  "fra-kyi": [31.98, "ripe:82181227:6940"],
  "ist-kyi": [60.07, "ripe:82181227:6662"],
  "par-kyi": [37.53, "ripe:82181227:7042"],
  "zrh-kyi": [39.49, "ripe:82181227:7143"],
  "mil-kyi": [33.32, "ripe:82181227:6663"],
  "mad-kyi": [55.52, "ripe:82181227:6668"],
  "dub-kyi": [43.2, "ripe:82181227:6965"],
  "nyc-kyi": [109.84, "ripe:82181227:6644"],
  "dxb-kyi": [144.85, "ripe:82181227:6994"],
  "sin-kyi": [178.34, "ripe:82181227:6996"],
  "tyo-kyi": [247.64, "ripe:82181227:7563"],
  "jnb-kyi": [189.17, "ripe:82181227:6569"],
  "sel-pus": [8, "az"],
  "osa-pus": [13, "az"],
  "tyo-pus": [21, "az"],
  "sin-pus": [65, "az"],
  "pek-cgo": [9, "zenp"],
  "szx-cgo": [23, "zenp"],
  "hkg-cgo": [25, "zenp"],
  "hkg-can": [3, "zenp"],
  "szx-can": [2, "zenp"],
  "sha-can": [22, "zenp"],
  "pek-can": [30, "zenp"],
  "hkg-sgn": [25.8, "ripe:80341969:7030"],
  "sin-sgn": [34, "zen"],
  "tyo-sgn": [103, "zen"],
  "bkk-sgn": [59, "zen"],
  "hkg-han": [20.16, "ripe:29716323:7810"],
  "sin-han": [58, "zen"],
  "tyo-han": [102, "zen"],
  "sgn-han": [22, "zen"],
  "hkg-mnl": [18, "zen"],
  "sin-mnl": [37, "zen"],
  "tyo-mnl": [77, "zen"],
  "tpe-mnl": [35, "zen"],
  "syd-akl": [28, "az"],
  "sin-akl": [119, "az"],
  "tyo-akl": [128, "az"],
  "sin-khi": [109, "zen"],
  "ruh-khi": [42, "zen"],
  "dxb-khi": [68, "zen"],
  "lon-khi": [123, "zen"],
  "fra-ala": [96, "zen"],
  "lon-ala": [102, "zen"],
  "osl-sto": [8.26, "ripe:130046737:6868"],
  "osl-cph": [13, "az"],
  "lon-cph": [21, "az"],
  "fra-cph": [15, "az"],
  "nyc-cph": [83.2, "ripe:23870642:6714"],
  "lon-hel": [35, "zenp"],
  "hel-cph": [15.31, "ripe:82183514:7494"],
  "fra-vie": [14, "az"],
  "vie-mil": [15, "az"],
  "vie-waw": [16, "az"],
  "zrh-vie": [17, "az"],
  "lon-vie": [28, "az"],
  "lis-mad": [14.66, "ripe:137277732:7017"],
  "lon-lis": [33.87, "ripe:18366037:7647"],
  "par-lis": [29.41, "ripe:137277732:6960"],
  "ams-lis": [35.79, "ripe:10590227:6563"],
  "mil-lis": [35.65, "ripe:10590227:6763"],
  "fra-lis": [38.47, "ripe:20757786:7647"],
  "lon-cpt": [135.8, "cping"],
  "par-cpt": [139.6, "cping"],
  "fra-cpt": [146.6, "cping"],
  "jnb-cpt": [20, "az"],
  "tor-mtl": [8.34, "ripe:135906941:7682"],
  "nyc-mtl": [11.2, "ripe:20369125:6725"],
  "chi-mtl": [19.03, "ripe:20369125:6629"],
  "bos-mtl": [13.31, "ripe:20369125:6875"],
  "lon-mtl": [79.05, "cping"],
  "dxb-auh": [6, "az"],
  "lon-auh": [97, "az"],
  "fra-auh": [97, "az"],
  "sin-auh": [81.5, "az"],
  "doh-auh": [13, "az"],
  "dxb-doh": [15, "az"],
  "lon-doh": [88, "az"],
  "fra-doh": [88, "az"],
  "sin-doh": [92, "az"],
  "lim-scl": [31, "ripe:25563037:65389"],
  "mia-lim": [64, "zen"],
  "nyc-lim": [100, "zen"],
  "sao-lim": [77, "zen"],
  "nyc-bos": [6.79, "ripe:23161539:6875"],
  "nyc-was": [6, "zen"],
  "nyc-mia": [35, "zen"],
  "nyc-dal": [42, "zen"],
  "nyc-lax": [64, "zen"],
  "lax-sea": [29, "zen"],
  "sfo-sea": [24, "az", "The ends are somewhere in California and in Quincy, about 190 km east of Seattle"],
  "sfo-dal": [35, "az", "The ends are somewhere in California and Texas"],
  "nyc-sfo": [67, "zen"],
  "nyc-sea": [57, "zen"],
  "nyc-chi": [17, "zen"],
  "nyc-tor": [14, "zen"],
  "nyc-sao": [116, "zen"],
  "nyc-mex": [61, "zen", "Zenlayer has sites in Mexico City and in Querétaro, about 185 km away, and doesn’t say which one this is"],
  "nyc-bog": [75.09, "ripe:29786041:6978"],
  "nyc-scl": [133.69, "ripe:29594666:7124"],
  "nyc-bue": [157, "zen"],
  "chi-was": [19, "az"],
  "chi-mia": [39.45, "ripe:22586801:7550"],
  "chi-dal": [22, "zen"],
  "chi-lax": [52, "zen"],
  "chi-sfo": [51, "zen"],
  "chi-sea": [42, "zen"],
  "chi-tor": [11, "zen"],
  "chi-sao": [135, "zen"],
  "chi-mex": [45, "zen", "Zenlayer has sites in Mexico City and in Querétaro, about 185 km away, and doesn’t say which one this is"],
  "chi-bog": [97, "zen"],
  "chi-scl": [138, "zen"],
  "chi-bue": [162, "zen"],
  "mia-dal": [38, "zen"],
  "mia-sao": [110, "zen"],
  "mia-mex": [50, "zen", "Zenlayer has sites in Mexico City and in Querétaro, about 185 km away, and doesn’t say which one this is"],
  "mia-bog": [53, "zen"],
  "mia-scl": [100, "zen"],
  "mia-bue": [120, "zen"],
  "mia-lax": [65, "zen"],
  "sao-scl": [50.77, "ripe:25259597:7308"],
  "sao-bue": [28, "zen"],
  "sao-bog": [120, "zen"],
  "sao-mex": [156, "az", "The Mexican end is in Querétaro, about 180 km northwest of Mexico City. The Brazilian end is somewhere in São Paulo State"],
  "dal-mex": [26, "zen", "Zenlayer has sites in Mexico City and in Querétaro, about 185 km away, and doesn’t say which one this is"],
  "lon-fra": [13.55, "cping"],
  "lon-ams": [7, "zen"],
  "lon-par": [7, "zen"],
  "lon-zrh": [23, "az"],
  "lon-dub": [12, "az"],
  "lon-sto": [24, "zen"],
  "lon-mad": [25, "az"],
  "lon-waw": [29, "az"],
  "lon-ist": [51.19, "ripe:21992845:6662"],
  "lon-dxb": [112, "az"],
  "zrh-dxb": [92, "az"],
  "mil-dxb": [106.5, "az"],
  "lon-ruh": [89, "zen"],
  "lon-cai": [60, "zen"],
  "lon-jnb": [163.5, "az"],
  "lon-los": [104.28, "ripe:29786034:7805"],
  "lon-nbo": [166, "zen"],
  "lon-bom": [113.6, "cping"],
  "lon-sin": [167, "az"],
  "lon-tlv": [59.5, "az"],
  "lon-mil": [27, "az"],
  "fra-ams": [7, "zen"],
  "fra-par": [10, "zen"],
  "fra-zrh": [9, "az"],
  "fra-sto": [22, "zen"],
  "fra-mad": [26, "az"],
  "fra-waw": [23, "az"],
  "fra-ist": [38.49, "ripe:29556743:7836"],
  "fra-tlv": [55, "az"],
  "fra-dxb": [100, "az"],
  "fra-ruh": [76, "zen"],
  "fra-cai": [54, "zen"],
  "fra-jnb": [165.5, "az"],
  "fra-los": [117.13, "ripe:29556743:7805"],
  "fra-nbo": [159, "zen"],
  "fra-bom": [127.5, "cping"],
  "fra-sin": [166.5, "az"],
  "dxb-sin": [83, "az"],
  "dxb-jnb": [103, "az"],
  "tyo-sin": [68, "aws"],
  "tyo-tpe": [34.5, "cping"],
  "tyo-osa": [11, "az"],
  "hkg-bom": [95.65, "cping"],
  "sha-szx": [20, "zenp"],
  "sin-jkt": [16, "az"],
  "sin-bkk": [28.48, "cping"],
  "sin-tpe": [54, "zen"],
  "chi-tyo": [138, "zen"],
  "nyc-tyo": [153, "zen"],
  "was-tyo": [150.2, "aws"],
  "sea-tyo": [104, "zen"],
  "lax-tyo": [100, "zen"],
  "lax-hkg": [147, "zen"],
  "lax-sin": [169, "zen"],
  "lax-syd": [147.32, "ripe:86245838:6727"],
  "nyc-hkg": [202, "zen"],
  "nyc-sin": [230, "zen"],
  "nyc-syd": [202.26, "ripe:23870642:7323"],
  "lon-tyo": [214.1, "cping"],
  "fra-tyo": [231.9, "cping"],
  "lon-hkg": [201.9, "cping"],
  "fra-hkg": [195.2, "cping"],
  "lon-syd": [265.7, "cping"],
  "fra-syd": [266.5, "az"],
  "nyc-fra": [85, "zen"],
  "tyo-hkg": [52.7, "cping"],
  "tyo-sel": [34.2, "cping"],
  "tyo-syd": [110.5, "cping"],
  "tyo-bom": [136.9, "cping"],
  "tyo-jkt": [84.5, "cping"],
  "tyo-kul": [75.4, "cping"],
  "hkg-sin": [36, "az"],
  "hkg-sel": [38.5, "cping"],
  "sin-bom": [53, "zen"],
  "sin-kul": [7.05, "cping"],
  "sin-syd": [93.7, "cping"]};

// Who is at each end. dc: [exchange, where its matching engine sits]; firms are examples, not full lists.
// Hours: continuous trading by the usual timetable, local time. dst: hours while New York is on summer time. ses: sessions that one opening and one closing time cannot describe. next: [date, new closing time].
const I = (id, dc, firms, hours) => Object.assign(DATA.cities.find(c => c.id === id), { dc, firms, ...hours }), O = (mk, open, close, o) => ({ mk, open, close, ...o });
const NC = 'Data center not confirmed', EWIN = 'Aruba IT3 data center near Bergamo, Italy, since 2022', NIGHT_US = 'Since December 2026 five exchanges, including Nasdaq, have also been open at night: 21:00 to 04:00 New York time.', CN = { lunch: ['11:30', '13:00'] }, CNF = { lunch: ['11:30', '13:30'] }, SUN5 = { days: 'Sun Mon Tue Wed Thu' };
I('nyc', [['NYSE', 'Data center of its owner ICE, Mahwah'], ['Nasdaq', 'Equinix NY11, Carteret'], ['Cboe: shares and options', 'Equinix NY5, Secaucus'], ['MIAX: options and shares', 'Equinix NY4, Secaucus'], ['Texas Stock Exchange, main computers', 'Equinix NY6, Secaucus']], ['Goldman Sachs', 'Hudson River Trading', 'Jane Street', 'JPMorgan', 'Two Sigma', 'Virtu Financial'], O('NYSE and Nasdaq shares', '09:30', '16:00', { more: 'Since December 2026 five exchanges, including Nasdaq, have also been open at night: 21:00 to 04:00, Sunday to Thursday.' }));
I('chi', [['CME: futures on the S&P 500, oil, gold and interest rates', 'CyrusOne data center, Aurora'], ['Coinbase Derivatives', 'Equinix CH4, 350 East Cermak, Chicago'], ['ICE Futures: Brent crude oil and other contracts', 'ICE data center, 350 East Cermak, Chicago']], ['Citadel Securities', 'DRW', 'IMC', 'Jump Trading', 'Optiver', 'Wolverine Trading'], { mk: 'CME futures on share indexes and interest rates', ses: [['Sun', '17:00', '24:00'], ['Mon Tue Wed Thu', '00:00', '16:00'], ['Mon Tue Wed Thu', '17:00', '24:00'], ['Fri', '00:00', '16:00']], says: 'Sunday 17:00 to Friday 16:00, with a daily break from 16:00 to 17:00', more: 'Since May 2026 crypto futures have traded almost around the clock, seven days a week. CME plans to move its markets to a new Google cloud data center, also in Aurora, starting in late 2027.' });
I('tor', [['Toronto Stock Exchange (TMX)', 'TMX data center, Markham'], ['Nasdaq Canada', 'Equinix TR2, Toronto'], ['Cboe Canada', 'Equinix TR2, Toronto']], ['BMO', 'CIBC', 'RBC', 'Scotiabank', 'TD Bank'], O('Toronto Stock Exchange shares', '09:30', '16:00'));
I('bos', [], ['Fidelity Investments', 'Putnam Investments', 'State Street'], O('US shares', '09:30', '16:00', { more: NIGHT_US }));
I('was', [['Coinbase Exchange (crypto)', 'Amazon’s cloud in Northern Virginia (AWS us-east-1)']], ['Capital One', 'Carlyle Group', 'Federal Reserve Board (US interest rate decisions)']);
I('cmh', [['Kalshi (prediction market)', 'Traders reach it through Amazon’s cloud in Ohio (AWS us-east-2)'], ['Bitnomial (crypto futures)', 'Amazon’s cloud in Ohio (AWS us-east-2)']], [], { mk: 'Kalshi', ses: [['Mon Tue Wed Fri Sat Sun', '00:00', '24:00'], ['Thu', '00:00', '03:00'], ['Thu', '05:00', '24:00']], says: 'around the clock, except Thursday 03:00 to 05:00' });
I('mia', [], ['Citadel', 'Citadel Securities', 'MIAX (runs exchanges)'], O('US shares', '09:30', '16:00', { more: NIGHT_US }));
I('dal', [['Texas Stock Exchange, backup computers', 'Equinix DA11, Dallas'], ['NYSE Texas', NC]], ['Charles Schwab (Westlake)', 'Goldman Sachs', 'JPMorgan (Plano)'], O('US shares', '08:30', '15:00', { more: NIGHT_US }));
I('lax', [], ['Capital Group', 'TCW Group'], O('US shares', '06:30', '13:00', { more: NIGHT_US })); I('sfo', [], ['Dodge & Cox', 'Wells Fargo'], O('US shares', '06:30', '13:00', { more: NIGHT_US })); I('sea', [], ['Russell Investments'], O('US shares', '06:30', '13:00', { more: NIGHT_US }));
I('mex', [['Bolsa Mexicana de Valores (BMV) and BIVA', NC]], ['Banorte', 'BBVA México', 'GBM'], O('BMV shares', '08:30', '15:00', { dst: ['07:30', '14:00'] })); I('bog', [['Bolsa de Valores de Colombia', 'Same Equinix data center as Santiago and Lima, reported to be in Santiago']], [], O('Shares', '09:30', '16:00', { dst: ['08:30', '15:00'] }));
I('sao', [['B3: shares and futures', 'B3 data center, Santana de Parnaíba']], ['Bradesco BBI', 'BTG Pactual', 'Itaú BBA'], O('Shares', '10:00', '17:55', { dst: ['10:00', '16:55'] }));
I('scl', [['nuam: the exchanges of Santiago, Lima and Bogotá', 'One shared data center, reported to be Equinix ST1, Santiago']], ['Banchile', 'Bci', 'LarrainVial']); I('bue', [['BYMA, the stock exchange', 'BYMA data center, Buenos Aires'], ['A3: bonds, currencies and futures', NC]], ['Allaria', 'Balanz', 'Cocos Capital'], O('Shares', '10:30', '18:00'));
I('lon', [['Cboe Europe (shares) and LMAX (currencies)', 'Equinix LD4, Slough'], ['ICE Futures Europe: some of its financial futures', 'ICE data center, Basildon. ICE’s Brent crude oil futures trade in Chicago'], ['London Stock Exchange', 'Telehouse North Two, Docklands'], ['London Metal Exchange', 'Digital Realty LON1, Brick Lane, Shoreditch']], ['Citadel Securities', 'G-Research', 'Jane Street', 'Jump Trading', 'XTX Markets'], O('London Stock Exchange shares', '08:00', '16:30'));
I('dub', [['Euronext Dublin', EWIN]], ['Citadel Securities', 'Susquehanna (SIG)', 'Virtu Financial'], O('Shares', '08:00', '16:28'));
I('ams', [['Euronext Amsterdam', EWIN]], ['Da Vinci', 'Flow Traders', 'IMC', 'Maven Securities', 'Optiver'], O('Shares', '09:00', '17:30'));
I('par', [['Euronext Paris', EWIN]], ['BNP Paribas', 'Capital Fund Management', 'Qube Research', 'Squarepoint'], O('Shares', '09:00', '17:30'));
I('fra', [['Eurex: futures on the DAX, the Euro Stoxx 50 and German government bonds', 'Equinix FR2, Frankfurt'], ['Xetra: shares', 'Equinix FR2, Frankfurt']], ['Commerzbank', 'Deutsche Bank', 'Deutsche Börse', 'European Central Bank'], O('Xetra shares', '09:00', '17:30', { more: 'The Eurex futures listed below trade from 01:10 to 22:00. Private investors can also trade shares from 08:00 to 22:00.' }));
I('zrh', [['SIX Swiss Exchange', 'Equinix ZH4, Zurich']], ['UBS', 'Zürcher Kantonalbank'], O('Shares', '09:00', '17:20'));
I('mil', [['Euronext: Amsterdam, Brussels, Dublin, Lisbon, Milan, Oslo and Paris', 'Aruba IT3 data center, Ponte San Pietro, near Bergamo']], ['Intesa Sanpaolo', 'Mediobanca', 'UniCredit'], O('Shares', '09:00', '17:30'));
I('mad', [['BME: Spanish shares and futures', 'BME data center, Las Rozas. A move to Equinix MD6, Alcobendas, is planned for late 2027']], ['BBVA', 'CaixaBank', 'Santander'], O('Shares', '09:00', '17:30')); I('sto', [['Nasdaq’s Nordic and Baltic markets', 'STO01 data center, Upplands Väsby']], ['Handelsbanken', 'Lynx', 'SEB'], O('Stockholm shares', '09:00', '17:25'));
I('waw', [['Warsaw Stock Exchange', 'Equinix WA3, Warsaw']], ['mBank', 'PKO Bank Polski', 'XTB'], O('Shares', '09:00', '16:50')); I('ist', [['Borsa Istanbul', 'Main data center, Istanbul. A new one was due to open in July 2026, but we don’t know if it did']], ['Akbank', 'Garanti BBVA', 'Is Yatirim'], O('Shares', '10:00', '18:00'));
I('tlv', [['Tel Aviv Stock Exchange', 'Data center not confirmed']], ['DRW', 'Final', 'Susquehanna (SIG)'], { mk: 'Shares', ses: [['Mon Tue Wed Thu', '10:00', '17:15'], ['Fri', '10:00', '13:35']], says: 'Monday to Thursday 10:00 to 17:15, Friday 10:00 to 13:35' }); I('dxb', [['Dubai Gold and Commodities Exchange', 'Dubai, building not confirmed'], ['Dubai Financial Market and Nasdaq Dubai', NC], ['Gulf Mercantile Exchange: Oman crude oil', 'On CME’s computers in Aurora, near Chicago']], ['Balyasny', 'Brevan Howard', 'Millennium'], O('Dubai Financial Market shares', '10:00', '14:45'));
I('ruh', [['Saudi Exchange', 'Tadawul Tower, Riyadh']], ['Al Rajhi Capital', 'Riyad Bank', 'Saudi National Bank'], O('Shares', '10:00', '15:00', SUN5)); I('cai', [['Egyptian Exchange', NC]], ['CIB', 'EFG Hermes'], O('Shares', '10:00', '14:15', SUN5)); I('jnb', [['Johannesburg Stock Exchange', 'Its own data center, Sandton'], ['A2X, a rival market', 'Teraco data center, as of 2018']], ['Absa', 'Investec', 'RMB', 'Standard Bank'], O('Johannesburg Stock Exchange shares', '09:00', '16:50'));
I('los', [['Nigerian Exchange', NC]], ['Access Bank', 'GTBank', 'Zenith Bank'], O('Shares', '09:30', '15:50')); I('nbo', [['Nairobi Securities Exchange', NC]], ['Equity Group', 'KCB Group'], O('Shares', '09:00', '15:00', { next: ['2027-01-04', '16:00'], more: 'From January 4, 2027 trading ends at 16:00.' }));
I('bom', [['National Stock Exchange (NSE)', 'Exchange Plaza, Bandra Kurla Complex'], ['BSE', 'P J Towers, Dalal Street'], ['MCX: commodity futures', 'Data center not confirmed']], ['Hudson River Trading', 'IMC', 'Jump Trading', 'Optiver'], O('NSE shares', '09:15', '15:30', { more: 'Since December 2026 futures and options on shares and indexes have traded until 15:45.' })); I('sin', [['Singapore Exchange (SGX)', 'Its own data center, reported to be in Serangoon North'], ['LMAX (currencies)', 'Equinix SG1']], ['Flow Traders', 'Jane Street', 'Jump Trading', 'Optiver'], O('Shares', '09:00', '17:00', { lunch: ['12:00', '13:00'] }));
I('kul', [['Bursa Malaysia: shares', NC], ['Bursa Malaysia: futures', 'On CME’s computers in Aurora, near Chicago']], [], O('Shares', '09:00', '16:45', { lunch: ['12:30', '14:30'] })); I('jkt', [['Indonesia Stock Exchange', NC]], []); I('bkk', [['Stock Exchange of Thailand', 'Its own data center, address not confirmed']], [], O('Shares', '10:00', '16:30', { lunch: ['12:30', '14:00'] }));
I('hkg', [['HKEX: shares and futures', 'HKEX data center, Tseung Kwan O']], ['Flow Traders', 'IMC', 'Jane Street', 'Jump Trading', 'Optiver'], O('Shares', '09:30', '16:00', { lunch: ['12:00', '13:00'], more: 'Hang Seng index futures also trade from 17:00 to 03:00.' })); I('szx', [['Shenzhen Stock Exchange', 'Southern Center in Dongguan, just outside Shenzhen']], [], O('Shares', '09:30', '14:57', { ...CN, more: 'Since July 2026 you can also trade shares at the closing price from 15:05 to 15:30.' }));
I('sha', [['Shanghai Stock Exchange', 'Two data centers in Pudong: Jinqiao and Waigaoqiao'], ['Shanghai Futures Exchange', 'Zhangjiang data center, Pudong, as of 2018'], ['China Financial Futures Exchange', 'Tangzhen data center, Pudong, reported to be in use since October 2025']], ['Jump Trading', 'Optiver', 'Susquehanna (SIG)', 'Tower Research'], O('Shares', '09:30', '14:57', { ...CN, more: 'Shanghai futures also trade from 21:00: gold, silver and crude oil until 02:30, copper until 01:00.' })); I('pek', [['Beijing Stock Exchange', NC]], ['Susquehanna (SIG)'], O('Shares', '09:30', '14:57', CN));
I('tpe', [['Taiwan stock and futures exchanges', 'Banqiao data center, New Taipei']], ['Optiver'], O('Shares', '09:00', '13:25', { more: 'Index futures trade from 08:45 to 13:45 and from 15:00 to 05:00.' })); I('sel', [['Korea Exchange: shares', 'Koscom data center, Yeouido, as of 2017'], ['Nextrade, a rival market', 'Trading firms connect in the KT data center, Yeouido']], ['Hudson River Trading', 'IMC'], O('Korea Exchange shares', '09:00', '15:20', { more: 'Since September 2026 the Korea Exchange has also traded shares from 16:00 to 20:00. Nextrade is open from 08:00 to 20:00.' }));
I('tyo', [['Tokyo Stock Exchange', '@Tokyo CC2 data center, Toyosu (Koto ward)'], ['Osaka Exchange: futures', 'Same building'], ['Binance, BitMEX, Bybit, KuCoin, OKX and other crypto exchanges', 'Amazon’s cloud in Tokyo (AWS ap-northeast-1)']], ['Citadel Securities', 'Susquehanna (SIG)'], O('Shares', '09:00', '15:25', { lunch: ['11:30', '12:30'], more: 'Index futures also trade from 17:00 to 06:00.' })); I('osa', [['Osaka Exchange: futures', 'Its computers are in Tokyo']], [], O('Index futures', '08:45', '15:40', { more: 'They also trade from 17:00 to 06:00.' }));
I('syd', [['ASX: shares and futures', 'Australian Liquidity Centre, Gore Hill'], ['TMX Australia Exchange, formerly Cboe Australia', 'Equinix SY5, Alexandria']], ['IMC', 'Jump Trading', 'Optiver'], O('ASX shares', '10:00', '16:00', { more: 'Index futures also trade from 17:10 to 08:00. From March to November they stop at 07:00.' }));
I('osl', [['Euronext Oslo Børs', EWIN], ['Nord Pool electricity futures', 'Euronext Amsterdam, launched February 2, fully open since March 16, 2026']], [], O('Shares', '09:00', '16:20'));
I('cph', [['Nasdaq Copenhagen', 'Nasdaq Nordic data center near Stockholm']], ['Danske Bank'], O('Shares', '09:00', '16:55'));
I('hel', [['Nasdaq Helsinki', 'Nasdaq Nordic data center near Stockholm']], [], O('Shares', '10:00', '18:25'));
I('vie', [['Vienna Stock Exchange', 'Equinix FR2, Frankfurt, on a system shared with the exchanges in Prague, Budapest, Ljubljana and Zagreb']], ['Erste Group', 'Raiffeisen Bank International'], O('Shares', '09:00', '17:30'));
I('lis', [['Euronext Lisbon', EWIN], ['OMIP: electricity futures for Spain and Portugal', 'Data center not confirmed']], [], O('Shares', '08:00', '16:30'));
I('mtl', [['Montréal Exchange: futures and options', 'Data center of the Toronto Stock Exchange, Markham, near Toronto']], ['National Bank Capital Markets'], O('Index futures, main session', '09:30', '16:30', { more: 'Index futures and most bond futures start trading at 20:00 the evening before.' }));
I('lim', [['Lima Stock Exchange', 'Same Equinix data center as Santiago and Bogotá, reported to be in Santiago']], ['Credicorp Capital'], O('Shares', '09:30', '15:50', { dst: ['08:30', '14:50'] }));
I('cpt', [['Cape Town Stock Exchange', NC]], []);
I('auh', [['Abu Dhabi Securities Exchange', NC], ['ICE Futures Abu Dhabi: Murban crude oil', 'ICE data center, Chicago, according to ICE’s plan from before the launch']], ['Balyasny', 'Brevan Howard', 'Marshall Wace', 'TCI'], O('Shares', '10:00', '14:45'));
I('doh', [['Qatar Stock Exchange', NC]], [], O('Shares', '09:30', '13:00', SUN5));
I('kyi', [['PFTS Stock Exchange: mostly government bonds', NC], ['Ukrainian Exchange, trading again since November 2026', NC]], ['Dragon Capital', 'ICU', 'OTP Bank', 'PrivatBank', 'Raiffeisen Bank'], O('PFTS Stock Exchange', '10:00', '17:15', { more: 'These hours come from a timetable of 2020, the newest we found.' }));
I('pus', [['Korea Exchange: futures and options', 'Busan, building not confirmed']], [], O('Index futures', '08:45', '15:45', { more: 'They also trade from 18:00 to 06:00.' }));
const PAUSE = 'Trading pauses from 10:15 to 10:30.', NIGHTF = PAUSE + ' Many contracts also trade from 21:00 to 23:00.';
I('cgo', [['Zhengzhou Commodity Exchange', 'Its own technology center, Zhengzhou']], [], O('Futures', '09:00', '15:00', { ...CNF, more: NIGHTF })); I('dlc', [['Dalian Commodity Exchange', 'Dalian, building not confirmed']], [], O('Futures', '09:00', '15:00', { ...CNF, more: NIGHTF })); I('can', [['Guangzhou Futures Exchange', NC]], [], O('Futures', '09:00', '15:00', { ...CNF, more: PAUSE + ' There’s no night session.' }));
I('sgn', [['Ho Chi Minh Stock Exchange', NC]], [], O('Shares', '09:15', '14:30', CN)); I('han', [['Hanoi Stock Exchange: futures and bonds', NC]], [], O('Index futures', '09:00', '14:30', CN));
I('mnl', [['Philippine Stock Exchange', NC]], [], O('Shares', '09:30', '14:45', { lunch: ['12:00', '13:00'] })); I('akl', [['NZX, New Zealand’s stock exchange', NC]], [], O('Shares', '10:00', '16:45'));
I('khi', [['Pakistan Stock Exchange', NC]], [], { mk: 'Shares', ses: [['Mon Tue Wed Thu', '09:32', '15:30'], ['Fri', '09:17', '12:00'], ['Fri', '14:32', '16:30']], says: 'Monday to Thursday 09:32 to 15:30, Friday 09:17 to 12:00 and 14:32 to 16:30' }); I('ala', [['Kazakhstan Stock Exchange', NC]], [], O('Shares', '11:30', '17:15'));

// Remarks for single pairs.
DATA.notes = {
  'kyi-waw': ['The carrier RETN connects Kyiv to the world through Poland, Hungary and Moldova.', 'retnm'],
  'sel-pus': ['Korea trades its shares in Seoul and its futures in Busan, so firms once sent prices between the two by microwave. In 2013 the exchange asked its members not to use it. In 2016 an exchange official said that they had probably stopped.', ['krmw', 'krbb']],
  'sha-szx': ['In summer 2026 the Shanghai and Shenzhen stock exchanges closed the trading lines inside their data centers, the Chinese press reports. Lines from outside must now take at least 2 ms there and back.', ['cn2ms', 'cn2em']],
  'sin-syd': ['Both direct cables between Perth and Singapore broke in August and September 2026. They were reported repaired by November 12.', ['ipinfo', 'perth']],
  'hkg-szx': ['Since summer 2026 lines from outside into the stock exchanges of Shanghai and Shenzhen must take at least 2 ms there and back, so at least 1 ms one way. We don’t know if this applies to lines from Hong Kong.', 'cn2em'],
  'lon-sto': ['A microwave line, RF Nordic Express, opened here in 2020, but the company behind it was closed in 2026. McKay Brothers sells a mix of radio and cable but gives no time, so we show the time by cable.', ['rfne', 'rfgone', 'mksto']],
  'zrh-mil': ['The Swiss exchange SIX opened a tower line here in 2018, but no longer lists it.', ['six18', 'sixb', 'sixnow']],
  'hkg-sgn': ['Vietnam’s sea cables often break, and traffic then takes a longer route.', 'hsx'],
  'lon-jnb': ['A route through Lisbon is probably a little faster. The carrier Paratus advertises 123 ms between Lisbon and Johannesburg over the Equiano cable, most likely there and back.', 'paratus'],
  'nyc-lon': ['The published “under 58.95 ms” for the best cable is there and back.', ['eqx']],
  'nyc-tyo': ['The shortwave operator Raft also lists a direct New York to Tokyo radio link at under 53 ms. By our sum it’s faster by tower to Chicago and then by shortwave. We found no shortwave link for sale from Tokyo to New York, only test stations, so a reply crosses the Pacific by cable.', ['raft', 'jpny']],
  'chi-nyc': ['In market hours over three weeks of March 2019 the main reaction in New Jersey to trades in Chicago always came within 4.3 ms. Cable needs longer, so at least one tower network was always working.', 'nsdi'],
  'tyo-sin': ['A website about sea cables gives about 30 ms one way, but we follow the operators, who give from under 31.5 to about 33 ms.', ['anas', 'ase', 'tel19', 'mkts']],
  'lon-dub': ['McKay Brothers also sells a link to crypto exchanges in Dublin, but gives no time and doesn’t say if it uses radio.', ['mkdub']],
  'lax-nyc': ['We know of no tower line from California. The only one in the west runs from Seattle to Chicago, and that way takes longer. We found nobody who sells cable and towers here as one route.', 'gowest'],
  'lax-chi': ['We know of no tower line from California. The only one in the west runs from Seattle to Chicago, and that way takes longer.', 'gowest'],
  'fra-vie': ['The Vienna exchange has its computers in Frankfurt, so orders from Vienna go there.', 'wbfr'],
  'hel-sto': ['Nasdaq has the computers of all its Nordic markets near Stockholm, so orders from Helsinki go there.', 'nqn'],
  'tor-mtl': ['The futures exchange in Montreal has its computers in Markham, near Toronto.', 'mxcol'],
  'ams-mil': ['Euronext has the computers of its Amsterdam exchange near Bergamo, close to Milan, so orders from Amsterdam go there.', 'enxmove'],
  'chi-tyo': ['When the shortwave link from Chicago isn’t running, messages go by tower to Seattle and from there by cable across the Pacific.', 'hours']
};

// Radio links without a place in the routing: short hops, no published time, planned, no longer listed, license evidence only, and routes searched in vain.
// f: numbers of the checked rows in research/topic-radio-list-1 and -2, where the sources come from. st: live when missing; old = a figure from years ago; seen = tests and claims. y: where the time comes from, or that there is none.
const X9 = 'valid until March 31, 2027.', NONE = 'We found no radio link for trading here.';
DATA.air = [
  { f: 'N2-14 A0', k: 'mw', name: 'Basildon to Frankfurt', a: 'lon', b: 'fra', t: '2.045 ms', y: 'Anova’s target, November 2025', op: 'Basildon, east of London, has a data center of the exchange operator ICE. McKay Brothers has a line here too (2.06 ms in November 2017).' },
  { f: 'N2-15', k: 'mw', name: 'Frankfurt to London Docklands', a: 'fra', b: 'lon', t: '2.150 ms', y: 'Anova’s target, November 2025', op: 'The line ends at the data center of the London Stock Exchange.' },
  { f: 'N2-18', k: 'mw', name: 'Bergamo to London Docklands', a: 'mil', b: 'lon', t: '3.226 ms', y: 'Anova’s target, November 2025', op: 'The line runs from the data center of Euronext near Milan to that of the London Stock Exchange.' },
  { f: 'A1', k: 'mw', a: 'nyc', b: 'was', y: 'No time published', op: 'Anova lists news from Washington among its wireless services. It began to sell this line in 2013, but today its website doesn’t name it.' },
  { f: 'A2', k: 'hy', a: 'lon', b: 'sto', y: 'No time published', op: 'McKay Brothers has sold this link from Slough since April 2024. It says that the link is hundreds of microseconds faster than older services.' },
  { f: 'A4', k: 'hy', a: 'chi', b: 'tyo', y: 'No time published', op: 'Towers lead from Chicago to the Seattle area, as licenses and press reports show, and from there a cable crosses the Pacific. ICE sold this route from the end of 2017 and no longer lists it. McKay Brothers and Go West announced their own service for late January 2026.' },
  { f: 'A5 N2-13', k: 'metro', name: 'Carteret to Secaucus', t: '87 to 91 µs', op: 'Anova’s link by laser and millimeter wave takes 87 µs (October 2026). Nasdaq gave 89 (December 2023), Zayo 90 (2018) and McKay Brothers 91, to another building (2016). The years and buildings differ, so these times don’t show who is fastest.' },
  { f: 'A6 N2-2', k: 'metro', name: 'Mahwah to Secaucus', t: '117 µs', op: 'Anova runs this link by laser and millimeter wave, and ICE, the owner of the New York Stock Exchange, sells it too. Nasdaq gave the same time in December 2023.' },
  { f: 'A7 N2-2', k: 'metro', name: 'Mahwah to Carteret', t: '186 to 192 µs', op: 'Anova’s link by laser and millimeter wave takes 192 µs. According to its data sheet of October 2026, this is being cut to 187. Nasdaq gave 186 in December 2023, and light needs 183 to 185.' },
  { f: 'A8', k: 'metro', name: 'Aurora to downtown Chicago', t: '183 to 185 µs', y: 'McKay Brothers, May 2017', op: 'The link ends on two floors of one building, so there are two times. Light needs about 174 µs. Anova and BSO have links here too.' },
  { f: 'A9', k: 'metro', name: 'Markham to downtown Toronto', y: 'No time published', op: 'This link joins the data center of the Toronto Stock Exchange with Equinix TR2, where Nasdaq Canada and Cboe Canada have their computers. The network operator BSO runs it by millimeter wave.' },
  { f: 'N2-16 N1-7', k: 'metro', name: 'Slough to Docklands', t: '163 µs', y: 'Anova’s target, November 2025', op: 'The link joins the computers of Cboe Europe in Slough and those of the London Stock Exchange in Docklands. McKay Brothers also carries prices on this route, both ways, but gives no time.' },
  { f: 'A11', k: 'metro', name: 'Slough to Shoreditch', t: '140 to 142 µs', y: 'McKay Brothers, 2015 and 2017', op: 'This millimeter-wave link ends in Shoreditch, where the London Metal Exchange has its computers.' },
  { f: 'A14', k: 'metro', name: 'Basildon to Shoreditch', t: '139 µs', y: 'McKay Brothers, November 2017', op: 'The link carried the prices of Euronext until the exchange moved its computers to Italy in June 2022. In April 2025 McKay Brothers still listed both ends.' },
  { f: 'A10', st: 'old', k: 'metro', name: 'Slough to the City of London', t: '134 µs', y: 'November 2017', op: 'McKay Brothers ran this link to a building next to the London Stock Exchange, before the exchange’s computers moved to Docklands.' },
  { f: 'A12', st: 'old', k: 'metro', name: 'Slough to the London Hosting Center', t: '151 µs', y: 'November 2017', op: 'McKay Brothers ran this link to a data center for currency trading in Docklands.' },
  { f: 'N2-17 A13', k: 'metro', name: 'Slough to Basildon', t: '271 µs', y: 'Anova’s target, November 2025', op: 'McKay Brothers’ link took 270 µs in November 2017 and may still run.' },
  { f: 'A15', st: 'old', k: 'metro', name: 'Basildon to the City of London', t: '141 µs', y: 'November 2017', op: 'McKay Brothers’ link to a building next to the London Stock Exchange carried Euronext prices until June 2022.' },
  { f: 'A16', k: 'metro', name: 'Slough, Docklands and Basildon', y: 'No times published', op: 'The London Stock Exchange sells its own millimeter-wave links between these places.' },
  { f: 'A17', k: 'metro', name: 'Pacific cable landing to Tokyo', y: 'No times published', op: 'At least four licensed tower lines run from the Boso coast toward the data center of the Tokyo Stock Exchange in Toyosu (Koto ward). They belong to McKay Brothers, GT Technologies, NuVo (DRW) and High Bar (Jump and Virtu).' },
  { f: 'N2-9', st: 'seen', k: 'metro', name: 'Sodegaura to Tokyo', op: 'IMC and Ermis have shortwave stations in Sodegaura on Tokyo Bay. A licensed tower line leads from each of them toward the data center of the Tokyo Stock Exchange in Toyosu (Koto ward).' },
  { f: 'A19', k: 'metro', name: 'Between ASX exchange sites', y: 'No times published', op: 'The Australian exchange ASX sells microwave and cable links between exchange sites, but names no places.' },
  { f: 'A20', st: 'planned', k: 'hf', a: 'lon', b: 'tyo', t: 'under 50 ms', op: 'The operator, Raft Technologies, estimates this time.' },
  { f: 'A21', st: 'planned', k: 'hf', a: 'tyo', b: 'chi', t: 'under 42 ms', op: 'The operator, Raft Technologies, estimates this time.' },
  { f: 'A22', st: 'planned', k: 'mw', name: 'London to Cork', op: 'In February 2024 EXA Infrastructure announced a microwave line from its cable station in Cork, Ireland, to Slough. It would shorten the cable route from New York to London.' },
  { f: 'A23', st: 'planned', k: 'mw', name: 'Chicago and New Jersey to Columbus by Anova', op: 'Anova is building a line that’s wireless all the way to Columbus, where traders reach the prediction market Kalshi through Amazon’s cloud. It has sold the route since December 10, 2026, but doesn’t say how much of it is wireless today.' },
  { f: 'A24', st: 'gone', k: 'mw', a: 'lon', b: 'sto', op: 'RF Nordic Express, owned by Nasdaq and the Swiss exchange SIX, opened this line in September 2020. The company was closed in October 2026.' },
  { f: 'A25', st: 'gone', k: 'mw', a: 'zrh', b: 'mil', op: 'The Swiss exchange SIX opened this line in May 2018. In December 2026 it lists only Zurich to Frankfurt.' },
  { f: 'A26', st: 'never', k: 'mw', name: 'Madrid to the SIX network', a: 'zrh', b: 'mad', op: 'The Swiss exchange SIX, which owns the Madrid exchange, said in 2020 and 2021 that it planned to connect Madrid to its microwave network.' },
  { f: 'A27', st: 'gone', k: 'mw', name: 'Basildon to Frankfurt by Perseus', t: 'under 2.3 ms', op: 'Perseus opened this line in October 2012 and called it the first one on sale between London and Frankfurt. GTT bought the company in 2017.' },
  { f: 'A29', st: 'gone', lab: 'Probably gone.', k: 'mw', name: 'Seoul to Busan', say: 'Firms once sent prices here by microwave.', op: 'Korea trades its shares in Seoul and its futures in Busan, so firms once sent prices between the two by microwave. In October 2013 the exchange asked its members not to use it. In August 2016 an exchange official said that they had probably stopped.' },
  { f: 'N1-1 N2-3', st: 'gone', k: 'hy', name: 'Chicago to Shanghai through Tokyo', op: 'ICE sold this route in 2022. It used towers and a Pacific cable to Tokyo and another cable from there.' },
  { f: 'N1-3 N2-7', st: 'gone', k: 'mw', name: 'London data centers by Perseus', op: 'Perseus opened radio links between Slough, Docklands, the City of London and Basildon in 2013 and 2014. GTT bought the company in 2017.' },
  { f: 'A3', st: 'seen', k: 'hy', a: 'lon', b: 'dub', op: 'McKay Brothers has sold a link to crypto exchanges in Dublin since at least April 2024. It doesn’t say what carries the data, so this may be an ordinary cable.' },
  { f: 'A18', st: 'seen', k: 'mw', name: 'Boso coast to Inzai', op: 'In 2026 a branch of the tower lines was built from Mount Kano to a data center in Inzai, east of Tokyo. A radio amateur says that McKay Brothers and High Bar (Jump and Virtu) both reach this building.' },
  { f: 'A30', st: 'seen', k: 'mw', name: 'Frankfurt to Vienna', op: 'A German company that owns radio towers says that it helped to build microwave links for high-frequency trading, including this one. It names no operator and no date.' },
  { f: 'A31', st: 'seen', k: 'mw', a: 'ams', b: 'sto', op: 'The same German company says that it also helped to build this link.' },
  { f: 'A32', st: 'seen', k: 'mw', name: 'Tokyo to the west', op: 'McKay Brothers has licensed towers through Shizuoka and Aichi to Yokkaichi. We don’t know where the line goes from there.' },
  { f: 'A33', st: 'seen', k: 'hy', a: 'chi', b: 'sao', op: 'In October 2019 Anova announced this route, by tower to Carteret in New Jersey and from there by the Seabras-1 cable. We found nothing newer about it.' },
  { f: 'A34', st: 'seen', k: 'hy', name: 'Tokyo and Chicago to Busan', op: 'McKay Brothers opened both routes in 2020. Its list of December 2026 doesn’t name them, but we found no notice that they closed.' },
  { f: 'N1-5', st: 'seen', k: 'hy', name: 'Routes sold by DRW', op: 'DRW sells links from Tokyo to Singapore, Hong Kong and Taiwan, and from Sydney to Aurora near Chicago. It doesn’t say which parts go by radio, if any.' },
  { f: 'A35', st: 'seen', k: 'hf', a: 'tyo', b: 'chi', op: 'IMC, Raft and High Bar (Jump and Virtu) have Japanese test licenses to send to receivers near Chicago. GT Technologies has one for the neighboring state of Indiana. All are ' + X9 },
  { f: 'N2-11', st: 'seen', k: 'hf', name: 'Chicago to Tokyo, receiving end', op: 'In 2023 a radio amateur found a large antenna in Minamiboso, pointing roughly at Chicago, and traced the site to DRW’s Japanese firm. The license register doesn’t show it, because a station that only receives needs no license.' },
  { f: 'A36', st: 'seen', k: 'hf', a: 'tyo', b: 'nyc', op: 'Ermis has a Japanese test license to send to receivers near Manhattan, ' + X9 },
  { f: 'A37', st: 'seen', k: 'hf', a: 'tyo', b: 'sea', op: 'Tower Research has a Japanese test license to send to receivers near Seattle, ' + X9 },
  { f: 'A38 N2-4', st: 'seen', k: 'hf', a: 'tyo', b: 'lon', op: 'Raft, High Bar (Jump and Virtu) and GT Technologies have Japanese test licenses to send to receivers near London, ' + X9 },
  { f: 'A39', st: 'seen', k: 'hf', a: 'tyo', b: 'hkg', op: 'Tower Research and, since November 2026, McKay Brothers have Japanese test licenses to send to receivers near Hong Kong, ' + X9 },
  { f: 'A40 N2-1 N2-8', st: 'seen', k: 'hf', a: 'tyo', b: 'sin', op: 'McKay Brothers, Raft and Tower Research have Japanese test licenses to send to receivers in Singapore. High Bar (Jump and Virtu), GT Technologies, Ermis and IMC have them for Johor in Malaysia, next to Singapore. All are ' + X9 },
  { f: 'A41', st: 'seen', k: 'hf', name: 'Tokyo to the Philippines', op: 'IMC has a Japanese test license to send to receivers in the Philippines, ' + X9 },
  { f: 'A42', st: 'seen', k: 'hf', name: 'Chicago to Europe', op: '10Band, owned by a joint firm of Jump and Virtu, has held US test licenses since 2016. Firms tied to Optiver and Tower Research have held test licenses too. Shortwave Solutions says that it has completed a second Chicago to Europe link for a private client.' },
  { f: 'A43 N1-4', st: 'seen', k: 'hf', name: 'New York to Europe', op: 'Skycast, a DRW company, has run a shortwave test station on Long Island. Its papers of 2022 describe a test program from North America to Europe. Rockland Wireless, a Tower Research company, has a test license for Alpine, New Jersey, but states no target.' },
  { f: 'A44', st: 'seen', k: 'hf', name: 'Washington State, target not stated', op: '10Band (Jump and Virtu) has a test station in Humptulips, near the Pacific. From its location we guess that it aims at Asia.' },
  { f: 'A45', st: 'seen', k: 'hf', name: 'North America to Asia', op: 'In March 2023 DRW, a trading firm in Chicago, said that it hoped to test a shortwave link between North America and Asia.' },
  { f: 'N1-8', st: 'seen', k: 'hf', name: 'West Chicago, target not stated', op: 'Toggle Communications and RCA Telecom, both tied to IMC, have held shortwave test licenses in West Chicago.' },
  { f: 'A46', st: 'seen', k: 'hf', name: 'Chicago, New Jersey and Alaska', op: 'A report of 2018 says that Virtu held a US test license for Aurora, Chicago, Secaucus and Homer in Alaska, but gives no purpose.' },
  { f: 'N1-2 N2-5 N2-6', st: 'seen', k: 'hf', name: 'Altitude Line in Illinois, Alaska and Tokyo', op: 'Altitude Line has a US test license for a station near Chicago and has applied for one in Kenai, Alaska. The firm is also tied to a new antenna on Tokyo Bay. A radio amateur guesses that the three will form one link.' },
  { f: 'A47', st: 'seen', k: 'hf', name: 'Three broadcast stations near New York and Chicago', op: 'In January 2025 the US regulator approved three shortwave stations, Turms Tech, Parable and DPA Mac, for public broadcasting only. It refused the data service that Parable and DPA Mac had also asked for. Radio World reported ties to trading firms, but we found no proof that any of the three carries trading data.' },
  { f: 'A48', st: 'seen', k: 'hf', name: 'Permanent shortwave links in the US', op: 'In April 2023 six trading firms asked the US regulator to allow permanent shortwave links: DRW, IMC, Jump, Virtu, Optiver and Tower Research. US agencies and radio amateurs objected, and we found no decision.' },
  { f: 'A49', k: 'none', name: 'Los Angeles or San Francisco to Chicago or New York', op: 'We found no tower, laser or shortwave link here, built or planned. The only tower line in the western US that we know of runs between Chicago and Seattle.' },
  { f: 'A50', k: 'none', name: 'Dallas, Denver, Atlanta, Miami or Boston to New York or Chicago', op: NONE + ' The Texas Stock Exchange has its main computers in Secaucus, New Jersey, and a backup in Dallas.' },
  { f: 'A51', k: 'none', name: 'Mexico City, Bogotá, Santiago, Buenos Aires', op: NONE },
  { f: 'N2-12', k: 'none', name: 'São Paulo', op: 'In April 2024 the network operator BSO wrote that radio is growing in Brazilian trading, but named no link.' },
  { f: 'A52', k: 'none', name: 'Paris or Amsterdam to London or Frankfurt', op: 'We found no operator. Since June 2022 the computers of the Paris and Amsterdam exchanges have been near Bergamo in Italy.' },
  { f: 'A53', k: 'none', name: 'Warsaw, Prague, Budapest, Athens, Lisbon, Oslo, Helsinki, Copenhagen', op: NONE },
  { f: 'A54', k: 'none', name: 'Istanbul, Tel Aviv, Cairo, Riyadh, Dubai', op: 'We found no radio line into these cities. McKay Brothers connected the Dubai Gold and Commodities Exchange in 2019 and lists Riyadh today, but doesn’t say what carries the data.' },
  { f: 'A55', k: 'none', name: 'Johannesburg, Lagos, Nairobi', op: NONE },
  { f: 'A56', k: 'none', name: 'Between cities in mainland China, or Hong Kong to Shenzhen', op: 'We found no radio link for trading here, and no rule against one.' },
  { f: 'A57', k: 'none', name: 'Mumbai to Delhi or GIFT City', op: 'A broker’s blog mentions microwave towers between Mumbai and Ahmedabad, next to GIFT City, but names no operator and no source. We found nothing for Delhi.' },
  { f: 'A58', k: 'none', name: 'Inside Hong Kong and Singapore, or Sydney to Melbourne', op: NONE },
  { f: 'A59', k: 'none', name: 'Shortwave from the Americas to Singapore, Hong Kong, Mumbai, São Paulo or Sydney', op: 'We found no link in service.' }
];
