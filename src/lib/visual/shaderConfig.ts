/**
 * Centralised art-direction configuration for the landing page's pixel-gradient shader.
 */

export const SHADER_PALETTE = {
  ivory: "#F4F0E8",
  powderPink: "#F2C6D4",
  dustyRose: "#D98EAF",
  orchid: "#B586D4",
  violet: "#7952A3",
  deepPlum: "#42274E",
} as const;

export interface ShaderTuning {
  pixelSize: number;
  noiseScale: number;
  warpStrength: number;
  motionSpeed: number;
  ditherStrength: number;
  grainStrength: number;
  levels: number;
  dprCap: number;
}

export function getShaderTuning(viewportWidth: number): ShaderTuning {
  if (viewportWidth >= 1280) {
    return {
      pixelSize: 5,
      noiseScale: 1.85,
      warpStrength: 0.24,
      motionSpeed: 0.055,
      ditherStrength: 0.18,
      grainStrength: 0.032,
      levels: 9,
      dprCap: 1.5,
    };
  }
  if (viewportWidth >= 1024) {
    return {
      pixelSize: 4.5,
      noiseScale: 1.75,
      warpStrength: 0.22,
      motionSpeed: 0.055,
      ditherStrength: 0.15,
      grainStrength: 0.032,
      levels: 9,
      dprCap: 1.4,
    };
  }
  if (viewportWidth >= 768) {
    return {
      pixelSize: 4,
      noiseScale: 1.6,
      warpStrength: 0.2,
      motionSpeed: 0.05,
      ditherStrength: 0.12,
      grainStrength: 0.03,
      levels: 8,
      dprCap: 1.3,
    };
  }
  return {
    pixelSize: 3,
    noiseScale: 1.45,
    warpStrength: 0.17,
    motionSpeed: 0.048,
    ditherStrength: 0.12,
    grainStrength: 0.028,
    levels: 8,
    dprCap: 1.2,
  };
}
