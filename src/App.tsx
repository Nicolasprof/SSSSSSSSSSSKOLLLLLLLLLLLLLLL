
import React, { useEffect, useRef, useState } from 'react';
import { Upload, Download, Trash2, Crosshair, Users, FileUp, AlertCircle } from 'lucide-react';

const STORAGE_KEY = 'pdf_walkers_sniper_rooftop_v1';

type Gender = 'male' | 'female';

interface Walker {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  gender: Gender;
  skinColor: string;
  hairColor: string;
  walkingFrame: number;
}

interface Dove {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface FeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

const SKIN_TONES = ['#FFDCB1', '#E0AC69', '#8D5524', '#C68642', '#F1C27D'];
const HAIR_COLORS = ['#111111', '#4A321F', '#B55239', '#E6CEA0', '#555555'];

const detectGender = (filename: string): Gender => {
  const clean = filename.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const maleKeywords = ['sr', 'mr', 'dr', 'joao', 'carlos', 'paulo', 'pedro', 'rodrigo', 'marcos', 'rafael', 'luis', 'andre'];
  const femaleKeywords = ['sra', 'mrs', 'dra', 'maria', 'ana', 'julia', 'clara', 'fernanda', 'patricia', 'aline', 'camila', 'amanda'];

  if (maleKeywords.some(k => clean.includes(k))) return 'male';
  if (femaleKeywords.some(k => clean.includes(k))) return 'female';
  return Math.random() > 0.5 ? 'male' : 'female';
};

const randomColor = () =>
  `hsl(${Math.floor(Math.random() * 360)}, ${50 + Math.random() * 20}%, ${40 + Math.random() * 10}%)`;

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const walkersRef = useRef<Walker[]>([]);
  const dovesRef = useRef<Dove[]>([]);
  const feathersRef = useRef<FeatherParticle[]>([]);
  const mouseRef = useRef({ x: 0, y: 0 });
  const scareUntilRef = useRef<number>(0);

  const [sniperMode, setSniperMode] = useState(false);
  const [count, setCount] = useState(0);

  const requestRef = useRef<number>();

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          walkersRef.current = parsed;
          setCount(parsed.length);
        }
      } catch (e) {
        console.error('Erro ao carregar save', e);
      }
    }

    const loop = () => {
      update();
      draw();
      requestRef.current = requestAnimationFrame(loop);
    };
    requestRef.current = requestAnimationFrame(loop);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const saveGame = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(walkersRef.current));
    setCount(walkersRef.current.length);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    mouseRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleRightClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setSniperMode(m => !m);
  };

  const handleClick = () => {
    if (!sniperMode) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const { x: mx, y: my } = mouseRef.current;

    // Primeiro tenta acertar pombos
    let doveHitIndex = -1;
    for (let i = dovesRef.current.length - 1; i >= 0; i--) {
      const d = dovesRef.current[i];
      const dx = mx - d.x;
      const dy = my - d.y;
      if (dx * dx + dy * dy < 25 * 25) {
        doveHitIndex = i;
        break;
      }
    }

    if (doveHitIndex !== -1) {
      const d = dovesRef.current[doveHitIndex];
      spawnFeathers(d.x, d.y, true);
      dovesRef.current.splice(doveHitIndex, 1);
      return;
    }

    // Depois acerta bonecos (até 2 na mesma linha de mira)
    const hits: number[] = [];
    for (let i = walkersRef.current.length - 1; i >= 0; i--) {
      const w = walkersRef.current[i];
      const wX = w.x;
      const wY = w.y;
      if (mx >= wX - 35 && mx <= wX + 35 && my >= wY - 110 && my <= wY + 10) {
        hits.push(i);
        if (hits.length === 2) break;
      }
    }

    if (hits.length > 0) {
      scaresAllForSeconds(5);
      hits.forEach(idx => {
        const w = walkersRef.current[idx];
        spawnFeathers(w.x, w.y - 40, false);
        spawnDoveFromWalker(w);
      });
      // Remove bonecos atingidos
      walkersRef.current = walkersRef.current.filter((_, i) => !hits.includes(i));
      saveGame();
    }
  };

  const scaresAllForSeconds = (seconds: number) => {
    scareUntilRef.current = performance.now() + seconds * 1000;
  };

  const spawnFeathers = (x: number, y: number, big: boolean) => {
    const count = big ? 80 : 50;
    for (let i = 0; i < count; i++) {
      feathersRef.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.8) * 6,
        life: 1 + Math.random() * 1.5,
        size: big ? 2 + Math.random() * 3 : 1.5 + Math.random() * 2,
      });
    }
  };

  const spawnDoveFromWalker = (w: Walker) => {
    dovesRef.current.push({
      id: w.id,
      name: w.name,
      x: w.x,
      y: w.y - 80,
      vx: (Math.random() - 0.5) * 1.5,
      vy: -1.5 - Math.random() * 0.5,
      life: 999,
    });
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const canvas = canvasRef.current;
    const width = canvas?.width ?? window.innerWidth;
    const groundTop = (canvas?.height ?? window.innerHeight) * 0.68;

    const newWalkers: Walker[] = [];
    Array.from(files).forEach((file, index) => {
      const gender = detectGender(file.name);
      const x = 120 + ((index * 140) % Math.max(400, width - 240));
      const y = groundTop + 40 + Math.random() * 80;

      newWalkers.push({
        id: crypto.randomUUID(),
        name: file.name,
        x,
        y,
        vx: 0,
        vy: 0,
        color: randomColor(),
        gender,
        skinColor: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
        hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
        walkingFrame: Math.random() * 10,
      });
    });

    walkersRef.current = [...walkersRef.current, ...newWalkers];
    saveGame();
    event.target.value = '';
  };

  const downloadJSON = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(walkersRef.current, null, 2));
    const a = document.createElement('a');
    a.setAttribute('href', dataStr);
    a.setAttribute('download', 'cidade_pdfs.json');
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleJsonUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = e => {
      try {
        const content = e.target?.result as string;
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) {
          if (
            window.confirm(
              'Você quer SUBSTITUIR a cidade atual pelo backup? (Cancelar = apenas ADICIONAR)',
            )
          ) {
            walkersRef.current = parsed;
          } else {
            const extra = parsed.map((w: any) => ({ ...w, id: crypto.randomUUID() }));
            walkersRef.current = [...walkersRef.current, ...extra];
          }
          saveGame();
        } else {
          alert('JSON inválido.');
        }
      } catch (err) {
        console.error(err);
        alert('Erro ao ler JSON.');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const clearAll = () => {
    if (window.confirm('Resetar cidade inteira?')) {
      walkersRef.current = [];
      dovesRef.current = [];
      feathersRef.current = [];
      saveGame();
    }
  };

  const update = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const W = canvas.width;
    const H = canvas.height;

    const groundTop = H * 0.68;
    const walkTop = groundTop + 30;
    const walkBottom = H - 70;
    const now = performance.now();
    const scared = now < scareUntilRef.current;

    walkersRef.current.forEach(w => {
      // Movimento aleatório
      const speedBase = scared ? 1.6 : 0.6;
      if (Math.random() < (scared ? 0.25 : 0.04)) {
        const angle = Math.random() * Math.PI * 2;
        w.vx += Math.cos(angle) * speedBase;
        w.vy += Math.sin(angle) * (speedBase * 0.4);
      }

      // Atrito
      w.vx *= 0.9;
      w.vy *= 0.9;

      w.x += w.vx;
      w.y += w.vy;

      // Limites
      if (w.x < 80) {
        w.x = 80;
        w.vx *= -0.5;
      }
      if (w.x > W - 80) {
        w.x = W - 80;
        w.vx *= -0.5;
      }
      if (w.y < walkTop) {
        w.y = walkTop;
        w.vy *= -0.5;
      }
      if (w.y > walkBottom) {
        w.y = walkBottom;
        w.vy *= -0.5;
      }

      // Empurra um pouco se estiver muito próximo de outros
      walkersRef.current.forEach(other => {
        if (other === w) return;
        const dx = other.x - w.x;
        const dy = other.y - w.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 40 * 40 && distSq > 0) {
          const dist = Math.sqrt(distSq);
          const overlap = 40 - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          w.x -= nx * overlap * 0.5;
          w.y -= ny * overlap * 0.5;
          other.x += nx * overlap * 0.5;
          other.y += ny * overlap * 0.5;
        }
      });

      if (Math.abs(w.vx) > 0.05 || Math.abs(w.vy) > 0.05) {
        w.walkingFrame += scared ? 0.5 : 0.25;
      }
    });

    dovesRef.current.forEach(d => {
      d.x += d.vx;
      d.y += d.vy;
      d.vy += 0.01;

      if (d.y < 80) d.vy += 0.05;
      if (d.y > groundTop - 80) d.vy -= 0.1;

      if (d.x < 40 || d.x > W - 40) d.vx *= -1;
    });

    feathersRef.current.forEach(f => {
      f.x += f.vx;
      f.y += f.vy;
      f.vy += 0.15;
      f.life -= 0.02;
    });
    feathersRef.current = feathersRef.current.filter(f => f.life > 0);
  };

  const draw = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    if (
      canvas.width !== container.clientWidth ||
      canvas.height !== container.clientHeight
    ) {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const groundTop = H * 0.68;

    // Céu
    const skyGrad = ctx.createLinearGradient(0, 0, 0, groundTop);
    skyGrad.addColorStop(0, '#87CEEB');
    skyGrad.addColorStop(1, '#d0f0ff');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, groundTop);

    // Cidade ao fundo (prédios)
    for (let i = 0; i < 14; i++) {
      const bw = 80 + Math.random() * 80;
      const bh = 120 + Math.random() * 180;
      const bx = (i / 14) * W + Math.random() * 40 - 20;
      const by = groundTop - bh - 40 - Math.random() * 40;

      ctx.fillStyle = ['#8ba3c9', '#9db7de', '#7c8fb3'][i % 3];
      ctx.fillRect(bx, by, bw, bh);

      // janelas
      ctx.fillStyle = '#fdfad0';
      const cols = 3;
      const rows = 4;
      const wx = bw / (cols + 1);
      const wy = bh / (rows + 2);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillRect(bx + wx * (c + 1) - 6, by + wy * (r + 1), 12, 16);
        }
      }
    }

    // Heliponto no prédio embaixo (onde está o jogador)
    ctx.fillStyle = '#e5e7eb';
    const roofY = groundTop - 30;
    ctx.fillRect(W * 0.25, roofY - 40, W * 0.5, 40);
    ctx.fillStyle = '#93c5fd';
    ctx.beginPath();
    ctx.arc(W * 0.5, roofY - 20, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W * 0.5, roofY - 20, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1d4ed8';
    ctx.font = 'bold 20px Segoe UI';
    ctx.textAlign = 'center';
    ctx.fillText('H', W * 0.5, roofY - 13);

    // Chão lá embaixo
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(0, groundTop, W, H - groundTop);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, groundTop + 70, W, 90);
    ctx.setLineDash([12, 16]);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, groundTop + 115);
    ctx.lineTo(W, groundTop + 115);
    ctx.stroke();
    ctx.setLineDash([]);

    // Calçada onde os bonecos andam
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, groundTop + 40, W, 30);

    // Bonecos (vista de cima do prédio, bonecos mais pequenos)
    walkersRef.current.forEach(w => {
      drawSimWalkerFromAbove(ctx, w);
    });

    // Pombos
    dovesRef.current.forEach(d => {
      drawDove(ctx, d);
    });

    // Penas
    feathersRef.current.forEach(f => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = '#f9fafb';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, f.size * 2, f.size, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Escurece bordas se sniperMode
    if (sniperMode) {
      const { x: mx, y: my } = mouseRef.current;
      const radius = Math.min(W, H) * 0.35;

      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(mx, my, radius, 0, Math.PI * 2, true);
      ctx.fill('evenodd');

      // Crosshair
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx - radius, my);
      ctx.lineTo(mx + radius, my);
      ctx.moveTo(mx, my - radius);
      ctx.lineTo(mx, my + radius);
      ctx.stroke();

      // Círculo central
      ctx.beginPath();
      ctx.arc(mx, my, 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();

      // Rifle simplificado embaixo à direita
      ctx.save();
      ctx.translate(W - 260, H - 120);
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 60, 220, 16);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(40, 40, 70, 28);
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(180, 54, 80, 8);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(18, 52, 24, 24);
      ctx.restore();
    } else {
      // HUD leve indicando modo observador
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,0.45)';
      ctx.fillRect(16, 16, 220, 70);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = 'bold 13px Segoe UI';
      ctx.textAlign = 'left';
      ctx.fillText('MODO OBSERVADOR', 26, 38);
      ctx.font = '12px Segoe UI';
      ctx.fillText('Clique direito: alterna Sniper', 26, 58);
      ctx.restore();
    }
  };

  const drawSimWalkerFromAbove = (ctx: CanvasRenderingContext2D, w: Walker) => {
    const { x, y, gender } = w;

    const size = 0.9 + (y / 1200);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);

    const bounce = Math.abs(Math.sin(w.walkingFrame)) * 4;

    // Sombra no chão
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pernas
    ctx.fillStyle = '#1f2933';
    ctx.fillRect(-7, -20 - bounce, 6, 22);
    ctx.fillRect(1, -20 + bounce, 6, 22);
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(-4, 4 - bounce, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(4, 4 + bounce, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Corpo estilo Simpsons
    ctx.fillStyle = w.color;
    if (gender === 'male') {
      ctx.fillRect(-11, -50 - bounce, 22, 30);
    } else {
      ctx.beginPath();
      ctx.moveTo(-11, -50 - bounce);
      ctx.lineTo(11, -50 - bounce);
      ctx.lineTo(16, -30 - bounce);
      ctx.lineTo(-16, -30 - bounce);
      ctx.closePath();
      ctx.fill();
    }

    // Braços
    ctx.strokeStyle = w.skinColor;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, -45 - bounce);
    ctx.lineTo(-20, -32 - bounce + Math.sin(w.walkingFrame) * 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(11, -45 - bounce);
    ctx.lineTo(20, -32 - bounce - Math.sin(w.walkingFrame) * 6);
    ctx.stroke();

    // Mãos
    ctx.fillStyle = w.skinColor;
    ctx.beginPath();
    ctx.arc(-20, -32 - bounce + Math.sin(w.walkingFrame) * 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, -32 - bounce - Math.sin(w.walkingFrame) * 6, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Cabeça amarela estilo Simpsons
    ctx.fillStyle = w.skinColor;
    ctx.beginPath();
    ctx.arc(0, -62 - bounce, 13, 0, Math.PI * 2);
    ctx.fill();

    // Olhos
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-4, -64 - bounce, 4, 0, Math.PI * 2);
    ctx.arc(4, -64 - bounce, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-4, -64 - bounce, 2, 0, Math.PI * 2);
    ctx.arc(4, -64 - bounce, 2, 0, Math.PI * 2);
    ctx.fill();

    // Boca sorriso
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -58 - bounce, 5, 0, Math.PI, false);
    ctx.stroke();

    // Cabelo
    ctx.fillStyle = w.hairColor;
    ctx.beginPath();
    ctx.arc(0, -67 - bounce, 12, Math.PI, 0);
    ctx.fill();

    // Plaquinha com nome do PDF na cabeça
    const text = w.name.length > 26 ? w.name.slice(0, 24) + '...' : w.name;
    ctx.font = 'bold 11px Segoe UI';
    const tm = ctx.measureText(text);
    const tw = tm.width + 14;

    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    ctx.beginPath();
    const boxY = -88 - bounce;
    ctx.roundRect(-tw / 2, boxY, tw, 18, 6);
    ctx.fill();

    ctx.fillStyle = '#e5e7eb';
    ctx.textAlign = 'center';
    ctx.fillText(text, 0, boxY + 13);

    ctx.restore();
  };

  const drawDove = (ctx: CanvasRenderingContext2D, d: Dove) => {
    ctx.save();
    ctx.translate(d.x, d.y);

    const flap = Math.sin(performance.now() / 120 + d.x * 0.01) * 0.6;

    // Corpo
    ctx.fillStyle = '#f9fafb';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cabeça
    ctx.beginPath();
    ctx.arc(8, -4, 4, 0, Math.PI * 2);
    ctx.fill();

    // Asa superior
    ctx.save();
    ctx.rotate(-0.2 + flap);
    ctx.beginPath();
    ctx.ellipse(-6, -4, 14, 6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bico
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(12, -4);
    ctx.lineTo(16, -3);
    ctx.lineTo(12, -1);
    ctx.closePath();
    ctx.fill();

    // Nome do PDF em plaquinha
    const text = d.name.length > 24 ? d.name.slice(0, 22) + '...' : d.name;
    ctx.font = 'bold 11px Segoe UI';
    const tm = ctx.measureText(text);
    const tw = tm.width + 14;

    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    ctx.beginPath();
    ctx.roundRect(-tw / 2, -26, tw, 18, 6);
    ctx.fill();

    ctx.fillStyle = '#e5e7eb';
    ctx.textAlign = 'center';
    ctx.fillText(text, 0, -12);

    ctx.restore();
  };

  return (
    <div
      ref={containerRef}
      className="h-screen w-full bg-slate-900 text-white flex flex-col overflow-hidden"
    >
      <div className="absolute top-0 left-0 w-full p-4 z-20 pointer-events-none flex justify-between items-start">
        <div className="flex flex-col gap-2 pointer-events-auto">
          <div className="bg-black/70 backdrop-blur-md p-3 rounded-xl border border-white/10 shadow-xl flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg">
              <Users size={20} />
            </div>
            <div>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide">
                HABITANTES
              </p>
              <p className="text-xl font-bold font-mono">{count}</p>
            </div>
          </div>
          {count === 0 && (
            <div className="bg-black/50 p-2 rounded-lg text-[11px] text-center border border-white/5 flex items-center gap-2 justify-center">
              <AlertCircle size={14} />
              <span>Envie PDFs para ver a rua lá embaixo.</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 pointer-events-auto max-w-2xl">
          <label className="cursor-pointer bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 shadow-lg active:scale-95 transition-all text-sm">
            <input
              type="file"
              multiple
              accept=".pdf"
              className="hidden"
              onChange={handleFileUpload}
            />
            <Upload size={16} />
            <span className="hidden sm:inline">Adicionar PDFs</span>
          </label>

          <button
            onClick={() => setSniperMode(m => !m)}
            className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 text-sm shadow-lg active:scale-95 transition-all ${
              sniperMode
                ? 'bg-red-600 ring-2 ring-white animate-pulse'
                : 'bg-slate-700 hover:bg-slate-600'
            }`}
          >
            <Crosshair size={16} />
            <span>{sniperMode ? 'Sniper ON' : 'Sniper OFF'}</span>
          </button>

          <button
            onClick={downloadJSON}
            className="bg-blue-600 hover:bg-blue-500 p-2 rounded-lg"
            title="Baixar JSON"
          >
            <Download size={16} />
          </button>

          <label
            className="cursor-pointer bg-blue-800 hover:bg-blue-700 p-2 rounded-lg flex items-center justify-center transition-colors"
            title="Carregar JSON"
          >
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleJsonUpload}
            />
            <FileUp size={16} />
          </label>

          <button
            onClick={clearAll}
            className="bg-red-900/80 hover:bg-red-700 p-2 rounded-lg"
            title="Reset"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-crosshair"
        onMouseMove={handleMouseMove}
        onClick={handleClick}
        onContextMenu={handleRightClick}
      />
    </div>
  );
};

export default App;
