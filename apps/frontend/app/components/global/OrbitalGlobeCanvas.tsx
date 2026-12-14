"use client";

import React, { useEffect, useRef } from "react";

interface OrbitalGlobeCanvasProps {
  className?: string;
  opacity?: number;
  variant?: "hero" | "vault";
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_hasTex;
uniform vec2 u_res;
uniform vec2 u_center;
uniform float u_radius;
uniform float u_rotY;
uniform float u_rotX;

void main() {
  vec2 frag = vec2(v_uv.x * u_res.x, (1.0 - v_uv.y) * u_res.y);
  vec2 d = (frag - u_center) / u_radius;
  float r2 = dot(d, d);

  // Outer Cobalt Atmospheric Glow Halo around sphere limb
  if (r2 > 1.0) {
    float dist = sqrt(r2) - 1.0;
    float halo = exp(-dist * 5.2) * 0.62 + exp(-dist * 14.0) * 0.45;
    vec3 haloCol = mix(vec3(0.08, 0.34, 0.95), vec3(0.16, 0.72, 0.98), clamp(1.0 - dist * 3.0, 0.0, 1.0));
    gl_FragColor = vec4(haloCol * halo, halo * 0.88);
    return;
  }

  float z = sqrt(max(0.0, 1.0 - r2));
  vec3 n = normalize(vec3(d.x, -d.y, z));

  // Axial tilt + user rotation
  float cx = cos(u_rotX);
  float sx = sin(u_rotX);
  vec3 nt = vec3(n.x, n.y * cx - n.z * sx, n.y * sx + n.z * cx);

  float cy = cos(u_rotY);
  float sy = sin(u_rotY);
  vec3 nr = vec3(nt.x * cy + nt.z * sy, nt.y, -nt.x * sy + nt.z * cy);

  // Equirectangular UV mapping
  float lon = atan(nr.z, nr.x);
  float lat = asin(clamp(nr.y, -1.0, 1.0));
  vec2 texUv = vec2(lon / 6.28318530718 + 0.5, 0.5 - lat / 3.14159265359);

  vec3 baseCol = vec3(0.05, 0.16, 0.36);
  if (u_hasTex > 0.5) {
    baseCol = texture2D(u_tex, texUv).rgb;
    // Enhance contrast & deep midnight-emerald tone for Obsidian integration
    baseCol = pow(baseCol, vec3(1.12));
  }

  // Sun direction (upper-left crisp rim + subtle night terminator)
  vec3 lightDir = normalize(vec3(-0.62, 0.48, 0.62));
  float diff = max(dot(n, lightDir), 0.0);
  float ambient = 0.24;

  // Fresnel atmospheric limb scattering (Cobalt -> Cyan -> Emerald hint)
  float fresnel = pow(1.0 - max(n.z, 0.0), 2.8);
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 halfVec = normalize(lightDir + viewDir);
  float spec = pow(max(dot(n, halfVec), 0.0), 28.0) * 0.22;

  vec3 lit = baseCol * (ambient + diff * 1.15) + vec3(0.18, 0.52, 1.0) * fresnel * 1.35 + vec3(0.35, 0.72, 1.0) * spec;
  // Soft inner edge darkening to blend smoothly into deep space #050508
  float limbFade = smoothstep(1.0, 0.96, sqrt(r2));
  vec3 finalCol = mix(vec3(0.12, 0.45, 0.98), lit, limbFade);

  gl_FragColor = vec4(finalCol, 0.96);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

/**
 * 100% offline 3D WebGL photographic Earth Globe with atmospheric Cobalt Fresnel rim,
 * mouse-tracked rotation, and subtle orbital telemetry rings.
 */
export function OrbitalGlobeCanvas({
  className = "",
  opacity = 0.92,
  variant = "hero",
}: OrbitalGlobeCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const hudCanvas = hudCanvasRef.current;
    if (!glCanvas || !hudCanvas) return;

    const hudCtx = hudCanvas.getContext("2d");
    const gl =
      (glCanvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false }) ||
        glCanvas.getContext("experimental-webgl", { alpha: true, antialias: true })) as WebGLRenderingContext | null;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let rotY = 0.35;
    let targetRotX = 0.22;
    let rotX = 0.22;
    let mouseOffsetX = 0;
    let rafId = 0;
    let destroyed = false;

    const getGlobeGeometry = () => {
      const isDesktop = width >= 900;
      const cx =
        variant === "hero"
          ? isDesktop
            ? width * 0.64
            : width * 0.5
          : isDesktop
          ? width * 0.58
          : width * 0.5;
      const cy =
        variant === "hero"
          ? isDesktop
            ? height * 0.56
            : height * 0.48
          : height * 0.52;
      const r =
        variant === "hero"
          ? Math.min(width, height) * (isDesktop ? 0.43 : 0.36)
          : Math.min(width, height) * (isDesktop ? 0.34 : 0.3);
      return { cx, cy, r };
    };

    // WebGL setup
    let prog: WebGLProgram | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uCenter: WebGLUniformLocation | null = null;
    let uRadius: WebGLUniformLocation | null = null;
    let uRotY: WebGLUniformLocation | null = null;
    let uRotX: WebGLUniformLocation | null = null;
    let uHasTex: WebGLUniformLocation | null = null;
    let hasTexture = false;

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (vs && fs) {
        prog = gl.createProgram();
        if (prog) {
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.useProgram(prog);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
              gl.STATIC_DRAW
            );
            const loc = gl.getAttribLocation(prog, "a_pos");
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

            uRes = gl.getUniformLocation(prog, "u_res");
            uCenter = gl.getUniformLocation(prog, "u_center");
            uRadius = gl.getUniformLocation(prog, "u_radius");
            uRotY = gl.getUniformLocation(prog, "u_rotY");
            uRotX = gl.getUniformLocation(prog, "u_rotX");
            uHasTex = gl.getUniformLocation(prog, "u_hasTex");

            const tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

            const img = new Image();
            img.onload = () => {
              if (destroyed || !gl) return;
              gl.bindTexture(gl.TEXTURE_2D, tex);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
              hasTexture = true;
            };
            img.src = "/textures/earth-globe.jpg";
          } else {
            prog = null;
          }
        }
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = glCanvas.clientWidth || window.innerWidth;
      height = glCanvas.clientHeight || window.innerHeight;
      glCanvas.width = Math.floor(width * dpr);
      glCanvas.height = Math.floor(height * dpr);
      hudCanvas.width = Math.floor(width * dpr);
      hudCanvas.height = Math.floor(height * dpr);
      if (gl) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }
      if (hudCtx) {
        hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (reducedMotion) return;
      const nx = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
      const ny = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
      targetRotX = 0.22 + ny * 0.22;
      mouseOffsetX = nx * 0.004;
    };

    const pins = [
      { lat: 0.66, lon: -1.3, color: "#38bdf8" },
      { lat: 0.9, lon: 0.05, color: "#10b981" },
      { lat: 0.4, lon: 1.35, color: "#34d399" },
      { lat: -0.45, lon: 2.5, color: "#60a5fa" },
      { lat: -0.4, lon: -0.8, color: "#818cf8" },
      { lat: 0.62, lon: 2.35, color: "#10b981" },
    ];

    let t = 0;
    let lastFrame = 0;
    const render = (now = 0) => {
      if (destroyed) return;
      if (lastFrame && now - lastFrame < 28 && !reducedMotion) {
        rafId = requestAnimationFrame(render);
        return;
      }
      lastFrame = now;

      const { cx, cy, r } = getGlobeGeometry();

      if (gl && prog) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uRes, width, height);
        gl.uniform2f(uCenter, cx, cy);
        gl.uniform1f(uRadius, r);
        gl.uniform1f(uRotY, rotY);
        gl.uniform1f(uRotX, rotX);
        gl.uniform1f(uHasTex, hasTexture ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      if (hudCtx) {
        hudCtx.clearRect(0, 0, width, height);

        // Fallback shaded gradient if WebGL context is disabled
        if (!gl || !prog) {
          const fallback = hudCtx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
          fallback.addColorStop(0, "rgba(37, 99, 235, 0.38)");
          fallback.addColorStop(0.65, "rgba(10, 22, 48, 0.72)");
          fallback.addColorStop(1, "rgba(5, 150, 105, 0.25)");
          hudCtx.fillStyle = fallback;
          hudCtx.beginPath();
          hudCtx.arc(cx, cy, r, 0, Math.PI * 2);
          hudCtx.fill();
        }

        // Subtle orbital telemetry rings & glowing waypoint arcs around Earth
        hudCtx.save();
        hudCtx.translate(cx, cy);
        hudCtx.rotate(-0.28);
        hudCtx.strokeStyle = "rgba(56, 189, 248, 0.22)";
        hudCtx.lineWidth = 1;
        hudCtx.beginPath();
        hudCtx.ellipse(0, 0, r * 1.24, r * 0.36, 0, 0, Math.PI * 2);
        hudCtx.stroke();

        hudCtx.rotate(0.58);
        hudCtx.strokeStyle = "rgba(16, 185, 129, 0.18)";
        hudCtx.beginPath();
        hudCtx.ellipse(0, 0, r * 1.38, r * 0.32, 0, 0, Math.PI * 2);
        hudCtx.stroke();
        hudCtx.restore();

        // Project glowing city pins on front hemisphere
        const visiblePins: { sx: number; sy: number; color: string }[] = [];
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        const cosX = Math.cos(rotX);
        const sinX = Math.sin(rotX);

        for (const pin of pins) {
          const x = Math.cos(pin.lat) * Math.cos(pin.lon);
          const y = Math.sin(pin.lat);
          const z = Math.cos(pin.lat) * Math.sin(pin.lon);

          const x1 = x * cosY - z * sinY;
          const z1 = z * cosY + x * sinY;
          const y2 = y * cosX - z1 * sinX;
          const z2 = z1 * cosX + y * sinX;

          if (z2 > 0.12) {
            const sx = cx + x1 * r;
            const sy = cy - y2 * r;
            visiblePins.push({ sx, sy, color: pin.color });
            const pulse = 2.6 + Math.sin(t * 2.8 + pin.lon) * 1.1;
            hudCtx.fillStyle = pin.color;
            hudCtx.beginPath();
            hudCtx.arc(sx, sy, pulse, 0, Math.PI * 2);
            hudCtx.fill();

            hudCtx.strokeStyle = `${pin.color}66`;
            hudCtx.lineWidth = 1;
            hudCtx.beginPath();
            hudCtx.arc(sx, sy, pulse + 4, 0, Math.PI * 2);
            hudCtx.stroke();
          }
        }

        if (visiblePins.length >= 2) {
          hudCtx.lineWidth = 0.9;
          for (let i = 0; i < visiblePins.length - 1; i += 1) {
            const a = visiblePins[i];
            const b = visiblePins[i + 1];
            hudCtx.strokeStyle = "rgba(56, 189, 248, 0.28)";
            hudCtx.beginPath();
            hudCtx.moveTo(a.sx, a.sy);
            hudCtx.quadraticCurveTo(cx, cy - r * 0.28, b.sx, b.sy);
            hudCtx.stroke();
          }
        }
      }

      if (!reducedMotion && !document.hidden) {
        t += 0.025;
        rotY += 0.0032 + mouseOffsetX;
        rotX += (targetRotX - rotX) * 0.05;
        rafId = requestAnimationFrame(render);
      }
    };

    resize();
    render();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    return () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
    };
  }, [variant]);

  return (
    <div
      aria-hidden="true"
      style={{ opacity }}
      className={`pointer-events-none fixed inset-0 z-0 h-full w-full ${className}`}
    >
      <canvas ref={glCanvasRef} className="absolute inset-0 h-full w-full" />
      <canvas ref={hudCanvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
