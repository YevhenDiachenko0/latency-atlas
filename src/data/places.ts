import { DATA } from './base.ts';

// Junctions that are not trading centers: landing points and overland hubs.
DATA.nodes = {
  mrs: [5.35, 43.3, 'Marseille'],
  alx: [29.9, 31.2, 'Alexandria'],
  suz: [32.55, 29.95, 'Suez'],
  jed: [38.9, 21.5, 'Jeddah'],
  adn: [44.6, 11.95, 'Gulf of Aden'],
  fjr: [56.38, 25.15, 'Fujairah'],
  che: [80.27, 13.08, 'Chennai'],
  for: [-38.5, -3.75, 'Fortaleza'],
  sns: [-8.87, 37.96, 'Sines'],
  lua: [13.2, -8.9, 'Luanda'],
  mtz: [31.75, -28.95, 'Mtunzini'],
  mba: [39.67, -4.05, 'Mombasa'],
  hil: [-122.98, 45.52, 'Hillsboro, Oregon'],
  per: [115.86, -31.95, 'Perth'],
  gum: [144.8, 13.45, 'Guam'],
  mow: [37.62, 55.75, 'Moscow'],
  nsk: [82.93, 55.03, 'Novosibirsk'],
  irk: [104.3, 52.29, 'Irkutsk'],
  khv: [135.07, 48.48, 'Khabarovsk'],
  kho: [80.4, 44.2, 'Khorgos'],
  xia: [108.94, 34.34, 'Xi’an'],
};
DATA.presets = [
  'nyc-lon',
  'chi-nyc',
  'lax-nyc',
  'nyc-tyo',
  'lon-fra',
  'chi-tyo',
  'lon-sin',
  'ams-mil',
  'syd-chi',
  'lon-jnb',
  'kyi-lon',
];
const Y = (id, n, lat, lon, tier, r, tz, o) => DATA.cities.push({ id, n, lat, lon, tier, r, tz, ...o });
Y('nyc', 'New York', 40.78, -74.07, 1, 'Americas', 'America/New_York', {
  site: 'New York (New Jersey)',
  mk: 'NYSE and Nasdaq',
  open: '09:30',
  close: '16:00',
});
Y('chi', 'Chicago', 41.8, -88.24, 1, 'Americas', 'America/Chicago', { site: 'Chicago (Aurora)' });
Y('tor', 'Toronto', 43.82, -79.34, 2, 'Americas', 'America/Toronto', { site: 'Toronto (Markham)' });
Y('bos', 'Boston', 42.36, -71.06, 2, 'Americas', 'America/New_York', {});
Y('was', 'Washington', 39.04, -77.49, 2, 'Americas', 'America/New_York', { site: 'Ashburn' });
Y('cmh', 'Columbus', 40.03, -83.0, 3, 'Americas', 'America/New_York', { site: 'Columbus, Ohio' });
Y('mia', 'Miami', 25.78, -80.19, 2, 'Americas', 'America/New_York', {});
Y('dal', 'Dallas', 32.8, -96.82, 2, 'Americas', 'America/Chicago', {});
Y('lax', 'Los Angeles', 34.05, -118.26, 2, 'Americas', 'America/Los_Angeles', {});
Y('sfo', 'San Francisco', 37.36, -121.95, 2, 'Americas', 'America/Los_Angeles', {
  site: 'San Francisco area (Santa Clara)',
});
Y('sea', 'Seattle', 47.61, -122.34, 2, 'Americas', 'America/Los_Angeles', {});
Y('mex', 'Mexico City', 19.43, -99.13, 2, 'Americas', 'America/Mexico_City', {});
Y('bog', 'Bogotá', 4.65, -74.1, 3, 'Americas', 'America/Bogota', {});
Y('sao', 'São Paulo', -23.45, -46.92, 1, 'Americas', 'America/Sao_Paulo', { site: 'São Paulo (Santana de Parnaíba)' });
Y('scl', 'Santiago', -33.45, -70.67, 3, 'Americas', 'America/Santiago', {});
Y('bue', 'Buenos Aires', -34.6, -58.38, 3, 'Americas', 'America/Argentina/Buenos_Aires', {});
Y('lon', 'London', 51.52, -0.63, 1, 'Europe', 'Europe/London', { site: 'London (Slough)' });
Y('dub', 'Dublin', 53.35, -6.26, 3, 'Europe', 'Europe/Dublin', {});
Y('ams', 'Amsterdam', 52.37, 4.9, 1, 'Europe', 'Europe/Amsterdam', {});
Y('par', 'Paris', 48.87, 2.35, 2, 'Europe', 'Europe/Paris', {});
Y('fra', 'Frankfurt', 50.12, 8.74, 1, 'Europe', 'Europe/Berlin', {});
Y('zrh', 'Zurich', 47.39, 8.52, 2, 'Europe', 'Europe/Zurich', {});
Y('mil', 'Milan', 45.7, 9.58, 2, 'Europe', 'Europe/Rome', { site: 'Milan (Bergamo)' });
Y('mad', 'Madrid', 40.42, -3.7, 2, 'Europe', 'Europe/Madrid', {});
Y('sto', 'Stockholm', 59.5, 17.92, 2, 'Europe', 'Europe/Stockholm', { site: 'Stockholm (Upplands Väsby)' });
Y('waw', 'Warsaw', 52.23, 21.01, 3, 'Europe', 'Europe/Warsaw', {});
Y('ist', 'Istanbul', 41.08, 29.02, 2, 'Europe', 'Europe/Istanbul', {});
Y('osl', 'Oslo', 59.91, 10.75, 3, 'Europe', 'Europe/Oslo', {});
Y('cph', 'Copenhagen', 55.68, 12.57, 3, 'Europe', 'Europe/Copenhagen', {});
Y('hel', 'Helsinki', 60.17, 24.94, 3, 'Europe', 'Europe/Helsinki', {});
Y('vie', 'Vienna', 48.21, 16.37, 3, 'Europe', 'Europe/Vienna', {});
Y('lis', 'Lisbon', 38.72, -9.14, 3, 'Europe', 'Europe/Lisbon', {});
Y('mtl', 'Montreal', 45.5, -73.57, 3, 'Americas', 'America/Toronto', {});
Y('lim', 'Lima', -12.05, -77.04, 3, 'Americas', 'America/Lima', {});
Y('cpt', 'Cape Town', -33.92, 18.42, 3, 'Middle East and Africa', 'Africa/Johannesburg', {});
Y('auh', 'Abu Dhabi', 24.45, 54.38, 3, 'Middle East and Africa', 'Asia/Dubai', {});
Y('doh', 'Doha', 25.29, 51.53, 3, 'Middle East and Africa', 'Asia/Qatar', {});
Y('kyi', 'Kyiv', 50.45, 30.52, 3, 'Europe', 'Europe/Kyiv', {});
Y('pus', 'Busan', 35.18, 129.04, 3, 'Asia and Pacific', 'Asia/Seoul', {});
Y('cgo', 'Zhengzhou', 34.75, 113.62, 3, 'Asia and Pacific', 'Asia/Shanghai', {});
Y('dlc', 'Dalian', 38.91, 121.61, 3, 'Asia and Pacific', 'Asia/Shanghai', {});
Y('can', 'Guangzhou', 23.13, 113.26, 3, 'Asia and Pacific', 'Asia/Shanghai', {});
Y('sgn', 'Ho Chi Minh City', 10.78, 106.7, 3, 'Asia and Pacific', 'Asia/Ho_Chi_Minh', {});
Y('han', 'Hanoi', 21.03, 105.85, 3, 'Asia and Pacific', 'Asia/Ho_Chi_Minh', {});
Y('mnl', 'Manila', 14.55, 121.05, 3, 'Asia and Pacific', 'Asia/Manila', {});
Y('akl', 'Auckland', -36.85, 174.76, 3, 'Asia and Pacific', 'Pacific/Auckland', {});
Y('khi', 'Karachi', 24.85, 67.0, 3, 'Asia and Pacific', 'Asia/Karachi', {});
Y('ala', 'Almaty', 43.24, 76.89, 3, 'Asia and Pacific', 'Asia/Almaty', {});
Y('tlv', 'Tel Aviv', 32.08, 34.78, 3, 'Middle East and Africa', 'Asia/Jerusalem', {});
Y('dxb', 'Dubai', 25.15, 55.22, 1, 'Middle East and Africa', 'Asia/Dubai', {});
Y('ruh', 'Riyadh', 24.76, 46.64, 2, 'Middle East and Africa', 'Asia/Riyadh', {});
Y('cai', 'Cairo', 30.05, 31.24, 3, 'Middle East and Africa', 'Africa/Cairo', {});
Y('jnb', 'Johannesburg', -26.1, 28.06, 1, 'Middle East and Africa', 'Africa/Johannesburg', {});
Y('los', 'Lagos', 6.45, 3.39, 2, 'Middle East and Africa', 'Africa/Lagos', {});
Y('nbo', 'Nairobi', -1.27, 36.81, 3, 'Middle East and Africa', 'Africa/Nairobi', {});
Y('bom', 'Mumbai', 19.07, 72.87, 1, 'Asia and Pacific', 'Asia/Kolkata', {});
Y('sin', 'Singapore', 1.3, 103.79, 1, 'Asia and Pacific', 'Asia/Singapore', { site: 'Singapore (Equinix SG1)' });
Y('kul', 'Kuala Lumpur', 3.14, 101.69, 3, 'Asia and Pacific', 'Asia/Kuala_Lumpur', {});
Y('jkt', 'Jakarta', -6.21, 106.85, 3, 'Asia and Pacific', 'Asia/Jakarta', {});
Y('bkk', 'Bangkok', 13.76, 100.5, 3, 'Asia and Pacific', 'Asia/Bangkok', {});
Y('hkg', 'Hong Kong', 22.28, 114.27, 1, 'Asia and Pacific', 'Asia/Hong_Kong', {});
Y('szx', 'Shenzhen', 22.6, 114.02, 2, 'Asia and Pacific', 'Asia/Shanghai', {});
Y('sha', 'Shanghai', 31.23, 121.5, 1, 'Asia and Pacific', 'Asia/Shanghai', {});
Y('pek', 'Beijing', 39.9, 116.4, 2, 'Asia and Pacific', 'Asia/Shanghai', {});
Y('tpe', 'Taipei', 25.04, 121.56, 2, 'Asia and Pacific', 'Asia/Taipei', {});
Y('sel', 'Seoul', 37.52, 126.93, 2, 'Asia and Pacific', 'Asia/Seoul', {});
Y('tyo', 'Tokyo', 35.68, 139.77, 1, 'Asia and Pacific', 'Asia/Tokyo', {});
Y('osa', 'Osaka', 34.69, 135.5, 3, 'Asia and Pacific', 'Asia/Tokyo', {});
Y('syd', 'Sydney', -33.82, 151.18, 1, 'Asia and Pacific', 'Australia/Sydney', {});
