// The programs for the graphics card, in GLSL: the Earth itself, and the glow of the air around it.
// All angles are in radians. The first five uniforms repeat the camera of projection.ts: change both together.

/** What the camera sees. Both programs need it. */
export const CAMERA = ['center', 'stage', 'shift', 'scale', 'globe'] as const;

export const EARTH = {
  uniforms: [
    ...CAMERA,
    'look',
    'turn',
    'elevation',
    'shade',
    'coast',
    'night',
    'coarser',
    'sun',
    'newsFrom',
    'newsReach',
    'newsLight',
    'newsGround',
    'rain',
    'rainAxis',
    'rainMiddle',
    'rainReach',
    'storm',
    'stormTime',
  ] as const,

  vertex: `#version 300 es
in vec2 corner;         // longitude from the middle of the view, latitude
uniform vec2 center;    // middle of the view in pixels
uniform vec2 stage;     // size of the canvas in pixels of the page
uniform vec2 shift;     // shift of the globe in Earth radii
uniform float scale;    // pixels per Earth radius
uniform float globe;    // 0 is the flat map, 1 is the globe
uniform vec2 look;      // longitude and latitude in the middle of the view
uniform vec2 turn;      // cosine and sine of the turn of the globe
out vec2 place;         // place on the pictures, 0 to 1
out vec3 up;            // straight up from the ground
out float facing;       // 1 in the middle of the globe, 0 at its edge
out float latitude;
const float M = .8660254;

// Equal Earth projection, with t as its helper angle
float equalEarthY(float t) {
  float t2 = t * t;
  float t6 = t2 * t2 * t2;
  return t * (1.340264 - .081106 * t2 + t6 * (.000893 + .003796 * t2));
}
float equalEarthX(float lon, float t) {
  float t2 = t * t;
  float t6 = t2 * t2 * t2;
  return lon * cos(t) / (M * (1.340264 - .243318 * t2 + t6 * (.006251 + .034164 * t2)));
}

void main() {
  float lon = corner.x;
  float lat = corner.y;
  float t = asin(M * sin(lat));
  float t0 = asin(M * sin(look.y));
  vec2 onMap = vec2(equalEarthX(lon, t), equalEarthY(t) - equalEarthY(t0));

  float cosLat = cos(lat);
  float x = cosLat * sin(lon);
  float y = cos(look.y) * sin(lat) - sin(look.y) * cosLat * cos(lon);
  float z = sin(look.y) * sin(lat) + cos(look.y) * cosLat * cos(lon);
  vec2 onGlobe = vec2(x * turn.x - y * turn.y, x * turn.y + y * turn.x) - shift;

  vec2 point = mix(onMap, onGlobe, globe);
  vec2 pixel = center + scale * vec2(point.x, -point.y);
  gl_Position = vec4(pixel.x / stage.x * 2. - 1., 1. - pixel.y / stage.y * 2., -z * .9 * globe, 1.);

  float trueLon = lon + look.x;
  place = vec2(trueLon / 6.2831853 + .5, .5 - lat / 3.14159265);
  up = vec3(cosLat * cos(trueLon), cosLat * sin(trueLon), sin(lat));
  facing = z;
  latitude = lat;
}`,

  fragment: `#version 300 es
precision highp float;
in vec2 place;
in vec3 up;
in float facing;
in float latitude;
out vec4 color;
uniform float scale, globe;
uniform sampler2D elevation;  // below .498 is the seabed, above .502 the land
uniform sampler2D shade;      // slopes in slanting light
uniform sampler2D coast;      // distance to the coast: .5 is the coast itself, more is land
uniform sampler2D night;      // city lights
uniform vec4 coarser;         // how many times each of the four is halved, while a sharper one fades in
uniform vec3 sun;             // direction of the sun
uniform vec3 newsFrom;        // the news: where it starts, how far it is, how bright it is, how much it lights the sea
uniform float newsReach, newsLight, newsGround;
uniform float rain;           // heavy rain: strength, the great circle under it, its middle, half of its length
uniform vec3 rainAxis, rainMiddle;
uniform float rainReach;
uniform float storm, stormTime;
const vec3 MAGNETIC_POLE = vec3(.0523, -.1524, .9869);
const float EDGE_FALLOFF = 1.;  // a higher number makes the edge of the globe darker

// cubic smoothing, so that enlarged pixels do not show
float soft(sampler2D picture, vec2 at, float halved) {
  vec2 size = vec2(textureSize(picture, 0)) * exp2(-halved);
  vec2 pixel = at * size - .5;
  vec2 f = fract(pixel);
  vec2 corner = pixel - f;
  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6.;
  vec2 w1 = (4. - 6. * f * f + 3. * f * f * f) / 6.;
  vec2 w3 = f * f * f / 6.;
  vec2 w2 = 1. - w0 - w1 - w3;
  vec2 g0 = w0 + w1;
  vec2 g1 = w2 + w3;
  vec2 h0 = (corner - .5 + w1 / g0) / size;
  vec2 h1 = (corner + 1.5 + w3 / g1) / size;
  float row0 = g0.x * textureLod(picture, h0, halved).r + g1.x * textureLod(picture, vec2(h1.x, h0.y), halved).r;
  float row1 = g0.x * textureLod(picture, vec2(h0.x, h1.y), halved).r + g1.x * textureLod(picture, h1, halved).r;
  return g0.y * row0 + g1.y * row1;
}

// from shelf to abyss, with the real seabed shaded in, and engraved water lines that follow the coast
vec3 seaColor(float height, float slope, float shore) {
  float depth = clamp((.4980 - height) / .4980, 0., 1.);
  vec3 sea = mix(vec3(.105, .385, .520), vec3(.045, .205, .345), smoothstep(.0, .52, depth));
  sea = mix(sea, vec3(.018, .092, .180), smoothstep(.48, .95, depth));
  sea *= mix(.66, 1.34, slope);
  float offshore = pow(clamp((.5 - shore) * 2., 0., 1.), 1.6667) * 24.;
  float lineWidth = max(fwidth(offshore) * 1.1, .05);
  float lines = 0.;
  for (float i = 1.; i < 4.; i++) {
    lines += (1. - smoothstep(0., lineWidth, abs(offshore - i * i * .62 - .35))) * (.55 - .14 * i);
  }
  return sea + vec3(.36, .66, .80) * lines * .34 * smoothstep(90., 900., scale);
}

vec3 landColor(float height, float slope, float close) {
  float altitude = clamp((height - .502) / .498, 0., 1.);
  vec3 land = mix(vec3(.175, .272, .345), vec3(.330, .430, .492), smoothstep(.10, .62, altitude));
  land = mix(land, vec3(.72, .80, .85), smoothstep(.66, .95, altitude));
  return land * mix(mix(.42, .10, close), mix(1.5, 1.95, close), slope);
}

// a sharp core plus a blurred copy for the glow, close up smoothed and thinned out
vec3 cityLights(float close) {
  float smoothed = soft(night, place, coarser.w);
  float glow = texture(night, place, 2.6).r;
  float wideGlow = texture(night, place, 4.4).r;
  float thin = clamp(smoothed - glow * .42 - wideGlow * .36, 0., 1.);
  float core = mix(texture(night, place, coarser.w).r, smoothed, close);
  core = mix(core, min(1., thin * thin * 5.5), close);
  vec3 halo = vec3(1., .72, .62) * glow * .85 + vec3(.95, .52, .55) * wideGlow * .55;
  return vec3(1., .90, .80) * core * 1.05 + halo * (1. - close * .86);
}

// a front of light with a faint trail behind it
float newsFront(vec3 ground) {
  float ahead = acos(clamp(dot(ground, newsFrom), -1., 1.)) - newsReach;
  float front = ahead / .030;
  float trail = min(ahead, 0.) / .26;
  return exp(-front * front) + .42 * exp(-trail * trail) * step(ahead, 0.);
}

float rainAt(vec3 ground) {
  float aside = asin(clamp(dot(ground, rainAxis), -1., 1.)) / .045;
  float along = acos(clamp(dot(ground, rainMiddle), -1., 1.));
  return exp(-aside * aside) * (1. - smoothstep(rainReach - .01, rainReach + .05, along));
}

// the ring of aurora around the magnetic pole
vec3 aurora(vec3 ground, float magneticLatitude, float day) {
  float around = atan(ground.y, ground.x);
  float edge = 1.04 + .035 * sin(around * 3. + stormTime * .4) + .018 * sin(around * 11. - stormTime * .7);
  float above = magneticLatitude - edge;
  float curtain = smoothstep(-.012, .012, above) * exp(-max(above, 0.) / .075);
  float waves = sin(around * 95. + 3. * sin(around * 17. + stormTime) + stormTime * 1.3);
  float rays = .62 + .38 * waves * sin(around * 37. - stormTime * .8);
  vec3 greenToViolet = mix(vec3(.16, .86, .58), vec3(.60, .36, .86), smoothstep(.0, .13, above));
  return greenToViolet * curtain * rays * storm * .95 * mix(1., .4, day);
}

void main() {
  vec3 ground = normalize(up);
  float height = texture(elevation, place, coarser.x).r;
  float slope = clamp(texture(shade, place, coarser.y).r * 1.28 * .62, 0., 1.);
  float shore = texture(coast, place, coarser.z).r;
  float blur = max(fwidth(shore), .004);
  float land = smoothstep(.5 - blur, .5 + blur, shore);
  float close = smoothstep(700., 3200., scale);
  float daylight = dot(ground, sun);
  float day = smoothstep(-.16, .22, daylight);

  vec3 c = mix(seaColor(height, slope, shore), landColor(height, slope, close), land);
  float coastline = 1. - smoothstep(0., blur * 1.6, abs(shore - .5));
  c += vec3(.50, .76, .88) * coastline * .42;
  c *= mix(mix(.46, .86, close), 1.36, smoothstep(-.12, .40, daylight));
  vec3 lights = cityLights(close);
  c += lights * mix(1., .10, day);

  // the globe is darker towards its edge and has a thin rim of air
  float middle = pow(max(facing, 0.), EDGE_FALLOFF) * globe;
  c *= mix(1., .62 + .46 * middle, globe);
  float rim = pow(1. - clamp(facing, 0., 1.), 3.2) * globe;
  c += vec3(.30, .62, .88) * rim * mix(.35, .95, day);

  if (newsLight > 0.) {
    vec3 lit = c * mix(newsGround, 2., land) + lights * 2.5 + vec3(.045, .075, .10) * newsGround;
    c += lit * newsFront(ground) * newsLight;
  }
  if (rain > 0.) c *= 1. - .58 * rainAt(ground) * rain;
  if (storm > 0.) {
    float magneticLatitude = asin(clamp(dot(ground, MAGNETIC_POLE), -1., 1.));
    c = mix(c, c * .72, storm * .5 * smoothstep(.75, 1.25, magneticLatitude));
    c += aurora(ground, magneticLatitude, day);
  }

  // the flat map fades out towards the poles
  float onMap = smoothstep(-1.10, -1.00, latitude) * (1. - smoothstep(1.22, 1.44, latitude));
  float alpha = mix(onMap, 1., globe);
  color = vec4(c * alpha, alpha);
}`,
};

export const HALO = {
  uniforms: [...CAMERA, 'sunSide'] as const,

  vertex: `#version 300 es
in vec2 corner;
out vec2 at;
void main() {
  at = corner;
  gl_Position = vec4(corner, .999, 1.);
}`,

  fragment: `#version 300 es
precision highp float;
in vec2 at;
out vec4 color;
uniform vec2 center, stage, shift;
uniform float scale, globe;
uniform vec2 sunSide;   // the side of the globe on which the sun stands
void main() {
  vec2 pixel = vec2((at.x * .5 + .5) * stage.x, (.5 - at.y * .5) * stage.y);
  vec2 fromCenter = (pixel - center) / scale * vec2(1., -1.) + shift;
  float height = max(length(fromCenter) - 1., 0.) * scale;
  float glow = exp(-height / 2.6) * .70 + exp(-height / 20.) * .46 + exp(-height / 95.) * .16;
  float light = .55 + .45 * dot(normalize(fromCenter + 1e-4), sunSide);
  float alpha = glow * globe * light;
  color = vec4(vec3(.32, .64, .92) * alpha, alpha * .9);
}`,
};
