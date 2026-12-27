// Mighty — WebGL2 Procedural Celadon-Jade Salon Felt Table & GPU Effect Engine
// Renders woven felt texture, warm overhead lamp specular lighting, brass Najeonchilgi oval
// inlays, floating dust motes, and GPU shockwaves/sparks for Mighty, Joker, Joker Call,
// Friend Reveal, and Victory events. Falls back gracefully to Canvas 2D when WebGL2 is absent.

const BG_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const BG_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
// Up to 4 simultaneous shockwaves: xy = center uv, z = age (sec), w = style id
uniform vec4 uWaves[4];
uniform vec3 uWaveColors[4];

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * aspect;

  // Overhead warm lamp slightly shifted toward pointer
  vec2 lampPos = vec2(0.0, 0.04) + (uPointer - 0.5) * 0.06;
  float distLamp = length((p - lampPos) * vec2(0.85, 1.15));

  // Base celadon-jade / deep emerald baize felt palette
  vec3 centerFelt = vec3(0.068, 0.245, 0.205);
  vec3 midFelt    = vec3(0.036, 0.145, 0.128);
  vec3 edgeFelt   = vec3(0.015, 0.058, 0.055);

  vec3 col = mix(centerFelt, midFelt, smoothstep(0.0, 0.58, distLamp));
  col = mix(col, edgeFelt, smoothstep(0.45, 1.05, distLamp));

  // Subtle tactile woven-cloth grain (high-frequency linen crosshatch + soft fiber noise)
  vec2 px = vUv * uRes;
  float weaveX = sin(px.x * 1.35 + sin(px.y * 0.22)) * 0.5 + 0.5;
  float weaveY = sin(px.y * 1.35 + cos(px.x * 0.22)) * 0.5 + 0.5;
  float weave = (weaveX * 0.5 + weaveY * 0.5) - 0.5;
  float fiber = noise(px * 0.18) - 0.5;
  float macroNoise = noise(vUv * 8.0) - 0.5;
  col += vec3(0.012, 0.022, 0.018) * weave;
  col += vec3(0.014, 0.024, 0.019) * fiber;
  col += vec3(0.009, 0.018, 0.015) * macroNoise;

  // Warm overhead lamp highlight pool
  float lampGlow = exp(-distLamp * distLamp * 4.2);
  col += vec3(0.095, 0.115, 0.075) * lampGlow;

  // Subtle brass lacquer table oval inlays framing the center arena
  vec2 ovalScale = vec2(0.60, 0.34);
  vec2 ep = (p - vec2(0.0, 0.03)) / ovalScale;
  float rOval = length(ep);
  float aa = 1.6 / max(min(uRes.x, uRes.y), 1.0);

  float ringOuter = smoothstep(aa * 2.4, 0.0, abs(rOval - 1.0));
  float ringInner = smoothstep(aa * 1.8, 0.0, abs(rOval - 0.965));
  float arenaRing = smoothstep(aa * 2.0, 0.0, abs(rOval - 0.44));

  // Subtle shimmering metallic antique brass color
  float angle = atan(ep.y, ep.x);
  float sheen = 0.72 + 0.28 * sin(angle * 2.0 + uTime * 0.35);
  vec3 brass = vec3(0.84, 0.69, 0.34) * sheen;

  col = mix(col, brass, ringOuter * 0.28);
  col = mix(col, brass, ringInner * 0.14);
  col = mix(col, brass, arenaRing * 0.16);

  // Subtle corner diamond filigree dots at cardinal points of inner arena
  float cardinal = max(
    smoothstep(0.014, 0.004, length(ep - vec2(0.44, 0.0))),
    max(
      smoothstep(0.014, 0.004, length(ep - vec2(-0.44, 0.0))),
      max(
        smoothstep(0.014, 0.004, length(ep - vec2(0.0, 0.44))),
        smoothstep(0.014, 0.004, length(ep - vec2(0.0, -0.44)))
      )
    )
  );
  col = mix(col, brass * 1.2, cardinal * 0.45);

  // Dynamic GPU Shockwaves for Mighty / Joker / Joker Call / Friend Reveal / Victory
  for (int i = 0; i < 4; i++) {
    float age = uWaves[i].z;
    if (age > 0.0 && age < 1.8) {
      vec2 center = (uWaves[i].xy - 0.5) * aspect;
      float d = length(p - center);
      float radius = age * 0.72;
      float fade = (1.0 - smoothstep(0.15, 1.75, age));
      float ring = exp(-pow((d - radius) / (0.025 + age * 0.045), 2.0));
      float halo = exp(-d * d * (9.0 + age * 8.0)) * (1.0 - smoothstep(0.0, 0.85, age));
      vec3 wCol = uWaveColors[i];
      // Add shimmering harmonic modulation for Joker (style 2)
      if (uWaves[i].w > 1.5 && uWaves[i].w < 2.5) {
        float swirl = 0.75 + 0.25 * sin(atan(p.y - center.y, p.x - center.x) * 6.0 - age * 7.0);
        ring *= swirl;
      }
      col += wCol * (ring * 0.55 + halo * 0.42) * fade;
    }
  }

  // Deep salon edge vignette
  float vig = smoothstep(1.18, 0.25, length(p * vec2(0.88, 1.05)));
  col *= (0.48 + 0.52 * vig);

  fragColor = vec4(col, 1.0);
}`;

const PARTICLE_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in float aSize;
layout(location = 2) in vec4 aColor;
uniform float uDpr;
out vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = aSize * uDpr;
}`;

const PARTICLE_FRAG = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 fragColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (r > 0.5) discard;
  float alpha = pow(1.0 - r * 2.0, 1.8) * vColor.a;
  fragColor = vec4(vColor.rgb * alpha, alpha);
}`;

const EFFECT_PALETTES = {
  mighty:        { rgb: [0.98, 0.78, 0.30], style: 1, count: 48, speed: 0.42 },
  joker:         { rgb: [0.68, 0.42, 0.98], style: 2, count: 44, speed: 0.38 },
  joker_call:    { rgb: [0.95, 0.28, 0.28], style: 3, count: 36, speed: 0.45 },
  friend_reveal: { rgb: [0.24, 0.88, 0.65], style: 4, count: 42, speed: 0.36 },
  trick_win:     { rgb: [0.88, 0.74, 0.38], style: 1, count: 18, speed: 0.22 },
  victory:       { rgb: [1.00, 0.84, 0.36], style: 1, count: 72, speed: 0.50 },
};

export class TableGL {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.ctx2d = null;
    this.pointer = [0.5, 0.5];
    this.targetPointer = [0.5, 0.5];
    this.startTime = performance.now();
    this.lastTime = this.startTime;
    this.rafId = 0;

    // 4 shockwave slots
    this.waves = Array.from({ length: 4 }, () => ({
      x: 0.5, y: 0.5, age: 99, style: 0, color: [0.9, 0.75, 0.3],
    }));
    this.nextWaveIdx = 0;

    // Ambient motes + burst sparks
    this.ambient = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.008,
      vy: 0.004 + Math.random() * 0.008,
      size: 2.2 + Math.random() * 3.4,
      phase: Math.random() * Math.PI * 2,
    }));
    this.sparks = [];
    this.maxParticles = 240;
    this.particleBufferData = new Float32Array(this.maxParticles * 7);

    this.init();
  }

  init() {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    });
    if (gl) {
      try {
        this.setupWebGL2(gl);
        this.gl = gl;
      } catch (_err) {
        this.gl = null;
      }
    }
    if (!this.gl) {
      this.ctx2d = this.canvas.getContext('2d');
    }
    this.resize();
    this.loop();
  }

  compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Shader compile failed: ' + info);
    }
    return sh;
  }

  linkProgram(gl, vsSrc, fsSrc) {
    const vs = this.compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error('Program link failed: ' + info);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return prog;
  }

  setupWebGL2(gl) {
    this.bgProg = this.linkProgram(gl, BG_VERT, BG_FRAG);
    this.bgVao = gl.createVertexArray();
    this.uRes = gl.getUniformLocation(this.bgProg, 'uRes');
    this.uTime = gl.getUniformLocation(this.bgProg, 'uTime');
    this.uPointer = gl.getUniformLocation(this.bgProg, 'uPointer');
    this.uWaves = gl.getUniformLocation(this.bgProg, 'uWaves');
    this.uWaveColors = gl.getUniformLocation(this.bgProg, 'uWaveColors');

    this.pProg = this.linkProgram(gl, PARTICLE_VERT, PARTICLE_FRAG);
    this.uDpr = gl.getUniformLocation(this.pProg, 'uDpr');
    this.pVao = gl.createVertexArray();
    this.pVbo = gl.createBuffer();

    gl.bindVertexArray(this.pVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.particleBufferData.byteLength, gl.DYNAMIC_DRAW);
    const stride = 7 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 12);
    gl.bindVertexArray(null);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.dpr = dpr;
    if (this.gl) {
      this.gl.viewport(0, 0, w, h);
    }
  }

  setPointer(nx, ny) {
    this.targetPointer[0] = nx;
    this.targetPointer[1] = 1.0 - ny; // WebGL y-up
  }

  /**
   * Trigger a shockwave + particle burst at normalized viewport coords (nx, ny in 0..1, y-down).
   */
  triggerEffect(type, nx = 0.5, ny = 0.46) {
    const cfg = EFFECT_PALETTES[type] || EFFECT_PALETTES.trick_win;
    const glY = 1.0 - ny;

    const w = this.waves[this.nextWaveIdx];
    this.nextWaveIdx = (this.nextWaveIdx + 1) % this.waves.length;
    w.x = nx;
    w.y = glY;
    w.age = 0.001;
    w.style = cfg.style;
    w.color = [...cfg.rgb];

    const aspect = this.canvas.width / Math.max(this.canvas.height, 1);
    for (let i = 0; i < cfg.count; i++) {
      if (this.sparks.length >= this.maxParticles - this.ambient.length) break;
      const angle = (Math.PI * 2 * i) / cfg.count + (Math.random() - 0.5) * 0.4;
      const spd = cfg.speed * (0.35 + Math.random() * 0.85);
      this.sparks.push({
        x: nx,
        y: glY,
        vx: (Math.cos(angle) * spd) / Math.max(aspect, 0.7),
        vy: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.7,
        size: 3.5 + Math.random() * 5.5,
        rgb: cfg.rgb,
      });
    }
  }

  step(dt, tSec) {
    this.pointer[0] += (this.targetPointer[0] - this.pointer[0]) * Math.min(1, dt * 4);
    this.pointer[1] += (this.targetPointer[1] - this.pointer[1]) * Math.min(1, dt * 4);

    for (const w of this.waves) {
      if (w.age < 5) w.age += dt;
    }

    for (const m of this.ambient) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y > 1.04) {
        m.y = -0.04;
        m.x = Math.random();
      }
      if (m.x < -0.04) m.x = 1.04;
      if (m.x > 1.04) m.x = -0.04;
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-2.3 * dt);
      s.vx *= drag;
      s.vy = s.vy * drag + 0.04 * dt; // Gentle buoyant rise
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }

    if (this.gl) {
      this.renderWebGL2(tSec);
    } else if (this.ctx2d) {
      this.renderFallback2D();
    }
  }

  renderWebGL2(tSec) {
    const gl = this.gl;

    // 1. Background felt + brass inlays + shockwaves
    gl.disable(gl.BLEND);
    gl.useProgram(this.bgProg);
    gl.uniform2f(this.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.uTime, tSec);
    gl.uniform2f(this.uPointer, this.pointer[0], this.pointer[1]);

    const waveVec = new Float32Array(16);
    const waveCol = new Float32Array(12);
    for (let i = 0; i < 4; i++) {
      const w = this.waves[i];
      waveVec[i * 4 + 0] = w.x;
      waveVec[i * 4 + 1] = w.y;
      waveVec[i * 4 + 2] = w.age;
      waveVec[i * 4 + 3] = w.style;
      waveCol[i * 3 + 0] = w.color[0];
      waveCol[i * 3 + 1] = w.color[1];
      waveCol[i * 3 + 2] = w.color[2];
    }
    gl.uniform4fv(this.uWaves, waveVec);
    gl.uniform3fv(this.uWaveColors, waveCol);

    gl.bindVertexArray(this.bgVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Additive GPU Particles (dust motes + effect sparks)
    let count = 0;
    const data = this.particleBufferData;
    for (const m of this.ambient) {
      const a = 0.08 + 0.08 * Math.sin(tSec * 1.2 + m.phase);
      const off = count * 7;
      data[off + 0] = m.x;
      data[off + 1] = m.y;
      data[off + 2] = m.size;
      data[off + 3] = 0.92;
      data[off + 4] = 0.82;
      data[off + 5] = 0.48;
      data[off + 6] = a;
      count++;
    }
    for (const s of this.sparks) {
      if (count >= this.maxParticles) break;
      const t = s.life / s.maxLife;
      const a = (1 - t) * (1 - t) * 0.95;
      const off = count * 7;
      data[off + 0] = s.x;
      data[off + 1] = s.y;
      data[off + 2] = s.size * (1.0 - t * 0.45);
      data[off + 3] = s.rgb[0];
      data[off + 4] = s.rgb[1];
      data[off + 5] = s.rgb[2];
      data[off + 6] = a;
      count++;
    }

    if (count > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.pProg);
      gl.uniform1f(this.uDpr, this.dpr || 1);
      gl.bindVertexArray(this.pVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, count * 7));
      gl.drawArrays(gl.POINTS, 0, count);
    }
    gl.bindVertexArray(null);
  }

  renderFallback2D() {
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.46, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    grad.addColorStop(0, '#134237');
    grad.addColorStop(0.55, '#0a2621');
    grad.addColorStop(1, '#04100f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle brass oval inlay
    ctx.strokeStyle = 'rgba(214, 175, 88, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.47, Math.min(w * 0.34, h * 0.6), h * 0.33, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  loop() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.step(dt, (now - this.startTime) / 1000);
    this.rafId = requestAnimationFrame(() => this.loop());
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }
}
