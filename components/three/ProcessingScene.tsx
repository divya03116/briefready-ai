"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useCanvasActive } from "./useCanvasActive";
import { fontStack, roundRect, useCanvasTexture } from "./canvasText";

/* The bakery request, as the phrases the engine classifies. */
type Kind = "confirmed" | "unclear" | "missing";
const TOKENS: { text: string; kind: Kind }[] = [
  { text: "modern", kind: "unclear" },
  { text: "website for our bakery", kind: "confirmed" },
  { text: "quickly", kind: "unclear" },
  { text: "show our menu", kind: "confirmed" },
  { text: "have a contact form", kind: "confirmed" },
  { text: "We'll send photos", kind: "confirmed" },
  { text: "around 15k", kind: "unclear" },
];
const GHOSTS = ["Pages", "Hosting", "Revisions", "Support"];
const COLOR: Record<Kind, string> = { confirmed: "#34d399", unclear: "#fbbf24", missing: "#fb7185" };
const NEUTRAL = new THREE.Color("#c9c4ff");
const TRAY_Y: Record<Kind, number> = { confirmed: 1.55, unclear: 0, missing: -1.55 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** A text tile drawn white on a transparent canvas, so the material colour can tint it. */
function useTileTexture(text: string, dashed = false) {
  const width = Math.max(220, text.length * 26 + 70);
  const { texture } = useCanvasTexture(width, 96, (ctx) => {
    ctx.clearRect(0, 0, width, 96);
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    roundRect(ctx, 4, 4, width - 8, 88, 20);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 3;
    if (dashed) ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffffff";
    ctx.font = `500 40px ${fontStack("sans")}`;
    ctx.fillText(text, 34, 62);
  });
  return { texture, aspect: width / 96 };
}

function Token({ i, text, kind, progress }: { i: number; text: string; kind: Kind; progress: React.MutableRefObject<number> }) {
  const { texture, aspect } = useTileTexture(text);
  const ref = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const h = 0.36;
  const w = h * aspect;
  const tint = useMemo(() => new THREE.Color(COLOR[kind]), [kind]);
  // Where the tile starts (in the message), passes (the core) and ends (its tray).
  const start = useMemo(() => new THREE.Vector3(-3.7 + (i % 2 ? 0.35 : -0.15), 1.25 - i * 0.42, 0.2), [i]);
  const trayIndex = TOKENS.filter((t, j) => t.kind === kind && j < i).length;
  const end = useMemo(() => new THREE.Vector3(3.55, TRAY_Y[kind] + 0.32 - trayIndex * 0.2, 0.25 + trayIndex * 0.08), [kind, trayIndex]);
  const core = useMemo(() => new THREE.Vector3(0, 0, 0.5), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const p = progress.current;
    const tin = ease(clamp01((p - 0.06 - i * 0.035) / 0.22));
    const tout = ease(clamp01((p - 0.46 - i * 0.035) / 0.24));
    const m = ref.current;
    if (!m || !mat.current) return;
    if (tout > 0) {
      tmp.lerpVectors(core, end, tout);
      tmp.y += Math.sin(tout * Math.PI) * 0.5;
    } else {
      tmp.lerpVectors(start, core, tin);
      tmp.y += Math.sin(tin * Math.PI) * 0.6;
    }
    m.position.copy(tmp);
    // Shrinks as it is read, then settles at tray size.
    m.scale.setScalar(tout > 0 ? THREE.MathUtils.lerp(0.45, 0.68, tout) : 1 - tin * 0.55);
    mat.current.color.copy(NEUTRAL).lerp(tint, clamp01(tout * 1.6));
    mat.current.opacity = tout > 0 || tin < 0.98 ? 1 : 0.9;
  });

  return (
    <mesh ref={ref} position={start}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial ref={mat} map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Ghost({ i, text, progress }: { i: number; text: string; progress: React.MutableRefObject<number> }) {
  const { texture, aspect } = useTileTexture(text, true);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const ref = useRef<THREE.Mesh>(null);
  const h = 0.22;
  useFrame(() => {
    const t = clamp01((progress.current - 0.78 - i * 0.04) / 0.12);
    if (mat.current) mat.current.opacity = t;
    if (ref.current) ref.current.scale.setScalar(0.8 + t * 0.2);
  });
  const col = i % 2;
  const row = Math.floor(i / 2);
  return (
    <mesh ref={ref} position={[2.95 + col * 1.15, TRAY_Y.missing + 0.18 - row * 0.32, 0.25]}>
      <planeGeometry args={[h * aspect, h]} />
      <meshBasicMaterial ref={mat} map={texture} transparent opacity={0} color={COLOR.missing} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Panel({ position, size, label, color, progress, show }: {
  position: [number, number, number];
  size: [number, number];
  label: string;
  color: string;
  progress: React.MutableRefObject<number>;
  show: [number, number];
}) {
  const { texture } = useCanvasTexture(512, 80, (ctx) => {
    ctx.clearRect(0, 0, 512, 80);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(22, 40, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e9e8ff";
    ctx.font = `500 34px ${fontStack("sans")}`;
    ctx.fillText(label, 44, 52);
  });
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const edge = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    const p = progress.current;
    const on = clamp01((p - show[0]) / 0.1) * (1 - clamp01((p - show[1]) / 0.1));
    if (mat.current) mat.current.emissiveIntensity = 0.03 + on * 0.09;
    if (edge.current) edge.current.opacity = 0.25 + on * 0.75;
  });
  return (
    <group position={position}>
      <RoundedBox args={[size[0], size[1], 0.06]} radius={0.06} smoothness={3}>
        <meshStandardMaterial ref={mat} color="#0d1030" emissive={color} emissiveIntensity={0.05} transparent opacity={0.55} roughness={0.3} metalness={0.2} />
      </RoundedBox>
      <mesh position={[0, size[1] / 2 - 0.02, 0.04]}>
        <planeGeometry args={[size[0] - 0.2, 0.018]} />
        <meshBasicMaterial ref={edge} color={color} transparent opacity={0.4} toneMapped={false} />
      </mesh>
      <mesh position={[-size[0] / 2 + 1.05, size[1] / 2 + 0.24, 0.04]}>
        <planeGeometry args={[2.1, 0.33]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

/** The analysis core: a lattice that spins up while it reads, and a ring that sweeps to verify quotes. */
function Core({ progress }: { progress: React.MutableRefObject<number> }) {
  const lattice = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((_, dt) => {
    const p = progress.current;
    const active = clamp01((p - 0.12) / 0.15) * (1 - clamp01((p - 0.78) / 0.15));
    const verifying = clamp01((p - 0.32) / 0.08) * (1 - clamp01((p - 0.66) / 0.08));
    if (lattice.current) {
      lattice.current.rotation.y += dt * (0.2 + active * 1.6);
      lattice.current.rotation.x += dt * (0.1 + active * 0.6);
    }
    if (ring.current) {
      ring.current.rotation.z += dt * (0.4 + verifying * 4);
      ring.current.scale.setScalar(1 + verifying * 0.12 * Math.sin(performance.now() / 120));
    }
    if (glow.current) glow.current.opacity = 0.25 + active * 0.55;
    if (ringMat.current) {
      ringMat.current.color.set(verifying > 0.2 ? "#34d399" : "#8b6cff");
      ringMat.current.opacity = 0.35 + verifying * 0.65;
    }
  });
  return (
    <group>
      <mesh ref={lattice}>
        <icosahedronGeometry args={[0.95, 1]} />
        <meshBasicMaterial color="#8b6cff" wireframe transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.42, 32, 32]} />
        <meshBasicMaterial ref={glow} color="#6f7dff" transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <mesh ref={ring} rotation={[0, 0, 0]}>
        <torusGeometry args={[1.35, 0.018, 12, 120, Math.PI * 1.5]} />
        <meshBasicMaterial ref={ringMat} color="#8b6cff" transparent opacity={0.4} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Scene({ progress, auto }: { progress: React.MutableRefObject<number>; auto: boolean }) {
  const { viewport, pointer } = useThree();
  const group = useRef<THREE.Group>(null);
  const s = Math.min(1, viewport.width / 9.4);
  useFrame(({ clock }, dt) => {
    // Without a pinned scroll section, the sequence plays on its own and loops.
    if (auto) progress.current = Math.min(1, ((clock.getElapsedTime() * 0.09) % 1.25));
    if (group.current) {
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, pointer.x * 0.18 - 0.05, 2.5, dt);
      group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, -pointer.y * 0.08, 2.5, dt);
    }
  });
  return (
    <group ref={group} scale={s}>
      <Panel position={[-3.55, 0, 0]} size={[2.5, 3.6]} label="Client message" color="#8b6cff" progress={progress} show={[0, 0.3]} />
      <Panel position={[3.55, TRAY_Y.confirmed, 0]} size={[2.6, 1.25]} label="Confirmed" color={COLOR.confirmed} progress={progress} show={[0.55, 2]} />
      <Panel position={[3.55, TRAY_Y.unclear, 0]} size={[2.6, 1.25]} label="Unclear" color={COLOR.unclear} progress={progress} show={[0.55, 2]} />
      <Panel position={[3.55, TRAY_Y.missing, 0]} size={[2.6, 1.25]} label="Missing" color={COLOR.missing} progress={progress} show={[0.78, 2]} />
      <Core progress={progress} />
      {TOKENS.map((t, i) => (
        <Token key={t.text} i={i} text={t.text} kind={t.kind} progress={progress} />
      ))}
      {GHOSTS.map((g, i) => (
        <Ghost key={g} i={i} text={g} progress={progress} />
      ))}
    </group>
  );
}

export default function ProcessingScene({ progress, auto }: { progress: React.MutableRefObject<number>; auto: boolean }) {
  const { ref, frameloop } = useCanvasActive<HTMLDivElement>();
  return (
    <div ref={ref} className="absolute inset-0" aria-hidden>
      <Canvas frameloop={frameloop} dpr={[1, 1.75]} camera={{ position: [0, 0, 8.1], fov: 40 }} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.8} />
        <pointLight position={[0, 3, 5]} intensity={30} color="#8b6cff" />
        <Scene progress={progress} auto={auto} />
      </Canvas>
    </div>
  );
}
