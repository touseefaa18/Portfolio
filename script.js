(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     0. CINEMATIC BLACK SCREEN LETTER-BY-LETTER NAME & PARTICLE BLAST INTRO
     ------------------------------------------------------------------------ */
  const introScreen = document.getElementById('intro-screen');
  const introName = document.getElementById('intro-name');
  const introAura = document.getElementById('intro-aura');
  const introCanvas = document.getElementById('intro-blast-canvas');

  if (introScreen) {
    if (prefersReducedMotion) {
      introScreen.classList.add('is-done');
    } else {
      document.documentElement.classList.add('is-locked');
      document.body.classList.add('is-locked');

      // Split words into individual staggered letter spans
      let charIndex = 0;
      if (introName) {
        introName.querySelectorAll('.intro-word').forEach((wordEl) => {
          const text = wordEl.textContent.trim();
          wordEl.textContent = '';
          for (const ch of text) {
            const span = document.createElement('span');
            span.className = 'intro-char';
            span.textContent = ch;
            span.style.setProperty('--cd', `${(charIndex * 0.052).toFixed(3)}s`);
            wordEl.appendChild(span);
            charIndex += 1;
          }
        });
      }

      let introBlasted = false;
      let introDismissed = false;
      let blastRaf = 0;

      const dismissIntro = () => {
        if (introDismissed) return;
        introDismissed = true;
        introScreen.classList.add('is-leaving');
        document.documentElement.classList.remove('is-locked');
        document.body.classList.remove('is-locked');
        window.setTimeout(() => {
          if (blastRaf) window.cancelAnimationFrame(blastRaf);
          introScreen.classList.add('is-done');
        }, 850);
      };

      const triggerBlast = () => {
        if (introBlasted || introDismissed) return;
        introBlasted = true;

        if (!introCanvas || !introName) {
          dismissIntro();
          return;
        }

        const w = window.innerWidth;
        const h = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        introCanvas.width = Math.floor(w * dpr);
        introCanvas.height = Math.floor(h * dpr);

        const bCtx = introCanvas.getContext('2d');
        bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Offscreen canvas to sample exact rendered character pixels
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const oCtx = off.getContext('2d');

        const nameStyle = window.getComputedStyle(introName);
        oCtx.font = `${nameStyle.fontWeight} ${nameStyle.fontSize} ${nameStyle.fontFamily}`;
        oCtx.textAlign = 'center';
        oCtx.textBaseline = 'middle';
        oCtx.fillStyle = '#ffffff';

        const chars = introName.querySelectorAll('.intro-char');
        let minX = w;
        let maxX = 0;
        let minY = h;
        let maxY = 0;

        chars.forEach((chEl) => {
          const r = chEl.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          minX = Math.min(minX, r.left);
          maxX = Math.max(maxX, r.right);
          minY = Math.min(minY, r.top);
          maxY = Math.max(maxY, r.bottom);
          oCtx.fillText(chEl.textContent, r.left + r.width / 2, r.top + r.height * 0.53);
        });

        const cx = (minX + maxX) / 2 || w / 2;
        const cy = (minY + maxY) / 2 || h / 2;
        const pad = 12;
        const sx = Math.max(0, Math.floor(minX - pad));
        const sy = Math.max(0, Math.floor(minY - pad));
        const sw = Math.min(w - sx, Math.ceil(maxX - minX + pad * 2));
        const sh = Math.min(h - sy, Math.ceil(maxY - minY + pad * 2));

        const blastParticles = [];
        if (sw > 0 && sh > 0) {
          const data = oCtx.getImageData(sx, sy, sw, sh).data;
          const step = w < 640 ? 2 : 3;
          const maxR = Math.max(120, Math.hypot(sw / 2, sh / 2));

          for (let py = 0; py < sh; py += step) {
            for (let px = 0; px < sw; px += step) {
              const a = data[(py * sw + px) * 4 + 3];
              if (a < 90) continue;

              const worldX = sx + px;
              const worldY = sy + py;
              const dx = worldX - cx;
              const dy = worldY - cy;
              const distRatio = Math.min(1, Math.hypot(dx, dy) / maxR);
              const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.85;
              const speed = (3.4 + Math.random() * 14.5) * (0.65 + distRatio * 0.95);
              const isCrimsonSpark = Math.random() < 0.14;

              blastParticles.push({
                x: worldX,
                y: worldY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - Math.random() * 1.6,
                drag: 0.955 + Math.random() * 0.022,
                gravity: 0.04 + Math.random() * 0.06,
                size: Math.random() * 1.9 + 1.1,
                alpha: 0.9 + Math.random() * 0.1,
                decay: 0.011 + Math.random() * 0.014,
                color: isCrimsonSpark ? '255, 72, 72' : (Math.random() < 0.55 ? '255, 255, 255' : '205, 224, 248')
              });
            }
          }
        }

        // Hide solid letters and flash aura simultaneously
        introName.classList.add('is-blasted');
        if (introAura) introAura.classList.add('is-flash');

        const drawBlast = () => {
          bCtx.clearRect(0, 0, w, h);
          let alive = 0;
          for (let i = 0; i < blastParticles.length; i++) {
            const p = blastParticles[i];
            if (p.alpha <= 0.01) continue;
            alive += 1;
            p.vx *= p.drag;
            p.vy = p.vy * p.drag + p.gravity;
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;

            if (p.alpha > 0.01) {
              bCtx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
              bCtx.fillRect(p.x, p.y, p.size, p.size);
            }
          }

          if (alive > 0 && !introDismissed) {
            blastRaf = window.requestAnimationFrame(drawBlast);
          } else if (alive > 0) {
            // Keep scattering gently while curtain fades out
            blastRaf = window.requestAnimationFrame(drawBlast);
          }
        };

        blastRaf = window.requestAnimationFrame(drawBlast);
        window.setTimeout(dismissIntro, 760);
      };

      // Wait until last letter finishes typing + ~0.65s glow hold, then blast
      const letterTotalMs = Math.max(1200, charIndex * 52 + 820);
      const scheduleBlast = () => {
        window.setTimeout(triggerBlast, letterTotalMs);
      };

      if (document.readyState === 'complete') {
        scheduleBlast();
      } else {
        window.addEventListener('load', scheduleBlast, { once: true });
      }

      introScreen.addEventListener('click', () => {
        if (!introBlasted) triggerBlast();
        else dismissIntro();
      });

      document.addEventListener('keydown', (e) => {
        if (!introDismissed && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
          if (!introBlasted) triggerBlast();
          else dismissIntro();
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     1. MAGNETIC INTERACTION FOR CONTROLS
     ------------------------------------------------------------------------ */
  const supportsFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (supportsFinePointer && !prefersReducedMotion) {
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
        el.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. HEADER SCROLL & NAVIGATION SCROLLSPY
     ------------------------------------------------------------------------ */
  const header = document.getElementById('site-header');
  const navLinks = document.querySelectorAll('.nav-link');
  const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');
  const sections = document.querySelectorAll('main .section[data-section]');

  function setActiveNav(sectionId) {
    navLinks.forEach((link) => {
      link.classList.toggle('is-active', link.dataset.section === sectionId);
    });
    mobileNavLinks.forEach((link) => {
      link.classList.toggle('is-active', link.dataset.section === sectionId);
    });
  }

  window.addEventListener('scroll', () => {
    if (header) {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
    }
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.dataset.section);
          }
        });
      },
      { rootMargin: '-40% 0px -45% 0px', threshold: 0.01 }
    );
    sections.forEach((sec) => sectionObserver.observe(sec));
  }

  /* ------------------------------------------------------------------------
     4. MOBILE DRAWER
     ------------------------------------------------------------------------ */
  const navToggle = document.getElementById('nav-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');

  function toggleDrawer(forceOpen) {
    if (!navToggle || !mobileDrawer) return;
    const isOpen = typeof forceOpen === 'boolean' ? forceOpen : !mobileDrawer.classList.contains('is-open');
    mobileDrawer.classList.toggle('is-open', isOpen);
    navToggle.classList.toggle('is-open', isOpen);
    navToggle.setAttribute('aria-expanded', String(isOpen));
    mobileDrawer.setAttribute('aria-hidden', String(!isOpen));
    document.body.classList.toggle('is-locked', isOpen);
  }

  if (navToggle) {
    navToggle.addEventListener('click', () => toggleDrawer());
  }

  mobileNavLinks.forEach((link) => {
    link.addEventListener('click', () => toggleDrawer(false));
  });

  /* ------------------------------------------------------------------------
     5. HERO SPOTLIGHT & PARALLAX
     ------------------------------------------------------------------------ */
  const heroSection = document.getElementById('home');
  const heroSpotlight = document.getElementById('hero-spotlight');
  const heroParallax = document.getElementById('hero-parallax');

  if (heroSection && supportsFinePointer && !prefersReducedMotion) {
    heroSection.addEventListener('mousemove', (e) => {
      const rect = heroSection.getBoundingClientRect();
      const xPct = ((e.clientX - rect.left) / rect.width) * 100;
      const yPct = ((e.clientY - rect.top) / rect.height) * 100;

      if (heroSpotlight) {
        heroSpotlight.style.background = `
          radial-gradient(circle 460px at ${xPct}% ${yPct}%, rgba(255, 255, 255, 0.17), rgba(255, 255, 255, 0.03) 45%, transparent 72%),
          radial-gradient(ellipse 65% 55% at 50% 42%, rgba(180, 200, 225, 0.07), transparent 70%)
        `;
      }

      if (heroParallax) {
        const offsetX = (xPct - 50) * -0.18;
        const offsetY = (yPct - 50) * -0.12;
        heroParallax.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
      }
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     5B. HERO PORTRAIT PARTICLE BREAK & RECOMBINE ON SCROLL
     ------------------------------------------------------------------------ */
  const portraitCanvas = document.getElementById('hero-particle-canvas');
  const portraitImg = document.getElementById('hero-portrait');

  if (portraitCanvas && portraitImg && !prefersReducedMotion) {
    const pCtx = portraitCanvas.getContext('2d');
    const sampleImg = new Image();
    let particles = [];
    let viewW = 0;
    let viewH = 0;
    let dpr = 1;
    let targetDisperse = 0;
    let disperse = 0;
    let isRunning = false;
    let isReady = false;

    function computeScrollDisperse() {
      const heroH = heroSection ? heroSection.offsetHeight : window.innerHeight;
      return Math.max(0, Math.min(1, window.scrollY / (heroH * 0.56)));
    }

    function buildParticles() {
      if (!sampleImg.naturalWidth || !sampleImg.naturalHeight) return;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      portraitCanvas.width = Math.floor(viewW * dpr);
      portraitCanvas.height = Math.floor(viewH * dpr);
      pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Measure the portrait image without parallax offset for exact alignment
      const prevTransform = heroParallax ? heroParallax.style.transform : '';
      if (heroParallax) heroParallax.style.transform = 'none';
      const rect = portraitImg.getBoundingClientRect();
      if (heroParallax) heroParallax.style.transform = prevTransform;

      if (rect.width < 10 || rect.height < 10) return;

      const imgAspect = sampleImg.naturalWidth / sampleImg.naturalHeight;
      const boxAspect = rect.width / rect.height;
      let drawW;
      let drawH;

      if (imgAspect > boxAspect) {
        drawW = rect.width;
        drawH = rect.width / imgAspect;
      } else {
        drawH = rect.height;
        drawW = rect.height * imgAspect;
      }

      const drawX = rect.left + (rect.width - drawW) / 2;
      const drawY = rect.top + window.scrollY;

      const offCanvas = document.createElement('canvas');
      const offW = Math.max(1, Math.round(drawW));
      const offH = Math.max(1, Math.round(drawH));
      offCanvas.width = offW;
      offCanvas.height = offH;
      const offCtx = offCanvas.getContext('2d');
      offCtx.drawImage(sampleImg, 0, 0, offW, offH);

      let pixelData;
      try {
        pixelData = offCtx.getImageData(0, 0, offW, offH).data;
      } catch {
        return;
      }

      const step = offW < 340 ? 3 : 4;
      const maxSpread = Math.min(viewW * 0.72, 680);
      const nextParticles = [];

      for (let py = 0; py < offH; py += step) {
        const relY = py / offH;
        // Match CSS bottom fade mask (42% -> 94%)
        const maskFade = relY <= 0.42 ? 1 : Math.max(0, 1 - (relY - 0.42) / 0.52);
        if (maskFade <= 0.04) continue;

        for (let px = 0; px < offW; px += step) {
          const idx = (py * offW + px) * 4;
          const alpha = (pixelData[idx + 3] / 255) * maskFade;
          if (alpha < 0.1) continue;

          const lum = (pixelData[idx] * 0.299 + pixelData[idx + 1] * 0.587 + pixelData[idx + 2] * 0.114) / 255;
          // Match subtle contrast(1.24) brightness(0.92)
          const toned = Math.max(0, Math.min(255, Math.round(((lum - 0.5) * 1.24 + 0.5) * 0.92 * 255)));

          const nx = (px / offW - 0.5) * 2;
          const ny = (relY - 0.42) * 2;
          const angle = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.25;
          const dist = (0.32 + Math.random() * 0.95) * maxSpread;

          const homeX = drawX + px;
          const homeY = drawY + py;
          const dx = Math.cos(angle) * dist + nx * 150;
          const dy = Math.sin(angle) * dist * 0.72 - 36 - Math.random() * 95;
          const stagger = Math.min(0.28, (1 - relY) * 0.12 + Math.random() * 0.16);
          const easeRate = 0.09 + Math.random() * 0.08;
          const size = Math.random() * 1.3 + 1.4;

          nextParticles.push({
            homeX,
            homeY,
            x: homeX,
            y: homeY - window.scrollY,
            dx,
            dy,
            stagger,
            easeRate,
            size,
            alpha,
            toned
          });
        }
      }

      particles = nextParticles;
      isReady = particles.length > 0;

      // Sync initial particle positions if page loaded already scrolled
      targetDisperse = computeScrollDisperse();
      disperse = targetDisperse;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const localT = Math.max(0, Math.min(1, (disperse - p.stagger) / (1 - p.stagger)));
        const eased = 1 - Math.pow(1 - localT, 2.2);
        p.x = p.homeX + p.dx * eased;
        p.y = (p.homeY - window.scrollY * (1 - eased * 0.68)) + p.dy * eased;
      }

      wakeParticleLoop();
    }

    function renderParticles() {
      if (!isReady) {
        isRunning = false;
        return;
      }

      targetDisperse = computeScrollDisperse();
      disperse += (targetDisperse - disperse) * 0.14;
      if (Math.abs(targetDisperse - disperse) < 0.001) {
        disperse = targetDisperse;
      }

      const imgOpacity = Math.max(0, Math.min(1, 1 - disperse * 9));
      let canvasOpacity = 0;
      if (disperse > 0.002) {
        const fadeIn = Math.min(1, disperse * 10);
        const fadeOut = disperse > 0.78 ? Math.max(0, 1 - (disperse - 0.78) / 0.22) : 1;
        canvasOpacity = fadeIn * fadeOut;
      }

      pCtx.clearRect(0, 0, viewW, viewH);

      let maxDelta = 0;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const localT = Math.max(0, Math.min(1, (disperse - p.stagger) / (1 - p.stagger)));
        const eased = 1 - Math.pow(1 - localT, 2.2);

        const tx = p.homeX + p.dx * eased;
        const ty = (p.homeY - window.scrollY * (1 - eased * 0.68)) + p.dy * eased;

        p.x += (tx - p.x) * p.easeRate;
        p.y += (ty - p.y) * p.easeRate;

        const delta = Math.abs(tx - p.x) + Math.abs(ty - p.y);
        if (delta > maxDelta) maxDelta = delta;

        if (canvasOpacity > 0.01) {
          const pAlpha = p.alpha * (1 - eased * 0.22);
          const curSize = p.size * (1 - eased * 0.22);
          pCtx.fillStyle = `rgba(${p.toned}, ${p.toned}, ${p.toned}, ${pAlpha})`;
          pCtx.fillRect(p.x, p.y, curSize, curSize);
        }
      }

      const isSettledAtTop = targetDisperse === 0 && disperse < 0.004 && maxDelta < 0.8;
      const isSettledOffscreen = targetDisperse === 1 && disperse > 0.995 && canvasOpacity <= 0.01;

      if (isSettledAtTop) {
        portraitImg.style.opacity = '1';
        portraitCanvas.style.opacity = '0';
        pCtx.clearRect(0, 0, viewW, viewH);
        isRunning = false;
        return;
      }

      portraitImg.style.opacity = String(imgOpacity);
      portraitCanvas.style.opacity = String(canvasOpacity);

      if (isSettledOffscreen) {
        isRunning = false;
        return;
      }

      window.requestAnimationFrame(renderParticles);
    }

    function wakeParticleLoop() {
      if (!isReady) return;
      targetDisperse = computeScrollDisperse();
      if (!isRunning) {
        isRunning = true;
        window.requestAnimationFrame(renderParticles);
      }
    }

    sampleImg.onload = () => {
      if (portraitImg.complete) {
        buildParticles();
      } else {
        portraitImg.addEventListener('load', buildParticles, { once: true });
      }
    };
    sampleImg.src = window.PORTRAIT_DATA_URL || portraitImg.src;

    window.addEventListener('scroll', wakeParticleLoop, { passive: true });
    let resizeTimer;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(buildParticles, 140);
    });
  }

  /* ------------------------------------------------------------------------
     6. SCROLL REVEAL & METRIC COUNTERS
     ------------------------------------------------------------------------ */
  const revealEls = document.querySelectorAll('[data-reveal]');

  function animateCounter(el) {
    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    if (Number.isNaN(target)) return;

    if (prefersReducedMotion) {
      el.textContent = `${target}${suffix}`;
      return;
    }

    const duration = 900;
    const start = performance.now();

    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${Math.round(target * eased)}${suffix}`;
      if (t < 1) {
        window.requestAnimationFrame(frame);
      }
    }
    window.requestAnimationFrame(frame);
  }

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const delay = Number(entry.target.dataset.delay || 0);
          window.setTimeout(() => {
            entry.target.classList.add('is-visible');
            entry.target.querySelectorAll('[data-count]').forEach(animateCounter);
          }, delay);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.14 }
    );
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* ------------------------------------------------------------------------
     7. ABOUT SPEC.JSON TOGGLE
     ------------------------------------------------------------------------ */
  const toggleTerminalBtn = document.getElementById('toggle-terminal-btn');
  const metricsView = document.getElementById('spec-metrics-view');
  const jsonView = document.getElementById('spec-json-view');
  const specFilename = document.getElementById('spec-filename');

  if (toggleTerminalBtn && metricsView && jsonView) {
    let showingJson = false;
    toggleTerminalBtn.addEventListener('click', () => {
      showingJson = !showingJson;
      metricsView.hidden = showingJson;
      jsonView.hidden = !showingJson;
      toggleTerminalBtn.textContent = showingJson ? 'VIEW EDUCATION' : 'VIEW PROFILE.JSON';
      if (specFilename) {
        specFilename.textContent = showingJson ? 'PROFILE_SPEC.JSON' : 'EDUCATION_PROFILE.SYS';
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. SERVICES ACCORDION
     ------------------------------------------------------------------------ */
  const serviceItems = document.querySelectorAll('.service-item');

  serviceItems.forEach((item) => {
    const trigger = item.querySelector('.service-trigger');
    if (!trigger) return;

    trigger.addEventListener('click', () => {
      const willOpen = !item.classList.contains('is-open');
      serviceItems.forEach((other) => {
        other.classList.remove('is-open');
        const btn = other.querySelector('.service-trigger');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        item.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ------------------------------------------------------------------------
     9. PROJECTS FILTER, SPOTLIGHT GLOW & CASE STUDY MODAL
     ------------------------------------------------------------------------ */
  const filterBtns = document.querySelectorAll('.filter-btn');
  const projectCards = document.querySelectorAll('.project-card');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });

      projectCards.forEach((card) => {
        const match = filter === 'all' || card.dataset.category === filter;
        card.classList.toggle('is-hidden', !match);
      });
    });
  });

  projectCards.forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  });

  const PROJECTS_DATA = {
    skillsprint: {
      kicker: '01 / TECHWIZ 2026 — APTECH LEARNING',
      title: 'SkillSprint AI — Generative AI Project',
      summary:
        'A Generative AI-focused project developed as a selected participant for the TechWiz 2026 competition organized by Aptech Learning.',
      metrics: [
        { value: 'TechWiz 2026', label: 'COMPETITION' },
        { value: 'Aptech', label: 'ORGANIZER' },
        { value: 'Selected', label: 'PARTICIPANT' }
      ],
      stack: ['Generative AI', 'TechWiz 2026', 'Aptech Learning', 'Collaborative Project'],
      externalUrl: 'https://github.com/touseefaa18',
      externalLabel: 'VIEW ON GITHUB ↗'
    },
    alberto: {
      kicker: '02 / FIRST-SEMESTER E-PROJECT — APTECH LEARNING',
      title: 'Alberto Clocks — Watch E-Commerce Website',
      summary:
        'A watch-themed e-commerce website presenting watch collections and product information, developed as a first-semester academic E-Project.',
      metrics: [
        { value: 'Semester 1', label: 'ACADEMIC PHASE' },
        { value: 'E-Project', label: 'PROJECT TYPE' },
        { value: 'Live', label: 'DEPLOYED SITE' }
      ],
      stack: ['HTML5', 'CSS3', 'JavaScript', 'Watch Storefront'],
      externalUrl: 'https://alberto-clock-eight.vercel.app',
      externalLabel: 'VISIT LIVE WEBSITE ↗'
    }
  };

  const modal = document.getElementById('project-modal');
  const modalClose = document.getElementById('modal-close');
  const modalKicker = document.getElementById('modal-kicker');
  const modalTitle = document.getElementById('modal-title');
  const modalSummary = document.getElementById('modal-summary');
  const modalMetrics = document.getElementById('modal-metrics');
  const modalStack = document.getElementById('modal-stack');
  const modalExternal = document.getElementById('modal-external');
  const modalCta = document.getElementById('modal-cta');

  function openProjectModal(key) {
    const data = PROJECTS_DATA[key];
    if (!data || !modal) return;

    modalKicker.textContent = data.kicker;
    modalTitle.textContent = data.title;
    modalSummary.textContent = data.summary;

    modalMetrics.innerHTML = data.metrics
      .map((m) => `<div class="modal-metric"><strong>${m.value}</strong><span>${m.label}</span></div>`)
      .join('');

    modalStack.innerHTML = data.stack.map((s) => `<span>${s}</span>`).join('');

    if (modalExternal) {
      modalExternal.href = data.externalUrl;
      modalExternal.textContent = data.externalLabel;
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
  }

  function closeProjectModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
  }

  document.querySelectorAll('[data-open-project]').forEach((btn) => {
    btn.addEventListener('click', () => openProjectModal(btn.dataset.openProject));
  });

  if (modalClose) modalClose.addEventListener('click', closeProjectModal);
  if (modalCta) modalCta.addEventListener('click', closeProjectModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeProjectModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeProjectModal();
      toggleDrawer(false);
    }
  });

  /* ------------------------------------------------------------------------
     10. PLAY SECTION — INTERACTIVE HTML5 CANVAS PLAYGROUND
     ------------------------------------------------------------------------ */
  const canvas = document.getElementById('play-canvas');
  const modeBtns = document.querySelectorAll('.mode-btn');
  const hudModeLabel = document.getElementById('hud-mode-label');
  const hudCoords = document.getElementById('hud-coords');
  const energyInput = document.getElementById('play-energy');
  const accentBtn = document.getElementById('play-accent-btn');
  const pulseBtn = document.getElementById('play-pulse-btn');

  if (canvas) {
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let mode = 'neural';
    let energy = Number(energyInput ? energyInput.value : 6);
    let accentMode = 'crimson'; // 'crimson' | 'ice'
    let isCanvasVisible = true;
    let time = 0;

    const pointer = { x: -999, y: -999, active: false };
    const shockwaves = [];
    let nodes = [];

    function getAccentRgb() {
      return accentMode === 'crimson' ? '255, 43, 43' : '158, 197, 255';
    }

    function initNodes() {
      const count = Math.min(78, Math.max(32, Math.floor((width * height) / 11000)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.9,
        vy: (Math.random() - 0.5) * 0.9,
        r: Math.random() * 1.8 + 1.2
      }));
    }

    function resizeCanvas() {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initNodes();
    }

    if ('ResizeObserver' in window) {
      new ResizeObserver(resizeCanvas).observe(canvas.parentElement);
    } else {
      window.addEventListener('resize', resizeCanvas);
    }
    resizeCanvas();

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        isCanvasVisible = entries[0].isIntersecting;
      }, { threshold: 0.05 }).observe(canvas);
    }

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
      if (hudCoords) {
        hudCoords.textContent = `X: ${String(Math.round(pointer.x)).padStart(3, '0')} • Y: ${String(Math.round(pointer.y)).padStart(3, '0')}`;
      }
    });

    canvas.addEventListener('mouseleave', () => {
      pointer.active = false;
    });

    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      shockwaves.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        radius: 6,
        alpha: 0.95
      });
    });

    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mode;
        modeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        if (hudModeLabel) {
          const labels = {
            neural: 'MODE: NEURAL MESH',
            wave: 'MODE: SIGNAL WAVE',
            matrix: 'MODE: KINETIC GRID'
          };
          hudModeLabel.textContent = labels[mode] || 'MODE: NEURAL MESH';
        }
      });
    });

    if (energyInput) {
      energyInput.addEventListener('input', () => {
        energy = Number(energyInput.value);
      });
    }

    if (accentBtn) {
      accentBtn.addEventListener('click', () => {
        accentMode = accentMode === 'crimson' ? 'ice' : 'crimson';
        accentBtn.textContent = accentMode === 'crimson' ? 'ACCENT: CRIMSON' : 'ACCENT: ICE BLUE';
      });
    }

    if (pulseBtn) {
      pulseBtn.addEventListener('click', () => {
        shockwaves.push({
          x: pointer.active ? pointer.x : width / 2,
          y: pointer.active ? pointer.y : height / 2,
          radius: 8,
          alpha: 1
        });
      });
    }

    function drawNeural(rgb) {
      const speedScale = 0.35 + energy * 0.18;
      const maxDist = 125;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx * speedScale;
        n.y += n.vy * speedScale;

        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;

        if (pointer.active) {
          const dx = pointer.x - n.x;
          const dy = pointer.y - n.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 150 && dist > 1) {
            n.x += (dx / dist) * 0.65;
            n.y += (dy / dist) * 0.65;
          }
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const dist = Math.hypot(n.x - m.x, n.y - m.y);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.45;
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
        }

        if (pointer.active) {
          const pDist = Math.hypot(n.x - pointer.x, n.y - pointer.y);
          if (pDist < 170) {
            const pAlpha = (1 - pDist / 170) * 0.85;
            ctx.strokeStyle = `rgba(${rgb}, ${pAlpha})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawWaves(rgb) {
      const lines = 7;
      const ampBase = 16 + energy * 4.5;
      const pointerBoost = pointer.active ? (1 - Math.abs(pointer.y - height / 2) / (height / 2)) * 22 : 0;

      for (let l = 0; l < lines; l++) {
        ctx.beginPath();
        const isAccent = l === 3;
        ctx.strokeStyle = isAccent ? `rgba(${rgb}, 0.92)` : `rgba(255, 255, 255, ${0.12 + l * 0.06})`;
        ctx.lineWidth = isAccent ? 2 : 1;

        for (let x = 0; x <= width; x += 8) {
          const freq = 0.008 + l * 0.0018;
          const phase = time * (0.028 + l * 0.004) + l * 0.6;
          const distFactor = pointer.active ? Math.max(0, 1 - Math.abs(x - pointer.x) / 180) : 0;
          const y =
            height * 0.46 +
            Math.sin(x * freq + phase) * (ampBase + pointerBoost * distFactor) +
            Math.cos(x * 0.004 - phase * 0.7) * 14;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    function drawMatrix(rgb) {
      const gap = 34;
      const cols = Math.floor(width / gap);
      const rows = Math.floor((height - 46) / gap);
      const offsetX = (width - (cols - 1) * gap) / 2;
      const offsetY = (height - 32 - (rows - 1) * gap) / 2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = offsetX + c * gap;
          const cy = offsetY + r * gap;
          let angle = Math.sin((c + r) * 0.3 + time * 0.03) * Math.PI;
          let len = 7;
          let color = 'rgba(255, 255, 255, 0.28)';

          if (pointer.active) {
            const dx = pointer.x - cx;
            const dy = pointer.y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < 190) {
              angle = Math.atan2(dy, dx);
              const t = 1 - dist / 190;
              len = 7 + t * (5 + energy * 0.8);
              color = `rgba(${rgb}, ${0.35 + t * 0.65})`;
            }
          }

          ctx.strokeStyle = color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx - Math.cos(angle) * len * 0.5, cy - Math.sin(angle) * len * 0.5);
          ctx.lineTo(cx + Math.cos(angle) * len * 0.5, cy + Math.sin(angle) * len * 0.5);
          ctx.stroke();
        }
      }
    }

    function drawShockwaves(rgb) {
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.radius += 5.5;
        sw.alpha *= 0.94;
        ctx.strokeStyle = `rgba(${rgb}, ${sw.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        if (sw.alpha < 0.03) shockwaves.splice(i, 1);
      }
    }

    function renderLoop() {
      if (isCanvasVisible && !prefersReducedMotion) {
        time += 1;
        ctx.clearRect(0, 0, width, height);
        const rgb = getAccentRgb();

        if (mode === 'neural') drawNeural(rgb);
        else if (mode === 'wave') drawWaves(rgb);
        else drawMatrix(rgb);

        drawShockwaves(rgb);
      } else if (prefersReducedMotion) {
        ctx.clearRect(0, 0, width, height);
        drawWaves(getAccentRgb());
      }

      window.requestAnimationFrame(renderLoop);
    }

    window.requestAnimationFrame(renderLoop);
  }

  /* ------------------------------------------------------------------------
     11. CONTACT COPY DETAILS, FORM VALIDATION & LIVE CLOCK
     ------------------------------------------------------------------------ */
  document.querySelectorAll('[data-copy-value]').forEach((btn) => {
    const badge = btn.querySelector('.copy-badge');
    if (!badge) return;

    btn.addEventListener('click', async () => {
      const value = btn.dataset.copyValue || '';
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
        badge.textContent = 'COPIED';
        badge.classList.add('is-copied');
        window.setTimeout(() => {
          badge.textContent = 'COPY';
          badge.classList.remove('is-copied');
        }, 2000);
      } catch {
        badge.textContent = value;
      }
    });
  });

  const contactForm = document.getElementById('contact-form');
  const formFeedback = document.getElementById('form-feedback');

  if (contactForm && formFeedback) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = contactForm.name.value.trim();
      const email = contactForm.email.value.trim();
      const message = contactForm.message.value.trim();
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      formFeedback.className = 'form-feedback';

      if (!name || !emailValid || message.length < 10) {
        formFeedback.classList.add('is-error');
        formFeedback.textContent = 'Please provide your name, a valid email, and a short project brief (10+ chars).';
        return;
      }

      formFeedback.classList.add('is-success');
      formFeedback.textContent = `Thanks, ${name}. Message noted — you can also reach me directly at touseef2605d@aptechdn.net or 03359029980.`;
      contactForm.reset();
    });
  }

  const clockEl = document.getElementById('local-clock');
  const yearEl = document.getElementById('current-year');

  function updateClock() {
    const now = new Date();
    if (yearEl) yearEl.textContent = String(now.getFullYear());
    if (clockEl) {
      clockEl.textContent = now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    }
  }

  updateClock();
  window.setInterval(updateClock, 1000);
})();
