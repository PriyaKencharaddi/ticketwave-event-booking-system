import { useEffect, useRef, useState } from 'react';
import { ApiEvent } from '../api/client';

export interface TierConfig {
  key: 'VIP' | 'MID' | 'GEN';
  name: string;
  sub: string;
  multiplier: number;
  colorTop: string;
  colorSide: string;
  colorHover: string;
}

export const ARENA_TIERS: Record<'VIP' | 'MID' | 'GEN', TierConfig> = {
  VIP: {
    key: 'VIP',
    name: 'VIP Zone A',
    sub: 'Front Orchestra',
    multiplier: 1.5,
    colorTop: '#e89984',
    colorSide: '#cb7b66',
    colorHover: '#da836c',
  },
  MID: {
    key: 'MID',
    name: 'Section B1',
    sub: 'Center Arena',
    multiplier: 1.0,
    colorTop: '#9fc2b1',
    colorSide: '#7ea391',
    colorHover: '#84ad99',
  },
  GEN: {
    key: 'GEN',
    name: 'General Admission',
    sub: 'Upper Bowl',
    multiplier: 0.75,
    colorTop: '#a4bfd4',
    colorSide: '#83a1b8',
    colorHover: '#89a9c2',
  },
};

export interface SeatBlock {
  id: string;
  row: string;
  tier: TierConfig;
  x: number;
  y: number;
  z: number;
  screenX: number;
  screenY: number;
  screenSize: number;
  depth: number;
  occupied: boolean;
}

export function buildArenaSeats(): SeatBlock[] {
  const seats: SeatBlock[] = [];
  const rows = [
    { letter: 'A', r: 122, count: 16, y: 12, tier: ARENA_TIERS.VIP },
    { letter: 'B', r: 148, count: 20, y: 24, tier: ARENA_TIERS.VIP },
    { letter: 'C', r: 176, count: 24, y: 38, tier: ARENA_TIERS.MID },
    { letter: 'D', r: 204, count: 28, y: 52, tier: ARENA_TIERS.MID },
    { letter: 'E', r: 234, count: 32, y: 68, tier: ARENA_TIERS.GEN },
    { letter: 'F', r: 262, count: 36, y: 84, tier: ARENA_TIERS.GEN },
  ];
  rows.forEach((cfg) => {
    const aStart = Math.PI * 0.16;
    const aEnd = Math.PI * 0.84;
    for (let i = 0; i < cfg.count; i++) {
      const ang = aStart + (i / (cfg.count - 1)) * (aEnd - aStart);
      seats.push({
        id: `${cfg.letter}-${i + 1}`,
        row: cfg.letter,
        tier: cfg.tier,
        x: Math.cos(ang) * cfg.r,
        y: cfg.y,
        z: Math.sin(ang) * cfg.r - 68,
        screenX: 0,
        screenY: 0,
        screenSize: 12,
        depth: 0,
        occupied: false,
      });
    }
  });
  return seats;
}

interface Props {
  events: ApiEvent[];
  selectedEvent: ApiEvent;
  onSelectEvent: (ev: ApiEvent) => void;
  selectedTierKey: 'VIP' | 'MID' | 'GEN';
  onSelectTier: (tier: 'VIP' | 'MID' | 'GEN') => void;
  selectedSeats: string[];
  onToggleSeat: (seat: SeatBlock) => void;
  formatINR: (val: number) => string;
}

export default function Venue3DCanvas({
  events,
  selectedEvent,
  onSelectEvent,
  selectedTierKey,
  onSelectTier,
  selectedSeats,
  onToggleSeat,
  formatINR,
}: Props) {
  const shellRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const seatsRef = useRef<SeatBlock[]>(buildArenaSeats());
  const hoveredRef = useRef<SeatBlock | null>(null);
  const [camPreset, setCamPreset] = useState<'aerial' | 'stage' | 'vip'>('aerial');
  const [tooltip, setTooltip] = useState<{ x: number; y: number; seat: SeatBlock } | null>(null);

  const camRef = useRef({
    yaw: 0.44,
    targetYaw: 0.44,
    pitch: 0.64,
    targetPitch: 0.64,
    zoom: 1.0,
    targetZoom: 1.0,
    dragging: false,
    dragMoved: 0,
    lastX: 0,
    lastY: 0,
  });

  const latestProps = useRef({ selectedEvent, selectedTierKey, selectedSeats });
  latestProps.current = { selectedEvent, selectedTierKey, selectedSeats };

  const applyCameraPreset = (preset: 'aerial' | 'stage' | 'vip') => {
    setCamPreset(preset);
    if (preset === 'aerial') {
      camRef.current.targetYaw = 0.44;
      camRef.current.targetPitch = 0.64;
      camRef.current.targetZoom = 1.0;
    } else if (preset === 'stage') {
      camRef.current.targetYaw = 0.0;
      camRef.current.targetPitch = 0.34;
      camRef.current.targetZoom = 1.24;
    } else {
      camRef.current.targetYaw = -0.44;
      camRef.current.targetPitch = 0.5;
      camRef.current.targetZoom = 1.32;
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const shell = shellRef.current;
    if (!canvas || !shell) return;
    const ctx = canvas.getContext('2d')!;

    const resize = () => {
      const rect = shell.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const project3D = (x: number, y: number, z: number, cx: number, cy: number, sc: number) => {
      const cam = camRef.current;
      const cyaw = Math.cos(cam.yaw);
      const syaw = Math.sin(cam.yaw);
      const rx = x * cyaw - z * syaw;
      const rz = x * syaw + z * cyaw;

      const cp = Math.cos(cam.pitch);
      const sp = Math.sin(cam.pitch);
      const ry = y * cp - rz * sp;
      const fz = y * sp + rz * cp;

      const fov = 780;
      const p = fov / (fov + fz + 340);
      return { x: cx + rx * p * sc, y: cy - ry * p * sc + 38, scale: p * sc, depth: fz };
    };

    const drawSeat = (seat: SeatBlock, isSelected: boolean, isHovered: boolean, isTierActive: boolean) => {
      const w = seat.screenSize * (isSelected ? 1.22 : isHovered ? 1.14 : 1.04);
      const h = w * 0.72;
      const blockHeight = isSelected ? 12 : isTierActive ? 9 : 7.5;
      let topColor = seat.tier.colorTop;
      let sideColor = seat.tier.colorSide;

      if (seat.occupied) {
        topColor = '#dcd9d1';
        sideColor = '#c2bfb6';
      } else if (isSelected) {
        topColor = '#243b31';
        sideColor = '#16261f';
      } else if (isHovered) {
        topColor = seat.tier.colorHover;
      }

      ctx.save();
      ctx.translate(seat.screenX, seat.screenY);
      ctx.fillStyle = 'rgba(26, 33, 30, 0.12)';
      ctx.beginPath();
      ctx.roundRect(-w * 0.52, -h * 0.42 + 3, w * 1.04, h * 0.9, 3);
      ctx.fill();

      ctx.fillStyle = sideColor;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5 - blockHeight + 4, w, h, 3);
      ctx.fill();

      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5 - blockHeight, w, h, 3);
      ctx.fill();

      if (isSelected) {
        ctx.strokeStyle = '#e89984';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (isTierActive && !seat.occupied) {
        ctx.strokeStyle = 'rgba(36, 59, 49, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    };

    const render = (ms: number) => {
      const t = ms * 0.001;
      const rect = shell.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const cam = camRef.current;

      cam.yaw += (cam.targetYaw - cam.yaw) * 0.08;
      cam.pitch += (cam.targetPitch - cam.pitch) * 0.08;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.08;
      if (!cam.dragging) cam.yaw += Math.sin(t * 0.35) * 0.00045;

      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.53;
      const sc = (Math.min(w, h) / 620) * cam.zoom;
      const { selectedEvent: evt, selectedTierKey: tierKey, selectedSeats: selSeats } = latestProps.current;

      const stageTint =
        evt.category === 'Concert' ? '#c9a693' : evt.category === 'Conference' ? '#95b2c7' : '#8cb3a0';

      ctx.save();
      ctx.strokeStyle = 'rgba(140, 149, 144, 0.16)';
      ctx.lineWidth = 1;
      [145, 215, 290].forEach((rad) => {
        ctx.beginPath();
        for (let i = 0; i <= 56; i++) {
          const a = (i / 56) * Math.PI * 2;
          const p = project3D(Math.cos(a) * rad, -6, Math.sin(a) * rad - 42, cx, cy, sc);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      });
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const p = project3D(Math.cos(a) * 288, -2, Math.sin(a) * 288 - 44, cx, cy, sc);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fill();
      ctx.strokeStyle = '#dfd9ce';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const deckPts = [
        project3D(-115, 14, -196, cx, cy, sc),
        project3D(115, 14, -196, cx, cy, sc),
        project3D(124, 14, -118, cx, cy, sc),
        project3D(-124, 14, -118, cx, cy, sc),
      ];
      ctx.save();
      ctx.beginPath();
      deckPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.closePath();
      ctx.fillStyle = '#e7d6cb';
      ctx.fill();
      ctx.strokeStyle = '#8b9490';
      ctx.lineWidth = 2;
      ctx.stroke();

      const bL = project3D(-96, 14, -192, cx, cy, sc);
      const bR = project3D(96, 14, -192, cx, cy, sc);
      const tR = project3D(96, 86, -192, cx, cy, sc);
      const tL = project3D(-96, 86, -192, cx, cy, sc);
      ctx.beginPath();
      ctx.moveTo(bL.x, bL.y);
      ctx.lineTo(bR.x, bR.y);
      ctx.lineTo(tR.x, tR.y);
      ctx.lineTo(tL.x, tL.y);
      ctx.closePath();
      const grad = ctx.createLinearGradient(tL.x, tL.y, bR.x, bR.y);
      grad.addColorStop(0, stageTint);
      grad.addColorStop(1, '#9c7c6b');
      ctx.fillStyle = grad;
      ctx.fill();

      [-56, -18, 18, 56].forEach((bx, idx) => {
        const origin = project3D(bx, 80, -186, cx, cy, sc);
        const sway = Math.sin(t * 1.1 + idx * 1.3) * 24;
        const leftFloor = project3D(bx - 36 + sway, 14, -124, cx, cy, sc);
        const rightFloor = project3D(bx + 36 + sway, 14, -124, cx, cy, sc);
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(leftFloor.x, leftFloor.y);
        ctx.lineTo(rightFloor.x, rightFloor.y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 250, 240, 0.24)';
        ctx.fill();
      });
      ctx.restore();

      const totalSeats = evt.totalSeats || 240;
      const availRatio = evt.seatsAvailable / totalSeats;
      const occupiedThreshold = Math.round(seatsRef.current.length * (1 - availRatio));

      seatsRef.current.forEach((s, idx) => {
        const hash = (idx * 37 + 13) % seatsRef.current.length;
        s.occupied = evt.seatsAvailable === 0 ? true : hash < occupiedThreshold;
        const p = project3D(s.x, s.y, s.z, cx, cy, sc);
        s.screenX = p.x;
        s.screenY = p.y;
        s.screenSize = Math.max(7, 13.5 * p.scale);
        s.depth = p.depth;
      });

      [...seatsRef.current]
        .sort((a, b) => b.depth - a.depth)
        .forEach((s) => {
          drawSeat(
            s,
            selSeats.includes(s.id),
            hoveredRef.current?.id === s.id,
            s.tier.key === tierKey
          );
        });

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    camRef.current.dragging = true;
    camRef.current.dragMoved = 0;
    camRef.current.lastX = e.clientX;
    camRef.current.lastY = e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const cam = camRef.current;
    if (cam.dragging) {
      const dx = e.clientX - cam.lastX;
      const dy = e.clientY - cam.lastY;
      cam.dragMoved += Math.hypot(dx, dy);
      cam.targetYaw -= dx * 0.0065;
      cam.targetPitch = Math.max(0.24, Math.min(1.12, cam.targetPitch + dy * 0.005));
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      setTooltip(null);
      return;
    }

    if ((e.target as HTMLElement).closest('button') || !shellRef.current) {
      hoveredRef.current = null;
      setTooltip(null);
      return;
    }

    const rect = shellRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let closest: SeatBlock | null = null;
    let minDist = 16;
    for (const s of seatsRef.current) {
      const d = Math.hypot(mx - s.screenX, my - (s.screenY - 6));
      if (d < minDist) {
        minDist = d;
        closest = s;
      }
    }
    hoveredRef.current = closest;
    setTooltip(closest ? { x: e.clientX, y: e.clientY, seat: closest } : null);
  };

  const handlePointerUp = () => {
    const wasClick = camRef.current.dragging && camRef.current.dragMoved < 6;
    camRef.current.dragging = false;
    if (wasClick && hoveredRef.current) {
      onToggleSeat(hoveredRef.current);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    camRef.current.targetZoom = Math.max(
      0.72,
      Math.min(1.5, camRef.current.targetZoom + (e.deltaY > 0 ? -0.06 : 0.06))
    );
  };

  const vipPrice = Math.round(selectedEvent.ticketPrice * ARENA_TIERS.VIP.multiplier);
  const midPrice = Math.round(selectedEvent.ticketPrice * ARENA_TIERS.MID.multiplier);
  const genPrice = Math.round(selectedEvent.ticketPrice * ARENA_TIERS.GEN.multiplier);

  return (
    <div className="stage-column">
      {tooltip && (
        <div id="seatTooltip" style={{ left: tooltip.x, top: tooltip.y }}>
          <div>
            Seat {tooltip.seat.id} &bull; {tooltip.seat.tier.name}
          </div>
          <div style={{ color: tooltip.seat.occupied ? '#f2c3b6' : '#bfd3c8', fontSize: 11 }}>
            {tooltip.seat.occupied
              ? 'Reserved'
              : `${formatINR(Math.round(selectedEvent.ticketPrice * tooltip.seat.tier.multiplier))} • Click to select`}
          </div>
        </div>
      )}

      <div
        ref={shellRef}
        className="canvas-shell"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
      >
        <canvas ref={canvasRef} id="venueCanvas" />

        {/* Top-Left Event Switcher Pills */}
        <div className="event-switcher-overlay">
          {events.map((ev) => (
            <button
              key={ev.id}
              type="button"
              className={`evt-pill-btn ${ev.id === selectedEvent.id ? 'active' : ''}`}
              onClick={() => onSelectEvent(ev)}
            >
              {ev.name.split(':')[0]}
            </button>
          ))}
        </div>

        {/* Floating Top-Right Tier Legend Card */}
        <div className="tier-legend-float">
          <button
            type="button"
            className={`legend-item ${selectedTierKey === 'VIP' ? 'active' : ''}`}
            onClick={() => onSelectTier('VIP')}
          >
            <span className="legend-left">
              <span className="tier-dot" style={{ background: '#e89984' }} />
              VIP Zone A
            </span>
            <span className="mono">{formatINR(vipPrice)}</span>
          </button>

          <button
            type="button"
            className={`legend-item ${selectedTierKey === 'MID' ? 'active' : ''}`}
            onClick={() => onSelectTier('MID')}
          >
            <span className="legend-left">
              <span className="tier-dot" style={{ background: '#6c9c86' }} />
              Section B1
            </span>
            <span className="mono">{formatINR(midPrice)}</span>
          </button>

          <button
            type="button"
            className={`legend-item ${selectedTierKey === 'GEN' ? 'active' : ''}`}
            onClick={() => onSelectTier('GEN')}
          >
            <span className="legend-left">
              <span className="tier-dot" style={{ background: '#9db8cc' }} />
              General Admission
            </span>
            <span className="mono">{formatINR(genPrice)}</span>
          </button>
        </div>

        {/* Floating Bottom-Center Camera Preset Pills */}
        <div className="camera-dock">
          <button
            type="button"
            className={`cam-btn ${camPreset === 'aerial' ? 'active' : ''}`}
            onClick={() => applyCameraPreset('aerial')}
          >
            <span>&#9678;</span> Aerial View
          </button>
          <button
            type="button"
            className={`cam-btn ${camPreset === 'stage' ? 'active' : ''}`}
            onClick={() => applyCameraPreset('stage')}
          >
            <span>&#9673;</span> Stage Front
          </button>
          <button
            type="button"
            className={`cam-btn ${camPreset === 'vip' ? 'active' : ''}`}
            onClick={() => applyCameraPreset('vip')}
          >
            <span>&#9783;</span> VIP Tier
          </button>
        </div>
      </div>

      <div className="canvas-footer-strip">
        <div className="helper-hints">
          <span>&bull; Drag to orbit 360&deg;</span>
          <span>&bull; Scroll to zoom</span>
          <span>&bull; Click any 3D seat block to select</span>
        </div>
        <div className="mini-presets">
          <button
            type="button"
            className={`mini-preset-btn ${camPreset === 'aerial' ? 'active' : ''}`}
            onClick={() => applyCameraPreset('aerial')}
          >
            Aerial View
          </button>
          <button
            type="button"
            className={`mini-preset-btn ${camPreset === 'stage' ? 'active' : ''}`}
            onClick={() => applyCameraPreset('stage')}
          >
            Stage Front
          </button>
          <button
            type="button"
            className={`mini-preset-btn ${camPreset === 'vip' ? 'active' : ''}`}
            onClick={() => applyCameraPreset('vip')}
          >
            VIP Tier
          </button>
        </div>
      </div>
    </div>
  );
}
