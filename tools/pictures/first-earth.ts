// Makes src/data/first-earth.webp: the four pictures of the Earth in a small size, below each other. The script of the map carries it inside.
//   node tools/pictures/first-earth.ts
//   OUT=/some/folder node tools/pictures/first-earth.ts    into another folder
// It needs ffmpeg. Run it again after a change of the pictures src/*-s.webp.
import path from 'node:path';
import { root } from '../bundle.ts';
import { ffmpeg, report, resultFile } from './page.ts';

/** The order in which src/ui/load.ts reads them. */
const PICTURES = ['sdf', 'elev', 'shade', 'night'];

const inputs = PICTURES.flatMap((name) => ['-i', path.join(root, `src/${name}-s.webp`)]);
const small = PICTURES.map((_, i) => `[${i}]format=gray,scale=512:256:flags=area[small${i}]`);
const joined = `${PICTURES.map((_, i) => `[small${i}]`).join('')}vstack=${PICTURES.length},format=bgra`;
const result = resultFile('src/data/first-earth.webp');
const quality = ['-c:v', 'libwebp', '-quality', '60', '-compression_level', '6'];
ffmpeg(...inputs, '-filter_complex', [...small, joined].join(';'), ...quality, result);
report(result);
