"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Float, Lightformer, RoundedBox } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useCanvasActive } from "./useCanvasActive";
import { fontStack, roundRect, useCanvasTexture } from "./canvasText";

type Kind = "mail" | "ai" | "verify" | "lens" | "brief";
export const STATIONS: { title: string; sub: string; color: string; kind: Kind }[] = [
  { title: "Client request", sub: "Received as plain data", color: "#2f7d63", kind: "mail" },
  { title: "AI analysis", sub: "Rules first, then Gemini", color: "#c99700", kind: "ai" },
  { title: "Quote verification", sub: "Every citation located", color: "#2f7d63", kind: "verify" },
  { title: "Review", sub: "You confirm every point", color: "#d99a00", kind: "lens" },
  { title: "Final brief", sub: "Edit, copy and export", color: "#fffaf0", kind: "brief" },
];
const GAP = 3.6;
const X = STATIONS.map((_, i) => (i - (STATIONS.length - 1) / 2) * GAP);
const DARK = "#f1e9d4";

/** Follows the token along the line, framing the active station and its neighbours. */
function CameraRig({ progress }: { progress: React.MutableRefObject<number> }) {
  const { camera, size, pointer } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const aspect = size.width / Math.max(1, size.height);
    const halfH = Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * aspect);
    const halfWidth = aspect < 0.9 ? 2.1 : 5.0;
    const dist = halfWidth / Math.tan(halfH) + 1.5;
    const cx = THREE.MathUtils.lerp(X[0], X[X.length - 1], progress.current);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, cx + pointer.x * 0.5, 3, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, dist * 0.42 + pointer.y * 0.25, 3, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, dist * 0.9, 3, dt);
    look.set(camera.position.x - pointer.x * 0.5, 0.9, 0);
    camera.lookAt(look);
  });
  return null;
}

function Label({ i }: { i: number }) {
  const s = STATIONS[i];
  const { texture } = useCanvasTexture(640, 220, (ctx) => {
    const sans = fontStack("sans");
    ctx.clearRect(0, 0, 640, 220);
    ctx.fillStyle = "rgba(255,253,247,0.97)";
    roundRect(ctx, 4, 4, 632, 212, 26);
    ctx.fill();
    ctx.strokeStyle = "rgba(28,27,25,0.25)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(52, 58, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6a655a";
    ctx.font = `500 30px ${sans}`;
    ctx.fillText(`Stage ${i + 1}`, 76, 68);
    ctx.fillStyle = "#1c1b19";
    ctx.font = `600 50px ${sans}`;
    ctx.fillText(s.title, 38, 136);
    ctx.fillStyle = "#6a655a";
    ctx.font = `400 32px ${sans}`;
    ctx.fillText(s.sub, 38, 186);
  });
  return (
    <mesh rotation={[-Math.PI / 2.6, 0, 0]} position={[0, 0.25, 1.75]}>
      <planeGeometry args={[2.6, 0.9]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

function Envelope() {
  return (
    <group rotation={[0, -0.25, 0]}>
      <RoundedBox args={[1.35, 0.88, 0.08]} radius={0.04} smoothness={3}>
        <meshStandardMaterial color="#f3ecda" roughness={0.5} />
      </RoundedBox>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * 0.33, 0.17, 0.05]} rotation={[0, 0, d * 0.58]}>
          <boxGeometry args={[0.8, 0.045, 0.02]} />
          <meshBasicMaterial color="#2f7d63" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Core() {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.6;
  });
  return (
    <group ref={ref}>
      <mesh>
        <icosahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial color="#c99700" emissive="#f5c518" emissiveIntensity={0.6} roughness={0.3} metalness={0.3} flatShading />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.72, 1]} />
        <meshBasicMaterial color="#c99700" wireframe transparent opacity={0.35} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Verify() {
  const scan = useRef<THREE.Mesh>(null);
  const { texture } = useCanvasTexture(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 220px Georgia, serif`;
    ctx.fillText("“", 40, 230);
  });
  useFrame(({ clock }) => {
    if (scan.current) scan.current.position.y = Math.sin(clock.getElapsedTime() * 1.8) * 0.45;
  });
  return (
    <group>
      <mesh>
        <torusGeometry args={[0.62, 0.035, 16, 80]} />
        <meshStandardMaterial color="#2f7d63" emissive="#2f7d63" emissiveIntensity={0.5} metalness={0.4} roughness={0.3} />
      </mesh>
      <mesh position={[-0.05, 0.02, 0.02]}>
        <planeGeometry args={[0.8, 0.8]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
      <mesh ref={scan} position={[0, 0, 0.06]}>
        <planeGeometry args={[1.1, 0.025]} />
        <meshBasicMaterial color="#4ade80" transparent opacity={0.9} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Review() {
  const lens = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (lens.current) lens.current.position.x = Math.sin(clock.getElapsedTime() * 1.2) * 0.32;
  });
  return (
    <group rotation={[0, -0.2, 0]}>
      <RoundedBox args={[1.2, 0.85, 0.04]} radius={0.02} smoothness={2}>
        <meshStandardMaterial color="#efe6cf" roughness={0.8} />
      </RoundedBox>
      {(
        [
          ["#2f7d63", 0.22, 0.7],
          ["#d99a00", 0.02, 0.5],
          ["#d9534b", -0.18, 0.62],
        ] as const
      ).map(([c, y, w], i) => (
        <mesh key={i} position={[-0.42 + w / 2, y, 0.03]}>
          <boxGeometry args={[w, 0.09, 0.01]} />
          <meshBasicMaterial color={c} toneMapped={false} />
        </mesh>
      ))}
      <group ref={lens} position={[0, 0.02, 0.3]}>
        <mesh>
          <torusGeometry args={[0.22, 0.03, 16, 48]} />
          <meshStandardMaterial color="#1c1b19" metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.025, 48]} />
          <meshPhysicalMaterial transmission={1} roughness={0.03} thickness={0.25} ior={1.45} color="#fffdf7" />
        </mesh>
      </group>
    </group>
  );
}

function Brief() {
  return (
    <group rotation={[0, -0.22, 0]}>
      {[0, 1, 2].map((i) => (
        <RoundedBox key={i} args={[0.95, 1.2, 0.03]} radius={0.015} smoothness={2} position={[i * 0.09, i * 0.06, -i * 0.12]}>
          <meshStandardMaterial color={i === 0 ? "#fffaf0" : "#cfc6ad"} roughness={0.85} />
        </RoundedBox>
      ))}
      {[0.3, 0.1, -0.1, -0.3].map((y, i) => (
        <group key={y} position={[0, y, 0.025]}>
          <mesh position={[-0.3, 0, 0]}>
            <circleGeometry args={[0.055, 24]} />
            <meshBasicMaterial color={i < 3 ? "#2f7d63" : "#d99a00"} toneMapped={false} />
          </mesh>
          <mesh position={[0.08, 0, 0]}>
            <planeGeometry args={[0.55, 0.05]} />
            <meshBasicMaterial color="#6a655a" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const MODELS: Record<Kind, () => React.JSX.Element> = { mail: Envelope, ai: Core, verify: Verify, lens: Review, brief: Brief };

function Pipeline({ progress, auto }: { progress: React.MutableRefObject<number>; auto: boolean }) {
  const curve = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    X.forEach((x, i) => {
      pts.push(new THREE.Vector3(x, 1.95, 0));
      if (i < X.length - 1) pts.push(new THREE.Vector3(x + GAP / 2, 2.45, 0));
    });
    return new THREE.CatmullRomCurve3(pts, false, "centripetal");
  }, []);
  const token = useRef<THREE.Group>(null);
  const models = useRef<(THREE.Group | null)[]>([]);
  const bars = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  useFrame(({ clock }) => {
    if (auto) {
      // Plays on its own when the section is not pinned to scroll: pause at each stage.
      const t = (clock.getElapsedTime() * 0.25) % STATIONS.length;
      const stage = Math.floor(t);
      const f = THREE.MathUtils.smoothstep(t - stage, 0.55, 1);
      progress.current = stage === STATIONS.length - 1 ? 1 : Math.min(1, (stage + f) / (STATIONS.length - 1));
    }
    const p = progress.current;
    token.current?.position.copy(curve.getPointAt(Math.min(0.999, p)));
    models.current.forEach((g, i) => {
      if (!g) return;
      const near = Math.max(0, 1 - Math.abs(p - i / (STATIONS.length - 1)) * 4);
      g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, 0.92 + near * 0.25, 0.12));
      const bar = bars.current[i];
      if (bar) bar.opacity = 0.25 + near * 0.75;
    });
  });

  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 300, 0.014, 8, false]} />
        <meshBasicMaterial color="#8a6a00" transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <group ref={token}>
        <mesh>
          <sphereGeometry args={[0.1, 32, 32]} />
          <meshBasicMaterial color="#f5c518" toneMapped={false} />
        </mesh>
        <pointLight intensity={8} distance={4} color="#ffd45a" />
      </group>
      {STATIONS.map((s, i) => {
        const Model = MODELS[s.kind];
        return (
          <group key={s.title} position={[X[i], 0, 0]}>
            <RoundedBox args={[2.4, 0.4, 2.4]} radius={0.12} smoothness={4} position={[0, 0.2, 0]}>
              <meshStandardMaterial color={DARK} roughness={0.35} metalness={0.5} />
            </RoundedBox>
            <mesh position={[0, 0.405, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.05, 2.05]} />
              <meshStandardMaterial color="#2a2823" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.2, 1.205]}>
              <planeGeometry args={[1.6, 0.05]} />
              <meshBasicMaterial ref={(m) => { bars.current[i] = m; }} color={s.color} transparent toneMapped={false} />
            </mesh>
            <Float speed={1.4} rotationIntensity={0.15} floatIntensity={0.35}>
              <group ref={(g) => { models.current[i] = g; }} position={[0, 1.15, 0]}>
                <Model />
              </group>
            </Float>
            <Label i={i} />
          </group>
        );
      })}
      <CameraRig progress={progress} />
    </group>
  );
}

export default function WorkflowScene({ progress, auto }: { progress: React.MutableRefObject<number>; auto: boolean }) {
  const { ref, frameloop } = useCanvasActive<HTMLDivElement>();
  return (
    <div ref={ref} className="absolute inset-0" aria-hidden>
      <Canvas flat frameloop={frameloop} dpr={[1, 1.75]} camera={{ position: [X[0], 4, 8], fov: 34 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.45} />
        <directionalLight position={[4, 8, 6]} intensity={1.1} />
        <pointLight position={[-8, 3, 3]} intensity={40} color="#ffd45a" />
        <pointLight position={[8, 3, 3]} intensity={40} color="#c99700" />
        <Environment resolution={256} frames={1}>
          <Lightformer intensity={1.2} position={[0, 6, 4]} scale={[16, 4, 1]} color="#ffeaa0" />
          <Lightformer intensity={0.8} position={[-10, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} color="#fff6d6" />
        </Environment>
        <Pipeline progress={progress} auto={auto} />
        <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={26} blur={2.2} far={3} resolution={512} color="#5a4a1a" />
      </Canvas>
    </div>
  );
}
