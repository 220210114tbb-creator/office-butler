/* =========================================================================
   交互小件 · 横向轨道 & 轮播
   ---------------------------------------------------------------------
   ScrollX  给 [data-xrail] 的横向卡片条补上"鼠标拖拽 / 滚轮横滑 / 左右箭头翻页"：
            触屏走浏览器原生惯性，鼠标走这里补的一层，点击选卡片照旧
   Carousel 给 [data-caro] 自动轮播：定时切换、圆点跳转、左右拖动
   ========================================================================= */

const ScrollX = {
  /** 页面上所有横向轨道都挂一遍（重复调用无副作用） */
  bind(root) {
    (root || document).querySelectorAll('[data-xrail]').forEach(el => ScrollX._one(el));
  },

  _one(el) {
    if (el.__xrail) return;
    el.__xrail = 1;
    el.classList.add('xrail');
    // 图片默认可以被鼠标拖走，抢掉拖拽手感
    el.addEventListener('dragstart', e => e.preventDefault());

    const overflow = () => el.scrollWidth - el.clientWidth;
    let down = false, moved = false, startX = 0, startL = 0;
    let lastX = 0, lastT = 0, v = 0, raf = 0, pid = null;

    const stopGlide = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') return;  // 触屏用原生
      if (e.button !== 0 || overflow() <= 1) return;
      stopGlide();
      down = true; moved = false;
      startX = e.clientX; startL = el.scrollLeft;
      lastX = e.clientX; lastT = e.timeStamp || performance.now(); v = 0;
      el.classList.add('xhold');
    });

    el.addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved) {
        if (Math.abs(dx) < 5) return;
        moved = true;
        el.classList.add('xdrag');
        try { el.setPointerCapture(e.pointerId); pid = e.pointerId; } catch (err) { }
      }
      el.scrollLeft = startL - dx;
      const t = e.timeStamp || performance.now();
      const dt = t - lastT;
      if (dt > 0) v = (e.clientX - lastX) / dt;
      lastX = e.clientX; lastT = t;
      e.preventDefault();
    });

    const release = () => {
      if (!down) return;
      down = false;
      el.classList.remove('xhold');
      if (pid !== null) {
        try { el.releasePointerCapture(pid); } catch (err) { }
        pid = null;
      }
      if (!moved) return;
      // 松手后按最后的滑动速度滑一小段，手感更接近手机
      let vel = v * 14;
      el.__xblock = true;
      setTimeout(() => { el.__xblock = false; }, 320);
      if (Math.abs(vel) < 1.2) {
        el.classList.remove('xdrag');
        return;
      }
      const glide = () => {
        if (Math.abs(vel) < 0.8) {
          raf = 0;
          el.classList.remove('xdrag');
          return;
        }
        el.scrollLeft -= vel;
        vel *= 0.93;
        raf = requestAnimationFrame(glide);
      };
      glide();
    };

    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);

    // 拖完那一下别把卡片点掉
    el.addEventListener('click', e => {
      if (el.__xblock) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);

    // 鼠标滚轮：竖着滚也能把这一条按住横着走；滚到尽头就还给页面
    el.addEventListener('wheel', e => {
      if (e.ctrlKey) return;
      const max = overflow();
      if (max <= 1) return;
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= el.clientWidth;
      const step = Math.abs(e.deltaX) > Math.abs(d) ? e.deltaX : d;
      if (!step) return;
      if ((step < 0 && el.scrollLeft <= 0) ||
        (step > 0 && el.scrollLeft >= max - 1)) return;
      e.preventDefault();
      el.scrollLeft += step;
    }, { passive: false });

    ScrollX._nav(el);
  },

  /**
   * 桌面端补一对左右箭头：点一下翻一屏，和拖拽/滚轮并存
   * 触屏（hover:none）不生成，避免挡住卡片
   */
  _nav(el) {
    if (el.__xnav || el.dataset.xrailNav === 'off') return;
    if (!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
    if (!el.parentNode) return;
    el.__xnav = 1;

    const box = document.createElement('div');
    box.className = 'xbox';
    el.parentNode.insertBefore(box, el);
    box.appendChild(el);

    const mk = (dir, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'xnav ' + (dir < 0 ? 'prev' : 'next');
      b.setAttribute('aria-label', label);
      b.innerHTML = dir < 0
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
      b.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        const step = Math.max(170, Math.round(el.clientWidth * 0.66));
        const max = el.scrollWidth - el.clientWidth;
        const to = Math.max(0, Math.min(max, el.scrollLeft + dir * step));
        if (el.scrollTo) el.scrollTo({ left: to, behavior: 'smooth' });
        else el.scrollLeft = to;
      });
      return b;
    };
    const prev = mk(-1, '往前翻');
    const next = mk(1, '往后翻');
    box.appendChild(prev);
    box.appendChild(next);

    const sync = () => {
      const max = el.scrollWidth - el.clientWidth;
      box.classList.toggle('flat', max <= 2);
      prev.disabled = el.scrollLeft <= 1;
      next.disabled = el.scrollLeft >= max - 1;
    };
    el.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    if (window.ResizeObserver) new ResizeObserver(sync).observe(el);
    // 图片是 loading=lazy，加载完宽度才准，隔一会儿再校一次
    setTimeout(sync, 120);
    setTimeout(sync, 600);
    sync();
  }
};

const Carousel = {
  bind(root) {
    (root || document).querySelectorAll('[data-caro]').forEach(el => Carousel._one(el));
  },

  _one(el) {
    if (el.__caro) return;
    el.__caro = 1;
    const track = el.querySelector('.caro-track');
    if (!track) return;
    const slides = Array.prototype.slice.call(track.children);
    const dots = Array.prototype.slice.call(el.querySelectorAll('.caro-dot'));
    const count = el.querySelector('.caro-count');
    const n = slides.length;
    if (n < 2) return;

    const gap = Number(el.dataset.caroGap || 0);
    let i = 0, paused = false, down = false, swiped = false;
    let sx = 0, dx = 0;

    const paint = px => {
      track.style.transform = `translate3d(calc(${-i * 100}% + ${px}px),0,0)`;
    };
    const go = k => {
      i = ((k % n) + n) % n;
      track.style.transition = '';
      paint(0);
      slides.forEach((s, j) => s.classList.toggle('on', j === i));
      dots.forEach((d, j) => d.classList.toggle('on', j === i));
      if (count) count.textContent = (i + 1) + ' / ' + n;
    };

    go(0);

    // 自动切换：页面切走时 UI.clearTimers 会把它清掉
    if (el.dataset.caroAuto !== 'off') {
      UI.every(() => {
        if (!paused && !down && !document.hidden) go(i + 1);
      }, Number(el.dataset.caroAuto) || 4200);
    }

    // 悬停暂停（触屏没有 hover，不挂）
    if (window.matchMedia && matchMedia('(hover: hover)').matches) {
      el.addEventListener('pointerenter', () => { paused = true; });
      el.addEventListener('pointerleave', () => { paused = false; });
    }

    // 左右拖 / 划
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      down = true; swiped = false; sx = e.clientX; dx = 0;
      track.style.transition = 'none';
    });
    el.addEventListener('pointermove', e => {
      if (!down) return;
      dx = e.clientX - sx;
      if (Math.abs(dx) > 6) swiped = true;
      if (swiped) paint(dx * 0.9);
    });
    const drop = () => {
      if (!down) return;
      down = false;
      track.style.transition = '';
      if (dx < -36) go(i + 1);
      else if (dx > 36) go(i - 1);
      else paint(0);
      if (swiped) {
        el.__cblock = true;
        setTimeout(() => { el.__cblock = false; }, 320);
      }
      dx = 0;
    };
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
    el.addEventListener('click', e => {
      if (el.__cblock) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);

    dots.forEach((d, j) => d.addEventListener('click', () => go(j)));
    if (gap) track.style.gap = gap + 'px';
  }
};

window.ScrollX = ScrollX;
window.Carousel = Carousel;
