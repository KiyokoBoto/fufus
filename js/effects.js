/**
 * 视觉特效：粒子、成功/失败动画
 */
const Effects = {
  particleCanvas: null,
  particleCtx: null,
  particles: [],
  animFrame: null,

  init() {
    this.particleCanvas = document.getElementById('particles');
    if (!this.particleCanvas) return;
    this.particleCtx = this.particleCanvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.createParticles(60);
    this.animate();
  },

  resize() {
    const app = document.getElementById('app');
    if (!app || !this.particleCanvas) return;
    const rect = app.getBoundingClientRect();
    this.particleCanvas.width = rect.width;
    this.particleCanvas.height = rect.height;
  },

  createParticles(count) {
    this.particles = [];
    const w = this.particleCanvas?.width || 375;
    const h = this.particleCanvas?.height || 812;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.5 + 0.5,
        speed: Math.random() * 0.3 + 0.1,
        opacity: Math.random() * 0.5 + 0.2,
        twinkle: Math.random() * Math.PI * 2
      });
    }
  },

  animate() {
    if (!this.particleCtx || !this.particleCanvas) return;
    const ctx = this.particleCtx;
    const w = this.particleCanvas.width;
    const h = this.particleCanvas.height;

    ctx.clearRect(0, 0, w, h);

    this.particles.forEach(p => {
      p.y -= p.speed;
      p.twinkle += 0.02;
      if (p.y < -10) {
        p.y = h + 10;
        p.x = Math.random() * w;
      }
      const alpha = p.opacity * (0.5 + 0.5 * Math.sin(p.twinkle));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(196, 168, 130, ${alpha})`;
      ctx.fill();
    });

    this.animFrame = requestAnimationFrame(() => this.animate());
  },

  success() {
    const glow = document.getElementById('success-glow');
    const starfall = document.getElementById('starfall');
    if (glow) {
      glow.classList.add('active');
      setTimeout(() => glow.classList.remove('active'), 1200);
    }
    if (starfall) {
      starfall.innerHTML = '';
      for (let i = 0; i < 30; i++) {
        const star = document.createElement('div');
        star.className = 'star-particle';
        star.style.left = `${Math.random() * 100}%`;
        star.style.top = `${Math.random() * 30}%`;
        star.style.animationDelay = `${Math.random() * 0.5}s`;
        star.style.width = star.style.height = `${Math.random() * 4 + 2}px`;
        starfall.appendChild(star);
      }
      setTimeout(() => { starfall.innerHTML = ''; }, 2500);
    }
  },

  fail(appEl) {
    const target = appEl || document.getElementById('app');
    if (target) {
      target.classList.add('shake');
      setTimeout(() => target.classList.remove('shake'), 400);
    }
  },

  destroy() {
    if (this.animFrame) cancelAnimationFrame(this.animFrame);
  }
};
