"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Float, Lightformer, RoundedBox } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";
import { useCanvasActive } from "./useCanvasActive";
import { fontStack, roundRect, useCanvasTexture } from "./canvasText";

const PW = 1024;
const PH = 1320;
const PAPER: [number, number] = [2.6, (2.6 * PH) / PW];

/** The finished bakery brief, drawn onto the page. */
function drawBrief(ctx: CanvasRenderingContext2D) {
  const f = fontStack("sans");
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, PW, PH);
  ctx.fillStyle = "#1c1b19";
  ctx.font = `600 74px ${f}`;
  ctx.fillText("Website for a bakery", 80, 150);
  ctx.fillStyle = "#fef3c7";
  roundRect(ctx, 80, 190, 520, 56, 28);
  ctx.fill();
  ctx.fillStyle = "#92400e";
  ctx.font = `500 28px ${f}`;
  ctx.fillText("Draft: requires client confirmation", 104, 228);

  const section = (t: string, y: number) => {
    ctx.fillStyle = "#8a6a00";
    ctx.font = `600 38px ${f}`;
    ctx.fillText(t, 80, y);
    ctx.fillStyle = "#e7dfca";
    ctx.fillRect(80, y + 20, PW - 160, 3);
  };
  const row = (t: string, y: number, color: string, mark: string, box = false) => {
    ctx.fillStyle = color;
    if (box) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      roundRect(ctx, 86, y - 34, 40, 40, 8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(106, y - 13, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 24px ${f}`;
      ctx.fillText(mark, 106 - ctx.measureText(mark).width / 2, y - 4);
    }
    ctx.fillStyle = "#2a2823";
    ctx.font = `400 36px ${f}`;
    ctx.fillText(t, 150, y);
  };
  section("Confirmed requirements", 340);
  ["Website for a bakery", "Menu section", "Contact form", "Client provides photos"].forEach((t, i) => row(t, 425 + i * 64, "#2f7d63", "✓"));
  section("Deliverables checklist", 740);
  ["Menu section", "Contact form", "Photo gallery"].forEach((t, i) => row(t, 825 + i * 64, "#8a6a00", "", true));
  section("To be confirmed", 1080);
  ["Launch date", "Budget and currency"].forEach((t, i) => row(t, 1165 + i * 64, "#b97a00", "?"));
}

function Tile({ text, color, mark, radius, speed, phase, y }: { text: string; color: string; mark: string; radius: number; speed: number; phase: number; y: number }) {
  const width = Math.max(420, text.length * 24 + 140);
  const { texture } = useCanvasTexture(width, 110, (ctx) => {
    const f = fontStack("sans");
    ctx.clearRect(0, 0, width, 110);
    ctx.fillStyle = "rgba(255,253,247,0.96)";
    roundRect(ctx, 3, 3, width - 6, 104, 26);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(55, 55, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1c1b19";
    ctx.font = `700 28px ${f}`;
    ctx.fillText(mark, 55 - ctx.measureText(mark).width / 2, 65);
    ctx.fillStyle = "#1c1b19";
    ctx.font = `500 36px ${f}`;
    ctx.fillText(text, 96, 68);
  });
  const ref = useRef<THREE.Group>(null);
  const h = 0.36;
  const w = (h * width) / 110;
  useFrame(({ clock }) => {
    const a = phase + clock.getElapsedTime() * speed;
    if (!ref.current) return;
    ref.current.position.set(Math.cos(a) * radius, y + Math.sin(a * 1.3) * 0.12, Math.sin(a) * radius * 0.55);
  });
  return (
    <group ref={ref}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Composition() {
  const { texture } = useCanvasTexture(PW, PH, drawBrief);
  const group = useRef<THREE.Group>(null);
  const { pointer, viewport } = useThree();
  const s = Math.min(1, viewport.width / 6.6, viewport.height / 4.3);
  useFrame((_, dt) => {
    if (!group.current) return;
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, -0.28 + pointer.x * 0.3, 2.5, dt);
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, 0.06 - pointer.y * 0.12, 2.5, dt);
  });
  return (
    <group ref={group} scale={s}>
      <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.35}>
        <group rotation={[0, 0, 0.03]}>
          <RoundedBox args={[PAPER[0] + 0.08, PAPER[1] + 0.08, 0.05]} radius={0.04} smoothness={3} position={[0, 0, -0.04]}>
            <meshPhysicalMaterial color="#b9a46a" transmission={0.6} roughness={0.25} thickness={0.3} emissive="#f5c518" emissiveIntensity={0.15} />
          </RoundedBox>
          <mesh>
            <planeGeometry args={PAPER} />
            <meshStandardMaterial map={texture} roughness={0.9} />
          </mesh>
        </group>
      </Float>
      <Tile text="Menu section" color="#2f7d63" mark="✓" radius={2.3} speed={0.22} phase={0} y={1.2} />
      <Tile text="Contact form" color="#2f7d63" mark="✓" radius={2.45} speed={0.22} phase={2.1} y={0.3} />
      <Tile text="What is the launch date?" color="#d99a00" mark="1" radius={2.6} speed={0.22} phase={4.2} y={-0.6} />
      <Tile text="Who provides hosting?" color="#d9534b" mark="2" radius={2.35} speed={0.22} phase={1.05} y={-1.35} />
      <mesh rotation={[Math.PI / 2.15, 0, 0]} position={[0, -0.1, 0]}>
        <torusGeometry args={[2.5, 0.006, 8, 200]} />
        <meshBasicMaterial color="#c99700" transparent opacity={0.45} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function BriefScene() {
  const { ref, frameloop } = useCanvasActive<HTMLDivElement>();
  return (
    <div ref={ref} className="absolute inset-0" role="img" aria-label="The finished project brief, with checklist items and ranked client questions orbiting it">
      <Canvas flat frameloop={frameloop} dpr={[1, 1.75]} camera={{ position: [0, 0.2, 7], fov: 38 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 4, 6]} intensity={1.3} />
        <pointLight position={[-4, 1, 3]} intensity={30} color="#c99700" />
        <pointLight position={[4, -2, 3]} intensity={20} color="#ffd45a" />
        <Environment resolution={128} frames={1}>
          <Lightformer intensity={1.5} position={[0, 4, 4]} scale={[8, 3, 1]} color="#fff1b8" />
        </Environment>
        <Composition />
      </Canvas>
    </div>
  );
}
