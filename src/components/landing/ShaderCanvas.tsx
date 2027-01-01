"use client";

import * as THREE from "three";
import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  PIXEL_GRADIENT_FRAGMENT,
  PIXEL_GRADIENT_VERTEX,
} from "@/shaders/pixelGradient";
import { SHADER_PALETTE, getShaderTuning } from "@/lib/visual/shaderConfig";
import { scrollState } from "./scrollState";

const scratchSize = new THREE.Vector2();

function ShaderPlane() {
  const gl = useThree((s) => s.gl);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const timeRef = useRef(0);
  const ptr = useRef({ x: 0.5, y: 0.5 });

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uPointerVelocity: { value: new THREE.Vector2(0, 0) },
      uScrollProgress: { value: 0 },
      uSectionProgress: { value: 0 },
      uPixelSize: { value: 4 },
      uNoiseScale: { value: 1.8 },
      uWarpStrength: { value: 0.24 },
      uMotionSpeed: { value: 0.055 },
      uDitherStrength: { value: 0.6 },
      uGrainStrength: { value: 0.032 },
      uLevels: { value: 9 },
      uReducedMotion: { value: 0 },
      uColourA: { value: new THREE.Color(SHADER_PALETTE.ivory) },
      uColourB: { value: new THREE.Color(SHADER_PALETTE.powderPink) },
      uColourC: { value: new THREE.Color(SHADER_PALETTE.dustyRose) },
      uColourD: { value: new THREE.Color(SHADER_PALETTE.orchid) },
      uColourE: { value: new THREE.Color(SHADER_PALETTE.violet) },
      uColourF: { value: new THREE.Color(SHADER_PALETTE.deepPlum) },
    }),
    [],
  );

  useFrame((_state, delta) => {
    const mat = materialRef.current;
    if (!mat) return;

    const dt = Math.min(delta, 0.05);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!scrollState.paused && !reduced) timeRef.current += dt;

    const u = mat.uniforms;
    u.uTime.value = timeRef.current;
    u.uReducedMotion.value = reduced ? 1 : 0;

    gl.getDrawingBufferSize(scratchSize);
    u.uResolution.value.set(scratchSize.x, scratchSize.y);

    const dpr = gl.getPixelRatio();
    const tuning = getShaderTuning(window.innerWidth);
    u.uPixelSize.value = tuning.pixelSize * dpr;
    u.uNoiseScale.value = tuning.noiseScale;
    u.uWarpStrength.value = tuning.warpStrength;
    u.uMotionSpeed.value = tuning.motionSpeed;
    u.uDitherStrength.value = tuning.ditherStrength;
    u.uGrainStrength.value = tuning.grainStrength;
    u.uLevels.value = tuning.levels;

    // pointer (uv space, y up) with exponential smoothing
    const tx = (scrollState.pointerX + 1) * 0.5;
    const ty = 1 - (scrollState.pointerY + 1) * 0.5;
    const P = ptr.current;
    const nx = P.x + (tx - P.x) * Math.min(1, dt * 3.5);
    const ny = P.y + (ty - P.y) * Math.min(1, dt * 3.5);
    const vx = (nx - P.x) / Math.max(dt, 0.001);
    const vy = (ny - P.y) / Math.max(dt, 0.001);
    P.x = nx;
    P.y = ny;
    u.uPointer.value.set(P.x, P.y);
    u.uPointerVelocity.value.set(
      Math.max(-1, Math.min(1, vx)),
      Math.max(-1, Math.min(1, vy)),
    );

    u.uScrollProgress.value = scrollState.progress;
    u.uSectionProgress.value = scrollState.progress * 4;
  });

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={materialRef}
        vertexShader={PIXEL_GRADIENT_VERTEX}
        fragmentShader={PIXEL_GRADIENT_FRAGMENT}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

export default function ShaderCanvas() {
  return (
    <Canvas
      dpr={[1, 1.5]}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%" }}
    >
      <ShaderPlane />
    </Canvas>
  );
}
