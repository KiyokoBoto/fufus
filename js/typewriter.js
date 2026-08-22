/**
 * 打字机效果 — 逐字渐入
 */
const Typewriter = {
  activeTimers: [],

  clear() {
    this.activeTimers.forEach(t => clearTimeout(t));
    this.activeTimers = [];
  },

  /**
   * 对单个元素执行打字机
   */
  type(element, text, speed = 45) {
    return new Promise(resolve => {
      if (!element) { resolve(); return; }
      element.textContent = '';
      element.classList.add('cursor');
      let i = 0;
      const tick = () => {
        if (i < text.length) {
          element.textContent += text[i];
          i++;
          const timer = setTimeout(tick, speed);
          this.activeTimers.push(timer);
        } else {
          element.classList.remove('cursor');
          resolve();
        }
      };
      tick();
    });
  },

  /**
   * 对多个段落依次打字
   */
  async typeSequence(container, texts, speed = 45, gap = 400) {
    this.clear();
    if (!container) return;
    container.innerHTML = '';

    for (const text of texts) {
      if (text === '') {
        const br = document.createElement('br');
        container.appendChild(br);
        await this.delay(gap / 2);
        continue;
      }
      const p = document.createElement('p');
      p.className = 'typewriter';
      p.style.marginBottom = '0.6em';
      container.appendChild(p);
      await this.type(p, text, speed);
      await this.delay(gap);
    }
  },

  /**
   * 黑板行依次出现
   */
  async typeBoardLines(container, lines, speed = 35, gap = 300) {
    this.clear();
    if (!container) return;
    container.innerHTML = '';

    for (const line of lines) {
      const div = document.createElement('div');
      div.className = 'board-line typewriter';
      container.appendChild(div);
      await this.type(div, line, speed);
      await this.delay(gap);
    }
  },

  delay(ms) {
    return new Promise(resolve => {
      const timer = setTimeout(resolve, ms);
      this.activeTimers.push(timer);
    });
  }
};
