"use client";
import { Canvas, useFrame, useThree, type ThreeElements } from "@react-three/fiber";
import { Float, RoundedBox } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useCanvasActive } from "./useCanvasActive";
import { fontStack, roundRect, useCanvasTexture } from "./canvasText";

/* ---------- Geometry: a two-hemisphere neural mesh ---------- */

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function buildBrain(count: number) {
  const rand = rng(7);
  const pts: THREE.Vector3[] = [];
  while (pts.length < count) {
    const u = rand() * 2 - 1;
    const th = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    const dir = new THREE.Vector3(r * Math.cos(th), u, r * Math.sin(th));
    const side = dir.x >= 0 ? 1 : -1;
    // Mostly near the surface, so the silhouette reads clearly.
    const depth = 0.78 + Math.pow(rand(), 0.35) * 0.22;
    const p = dir.multiplyScalar(depth);
    // Gyri: soft folds on the surface.
    const fold = 1 + 0.06 * Math.sin(p.y * 11 + p.z * 7) * Math.cos(p.x * 9);
    p.multiplyScalar(fold);
    p.set(p.x * 0.78 + side * 0.1, p.y * 0.9, p.z * 1.18);
    if (p.y < -0.55 && Math.abs(p.z) > 0.6) continue; // flatten the base
    pts.push(p.multiplyScalar(1.55));
  }
  // Link each node to its nearest neighbours.
  const edges: [number, number][] = [];
  const adj: number[][] = pts.map(() => []);
  for (let i = 0; i < pts.length; i++) {
    const near: { j: number; d: number }[] = [];
    for (let j = 0; j < pts.length; j++) {
      if (i === j) continue;
      const d = pts[i].distanceToSquared(pts[j]);
      if (d < 0.1) near.push({ j, d });
    }
    near.sort((a, b) => a.d - b.d);
    near.slice(0, 3).forEach(({ j }) => {
      if (i < j || !adj[j].includes(i)) {
        if (!adj[i].includes(j)) {
          edges.push([i, j]);
          adj[i].push(j);
          adj[j].push(i);
        }
      }
    });
  }
  return { pts, edges, adj };
}

const NODE_VERT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uPointer;
  uniform float uPixel;
  attribute float aSeed;
  varying float vGlow;
  varying float vMix;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    float wave = 0.5 + 0.5 * sin(position.z * 2.2 - uTime * 1.6 + aSeed * 6.28);
    float near = smoothstep(1.1, 0.0, distance(world.xyz, uPointer));
    vGlow = 0.35 + wave * 0.45 + near * 1.4;
    vMix = clamp(position.y * 0.35 + 0.5, 0.0, 1.0);
    vec4 mv = viewMatrix * world;
    gl_PointSize = (2.2 + wave * 2.0 + near * 5.0) * uPixel * (6.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const NODE_FRAG = /* glsl */ `
  varying float vGlow;
  varying float vMix;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    vec3 col = mix(vec3(0.30, 0.49, 1.0), vec3(0.62, 0.42, 1.0), vMix);
    gl_FragColor = vec4(col * vGlow * 1.6, a * min(vGlow, 1.0));
  }
`;

function Brain({ count }: { count: number }) {
  const { pts, edges, adj } = useMemo(() => buildBrain(count), [count]);
  const group = useRef<THREE.Group>(null);
  const { camera, pointer, gl } = useThree();
  const hitPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  const nodeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const rand = rng(3);
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(pts.map(() => rand()), 1));
    return g;
  }, [pts]);
  const nodeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uPointer: { value: new THREE.Vector3(99, 99, 99) }, uPixel: { value: Math.min(gl.getPixelRatio(), 2) } },
        vertexShader: NODE_VERT,
        fragmentShader: NODE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [gl]
  );

  const lineGeo = useMemo(() => {
    const pos: number[] = [];
    const col: number[] = [];
    const a = new THREE.Color("#4a5cff");
    const b = new THREE.Color("#9b6cff");
    edges.forEach(([i, j]) => {
      pos.push(pts[i].x, pts[i].y, pts[i].z, pts[j].x, pts[j].y, pts[j].z);
      const c1 = a.clone().lerp(b, THREE.MathUtils.clamp(pts[i].y * 0.35 + 0.5, 0, 1));
      const c2 = a.clone().lerp(b, THREE.MathUtils.clamp(pts[j].y * 0.35 + 0.5, 0, 1));
      col.push(c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, [edges, pts]);

  // Signals travelling along the network.
  const SIGNALS = 70;
  const signals = useMemo(() => {
    const rand = rng(11);
    return Array.from({ length: SIGNALS }, () => {
      const from = Math.floor(rand() * pts.length);
      const to = adj[from][0] ?? from;
      return { from, to, t: rand(), speed: 0.6 + rand() * 0.9 };
    });
  }, [adj, pts.length]);
  const sigGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(SIGNALS * 3), 3));
    return g;
  }, []);
  const sigRand = useMemo(() => rng(23), []);

  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime();
    nodeMat.uniforms.uTime.value = t;
    // Where the pointer meets the brain's plane, in world space.
    ray.setFromCamera(pointer, camera);
    if (ray.ray.intersectPlane(hitPlane, hit)) nodeMat.uniforms.uPointer.value.lerp(hit, 0.2);

    const g = group.current;
    if (g) {
      const scroll = Math.min(1, window.scrollY / window.innerHeight);
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, t * 0.12 + pointer.x * 0.5 + scroll * 1.2, 3, dt);
      g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -pointer.y * 0.25 + scroll * 0.3, 3, dt);
      const s = 1 - scroll * 0.25;
      g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, s, 3, dt));
    }

    const arr = sigGeo.attributes.position.array as Float32Array;
    signals.forEach((s, i) => {
      s.t += dt * s.speed * 1.4;
      if (s.t >= 1) {
        s.t = 0;
        s.from = s.to;
        const n = adj[s.from];
        s.to = n.length ? n[Math.floor(sigRand() * n.length)] : Math.floor(sigRand() * pts.length);
      }
      const a = pts[s.from];
      const b = pts[s.to];
      arr[i * 3] = a.x + (b.x - a.x) * s.t;
      arr[i * 3 + 1] = a.y + (b.y - a.y) * s.t;
      arr[i * 3 + 2] = a.z + (b.z - a.z) * s.t;
    });
    sigGeo.attributes.position.needsUpdate = true;
  });

  return (
    <group ref={group}>
      <lineSegments geometry={lineGeo}>
        <lineBasicMaterial vertexColors transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
      <points geometry={nodeGeo} material={nodeMat} />
      <points geometry={sigGeo}>
        <pointsMaterial size={0.07} color="#c7e3ff" transparent opacity={1} blending={THREE.AdditiveBlending} depthWrite={false} sizeAttenuation />
      </points>
      <Core />
    </group>
  );
}

/** Fine dust drifting around the scene, for depth. */
function Dust({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const rand = rng(41);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 3.2 + rand() * 6;
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(rand() * 2 - 1);
      arr.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.6, r * Math.sin(ph) * Math.sin(th) - 1], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    return g;
  }, [count]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.015;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.025} color="#b9b0ff" transparent opacity={0.55} depthWrite={false} sizeAttenuation />
    </points>
  );
}

/** A soft inner light behind the network. */
function Core() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(120,150,255,0.55)");
    g.addColorStop(0.4, "rgba(110,80,240,0.18)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <sprite scale={[4.6, 4.6, 1]}>
      <spriteMaterial map={tex} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
    </sprite>
  );
}

function Rings() {
  const a = useRef<THREE.Mesh>(null);
  const b = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (a.current) a.current.rotation.z += dt * 0.18;
    if (b.current) b.current.rotation.z -= dt * 0.12;
  });
  return (
    <group rotation={[1.25, 0.2, 0]}>
      <mesh ref={a}>
        <torusGeometry args={[2.75, 0.006, 8, 200]} />
        <meshBasicMaterial color="#7b8cff" transparent opacity={0.5} toneMapped={false} />
      </mesh>
      <mesh ref={b} rotation={[0.35, 0.2, 0]}>
        <torusGeometry args={[3.2, 0.004, 8, 200]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.4} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------- Floating requirement cards ---------- */

type Kind = "confirmed" | "unclear" | "missing";
const KIND = {
  confirmed: { color: "#34d399", label: "Confirmed" },
  unclear: { color: "#fbbf24", label: "Unclear" },
  missing: { color: "#fb7185", label: "Missing" },
} as const;

function RequirementCard({ kind, title, quote, ...props }: { kind: Kind; title: string; quote: string } & ThreeElements["group"]) {
  const [hover, setHover] = useState(false);
  const ref = useRef<THREE.Group>(null);
  const k = KIND[kind];
  const { texture } = useCanvasTexture(640, 280, (ctx) => {
    const sans = fontStack("sans");
    const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "monospace";
    const g = ctx.createLinearGradient(0, 0, 0, 280);
    g.addColorStop(0, "rgba(18,20,48,0.55)");
    g.addColorStop(1, "rgba(8,9,24,0.7)");
    ctx.fillStyle = g;
    roundRect(ctx, 3, 3, 634, 274, 30);
    ctx.fill();
    ctx.strokeStyle = k.color;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = k.color + "26";
    roundRect(ctx, 36, 36, 196, 50, 25);
    ctx.fill();
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.arc(62, 61, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `600 26px ${mono}`;
    ctx.fillText(k.label.toUpperCase(), 80, 70);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 46px ${sans}`;
    ctx.fillText(title, 36, 160);
    ctx.fillStyle = "#aab4e0";
    ctx.font = `400 30px ${mono}`;
    ctx.fillText(quote, 36, 222);
  });
  useFrame((_, dt) => {
    if (!ref.current) return;
    const s = hover ? 1.08 : 1;
    ref.current.scale.setScalar(THREE.MathUtils.damp(ref.current.scale.x, s, 8, dt));
    ref.current.position.z = THREE.MathUtils.damp(ref.current.position.z, hover ? 0.35 : 0, 8, dt);
  });
  return (
    <Float speed={1.5} rotationIntensity={0.3} floatIntensity={0.8}>
      <group {...props}>
        <group
          ref={ref}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(true);
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            setHover(false);
            document.body.style.cursor = "";
          }}
          onClick={() => document.getElementById("verdicts")?.scrollIntoView({ behavior: "smooth" })}
        >
          <RoundedBox args={[2.12, 0.93, 0.12]} radius={0.08} smoothness={4}>
            <meshPhysicalMaterial
              transmission={1}
              thickness={0.5}
              roughness={0.22}
              ior={1.35}
              color="#4e4a96"
              attenuationColor={k.color}
              attenuationDistance={2.5}
              emissive={k.color}
              emissiveIntensity={hover ? 0.18 : 0.04}
            />
          </RoundedBox>
          <mesh position={[0, 0, 0.065]}>
            <planeGeometry args={[2.12, 0.93]} />
            <meshBasicMaterial map={texture} transparent toneMapped={false} />
          </mesh>
        </group>
      </group>
    </Float>
  );
}

function Scene({ mobile }: { mobile: boolean }) {
  const { viewport } = useThree();
  const wide = viewport.aspect > 1.15;
  // Wide screens: the network sits in the right half beside the headline.
  // Narrow screens: it sits centred behind the text, without the cards.
  const s = wide ? Math.min(1.15, viewport.height / 7.4) : Math.min(0.85, viewport.width / 6.2);
  const x = wide ? viewport.width * 0.18 : 0;
  const y = wide ? 0 : -viewport.height * 0.04;
  return (
    <group position={[x, y, 0]} scale={s}>
      <Brain count={mobile ? 650 : 1100} />
      <Rings />
      <Dust count={mobile ? 500 : 1400} />
      {wide && (
        <>
          <RequirementCard kind="confirmed" title="Contact form" quote="“have a contact form”" position={[-1.9, 2.1, 0.9]} rotation={[0, 0.3, 0]} />
          <RequirementCard kind="unclear" title="Deadline" quote="“quickly”: no date" position={[1.75, 0.35, 0.6]} rotation={[0, -0.3, 0]} />
          <RequirementCard kind="missing" title="Hosting" quote="not in the request" position={[-1.2, -2.05, 1.0]} rotation={[0, 0.2, 0]} />
        </>
      )}
    </group>
  );
}

export default function NeuralBrain() {
  const { ref, frameloop } = useCanvasActive<HTMLDivElement>();
  const [mobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  return (
    <div ref={ref} className="absolute inset-0" role="img" aria-label="An interactive 3D neural network shaped like a brain, surrounded by Confirmed, Unclear and Missing requirement cards">
      <Canvas frameloop={frameloop} dpr={[1, mobile ? 1.5 : 1.8]} camera={{ position: [0, 0, 8.2], fov: 42 }} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}>
        <ambientLight intensity={0.6} />
        <pointLight position={[4, 4, 6]} intensity={40} color="#4d7cff" />
        <pointLight position={[-5, -3, 4]} intensity={30} color="#8b5cf6" />
        <Scene mobile={mobile} />
        {!mobile && (
          <EffectComposer multisampling={0}>
            <Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.25} luminanceSmoothing={0.3} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
