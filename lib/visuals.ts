import { createCanvas } from "@napi-rs/canvas";
import type { SKRSContext2D } from "@napi-rs/canvas";

// ── Palette ───────────────────────────────────────────────────────────────────
const DARK = "#1e293b";
const BLACK = "#000000";
const SHADE = "#fb923c";
const ACCENT = "#3b82f6";
const GRID = "#cbd5e1";
const BG = "#ffffff";

type Fill = "solid" | "empty" | "shaded" | "striped" | "dotted";

// ── Shape primitives ──────────────────────────────────────────────────────────

function polygon(ctx: SKRSContext2D, sides: number, r: number) {
  for (let i = 0; i < sides; i++) {
    const a = (i * 2 * Math.PI) / sides - Math.PI / 2;
    i === 0 ? ctx.moveTo(r * Math.cos(a), r * Math.sin(a))
             : ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  ctx.closePath();
}

function star(ctx: SKRSContext2D, r: number) {
  const inner = r * 0.4;
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : inner;
    i === 0 ? ctx.moveTo(rad * Math.cos(a), rad * Math.sin(a))
             : ctx.lineTo(rad * Math.cos(a), rad * Math.sin(a));
  }
  ctx.closePath();
}

function applyFill(ctx: SKRSContext2D, fill: Fill, r: number) {
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = DARK;
  if (fill === "solid") {
    ctx.fillStyle = DARK; ctx.fill(); ctx.stroke();
  } else if (fill === "empty") {
    ctx.fillStyle = BG; ctx.fill(); ctx.stroke();
  } else if (fill === "shaded") {
    ctx.fillStyle = SHADE; ctx.fill(); ctx.stroke();
  } else if (fill === "striped") {
    ctx.fillStyle = BG; ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = DARK; ctx.lineWidth = 1.5;
    for (let x = -r * 2; x < r * 2; x += 8) {
      ctx.beginPath(); ctx.moveTo(x, -r * 2); ctx.lineTo(x, r * 2); ctx.stroke();
    }
    ctx.restore();
  } else if (fill === "dotted") {
    ctx.fillStyle = BG; ctx.fill(); ctx.stroke();
    ctx.fillStyle = DARK;
    for (const [dx, dy] of [[-r*0.3,-r*0.3],[r*0.3,-r*0.3],[0,r*0.15],[-r*0.3,r*0.3],[r*0.3,r*0.3]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r * 0.1, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawShape(
  ctx: SKRSContext2D, shape: string, cx: number, cy: number,
  size: number, fill: Fill = "solid", rotation = 0
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (rotation) ctx.rotate((rotation * Math.PI) / 180);
  const r = size * 0.42;
  ctx.beginPath();
  switch (shape.toLowerCase()) {
    case "circle":   ctx.arc(0, 0, r, 0, Math.PI * 2); break;
    case "square":   ctx.rect(-r, -r, r * 2, r * 2); break;
    case "triangle": ctx.moveTo(0, -r); ctx.lineTo(r*0.87, r*0.5); ctx.lineTo(-r*0.87, r*0.5); ctx.closePath(); break;
    case "diamond":  ctx.moveTo(0,-r); ctx.lineTo(r*0.7,0); ctx.lineTo(0,r); ctx.lineTo(-r*0.7,0); ctx.closePath(); break;
    case "pentagon": polygon(ctx, 5, r); break;
    case "hexagon":  polygon(ctx, 6, r); break;
    case "star":     star(ctx, r); break;
    case "cross":
      ctx.rect(-r, -r*0.3, r*2, r*0.6);
      ctx.rect(-r*0.3, -r, r*0.6, r*2);
      break;
    case "arrow":
      ctx.moveTo(-r,-r*0.28); ctx.lineTo(0,-r*0.28); ctx.lineTo(0,-r*0.6);
      ctx.lineTo(r,0); ctx.lineTo(0,r*0.6); ctx.lineTo(0,r*0.28); ctx.lineTo(-r,r*0.28);
      ctx.closePath(); break;
    default: ctx.arc(0, 0, r, 0, Math.PI * 2);
  }
  applyFill(ctx, fill, r);
  ctx.restore();
}

function bg(ctx: SKRSContext2D, w: number, h: number) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);
}

function txt(ctx: SKRSContext2D, t: string, x: number, y: number, size = 13, bold = false, color = DARK) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? "bold " : ""}${size}px sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(t, x, y);
}

// Parse shape spec: "circle", "circle:empty", "circle:solid:90"
function parseShapeSpec(raw: string): [string, Fill, number] {
  const parts = raw.split(":");
  return [parts[0] ?? "circle", (parts[1] as Fill) ?? "solid", parseInt(parts[2] ?? "0") || 0];
}

// ── 1. Pizza / Fractions ──────────────────────────────────────────────────────

function renderPizza(d: Record<string, unknown>): Buffer {
  const total = Number(d.total ?? 8), shaded = Number(d.shaded ?? 3);
  const W = 220, H = 220;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  const cx = W / 2, cy = H / 2, r = 88;
  const step = (2 * Math.PI) / total;

  for (let i = 0; i < total; i++) {
    const s = -Math.PI / 2 + i * step, e = s + step;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, s, e); ctx.closePath();
    ctx.fillStyle = i < shaded ? SHADE : BG; ctx.fill();
    ctx.strokeStyle = DARK; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = DARK; ctx.lineWidth = 2.5; ctx.stroke();
  return canvas.toBuffer("image/png");
}

// ── 2. Matrix completion ──────────────────────────────────────────────────────

function renderMatrix(d: Record<string, unknown>): Buffer {
  const grid = d.grid as string[][];
  if (!Array.isArray(grid) || !grid[0]) return renderFallback();
  const rows = grid.length, cols = grid[0].length;
  const CELL = 88, PAD = 12;
  const W = cols * CELL + PAD * 2, H = rows * CELL + PAD * 2;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  ctx.strokeStyle = GRID; ctx.lineWidth = 1.5;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath(); ctx.moveTo(PAD, PAD + r * CELL); ctx.lineTo(W - PAD, PAD + r * CELL); ctx.stroke();
  }
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath(); ctx.moveTo(PAD + c * CELL, PAD); ctx.lineTo(PAD + c * CELL, H - PAD); ctx.stroke();
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const raw = String(grid[r]?.[c] ?? "");
      const cx = PAD + c * CELL + CELL / 2, cy = PAD + r * CELL + CELL / 2;
      if (raw === "?") {
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(PAD + c * CELL + 1, PAD + r * CELL + 1, CELL - 2, CELL - 2);
        txt(ctx, "?", cx, cy, 30, true, "#64748b");
      } else {
        const [shape, fill, rot] = parseShapeSpec(raw);
        drawShape(ctx, shape, cx, cy, CELL * 0.78, fill, rot);
      }
    }
  }
  return canvas.toBuffer("image/png");
}

// ── 3. Figure series ──────────────────────────────────────────────────────────

function renderSeries(d: Record<string, unknown>): Buffer {
  const shapes = (d.shapes as string[]) ?? [];
  const n = shapes.length;
  const CELL = 80, PAD = 10;
  const W = n * CELL + PAD * 2, H = CELL + PAD * 2;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  shapes.forEach((raw, i) => {
    const cx = PAD + i * CELL + CELL / 2, cy = PAD + CELL / 2;
    if (raw === "?") {
      ctx.strokeStyle = "#94a3b8"; ctx.setLineDash([6, 4]); ctx.lineWidth = 2;
      ctx.strokeRect(PAD + i * CELL + 6, PAD + 6, CELL - 12, CELL - 12);
      ctx.setLineDash([]);
      txt(ctx, "?", cx, cy, 26, true, "#64748b");
    } else {
      const [shape, fill, rot] = parseShapeSpec(raw);
      drawShape(ctx, shape, cx, cy, CELL * 0.68, fill, rot);
    }
  });
  return canvas.toBuffer("image/png");
}

// ── 4. Mirror / Rotation (with options embedded) ──────────────────────────────

function renderMirror(d: Record<string, unknown>): Buffer {
  const shape = String(d.shape ?? "arrow");
  const optionTransforms = (d.option_transforms as string[]) ?? ["horizontal_mirror", "vertical_mirror", "rotation90", "rotation180"];
  const CELL = 100, PAD = 12, GAP = 16;
  const W = CELL * 5 + PAD * 2 + GAP * 4, H = CELL + PAD * 2 + 30;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  function drawTransformed(cx: number, cy: number, transform: string) {
    ctx.save(); ctx.translate(cx, cy);
    if (transform === "horizontal_mirror") ctx.scale(-1, 1);
    else if (transform === "vertical_mirror") ctx.scale(1, -1);
    else if (transform === "rotation90") ctx.rotate(Math.PI / 2);
    else if (transform === "rotation180") ctx.rotate(Math.PI);
    else if (transform === "rotation270") ctx.rotate(3 * Math.PI / 2);
    ctx.translate(-cx, -cy);
    drawShape(ctx, shape, cx, cy, CELL * 0.72, "solid");
    ctx.restore();
  }

  // Original
  const origX = PAD + CELL / 2;
  drawShape(ctx, shape, origX, PAD + CELL / 2 + 12, CELL * 0.72, "solid");
  txt(ctx, "Original", origX, PAD + 8, 11, false, "#64748b");

  // Separator
  ctx.strokeStyle = GRID; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(PAD + CELL + GAP / 2, PAD); ctx.lineTo(PAD + CELL + GAP / 2, H - PAD); ctx.stroke();
  ctx.setLineDash([]);

  // Options A–D
  const labels = ["A", "B", "C", "D"];
  optionTransforms.slice(0, 4).forEach((transform, i) => {
    const cx = PAD + CELL + GAP + i * (CELL + GAP) + CELL / 2;
    drawTransformed(cx, PAD + CELL / 2 + 12, transform);
    txt(ctx, labels[i], cx, PAD + 8, 12, true, ACCENT);
  });

  return canvas.toBuffer("image/png");
}

// ── 5. Count triangles ────────────────────────────────────────────────────────

function renderCountTriangles(d: Record<string, unknown>): Buffer {
  const subdivisions = Math.min(Number(d.subdivisions ?? 2), 3);
  const SIZE = 200, PAD = 22;
  const W = SIZE + PAD * 2, H = Math.round(SIZE * 0.866) + PAD * 2;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  ctx.strokeStyle = DARK; ctx.lineWidth = 2;

  function subdiv(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, depth: number) {
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.stroke();
    if (depth <= 0) return;
    const mab = [(ax+bx)/2, (ay+by)/2], mbc = [(bx+cx)/2, (by+cy)/2], mac = [(ax+cx)/2, (ay+cy)/2];
    subdiv(ax, ay, mab[0], mab[1], mac[0], mac[1], depth - 1);
    subdiv(mab[0], mab[1], bx, by, mbc[0], mbc[1], depth - 1);
    subdiv(mac[0], mac[1], mbc[0], mbc[1], cx, cy, depth - 1);
    ctx.beginPath(); ctx.moveTo(mab[0],mab[1]); ctx.lineTo(mbc[0],mbc[1]); ctx.lineTo(mac[0],mac[1]); ctx.closePath(); ctx.stroke();
  }

  subdiv(PAD, H - PAD, W - PAD, H - PAD, W / 2, PAD, subdivisions);
  return canvas.toBuffer("image/png");
}

// ── 6. 3D Block counting (isometric) ─────────────────────────────────────────

function renderBlocks(d: Record<string, unknown>): Buffer {
  const layout = (d.layout as number[][]) ?? [[2, 1], [1, 0]];
  const W = 280, H = 220;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  const TS = 28, OX = W / 2, OY = H * 0.72;
  const ix = (c: number, r: number) => OX + (c - r) * TS;
  const iy = (c: number, r: number, h: number) => OY + (c + r) * TS * 0.5 - h * TS * 0.9;

  const rows = layout.length, cols = layout[0]?.length ?? 0;
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      const h = layout[r]?.[c] ?? 0;
      for (let z = 0; z < h; z++) {
        const x = ix(c, r), y = iy(c, r, z);
        const dx = TS, dy = TS * 0.5, dh = TS * 0.88;

        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+dx,y+dy); ctx.lineTo(x,y+dy*2); ctx.lineTo(x-dx,y+dy); ctx.closePath();
        ctx.fillStyle = "#e2e8f0"; ctx.fill(); ctx.strokeStyle = DARK; ctx.lineWidth = 1.5; ctx.stroke();

        ctx.beginPath(); ctx.moveTo(x-dx,y+dy); ctx.lineTo(x,y+dy*2); ctx.lineTo(x,y+dy*2+dh); ctx.lineTo(x-dx,y+dy+dh); ctx.closePath();
        ctx.fillStyle = "#94a3b8"; ctx.fill(); ctx.stroke();

        ctx.beginPath(); ctx.moveTo(x+dx,y+dy); ctx.lineTo(x,y+dy*2); ctx.lineTo(x,y+dy*2+dh); ctx.lineTo(x+dx,y+dy+dh); ctx.closePath();
        ctx.fillStyle = "#64748b"; ctx.fill(); ctx.stroke();
      }
    }
  }
  return canvas.toBuffer("image/png");
}

// ── 7. Cube net (4 options) ───────────────────────────────────────────────────

function renderCubeNet(d: Record<string, unknown>): Buffer {
  // Show 4 cube net options (cross pattern), one is correct
  // Each net: { top, bottom, left, right, front, back } → color/pattern
  const nets = (d.nets as Record<string, string>[]) ?? [
    { top:"black", front:"shaded", right:"empty", left:"empty", back:"empty", bottom:"empty" },
    { top:"empty", front:"shaded", right:"black", left:"empty", back:"empty", bottom:"empty" },
    { top:"black", front:"empty", right:"shaded", left:"empty", back:"empty", bottom:"empty" },
    { top:"empty", front:"black", right:"empty", left:"shaded", back:"empty", bottom:"empty" },
  ];

  const FACE = 46, PAD = 16, LABEL_H = 20, NET_W = FACE * 4 + 4, NET_H = FACE * 3 + 4;
  const COL_W = NET_W + PAD, COL_H = NET_H + LABEL_H + PAD;
  const W = COL_W * 2 + PAD, H = COL_H * 2 + PAD;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  const faceColors: Record<string, string> = { black: DARK, shaded: SHADE, empty: BG, gray: "#94a3b8", white: BG };
  const labels = ["A", "B", "C", "D"];

  // Cross layout: top at (1,0), left-front-right-back at (0-3,1), bottom at (1,2)
  const positions: [string, number, number][] = [
    ["top",1,0],["left",0,1],["front",1,1],["right",2,1],["back",3,1],["bottom",1,2],
  ];

  nets.slice(0, 4).forEach((faces, ni) => {
    const col = ni % 2, row = Math.floor(ni / 2);
    const ox = PAD + col * COL_W, oy = PAD + row * COL_H;

    txt(ctx, labels[ni], ox + NET_W / 2, oy + 10, 13, true, ACCENT);

    for (const [name, fc, fr] of positions) {
      const fx = ox + fc * FACE + 2, fy = oy + LABEL_H + fr * FACE + 2;
      const style = faces[name] ?? "empty";

      ctx.fillStyle = faceColors[style] ?? BG;
      ctx.fillRect(fx, fy, FACE, FACE);
      ctx.strokeStyle = DARK; ctx.lineWidth = 1.5;
      ctx.strokeRect(fx, fy, FACE, FACE);

      if (style === "striped") {
        ctx.save(); ctx.rect(fx, fy, FACE, FACE); ctx.clip();
        ctx.strokeStyle = DARK; ctx.lineWidth = 1;
        for (let x = -FACE; x < FACE*2; x += 7) {
          ctx.beginPath(); ctx.moveTo(fx+x, fy); ctx.lineTo(fx+x+FACE, fy+FACE); ctx.stroke();
        }
        ctx.restore();
      }
    }
  });

  return canvas.toBuffer("image/png");
}

// ── 8. Bar chart ──────────────────────────────────────────────────────────────

function renderBarChart(d: Record<string, unknown>): Buffer {
  const labels = (d.labels as string[]) ?? [];
  const values = (d.values as number[]) ?? [];
  const title = String(d.title ?? "");
  const n = labels.length;
  if (n === 0) return renderFallback();

  const BAR_W = 48, GAP = 18, PAD_L = 44, PAD_B = 44, PAD_T = 36, PAD_R = 16;
  const CH = 170;
  const W = PAD_L + n * (BAR_W + GAP) + GAP + PAD_R;
  const H = CH + PAD_T + PAD_B;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  const max = Math.max(...values, 1) * 1.2;
  const bottom = H - PAD_B, top = PAD_T;
  const colors = [ACCENT, "#22c55e", SHADE, "#a855f7", "#06b6d4", "#f59e0b"];

  if (title) txt(ctx, title, W / 2, 14, 12, true);

  // Grid lines + Y labels
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const val = Math.round((max * i) / ticks);
    const y = bottom - (CH * i) / ticks;
    ctx.strokeStyle = GRID; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PAD_L, y); ctx.lineTo(W - PAD_R, y); ctx.stroke();
    ctx.fillStyle = "#64748b"; ctx.font = "11px sans-serif";
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.fillText(String(val), PAD_L - 6, y);
  }

  // Axes
  ctx.strokeStyle = DARK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(PAD_L, top); ctx.lineTo(PAD_L, bottom); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(PAD_L, bottom); ctx.lineTo(W - PAD_R, bottom); ctx.stroke();

  // Bars
  labels.forEach((lbl, i) => {
    const x = PAD_L + GAP + i * (BAR_W + GAP);
    const bh = (values[i] / max) * CH;
    const y = bottom - bh;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, y, BAR_W, bh);
    ctx.strokeStyle = DARK; ctx.lineWidth = 1;
    ctx.strokeRect(x, y, BAR_W, bh);
    txt(ctx, String(values[i]), x + BAR_W / 2, y - 10, 11, true);
    ctx.fillStyle = DARK; ctx.font = "11px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText(lbl.length > 6 ? lbl.slice(0, 5) + "…" : lbl, x + BAR_W / 2, bottom + 5);
  });

  return canvas.toBuffer("image/png");
}

// ── 9. Clock face ─────────────────────────────────────────────────────────────

function renderClock(d: Record<string, unknown>): Buffer {
  const hours = Number(d.hours ?? 3) % 12;
  const minutes = Number(d.minutes ?? 0);
  const W = 240, H = 240;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  const cx = W / 2, cy = H / 2, r = 100;

  // Face
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#fff"; ctx.fill();
  ctx.strokeStyle = DARK; ctx.lineWidth = 3; ctx.stroke();

  // Minute ticks (60 small)
  for (let m = 0; m < 60; m++) {
    const a = (m * 6 - 90) * Math.PI / 180;
    const isHour = m % 5 === 0;
    const len = isHour ? 12 : 5;
    ctx.beginPath();
    ctx.moveTo(cx + (r - 4) * Math.cos(a), cy + (r - 4) * Math.sin(a));
    ctx.lineTo(cx + (r - 4 - len) * Math.cos(a), cy + (r - 4 - len) * Math.sin(a));
    ctx.strokeStyle = isHour ? DARK : "#94a3b8";
    ctx.lineWidth = isHour ? 2 : 1;
    ctx.stroke();
  }

  // Hour numbers
  for (let i = 1; i <= 12; i++) {
    const a = (i * 30 - 90) * Math.PI / 180;
    const nx = cx + (r - 24) * Math.cos(a);
    const ny = cy + (r - 24) * Math.sin(a);
    txt(ctx, String(i), nx, ny, 13, true);
  }

  // Hour hand
  const ha = ((hours + minutes / 60) * 30 - 90) * Math.PI / 180;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.52 * Math.cos(ha), cy + r * 0.52 * Math.sin(ha));
  ctx.strokeStyle = DARK; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.stroke();

  // Minute hand
  const ma = (minutes * 6 - 90) * Math.PI / 180;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.74 * Math.cos(ma), cy + r * 0.74 * Math.sin(ma));
  ctx.strokeStyle = DARK; ctx.lineWidth = 3.5; ctx.lineCap = "round"; ctx.stroke();

  // Center
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = DARK; ctx.fill();

  return canvas.toBuffer("image/png");
}

// ── 10. Number line ───────────────────────────────────────────────────────────

function renderNumberLine(d: Record<string, unknown>): Buffer {
  const start = Number(d.start ?? 0);
  const end = Number(d.end ?? 10);
  const interval = Number(d.interval ?? 1);
  const missingAt = d.missing_at !== undefined ? Number(d.missing_at) : null;
  const highlight = (d.highlight as number[]) ?? [];

  const ticks = Math.round((end - start) / interval) + 1;
  const SPACING = Math.max(44, Math.min(64, Math.floor(480 / (ticks - 1))));
  const PAD = 44, TOP = 50, H = 110;
  const W = (ticks - 1) * SPACING + PAD * 2;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  const ly = TOP; // line y

  // Main line
  ctx.beginPath(); ctx.moveTo(PAD - 10, ly); ctx.lineTo(W - PAD + 10, ly);
  ctx.strokeStyle = DARK; ctx.lineWidth = 2.5; ctx.stroke();

  // Arrowheads
  for (const [dir, bx] of [[-1, PAD - 10], [1, W - PAD + 10]] as [number, number][]) {
    ctx.beginPath();
    ctx.moveTo(bx, ly);
    ctx.lineTo(bx - dir * 10, ly - 5);
    ctx.lineTo(bx - dir * 10, ly + 5);
    ctx.closePath(); ctx.fillStyle = DARK; ctx.fill();
  }

  // Ticks, labels, markers
  for (let i = 0; i < ticks; i++) {
    const val = +(start + i * interval).toFixed(4);
    const x = PAD + i * SPACING;
    const isMissing = missingAt !== null && Math.abs(val - missingAt) < interval * 0.01;
    const isHighlighted = highlight.some((h) => Math.abs(h - val) < interval * 0.01);

    // Tick
    ctx.beginPath(); ctx.moveTo(x, ly - 8); ctx.lineTo(x, ly + 8);
    ctx.strokeStyle = isMissing ? ACCENT : DARK; ctx.lineWidth = isMissing ? 2.5 : 1.8; ctx.stroke();

    // Highlighted dot
    if (isHighlighted) {
      ctx.beginPath(); ctx.arc(x, ly, 5, 0, Math.PI * 2);
      ctx.fillStyle = ACCENT; ctx.fill();
    }

    // Label
    if (isMissing) {
      // Arrow pointing down + "?"
      ctx.beginPath(); ctx.moveTo(x, ly - 18); ctx.lineTo(x, ly - 10);
      ctx.strokeStyle = ACCENT; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 5, ly - 22); ctx.lineTo(x, ly - 16); ctx.lineTo(x + 5, ly - 22);
      ctx.strokeStyle = ACCENT; ctx.stroke();
      txt(ctx, "?", x, ly - 32, 15, true, ACCENT);
    } else {
      txt(ctx, String(val % 1 === 0 ? val : val.toFixed(1)), x, ly + 22, 12);
    }
  }

  return canvas.toBuffer("image/png");
}

// ── 11. Shape with dimensions ─────────────────────────────────────────────────

function renderShapeDims(d: Record<string, unknown>): Buffer {
  const shape = String(d.shape ?? "rectangle");
  const unit = String(d.unit ?? "cm");
  const W = 300, H = 220;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  ctx.strokeStyle = DARK; ctx.lineWidth = 2.5;

  if (shape === "rectangle") {
    const w = Number(d.width ?? 6), h = Number(d.height ?? 4);
    const scale = Math.min(160 / w, 120 / h, 28);
    const rw = w * scale, rh = h * scale;
    const rx = (W - rw) / 2, ry = (H - rh) / 2;

    ctx.strokeRect(rx, ry, rw, rh);
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(rx + 1, ry + 1, rw - 2, rh - 2);
    ctx.strokeRect(rx, ry, rw, rh);

    // Width label (bottom)
    dimArrow(ctx, rx, ry + rh + 22, rx + rw, ry + rh + 22);
    txt(ctx, `${w} ${unit}`, rx + rw / 2, ry + rh + 38, 13, true);

    // Height label (right)
    dimArrow(ctx, rx + rw + 22, ry, rx + rw + 22, ry + rh);
    txt(ctx, `${h} ${unit}`, rx + rw + 42, ry + rh / 2, 13, true);

  } else if (shape === "l_shape") {
    const ow = Number(d.outer_w ?? 8), oh = Number(d.outer_h ?? 6);
    const cw = Number(d.cut_w ?? 3), ch = Number(d.cut_h ?? 3);
    const scale = Math.min(140 / ow, 120 / oh, 22);
    const ox = 30, oy = 30;
    const rw = ow * scale, rh = oh * scale;
    const cutW = cw * scale, cutH = ch * scale;

    ctx.beginPath();
    ctx.moveTo(ox, oy); ctx.lineTo(ox + rw, oy);
    ctx.lineTo(ox + rw, oy + rh - cutH);
    ctx.lineTo(ox + rw - cutW, oy + rh - cutH);
    ctx.lineTo(ox + rw - cutW, oy + rh);
    ctx.lineTo(ox, oy + rh); ctx.closePath();
    ctx.fillStyle = "#e0f2fe"; ctx.fill(); ctx.stroke();

    txt(ctx, `${ow} ${unit}`, ox + rw / 2, oy - 14, 12, true);
    txt(ctx, `${oh} ${unit}`, ox - 22, oy + rh / 2, 12, true);
    txt(ctx, `${cw} ${unit}`, ox + rw - cutW / 2, oy + rh - cutH - 12, 11, false, "#64748b");
    txt(ctx, `${ch} ${unit}`, ox + rw + 14, oy + rh - cutH / 2, 11, false, "#64748b");

  } else if (shape === "triangle") {
    const base = Number(d.base ?? 6), height = Number(d.height ?? 4);
    const scale = Math.min(160 / base, 120 / height, 28);
    const bw = base * scale, bh = height * scale;
    const bx = (W - bw) / 2, by = (H + bh) / 2;

    ctx.beginPath(); ctx.moveTo(bx + bw / 2, by - bh); ctx.lineTo(bx + bw, by); ctx.lineTo(bx, by); ctx.closePath();
    ctx.fillStyle = "#e0f2fe"; ctx.fill(); ctx.stroke();

    txt(ctx, `${base} ${unit}`, bx + bw / 2, by + 18, 13, true);
    txt(ctx, `h = ${height} ${unit}`, bx + bw + 12, by - bh / 2, 12, false, "#64748b");
  }

  return canvas.toBuffer("image/png");
}

function dimArrow(ctx: SKRSContext2D, x1: number, y1: number, x2: number, y2: number) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const aw = 7;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = "#64748b"; ctx.lineWidth = 1.5; ctx.stroke();
  for (const [px, py] of [[x1, y1], [x2, y2]] as [number, number][]) {
    const dir = (px === x1 && py === y1) ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + dir * aw * Math.cos(angle) + aw * 0.4 * Math.sin(angle),
               py + dir * aw * Math.sin(angle) - aw * 0.4 * Math.cos(angle));
    ctx.moveTo(px, py);
    ctx.lineTo(px + dir * aw * Math.cos(angle) - aw * 0.4 * Math.sin(angle),
               py + dir * aw * Math.sin(angle) + aw * 0.4 * Math.cos(angle));
    ctx.stroke();
  }
}

// ── 12. Long division worksheet ───────────────────────────────────────────────

function renderLongDivision(d: Record<string, unknown>): Buffer {
  const dividendNum = Number(d.dividend ?? 0);
  const divisorNum = Number(d.divisor ?? 1);
  const dividend = String(dividendNum);
  const divisor = String(divisorNum);
  const quotient = String(Math.floor(dividendNum / divisorNum));

  const CELL = 30, PAD = 10, GAP = 6;
  const Dv = divisor.length, Dd = dividend.length, Dq = quotient.length;

  const divisorX0 = PAD;
  const dividendX0 = divisorX0 + Dv * CELL + GAP * 2;
  const quotientOffset = Math.max(0, Dd - Dq);
  const quotientX0 = dividendX0 + quotientOffset * CELL;

  const quotientY = PAD;
  const mainRowY = quotientY + CELL + GAP;
  const gridY = mainRowY + CELL;

  const W = dividendX0 + Dd * CELL + PAD;
  // Target a tall-ish aspect ratio so the worksheet fills more of its page column
  // once scaled to a fixed width (3-per-row layout — see pdf-server.ts).
  const TARGET_RATIO = 1.1;
  const ROWS_BELOW = Math.min(10, Math.max(3, Math.round((TARGET_RATIO * W - gridY - PAD) / CELL)));
  const H = gridY + ROWS_BELOW * CELL + PAD;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  // Quotient boxes (empty — student fills in)
  ctx.strokeStyle = BLACK; ctx.lineWidth = 1.5;
  for (let i = 0; i < Dq; i++) {
    ctx.strokeRect(quotientX0 + i * CELL, quotientY, CELL, CELL);
  }

  // Divisor boxes (given)
  for (let i = 0; i < Dv; i++) {
    const x = divisorX0 + i * CELL;
    ctx.strokeRect(x, mainRowY, CELL, CELL);
    txt(ctx, divisor[i], x + CELL / 2, mainRowY + CELL / 2, 20, true, BLACK);
  }

  // Division bracket (vertical stem + vinculum)
  const bracketX = dividendX0 - GAP;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bracketX, mainRowY);
  ctx.lineTo(bracketX, gridY + ROWS_BELOW * CELL);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bracketX, mainRowY);
  ctx.lineTo(dividendX0 + Dd * CELL, mainRowY);
  ctx.stroke();

  // Dividend boxes (given)
  ctx.strokeStyle = BLACK; ctx.lineWidth = 1.5;
  for (let i = 0; i < Dd; i++) {
    const x = dividendX0 + i * CELL;
    ctx.strokeRect(x, mainRowY, CELL, CELL);
    txt(ctx, dividend[i], x + CELL / 2, mainRowY + CELL / 2, 20, true, BLACK);
  }

  // Blank scratch-work grid below
  ctx.strokeStyle = BLACK; ctx.lineWidth = 1;
  for (let r = 0; r < ROWS_BELOW; r++) {
    for (let c = 0; c < Dd; c++) {
      const x = dividendX0 + c * CELL, y = gridY + r * CELL;
      ctx.strokeRect(x, y, CELL, CELL);
    }
  }

  return canvas.toBuffer("image/png");
}

// ── 13. Long multiplication worksheet ─────────────────────────────────────────

function renderLongMultiplication(d: Record<string, unknown>): Buffer {
  const a = String(d.a ?? 0);
  const b = String(d.b ?? 0);
  const Da = a.length, Db = b.length;
  const productCols = Da + Db;

  const CELL = 30, PAD = 10, SIGN_W = CELL;

  const rightEdge = PAD + SIGN_W + productCols * CELL;
  const aX0 = rightEdge - Da * CELL;
  const bX0 = rightEdge - Db * CELL;

  const row1Y = PAD;
  const row2Y = row1Y + CELL;
  const lineY = row2Y + CELL;
  const gridY = lineY + 4;

  const W = rightEdge + PAD;
  // Target a tall-ish aspect ratio so the worksheet fills more of its page column
  // once scaled to a fixed width (3-per-row layout — see pdf-server.ts).
  const TARGET_RATIO = 1.1;
  const ROWS_BELOW = Math.min(10, Math.max(3, Math.round((TARGET_RATIO * W - gridY - PAD) / CELL)));
  const H = gridY + ROWS_BELOW * CELL + PAD;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  bg(ctx, W, H);

  // Multiplicand boxes (given)
  ctx.strokeStyle = BLACK; ctx.lineWidth = 1.5;
  for (let i = 0; i < Da; i++) {
    const x = aX0 + i * CELL;
    ctx.strokeRect(x, row1Y, CELL, CELL);
    txt(ctx, a[i], x + CELL / 2, row1Y + CELL / 2, 20, true, BLACK);
  }

  // × sign
  txt(ctx, "×", PAD + SIGN_W / 2, row2Y + CELL / 2, 22, true, BLACK);

  // Multiplier boxes (given)
  for (let i = 0; i < Db; i++) {
    const x = bX0 + i * CELL;
    ctx.strokeRect(x, row2Y, CELL, CELL);
    txt(ctx, b[i], x + CELL / 2, row2Y + CELL / 2, 20, true, BLACK);
  }

  // Line under multiplier
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(PAD, lineY); ctx.lineTo(W - PAD, lineY); ctx.stroke();

  // Blank scratch-work grid below (partial products + final answer row)
  ctx.strokeStyle = BLACK; ctx.lineWidth = 1;
  const gridX0 = rightEdge - productCols * CELL;
  for (let r = 0; r < ROWS_BELOW; r++) {
    for (let c = 0; c < productCols; c++) {
      const x = gridX0 + c * CELL, y = gridY + r * CELL;
      ctx.strokeRect(x, y, CELL, CELL);
    }
  }

  return canvas.toBuffer("image/png");
}

// ── Fallback ──────────────────────────────────────────────────────────────────

function renderFallback(): Buffer {
  const canvas = createCanvas(200, 80);
  const ctx = canvas.getContext("2d");
  bg(ctx, 200, 80);
  txt(ctx, "Visual unavailable", 100, 40, 12, false, "#94a3b8");
  return canvas.toBuffer("image/png");
}

// ── Public API ────────────────────────────────────────────────────────────────

export function renderVisual(data: Record<string, unknown>): Buffer {
  try {
    switch (data.type) {
      case "pizza":           return renderPizza(data);
      case "matrix":          return renderMatrix(data);
      case "series":          return renderSeries(data);
      case "mirror":          return renderMirror(data);
      case "count_triangles": return renderCountTriangles(data);
      case "blocks":          return renderBlocks(data);
      case "cube_net":        return renderCubeNet(data);
      case "bar_chart":       return renderBarChart(data);
      case "clock":           return renderClock(data);
      case "number_line":     return renderNumberLine(data);
      case "shape_dims":      return renderShapeDims(data);
      case "long_division":       return renderLongDivision(data);
      case "long_multiplication": return renderLongMultiplication(data);
      default:                return renderFallback();
    }
  } catch (e) {
    console.error("Visual render error:", e);
    return renderFallback();
  }
}
