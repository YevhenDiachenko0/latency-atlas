// The Earth: WebGL2 draws the ground with day, night, news and weather. The heights of the ground serve the side view of the race.
import { RAD, vectorOf } from '../model/geometry.ts';
import type { Point, Vector } from '../types.ts';
import { nextFrame, wait } from '../ui/frames.ts';
import { inBackground } from './background.ts';
import type { Picture } from './pictures.ts';
import { cam } from './projection.ts';
import { type CAMERA, EARTH, HALO } from './shaders.ts';

/** What the news and the weather do to the ground. The loop changes this one object for every frame. */
interface GroundLight {
  /** The news: where it starts, how far it is in radians, how bright it is, and how much it lights the sea. */
  newsLon: number;
  newsLat: number;
  newsReach: number;
  newsLight: number;
  newsOnGround: number;
  /** Solar storm, 0 to 1, and the time that moves its aurora. */
  storm: number;
  stormTime: number;
  /** Heavy rain, 0 to 1, and the two ends of the blocked towers. */
  rain: number;
  rainFrom: Point | null;
  rainTo: Point | null;
}
export const groundLight: GroundLight = {
  newsLon: 0,
  newsLat: 0,
  newsReach: 0,
  newsLight: 0,
  newsOnGround: 2,
  storm: 0,
  stormTime: 0,
  rain: 0,
  rainFrom: null,
  rainTo: null,
};

/** The pictures on the globe: heights, their shading, distance to the coast, and city lights. */
export type TextureName = 'elev' | 'shade' | 'sdf' | 'night';
type Textures = Partial<Record<TextureName, WebGLTexture>>;

/** A program on the graphics card and the places of its uniforms. A place is null if the card has no use for the uniform. */
interface Program<Uniform extends string> {
  program: WebGLProgram;
  at: Places<Uniform>;
}
type Places<Uniform extends string> = Record<Uniform, WebGLUniformLocation | null>;
type EarthUniform = (typeof EARTH.uniforms)[number];
type HaloUniform = (typeof HALO.uniforms)[number];

/** Which picture serves which uniform. The place in this list is the number of the texture unit. */
const TEXTURES: [name: TextureName, uniform: EarthUniform][] = [
  ['elev', 'elevation'],
  ['shade', 'shade'],
  ['sdf', 'coast'],
  ['night', 'night'],
];

/** Everything that stays on the graphics card between two frames. */
interface Parts {
  ground: Program<EarthUniform>;
  halo: Program<HaloUniform>;
  /** Corners of the grid over the Earth, and the triangles between them. */
  corners: WebGLBuffer;
  triangles: WebGLBuffer;
  /** Number of entries in `triangles`, three for each. */
  count: number;
  /** One large triangle over the whole canvas. */
  canvas: WebGLBuffer;
}

/** Steps of the grid from west to east and from north to south. */
const COLUMNS = 288;
const ROWS = 144;

interface Source<Uniform extends string> {
  vertex: string;
  fragment: string;
  uniforms: readonly Uniform[];
}

/** Hands a program to the browser, which translates it in the background. Any question about the result would make the page wait for it. */
function startProgram(gl: WebGL2RenderingContext, source: Source<string>): WebGLProgram {
  const program = gl.createProgram();
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, source.vertex],
    [gl.FRAGMENT_SHADER, source.fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error('WebGL2 has lost its context');
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'corner');
  gl.linkProgram(program);
  return program;
}

/** After this time in ms the page asks for the result, whatever the browser says. */
const LONGEST_WAIT = 8000;

/** Every browser on an iPhone and Safari on a Mac know this event, and no other browser does. */
const isSafari = 'GestureEvent' in window;
/**
 * In Safari the page stands still from the first question about a program until it's translated.
 * So a second thread translates the same programs first, and then the page gets them from Safari's memory at once.
 */
const TRANSLATE = `(sources) => {
  const start = ${startProgram};
  const gl = new OffscreenCanvas(8, 8).getContext('webgl2');
  return sources.map((source) => start(gl, source)).map((program) => gl.getProgramParameter(program, gl.LINK_STATUS));
}`;
/** False if this Safari can't do that, or if it takes too long. */
const translatedBefore = (): Promise<boolean> =>
  inBackground(TRANSLATE, [EARTH, HALO], LONGEST_WAIT).then(
    () => true,
    () => false,
  );
/** The usual time that Safari needs to translate the programs, in ms. Before version 17 a second thread can't do it, so there the page asks late. */
const SAFARI_NEEDS = 250;
/** Waits until the browser has translated the programs. Meanwhile the page loads its pictures and answers the visitor. */
async function translated(gl: WebGL2RenderingContext, programs: WebGLProgram[]): Promise<void> {
  gl.flush();
  const parallel: { COMPLETION_STATUS_KHR: number } | null = gl.getExtension('KHR_parallel_shader_compile');
  if (!parallel) return;
  const isReady = (program: WebGLProgram) => gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) !== false;
  const end = performance.now() + LONGEST_WAIT;
  while (!programs.every(isReady) && performance.now() < end) await wait(5);
}

/** Looks up the places of the uniforms of a program. */
function finishProgram<Uniform extends string>(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  source: Source<Uniform>,
): Program<Uniform> {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const errors = (gl.getAttachedShaders(program) ?? []).map((shader) => gl.getShaderInfoLog(shader));
    throw new Error([...errors, gl.getProgramInfoLog(program)].filter(Boolean).join('\n') || 'Shader error');
  }
  const places = source.uniforms.map((name) => [name, gl.getUniformLocation(program, name)]);
  // The keys are exactly the names in source.uniforms.
  return { program, at: Object.fromEntries(places) as Places<Uniform> };
}

function buffer(gl: WebGL2RenderingContext, target: GLenum, data: Float32Array | Uint32Array): WebGLBuffer {
  const made = gl.createBuffer();
  gl.bindBuffer(target, made);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  return made;
}

/** Longitude and latitude of each corner of the grid, in radians. The longitude counts from the middle of the view. */
function gridCorners(): Float32Array {
  const corners = new Float32Array((COLUMNS + 1) * (ROWS + 1) * 2);
  let i = 0;
  for (let row = 0; row <= ROWS; row++) {
    for (let column = 0; column <= COLUMNS; column++) {
      corners[i] = ((column / COLUMNS) * 2 - 1) * Math.PI;
      corners[i + 1] = (0.5 - row / ROWS) * Math.PI;
      i += 2;
    }
  }
  return corners;
}

/** Two triangles for each field of the grid, as numbers of corners. */
function gridTriangles(): Uint32Array {
  const triangles = new Uint32Array(COLUMNS * ROWS * 6);
  let i = 0;
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const corner = row * (COLUMNS + 1) + column;
      const below = corner + COLUMNS + 1;
      triangles.set([corner, below, corner + 1, corner + 1, below, below + 1], i);
      i += 6;
    }
  }
  return triangles;
}

async function makeParts(gl: WebGL2RenderingContext): Promise<Parts> {
  const known = isSafari && (await translatedBefore());
  const ground = startProgram(gl, EARTH);
  const halo = startProgram(gl, HALO);
  const triangles = gridTriangles();
  const parts = {
    corners: buffer(gl, gl.ARRAY_BUFFER, gridCorners()),
    triangles: buffer(gl, gl.ELEMENT_ARRAY_BUFFER, triangles),
    count: triangles.length,
    canvas: buffer(gl, gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3])),
  };
  gl.enableVertexAttribArray(0);
  if (!isSafari) await translated(gl, [ground, halo]);
  else if (!known) await wait(SAFARI_NEEDS);
  return { ...parts, ground: finishProgram(gl, ground, EARTH), halo: finishProgram(gl, halo, HALO) };
}

// ---------- one frame

/** The camera, for both programs. */
function setCamera(gl: WebGL2RenderingContext, at: Places<(typeof CAMERA)[number]>): void {
  gl.uniform2f(at.center, cam.cx, cam.cy);
  gl.uniform2f(at.stage, cam.w, cam.h);
  gl.uniform2f(at.shift, cam.ox, cam.oy);
  gl.uniform1f(at.scale, cam.k);
  gl.uniform1f(at.globe, cam.m);
}

/** The glow of the air around the globe, brighter on the side of the sun. */
function drawHalo(gl: WebGL2RenderingContext, { halo, canvas }: Parts, sun: Vector): void {
  const lon = cam.lon * RAD;
  const lat = cam.lat * RAD;
  // How far the sun stands to the right of the view, and how far above it.
  const x = sun[1] * Math.cos(lon) - sun[0] * Math.sin(lon);
  const y = sun[2] * Math.cos(lat) - (sun[0] * Math.cos(lon) + sun[1] * Math.sin(lon)) * Math.sin(lat);
  const cosR = Math.cos(cam.r);
  const sinR = Math.sin(cam.r);
  gl.disable(gl.DEPTH_TEST);
  gl.useProgram(halo.program);
  setCamera(gl, halo.at);
  gl.uniform2f(halo.at.sunSide, x * cosR - y * sinR, x * sinR + y * cosR);
  gl.bindBuffer(gl.ARRAY_BUFFER, canvas);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/** Heavy rain between two places: the ground along the great circle that joins them turns dark. */
function setRain(gl: WebGL2RenderingContext, at: Places<EarthUniform>, from: Point, to: Point): void {
  const a = vectorOf(from[0], from[1]);
  const b = vectorOf(to[0], to[1]);
  const crossX = a[1] * b[2] - a[2] * b[1];
  const crossY = a[2] * b[0] - a[0] * b[2];
  const crossZ = a[0] * b[1] - a[1] * b[0];
  const sine = Math.hypot(crossX, crossY, crossZ) || 1;
  const sum = Math.hypot(a[0] + b[0], a[1] + b[1], a[2] + b[2]) || 1;
  gl.uniform3f(at.rainAxis, crossX / sine, crossY / sine, crossZ / sine);
  gl.uniform3f(at.rainMiddle, (a[0] + b[0]) / sum, (a[1] + b[1]) / sum, (a[2] + b[2]) / sum);
  gl.uniform1f(at.rainReach, Math.asin(Math.min(1, sine)) / 2);
}

const setVector = (gl: WebGL2RenderingContext, at: WebGLUniformLocation | null, v: Vector): void =>
  gl.uniform3f(at, v[0], v[1], v[2]);

function drawGround(gl: WebGL2RenderingContext, parts: Parts, textures: Textures, sun: Vector): void {
  const { program, at } = parts.ground;
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.useProgram(program);
  setCamera(gl, at);
  gl.uniform2f(at.look, cam.lon * RAD, cam.lat * RAD);
  gl.uniform2f(at.turn, Math.cos(cam.r), Math.sin(cam.r));
  setVector(gl, at.sun, sun);
  gl.uniform4f(at.coarser, coarser.elev, coarser.shade, coarser.sdf, coarser.night);
  setVector(gl, at.newsFrom, vectorOf(groundLight.newsLon, groundLight.newsLat));
  gl.uniform1f(at.newsReach, groundLight.newsReach);
  gl.uniform1f(at.newsLight, groundLight.newsLight);
  gl.uniform1f(at.newsGround, groundLight.newsOnGround);
  gl.uniform1f(at.storm, groundLight.storm);
  gl.uniform1f(at.stormTime, groundLight.stormTime);
  gl.uniform1f(at.rain, groundLight.rain);
  if (groundLight.rain && groundLight.rainFrom && groundLight.rainTo)
    setRain(gl, at, groundLight.rainFrom, groundLight.rainTo);
  for (let unit = 0; unit < TEXTURES.length; unit++) {
    const [name, uniform] = TEXTURES[unit];
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[name] ?? null);
    gl.uniform1i(at[uniform], unit);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, parts.corners);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, parts.triangles);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.drawElements(gl.TRIANGLES, parts.count, gl.UNSIGNED_INT, 0);
}

/** The first pictures have 2,048 x 1,024 points. No frame takes more than that. */
const POINTS_PER_FRAME = 2048 * 1024;

let parts: Parts | null = null;

/** A sharper picture starts as coarse as the one before it, so nothing jumps. This says how many times each picture is still halved. */
const coarser: Record<TextureName, number> = { elev: 0, shade: 0, sdf: 0, night: 0 };
/** Time in ms in which a picture becomes twice as sharp. */
const SHARPEN = 500;

export const earth = {
  /** All four pictures are there, so the Earth can be drawn. */
  ready: false,
  /** Null if the browser has no WebGL2. The page then shows coasts as lines. */
  gl: null as WebGL2RenderingContext | null,
  textures: {} as Textures,
  /** Width of each picture. */
  widths: {} as Partial<Record<TextureName, number>>,

  /** Prepares the graphics card, and says if the browser has WebGL2. It runs again when the browser has lost and restored the context. */
  async init(canvas: HTMLCanvasElement): Promise<boolean> {
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!this.gl) return false;
    parts = await makeParts(this.gl);
    return true;
  },

  /**
   * Puts a picture on the globe. A sharper one replaces the first one, at once or softly.
   * A large picture goes to the graphics card in strips. Before each one it waits for `turn`, so that everything keeps moving.
   */
  async setPicture(
    name: TextureName,
    picture: Picture,
    softly: boolean,
    turn: () => Promise<unknown> = nextFrame,
  ): Promise<void> {
    const { gl, textures } = this;
    const { width, height, samples } = picture;
    // A coarse picture that comes late changes nothing.
    if (!gl || width < (this.widths[name] ?? 0)) return;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.R8, width, height);
    const rows = Math.ceil(POINTS_PER_FRAME / width);
    for (let top = 0; top < height; top += rows) {
      if (top > 0) await turn();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      const strip = Math.min(rows, height - top);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, top, width, strip, gl.RED, gl.UNSIGNED_BYTE, samples, top * width);
    }
    // The browser has lost the graphics card in the meantime and starts anew.
    if (textures !== this.textures) return;
    const old = textures[name];
    textures[name] = texture;
    if (old) gl.deleteTexture(old);
    const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    if (softly) coarser[name] += Math.log2(width / (this.widths[name] ?? width));
    this.widths[name] = width;
    this.ready = TEXTURES.every(([name]) => textures[name]);
  },

  /** Brings the new pictures closer to their full sharpness. True while they change. */
  sharpen(dt: number): boolean {
    let changes = false;
    for (const [name] of TEXTURES) {
      if (!coarser[name]) continue;
      coarser[name] = Math.max(0, coarser[name] - dt / SHARPEN);
      changes = true;
    }
    return changes;
  },

  /** Waits until the graphics card has drawn everything so far. Its first frame takes the longest. */
  async drawn(): Promise<void> {
    const { gl } = this;
    const sync = gl?.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!gl || !sync) return;
    gl.flush();
    const end = performance.now() + LONGEST_WAIT;
    const waits = () => !gl.isContextLost() && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED;
    while (waits() && performance.now() < end) await nextFrame();
    gl.deleteSync(sync);
  },

  /** Draws one frame. The camera and groundLight are shared objects, so a frame needs hardly any new ones. */
  draw(sun: Vector): void {
    const { gl } = this;
    if (!this.ready || !gl || !parts) return;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (cam.m > 0.01) drawHalo(gl, parts, sun);
    drawGround(gl, parts, this.textures, sun);
  },
};

// ---------- heights for the side view of the race

/** One byte for each point of a picture of the Earth. */
type Samples = Uint8Array | null;
/** A sample above this is land. Both pictures have their coast here. */
const COAST = 127.5;

/** Heights and coasts at any place, read from the same small pictures that the globe shows first. */
export const relief = {
  /** Size of the first pictures: one sample for every 0.18 degrees. */
  width: 2048,
  height: 1024,
  /** Coasts. Null until the picture has loaded. */
  coasts: null as Samples,
  heights: null as Samples,

  /** The value at a place, blended from the four samples around it. */
  at(samples: Samples, lon: number, lat: number): number {
    if (!samples) return 127;
    const { width: w, height: h } = this;
    const x = (((lon + 180) / 360 + 1) % 1) * w - 0.5;
    const y = ((90 - lat) / 180) * h - 0.5;
    const column = Math.floor(x);
    const row = Math.max(0, Math.min(h - 2, Math.floor(y)));
    const u = x - column;
    const v = y - row;
    // The picture goes once around the Earth, so its last column stands next to its first one.
    const west = (column + w) % w;
    const east = (column + 1) % w;
    const north = samples[row * w + west] * (1 - u) + samples[row * w + east] * u;
    const south = samples[(row + 1) * w + west] * (1 - u) + samples[(row + 1) * w + east] * u;
    return north * (1 - v) + south * v;
  },

  land(lon: number, lat: number): boolean {
    return this.at(this.coasts, lon, lat) > COAST;
  },

  /** Meters above the sea. Below zero is the depth of the sea. The picture has finer steps near the coast, hence the square. */
  meters(lon: number, lat: number): number {
    const share = (this.at(this.heights, lon, lat) - COAST) / 127;
    return share < 0 ? -(share ** 2) * 8000 : share ** 2 * 6500;
  },
};
