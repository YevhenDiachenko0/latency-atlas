// Sources of single remarks and of times on ordinary networks: [title, address]. The sources of the links are in facts.json.
import type { ShortSource } from '../types.ts';

export const sources: Record<string, ShortSource> = {
  nqn: [
    'Nasdaq Nordic notice on its data centers, 2025',
    'https://attachment.news.eu.nasdaq.com/a60a26915b8b57a628764c6c5e1f32963',
  ],
  anas: [
    'Anova inside Asia, October 2026',
    'https://anovafn.com/wp-content/uploads/2026/10/AFN_Data_Sheet_Update-Intra_Asia-v4.pdf',
  ],
  tel19: [
    'Telstra EPL Express sheet, 2019',
    'https://telstrainternational.com/content/dam/shared-component-assets/tecom/networks/global-networks/epl-express/EPL%20Express_Datasheet.PDF',
  ],
  zenp: ['Zenlayer private backbone table, December 2026', 'https://www.zenlayer.com/global-network/performance/'],
  sixnow: [
    'SIX connectivity page, 2026',
    'https://www.six-group.com/en/products-services/the-swiss-stock-exchange/trading/trading-platform/connectivity.html',
  ],
  rfgone: [
    'Allabolag company data on RF Nordic Express',
    'https://www.allabolag.se/foretag/rf-nordic-express-ab/stockholm/-/5592214562',
  ],
  mxcol: ['Montréal Exchange, connection and testing', 'https://m-x.ca/en/trading/connectivity/connection-and-testing'],
  krbb: ['Smallake blog, quoting Bloomberg of August 9, 2016 (in Korean)', 'https://smallake.kr/?p=23285'],
  wbfr: [
    'Vienna exchange emergency playbook',
    'https://www.wienerborse.at/uploads/u/cms/files/technology/emergency-playbook.pdf',
  ],
  cn2em: ['Eastmoney on the 2 ms rule, 2026', 'https://finance.eastmoney.com/a/202607283823501831.html'],
  ipinfo: ['IPinfo, state of the internet 2026', 'https://ipinfo.io/reports/state-of-the-internet-2026'],
  zen: ['Zenlayer public internet table, December 2026', 'https://www.zenlayer.com/global-network/performance/'],
  retnm: ['RETN network map, December 2026', 'https://rtt.retn.net/'],
  cn2ms: ['CLS on the new rule for exchange data lines, 2026', 'https://www.cls.cn/detail/2472292'],
  perth: [
    'Light Reading on the Perth cable break, 2026',
    'https://www.lightreading.com/cable-technology/asc-cable-break-disrupts-key-australia-singapore-route',
  ],
  hsx: [
    'VnExpress on Vietnam’s cable faults, 2026',
    'https://e.vnexpress.net/news/tech/vietnam-innovation/4th-undersea-cable-failure-disrupts-vietnam-internet-services-5114439.html',
  ],
  sixb: [
    'SIX microwave to Bergamo, 2022',
    'https://www.six-group.com/en/newsroom/news/the-swiss-stock-exchange/2022/microwave-network-bergamo.html',
  ],
  six18: ['SIX and 12H, 2018', 'https://six-group.com/en/newsroom/archive/2018/20180503-12H-start.html'],
  rfne: [
    'SIX on RF Nordic Express, 2020',
    'https://six-group.com/en/newsroom/news/the-swiss-stock-exchange/2020/microwave-nordics-golive.html',
  ],
  enxmove: [
    'Euronext, data center move completed, June 2022',
    'https://www.euronext.com/en/about/media/euronext-press-releases/successful-completion-migration-euronexts-core-data-centre',
  ],
  mksto: [
    'McKay London to Stockholm, 2024',
    'https://hedgeweek.com/mckay-brothers-launches-fastest-london-stockholm-private-bandwidth',
  ],
  mkdub: ['McKay Tokyo, London and Dublin, 2025', 'https://www.businesswirechina.com/en/news/56508.html'],
  jpny: ['JJ1WTL on the Ermis station, 2025', 'https://jj1wtl.seesaa.net/article/519392776.html'],
  krmw: ['Korea Exchange notice, October 31, 2013', 'http://www.smallake.kr/wp-content/uploads/2015/04/microwave.pdf'],
  raft: ['Raft Technologies route table', 'https://raft-tech.com/hf_shortwave-adoption/'],
  eqx: [
    'Equinix on Hibernia Express, 2015',
    'https://www.prnewswire.com/news-releases/equinix-connects-hibernia-express-sub-sea-cable-between-new-york-and-london-300170989.html',
  ],
  paratus: ['Paratus, carrier services, 2026', 'https://paratus.africa/services/carrier-services/'],
  gowest: [
    'McKay Brothers and Go West, 2025',
    'https://www.quincy-data.com/media/20251218-mckay-brothers-teams-with-go-west',
  ],
  ase: ['Submarine Networks on the ASE cable', 'https://submarinenetworks.com/en/systems/intra-asia/ase'],
  mkts: [
    'McKay Tokyo to Singapore, 2016',
    'https://www.prnewswire.com/news-releases/mckay-brothers-slashes-latency-between-tokyo-and-singapore-300363739.html',
  ],
  aws: [
    'AWS and Avelacom measurements, 2026',
    'https://aws.amazon.com/blogs/industries/ultra-low-latency-cross-region-crypto-trading-with-avelacom-and-aws/',
  ],
  hours: ['Raft on link availability, 2024', 'https://raft-tech.com/bulletin/record-high-availability/'],
  nsdi: [
    'Bhattacherjee et al., NSDI 2022',
    'https://files.usenix.org/s3fs-public/cdn/nsdi22spring_prepub_bhattacherjee.pdf',
  ],
  cping: ['CloudPing table for Amazon regions, 2026', 'https://www.cloudping.co/'],
  az: [
    'Microsoft Azure latency table, 2026',
    'https://learn.microsoft.com/en-us/azure/networking/azure-network-latency',
  ],
};
