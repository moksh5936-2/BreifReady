export const PIXEL_GRADIENT_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    // Fullscreen clip-space quad (ignores the camera matrix).
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const PIXEL_GRADIENT_FRAGMENT = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2  uResolution;
  uniform vec2  uPointer;
  uniform vec2  uPointerVelocity;
  uniform float uScrollProgress;
  uniform float uSectionProgress;
  uniform float uPixelSize;
  uniform float uNoiseScale;
  uniform float uWarpStrength;
  uniform float uMotionSpeed;
  uniform float uDitherStrength;
  uniform float uGrainStrength;
  uniform float uLevels;
  uniform float uReducedMotion;
  uniform vec3  uColourA;
  uniform vec3  uColourB;
  uniform vec3  uColourC;
  uniform vec3  uColourD;
  uniform vec3  uColourE;
  uniform vec3  uColourF;

  /* ---------- value noise + fbm ---------- */
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = rot * p * 2.02 + 13.7;
      amp *= 0.5;
    }
    return v;
  }

  /* ---------- ordered bayer dithering (4x4) ---------- */
  float bayer2(vec2 a) {
    a = floor(a);
    return fract(a.x / 2.0 + a.y * a.y * 0.75);
  }
  float bayer4(vec2 a) {
    return bayer2(0.5 * a) * 0.25 + bayer2(a);
  }

  /* ---------- editorial palette ramp ---------- */
  vec3 palette(float t) {
    t = clamp(t, 0.0, 1.0);
    float x = t * 5.0;
    vec3 col = uColourA;
    col = mix(col, uColourB, clamp(x - 0.0, 0.0, 1.0));
    col = mix(col, uColourC, clamp(x - 1.0, 0.0, 1.0));
    col = mix(col, uColourD, clamp(x - 2.0, 0.0, 1.0));
    col = mix(col, uColourE, clamp(x - 3.0, 0.0, 1.0));
    col = mix(col, uColourF, clamp(x - 4.0, 0.0, 1.0));
    return col;
  }

  void main() {
    // Screen-space pixel cells: stable, deliberate pixelation
    vec2 cellCoord = floor(gl_FragCoord.xy / uPixelSize);
    vec2 cellCentre = (cellCoord + 0.5) * uPixelSize;
    vec2 uv = cellCentre / uResolution;

    float aspect = uResolution.x / uResolution.y;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * uNoiseScale;

    float time = uTime * uMotionSpeed * (1.0 - 0.9 * uReducedMotion);

    // pointer distortion: gentle local displacement, clamped
    vec2 puv = vec2((uPointer.x - 0.5) * aspect, uPointer.y - 0.5);
    vec2 dp = p - puv;
    float influence = exp(-dot(dp, dp) * 4.5);
    float vel = clamp(length(uPointerVelocity), 0.0, 1.0);
    p += normalize(dp + 1e-4) * influence * (0.045 + 0.16 * vel);

    // chapter modulation (0..4)
    float sec = uSectionProgress;
    float chaos = smoothstep(1.0, 0.0, abs(sec - 1.0));
    float intel = smoothstep(1.0, 0.0, abs(sec - 2.0));
    float calm  = smoothstep(1.0, 0.0, abs(sec - 4.0));

    float warpAmt = uWarpStrength * (1.0 + 0.85 * chaos);

    // domain warping
    vec2 q = vec2(fbm(p + vec2(0.0, time)), fbm(p + vec2(5.2, 1.3) - time * 0.6));
    vec2 r = vec2(
      fbm(p + warpAmt * q + vec2(1.7, 9.2) + time * 0.4),
      fbm(p + warpAmt * q + vec2(8.3, 2.8) - time * 0.35)
    );
    float f = fbm(p + warpAmt * r);

    // chapter 03: noise organises into directional bands
    float bands = 0.5 + 0.5 * sin((p.y * 2.4 + q.y * 2.0 + time * 0.5) * 3.0);
    f = mix(f, mix(f, bands, 0.38), intel);

    // art-directed composition: sweep emerging from bottom-right
    vec2 corner = vec2(aspect, 0.0);
    float rad = length(uv * vec2(aspect, 1.0) - corner);
    float sweep = 1.0 - smoothstep(0.05, 0.72 * aspect + 0.22, rad);

    float field = sweep * (0.34 + 0.78 * f) + 0.07 * f;

    // protect the hero typography region (top-left): negative space
    vec2 headline = vec2(0.30 * aspect, 0.72);
    float hd = length(uv * vec2(aspect, 1.0) - headline);
    float protect = smoothstep(0.28, 1.0, hd);
    field *= mix(0.16, 1.0, protect);

    // subtle scroll evolution: slightly richer at the invitation
    field += 0.06 * uScrollProgress + 0.10 * calm;

    float tcol = clamp(field, 0.0, 1.0);

    // ordered dithering (8x8 feel via 4x4 bayer) + palette quantisation
    float dither = bayer4(cellCoord) - 0.5;
    float dithered = tcol + dither * uDitherStrength;
    float quant = floor(dithered * uLevels + 0.5) / max(uLevels - 1.0, 1.0);
    float finalT = mix(tcol, quant, 0.82);

    vec3 col = palette(clamp(finalT, 0.0, 1.0));

    // restrained paper grain (per output pixel, not per cell)
    float grain = hash21(gl_FragCoord.xy + vec2(floor(uTime * 14.0)));
    col += (grain - 0.5) * uGrainStrength;

    gl_FragColor = vec4(col, 1.0);
  }
`;
