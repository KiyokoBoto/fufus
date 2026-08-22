/**
 * 星尘档案 · 主应用
 * 移动端竖屏沉浸式情侣解谜
 */
const App = {
  state: {
    screen: 'intro',
    levelIndex: 0,
    subScreen: 'clue',
    unlockedFragments: [],
    nestedUnlocked: {},
    musicPlaying: false,
    completed: false
  },

  els: {},

  init() {
    this.cacheElements();
    this.bindEvents();
    Effects.init();
    this.generateTone();
    this.renderProgressDots();
    this.showIntro();
  },

  cacheElements() {
    this.els = {
      app: document.getElementById('app'),
      scene: document.getElementById('scene'),
      bottomNav: document.getElementById('bottom-nav'),
      progressDots: document.getElementById('progress-dots'),
      btnMusic: document.getElementById('btn-music'),
      bgm: document.getElementById('bgm'),
      externalOverlay: document.getElementById('external-overlay'),
      externalTitle: document.getElementById('external-title'),
      externalBody: document.getElementById('external-body'),
      btnCloseExternal: document.getElementById('btn-close-external'),
      hintPanel: document.getElementById('hint-panel'),
      hintContent: document.getElementById('hint-content'),
      btnCloseHint: document.getElementById('btn-close-hint')
    };
  },

  bindEvents() {
    this.els.btnMusic.addEventListener('click', () => this.toggleMusic());
    this.els.btnCloseExternal.addEventListener('click', () => this.closeExternal());
    this.els.btnCloseHint.addEventListener('click', () => this.closeHint());

    this.els.bottomNav.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (action === 'hint') {
          this.openHint();
        } else {
          this.switchSubScreen(action);
        }
      });
    });

    document.querySelectorAll('.hint-btn').forEach(btn => {
      btn.addEventListener('click', () => this.showHintTier(btn.dataset.tier));
    });
  },

  /* ===== 简易氛围音（Web Audio 生成，无需外部文件） ===== */
  generateTone() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.audioCtx = ctx;
      this.bgmNodes = null;
    } catch (e) {
      console.warn('Web Audio not available');
    }
  },

  toggleMusic() {
    if (!this.audioCtx) return;

    if (this.state.musicPlaying) {
      this.stopBGM();
    } else {
      this.startBGM();
    }
  },

  startBGM() {
    if (!this.audioCtx || this.state.musicPlaying) return;

    const ctx = this.audioCtx;
    if (ctx.state === 'suspended') ctx.resume();

    const master = ctx.createGain();
    master.gain.value = 0.08;
    master.connect(ctx.destination);

    const freqs = [220, 277.18, 329.63, 440];
    const oscillators = freqs.map((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.15 - i * 0.03;
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      return { osc, gain };
    });

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.15;
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(master.gain);
    lfo.start();

    this.bgmNodes = { oscillators, lfo, lfoGain, master };
    this.state.musicPlaying = true;
    this.els.btnMusic.classList.add('playing');
  },

  stopBGM() {
    if (this.bgmNodes) {
      this.bgmNodes.oscillators.forEach(({ osc }) => {
        try { osc.stop(); } catch (e) { /* */ }
      });
      try { this.bgmNodes.lfo.stop(); } catch (e) { /* */ }
      this.bgmNodes = null;
    }
    this.state.musicPlaying = false;
    this.els.btnMusic.classList.remove('playing');
  },

  /* ===== 进度点 ===== */
  renderProgressDots() {
    this.els.progressDots.innerHTML = LEVELS.map((lv, i) => {
      let cls = 'progress-dot';
      if (i === this.state.levelIndex && this.state.screen === 'level') cls += ' active';
      if (this.state.unlockedFragments.includes(i)) cls += ' done';
      return `<div class="${cls}"></div>`;
    }).join('');
  },

  /* ===== 场景切换 ===== */
  async transitionTo(renderFn) {
    const inner = this.els.scene.querySelector('.scene-inner');
    if (inner) {
      inner.classList.remove('visible');
      await Typewriter.delay(500);
    }
    await renderFn();
    const newInner = this.els.scene.querySelector('.scene-inner');
    if (newInner) {
      requestAnimationFrame(() => newInner.classList.add('visible'));
    }
  },

  showIntro() {
    this.state.screen = 'intro';
    this.els.bottomNav.classList.add('hidden');

    this.els.scene.innerHTML = `
      <div class="scene-inner">
        <div class="intro-logo">
          <h1>${INTRO.title}</h1>
          <p class="subtitle">${INTRO.subtitle}</p>
        </div>
        <div class="glass card" id="intro-text"></div>
        <button type="button" class="btn-start" id="btn-start">开启档案</button>
      </div>
    `;

    requestAnimationFrame(() => {
      this.els.scene.querySelector('.scene-inner').classList.add('visible');
    });

    Typewriter.typeSequence(
      document.getElementById('intro-text'),
      INTRO.texts,
      50,
      350
    );

    document.getElementById('btn-start').addEventListener('click', () => {
      this.state.screen = 'level';
      this.state.levelIndex = 0;
      this.state.subScreen = 'clue';
      this.els.bottomNav.classList.remove('hidden');
      this.transitionTo(() => this.renderLevel());
    });
  },

  /* ===== 关卡渲染 ===== */
  getCurrentLevel() {
    return LEVELS[this.state.levelIndex];
  },

  switchSubScreen(sub) {
    if (this.state.screen !== 'level') return;
    this.state.subScreen = sub;
    this.updateNavActive();
    this.transitionTo(() => this.renderLevel());
  },

  updateNavActive() {
    this.els.bottomNav.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.action === this.state.subScreen);
    });
  },

  async renderLevel() {
    const level = this.getCurrentLevel();
    if (!level) return;

    this.renderProgressDots();
    this.updateNavActive();

    switch (this.state.subScreen) {
      case 'clue':
        this.renderClue(level);
        break;
      case 'board':
        this.renderBoard(level);
        break;
      case 'lock':
        this.renderLock(level);
        break;
    }
  },

  renderClue(level) {
    const hasExternal = level.clue.external;
    const externalBtn = hasExternal ? `
      <button type="button" class="btn-external" id="btn-open-external">
        <span class="icon">📱</span>
        <span>场外查阅 · ${level.clue.external.title}</span>
      </button>
    ` : '';

    const clueVisual = this.getClueVisual(level);

    this.els.scene.innerHTML = `
      <div class="scene-inner">
        <div class="fragments">${this.renderFragments()}</div>
        <div class="glass card">
          <div class="card-title">第${level.id}关 · ${level.title} · 线索</div>
          ${clueVisual}
          <div id="clue-texts"></div>
          ${externalBtn}
        </div>
      </div>
    `;

    Typewriter.typeSequence(
      document.getElementById('clue-texts'),
      level.clue.texts,
      42,
      380
    );

    if (hasExternal) {
      document.getElementById('btn-open-external').addEventListener('click', () => {
        this.openExternal(level.clue.external);
      });
    }
  },

  getClueVisual(level) {
    if (level.id === 1) {
      return `
        <div class="clue-image">
          <svg viewBox="0 0 343 200" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#1a1528"/>
                <stop offset="100%" stop-color="#0d0b14"/>
              </linearGradient>
            </defs>
            <rect width="343" height="200" fill="url(#sky)"/>
            <circle cx="280" cy="40" r="20" fill="rgba(196,168,130,0.3)"/>
            ${Array.from({length: 8}, (_, i) =>
              `<circle cx="${30 + i * 40}" cy="${160 - Math.sin(i)*20}" r="3" fill="rgba(212,165,165,0.6)"/>`
            ).join('')}
            <text x="171" y="110" text-anchor="middle" fill="rgba(255,252,248,0.5)" font-size="14" font-family="serif">🌸 樱花树下 · 2023</text>
            <rect x="120" y="140" width="100" height="30" rx="4" fill="none" stroke="rgba(196,168,130,0.4)" stroke-dasharray="4"/>
            <text x="170" y="160" text-anchor="middle" fill="rgba(196,168,130,0.6)" font-size="10">点击查看相册</text>
          </svg>
        </div>
      `;
    }
    if (level.id === 2) {
      return `
        <div class="clue-image">
          <svg viewBox="0 0 343 120" xmlns="http://www.w3.org/2000/svg">
            <rect width="343" height="120" fill="#1a1815" rx="8"/>
            <rect x="16" y="16" width="180" height="36" rx="6" fill="rgba(255,255,255,0.08)"/>
            <text x="28" y="40" fill="rgba(255,252,248,0.6)" font-size="12">今晚吃什么呀？</text>
            <rect x="147" y="60" width="180" height="36" rx="6" fill="rgba(149,236,105,0.15)"/>
            <text x="159" y="84" fill="rgba(255,252,248,0.6)" font-size="12">招牌像半个月亮 🌙</text>
          </svg>
        </div>
      `;
    }
    if (level.id === 3) {
      return `
        <div class="clue-image">
          <svg viewBox="0 0 343 100" xmlns="http://www.w3.org/2000/svg">
            <rect width="343" height="100" fill="#12101a" rx="8"/>
            <text x="20" y="35" fill="#c4a882" font-size="14" font-family="serif">♪ 说给妳的</text>
            <text x="20" y="60" fill="rgba(255,252,248,0.4)" font-size="11">5首歌 · 播放次数藏秘密</text>
            <text x="20" y="80" fill="rgba(212,165,165,0.5)" font-size="10">▶ 去网易云查看</text>
          </svg>
        </div>
      `;
    }
    if (level.id === 4) {
      return `
        <div class="fragments" style="margin:20px 0">
          ${LEVELS.map((lv, i) => {
            const done = this.state.unlockedFragments.includes(i);
            return `<div class="fragment ${done ? 'glow' : ''}">${lv.fragmentLabel}</div>`;
          }).join('')}
        </div>
      `;
    }
    return '';
  },

  renderFragments() {
    return LEVELS.map((lv, i) => {
      const done = this.state.unlockedFragments.includes(i);
      return `<div class="fragment ${done ? 'glow' : ''}">${lv.fragmentLabel}</div>`;
    }).join('');
  },

  renderBoard(level) {
    this.els.scene.innerHTML = `
      <div class="scene-inner">
        <div class="glass card">
          <div class="card-title">${level.board.intro}</div>
          <div class="blackboard">
            <div id="board-lines"></div>
          </div>
          <p class="board-note typewriter" id="board-note"></p>
        </div>
        <p class="text-secondary" style="text-align:center;margin-top:12px">
          推导完成后 → 点击底部「密码锁」输入答案
        </p>
      </div>
    `;

    Typewriter.typeBoardLines(
      document.getElementById('board-lines'),
      level.board.lines,
      32,
      280
    ).then(() => {
      Typewriter.type(
        document.getElementById('board-note'),
        level.board.note,
        40
      );
    });
  },

  renderLock(level) {
    const nested = level.nested;
    const nestedKey = `level-${level.id}`;
    const outerDone = this.state.nestedUnlocked[nestedKey];

    let nestedHTML = '';
    if (nested) {
      nestedHTML = `
        <div class="nested-lock ${outerDone ? 'unlocked-layer' : ''}" id="nested-lock">
          <p class="card-title">${nested.label}</p>
          <div class="lock-input-row">
            <input type="tel" class="lock-input" id="lock-input-nested"
              maxlength="${nested.maxLength}" placeholder="内层密码"
              inputmode="numeric" autocomplete="off" ${outerDone ? '' : 'disabled'}>
          </div>
          <button type="button" class="btn-unlock" id="btn-unlock-nested" ${outerDone ? '' : 'disabled'}>解开内层</button>
          <p class="lock-error" id="lock-error-nested"></p>
        </div>
      `;
    }

    this.els.scene.innerHTML = `
      <div class="scene-inner">
        <div class="glass card lock-container">
          <div class="card-title">第${level.id}关 · 密码锁</div>
          <p class="text-secondary" id="lock-hint"></p>
          <div class="lock-input-row">
            <input type="tel" class="lock-input" id="lock-input"
              maxlength="${level.maxLength}" placeholder="输入密码"
              inputmode="numeric" autocomplete="off">
          </div>
          <button type="button" class="btn-unlock" id="btn-unlock">验证解锁</button>
          <p class="lock-error" id="lock-error"></p>
          ${nestedHTML}
        </div>
      </div>
    `;

    Typewriter.type(
      document.getElementById('lock-hint'),
      level.passwordHint || '请输入推导出的密码',
      35
    );

    const input = document.getElementById('lock-input');
    const btnUnlock = document.getElementById('btn-unlock');

    btnUnlock.addEventListener('click', () => this.tryUnlock(level, input.value.trim(), false));

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.tryUnlock(level, input.value.trim(), false);
    });

    if (nested && outerDone) {
      const nestedInput = document.getElementById('lock-input-nested');
      const nestedBtn = document.getElementById('btn-unlock-nested');
      nestedBtn.addEventListener('click', () => {
        this.tryUnlock(level, nestedInput.value.trim(), true);
      });
    }
  },

  tryUnlock(level, value, isNested) {
    const errorEl = document.getElementById(isNested ? 'lock-error-nested' : 'lock-error');
    const expected = isNested ? level.nested.password : level.password;

    if (value === expected) {
      errorEl.classList.remove('show');
      Effects.success();

      if (level.nested && !isNested) {
        const nestedKey = `level-${level.id}`;
        this.state.nestedUnlocked[nestedKey] = true;
        const nestedLock = document.getElementById('nested-lock');
        if (nestedLock) {
          nestedLock.classList.add('unlocked-layer');
          const nestedInput = document.getElementById('lock-input-nested');
          const nestedBtn = document.getElementById('btn-unlock-nested');
          nestedInput.disabled = false;
          nestedBtn.disabled = false;
          nestedBtn.addEventListener('click', () => {
            this.tryUnlock(level, nestedInput.value.trim(), true);
          });
          nestedInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.tryUnlock(level, nestedInput.value.trim(), true);
          });
        }
        errorEl.textContent = '外层已解开 ✦ 请输入内层密码';
        errorEl.style.color = 'var(--accent)';
        errorEl.classList.add('show');
        return;
      }

      this.onLevelComplete(level);
    } else {
      Effects.fail(this.els.app);
      errorEl.textContent = '密码不对呢，再想想 — 没有惩罚，慢慢来 ♡';
      errorEl.style.color = '';
      errorEl.classList.add('show');
      setTimeout(() => errorEl.classList.remove('show'), 3000);
    }
  },

  async onLevelComplete(level) {
    if (!this.state.unlockedFragments.includes(this.state.levelIndex)) {
      this.state.unlockedFragments.push(this.state.levelIndex);
    }

    this.renderProgressDots();

    await Typewriter.delay(1500);

    if (this.state.levelIndex < LEVELS.length - 1) {
      this.state.levelIndex++;
      this.state.subScreen = 'clue';
      this.transitionTo(() => this.renderLevel());
    } else {
      this.showFinale();
    }
  },

  /* ===== 终章 ===== */
  showFinale() {
    this.state.screen = 'finale';
    this.state.completed = true;
    this.els.bottomNav.classList.add('hidden');

    this.transitionTo(async () => {
      this.els.scene.innerHTML = `
        <div class="scene-inner finale">
          <div class="finale-heart">♡</div>
          <div class="glass card finale-letter" id="finale-text"></div>
          <p class="finale-signature" id="finale-sig"></p>
        </div>
      `;

      Effects.success();

      await Typewriter.typeSequence(
        document.getElementById('finale-text'),
        FINALE.texts,
        48,
        500
      );

      await Typewriter.type(
        document.getElementById('finale-sig'),
        FINALE.signature,
        55
      );
    });
  },

  /* ===== 场外取证 ===== */
  openExternal(external) {
    this.els.externalTitle.textContent = external.title;
    this.els.externalBody.innerHTML = this.buildExternalHTML(external);
    this.els.externalOverlay.classList.remove('hidden');

    const secondBtn = this.els.externalBody.querySelector('#btn-second-external');
    if (secondBtn && external.data?.secondExternal) {
      secondBtn.addEventListener('click', () => {
        const sec = external.data.secondExternal;
        this.els.externalTitle.textContent = sec.title;
        this.els.externalBody.innerHTML = this.buildExternalHTML(sec);
      });
    }
  },

  closeExternal() {
    this.els.externalOverlay.classList.add('hidden');
  },

  buildExternalHTML(external) {
    switch (external.type) {
      case 'album':
        return this.buildAlbum(external.data);
      case 'wechat':
        return this.buildWechat(external.data);
      case 'dianping':
        return this.buildDianping(external.data);
      case 'netease':
        return this.buildNetease(external.data);
      default:
        return '<p>暂无数据</p>';
    }
  },

  buildAlbum(data) {
    return `
      <div class="mock-album">
        <div class="mock-album-img">🌸</div>
        <div class="mock-album-meta">
          <p>${data.caption}</p>
          <p>拍摄时间：<strong>${data.date}</strong></p>
          <p>地点：${data.location}</p>
          <p>设备：${data.device}</p>
          <p style="margin-top:12px;color:var(--rose)">${data.note}</p>
        </div>
      </div>
    `;
  },

  buildWechat(data) {
    const msgs = data.messages.map(m => {
      if (m.time) return `<div class="mock-chat-time">${m.time}</div>`;
      return `<div class="mock-chat-bubble ${m.side}">${m.text}</div>`;
    }).join('');

    const secondBtn = data.secondExternal ? `
      <button type="button" class="btn-external" id="btn-second-external" style="margin-top:16px;color:#576b95;border-color:#ddd;background:#fff">
        <span class="icon">📍</span>
        <span>继续查阅 · ${data.secondExternal.title}</span>
      </button>
    ` : '';

    return `<div class="mock-wechat">${msgs}${secondBtn}</div>`;
  },

  buildDianping(data) {
    return `
      <div class="mock-dianping">
        <div class="mock-shop-header">
          <div class="mock-shop-name">${data.name}</div>
          <span class="mock-shop-tag">${data.tag} · ${data.rating}分</span>
        </div>
        <div class="mock-shop-info">
          <p>📍 地址：<strong>${data.address}</strong></p>
          <p>🕐 营业时间：${data.hours}</p>
          <p style="margin-top:12px">${data.note}</p>
        </div>
      </div>
    `;
  },

  buildNetease(data) {
    const items = data.songs.map(s => `
      <div class="mock-playlist-item">
        <span class="mock-playlist-num ${s.count.includes('520') || s.count.includes('1314') ? 'hot' : ''}">${s.num}</span>
        <div class="mock-playlist-info">
          <div class="mock-playlist-name">${s.name}</div>
          <div class="mock-playlist-count">${s.count} 次播放</div>
        </div>
      </div>
    `).join('');

    return `
      <div class="mock-netease">
        <div style="padding:16px;background:#fff;border-bottom:1px solid #f0f0f0">
          <div style="font-size:1rem;font-weight:600">♪ ${data.playlist}</div>
          <div style="font-size:0.75rem;color:#999;margin-top:4px">${data.note}</div>
        </div>
        ${items}
      </div>
    `;
  },

  /* ===== 提示系统 ===== */
  openHint() {
    this.els.hintPanel.classList.remove('hidden');
    this.els.hintContent.textContent = '选择提示等级，我会悄悄帮你一点忙。';
    document.querySelectorAll('.hint-btn').forEach(b => b.classList.remove('active'));
  },

  closeHint() {
    this.els.hintPanel.classList.add('hidden');
  },

  showHintTier(tier) {
    const level = this.getCurrentLevel();
    if (!level) return;

    document.querySelectorAll('.hint-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tier === tier);
    });

    const text = level.hints[tier] || '暂无此等级提示';
    this.els.hintContent.textContent = '';
    Typewriter.type(this.els.hintContent, text, 35);
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
