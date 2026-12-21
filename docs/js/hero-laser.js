export function initHeroLaser() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-laser-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  hero.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1;
  const mouse = { x: -1000, y: -1000, tx: -1000, ty: -1000 };
  const points = Array.from({ length: 44 }, () => ({
    x: 0, y: 0, ox: 0, oy: 0, p: Math.random() * Math.PI * 2,
  }));
  function resize() {
    const r = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    points.forEach((pt, i) => {
      const col = i % 11;
      const row = Math.floor(i / 11);
      pt.ox = w * (.12 + col * .078); pt.oy = h * (.18 + row * .17);
      pt.x = pt.ox; pt.y = pt.oy;
    });
  }
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect(); mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top;
  });
  hero.addEventListener('pointerleave', () => { mouse.tx = -1000; mouse.ty = -1000; });
  function draw(time) {
    ctx.clearRect(0, 0, w, h);
    mouse.x += (mouse.tx - mouse.x) * .09; mouse.y += (mouse.ty - mouse.y) * .09;
    ctx.save();
    for (const pt of points) {
      pt.p += .012;
      pt.x = pt.ox + Math.sin(pt.p + time * .00008) * 7;
      pt.y = pt.oy + Math.cos(pt.p * 1.2 + time * .00006) * 5;
      const dx = pt.x - mouse.x, dy = pt.y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 180) {
        const force = (180 - dist) / 180;
        pt.x += (dx / (dist || 1)) * force * 18;
        pt.y += (dy / (dist || 1)) * force * 18;
      }
    }
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 1.1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(143,229,222,.48)'; ctx.fill();
      for (let j = i + 1; j < points.length; j++) {
        const q = points[j];
        const dx = pt.x - q.x, dy = pt.y - q.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
          ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(82,214,204,${(.08 * (1 - dist / 120)).toFixed(3)})`;
          ctx.lineWidth = .7; ctx.stroke();
        }
      }
      const mdx = pt.x - mouse.x, mdy = pt.y - mouse.y;
      const md = Math.sqrt(mdx * mdx + mdy * mdy);
      if (md < 180) {
        ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(mouse.x, mouse.y);
        ctx.strokeStyle = `rgba(82,214,204,${(.22 * (1 - md / 180)).toFixed(3)})`; ctx.stroke();
      }
    }
    ctx.restore();
    requestAnimationFrame(draw);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });
  requestAnimationFrame(draw);
}
