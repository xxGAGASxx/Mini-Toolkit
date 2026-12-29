/* WebGL2 viewer: orbit camera, two shadow maps (key light and open sky), wireframe, ground grid,
 * human silhouette for scale, and an optional projection without perspective (o.iso). */
(function () {
'use strict';
const PS = globalThis.PS, { sub, cross, dot, norm, clamp } = PS;

const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec3 aM;
uniform mat4 uVP, uKey, uSky; uniform float uBN; out vec3 vP, vN, vC, vM; out vec4 vK, vS;
void main(){ vP=aP; vN=aN; vC=aC; vM=aM; vec4 p=vec4(aP,1.); vK=uKey*vec4(aP+aN*uBN,1.); vS=uSky*p; gl_Position=uVP*p; }`;
const COMMON = `
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float pcf(highp sampler2DShadow m, vec4 c, float r, float bias, int n, float rot){
  vec3 q=c.xyz/c.w*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.) return 1.;
  float s=0.; for(int i=0;i<n;i++){ float a=float(i)*2.3999632+rot*6.2831, d=sqrt((float(i)+.5)/float(n))*r; s+=texture(m,vec3(q.xy+vec2(cos(a),sin(a))*d,q.z-bias-d*uSlope)); }
  return s/float(n); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vP, vN, vC, vM; in vec4 vK, vS; uniform vec3 uEye, uLight; uniform highp sampler2DShadow uKeyMap, uSkyMap; uniform int uMode; uniform float uSlope; out vec4 o;
${COMMON}
vec3 env(vec3 d, float r){ float t=d.y*.5+.5; vec3 c=mix(vec3(.30,.27,.27),vec3(.60,.68,.80),smoothstep(.15-r*.3,.75+r*.3,t));
  c+=vec3(1.5,1.4,1.25)*smoothstep(.55-r*.5,.95,dot(d,normalize(vec3(-.55,.6,.6))))*(1.-r*.6); c+=vec3(.7,.85,1.)*smoothstep(.6-r*.4,.95,dot(d,normalize(vec3(.9,.25,-.3))))*(1.-r*.6); return c; }
vec3 tone(vec3 c){ float x=min(c.r,min(c.g,c.b)), k=x<.08?x-6.25*x*x:.04; c-=k; float p=max(c.r,max(c.g,c.b)); if(p<.76) return c; float d=.24, n=1.-d*d/(p+d-.76); c*=n/p; float g=1.-1./(.15*(p-n)+1.); return mix(c,vec3(n),g); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); }
void main(){
  if(uMode==3){ o=vec4(srgb(vC),1.); return; } // unlit: material x vertex color, nothing else
  vec3 N=normalize(vN), V=normalize(uEye-vP); if(uMode==2){ o=vec4(N*.5+.5,1.); return; }
  vec3 A=uMode==1?vec3(.55):vC; float R=uMode==1?.8:max(vM.x,.08), M=uMode==1?0.:vM.y;
  float rot=ign(gl_FragCoord.xy), nl=max(dot(N,uLight),0.);
  float sh=nl>0.?pcf(uKeyMap,vK,.0035,.0016,12,rot):0., sky=pcf(uSkyMap,vS,.085,.004,20,rot);
  float ao=mix(.34,1.,sky)*mix(.75,1.,clamp(vP.y*3.+.3,0.,1.)); if(N.y<0.) ao=mix(ao,.42,min(1.,-N.y));
  vec3 amb=mix(vec3(.36,.31,.30),vec3(.80,.88,1.02),N.y*.5+.5)*ao*.72;
  vec3 key=vec3(2.35,2.16,1.9)*nl*sh, L2=normalize(vec3(.8,.35,-.45)); vec3 rim=vec3(.35,.45,.6)*max(dot(N,L2),0.)*.8;
  vec3 F0=mix(vec3(.04),A,M), H=normalize(V+uLight); float a=R*R, nh=max(dot(N,H),0.), nv=max(dot(N,V),.02), d=nh*nh*(a*a-1.)+1.;
  float D=a*a/(3.1416*d*d), k=(R+1.)*(R+1.)/8., G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
  vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.), Fv=F0+(max(vec3(1.-R),F0)-F0)*pow(1.-nv,5.);
  vec3 c=A*(1.-M)*(amb+key/3.1416*1.35+rim*.5)+D*G*F*key+Fv*env(reflect(-V,N),R)*mix(1.,.45,R)*ao*1.15;
  if(uMode==0) c+=vC*vM.z*.9;
  o=vec4(srgb(tone(c)),1.); }`;
const GVS = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uVP, uKey, uSky; uniform float uR; uniform vec3 uC; out vec3 vP; out vec4 vK, vS;
void main(){ vP=vec3(aP.x*uR+uC.x,0.,aP.z*uR+uC.z); vec4 p=vec4(vP,1.); vK=uKey*p; vS=uSky*p; gl_Position=uVP*p; }`;
const GFS = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 vP; in vec4 vK, vS; uniform highp sampler2DShadow uKeyMap, uSkyMap; uniform float uR, uGrid, uSlope; uniform vec3 uC, uInk; out vec4 o;
${COMMON}
void main(){ float rot=ign(gl_FragCoord.xy), k=1.-pcf(uKeyMap,vK,.006,.0012,14,rot), s=1.-pcf(uSkyMap,vS,.11,.003,24,rot);
  float d=length(vP.xz-uC.xz)/uR, f=1.-smoothstep(.35,1.,d); float a=clamp(k*.34+s*.42,0.,.8)*(1.-smoothstep(.8,1.,d));
  vec2 g=abs(fract(vP.xz-.5)-.5)/fwidth(vP.xz), h=abs(fract(vP.xz*10.-.5)-.5)/fwidth(vP.xz*10.); float fine=1.-smoothstep(.12,.5,max(fwidth(vP.x*10.),fwidth(vP.z*10.)));
  float l=max((1.-min(min(g.x,g.y),1.))*.30,(1.-min(min(h.x,h.y),1.))*.12*fine)*uGrid*f; o=vec4(uInk*(a/(a+l+1e-4))+vec3(1.)*(l/(a+l+1e-4)),max(a,l)); if(o.a<.003) discard; }`;
const DVS = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uVP; void main(){ gl_Position=uVP*vec4(aP,1.); }`;
const DFS = `#version 300 es
precision mediump float; uniform vec4 uCol; out vec4 o; void main(){ o=uCol; }`;
const BVS = `#version 300 es
out vec2 u; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); u=p; gl_Position=vec4(p,.9999,1.); }`;
const BFS = `#version 300 es
precision highp float; in vec2 u; uniform vec3 uA, uB; uniform float uAsp; out vec4 o;
void main(){ float d=length((u-vec2(0.,-.12))*vec2(min(uAsp,1.6)*.75,1.)); vec3 c=mix(uA,uB,smoothstep(.1,1.5,d)); c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.067,.0058))))-.5)/255.; o=vec4(c,1.); }`;

/* column-major 4x4 */
const m4 = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; };
const look = (e, t, up) => { const z = norm(sub(e, t)), x = norm(cross(up, z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };
const persp = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; };
const ortho = (s, n, f) => [1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (n + f) / (n - f), 1];

/* Outline of a standing person, 1.8 m tall: the right half from the top of the head round the arm and leg to the crotch. */
const HALF = [[0, 1.8], [0.04, 1.794], [0.068, 1.77], [0.08, 1.725], [0.076, 1.675], [0.062, 1.622], [0.047, 1.59], [0.048, 1.55], [0.075, 1.515], [0.14, 1.488], [0.195, 1.462], [0.225, 1.42], [0.238, 1.35], [0.243, 1.25], [0.25, 1.14], [0.262, 1.02], [0.268, 0.9], [0.28, 0.84], [0.277, 0.77], [0.262, 0.725], [0.243, 0.75], [0.236, 0.83], [0.226, 0.9], [0.212, 1.02], [0.2, 1.12], [0.188, 1.24], [0.176, 1.33],
  [0.166, 1.25], [0.152, 1.13], [0.155, 1.05], [0.172, 0.95], [0.176, 0.85], [0.166, 0.68], [0.145, 0.5], [0.146, 0.38], [0.125, 0.2], [0.112, 0.09], [0.135, 0.035], [0.15, 0.008], [0.14, 0], [0.07, 0], [0.056, 0.02], [0.06, 0.09], [0.062, 0.2], [0.058, 0.36], [0.066, 0.5], [0.052, 0.66], [0.014, 0.82]];
const HUMAN = { h: 1.8, w: 0.29, gap: 0.3 }; // height, half width, distance to the prop
const person = () => { // triangles of the outline, rounded with a spline
  const P = HALF.concat(HALF.slice(1).reverse().map(p => [-p[0], p[1]])).reverse(), n = P.length, O = [];
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => P[(i + k + n) % n]); for (let j = 0; j < 4; j++) { const t = j / 4, q = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); O.push([q(0), Math.max(0, q(1)), 0]); } }
  return PS.triangulate(O, O.map((_, i) => i)).flatMap(t => t.flatMap(i => O[i]));
};

class Viewer {
  constructor(canvas, o) {
    this.canvas = canvas; this.o = Object.assign({ mode: 0, wire: false, grid: true, bg: [[0.4, 0.6, 0.6], [0.2, 0.4, 0.4]], clear: false, shadow: 2048 }, o);
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: !!this.o.keep });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.cam = { yaw: 0.62, pitch: 0.36, dist: 4, t: [0, 0.5, 0] }; this.goal = JSON.parse(JSON.stringify(this.cam)); this.fov = 0.5;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
    this.main = prog(VS, FS);
    this.ground = prog(GVS, GFS); this.depth = prog(DVS, DFS); this.back = prog(BVS, BFS);
    const map = s => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, s, s, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, s }; };
    this.maps = [map(this.o.shadow), map(512)];
    this.vao = gl.createVertexArray(); this.vbo = gl.createBuffer(); this.ibo = gl.createBuffer(); this.wao = gl.createVertexArray(); this.wbo = gl.createBuffer(); this.hao = gl.createVertexArray(); this.hbo = gl.createBuffer(); this.pao = gl.createVertexArray(); this.pbo = gl.createBuffer(); this.person = 0;
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    for (const [a, b] of [[this.wao, this.wbo], [this.hao, this.hbo], [this.pao, this.pbo]]) { gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); }
    this.gao = gl.createVertexArray(); gl.bindVertexArray(this.gao); const g = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0, -1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.count = 0; this.lines = 0; this.hull = 0; this.lo = [-1, 0, -1]; this.hi = [1, 1, 1];
  }
  /* compiled: output of PS.compile() with split off. Returns { verts, tris }. */
  setModel(compiled, bounds) {
    const gl = this.gl, data = [], idx = [], wires = [], hull = []; let base = 0, tris = 0;
    const groups = {}; for (const f of compiled.root.faces) (groups[f.s] = groups[f.s] || []).push(f);
    for (const s in groups) {
      const m = compiled.materials[s], g = PS.indexed(groups[s], compiled.colors), n = g.pos.length / 3;
      const gl2 = m.glow ? Math.max(...m.glow) / Math.max(1e-3, ...m.base.map((x, i) => x * (g.col.length ? g.col[i] : 1))) : 0;
      for (let i = 0; i < n; i++) { const c = g.col.length ? [0, 1, 2].map(k => g.col[i * 3 + k] * m.base[k]) : m.base; data.push(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2], c[0], c[1], c[2], m.rough, m.metal, Math.min(gl2, 2.2)); }
      const seen = new Set(); const e = (a, b) => { const P = i => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], A = P(a), B = P(b), k1 = A.map(x => Math.round(x * 1e4)).join(), k2 = B.map(x => Math.round(x * 1e4)).join(), k = k1 < k2 ? k1 + k2 : k2 + k1; if (seen.has(k)) return; seen.add(k); wires.push(...A, ...B); };
      for (let i = 0; i < g.idx.length; i += 3) { const [a, b, c] = [g.idx[i], g.idx[i + 1], g.idx[i + 2]]; idx.push(a + base, b + base, c + base); e(a, b); e(b, c); e(c, a); }
      base += n; tris += g.idx.length / 3;
    }
    for (const k of compiled.root.kids) if (k.collision) for (const f of k.faces) f.p.forEach((p, i) => hull.push(...p, ...f.p[(i + 1) % f.p.length]));
    const up = (b, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.DYNAMIC_DRAW); };
    gl.bindVertexArray(this.vao); up(this.vbo, data); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.DYNAMIC_DRAW); gl.bindVertexArray(null);
    up(this.wbo, wires); up(this.hbo, hull); this.count = idx.length; this.lines = wires.length / 3; this.hull = hull.length / 3; this.lo = bounds.lo; this.hi = bounds.hi; this.dirty = true;
    return { verts: base, tris };
  }
  /* The person stands at the left front corner of the prop. */
  stand() { return [this.lo[0] - HUMAN.gap - HUMAN.w, 0, this.hi[2]]; }
  frame(instant, pad) {
    let { lo, hi } = this; if (this.o.human) { const s = this.stand(); lo = [s[0] - HUMAN.w, Math.min(lo[1], 0), Math.min(lo[2], s[2] - HUMAN.w)]; hi = [hi[0], Math.max(hi[1], HUMAN.h), s[2] + HUMAN.w]; }
    const c = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2), r = Math.hypot(...[0, 1, 2].map(k => hi[k] - lo[k])) / 2, a = this.canvas.width / this.canvas.height || 1;
    this.goal.t = c; this.goal.dist = r / Math.sin(this.fov / 2 * Math.min(1, a)) * (pad || 1.08); if (instant) this.cam = JSON.parse(JSON.stringify(this.goal));
  }
  eye(c) { c = c || this.cam; return [c.t[0] + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.t[1] + Math.sin(c.pitch) * c.dist, c.t[2] + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist]; }
  step() { // eases the camera, returns true while it is still moving
    let mv = 0; const k = 0.24, c = this.cam, g = this.goal; for (const q of ['yaw', 'pitch', 'dist']) { const d = g[q] - c[q]; mv = Math.max(mv, Math.abs(d) / (q === 'dist' ? g.dist : 1)); c[q] += d * k; } for (let i = 0; i < 3; i++) { const d = g.t[i] - c.t[i]; mv = Math.max(mv, Math.abs(d) / g.dist); c.t[i] += d * k; } return mv > 4e-4;
  }
  shadows() {
    const gl = this.gl, c = [0, 1, 2].map(k => (this.lo[k] + this.hi[k]) / 2), r = Math.hypot(...[0, 1, 2].map(k => this.hi[k] - this.lo[k])) / 2 * 1.04 + 0.01;
    this.light = norm([-0.5, 0.92, 0.55]); const L = this.light, h = Math.max(this.hi[1] - this.lo[1], 0.05), rs = Math.max(this.hi[0] - this.lo[0], this.hi[2] - this.lo[2]) / 2 * 1.5 + h * 0.3;
    this.key = m4(ortho(r, 0, r * 4), look([0, 1, 2].map(k => c[k] + L[k] * r * 2), c, [0, 1, 0])); this.sky = m4(ortho(rs, 0, h * 1.4 + 0.2), look([c[0], this.hi[1] + 0.1, c[2]], [c[0], 0, c[2]], [0, 0, 1])); this.bn = r * 0.004;
    gl.useProgram(this.depth.p); gl.bindVertexArray(this.vao); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    [this.key, this.sky].forEach((m, i) => { const s = this.maps[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, s.s, s.s); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(this.depth.u.uVP, false, m); if (this.count) gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0); });
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.dirty = false;
  }
  render() {
    const gl = this.gl, o = this.o, W = this.canvas.width, H = this.canvas.height; if (!W || !H) return; if (this.dirty) this.shadows();
    const cam = this.cam, r = Math.max(4, Math.hypot(this.hi[0] - this.lo[0], this.hi[2] - this.lo[2], this.hi[1]) * 2.2), far = r * 2 + Math.hypot(...cam.t); // r is the radius of the ground
    /* Without perspective the picture is as high as it is at the target with it, and the eye is far off, so that all lines of sight are parallel. */
    const e = this.eye(o.iso ? Object.assign({}, cam, { dist: 1e4 }) : cam), s = cam.dist * Math.tan(this.fov / 2), P = o.iso ? ortho(s, -far, far) : persp(this.fov, W / H, cam.dist * 0.02, cam.dist * 12 + 40); if (o.iso) P[0] *= H / W;
    const vp = this.vp = m4(P, look(o.iso ? cam.t.map((x, i) => x + (e[i] - x) / 1e4) : e, cam.t, [0, 1, 0]));
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    this.maps.forEach((m, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, m.t); });
    if (!o.clear) { gl.useProgram(this.back.p); gl.depthMask(false); gl.uniform3fv(this.back.u.uA, o.bg[0]); gl.uniform3fv(this.back.u.uB, o.bg[1]); gl.uniform1f(this.back.u.uAsp, W / H); gl.bindVertexArray(this.gao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); }
    const set = p => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, vp); gl.uniformMatrix4fv(p.u.uKey, false, this.key); gl.uniformMatrix4fv(p.u.uSky, false, this.sky); gl.uniform1i(p.u.uKeyMap, 0); gl.uniform1i(p.u.uSkyMap, 1); gl.uniform1f(p.u.uSlope, 0.02); };
    gl.enable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); set(this.main); gl.uniform1f(this.main.u.uBN, this.bn); gl.uniform3fv(this.main.u.uEye, e); gl.uniform3fv(this.main.u.uLight, this.light); gl.uniform1i(this.main.u.uMode, o.mode);
    gl.bindVertexArray(this.vao); if (this.count) gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const line = (vao, n, c, thru) => { if (!n) return; gl.useProgram(this.depth.p); gl.uniformMatrix4fv(this.depth.u.uVP, false, vp); gl.uniform4fv(this.depth.u.uCol, c); if (thru) gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(vao); gl.drawArrays(gl.LINES, 0, n); gl.enable(gl.DEPTH_TEST); };
    if (o.wire) line(this.wao, this.lines, [0.02, 0.06, 0.08, 0.62]);
    if (e[1] > 0 && o.floor !== false) { set(this.ground); gl.uniform1f(this.ground.u.uR, r); gl.uniform1f(this.ground.u.uGrid, o.grid ? 1 : 0); gl.uniform3f(this.ground.u.uC, (this.lo[0] + this.hi[0]) / 2, 0, (this.lo[2] + this.hi[2]) / 2); gl.uniform3fv(this.ground.u.uInk, o.ink || [0.02, 0.08, 0.1]); gl.depthMask(false); gl.bindVertexArray(this.gao); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.depthMask(true); }
    if (o.human) { // a flat figure that always turns to the camera
      if (!this.person) { const d = person(); this.person = d.length / 3; gl.bindBuffer(gl.ARRAY_BUFFER, this.pbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); }
      const c = Math.cos(cam.yaw), n = Math.sin(cam.yaw); gl.useProgram(this.depth.p); gl.uniformMatrix4fv(this.depth.u.uVP, false, m4(vp, [c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, ...this.stand(), 1])); gl.uniform4fv(this.depth.u.uCol, [1, 1, 1, 0.82]); gl.bindVertexArray(this.pao); gl.drawArrays(gl.TRIANGLES, 0, this.person);
    }
    if (o.hull) { line(this.hao, this.hull, [0.75, 1, 0.45, 0.95]); }
    gl.disable(gl.BLEND);
  }
}
PS.Viewer = Viewer;
})();
