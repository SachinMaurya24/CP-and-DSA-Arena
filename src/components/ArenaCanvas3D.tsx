"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Box, Radar } from "lucide-react";
import type { ComputedMember } from "@/lib/types";

interface ArenaCanvas3DProps {
  members: ComputedMember[];
  onSelectMember: (memberId: string) => void;
}

interface OrbitalNode {
  id: string;
  name: string;
  xp: number;
  activeToday: boolean;
  angle: number;
  elevation: number;
  radius: number;
}

export function ArenaCanvas3D({ members, onSelectMember }: ArenaCanvas3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [webglFailed, setWebglFailed] = useState(false);

  const nodes = useMemo<OrbitalNode[]>(() => {
    const sorted = [...members].sort((a, b) => b.xp.week - a.xp.week || b.xp.allTime - a.xp.allTime);
    const maxXp = Math.max(1, ...sorted.map((m) => m.xp.week || m.xp.allTime));

    return sorted.slice(0, 18).map((member, idx) => {
      const goldenAngle = idx * 2.3999632297;
      const metric = member.xp.week > 0 ? member.xp.week : member.xp.allTime * 0.25;
      const norm = Math.min(1, metric / maxXp);
      return {
        id: member.id,
        name: member.name,
        xp: member.xp.week,
        activeToday: member.streak.activeToday,
        angle: goldenAngle,
        elevation: (idx % 2 === 0 ? 1 : -1) * (0.25 + (idx / Math.max(1, sorted.length)) * 0.65),
        radius: 1.95 + (1 - norm) * 0.72,
      };
    });
  }, [members]);

  useEffect(() => {
    if (viewMode !== "3d" || webglFailed) return;
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 440;
    const height = container.clientHeight || 300;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.4, 6.2);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Soft daylight museum studio lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.35);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.6);
    keyLight.position.set(4.5, 5, 5);
    scene.add(keyLight);

    const cobaltRim = new THREE.PointLight(0x1e40af, 2.2, 18);
    cobaltRim.position.set(-4.5, -2.5, 3.5);
    scene.add(cobaltRim);

    const warmFill = new THREE.PointLight(0xc2410c, 1.1, 16);
    warmFill.position.set(4, -2, 3);
    scene.add(warmFill);

    // 1. Core sculpted ceramic-slate icosahedron
    const coreGeo = new THREE.IcosahedronGeometry(1.22, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xdbe5f0,
      roughness: 0.42,
      metalness: 0.18,
      flatShading: true,
      transparent: true,
      opacity: 0.94,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    // 2. Outer Prussian cobalt architectural wireframe lattice
    const wireGeo = new THREE.IcosahedronGeometry(1.36, 1);
    const wireEdges = new THREE.EdgesGeometry(wireGeo);
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x1e40af,
      transparent: true,
      opacity: 0.34,
    });
    const wireSegments = new THREE.LineSegments(wireEdges, wireMat);
    rootGroup.add(wireSegments);

    // 3. Precision orbital drafting rings
    const ringGeo1 = new THREE.TorusGeometry(2.15, 0.009, 8, 96);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x475569,
      transparent: true,
      opacity: 0.24,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI * 0.44;
    ring1.rotation.y = 0.24;
    rootGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.58, 0.007, 8, 96);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x1e40af,
      transparent: true,
      opacity: 0.3,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI * 0.36;
    ring2.rotation.z = 0.48;
    rootGroup.add(ring2);

    // 4. Member orbital mineral nodes (Viridian for active today, Prussian Cobalt for tracked)
    const nodeGeo = new THREE.OctahedronGeometry(0.095, 0);
    const nodePositions: THREE.Vector3[] = [];
    const nodeMeshes: THREE.Mesh[] = [];

    for (const node of nodes) {
      const pos = new THREE.Vector3(
        Math.cos(node.angle) * node.radius,
        Math.sin(node.elevation) * 1.15,
        Math.sin(node.angle) * node.radius
      );
      nodePositions.push(pos);

      const mat = new THREE.MeshStandardMaterial({
        color: node.activeToday ? 0x0f766e : 0x1e40af,
        emissive: node.activeToday ? 0x0f766e : 0x1e3a8a,
        emissiveIntensity: 0.12,
        roughness: 0.28,
        metalness: 0.2,
      });
      const mesh = new THREE.Mesh(nodeGeo, mat);
      mesh.position.copy(pos);
      const scale = node.activeToday ? 1.25 : 0.92;
      mesh.scale.setScalar(scale);
      rootGroup.add(mesh);
      nodeMeshes.push(mesh);
    }

    // Filaments from nodes to core and nearest neighbor
    const lineVerts: number[] = [];
    for (let i = 0; i < nodePositions.length; i++) {
      const p = nodePositions[i];
      lineVerts.push(p.x, p.y, p.z, 0, 0, 0);
      if (nodePositions.length > 1) {
        const next = nodePositions[(i + 1) % nodePositions.length];
        lineVerts.push(p.x, p.y, p.z, next.x, next.y, next.z);
      }
    }
    const filamentGeo = new THREE.BufferGeometry();
    filamentGeo.setAttribute("position", new THREE.Float32BufferAttribute(lineVerts, 3));
    const filamentMat = new THREE.LineBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.26,
    });
    const filaments = new THREE.LineSegments(filamentGeo, filamentMat);
    rootGroup.add(filaments);

    // 5. Subtle drafting coordinate dots
    const starCount = 110;
    const starCoords = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starCoords[i * 3] = (Math.random() - 0.5) * 12;
      starCoords[i * 3 + 1] = (Math.random() - 0.5) * 8;
      starCoords[i * 3 + 2] = (Math.random() - 0.5) * 8 - 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starCoords, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x64748b,
      size: 0.032,
      transparent: true,
      opacity: 0.35,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Pointer parallax state
    let targetRotX = 0.14;
    let targetRotY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetRotY = nx * 0.42;
      targetRotX = 0.14 + ny * 0.25;
    };
    container.addEventListener("pointermove", onPointerMove);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 440;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const elapsed = clock.getElapsedTime();
      if (!prefersReduced) {
        coreMesh.rotation.y = elapsed * 0.14;
        coreMesh.rotation.x = elapsed * 0.07;
        wireSegments.rotation.y = -elapsed * 0.1;
        wireSegments.rotation.z = elapsed * 0.05;
        ring1.rotation.z = elapsed * 0.08;
        ring2.rotation.z = -elapsed * 0.11;
        stars.rotation.y = elapsed * 0.015;

        for (let i = 0; i < nodeMeshes.length; i++) {
          nodeMeshes[i].rotation.y = elapsed * 0.9 + i;
          nodeMeshes[i].rotation.x = elapsed * 0.6;
        }
      }

      rootGroup.rotation.y += (targetRotY + (prefersReduced ? 0 : elapsed * 0.12) - rootGroup.rotation.y) * 0.04;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.04;

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      container.removeEventListener("pointermove", onPointerMove);
      resizeObserver.disconnect();
      coreGeo.dispose();
      coreMat.dispose();
      wireGeo.dispose();
      wireEdges.dispose();
      wireMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      nodeGeo.dispose();
      filamentGeo.dispose();
      filamentMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      for (const m of nodeMeshes) {
        (m.material as THREE.Material).dispose();
      }
      renderer.dispose();
    };
  }, [nodes, viewMode, webglFailed]);

  const activeCount = nodes.filter((n) => n.activeToday).length;
  const effectiveMode = webglFailed ? "2d" : viewMode;

  return (
    <div className="relative flex h-[285px] w-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-[#F1F5FA] via-[#E8EFF7] to-[#E2EAF4] sm:h-[310px]">
      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-slate-600">
          <span className="h-1.5 w-1.5 rounded-full bg-signal" />
          <span>{effectiveMode === "3d" ? "3D Telemetry Core" : "2D Orbital Radar"}</span>
        </div>

        <div className="pointer-events-auto inline-flex items-center rounded-lg border border-slate-300/80 bg-white/85 p-0.5 shadow-sm backdrop-blur-sm">
          <button
            type="button"
            disabled={webglFailed}
            onClick={() => setViewMode("3d")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[10px] font-medium uppercase transition ${
              effectiveMode === "3d"
                ? "bg-signal text-white"
                : "text-slate-600 hover:text-slate-900 disabled:opacity-40"
            }`}
          >
            <Box className="h-3 w-3" />
            3D
          </button>
          <button
            type="button"
            onClick={() => setViewMode("2d")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[10px] font-medium uppercase transition ${
              effectiveMode === "2d"
                ? "bg-signal text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Radar className="h-3 w-3" />
            2D
          </button>
        </div>
      </div>

      {/* Viewport */}
      {effectiveMode === "3d" ? (
        <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      ) : (
        <div className="flex h-full w-full items-center justify-center p-4">
          <svg
            viewBox="0 0 320 240"
            className="h-full w-full max-w-[340px]"
            role="img"
            aria-label="2D member orbital telemetry radar"
          >
            <g transform="translate(160, 120)">
              {[36, 68, 98].map((r) => (
                <circle
                  key={r}
                  r={r}
                  fill="none"
                  stroke="rgba(15,23,42,0.14)"
                  strokeDasharray={r === 68 ? "3 4" : undefined}
                />
              ))}
              <line x1="-108" y1="0" x2="108" y2="0" stroke="rgba(15,23,42,0.1)" />
              <line x1="0" y1="-108" x2="0" y2="108" stroke="rgba(15,23,42,0.1)" />

              {nodes.map((node) => {
                const scaledR = Math.min(96, Math.max(24, (node.radius - 1.5) * 78));
                const x = Math.cos(node.angle) * scaledR;
                const y = Math.sin(node.angle) * scaledR;
                return (
                  <g
                    key={node.id}
                    className="cursor-pointer"
                    onClick={() => onSelectMember(node.id)}
                  >
                    <line
                      x1="0"
                      y1="0"
                      x2={x}
                      y2={y}
                      stroke={node.activeToday ? "rgba(15,118,110,0.42)" : "rgba(30,64,175,0.28)"}
                      strokeWidth="1.1"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={node.activeToday ? 5.5 : 4.2}
                      fill={node.activeToday ? "#0F766E" : "#1E40AF"}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    >
                      <title>{`${node.name} · ${node.xp} XP this week`}</title>
                    </circle>
                  </g>
                );
              })}

              <circle r="7" fill="#FFFFFF" stroke="#1E40AF" strokeWidth="1.8" />
            </g>
          </svg>
        </div>
      )}

      {/* Bottom Telemetry Legend */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-slate-300/60 bg-white/75 px-4 py-2 font-mono text-[10px] text-slate-600 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-teal-700" />
            Active Today ({activeCount})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-signal" />
            Tracked ({nodes.length})
          </span>
        </div>
        <span className="hidden text-slate-500 sm:inline">Move cursor to orbit</span>
      </div>
    </div>
  );
}
