import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NetClient, type RemotePlayer, type NetTraffic } from "@/net/NetClient";

const LANE_X = [-3.4, -1.15, 1.15, 3.4];
const PLAYER_Z = 4;
const SPAWN_Z = -130;
const LAP_LENGTH = 2500;
const POOL = 12;
const ITEM_POOL = 6;
const REMOTE_POOL = 8;
const NITRO_COST = 30;

const FLAME_BLUE = new THREE.Color("#7dd3fc");
const FLAME_ORANGE = new THREE.Color("#fb923c");

const RACE_LAPS = 2;
const RACE_LAP_LENGTH = 1200;
const BOT_COUNT = 5;

const QUALI_BASE = 64;
const qualiTime = (speed: number, handling: number, rnd: number) =>
  QUALI_BASE + (1.05 - speed) * 260 + (1.08 - handling) * 140 + rnd;

type QualiRow = { name: string; color: string; you: boolean; time: number; driverId: string };
const NITRO_TIME = 1.6;

type Enemy = { id: number; lane: number; z: number; speed: number; color: string };
type Item = { id: number; lane: number; z: number; kind: "coin" | "turbo" };
type SfxName = "beep" | "go" | "crash" | "lap" | "coin" | "nitro";
type CamMode = "chase" | "topo" | "cockpit";

type Driver = { id: string; name: string; team: string; color: string; speed: number; handling: number };

const DRIVERS: Driver[] = [
  { id: "vega", name: "Leão Vega", team: "Scuderia Leão", color: "#ef4444", speed: 1.03, handling: 0.95 },
  { id: "nina", name: "Nina Turbo", team: "Equipe Vendaval", color: "#22d3ee", speed: 0.97, handling: 1.08 },
  { id: "bruno", name: "Bruno Kimura", team: "Kimura GP", color: "#f59e0b", speed: 1.0, handling: 1.0 },
  { id: "zoe", name: "Zoe Alpina", team: "Alpina Verde", color: "#34d399", speed: 0.98, handling: 1.05 },
  { id: "duda", name: "Duda Foguete", team: "Foguete Racing", color: "#a78bfa", speed: 1.04, handling: 0.92 },
  { id: "coruja", name: "Max Coruja", team: "Coruja Motors", color: "#e2e8f0", speed: 0.99, handling: 1.03 },
  { id: "kika", name: "Kika Serra", team: "Equipe Serra", color: "#f472b6", speed: 0.96, handling: 1.1 },
  { id: "tico", name: "Tico Barros", team: "Barros Speed", color: "#84cc16", speed: 1.02, handling: 0.97 },
  { id: "ivo", name: "Ivo Gelo", team: "Polar GP", color: "#38bdf8", speed: 0.95, handling: 1.06 },
  { id: "raio", name: "Raio Negro", team: "Noturna Racing", color: "#facc15", speed: 1.05, handling: 0.93 },
];

type DifficultyId = "facil" | "normal" | "dificil";
const DIFFICULTIES: { id: DifficultyId; label: string; lives: number; trafficMul: number; speedMul: number }[] = [
  { id: "facil", label: "😊 Fácil", lives: 3, trafficMul: 0.7, speedMul: 0.94 },
  { id: "normal", label: "🙂 Normal", lives: 2, trafficMul: 1.0, speedMul: 1.0 },
  { id: "dificil", label: "😈 Difícil", lives: 1, trafficMul: 1.3, speedMul: 1.05 },
];

type Track = {
  id: string; flag: string; country: string; name: string;
  curve: number; lapLength: number; traffic: number; night: boolean;
  colors: { sky: string; grass: string; road: string; edge: string };
};

const TRACKS: Track[] = [
  {
    id: "bra", flag: "🇧🇷", country: "Brasil", name: "Interlagos",
    curve: 1.0, lapLength: 2500, traffic: 1.0, night: false,
    colors: { sky: "#7dd3fc", grass: "#14532d", road: "#1e293b", edge: "#e2e8f0" },
  },
  {
    id: "mon", flag: "🇲🇨", country: "Mônaco", name: "Monte Carlo",
    curve: 1.35, lapLength: 2200, traffic: 1.15, night: false,
    colors: { sky: "#93c5fd", grass: "#3f6212", road: "#334155", edge: "#f8fafc" },
  },
  {
    id: "jpn", flag: "🇯🇵", country: "Japão", name: "Suzuka",
    curve: 1.25, lapLength: 2700, traffic: 1.0, night: false,
    colors: { sky: "#bfdbfe", grass: "#166534", road: "#1e293b", edge: "#f1f5f9" },
  },
  {
    id: "ita", flag: "🇮🇹", country: "Itália", name: "Monza",
    curve: 0.7, lapLength: 2800, traffic: 1.25, night: false,
    colors: { sky: "#60a5fa", grass: "#15803d", road: "#293548", edge: "#e2e8f0" },
  },
  {
    id: "usa", flag: "🇺🇸", country: "EUA", name: "Austin",
    curve: 1.1, lapLength: 2400, traffic: 1.1, night: false,
    colors: { sky: "#fdba74", grass: "#92400e", road: "#44403c", edge: "#fde68a" },
  },
  {
    id: "uae", flag: "🇦🇪", country: "Emirados Árabes", name: "Yas Marina",
    curve: 1.0, lapLength: 2500, traffic: 0.9, night: true,
    colors: { sky: "#020617", grass: "#0a1a0f", road: "#0f172a", edge: "#64748b" },
  },
  {
    id: "ned", flag: "🇳🇱", country: "Holanda", name: "Zandvoort",
    curve: 1.2, lapLength: 2400, traffic: 1.0, night: false,
    colors: { sky: "#a5b4fc", grass: "#166534", road: "#1e293b", edge: "#fbbf24" },
  },
  {
    id: "mex", flag: "🇲🇽", country: "México", name: "Hermanos Rodríguez",
    curve: 1.05, lapLength: 2600, traffic: 1.1, night: false,
    colors: { sky: "#fca5a5", grass: "#4d7c0f", road: "#3f3f46", edge: "#fafafa" },
  },
  {
    id: "sgp", flag: "🇸🇬", country: "Singapura", name: "Marina Bay",
    curve: 1.15, lapLength: 2300, traffic: 1.15, night: true,
    colors: { sky: "#020617", grass: "#0a1a0f", road: "#0f172a", edge: "#f472b6" },
  },
  {
    id: "gbr", flag: "🇬🇧", country: "Reino Unido", name: "Silverstone",
    curve: 1.0, lapLength: 2700, traffic: 1.0, night: false,
    colors: { sky: "#94a3b8", grass: "#3f6212", road: "#1e293b", edge: "#e2e8f0" },
  },
];

const curveStars = (t: Track) => {
  const n = Math.max(1, Math.min(5, Math.round(((t.curve - 0.55) / 0.9) * 5)));
  return "★".repeat(n) + "☆".repeat(5 - n);
};

// deslocamento visual da curva, baseado na profundidade z
const curveOffset = (z: number, curve: number) => curve * 0.0015 * z * z;

type CircuitCorner = { d: number; c: number };

function makeCircuit(trackId: string, intensity: number, lapLength: number): CircuitCorner[] {
  let seed = 7;
  for (const ch of trackId) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const corners: CircuitCorner[] = [];
  let d = 140;
  let last = 0;
  while (d < lapLength - 180) {
    const opts = [0, 0.55, -0.55, 1, -1, 0.55, -0.55, 1, -1];
    let c = opts[Math.floor(rnd() * opts.length)];
    if (Math.abs(c) > Math.abs(last) + 0.6) c = last;
    corners.push({ d, c });
    last = c;
    d += (200 + rnd() * 240) / (0.6 + intensity * 0.55);
  }
  corners.push({ d: lapLength - 120, c: 0 });
  return corners;
}

function circuitCurveAt(seq: CircuitCorner[], lapLength: number, dist: number): number {
  if (!seq.length) return 0;
  const x = ((dist % lapLength) + lapLength) % lapLength;
  let prevC = 0;
  let seg: CircuitCorner = seq[0];
  for (let i = 0; i < seq.length; i++) {
    if (seq[i].d > x) break;
    prevC = i === 0 ? 0 : seq[i - 1].c;
    seg = seq[i];
  }
  const t = Math.min(1, Math.max(0, (x - seg.d) / 70));
  return prevC + (seg.c - prevC) * t;
}

const applyShadows = (g: THREE.Group | null) => {
  if (!g) return;
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
};

type Records = { best: number; byTrack: Record<string, number> };
const loadRecords = (): Records => {
  try {
    const r = JSON.parse(localStorage.getItem("leo-f1-records") || "");
    if (r && typeof r.best === "number" && r.byTrack) return r;
  } catch {}
  return { best: 0, byTrack: {} };
};
const saveRecords = (r: Records) => {
  try {
    localStorage.setItem("leo-f1-records", JSON.stringify(r));
  } catch {}
};

const StatBar = ({ label, value }: { label: string; value: number }) => (
  <div className="flex items-center gap-1.5">
    <span className="w-14 text-[10px] uppercase tracking-wide text-white/50">{label}</span>
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full rounded-full bg-white/70"
        style={{ width: `${Math.round(((value - 0.9) / 0.2) * 100)}%` }}
      />
    </div>
  </div>
);

type Bot = RemotePlayer & { laneTimer: number; pace: number; finished: boolean };

type RaceResult = {
  name: string; color: string; you: boolean;
  finished: boolean; place: number | null; dist: number; pos: number;
};

function makeBots(playerId: string, dfSpeedMul: number): Bot[] {
  const pool = DRIVERS.filter((d) => d.id !== playerId)
    .sort(() => Math.random() - 0.5)
    .slice(0, BOT_COUNT);
  return pool.map((d, i) => ({
    id: `bot-${d.id}`, name: d.name, color: d.color, host: false,
    dist: -8 - i * 5, lane: i % 4, x: LANE_X[i % 4], speed: 14,
    lapCount: 1, crashed: false, place: null, bestLap: null,
    laneTimer: 1 + Math.random() * 2,
    pace: d.speed * dfSpeedMul * (0.97 + i * 0.014),
    finished: false,
  }));
}

type GameState = {
  x: number; lane: number; speed: number; distance: number; score: number; bonus: number;
  enemies: Enemy[]; items: Item[]; spawnTimer: number; itemTimer: number; nextId: number; lastLane: number;
  circuit: CircuitCorner[];
  lapStart: number; lapCount: number; lastLap: number | null; bestLap: number | null;
  speedMul: number; handling: number;
  lapLength: number; curveMul: number; trafficMul: number;
  lives: number; invuln: number; nitro: number; nitroActive: number;
  multi: boolean;
  botsOn: boolean; bots: Bot[]; raceLaps: number;
  raceFinished: boolean; finishPlace: number; playerPlace: number | null;
};

const ENEMY_COLORS = ["#ef4444", "#f59e0b", "#22d3ee", "#a78bfa", "#34d399", "#f472b6", "#e2e8f0"];

// Carro estilo F1
function F1Car({ color, headlights }: { color: string; headlights?: boolean }) {
  const wheels = useMemo(
    () => [
      [-0.95, 0.18, 1.35],
      [0.95, 0.18, 1.35],
      [-1.0, 0.2, -1.35],
      [1.0, 0.2, -1.35],
    ],
    []
  );
  return (
    <group>
      <mesh position={[0, 0.28, 1.4]}>
        <boxGeometry args={[0.5, 0.28, 1.6]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.32, -0.4]}>
        <boxGeometry args={[0.85, 0.36, 2.2]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.15, 2.25]}>
        <boxGeometry args={[2.1, 0.08, 0.45]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.75, -1.75]}>
        <boxGeometry args={[1.9, 0.08, 0.5]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.45, -1.75]}>
        <boxGeometry args={[0.1, 0.6, 0.15]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh position={[0, 0.52, -0.1]}>
        <boxGeometry args={[0.5, 0.3, 0.9]} />
        <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.68, 0.25]} rotation={[0.15, 0, 0]}>
        <torusGeometry args={[0.32, 0.05, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      {wheels.map((p, i) => (
        <mesh key={i} position={p as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.36, 0.36, 0.42, 18]} />
          <meshStandardMaterial color="#111827" roughness={0.9} />
        </mesh>
      ))}
      {headlights &&
        [-0.18, 0.18].map((x) => (
          <mesh key={x} position={[x, 0.3, 2.2]}>
            <sphereGeometry args={[0.09, 8, 8]} />
            <meshBasicMaterial color="#fef9c3" />
          </mesh>
        ))}
    </group>
  );
}

// Chuva (partículas)
function Rain() {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = 500;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = Math.random() * 14;
      pos[i * 3 + 2] = 6 - Math.random() * 50;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  useFrame((_, delta) => {
    if (!ref.current) return;
    const attr = ref.current.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 1; i < arr.length; i += 3) {
      arr[i] -= 28 * Math.min(delta, 0.05);
      if (arr[i] < 0) arr[i] = 14;
    }
    attr.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#cbd5e1" size={0.08} transparent opacity={0.7} />
    </points>
  );
}

// Pista em segmentos para permitir curvas (com cenário lateral)
function Road({
  curveFnRef,
  night,
  track,
}: {
  curveFnRef: React.MutableRefObject<(ahead: number) => number>;
  night: boolean;
  track: Track;
}) {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const segments = useMemo(() => {
    const arr: number[] = [];
    for (let z = 12; z >= -130; z -= 7) arr.push(z);
    return arr;
  }, []);
  const scenery = useMemo(() => {
    const arr: { z: number; side: number; kind: "tree" | "stand"; tone: number }[] = [];
    segments.forEach((z, i) => {
      if (i % 5 === 2) {
        arr.push({ z, side: -1, kind: "tree", tone: 0 });
        arr.push({ z, side: 1, kind: "tree", tone: 1 });
      }
      if (i % 7 === 3) {
        arr.push({ z, side: -1, kind: "stand", tone: i % 2 });
        arr.push({ z, side: 1, kind: "stand", tone: (i + 1) % 2 });
      }
    });
    return arr;
  }, [segments]);
  const standColors = ["#b91c1c", "#1d4ed8"];

  useFrame(() => {
    const fn = curveFnRef.current;
    groups.current.forEach((g, i) => {
      if (g) g.position.x = curveOffset(segments[i], fn(PLAYER_Z - segments[i]));
    });
  });

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -60]} receiveShadow>
        <planeGeometry args={[240, 280]} />
        <meshStandardMaterial color={night ? "#0a1a0f" : track.colors.grass} />
      </mesh>
      {segments.map((z, i) => (
        <group key={i} ref={(el) => { groups.current[i] = el; }} position={[0, 0, z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
            <planeGeometry args={[10.6, 7.2]} />
            <meshStandardMaterial color={night ? "#0f172a" : track.colors.road} roughness={0.95} />
          </mesh>
          {[-5.5, 5.5].map((x) => (
            <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, 0]}>
              <planeGeometry args={[0.5, 7.2]} />
              <meshStandardMaterial color={night ? "#64748b" : track.colors.edge} />
            </mesh>
          ))}
        </group>
      ))}
      {scenery.map((s, i) => (
        <group key={i} position={[s.side * 9.5, 0, s.z]}>
          {s.kind === "tree" ? (
            <>
              <mesh position={[0, 0.7, 0]}>
                <cylinderGeometry args={[0.12, 0.16, 1.4, 6]} />
                <meshStandardMaterial color="#78350f" />
              </mesh>
              <mesh position={[0, 2.1, 0]}>
                <coneGeometry args={[1.1, 2.4, 7]} />
                <meshStandardMaterial color={night ? "#14532d" : s.tone === 0 ? "#16a34a" : "#15803d"} />
              </mesh>
            </>
          ) : (
            <>
              <mesh position={[0, 1.1, 0]} rotation={[0, s.side > 0 ? Math.PI : 0, 0]}>
                <boxGeometry args={[6, 2.2, 2.4]} />
                <meshStandardMaterial color={night ? "#1e293b" : standColors[s.tone]} roughness={0.8} />
              </mesh>
              <mesh position={[0, 2.4, s.side * -1.4]} rotation={[0.5, 0, 0]}>
                <boxGeometry args={[6.4, 0.15, 2.6]} />
                <meshStandardMaterial color="#e2e8f0" />
              </mesh>
            </>
          )}
        </group>
      ))}
    </>
  );
}

function DashLines({
  speedRef,
  curveFnRef,
}: {
  speedRef: React.MutableRefObject<number>;
  curveFnRef: React.MutableRefObject<(ahead: number) => number>;
}) {
  const group = useRef<THREE.Group>(null);
  const lines = useMemo(() => {
    const arr: [number, number][] = [];
    for (let z = -130; z <= 10; z += 8) for (let i = 1; i < 4; i++) arr.push([LANE_X[i] - 1.125, z]);
    return arr;
  }, []);
  useFrame(() => {
    if (!group.current) return;
    const fn = curveFnRef.current;
    group.current.children.forEach((child) => {
      child.position.z += speedRef.current * 0.6;
      if (child.position.z > 12) child.position.z -= 144;
      child.position.x = LANE_X[Math.round((child.userData.laneIdx ?? 1))] - 1.125 + curveOffset(child.position.z, fn(PLAYER_Z - child.position.z));
    });
  });
  return (
    <group ref={group}>
      {lines.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.03, z]} rotation={[-Math.PI / 2, 0, 0]} userData={{ laneIdx: (i % 3) + 1 }}>
          <planeGeometry args={[0.14, 4]} />
          <meshBasicMaterial color="#94a3b8" />
        </mesh>
      ))}
    </group>
  );
}

function GameWorld({
  statusRef,
  gameRef,
  onGameOver,
  onCrash,
  night,
  driverColor,
  rain,
  trafficRef,
  remotesRef,
  sfx,
}: {
  statusRef: React.MutableRefObject<string>;
  gameRef: React.MutableRefObject<GameState>;
  onGameOver: (score: number, lapInfo: { lastLap: number | null; bestLap: number | null }) => void;
  onCrash: () => void;
  night: boolean;
  driverColor: string;
  rain: boolean;
  trafficRef: React.MutableRefObject<NetTraffic[]>;
  remotesRef: React.MutableRefObject<RemotePlayer[]>;
  sfx: (name: SfxName) => void;
}) {
  const playerRef = useRef<THREE.Group>(null);
  const flameRef = useRef<THREE.Mesh>(null);
  const enemiesRef = useRef<THREE.Group>(null);
  const itemsRef = useRef<THREE.Group>(null);
  const [poolColors, setPoolColors] = useState<string[]>(() => Array(POOL).fill("#ffffff"));

  useFrame((state, delta) => {
    const s = gameRef.current;
    const playing = statusRef.current === "playing";
    const dt = Math.min(delta, 0.05);
    const ca = (ahead: number) => circuitCurveAt(s.circuit, s.lapLength, s.distance + ahead);

    if (playing) {
      if (s.invuln > 0) s.invuln -= dt;
      s.nitro = Math.min(100, s.nitro + 14 * dt);
      if (s.nitroActive > 0) s.nitroActive -= dt;

      s.speed = (14 + s.score / 90) * s.speedMul * (s.nitroActive > 0 ? 1.45 : 1);
      s.distance += s.speed * dt;
      s.score = Math.floor(s.distance * 2) + s.bonus;

      // voltas
      if (s.distance - s.lapStart >= s.lapLength) {
        const lapTime = (s.distance - s.lapStart) / s.speed;
        s.lastLap = lapTime;
        if (s.bestLap === null || lapTime < s.bestLap) s.bestLap = lapTime;
        s.lapStart = s.distance;
        s.lapCount += 1;
        sfx("lap");
      }

      const targetX = LANE_X[s.lane];
      s.x += (targetX - s.x) * Math.min(1, dt * 10 * s.handling * (rain ? 0.72 : 1));

      if (s.botsOn) {
        const base = 14 + s.score / 90;
        for (const b of s.bots) {
          if (b.finished) continue;
          b.laneTimer -= dt;
          if (b.laneTimer <= 0) {
            b.lane = Math.floor(Math.random() * 4);
            b.laneTimer = 1.5 + Math.random() * 2.5;
          }
          b.x += (LANE_X[b.lane] - b.x) * Math.min(1, dt * 6);
          const gap = b.dist - s.distance;
          const rubber = gap > 60 ? 0.9 : gap < -40 ? 1.14 : 1;
          const wobble = 1 + 0.04 * Math.sin(state.clock.elapsedTime * 0.7 + b.dist * 0.1);
          b.speed = base * b.pace * rubber * wobble;
          b.dist += b.speed * dt;
          b.lapCount = Math.min(s.raceLaps, Math.floor(Math.max(0, b.dist) / s.lapLength) + 1);
          if (b.dist >= s.lapLength * s.raceLaps) {
            b.finished = true;
            b.place = s.finishPlace;
            s.finishPlace += 1;
          }
        }
        remotesRef.current = s.bots;
        if (!s.raceFinished && s.distance >= s.lapLength * s.raceLaps) {
          s.raceFinished = true;
          s.playerPlace = s.finishPlace;
          s.finishPlace += 1;
          statusRef.current = "over";
          onGameOver(s.score, { lastLap: s.lastLap, bestLap: s.bestLap });
        }
      }

      if (s.multi) {
        // tráfego sincronizado pelo servidor
        s.enemies = trafficRef.current.map((t) => ({
          id: t.id, lane: t.lane, z: PLAYER_Z - (t.d - s.distance), speed: t.speed, color: t.color,
        }));
      } else if (s.botsOn) {
        s.enemies = [];
      } else {
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const lanes = [0, 1, 2, 3].filter((l) => l !== s.lastLane || Math.random() < 0.3);
          const lane = lanes[Math.floor(Math.random() * lanes.length)];
          s.lastLane = lane;
          s.enemies.push({
            id: s.nextId++,
            lane,
            z: SPAWN_Z,
            speed: 3 + Math.random() * 4,
            color: ENEMY_COLORS[Math.floor(Math.random() * ENEMY_COLORS.length)],
          });
          s.spawnTimer = Math.max(0.5, (1.4 - s.score / 6000) * s.trafficMul);
        }
        for (const e of s.enemies) e.z += (s.speed - e.speed) * dt;
        s.enemies = s.enemies.filter((e: Enemy) => e.z < 12);
      }

      // itens (apenas no solo)
      if (!s.multi && !s.botsOn) {
        s.itemTimer -= dt;
        if (s.itemTimer <= 0) {
          const lane = Math.floor(Math.random() * 4);
          s.items.push({ id: s.nextId++, lane, z: SPAWN_Z, kind: Math.random() < 0.65 ? "coin" : "turbo" });
          s.itemTimer = 3.5 + Math.random() * 3;
        }
        for (const it of s.items) it.z += s.speed * dt;
        const picked = s.items.filter(
          (it) => Math.abs(it.z - PLAYER_Z) < 2.2 && Math.abs(LANE_X[it.lane] - s.x) < 1.5
        );
        if (picked.length) {
          s.items = s.items.filter((it) => !picked.includes(it));
          for (const it of picked) {
            if (it.kind === "coin") {
              s.bonus += 25;
              sfx("coin");
            } else {
              s.nitro = Math.min(100, s.nitro + 50);
              sfx("nitro");
            }
          }
        }
        s.items = s.items.filter((it) => it.z < 12);
      }

      setPoolColors((prev) => {
        let changed = false;
        const next = prev.slice();
        s.enemies.forEach((e: Enemy, i: number) => {
          if (i < POOL && next[i] !== e.color) {
            next[i] = e.color;
            changed = true;
          }
        });
        return changed ? next : prev;
      });

      const hit = s.enemies.some(
        (e: Enemy) => Math.abs(e.z - PLAYER_Z) < 2.4 && Math.abs(LANE_X[e.lane] - s.x) < 1.6
      );
      if (hit && s.invuln <= 0) {
        s.lives -= 1;
        sfx("crash");
        if (s.lives <= 0) {
          statusRef.current = "over";
          onGameOver(s.score, { lastLap: s.lastLap, bestLap: s.bestLap });
        } else {
          s.invuln = 2.5;
          for (const e of s.enemies) if (Math.abs(e.z - PLAYER_Z) < 8) e.z = SPAWN_Z;
          onCrash();
        }
      }
    }

    if (playerRef.current) {
      playerRef.current.position.x = s.x + curveOffset(PLAYER_Z, ca(0));
      playerRef.current.position.y = playing ? 0.08 * Math.sin(state.clock.elapsedTime * 30) : 0;
      playerRef.current.visible = s.invuln > 0 ? Math.floor(state.clock.elapsedTime * 8) % 2 === 0 : true;
    }
    if (flameRef.current) {
      const fl = flameRef.current;
      fl.visible = s.nitroActive > 0;
      if (fl.visible) {
        const t = state.clock.elapsedTime;
        const flick = 0.75 + 0.2 * Math.sin(t * 46) * Math.sin(t * 31 + 1.7) + 0.08 * Math.sin(t * 87);
        const burn = Math.min(1, (1 - s.nitroActive / NITRO_TIME) * 1.4);
        fl.scale.set(flick, 1.1 + 0.45 * Math.sin(t * 37), flick);
        (fl.material as THREE.MeshBasicMaterial).color.copy(FLAME_BLUE).lerp(FLAME_ORANGE, burn);
      }
    }

    if (enemiesRef.current) {
      enemiesRef.current.children.forEach((child, i) => {
        const e = s.enemies[i];
        child.visible = !!e;
        if (!e) return;
        child.position.set(LANE_X[e.lane] + curveOffset(e.z, ca(PLAYER_Z - e.z)), 0, e.z);
      });
    }

    if (itemsRef.current) {
      itemsRef.current.children.forEach((child, i) => {
        const it = s.items[i];
        child.visible = !!it;
        if (!it) return;
        child.position.set(LANE_X[it.lane] + curveOffset(it.z, ca(PLAYER_Z - it.z)), 0.75, it.z);
        child.rotation.y = state.clock.elapsedTime * 2.5;
      });
    }
  });

  return (
    <>
      <group ref={playerRef} position={[0, 0, PLAYER_Z]} rotation={[0, Math.PI, 0]}>
        <group ref={applyShadows}>
          <F1Car color={driverColor} headlights={night} />
        </group>
        <mesh ref={flameRef} position={[0, 0.35, -2.6]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <coneGeometry args={[0.22, 0.9, 8]} />
          <meshBasicMaterial color="#fb923c" />
        </mesh>
      </group>
      <group ref={enemiesRef}>
        {poolColors.map((c, i) => (
          <group key={i} ref={applyShadows} visible={false} position={[0, 0, -999]} rotation={[0, Math.PI, 0]}>
            <F1Car color={c} headlights={night} />
          </group>
        ))}
      </group>
      <group ref={itemsRef}>
        {Array.from({ length: ITEM_POOL }).map((_, i) => (
          <group key={i} visible={false} position={[0, 0.75, -999]}>
            {i % 3 === 2 ? (
              <mesh>
                <octahedronGeometry args={[0.4, 0]} />
                <meshBasicMaterial color="#ef4444" />
              </mesh>
            ) : (
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.35, 0.35, 0.1, 12]} />
                <meshBasicMaterial color="#fbbf24" />
              </mesh>
            )}
          </group>
        ))}
      </group>
    </>
  );
}

function CameraRig({
  gameRef,
  camModeRef,
}: {
  gameRef: React.MutableRefObject<GameState>;
  camModeRef: React.MutableRefObject<CamMode>;
}) {
  useFrame((state) => {
    const s = gameRef.current;
    const cam = state.camera;
    const curve = circuitCurveAt(s.circuit, s.lapLength, s.distance) * s.curveMul;
    let tx = s.x * 0.55 + curveOffset(PLAYER_Z, curve);
    let ty = 3.4;
    let tz = 9;
    let lx = s.x * 0.4 + curve * 2.5;
    let ly = 0.6;
    let lz = -14;
    if (camModeRef.current === "topo") {
      tx = s.x * 0.5 + curveOffset(PLAYER_Z, curve);
      ty = 26;
      tz = 0;
      lx = s.x * 0.4;
      ly = 0;
      lz = -22;
    } else if (camModeRef.current === "cockpit") {
      tx = s.x + curveOffset(PLAYER_Z, curve);
      ty = 1.25;
      tz = PLAYER_Z - 1.1;
      lx = s.x * 0.7 + curveOffset(-12, curve);
      ly = 0.6;
      lz = -20;
    }
    cam.position.x += (tx - cam.position.x) * 0.08;
    cam.position.y += (ty - cam.position.y) * 0.08;
    cam.position.z += (tz - cam.position.z) * 0.08;
    cam.lookAt(lx, ly, lz);
    const pcam = cam as THREE.PerspectiveCamera;
    const fov = 62 + (s.nitroActive > 0 ? 9 : 0);
    if (Math.abs(pcam.fov - fov) > 0.1) {
      pcam.fov += (fov - pcam.fov) * 0.12;
      pcam.updateProjectionMatrix();
    }
  });
  return null;
}

function RemotePlayers({
  remotesRef,
  gameRef,
  night,
}: {
  remotesRef: React.MutableRefObject<RemotePlayer[]>;
  gameRef: React.MutableRefObject<GameState>;
  night: boolean;
}) {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const [colors, setColors] = useState<string[]>(() => Array(REMOTE_POOL).fill("#ffffff"));

  useFrame(() => {
    const s = gameRef.current;
    const remotes = remotesRef.current;
    let changed = false;
    const next = colors.slice();
    remotes.forEach((r, i) => {
      if (i < REMOTE_POOL && next[i] !== r.color) {
        next[i] = r.color;
        changed = true;
      }
    });
    if (changed) setColors(next);

    groups.current.forEach((g, i) => {
      const r = remotes[i];
      if (!g) return;
      const rel = r && !r.crashed ? r.dist - s.distance : null;
      if (rel === null || rel < -126 || rel > 132) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const z = PLAYER_Z - rel;
      g.position.set(r.x + curveOffset(z, circuitCurveAt(s.circuit, s.lapLength, s.distance + PLAYER_Z - z) * s.curveMul), 0, z);
    });
  });

  return (
    <group>
      {colors.map((c, i) => (
        <group key={i} ref={applyShadows} visible={false} position={[0, 0, -999]} rotation={[0, Math.PI, 0]}>
          <F1Car color={c} headlights={night} />
        </group>
      ))}
    </group>
  );
}

function fmtTime(t: number | null) {
  if (t === null || t === undefined) return "--:--";
  const m = Math.floor(t / 60);
  const s = (t % 60).toFixed(2).padStart(5, "0");
  return `${m}:${s}`;
}

export default function F1RacingGame() {
  const [status, setStatus] = useState<"title" | "menu" | "countdown" | "playing" | "paused" | "over">("title");
  const [count, setCount] = useState(5);
  const [score, setScore] = useState(0);
  const [lastLap, setLastLap] = useState<number | null>(null);
  const [bestLap, setBestLap] = useState<number | null>(null);
  const [night, setNight] = useState(false);
  const [rain, setRain] = useState(false);
  const [muted, setMuted] = useState(false);
  const [driverId, setDriverId] = useState(DRIVERS[0].id);
  const driver = DRIVERS.find((d) => d.id === driverId) ?? DRIVERS[0];
  const [trackId, setTrackId] = useState(TRACKS[0].id);
  const track = TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];
  const [difficulty, setDifficulty] = useState<DifficultyId>("normal");
  const diff = DIFFICULTIES.find((d) => d.id === difficulty) ?? DIFFICULTIES[1];
  const [camMode, setCamMode] = useState<CamMode>("chase");
  const [records, setRecords] = useState<Records>(() => loadRecords());
  const [crashAt, setCrashAt] = useState(0);
  const [mode, setMode] = useState<"solo" | "multi" | "bots">("solo");
  const [raceResults, setRaceResults] = useState<RaceResult[] | null>(null);
  const [quali, setQuali] = useState<QualiRow[] | null>(null);
  const gameBoxRef = useRef<HTMLDivElement>(null);
  const [isFull, setIsFull] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      gameBoxRef.current?.requestFullscreen().catch(() => {});
    }
  }, []);
  const [netStatus, setNetStatus] = useState<"off" | "connecting" | "lobby" | "error">("off");
  const [serverUrl, setServerUrl] = useState(
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}`
      : "ws://localhost:8787"
  );
  const [roomCode, setRoomCode] = useState("SALA1");
  const [playerName, setPlayerName] = useState("Piloto");
  const [players, setPlayers] = useState<RemotePlayer[]>([]);
  const [myPlace, setMyPlace] = useState<number | null>(null);
  const [chatMsgs, setChatMsgs] = useState<{ name: string; text: string }[]>([]);
  const [top, setTop] = useState<{ name: string; score: number }[]>([]);

  const statusRef = useRef(status);
  statusRef.current = status;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const driverRef = useRef(driver);
  driverRef.current = driver;
  const trackRef = useRef(track);
  trackRef.current = track;
  const diffRef = useRef(diff);
  diffRef.current = diff;
  const camModeRef = useRef<CamMode>("chase");
  camModeRef.current = camMode;

  const netRef = useRef(new NetClient());
  const remotesRef = useRef<RemotePlayer[]>([]);
  const trafficRef = useRef<NetTraffic[]>([]);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  const gameRef = useRef<GameState>({
    x: LANE_X[1], lane: 1, speed: 14, distance: 0, score: 0, bonus: 0,
    enemies: [], items: [], spawnTimer: 0, itemTimer: 3, nextId: 1, lastLane: -1,
    circuit: [],
    lapStart: 0, lapCount: 1, lastLap: null, bestLap: null,
    speedMul: 1, handling: 1,
    lapLength: LAP_LENGTH, curveMul: 1, trafficMul: 1,
    lives: 2, invuln: 0, nitro: 0, nitroActive: 0,
    multi: false,
    botsOn: false, bots: [], raceLaps: 0,
    raceFinished: false, finishPlace: 1, playerPlace: null,
  });
  const curveFnRef = useRef<(ahead: number) => number>(() => 0);
  curveFnRef.current = (ahead: number) => {
    const g = gameRef.current;
    return circuitCurveAt(g.circuit, g.lapLength, g.distance + ahead) * g.curveMul;
  };
  const speedRef = useRef(14);

  // ===== áudio: motor + efeitos =====
  const audioRef = useRef<{
    ctx: AudioContext; osc: OscillatorNode; osc2: OscillatorNode; gain: GainNode;
  } | null>(null);
  const startEngine = useCallback(() => {
    if (audioRef.current) return;
    try {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      const ctx: AudioContext = new Ctx();
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      const osc2 = ctx.createOscillator();
      osc2.type = "square";
      osc2.detune.value = 15;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc2.start();
      audioRef.current = { ctx, osc, osc2, gain };
    } catch {
      /* sem áudio */
    }
  }, []);

  const stopEngine = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    try {
      a.osc.stop();
      a.osc2.stop();
      a.ctx.close();
    } catch {}
    audioRef.current = null;
  }, []);

  const sfx = useCallback((name: SfxName) => {
    const a = audioRef.current;
    if (!a || mutedRef.current) return;
    const { ctx } = a;
    const t = ctx.currentTime;
    const tone = (type: OscillatorType, f0: number, f1: number, dur: number, vol: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    };
    if (name === "beep") tone("sine", 440, 440, 0.15, 0.08);
    else if (name === "go") tone("sine", 880, 880, 0.4, 0.1);
    else if (name === "crash") tone("sawtooth", 220, 40, 0.35, 0.14);
    else if (name === "lap") {
      tone("sine", 660, 660, 0.12, 0.08);
      tone("sine", 880, 880, 0.18, 0.08);
    } else if (name === "coin") tone("sine", 1320, 1320, 0.09, 0.07);
    else if (name === "nitro") tone("sawtooth", 180, 900, 0.4, 0.08);
  }, []);

  const [, setTick] = useState(0);

  useEffect(() => {
    const hud = setInterval(() => setTick((t) => t + 1), 150);
    return () => clearInterval(hud);
  }, []);

  useEffect(() => {
    let id = 0;
    const loop = () => {
      const s: GameState = gameRef.current;
      speedRef.current = s.speed;

      const net = netRef.current;
      if (net.connected && statusRef.current === "playing") {
        net.sendState({ dist: s.distance, lane: s.lane, x: s.x, speed: s.speed, lapCount: s.lapCount, bestLap: s.bestLap });
      }

      // minimapa
      const mc = minimapRef.current;
      if (mc && statusRef.current === "playing") {
        const ctx2d = mc.getContext("2d");
        if (ctx2d) {
          const w = mc.width;
          const h = mc.height;
          ctx2d.clearRect(0, 0, w, h);
          ctx2d.fillStyle = "rgba(2,6,23,0.65)";
          ctx2d.fillRect(0, 0, w, h);
          ctx2d.fillStyle = "#475569";
          ctx2d.fillRect(w / 2 - 7, 0, 14, h);
          const py = h - 22;
          const dot = (rel: number, lane: number, color: string, r: number) => {
            const y = py - rel * 1.6;
            if (y < 3 || y > h - 3) return;
            ctx2d.fillStyle = color;
            ctx2d.beginPath();
            ctx2d.arc(5 + lane * ((w - 10) / 3), y, r, 0, Math.PI * 2);
            ctx2d.fill();
          };
          for (const e of s.enemies) dot(PLAYER_Z - e.z, e.lane, "#94a3b8", 2);
          for (const p of remotesRef.current) if (!p.crashed) dot(p.dist - s.distance, p.lane, p.color, 3);
          dot(0, s.lane, driverRef.current.color, 3.5);
        }
      }

      const a = audioRef.current;
      if (a) {
        const target = statusRef.current === "playing" ? (mutedRef.current ? 0 : 0.035) : 0;
        a.gain.gain.setTargetAtTime(target, a.ctx.currentTime, 0.1);
        const freq = 55 + s.speed * 6 + (s.nitroActive > 0 ? 60 : 0);
        a.osc.frequency.setTargetAtTime(freq, a.ctx.currentTime, 0.05);
        a.osc2.frequency.setTargetAtTime(freq * 0.5, a.ctx.currentTime, 0.05);
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => () => stopEngine(), [stopEngine]);
  useEffect(() => () => netRef.current.disconnect(), []);

  const runCountdown = useCallback(() => {
    setStatus("countdown");
    setCount(5);
    let n = 5;
    sfx("beep");
    const iv = setInterval(() => {
      n -= 1;
      setCount(n);
      if (n <= 0) {
        clearInterval(iv);
        sfx("go");
        setStatus("playing");
      } else {
        sfx("beep");
      }
    }, 700);
  }, [sfx]);

  const beginRace = useCallback(
    (opts?: { track?: Track; difficulty?: DifficultyId; multi?: boolean; bots?: boolean; raceBots?: Bot[] }) => {
      remotesRef.current = [];
      const d = driverRef.current;
      const t = opts?.track ?? trackRef.current;
      const df = DIFFICULTIES.find((x) => x.id === (opts?.difficulty ?? diffRef.current.id)) ?? DIFFICULTIES[1];
      const botsOn = !!opts?.bots;
      const lapLen = botsOn ? RACE_LAP_LENGTH : t.lapLength;
      gameRef.current = {
        x: LANE_X[1], lane: 1, speed: 14, distance: 0, score: 0, bonus: 0,
        enemies: [], items: [], spawnTimer: 1.2, itemTimer: 3, nextId: 1, lastLane: -1,
        circuit: makeCircuit(t.id, t.curve, lapLen),
        lapStart: 0, lapCount: 1, lastLap: null, bestLap: null,
        speedMul: d.speed * df.speedMul, handling: d.handling,
        lapLength: lapLen,
        curveMul: t.curve, trafficMul: t.traffic * df.trafficMul,
        lives: df.lives, invuln: 0, nitro: 0, nitroActive: 0,
        multi: !!opts?.multi,
        botsOn,
        bots: botsOn ? (opts.raceBots ?? makeBots(d.id, df.speedMul)) : [],
        raceLaps: botsOn ? RACE_LAPS : 0,
        raceFinished: false, finishPlace: 1, playerPlace: null,
      };
      startEngine();
      runCountdown();
    },
    [runCountdown, startEngine]
  );

  const start = useCallback(() => {
    setMyPlace(null);
    setCrashAt(0);
    setRaceResults(null);
    setQuali(null);
    if (mode === "multi") netRef.current.sendStart({ trackId: trackRef.current.id, difficulty: diffRef.current.id });
    if (mode === "bots") {
      const me = driverRef.current;
      const rows: QualiRow[] = [
        { name: me.name, color: me.color, you: true, driverId: me.id, time: qualiTime(me.speed, me.handling, Math.random() * 2.2) },
        ...DRIVERS.filter((d) => d.id !== me.id)
          .sort(() => Math.random() - 0.5)
          .slice(0, BOT_COUNT)
          .map((d) => ({ name: d.name, color: d.color, you: false, driverId: d.id, time: qualiTime(d.speed, d.handling, Math.random() * 2.2) })),
      ];
      rows.sort((a, b) => a.time - b.time);
      setQuali(rows);
      const pIdx = rows.findIndex((r) => r.you);
      const raceBots: Bot[] = rows
        .map((r, i) => ({ row: r, gridPos: i }))
        .filter((x) => !x.row.you)
        .map((x, i) => {
          const d = DRIVERS.find((dd) => dd.id === x.row.driverId) ?? DRIVERS[1];
          return {
            id: `bot-${d.id}`, name: d.name, color: d.color, host: false,
            dist: (pIdx - x.gridPos) * 8, lane: i % 4, x: LANE_X[i % 4], speed: 14,
            lapCount: 1, crashed: false, place: null, bestLap: null,
            laneTimer: 1 + Math.random() * 2,
            pace: d.speed * diffRef.current.speedMul * (0.97 + i * 0.014),
            finished: false,
          };
        });
      beginRace({ bots: true, raceBots });
      return;
    }
    beginRace({ multi: mode === "multi" });
  }, [beginRace, mode]);

  const activateNitro = useCallback(() => {
    const s = gameRef.current;
    if (statusRef.current !== "playing" || s.nitro < NITRO_COST || s.nitroActive > 0) return;
    s.nitro -= NITRO_COST;
    s.nitroActive = NITRO_TIME;
    sfx("nitro");
  }, [sfx]);

  const cycleCam = useCallback(() => {
    setCamMode((m) => (m === "chase" ? "cockpit" : m === "cockpit" ? "topo" : "chase"));
  }, []);

  const connectNet = useCallback(() => {
    setNetStatus("connecting");
    setMyPlace(null);
    setChatMsgs([]);
    netRef.current.connect(serverUrl.trim(), roomCode.trim().toUpperCase() || "SALA1", playerName.trim() || "Piloto", driverRef.current.color, {
      onOpen: () => {
        setNetStatus("lobby");
        netRef.current.requestTop();
      },
      onClose: () => {
        setNetStatus("off");
        setPlayers([]);
        remotesRef.current = [];
        trafficRef.current = [];
      },
      onError: () => setNetStatus((st) => (st === "connecting" ? "error" : st)),
      onSnapshot: (ps, traffic) => {
        setPlayers(ps);
        remotesRef.current = ps.filter((p) => p.id !== netRef.current.id);
        trafficRef.current = traffic;
      },
      onStart: (settings) => {
        if (settings?.trackId) {
          const t = TRACKS.find((x) => x.id === settings.trackId);
          if (t) {
            setTrackId(t.id);
            setNight(t.night);
            trackRef.current = t;
          }
        }
        if (settings?.difficulty) diffRef.current = DIFFICULTIES.find((x) => x.id === settings.difficulty) ?? DIFFICULTIES[1];
        setMyPlace(null);
        setCrashAt(0);
        beginRace({ track: trackRef.current, difficulty: diffRef.current.id, multi: true });
      },
      onCrash: (id, place) => {
        if (id === netRef.current.id) setMyPlace(place);
      },
      onChat: (name, text) => setChatMsgs((prev) => [...prev.slice(-4), { name, text }]),
      onTop: (scores) => setTop(scores),
    });
    startEngine();
  }, [serverUrl, roomCode, playerName, beginRace, startEngine]);

  const disconnectNet = useCallback(() => {
    netRef.current.disconnect();
    setNetStatus("off");
    setPlayers([]);
    setChatMsgs([]);
    setTop([]);
    remotesRef.current = [];
    trafficRef.current = [];
    stopEngine();
  }, [stopEngine]);

  const onGameOver = useCallback(
    (sc: number, lapInfo: { lastLap: number | null; bestLap: number | null }) => {
      setScore(sc);
      setLastLap(lapInfo.lastLap);
      setBestLap(lapInfo.bestLap);
      const gs = gameRef.current;
      if (gs.botsOn) {
        const rows = [
          ...gs.bots.map((b) => ({
            name: b.name, color: b.color, you: false,
            finished: b.finished, place: b.place, dist: b.dist,
          })),
          {
            name: driverRef.current.name, color: driverRef.current.color, you: true,
            finished: gs.raceFinished, place: gs.raceFinished ? gs.playerPlace : null, dist: gs.distance,
          },
        ];
        rows.sort((a, b) => {
          if (a.place !== null && b.place !== null) return a.place - b.place;
          if (a.place !== null) return -1;
          if (b.place !== null) return 1;
          return b.dist - a.dist;
        });
        setRaceResults(rows.map((r, i) => ({ ...r, pos: i + 1 })));
      }
      setRecords((prev) => {
        const tid = trackRef.current.id;
        const next: Records = {
          best: Math.max(prev.best, sc),
          byTrack: { ...prev.byTrack, [tid]: Math.max(prev.byTrack[tid] ?? 0, sc) },
        };
        saveRecords(next);
        return next;
      });
      if (netRef.current.connected) {
        netRef.current.sendCrash(sc);
        netRef.current.requestTop();
      }
      stopEngine();
      setStatus("over");
    },
    [stopEngine]
  );

  const onCrashFlash = useCallback(() => setCrashAt(Date.now()), []);

  const pause = useCallback(() => {
    if (statusRef.current !== "playing") return;
    setStatus("paused");
  }, []);

  const resume = useCallback(() => {
    if (statusRef.current !== "paused") return;
    setStatus("playing");
  }, []);

  const quitToTitle = useCallback(() => {
    if (netRef.current.connected) disconnectNet();
    remotesRef.current = [];
    trafficRef.current = [];
    stopEngine();
    setStatus("title");
  }, [disconnectNet, stopEngine]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = gameRef.current;
      if (e.key === "f") {
        toggleFull();
        return;
      }
      if (e.key === "p") {
        if (statusRef.current === "playing") pause();
        else if (statusRef.current === "paused") resume();
        return;
      }
      if (statusRef.current !== "playing") {
        if (e.key === " ") {
          if (statusRef.current === "title") setStatus("menu");
          else if (statusRef.current === "menu" || statusRef.current === "over") start();
        }
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "a") s.lane = Math.max(0, s.lane - 1);
      if (e.key === "ArrowRight" || e.key === "d") s.lane = Math.min(3, s.lane + 1);
      if (e.key === "Shift" || e.key === "n") activateNitro();
      if (e.key === "c") cycleCam();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [start, activateNitro, cycleCam, toggleFull, pause, resume]);

  const move = (dir: -1 | 1) => {
    if (statusRef.current !== "playing") return;
    const s: GameState = gameRef.current;
    s.lane = Math.max(0, Math.min(3, s.lane + dir));
  };

  const skyColor = night ? "#020617" : track.colors.sky;
  const standings = [...players].sort((a, b) => b.dist - a.dist);
  const trackBest = records.byTrack[track.id] ?? 0;
  const s0 = gameRef.current;
  const kmh = Math.round(s0.speed * 9);
  const gear = Math.min(8, 1 + Math.floor(kmh / 40));
  const rpm = (kmh % 40) / 40;
  const curLapT = (s0.distance - s0.lapStart) / Math.max(1, s0.speed);
  const myPos =
    mode === "multi"
      ? 1 + remotesRef.current.filter((r) => !r.crashed && r.dist > s0.distance).length
      : mode === "bots"
        ? 1 + s0.bots.filter((b) => b.dist > s0.distance).length
        : null;

  return (
    <div className={`min-h-screen p-4 text-white ${night ? "bg-[radial-gradient(circle_at_top,#1e1b4b,#020617)]" : "bg-[radial-gradient(circle_at_top,#0c4a6e,#020617)]"}`}>
      <div
        ref={gameBoxRef}
        className={
          isFull
            ? "fixed inset-0 z-50 flex flex-col items-center gap-2 bg-slate-950 p-2"
            : "mx-auto flex max-w-4xl flex-col items-center gap-4"
        }
      >
        <div className="f1-panel flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-3">
            <div className="f1-redbar h-9 w-1.5" />
            <div>
              <h1 className="f1-title text-xl leading-none">Leo Formula Racing</h1>
              <p className="text-[11px] text-white/50">Setas/A-D faixa · Shift nitro · C câmera · P pausa · Espaço largar</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-white/10 text-white">🏎️ {driver.name}</Badge>
            <Badge className="bg-white/10 text-white">{track.flag} {track.name}</Badge>
            <Badge className="bg-white/10 text-white">Recorde: {records.best}</Badge>
            <Button variant="outline" size="sm" onClick={cycleCam}>
              🎥 {camMode === "chase" ? "Perseguição" : camMode === "cockpit" ? "Cockpit" : "Topo"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setRain((r) => !r)}>
              {rain ? "☀️ Seco" : "🌧️ Chuva"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setNight((n) => !n)}>
              {night ? "☀️ Dia" : "🌙 Noite"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setMuted((m) => !m)}>
              {muted ? "🔇 Som" : "🔊 Som"}
            </Button>
            <Button variant="outline" size="sm" onClick={toggleFull}>
              ⛶ Tela cheia
            </Button>
            {(status === "playing" || status === "paused") && (
              <Button variant="outline" size="sm" onClick={status === "paused" ? resume : pause}>
                {status === "paused" ? "▶ Retomar" : "⏸ Pausar"}
              </Button>
            )}
          </div>
        </div>

        <div className={`relative w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl ${isFull ? "min-h-0 flex-1" : "h-[520px]"}`}>
          <Canvas camera={{ position: [0, 3.4, 9], fov: 62 }} shadows>
            <color attach="background" args={[skyColor]} />
            <fog attach="fog" args={[skyColor, 40, 130]} />
            <ambientLight intensity={night ? 0.35 : 0.7} />
            <directionalLight
              position={[6, 12, 4]}
              intensity={night ? 0.5 : 1.4}
              castShadow
              shadow-mapSize-width={1024}
              shadow-mapSize-height={1024}
              shadow-camera-left={-20}
              shadow-camera-right={20}
              shadow-camera-top={20}
              shadow-camera-bottom={-140}
            />
            {night && <pointLight position={[0, 2, PLAYER_Z]} intensity={12} distance={12} color="#fef9c3" />}
            <Road curveFnRef={curveFnRef} night={night} track={track} />
            <DashLines speedRef={speedRef} curveFnRef={curveFnRef} />
            <GameWorld
              statusRef={statusRef}
              gameRef={gameRef}
              onGameOver={onGameOver}
              onCrash={onCrashFlash}
              night={night}
              driverColor={driver.color}
              rain={rain}
              trafficRef={trafficRef}
              remotesRef={remotesRef}
              sfx={sfx}
            />
            <RemotePlayers remotesRef={remotesRef} gameRef={gameRef} night={night} />
            {rain && <Rain />}
            <CameraRig gameRef={gameRef} camModeRef={camModeRef} />
          </Canvas>

          <canvas
            ref={minimapRef}
            width={44}
            height={200}
            className="absolute right-2 top-2 h-[200px] w-[44px] rounded-lg border border-white/10"
          />

          {status === "playing" && (
            <div className="pointer-events-none absolute inset-0 select-none">
              <div className="absolute left-2 top-2 flex flex-col gap-1">
                <div className="f1-panel px-3 py-1.5">
                  <div className="flex items-center gap-2">
                    <span className="f1-redbar inline-block h-3 w-1" />
                    <span className="f1-title text-sm">
                      Volta {s0.lapCount}{s0.raceLaps > 0 ? ` / ${s0.raceLaps}` : ""}
                    </span>
                  </div>
                  <div className="f1-font text-3xl font-black italic leading-none">{fmtTime(curLapT)}</div>
                  <div className="f1-font mt-1 flex gap-3 text-[10px] uppercase tracking-wide text-white/50">
                    <span>Últ <b className="text-white/90">{fmtTime(lastLap)}</b></span>
                    <span>Melhor <b className="text-purple-300">{fmtTime(bestLap)}</b></span>
                  </div>
                </div>
                {myPos !== null && (
                  <div className="f1-panel f1-font px-3 py-1 text-lg font-black italic">
                    <span className="text-amber-300">P{myPos}</span>
                    <span className="text-white/40"> / {mode === "bots" ? 1 + s0.bots.length : players.length}</span>
                  </div>
                )}
                <div className="f1-panel f1-font px-3 py-0.5 text-sm">{"❤️".repeat(Math.max(0, s0.lives)) || "💀"}</div>
              </div>

              <div className="absolute bottom-3 left-3">
                <div className="f1-panel flex items-end gap-3 px-3 py-2">
                  <div>
                    <div className="f1-font flex items-baseline gap-1">
                      <span className="text-5xl font-black italic leading-none">{kmh}</span>
                      <span className="text-[10px] font-bold tracking-widest text-white/40">KM/H</span>
                    </div>
                    <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-red-500"
                        style={{ width: `${Math.round(rpm * 100)}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full bg-sky-400" style={{ width: `${Math.round(s0.nitro)}%` }} />
                      </div>
                      <span
                        className={`f1-font text-[10px] font-black tracking-widest ${
                          s0.nitroActive > 0
                            ? "animate-pulse text-amber-300"
                            : s0.nitro >= NITRO_COST
                              ? "text-emerald-300"
                              : "text-white/30"
                        }`}
                      >
                        {s0.nitroActive > 0 ? "NITRO!" : s0.nitro >= NITRO_COST ? "NITRO PRONTO" : "NITRO"}
                      </span>
                    </div>
                  </div>
                  <div className="f1-panel flex h-14 w-14 flex-col items-center justify-center">
                    <span className="f1-font text-3xl font-black italic leading-none text-amber-300">{gear}</span>
                    <span className="text-[9px] tracking-widest text-white/40">MARCHA</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {crashAt > 0 && (
            <div key={crashAt} className="pointer-events-none absolute inset-0 animate-[flash_0.45s_ease-out_forwards] bg-red-500/40" />
          )}

          {status === "title" && (
            <div className="f1-carbon absolute inset-0 flex flex-col items-center justify-center gap-7">
              <div className="flex items-center gap-4">
                <div className="f1-redbar h-16 w-2" />
                <div>
                  <h1 className="f1-title text-4xl leading-none md:text-6xl">
                    Leo <span className="text-amber-300">Formula Racing</span>
                  </h1>
                  <p className="mt-3 text-[10px] uppercase tracking-[0.4em] text-white/40">
                    10 circuitos · 10 pilotos · multiplayer
                  </p>
                </div>
              </div>
              <Button size="lg" onClick={() => setStatus("menu")}>▶ ENTRAR</Button>
              <p className="animate-pulse text-[11px] uppercase tracking-[0.3em] text-white/40">
                ou pressione espaço · F = tela cheia
              </p>
            </div>
          )}

          {status === "menu" && (
            <div className="f1-carbon absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto p-4">
              <div className="flex items-center gap-3">
                <div className="f1-redbar h-10 w-1.5" />
                <div>
                  <h2 className="f1-title text-3xl leading-none">Leo Formula Racing</h2>
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/40">Selecione piloto · circuito · dificuldade</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant={mode === "solo" ? "default" : "outline"} size="sm" onClick={() => setMode("solo")}>🎮 Solo</Button>
                <Button variant={mode === "bots" ? "default" : "outline"} size="sm" onClick={() => setMode("bots")}>🤖 Corrida</Button>
                <Button variant={mode === "multi" ? "default" : "outline"} size="sm" onClick={() => setMode("multi")}>🌐 Multiplayer</Button>
              </div>
              <div className="flex gap-2">
                {DIFFICULTIES.map((d) => (
                  <Button
                    key={d.id}
                    variant={d.id === difficulty ? "default" : "outline"}
                    size="sm"
                    onClick={() => setDifficulty(d.id)}
                  >
                    {d.label}
                  </Button>
                ))}
              </div>
              <p className="f1-title text-xs text-red-400">▸ Pilotos</p>
              <div className="grid max-h-40 w-full max-w-md grid-cols-2 gap-2 overflow-y-auto px-1 sm:grid-cols-3">
                {DRIVERS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDriverId(d.id)}
                    className={`flex flex-col gap-1.5 rounded-xl border p-2.5 text-left transition-all ${
                      d.id === driverId
                        ? "border-red-500/70 bg-red-500/15 ring-2 ring-red-500/50"
                        : "border-white/10 bg-black/30 hover:border-white/30 hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30" style={{ backgroundColor: d.color }} />
                      <span className="truncate text-xs font-bold text-white">{d.name}</span>
                    </div>
                    <span className="truncate text-[10px] text-white/50">{d.team}</span>
                    <StatBar label="Vel" value={d.speed} />
                    <StatBar label="Ctrl" value={d.handling} />
                  </button>
                ))}
              </div>
              <p className="f1-title text-xs text-red-400">▸ Circuitos</p>
              <div className="grid max-h-36 w-full max-w-md grid-cols-2 gap-2 overflow-y-auto px-1 sm:grid-cols-3">
                {TRACKS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTrackId(t.id);
                      setNight(t.night);
                      setRain(false);
                    }}
                    className={`flex flex-col gap-0.5 rounded-xl border p-2.5 text-left transition-all ${
                      t.id === trackId
                        ? "border-red-500/70 bg-red-500/15 ring-2 ring-red-500/50"
                        : "border-white/10 bg-black/30 hover:border-white/30 hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{t.flag}</span>
                      <span className="truncate text-xs font-bold text-white">{t.country}</span>
                    </div>
                    <span className="truncate text-[10px] text-white/50">{t.name}</span>
                    <span className="text-[10px] text-amber-200">{curveStars(t)}</span>
                    {t.night && <span className="text-[9px] uppercase tracking-wide text-indigo-300">🌙 Noturna</span>}
                  </button>
                ))}
              </div>
              {mode === "multi" && (
                <div className="flex w-full max-w-md flex-col gap-2 rounded-xl border border-white/10 bg-black/40 p-3">
                  <div className="flex gap-2">
                    <input
                      className="h-8 min-w-0 flex-1 rounded-md border border-white/20 bg-black/40 px-2 text-xs text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/40"
                      value={serverUrl}
                      onChange={(e) => setServerUrl(e.target.value)}
                      placeholder="wss://servidor"
                    />
                    <input
                      className="h-8 w-24 rounded-md border border-white/20 bg-black/40 px-2 text-xs uppercase text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/40"
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value)}
                      placeholder="Sala"
                    />
                  </div>
                  <input
                    className="h-8 w-full rounded-md border border-white/20 bg-black/40 px-2 text-xs text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/40"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Seu nome"
                  />
                  {netStatus === "lobby" ? (
                    <>
                      <div className="text-center text-xs text-white/70">
                        👥 {players.map((p) => `${p.name}${p.host ? " 👑" : ""}`).join(" · ")}
                      </div>
                      {netRef.current.host ? (
                        <Button size="sm" onClick={start}>🏁 Largar a corrida</Button>
                      ) : (
                        <div className="text-center text-xs text-white/50">Aguardando o anfitrião largar…</div>
                      )}
                      <div className="flex flex-wrap justify-center gap-1">
                        {["Boa sorte!", "Vamos! 🏁", "Boa corrida!", "😂😂"].map((msg) => (
                          <Button key={msg} size="sm" variant="outline" className="h-7 px-2 text-[10px]" onClick={() => netRef.current.sendChat(msg)}>
                            {msg}
                          </Button>
                        ))}
                      </div>
                      {chatMsgs.length > 0 && (
                        <div className="max-h-16 overflow-y-auto rounded-md bg-black/30 p-1.5 text-[11px] text-white/70">
                          {chatMsgs.map((c, i) => (
                            <div key={i}><span className="font-bold text-white/90">{c.name}:</span> {c.text}</div>
                          ))}
                        </div>
                      )}
                      {top.length > 0 && (
                        <div className="rounded-md bg-black/30 p-1.5 text-[11px]">
                          <div className="mb-1 font-bold text-amber-200">🏆 Top global</div>
                          {top.slice(0, 5).map((s, i) => (
                            <div key={i} className="flex justify-between text-white/70">
                              <span>{["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`} {s.name}</span>
                              <span>{s.score}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <Button size="sm" variant="outline" onClick={disconnectNet}>Desconectar</Button>
                    </>
                  ) : (
                    <Button size="sm" onClick={connectNet}>
                      {netStatus === "connecting" ? "Conectando…" : netStatus === "error" ? "Tentar de novo" : "Conectar"}
                    </Button>
                  )}
                </div>
              )}
              {mode !== "multi" && (
                <>
                  {mode === "bots" && (
                    <p className="text-xs text-white/50">Corrida de {RACE_LAPS} voltas contra 5 pilotos · sem tráfego · chegue em 1º! 🏁</p>
                  )}
                  <Button size="lg" onClick={start}>LARGAR ▶</Button>
                </>
              )}
            </div>
          )}

          {status === "paused" && (
            <div className="f1-carbon absolute inset-0 flex flex-col items-center justify-center gap-4 p-4">
              <div className="f1-redbar h-1.5 w-24" />
              <h2 className="f1-title text-4xl">Pausa ⏸</h2>
              <p className="max-w-xs text-center text-sm text-white/60">
                A corrida está parada. Retome quando estiver pronto — ou encerre e volte para a tela principal.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button size="lg" onClick={resume}>▶ Retomar</Button>
                <Button size="lg" variant="outline" onClick={quitToTitle}>🚪 Sair</Button>
              </div>
              <span className="f1-font text-[10px] uppercase tracking-widest text-white/40">
                P retoma a corrida
              </span>
            </div>
          )}

          {status === "countdown" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/70 backdrop-blur-sm sm:flex-row sm:gap-12 sm:px-10">
              <div className="flex flex-col items-center gap-4">
                <div className="f1-panel flex gap-2 px-4 py-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className={`h-10 w-10 rounded-full border-2 border-white/20 ${
                        5 - count >= i ? "bg-red-500 shadow-[0_0_24px_#e10600]" : "bg-white/5"
                      }`}
                    />
                  ))}
                </div>
                <h2 className="f1-title text-5xl tracking-widest">
                  {count > 0 ? count : <span className="animate-[lightsout_0.4s_ease-out] text-emerald-400">LIGHTS OUT! 🏁</span>}
                </h2>
              </div>
              {quali && (
                <div className="f1-panel w-48 px-3 py-2">
                  <div className="f1-title mb-1 text-[10px] text-red-400">▸ Grid de largada</div>
                  {quali.map((r, i) => (
                    <div key={r.driverId} className={`f1-font flex justify-between text-xs ${r.you ? "font-black text-amber-300" : "text-white/70"}`}>
                      <span>
                        <b>P{i + 1}</b>{" "}
                        <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: r.color }} />
                        {r.name}{r.you ? " ★" : ""}
                      </span>
                      <span>{fmtTime(r.time)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {status === "over" && (
            <div className="f1-carbon absolute inset-0 flex flex-col items-center justify-center gap-4 overflow-y-auto p-4">
              <h2 className="f1-title text-3xl">Fim de corrida 💥</h2>
              <div className="f1-panel px-8 py-3 text-center">
                <div className="f1-font text-[10px] uppercase tracking-widest text-white/40">Pontuação</div>
                <div className="f1-font text-4xl font-black italic text-amber-300">{score}</div>
              </div>
              <p className="text-sm text-white/70">Última volta: {fmtTime(lastLap)} · Melhor volta: {fmtTime(bestLap)}</p>
              {myPlace !== null && <Badge className="bg-sky-500/20 text-sky-200">🏁 {myPlace}º lugar de {players.length}</Badge>}
              {score >= records.best && score > 0 && <Badge className="bg-amber-500/20 text-amber-200">🏆 Novo recorde!</Badge>}
              {score >= trackBest && score > 0 && records.best > trackBest && (
                <Badge className="bg-emerald-500/20 text-emerald-200">{track.flag} Recorde da pista!</Badge>
              )}
              {mode === "bots" && raceResults && (
                <>
                  <p className="f1-title text-lg">
                    Você terminou: <span className="text-amber-300">P{raceResults.find((r) => r.you)?.pos ?? "—"}</span>
                    {!raceResults.find((r) => r.you)?.finished && " (DNF)"}
                  </p>
                  <div className="w-full max-w-xs rounded-xl border border-white/10 bg-black/40 p-3 text-sm">
                    <div className="f1-title mb-1 text-xs text-red-400">▸ Classificação final</div>
                    {raceResults.map((r) => (
                      <div key={r.name} className={`f1-font flex justify-between ${r.you ? "font-black text-amber-300" : "text-white/70"}`}>
                        <span>
                          <b>P{r.pos}</b>{" "}
                          <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: r.color }} />
                          {r.name}{r.you ? " (você)" : ""}
                        </span>
                        <span>{r.finished ? "🏁" : "DNF"}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {mode === "multi" && (
                <div className="w-full max-w-xs rounded-xl border border-white/10 bg-black/40 p-3 text-sm">
                  <div className="f1-title mb-1 text-xs text-red-400">▸ Classificação</div>
                  {standings.map((p, i) => (
                    <div key={p.id} className="f1-font flex justify-between text-white/70">
                      <span><b className="text-white/90">P{i + 1}</b> {p.name}{p.crashed ? " 💥" : ""}</span>
                      <span>{p.dist} m</span>
                    </div>
                  ))}
                </div>
              )}
              <Button size="lg" onClick={mode === "multi" ? () => setStatus("menu") : start}>
                {mode === "multi" ? "Voltar ao lobby" : "Correr de novo"}
              </Button>
            </div>
          )}
        </div>

        <div className="flex w-full gap-2 md:hidden">
          <Button className="flex-1 py-6 text-2xl" variant="outline" onPointerDown={() => move(-1)}>◀</Button>
          <Button className="flex-1 py-6 text-2xl" variant="outline" onPointerDown={activateNitro}>⚡</Button>
          <Button className="flex-1 py-6 text-2xl" variant="outline" onPointerDown={() => move(1)}>▶</Button>
        </div>
      </div>
    </div>
  );
}
