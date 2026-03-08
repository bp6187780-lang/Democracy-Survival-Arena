/* ============================================================
   PARTICLE SYSTEMS — Background stars + Win confetti
   ============================================================ */

// ── BACKGROUND PARTICLE FIELD ──────────────────────────────
const BgParticles = (() => {
  const canvas = document.getElementById('bgCanvas');
  const ctx    = canvas.getContext('2d');
  let W, H;
  const STARS = [];
  const HEX_FLOATERS = [];
  let raf;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function randomStar() {
    return {
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.4 + 0.3,
      alpha: Math.random(),
      speed: Math.random() * 0.2 + 0.05,
      pulse: Math.random() * Math.PI * 2,
    };
  }

  function randomHex() {
    return {
      x: Math.random() * W,
      y: H + 40,
      size: Math.random() * 14 + 6,
      speed: Math.random() * 0.4 + 0.15,
      alpha: 0,
      maxAlpha: Math.random() * 0.15 + 0.04,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.02,
      color: Math.random() > 0.5 ? '#00d4ff' : '#9b59b6',
    };
  }

  function drawHexPath(cx, cy, size, ctx) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const x = cx + size * Math.cos(a);
      const y = cy + size * Math.sin(a);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function init() {
    resize();
    for (let i = 0; i < 180; i++) STARS.push(randomStar());
    for (let i = 0; i < 12; i++) {
      const h = randomHex();
      h.y = Math.random() * H;
      h.alpha = h.maxAlpha * Math.random();
      HEX_FLOATERS.push(h);
    }
    loop();
    window.addEventListener('resize', resize);
  }

  function loop() {
    ctx.clearRect(0, 0, W, H);

    // Stars
    STARS.forEach(s => {
      s.pulse += 0.018;
      s.alpha = 0.3 + Math.sin(s.pulse) * 0.25;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(180,220,255,${s.alpha})`;
      ctx.fill();
      s.y -= s.speed;
      if (s.y < -4) { s.y = H + 4; s.x = Math.random() * W; }
    });

    // Floating hexagons
    HEX_FLOATERS.forEach(h => {
      h.y -= h.speed;
      h.rot += h.rotSpeed;
      if (h.y < -50) { Object.assign(h, randomHex()); }

      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      ctx.globalAlpha = h.alpha;
      ctx.strokeStyle = h.color;
      ctx.lineWidth = 1;
      drawHexPath(0, 0, h.size, ctx);
      ctx.stroke();
      ctx.restore();
    });

    raf = requestAnimationFrame(loop);
  }

  return { init, stop: () => cancelAnimationFrame(raf) };
})();

// ── WIN PARTICLE CONFETTI ──────────────────────────────────
const WinParticles = (() => {
  const canvas = document.getElementById('winCanvas');
  const ctx    = canvas.getContext('2d');
  let W, H;
  const particles = [];
  let raf;
  const COLORS = ['#ffd700','#00d4ff','#ff4466','#00ff88','#9b59b6','#ff8800','#ffffff'];

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function spawn() {
    for (let i = 0; i < 6; i++) {
      particles.push({
        x: Math.random() * W,
        y: -10,
        vx: (Math.random() - 0.5) * 3,
        vy: Math.random() * 3 + 1.5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.15,
        size: Math.random() * 8 + 4,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: Math.random() > 0.5 ? 'rect' : 'hex',
        alpha: 1,
        life: 1,
      });
    }
  }

  function loop() {
    ctx.clearRect(0, 0, W, H);
    spawn();

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04; // gravity
      p.rot += p.rotSpeed;
      p.life -= 0.004;
      p.alpha = p.life;

      if (p.life <= 0 || p.y > H + 20) { particles.splice(i, 1); continue; }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;

      if (p.shape === 'rect') {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.beginPath();
        for (let j = 0; j < 6; j++) {
          const a = (Math.PI / 3) * j;
          const x = (p.size / 2) * Math.cos(a);
          const y = (p.size / 2) * Math.sin(a);
          j === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    raf = requestAnimationFrame(loop);
  }

  function start() {
    resize();
    window.addEventListener('resize', resize);
    loop();
  }
  function stop() {
    cancelAnimationFrame(raf);
    particles.length = 0;
    window.removeEventListener('resize', resize);
  }

  return { start, stop };
})();

// Boot background particles
BgParticles.init();
