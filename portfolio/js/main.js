/* ============================================================
   Ava Mercer — Portfolio
   Interaction & scroll choreography (GSAP + Lenis)
   ============================================================ */
(() => {
  'use strict';

  const doc = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  if (!window.gsap) {
    // No GSAP: remove the preloader so content stays reachable.
    $('.preloader')?.remove();
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (!reduceMotion && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const scrollTo = (target) => {
    if (lenis) lenis.scrollTo(target, { offset: 0 });
    else {
      const el = typeof target === 'string' ? $(target) : target;
      if (typeof target === 'number') window.scrollTo({ top: target, behavior: 'smooth' });
      else el?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  };

  /* ---------- Clock (Berlin) ---------- */
  const clocks = $$('.clock');
  if (clocks.length) {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit', minute: '2-digit', hour12: false,
      timeZone: 'Europe/Berlin', timeZoneName: 'short',
    });
    const tick = () => {
      const t = fmt.format(new Date());
      clocks.forEach((c) => (c.textContent = t));
    };
    tick();
    setInterval(tick, 30000);
  }

  /* ---------- Header: shy on scroll down ---------- */
  const head = $('.site-head');
  ScrollTrigger.create({
    start: 80,
    end: 'max',
    onUpdate(self) {
      head.classList.toggle('is-hidden', self.direction === 1 && self.scroll() > 160 && !doc.classList.contains('menu-open'));
    },
    onToggle(self) { head.classList.toggle('is-scrolled', self.isActive); },
  });

  /* ---------- Menu overlay ---------- */
  const menuBtn = $('.menu-btn');
  const overlay = $('.menu-overlay');
  const menuLinks = $$('.menu-link', overlay);
  let menuOpen = false;
  const menuTl = gsap.timeline({ paused: true })
    .set(overlay, { visibility: 'visible' })
    .to(overlay, { clipPath: 'inset(0% 0 0% 0)', duration: reduceMotion ? 0 : .65, ease: 'power3.inOut' })
    .from(menuLinks, { yPercent: 60, opacity: 0, stagger: .06, duration: .5, ease: 'power3.out' }, '-=.25')
    .from('.menu-meta', { opacity: 0, y: 14, duration: .4 }, '-=.3');
  if (reduceMotion) menuTl.duration(.01);

  const setMenu = (open) => {
    if (open === menuOpen) return;
    menuOpen = open;
    doc.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) { lenis?.stop(); menuTl.timeScale(1).play(); }
    else { lenis?.start(); menuTl.timeScale(1.6).reverse(); }
  };
  menuBtn.addEventListener('click', () => setMenu(!menuOpen));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Anchor navigation ---------- */
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id === '#') { e.preventDefault(); return; } // placeholder links
      const target = id && $(id);
      if (!target) return;
      e.preventDefault();
      setMenu(false);
      scrollTo(target);
    });
  });
  $('.to-top')?.addEventListener('click', () => scrollTo(0));

  /* ---------- Custom cursor ---------- */
  if (finePointer && !reduceMotion) {
    doc.classList.add('has-cursor');
    const dot = $('.cursor');
    const ring = $('.cursor-ring');
    const label = $('.cursor-label');
    gsap.set([dot, ring], { xPercent: -50, yPercent: -50, x: -100, y: -100 });
    const dotX = gsap.quickTo(dot, 'x', { duration: .12, ease: 'power2.out' });
    const dotY = gsap.quickTo(dot, 'y', { duration: .12, ease: 'power2.out' });
    const ringX = gsap.quickTo(ring, 'x', { duration: .35, ease: 'power2.out' });
    const ringY = gsap.quickTo(ring, 'y', { duration: .35, ease: 'power2.out' });
    window.addEventListener('pointermove', (e) => {
      dotX(e.clientX); dotY(e.clientY); ringX(e.clientX); ringY(e.clientY);
    }, { passive: true });
    window.addEventListener('pointerdown', () => ring.classList.add('is-down'));
    window.addEventListener('pointerup', () => ring.classList.remove('is-down'));
    document.addEventListener('mouseover', (e) => {
      const labelled = e.target.closest('[data-cursor]');
      const hot = e.target.closest('a, button, [data-cursor]');
      if (labelled) { label.textContent = labelled.dataset.cursor; ring.classList.add('is-label'); }
      else ring.classList.remove('is-label');
      ring.classList.toggle('is-active', !!hot && !labelled);
    });
  }

  /* ---------- Magnetic elements ---------- */
  if (finePointer && !reduceMotion) {
    $$('[data-magnetic]').forEach((el) => {
      const strength = 28;
      const relax = () => gsap.to(el, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1, .4)' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - .5) * 2;
        const y = ((e.clientY - r.top) / r.height - .5) * 2;
        gsap.to(el, { x: x * strength, y: y * strength * .7, duration: .4, ease: 'power3.out' });
      });
      el.addEventListener('pointerleave', relax);
    });
  }

  /* ---------- Reveal helpers ---------- */
  const splitLines = (el) => {
    if (!window.SplitText) return null;
    try { return new SplitText(el, { type: 'lines', mask: 'lines', linesClass: 'split-line' }); }
    catch { return new SplitText(el, { type: 'lines', linesClass: 'split-line' }); }
  };

  const initReveals = () => {
    // Section titles: masked line slides.
    $$('[data-split-lines]').forEach((el) => {
      const split = splitLines(el);
      const targets = split ? split.lines : [el];
      gsap.from(targets, {
        yPercent: 112, duration: 1, ease: 'power4.out', stagger: .09,
        scrollTrigger: { trigger: el, start: 'top 86%', once: true },
      });
    });

    // About statement: word-by-word scrub.
    const statement = $('[data-split-words]');
    if (statement) {
      let words = null;
      if (window.SplitText) {
        const split = new SplitText(statement, { type: 'words', wordsClass: 'word' });
        words = split.words;
      }
      if (words) {
        gsap.fromTo(words, { opacity: .14 }, {
          opacity: 1, stagger: .035, ease: 'none',
          scrollTrigger: { trigger: statement, start: 'top 78%', end: 'bottom 45%', scrub: .6 },
        });
      } else {
        gsap.from(statement, {
          opacity: 0, y: 30, duration: 1,
          scrollTrigger: { trigger: statement, start: 'top 82%', once: true },
        });
      }
    }

    // Generic fade-ups.
    $$('[data-fade]').forEach((el) => {
      gsap.from(el, {
        y: 26, opacity: 0, duration: .9, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      });
    });

    // Service rows: rise in with stagger.
    const rows = $$('.service-row');
    if (rows.length) {
      gsap.from(rows, {
        y: 44, opacity: 0, duration: .8, ease: 'power3.out', stagger: .09,
        scrollTrigger: { trigger: '.services-list', start: 'top 84%', once: true },
      });
    }

    // Stat counters.
    $$('[data-count]').forEach((el) => {
      const end = parseFloat(el.dataset.count);
      const obj = { v: 0 };
      ScrollTrigger.create({
        trigger: el, start: 'top 88%', once: true,
        onEnter: () => gsap.to(obj, {
          v: end, duration: 1.6, ease: 'power3.out',
          onUpdate: () => { el.textContent = Math.round(obj.v); },
        }),
      });
    });
  };

  /* ---------- Marquee ---------- */
  const marqueeTrack = $('.marquee-track');
  if (marqueeTrack && !reduceMotion) {
    const tween = gsap.to(marqueeTrack, { xPercent: -50, ease: 'none', duration: 22, repeat: -1 });
    ScrollTrigger.create({
      trigger: '.marquee', start: 'top bottom', end: 'bottom top',
      onToggle: (self) => (self.isActive ? tween.play() : tween.pause()),
    });
  }

  /* ---------- Hero scroll-out parallax ---------- */
  if (!reduceMotion) {
    gsap.to('.hero-inner', {
      y: 90, opacity: .25, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    });
    // Dim via filter — inline opacity would fight the canvas fade-in transition.
    gsap.to('#gl', {
      filter: 'brightness(.3)', ease: 'none',
      scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true },
    });
  }

  /* ---------- Work: pinned horizontal scroll (desktop) ---------- */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 921px) and (prefers-reduced-motion: no-preference)', () => {
    const track = $('.work-track');
    const pinEl = $('.work-pin');
    const bar = $('.work-progress-bar');
    const distance = () => Math.max(1,
      track.scrollWidth - document.documentElement.clientWidth + 2 * parseFloat(getComputedStyle(pinEl).paddingLeft));
    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: '.work',
        start: 'top top',
        end: () => '+=' + distance(),
        scrub: 1,
        pin: '.work-pin',
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => gsap.set(bar, { scaleX: self.progress }),
      },
    });
    return () => { tween.scrollTrigger?.kill(); tween.kill(); gsap.set(track, { clearProps: 'all' }); };
  });
  // Mobile: simple card reveals.
  mm.add('(max-width: 920px)', () => {
    const anims = $$('.work-card').map((card) =>
      gsap.from(card, {
        y: reduceMotion ? 0 : 48, opacity: reduceMotion ? 1 : 0,
        duration: .85, ease: 'power3.out',
        scrollTrigger: { trigger: card, start: 'top 88%', once: true },
      })
    );
    return () => anims.forEach((a) => { a.scrollTrigger?.kill(); a.kill(); });
  });

  /* ---------- Preloader + hero intro ---------- */
  const preloader = $('.preloader');
  const heroLines = $$('.hero-line');
  const heroBits = ['.hero-eyebrow', '.hero-bottom'];

  const heroIntro = () => {
    if (reduceMotion) return;
    gsap.timeline({ defaults: { ease: 'power4.out' } })
      .from(heroLines, { yPercent: 115, duration: 1.15, stagger: .1 }, 0)
      .from('.hero-eyebrow', { opacity: 0, y: 18, duration: .8 }, .45)
      .from('.hero-bottom', { opacity: 0, y: 14, duration: .8 }, .6)
      .from('.site-head', { opacity: 0, y: -16, duration: .7 }, .55);
  };

  const dismissPreloader = () => {
    if (!preloader) return Promise.resolve();
    if (reduceMotion) { preloader.remove(); return Promise.resolve(); }
    return new Promise((resolve) => {
      const num = $('.preloader-num');
      const chars = window.SplitText
        ? new SplitText('.preloader-name', { type: 'chars', charsClass: 'pl-char' }).chars
        : [$('.preloader-name')];
      const count = { v: 0 };
      gsap.timeline({
        onComplete: () => { preloader.remove(); resolve(); },
      })
        .from(chars, { yPercent: 110, opacity: 0, duration: .7, stagger: .035, ease: 'power3.out' }, 0)
        .to(count, {
          v: 100, duration: 1.5, ease: 'power2.inOut',
          onUpdate: () => { num.textContent = Math.round(count.v); },
        }, 0)
        .to('.preloader-inner', { yPercent: -40, opacity: 0, duration: .55, ease: 'power3.in' }, '+=.1')
        .to(preloader, {
          clipPath: 'inset(0 0 100% 0)', duration: .8, ease: 'power4.inOut',
          onStart: resolve, // start hero intro while the curtain lifts
        }, '<+=.25');
    });
  };

  /* ---------- Boot ---------- */
  const start = () => {
    if (lenis) lenis.stop();
    dismissPreloader().then(() => {
      if (lenis) lenis.start();
      heroIntro();
    });
    initReveals();
    // Recalculate once fonts/layout settle.
    requestAnimationFrame(() => ScrollTrigger.refresh());
  };

  // Wait for fonts so SplitText measures the right line boxes.
  const fontsReady = document.fonts?.ready ?? Promise.resolve();
  const timeout = new Promise((r) => setTimeout(r, 2200));
  Promise.race([fontsReady, timeout]).then(start);

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
