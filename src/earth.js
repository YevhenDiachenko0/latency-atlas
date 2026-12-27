// Draws the Earth with WebGL2 and holds the camera and the projection that every other layer shares.
// Two views, blended by cam.m: 0 = flat Equal Earth map, 1 = globe.
const RAD = Math.PI / 180;
const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
const eeY = la => { const t = Math.asin(M * Math.sin(la)), q = t * t, s = q * q * q; return t * (A1 + A2 * q + s * (A3 + A4 * q)); };
const eeX = (dl, la) => { const t = Math.asin(M * Math.sin(la)), q = t * t, s = q * q * q; return dl * Math.cos(t) / (M * (A1 + 3 * A2 * q + s * (7 * A3 + 9 * A4 * q))); };
const wrap = d => ((d + 540) % 360 + 360) % 360 - 180;

const cam = { lon: -40, lat: 25, k: 300, ox: 0, oy: 0, m: 0, r: 0, cx: 400, cy: 300, w: 800, h: 600 };

// lon/lat in degrees, alt in Earth radii. Writes into out: x, y in CSS px and v, 1 when it faces the viewer.
function project(lon, lat, alt, out) {
  const dl = wrap(lon - cam.lon) * RAD, la = lat * RAD, la0 = cam.lat * RAD, m = cam.m, k = cam.k;
  let fx = 0, fy = 0, gx = 0, gy = 0, v = 1;
  if (m < 1) { fx = eeX(dl, la); fy = eeY(la) - eeY(la0) + alt * 1.15; }
  if (m > 0) {
    const r = 1 + alt, cl = Math.cos(la), z = Math.sin(la0) * Math.sin(la) + Math.cos(la0) * cl * Math.cos(dl);
    const ax = r * cl * Math.sin(dl), ay = r * (Math.cos(la0) * Math.sin(la) - Math.sin(la0) * cl * Math.cos(dl)), cr = Math.cos(cam.r), sr = Math.sin(cam.r); gx = ax * cr - ay * sr - cam.ox; gy = ax * sr + ay * cr - cam.oy;
    if (z < 0 && m > .5 && (gx + cam.ox) ** 2 + (gy + cam.oy) ** 2 < 1.0005) v = 0;
  }
  out.x = cam.cx + k * (fx * (1 - m) + gx * m); out.y = cam.cy - k * (fy * (1 - m) + gy * m); out.v = v;
  out.d = dl; return out;
}

const VS = `#version 300 es
in vec2 p; uniform vec2 uC,uV,uO,uL,uR; uniform float uK,uM; out vec2 uv; out vec3 n; out float vz; out float la;
const float M=.8660254;
void main(){ float dl=p.x, l0=uL.y; la=p.y; float t=asin(M*sin(la)),q=t*t,s=q*q*q, t0=asin(M*sin(l0)),q0=t0*t0,s0=q0*q0*q0;
 vec2 f=vec2(dl*cos(t)/(M*(1.340264-.243318*q+s*(.006251+.034164*q))), t*(1.340264-.081106*q+s*(.000893+.003796*q))-t0*(1.340264-.081106*q0+s0*(.000893+.003796*q0)));
 float cl=cos(la); vec2 g=vec2(cl*sin(dl), cos(l0)*sin(la)-sin(l0)*cl*cos(dl)); g=vec2(g.x*uR.x-g.y*uR.y,g.x*uR.y+g.y*uR.x)-uO; float z=sin(l0)*sin(la)+cos(l0)*cl*cos(dl);
 vec2 P=mix(f,g,uM); vec2 px=uC+uK*vec2(P.x,-P.y); gl_Position=vec4(px.x/uV.x*2.-1.,1.-px.y/uV.y*2.,-z*.9*uM,1.);
 float lon=dl+uL.x; uv=vec2(lon/6.2831853+.5,.5-la/3.14159265); n=vec3(cl*cos(lon),cl*sin(lon),sin(la)); vz=z; }`;

const FS = `#version 300 es
precision highp float; in vec2 uv; in vec3 n; in float vz; in float la; out vec4 o;
uniform sampler2D tE,tS,tC,tN; uniform vec3 uSun,uSrc,uRa,uRm; uniform float uM,uK,uW,uA,uG,uSt,uTi,uRh,uRn;
float soft(sampler2D t,vec2 p){ // cubic smoothing, so that enlarged pixels do not show
 vec2 S=vec2(textureSize(t,0)),q=p*S-.5,f=fract(q),i=q-f; vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=(i-.5+w1/g0)/S,h1=(i+1.5+w3/g1)/S;
 return g0.y*(g0.x*textureLod(t,h0,0.).r+g1.x*textureLod(t,vec2(h1.x,h0.y),0.).r)+g1.y*(g0.x*textureLod(t,vec2(h0.x,h1.y),0.).r+g1.x*textureLod(t,h1,0.).r); }
void main(){
 float s=texture(tC,uv).r, w=max(fwidth(s),.004), e=texture(tE,uv).r, sh=texture(tS,uv).r*1.28;
 float land=smoothstep(.5-w,.5+w,s);
 float dep=clamp((.4980-e)/.4980,0.,1.), hi=clamp((e-.502)/.498,0.,1.);
 float day=smoothstep(-.16,.22,dot(normalize(n),uSun));
 // sea: shelf to abyss, with the real seabed shaded in
 vec3 sea=mix(vec3(.105,.385,.520),vec3(.045,.205,.345),smoothstep(.0,.52,dep)); sea=mix(sea,vec3(.018,.092,.180),smoothstep(.48,.95,dep));
 sea*=mix(.66,1.34,clamp(sh*.62,0.,1.));
 // engraved water lines that follow the coast
 float cd=pow(clamp((.5-s)*2.,0.,1.),1.6667)*24.; float wl=0.; for(float i=1.;i<4.;i++){ wl+=(1.-smoothstep(0.,max(fwidth(cd)*1.1,.05),abs(cd-i*i*.62-.35)))*(.55-.14*i);} 
 sea+=vec3(.36,.66,.80)*wl*.34*smoothstep(90.,900.,uK);
 vec3 lnd=mix(vec3(.175,.272,.345),vec3(.330,.430,.492),smoothstep(.10,.62,hi)); lnd=mix(lnd,vec3(.72,.80,.85),smoothstep(.66,.95,hi));
 float zz=smoothstep(700.,3200.,uK); lnd*=mix(mix(.42,.10,zz),mix(1.5,1.95,zz),clamp(sh*.62,0.,1.));
 vec3 c=mix(sea,lnd,land);
 float coast=1.-smoothstep(0.,w*1.6,abs(s-.5)); c+=vec3(.50,.76,.88)*coast*.42;
 float z=smoothstep(700.,3200.,uK); c*=mix(mix(.46,.86,z),1.36,smoothstep(-.12,.40,dot(normalize(n),uSun)));
 // city lights: a sharp core plus a blurred copy for the glow. Close up they are smoothed and thinned out.
 float n0=mix(texture(tN,uv).r,soft(tN,uv),z), n1=texture(tN,uv,2.6).r, n2=texture(tN,uv,4.4).r; float hp=clamp(soft(tN,uv)-n1*.42-n2*.36,0.,1.); n0=mix(n0,min(1.,hp*hp*5.5),z);
 vec3 li=vec3(1.,.90,.80)*n0*1.05+(vec3(1.,.72,.62)*n1*.85+vec3(.95,.52,.55)*n2*.55)*(1.-z*.86);
 c+=li*mix(1.,.10,day);
 float glint=pow(max(vz,0.),1.)*uM; c*=mix(1.,.62+.46*glint,uM);
 float rim=pow(1.-clamp(vz,0.,1.),3.2)*uM; c+=vec3(.30,.62,.88)*rim*mix(.35,.95,day);
 // news: a front of light over the real ground, with a faint trail behind it
 vec3 N=normalize(n); if(uA>0.){ float fr=acos(clamp(dot(N,uSrc),-1.,1.))-uW; float p=fr/.030,q=min(fr,0.)/.26; float band=exp(-p*p)+.42*exp(-q*q)*step(fr,0.); c+=(c*mix(uG,2.,land)+li*2.5+vec3(.045,.075,.10)*uG)*band*uA; }
 // heavy rain: the ground under the blocked towers turns dark
 if(uRn>0.){ float w=asin(clamp(dot(N,uRa),-1.,1.))/.045; float cell=exp(-w*w)*(1.-smoothstep(uRh-.01,uRh+.05,acos(clamp(dot(N,uRm),-1.,1.)))); c*=1.-.58*cell*uRn; }
 // solar storm: the ring of aurora around the magnetic pole
 if(uSt>0.){ float ml=asin(clamp(dot(N,vec3(.0523,-.1524,.9869)),-1.,1.)), az=atan(N.y,N.x); float ov=1.04+.035*sin(az*3.+uTi*.4)+.018*sin(az*11.-uTi*.7); float d=ml-ov; float cur=smoothstep(-.012,.012,d)*exp(-max(d,0.)/.075); float ray=.62+.38*sin(az*95.+3.*sin(az*17.+uTi)+uTi*1.3)*sin(az*37.-uTi*.8); c=mix(c,c*.72,uSt*.5*smoothstep(.75,1.25,ml)); c+=mix(vec3(.16,.86,.58),vec3(.60,.36,.86),smoothstep(.0,.13,d))*cur*ray*uSt*.95*mix(1.,.4,day); }
 float a=mix(smoothstep(-1.10,-1.00,la)*(1.-smoothstep(1.22,1.44,la)),1.,uM);
 o=vec4(c*a,a); }`;

const HV = `#version 300 es
in vec2 p; out vec2 q; void main(){q=p;gl_Position=vec4(p,.999,1.);}`;
const HF = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform vec2 uC,uV,uO; uniform float uK,uM; uniform vec2 uS;
void main(){ vec2 px=vec2((q.x*.5+.5)*uV.x,(.5-q.y*.5)*uV.y); vec2 d=(px-uC)/uK*vec2(1.,-1.)+uO; float r=length(d);
 float lit=.55+.45*dot(normalize(d+1e-4),uS); float h=max(r-1.,0.)*uK; float g=exp(-h/2.6)*.70+exp(-h/20.)*.46+exp(-h/95.)*.16; float a=g*uM*lit; o=vec4(vec3(.32,.64,.92)*a,a*.9); }`;

const LIT = { lon: 0, lat: 0, w: 0, a: 0, g: 2, st: 0, ti: 0, rn: 0, p: null, q: null }; // what the news and the weather do to the ground, set by app.js
const earth = {
  ok: false, tex: {},
  init(cv) {
    const gl = this.gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return false;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return { p, u: new Proxy({}, { get: (c, k) => c[k] ??= gl.getUniformLocation(p, k) }) }; };
    this.main = prog(VS, FS); this.halo = prog(HV, HF);
    const X = 288, Y = 144, v = new Float32Array((X + 1) * (Y + 1) * 2), ix = new Uint32Array(X * Y * 6); let a = 0, b = 0;
    for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) { v[a++] = (i / X * 2 - 1) * Math.PI; v[a++] = (.5 - j / Y) * Math.PI; }
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const q = j * (X + 1) + i; ix.set([q, q + X + 1, q + 1, q + 1, q + X + 1, q + X + 2], b); b += 6; }
    this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); this.n = b;
    this.qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); return true;
  },
  setTex(name, bmp) {
    const gl = this.gl, old = this.tex[name], t = this.tex[name] = gl.createTexture(); if (old) gl.deleteTexture(old); const an = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  },
  draw(sun) {
    const gl = this.gl; if (!this.ok) return; const c = gl.canvas;
    gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const com = u => { gl.uniform2f(u.uC, cam.cx, cam.cy); gl.uniform2f(u.uV, cam.w, cam.h); gl.uniform2f(u.uO, cam.ox, cam.oy); gl.uniform1f(u.uK, cam.k); gl.uniform1f(u.uM, cam.m); };
    const sl = sun.lon * RAD, sa = sun.lat * RAD, S = [Math.cos(sa) * Math.cos(sl), Math.cos(sa) * Math.sin(sl), Math.sin(sa)];
    if (cam.m > .01) { const dl = (sun.lon - cam.lon) * RAD, l0 = cam.lat * RAD; gl.disable(gl.DEPTH_TEST); gl.useProgram(this.halo.p); com(this.halo.u); const hx = Math.cos(sa) * Math.sin(dl), hy = Math.cos(l0) * Math.sin(sa) - Math.sin(l0) * Math.cos(sa) * Math.cos(dl); gl.uniform2f(this.halo.u.uS, hx * Math.cos(cam.r) - hy * Math.sin(cam.r), hx * Math.sin(cam.r) + hy * Math.cos(cam.r)); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); const u = this.main.u; gl.useProgram(this.main.p); com(u); gl.uniform2f(u.uL, cam.lon * RAD, cam.lat * RAD); gl.uniform2f(u.uR, Math.cos(cam.r), Math.sin(cam.r)); gl.uniform3f(u.uSun, ...S); const V = (lo, la) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)], L = LIT; gl.uniform3f(u.uSrc, ...V(L.lon, L.lat)); for (const [k, v] of [['uW', L.w], ['uA', L.a], ['uG', L.g], ['uSt', L.st], ['uTi', L.ti], ['uRn', L.rn]]) gl.uniform1f(u[k], v);
    if (L.rn) { const A = V(...L.p), B = V(...L.q), X = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], s = Math.hypot(...X) || 1, Y = A.map((v, i) => v + B[i]), m = Math.hypot(...Y) || 1; gl.uniform3f(u.uRa, ...X.map(v => v / s)); gl.uniform3f(u.uRm, ...Y.map(v => v / m)); gl.uniform1f(u.uRh, Math.asin(Math.min(1, s)) / 2); }
    ['elev', 'shade', 'sdf', 'night'].forEach((k, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[k]); gl.uniform1i(u[['tE', 'tS', 'tC', 'tN'][i]], i); });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_INT, 0);
  }
};

// Height samples for the cross-section: metres above sea level, and whether the point is land.
const relief = {
  w: 2048, h: 1024, e: null, c: null,
  read(bmp) { const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, this.w, this.h); const d = x.getImageData(0, 0, this.w, this.h).data, o = new Uint8Array(this.w * this.h); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; return o; },
  at(a, lon, lat) { if (!a) return 127; const fx = ((lon + 180) / 360 + 1) % 1 * this.w - .5, fy = (90 - lat) / 180 * this.h - .5, x = Math.floor(fx), y = Math.max(0, Math.min(this.h - 2, Math.floor(fy))), u = fx - x, v = fy - y, g = (i, j) => a[j * this.w + ((i % this.w) + this.w) % this.w]; return (g(x, y) * (1 - u) + g(x + 1, y) * u) * (1 - v) + (g(x, y + 1) * (1 - u) + g(x + 1, y + 1) * u) * v; },
  land(lon, lat) { return this.at(this.c, lon, lat) > 127.5; },
  metres(lon, lat) { const v = this.at(this.e, lon, lat); return v < 127.5 ? -(((127.5 - v) / 127) ** 2) * 8000 : ((v - 127.5) / 127) ** 2 * 6500; }
};

function sunAt(t) {
  const d = t / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)) / RAD, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD, gmst = (18.697374558 + 24.06570982441908 * d) % 24 * 15;
  return { lon: wrap(ra - gmst), lat: dec };
}
