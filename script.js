(() => {
  const root = document.documentElement;
  const main = document.getElementById('main');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasLibs = !!(window.gsap && window.ScrollTrigger);
  const animate = !reduce && hasLibs;
  // PC (≥1025px) keeps the thread, the hero → About shrink and parallax; smaller screens use a plain flow layout.
  const pcMQ = window.matchMedia('(min-width: 1025px)');

  if (!animate) root.classList.remove('is-anim');
  root.classList.add('is-ready');

  /* ---------------- smooth scroll ---------------- */
  let lenis = null;
  if (animate) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.Lenis) {
      lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }
  }

  /* ---------------- menu (≤1200px) ---------------- */
  const headerEl = document.querySelector('[data-header]');
  const menuBtn = document.querySelector('[data-menu]');
  const setMenu = (open) => {
    if (!menuBtn || headerEl.classList.contains('is-open') === open) return;
    headerEl.classList.toggle('is-open', open);
    root.classList.toggle('is-menu', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    if (open) lenis?.stop(); else lenis?.start();
  };
  menuBtn?.addEventListener('click', () => setMenu(!headerEl.classList.contains('is-open')));
  document.querySelectorAll('#gnav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  window.matchMedia('(min-width: 1201px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      setMenu(false);
      const id = a.getAttribute('href');
      const target = id === '#top' ? document.body : document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(id === '#top' ? 0 : target, { offset: -40, duration: 1.6 });
      else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* ---------------- header ---------------- */
  const header = document.querySelector('[data-header]');
  const chatBtn = document.querySelector('[data-float]');
  const heroEl = document.querySelector('[data-hero]');
  const onScroll = () => {
    const y = window.scrollY;
    // The chat button would cover the search form, so it appears only after the FV.
    chatBtn?.classList.toggle('is-show', y > heroEl.offsetHeight - window.innerHeight * 0.5);
    header.classList.toggle('is-scrolled', y > 40);
    header.classList.toggle('is-hero', y < window.innerHeight * 0.35);
    header.classList.toggle('is-light', y < window.innerHeight * (animate ? 0.55 : 0.9));
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------------- chat (ChatPlus popup, as on the current site) ---------------- */
  document.querySelector('[data-chat]')?.addEventListener('click', () => {
    window.open('https://app.chatplus.jp/chat/visitor/db495a32_1?t=btn', 'chat_plus_jp_window', 'width=410,height=520,menubar=no,toolbar=no,scrollbars=no,location=no');
  });

  /* ---------------- reserve dialog ---------------- */
  const dialog = document.querySelector('[data-reserve]');
  document.querySelectorAll('[data-reserve-open]').forEach((b) => b.addEventListener('click', () => {
    dialog.showModal();
    lenis?.stop();
  }));
  dialog.querySelector('[data-reserve-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => lenis?.start());

  /* ---------------- the thread ---------------- */
  const svg = document.querySelector('[data-thread]');
  const path = svg.querySelector('path');
  const tip = svg.querySelector('circle');
  const thread = { total: 0, samples: [], drawn: 0, on: !animate, top: 0 };

  const buildThread = () => {
    const mRect = main.getBoundingClientRect();
    thread.top = mRect.top + window.scrollY;
    svg.setAttribute('width', main.offsetWidth);
    svg.setAttribute('height', main.offsetHeight);
    svg.setAttribute('viewBox', `0 0 ${main.offsetWidth} ${main.offsetHeight}`);

    let d = '';
    let prev = null;
    const gutter = parseFloat(getComputedStyle(document.querySelector('.hotels__head')).paddingLeft) / 2;
    // PC follows the composed route; smaller screens use the gutter markers (.tp--sp).
    main.querySelectorAll(pcMQ.matches ? '.tp:not(.tp--sp)' : '.tp--sp').forEach((m) => {
      let p;
      if (pcMQ.matches) {
        const r = m.getBoundingClientRect();
        p = { x: Math.round(r.left - mRect.left) + 0.5, y: Math.round(r.top - mRect.top) + 0.5 };
      } else {
        // layout position (ignores the reveal translateY still applied to not-yet-shown labels)
        let x = 0;
        let y = 0;
        for (let el = m; el && el !== main; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop; }
        // data-gx: snap x to the left / right gutter (centre of the page padding)
        if (m.dataset.gx) x = m.dataset.gx === 'l' ? gutter : main.offsetWidth - gutter;
        p = { x: Math.round(x) + 0.5, y: Math.round(y) + 0.5 };
      }
      const route = m.dataset.r || 'vh';
      if (!prev || route === 'm') d += `M${p.x} ${p.y}`;
      else if (route === 'hv') d += `L${p.x} ${prev.y}L${p.x} ${p.y}`;
      else d += `L${prev.x} ${p.y}L${p.x} ${p.y}`;
      prev = p;
    });
    path.setAttribute('d', d);

    thread.total = path.getTotalLength();
    thread.samples = [];
    for (let l = 0; l <= thread.total; l += 4) thread.samples.push([l, path.getPointAtLength(l).y]);
    thread.samples.push([thread.total, path.getPointAtLength(thread.total).y]);
    path.style.strokeDasharray = `${thread.total} ${thread.total}`;
    path.style.strokeDashoffset = animate ? thread.total - thread.drawn : 0;
  };

  // Longest drawn length whose y is above the reading line (samples are ordered top → bottom).
  const lengthAt = (y) => {
    const s = thread.samples;
    let lo = 0;
    let hi = s.length - 1;
    if (!s.length || s[0][1] > y) return 0;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (s[mid][1] <= y) lo = mid; else hi = mid - 1;
    }
    return s[lo][0];
  };

  const tickThread = () => {
    if (!thread.on || !thread.total) return;
    const line = window.scrollY - thread.top + window.innerHeight * 0.8;
    const target = lengthAt(line);
    const diff = target - thread.drawn;
    if (Math.abs(diff) < 0.3) return;
    thread.drawn += diff * 0.09;
    path.style.strokeDashoffset = thread.total - thread.drawn;
    const pt = path.getPointAtLength(thread.drawn);
    tip.setAttribute('cx', pt.x);
    tip.setAttribute('cy', pt.y);
    tip.style.opacity = thread.drawn > 4 && thread.drawn < thread.total - 4 ? 1 : 0;
  };

  let resizeTimer;
  const rebuild = () => { buildThread(); if (animate) ScrollTrigger.refresh(); };
  const scheduleRebuild = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(rebuild, 200); };
  window.addEventListener('resize', scheduleRebuild);
  if (window.ResizeObserver) new ResizeObserver(scheduleRebuild).observe(main);
  window.addEventListener('load', rebuild);
  document.fonts?.ready.then(rebuild);
  document.fonts?.addEventListener('loadingdone', scheduleRebuild);
  buildThread();

  if (animate) gsap.ticker.add(tickThread);

  /* ---------------- hotel tabs ---------------- */
  const tabs = [...document.querySelectorAll('.htab')];
  const panels = [...document.querySelectorAll('.hp')];
  let current = 0;

  const selectHotel = (i, focus) => {
    if (i === current) return;
    const prevPanel = panels[current];
    const nextPanel = panels[i];
    tabs.forEach((t, n) => {
      const on = n === i;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    if (focus) tabs[i].focus();
    prevPanel.classList.remove('is-active');
    prevPanel.inert = true;
    nextPanel.classList.add('is-active');
    nextPanel.inert = false;
    current = i;

    if (animate) {
      gsap.killTweensOf([prevPanel, nextPanel]);
      gsap.set(prevPanel, { autoAlpha: 0 });
      gsap.set(nextPanel, { autoAlpha: 1 });
      gsap.fromTo(nextPanel.querySelectorAll('[data-hp]'), { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.05 });
      gsap.fromTo(nextPanel.querySelector('.hp__stage'), { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: 1.1, ease: 'expo.inOut' });
      gsap.fromTo(nextPanel.querySelector('.hp__thumbs'), { opacity: 0 }, { opacity: 1, duration: 0.6, delay: 0.5 });
    }
  };
  if (animate) gsap.set(panels.slice(1), { autoAlpha: 0 });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectHotel(i));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); selectHotel((current + 1) % tabs.length, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); selectHotel((current - 1 + tabs.length) % tabs.length, true); }
    });
  });

  /* ---------------- vacancy search ---------------- */
  const search = document.querySelector('[data-search]');
  const checkin = search.querySelector('[data-checkin]');
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  checkin.min = today;
  checkin.value = today;
  search.addEventListener('submit', (e) => {
    e.preventDefault();
    // TODO: pass check-in / nights / guests / rooms once the r-withs URL parameter spec is confirmed.
    window.open(search.hotel.value, '_blank', 'noopener');
  });

  document.querySelectorAll('[data-hotel]').forEach((a) => {
    a.addEventListener('click', () => selectHotel(Number(a.dataset.hotel)));
  });

  // Hotel photo gallery: caption (what the photo shows), counter, prev / next arrows, thumbnails, swipe.
  document.querySelectorAll('[data-gallery]').forEach((g) => {
    const stage = g.querySelector('.hp__stage');
    const imgs = [...stage.querySelectorAll(':scope > img')];
    const btns = [...g.querySelectorAll('.hp__thumbs button')];
    const cap = g.querySelector('.hp__cap');
    const capEn = cap.querySelector('.hp__capEn');
    const capJa = cap.querySelector('.hp__capJa');
    const count = g.querySelector('.hp__count');
    const pad = (n) => String(n).padStart(2, '0');
    let cur = 0;
    const show = (i) => {
      cur = (i + imgs.length) % imgs.length;
      imgs.forEach((im, n) => im.classList.toggle('is-on', n === cur));
      btns.forEach((b, n) => b.classList.toggle('is-on', n === cur));
      capEn.textContent = imgs[cur].dataset.en || '';
      capJa.textContent = imgs[cur].dataset.ja || '';
      count.innerHTML = `<b>${pad(cur + 1)}</b> / ${pad(imgs.length)}`;
      if (!reduce) cap.animate({ opacity: [0, 1], transform: ['translateY(6px)', 'none'] }, { duration: 600, easing: 'cubic-bezier(.22, .61, .36, 1)' });
    };
    btns.forEach((b, i) => b.addEventListener('click', () => show(i)));
    g.querySelector('.hp__arrow--prev').addEventListener('click', () => show(cur - 1));
    g.querySelector('.hp__arrow:not(.hp__arrow--prev)').addEventListener('click', () => show(cur + 1));
    let x0 = null;
    stage.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1));
      x0 = null;
    });
    capEn.textContent = imgs[0].dataset.en || '';
    capJa.textContent = imgs[0].dataset.ja || '';
  });

  /* ---------------- faq: animated open / close ---------------- */
  const faqEase = 'cubic-bezier(.22, .61, .36, 1)';
  document.querySelectorAll('.faq__list details').forEach((d) => {
    const sum = d.querySelector('summary');
    const body = d.querySelector('p');
    let anim = null;
    const done = () => { anim = null; d.style.overflow = ''; };
    sum.addEventListener('click', (e) => {
      if (reduce) return;
      e.preventDefault();
      const from = d.offsetHeight;
      if (anim) anim.cancel();
      d.style.overflow = 'hidden';
      if (!d.open || d.classList.contains('is-closing')) {
        d.classList.remove('is-closing');
        d.open = true;
        anim = d.animate({ height: [`${from}px`, `${d.offsetHeight}px`] }, { duration: 600, easing: faqEase });
        if (body) body.animate({ opacity: [0, 1], transform: ['translateY(10px)', 'none'] }, { duration: 700, delay: 120, easing: faqEase, fill: 'backwards' });
        anim.onfinish = done;
      } else {
        d.classList.add('is-closing');
        const to = sum.offsetHeight + (d.offsetHeight - d.clientHeight);
        anim = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: 450, easing: faqEase });
        anim.onfinish = () => { d.open = false; d.classList.remove('is-closing'); done(); };
      }
    });
  });

  /* ---------------- access: real map, pick a hotel ---------------- */
  // Hotel coordinates: Gobo Station from OSM (matches GSI address search);
  // Mihama, Annex and Gardens from the Google Maps embeds on each hotel's own access page.
  const HOTELS = [
    { no: '01', name: '御坊駅前', ll: [33.907076, 135.159387] },
    { no: '02', name: '美浜', ll: [33.903274, 135.141307] },
    { no: '03', name: 'アネックス', ll: [33.905510, 135.153257] },
    { no: '04', name: 'ガーデンズ美浜', ll: [33.909611, 135.143841] },
  ];
  const STATION = [33.907715, 135.159121];
  const amap = document.querySelector('.amap');
  const items = [...document.querySelectorAll('[data-aitem]')];
  const markers = [];
  let lmap = null;
  let aCurrent = 0;

  const flyTo = (i) => { if (lmap) lmap.flyTo(HOTELS[i].ll, 16, { duration: reduce ? 0 : 1.1 }); };
  // Only the selected hotel shows its details; the others collapse to a single line.
  const pickAccess = (i) => {
    flyTo(i);
    aCurrent = i;
    items.forEach((el, n) => {
      el.classList.toggle('is-active', n === i);
      el.querySelector('[data-apick]').setAttribute('aria-expanded', String(n === i));
    });
    markers.forEach((m, n) => {
      m.getElement()?.classList.toggle('is-active', n === i);
      m.setZIndexOffset(n === i ? 1000 : 0);
    });
  };
  const hoverAccess = (i, on) => {
    const el = markers[i]?.getElement();
    if (el) el.classList.toggle('is-hover', on);
    if (markers[i]) markers[i].setZIndexOffset(on ? 2000 : (i === aCurrent ? 1000 : 0));
    items[i]?.classList.toggle('is-hover', on);
  };
  items.forEach((el, i) => {
    el.addEventListener('click', (e) => { if (!e.target.closest('a')) pickAccess(i); });
    el.addEventListener('mouseenter', () => hoverAccess(i, true));
    el.addEventListener('mouseleave', () => hoverAccess(i, false));
  });

  if (window.L) {
    lmap = L.map(document.querySelector('[data-leaflet]'), { scrollWheelZoom: false, zoomControl: false });
    L.control.zoom({ position: 'bottomright' }).addTo(lmap);
    // OpenStreetMap standard tiles, toned to the site palette in CSS. Attribution is required.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    }).addTo(lmap);
    HOTELS.forEach((h, i) => {
      const m = L.marker(h.ll, {
        title: h.name,
        alt: h.name,
        riseOnHover: true,
        icon: L.divIcon({
          className: `amap__marker${i === 0 ? ' is-active' : ''}`,
          html: `<i class="amap__dot"></i><span class="amap__pin"><span>${h.no}</span>${h.name}</span>`,
          iconSize: [0, 0],
        }),
      }).addTo(lmap);
      m.on('click', () => pickAccess(i));
      m.on('mouseover', () => hoverAccess(i, true));
      m.on('mouseout', () => hoverAccess(i, false));
      markers.push(m);
    });
    const fitAll = () => lmap.fitBounds(L.latLngBounds([STATION, ...HOTELS.map((h) => h.ll)]), { paddingTopLeft: [70, 80], paddingBottomRight: [60, 60], maxZoom: 16 });
    fitAll();
    document.querySelector('[data-amap-all]').addEventListener('click', fitAll);
    amap.classList.add('has-map');
    if (window.ResizeObserver) new ResizeObserver(() => lmap.invalidateSize()).observe(amap);
    // The map lives inside a clip-path reveal and a lazily laid-out section: re-measure once visible.
    new IntersectionObserver((entries, io) => {
      if (entries[0].isIntersecting) { lmap.invalidateSize(); fitAll(); io.disconnect(); }
    }).observe(amap);
  }

  if (!animate) { thread.on = true; return; }

  /* ---------------- opening ---------------- */
  const ease = 'expo.out';
  gsap.timeline({ delay: 0.1, onComplete: () => { buildThread(); thread.on = true; } })
    .fromTo('.hero__zoom img', { opacity: 0, scale: 1.18 }, { opacity: 1, scale: 1, duration: 2.6, ease: 'power3.out' })
    .to('[data-hero-item]', { opacity: 1, y: 0, duration: 1.2, ease, stagger: 0.15 }, 0.6);

  /* ---------------- PC only: hero photo shrinks into the About frame, parallax ---------------- */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 1025px)', () => {
  const stage = document.querySelector('.hero__stage');
  const frame = document.querySelector('[data-frame]');
  const frameInset = () => {
    const W = document.documentElement.clientWidth;
    const H = stage.offsetHeight;
    const { offsetTop: t, offsetLeft: l, offsetWidth: w, offsetHeight: h } = frame;
    return `inset(${t}px ${W - l - w}px ${H - t - h}px ${l}px)`;
  };
  gsap.timeline({
    scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true },
  })
    .fromTo('[data-hero-photo]', { clipPath: 'inset(0px 0px 0px 0px)' }, { clipPath: frameInset, ease: 'power2.inOut', duration: 1 }, 0)
    .to('[data-hero-fg]', { autoAlpha: 0, y: -50, ease: 'power1.in', duration: 0.35 }, 0)
    .to('[data-hero-scrim]', { autoAlpha: 0, ease: 'power1.in', duration: 0.35 }, 0);

  gsap.utils.toArray('[data-speed]').forEach((el) => {
    const amt = parseFloat(el.dataset.speed) || 0;
    gsap.fromTo(el, { y: amt }, {
      y: -amt, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
  });

  /* ---------------- about catch: the line starts here ---------------- */
  gsap.timeline({ scrollTrigger: { trigger: '.intro__catch', start: 'top 78%', once: true } })
    .to('.intro__catch .ln > span', { y: 0, duration: 1.4, ease, stagger: 0.12 })
    .to('[data-dot]', { scale: 1, duration: 0.8, ease: 'back.out(3)' }, '-=0.8');

  /* ---------------- scroll reveals ---------------- */
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.to(el, {
      opacity: 1, y: 0, duration: 1.3, ease,
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });

  gsap.utils.toArray('[data-mask]').forEach((el) => {
    const img = el.querySelector('img');
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    tl.to(el, { clipPath: 'inset(0% 0 0 0)', duration: 1.5, ease: 'expo.inOut' });
    if (img) tl.fromTo(img, { scale: 1.22 }, { scale: 1, duration: 2, ease }, '<');
  });

  /* ---------------- horizon ---------------- */
  gsap.timeline({
    scrollTrigger: { trigger: '[data-horizon]', start: 'top 90%', end: 'center 40%', scrub: 1 },
  })
    .to('[data-horizon]', { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', duration: 1 })
    .fromTo('[data-horizon] > img', { scale: 1.15 }, { scale: 1, ease: 'none', duration: 1 }, 0)
    .to('[data-horizon-line]', { scaleX: 1, ease: 'power1.inOut', duration: 0.7 }, 0.6)
    .to('[data-horizon-label]', { opacity: 1, duration: 0.3 }, 1.1);
})();
