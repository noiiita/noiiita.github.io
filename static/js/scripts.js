const content_dir = 'contents/'
const config_file = 'config.yml'
const section_names = ['home', 'publications', 'gallery']

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
window.__reducedMotion = prefersReducedMotion;


window.addEventListener('DOMContentLoaded', event => {

    // Activate Bootstrap scrollspy on the main nav element
    const mainNav = document.body.querySelector('#mainNav');
    if (mainNav) {
        new bootstrap.ScrollSpy(document.body, {
            target: '#mainNav',
            offset: 200,
        });
    };

    // Fade out hero name on scroll - simple smooth upward fade
    const heroName = document.querySelector('.hero-name');
    if (heroName) {
        window.addEventListener('scroll', () => {
            const scrollY = window.scrollY;
            // Fade out and move up smoothly as user scrolls
            const maxScroll = 120; // Adjust this value to control how long the fade takes
            
            if (scrollY <= maxScroll) {
                const opacity = Math.max(0, 1 - scrollY / maxScroll);
                //const translateY = -scrollY * 0.3; // Adjust multiplier for speed of upward movement
                
                heroName.style.opacity = opacity;
                //heroName.style.transform = `translateY(${translateY}px)`;
                heroName.style.pointerEvents = opacity > 0.1 ? 'auto' : 'none';
            } else {
                // Completely hidden after maxScroll
                heroName.style.opacity = '0';
                //heroName.style.transform = `translateY(-30px)`; // Move up enough to be out of view
                heroName.style.pointerEvents = 'none';
            }
        });
    }

    // Dynamic navbar style change on scroll
    const scrollThreshold = 600; // pixels to scroll before changing style

    /* ------------------------------------------------------------------
       导航胶囊分裂：滚动进度驱动
       0 = 三个按钮紧贴、共享一颗整体胶囊；1 = 三个独立胶囊并留出间距。
       · 进度映射以 #home 区块的结束位置为锚点：底边进入视口最后 16% 时才开始，
         越过底边 34% 视口高时裂完，全程连续可逆；
       · target 由滚动位置直接映射（可逆、可中途打断）；
       · current 每帧按 NAV_MORPH_LERP 向 target 靠近，再做 smoothstep 缓动，
         因此快速滚动不会跳变，反向滚动会自然往回走；
       · 只写 CSS 变量 --nav-morph，由 CSS 连续插值间距 / 透明度 / 边框。
       ------------------------------------------------------------------ */
    const NAV_MORPH_FALLBACK_RANGE = 260; // 找不到 #home 时的兜底区间(px)
    const NAV_MORPH_LERP = 0.14; // 插值系数：每帧向目标靠近 14%（越小越慢越柔）

    const navMorphRange = { start: 0, end: NAV_MORPH_FALLBACK_RANGE };
    const navMorphState = { target: 0, current: 0, frame: 0 };

    // 以 home 区块结束位置为基准重算映射区间
    function measureNavMorphRange() {
        const home = document.getElementById('home');
        const vh = window.innerHeight || document.documentElement.clientHeight || 0;
        if (!home || !vh) {
            navMorphRange.start = 0;
            navMorphRange.end = NAV_MORPH_FALLBACK_RANGE;
            return;
        }
        const bottom = home.getBoundingClientRect().bottom + (window.scrollY || window.pageYOffset || 0);
        navMorphRange.start = bottom - vh * 0.16; // home 底边只剩 16% 视口高度时开始
        navMorphRange.end = bottom + vh * 0.34;   // 底边越过视口底部 34% 时裂完
    }

    function navMorphProgress() {
        const y = window.scrollY || window.pageYOffset || 0;
        const span = navMorphRange.end - navMorphRange.start;
        if (span <= 0) return y > navMorphRange.start ? 1 : 0;
        return Math.min(1, Math.max(0, (y - navMorphRange.start) / span));
    }

    // smoothstep：两端放缓、中段加快，避免线性映射在起止处显得生硬
    function navMorphEase(t) {
        return t * t * (3 - 2 * t);
    }

    function paintNavMorph() {
        navMorphState.current += (navMorphState.target - navMorphState.current) * NAV_MORPH_LERP;
        if (Math.abs(navMorphState.target - navMorphState.current) < 0.001) {
            navMorphState.current = navMorphState.target;
        }
        mainNav.style.setProperty('--nav-morph', navMorphEase(navMorphState.current).toFixed(4));

        if (navMorphState.current === navMorphState.target) {
            navMorphState.frame = 0;
        } else {
            navMorphState.frame = requestAnimationFrame(paintNavMorph);
        }
    }

    function requestNavMorph() {
        navMorphState.target = navMorphProgress();
        if (!navMorphState.frame) {
            navMorphState.frame = requestAnimationFrame(paintNavMorph);
        }
    }

    // 首帧先按 home 区块量出区间，再直接对齐当前滚动位置
    //（刷新时若已在页面中部，不播放一次形变）
    measureNavMorphRange();
    navMorphState.target = navMorphState.current = navMorphProgress();
    mainNav.style.setProperty('--nav-morph', navMorphEase(navMorphState.current).toFixed(4));

    window.addEventListener('scroll', () => {
        mainNav.classList.toggle('scrolled', window.scrollY > scrollThreshold);
        requestNavMorph();
    }, { passive: true });

    window.addEventListener('resize', () => {
        measureNavMorphRange();
        requestNavMorph();
    });

    // 字体 / 图片加载完成后 home 区块高度可能变化，重新量一次区间
    window.addEventListener('load', () => {
        measureNavMorphRange();
        requestNavMorph();
    });

    // Avatar reveal: slide up and fade in as user scrolls down (reversible)
    const avatar = document.getElementById('avatar');
    if (avatar) {
        window.addEventListener('scroll', () => {
            const scrollY = window.scrollY;
            // start revealing after small scroll, finish by 200px
            const start = 50;
            const range = 200;
            const t = Math.min(Math.max((scrollY - start) / range, 0), 1);

            // translate from 40px -> 0, opacity from 0 -> 1
            const translateY = (1 - t) * 40; // px
            const opacity = t;
            avatar.style.transform = `translateY(${translateY}px)`;
            avatar.style.opacity = String(opacity);
        });
    }

    // Hover-to-expand collapsed nav + idle auto-collapse (5s without a nav button click)
    let navbarAutoCollapseTimer = null;
    let isAnimating = false;
    let pendingHoverCollapse = false;

    const navbarToggler = document.querySelector('.navbar-toggler');
    const navbarCollapse = document.querySelector('#navbarResponsive');
    const navbarEl = document.getElementById('mainNav');
    const hoverCapable = window.matchMedia('(hover: hover) and (pointer: fine)');

    // Idle delay before the expanded menu folds itself away (ms)
    const NAV_AUTO_COLLAPSE_DELAY = 5000;

    // True only when the menu is in its compact / collapsed layout
    function isNavbarCompact() {
        if (!navbarToggler) return false;
        return window.getComputedStyle(navbarToggler).display !== 'none';
    }

    // Function to clear auto-collapse timer
    function clearAutoCollapseTimer() {
        if (navbarAutoCollapseTimer) {
            clearTimeout(navbarAutoCollapseTimer);
            navbarAutoCollapseTimer = null;
        }
    }

    // Function to collapse navbar with animation
    function collapseNavbar() {
        if (!navbarToggler || !navbarCollapse) return;
        if (isAnimating) {
            pendingHoverCollapse = true;
            return;
        }
        if (!navbarCollapse.classList.contains('show')) return;

        isAnimating = true;

        const navLinks = navbarCollapse.querySelectorAll('.nav-link');

        // Apply fade out animation to all links
        navLinks.forEach((link, index) => {
            setTimeout(() => {
                link.style.animation = 'fadeOut 0.2s ease forwards';
            }, index * 30);
        });

        // Collapse after animations complete using Bootstrap API
        setTimeout(() => {
            const bsCollapse = bootstrap.Collapse.getOrCreateInstance(navbarCollapse);
            bsCollapse.hide();
        }, 250);
    }

    // Open the compact menu (used by hover)
    function expandNavbar() {
        if (!navbarToggler || !navbarCollapse) return;
        if (!isNavbarCompact()) return;
        if (navbarCollapse.classList.contains('show')) return;
        const bsCollapse = bootstrap.Collapse.getOrCreateInstance(navbarCollapse);
        bsCollapse.show();
    }

    // (Re)start the 5s idle countdown whenever the menu is open
    function scheduleAutoCollapse() {
        clearAutoCollapseTimer();
        if (!navbarCollapse || !navbarCollapse.classList.contains('show')) return;
        navbarAutoCollapseTimer = setTimeout(collapseNavbar, NAV_AUTO_COLLAPSE_DELAY);
    }

    if (navbarToggler && navbarCollapse && navbarEl) {
        // On hover-capable devices a click on an already-hover-opened menu should
        // keep it open instead of toggling it shut — folding is handled by
        // mouseleave and the 5s idle timer.
        navbarToggler.addEventListener('click', function(e) {
            if (!hoverCapable.matches || !isNavbarCompact()) return;
            if (!navbarCollapse.classList.contains('show')) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            scheduleAutoCollapse();
        }, true);

        // Click still works everywhere — and is the only path on touch devices
        navbarToggler.addEventListener('click', function() {
            const isExpanded = navbarCollapse.classList.contains('show');
            clearAutoCollapseTimer();
            if (!isExpanded) {
                // Wait for Bootstrap to start opening, then arm the idle timer
                setTimeout(scheduleAutoCollapse, 50);
            }
        });

        // Hover-to-expand only where a real pointer + hover exists
        if (hoverCapable.matches) {
            // Hovering the collapsed "Menu" button opens it immediately
            navbarToggler.addEventListener('mouseenter', function() {
                if (!isNavbarCompact()) return;
                expandNavbar();
                scheduleAutoCollapse();
            });

            // Leaving the whole nav (button + expanded panel) folds it away
            navbarEl.addEventListener('mouseleave', function() {
                if (!isNavbarCompact()) return;
                clearAutoCollapseTimer();
                collapseNavbar();
            });
        }

        // Any click on a nav-bar button keeps it open and restarts the 5s countdown
        navbarCollapse.addEventListener('click', function(e) {
            if (e.target.closest('.nav-link, button, a')) {
                scheduleAutoCollapse();
            }
        });

        // Listen to Bootstrap collapse events for proper state management
        navbarCollapse.addEventListener('hide.bs.collapse', function() {
            isAnimating = true;
        });

        navbarCollapse.addEventListener('hidden.bs.collapse', function() {
            isAnimating = false;
            clearAutoCollapseTimer();

            // Clear animation styles
            const navLinks = navbarCollapse.querySelectorAll('.nav-link');
            navLinks.forEach(link => {
                link.style.animation = '';
            });
        });

        navbarCollapse.addEventListener('show.bs.collapse', function() {
            isAnimating = true;
        });

        navbarCollapse.addEventListener('shown.bs.collapse', function() {
            isAnimating = false;
            if (pendingHoverCollapse) {
                pendingHoverCollapse = false;
                collapseNavbar();
            } else {
                scheduleAutoCollapse();
            }
        });
    }

    // Collapse responsive navbar when nav link is clicked
    const responsiveNavItems = [].slice.call(
        document.querySelectorAll('#navbarResponsive .nav-link')
    );
    responsiveNavItems.map(function (responsiveNavItem) {
        responsiveNavItem.addEventListener('click', () => {
            if (window.getComputedStyle(navbarToggler).display !== 'none') {
                // Clear auto-collapse timer since user is navigating
                clearAutoCollapseTimer();
                
                // Close navbar immediately using Bootstrap API
                const bsCollapse = bootstrap.Collapse.getOrCreateInstance(navbarCollapse);
                bsCollapse.hide();
            }
        });
    });

    // Yaml
    fetch(content_dir + config_file)
        .then(response => response.text())
        .then(text => {
            const yml = jsyaml.load(text);
            Object.keys(yml).forEach(key => {
                try {
                    document.getElementById(key).innerHTML = yml[key];
                } catch {
                    console.log("Unknown id and value: " + key + "," + yml[key].toString())
                }

            })
        })
        .catch(error => console.log(error));


    // Marked
    marked.use({ mangle: false, headerIds: false })

    // Restructure publications markdown list items into card layout
    function restructurePublications() {
        var pubContainer = document.getElementById('publications-md');
        if (!pubContainer) return;

        var allLists = pubContainer.querySelectorAll('ul');
        allLists.forEach(function(ul) {
            var items = ul.querySelectorAll('li');
            items.forEach(function(li) {
                var html = li.innerHTML.trim();
                if (!html) return;

                var strongRegex = /<strong>(.*?)<\/strong>/g;
                var strongMatches = [];
                var match;
                while ((match = strongRegex.exec(html)) !== null) {
                    strongMatches.push(match);
                }

                var authorPart = '';
                var titlePart = '';
                var venuePart = '';
                var linksPart = '';

                if (strongMatches.length > 0) {
                    var nonEmptyStrongs = strongMatches.filter(function(m) { return m[1].trim().length > 0; });

                    if (nonEmptyStrongs.length >= 2) {
                        var lastStrong = nonEmptyStrongs[nonEmptyStrongs.length - 1];
                        venuePart = lastStrong[1].trim();
                        var beforeJournal = html.substring(0, lastStrong.index);
                        linksPart = html.substring(lastStrong.index + lastStrong[0].length);

                        var yearMatch = beforeJournal.match(/\((\d{4})\)\.\s*/);
                        if (yearMatch) {
                            authorPart = beforeJournal.substring(0, yearMatch.index + yearMatch[0].length).trim();
                            titlePart = beforeJournal.substring(yearMatch.index + yearMatch[0].length).trim();
                        } else {
                            authorPart = beforeJournal.trim();
                        }
                    } else {
                        var ym = html.match(/\((\d{4})\)\.\s*/);
                        if (ym) {
                            authorPart = html.substring(0, ym.index + ym[0].length).trim();
                            titlePart = html.substring(ym.index + ym[0].length).trim();
                        } else {
                            authorPart = html;
                        }
                    }
                } else {
                    authorPart = html;
                }

                titlePart = titlePart.replace(/^[.\s]+/, '').replace(/[.\s]+$/, '').trim();
                authorPart = authorPart.replace(/^[.\s]+/, '').replace(/[.\s]+$/, '').trim();
                linksPart = linksPart.replace(/^[.\s]+/, '').trim();

                var card = document.createElement('div');
                card.className = 'pub-card';

                if (titlePart) {
                    var titleEl = document.createElement('div');
                    titleEl.className = 'pub-card-title';
                    titleEl.textContent = titlePart;
                    card.appendChild(titleEl);
                }

                if (authorPart) {
                    var authorEl = document.createElement('div');
                    authorEl.className = 'pub-card-authors';
                    authorEl.innerHTML = authorPart;
                    card.appendChild(authorEl);
                }

                if (venuePart) {
                    var venueEl = document.createElement('div');
                    venueEl.className = 'pub-card-venue';
                    venueEl.textContent = venuePart;
                    card.appendChild(venueEl);
                }

                if (linksPart) {
                    var linksEl = document.createElement('div');
                    linksEl.className = 'pub-card-links';
                    linksEl.innerHTML = linksPart;
                    card.appendChild(linksEl);
                }

                li.innerHTML = '';
                li.appendChild(card);
            });
        });
    }

    Promise.all(section_names.map(name => {
        return fetch(content_dir + name + '.md')
            .then(response => response.text())
            .then(markdown => {
                const html = marked.parse(markdown);
                document.getElementById(name + '-md').innerHTML = html;
            })
            .catch(error => console.log(error));
    })).then(() => {
        // Restructure publications into card layout
        restructurePublications();
        // MathJax
        MathJax.typeset();
        // Setup scroll animation after content is loaded
        console.log('Content loaded, setting up scroll animation...');
        if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
            setupScrollAnimation();
        } else {
            console.error('GSAP or ScrollTrigger not available');
        }
        // Per-block home section scroll dissolve (needs the loaded markdown blocks)
        setupHomeSectionFade();
        // Terminal-style typing hover for the CATL link in the home timeline
        setupCatlTerminalTyping();
    });

    // Simple custom lightbox implementation（共享元素 FLIP 打开/关闭）
    const LIGHTBOX_OPEN_MS = 460;
    const LIGHTBOX_CLOSE_MS = 460;

    const lightbox = {
        items: [],
        currentIndex: 0,
        el: document.getElementById('lightbox'),
        content: null,
        img: null,
        caption: null,
        originEl: null,
        raf: 0,
        touchStartX: 0,
        touchEndX: 0,

        init() {
            this.img = this.el.querySelector('.lightbox-img');
            this.caption = this.el.querySelector('.lightbox-caption');
            this.content = this.el.querySelector('.lightbox-content');

            // Close button
            this.el.querySelector('.lightbox-close').addEventListener('click', () => this.close());

            // Click outside to close（背景层覆盖全屏，点击会落在这层上）
            this.el.addEventListener('click', (e) => {
                if (e.target === this.el || e.target.classList.contains('lightbox-backdrop')) this.close();
            });

            // Navigation
            document.getElementById('lightbox-prev').addEventListener('click', () => this.prev());
            document.getElementById('lightbox-next').addEventListener('click', () => this.next());

            // Keyboard support
            document.addEventListener('keydown', (e) => {
                if (!this.el.classList.contains('active')) return;
                if (e.key === 'Escape') this.close();
                if (e.key === 'ArrowLeft') this.prev();
                if (e.key === 'ArrowRight') this.next();
            });

            // Mouse wheel support
            document.addEventListener('wheel', (e) => {
                if (!this.el.classList.contains('active')) return;
                e.preventDefault();
                if (e.deltaY > 0) {
                    this.next();
                } else {
                    this.prev();
                }
            }, { passive: false });

            // Touch gesture support
            this.el.addEventListener('touchstart', (e) => {
                this.touchStartX = e.changedTouches[0].screenX;
            });

            this.el.addEventListener('touchend', (e) => {
                this.touchEndX = e.changedTouches[0].screenX;
                this.handleSwipe();
            });

            // 窗口尺寸变化时，若灯箱开着就重新贴合图片
            window.addEventListener('resize', () => {
                if (!this.el.classList.contains('active') || this.raf) return;
                const t = this.targetRect();
                this.setBox(t.x, t.y, t.w, t.h, this.radiusToken());
                this.placeCaption(t);
            });
        },

        handleSwipe() {
            const swipeThreshold = 50;
            const diff = this.touchStartX - this.touchEndX;

            if (Math.abs(diff) > swipeThreshold) {
                if (diff > 0) {
                    // Swipe left - next
                    this.next();
                } else {
                    // Swipe right - prev
                    this.prev();
                }
            }
        },

        // ---------- FLIP 几何 ----------

        // 真实几何：缩略图（或被点元素）当前的视口矩形
        rectOf(el) {
            const r = el.getBoundingClientRect();
            return { x: r.left, y: r.top, w: r.width, h: r.height };
        },

        // 末帧矩形：按图片原始宽高比，适配 95vw / 90vh 并居中，不放大超过原始尺寸
        targetRect() {
            const item = this.items[this.currentIndex] || {};
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            let iw = Number(item.width) || 0;
            let ih = Number(item.height) || 0;
            if (!iw || !ih) {
                iw = this.img.naturalWidth || vw;
                ih = this.img.naturalHeight || vh * 0.6;
            }
            const maxW = vw * 0.95;
            const maxH = vh * 0.84;
            let w = Math.min(iw, maxW);
            let h = w * ih / iw;
            if (h > maxH) {
                h = maxH;
                w = h * iw / ih;
            }
            return { x: (vw - w) / 2, y: (vh - h) / 2, w: w, h: h };
        },

        // 取缩略图自身的圆角，作为放大动画的起点圆角
        radiusOf(el) {
            if (!el) return 0;
            const v = parseFloat(getComputedStyle(el).borderTopLeftRadius);
            return Number.isFinite(v) ? v : 0;
        },

        radiusToken() {
            const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--radius'));
            return Number.isFinite(v) ? v : 24;
        },

        setBox(x, y, w, h, r) {
            const s = this.content.style;
            s.left = x + 'px';
            s.top = y + 'px';
            s.width = w + 'px';
            s.height = h + 'px';
            s.borderRadius = r + 'px';
        },

        // 说明文字优先放在图片下方；放不下时（窄屏 / 竖图）再回到图片内部的底部
        placeCaption(t) {
            const vh = window.innerHeight;
            const c = this.caption;
            if (!c) return;
            if (t.y + t.h + 64 <= vh) {
                c.style.top = (t.y + t.h + 14) + 'px';
                c.style.bottom = 'auto';
            } else {
                c.style.top = 'auto';
                c.style.bottom = '24px';
            }
        },

        cancelMorph() {
            if (this.raf) {
                cancelAnimationFrame(this.raf);
                this.raf = 0;
            }
        },

        // 逐帧插值 left/top/width/height/border-radius（easeOutExpo，先快后慢，收尾无停顿）
        morph(from, to, fromRadius, toRadius, duration, done) {
            this.cancelMorph();
            const t0 = performance.now();
            const step = (now) => {
                const p = Math.min(1, (now - t0) / duration);
                const e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
                const x = from.x + (to.x - from.x) * e;
                const y = from.y + (to.y - from.y) * e;
                const w = from.w + (to.w - from.w) * e;
                const h = from.h + (to.h - from.h) * e;
                const r = fromRadius + (toRadius - fromRadius) * e;
                this.setBox(x, y, w, h, r);
                if (p < 1) {
                    this.raf = requestAnimationFrame(step);
                } else {
                    this.raf = 0;
                    if (done) done();
                }
            };
            this.raf = requestAnimationFrame(step);
        },

        // 按当前图片的 src 找回它对应的缩略图（切换过图片后关闭也能回到正确位置）
        findThumb(item) {
            if (!item) return null;
            const abs = new URL(item.src, window.location.href).href;
            const imgs = document.querySelectorAll('#railway-gallery img, #plants-gallery img, #sciviz-gallery img');
            for (let i = 0; i < imgs.length; i++) {
                const im = imgs[i];
                if (im.currentSrc === abs || im.src === abs || im.getAttribute('src') === item.src) {
                    return im.closest('.pswp-image') || im;
                }
            }
            return null;
        },

        // ---------- 打开 / 关闭 ----------

        open(items, index, originEl) {
            this.items = items;
            this.currentIndex = index;
            this.originEl = originEl || null;
            this.cancelMorph();

            this.show(true);

            this.el.style.display = 'flex';
            this.el.setAttribute('aria-hidden', 'false');

            const target = this.targetRect();
            const from = this.originEl ? this.rectOf(this.originEl) : {
                x: target.x + target.w * 0.5,
                y: target.y + target.h * 0.5,
                w: Math.max(target.w * 0.001, 1),
                h: Math.max(target.h * 0.001, 1)
            };
            const fromRadius = this.originEl ? this.radiusOf(this.originEl) : this.radiusToken();

            this.placeCaption(target);

            // 先把盒子放到起点，并强制一次重排，保证背景/文字的过渡从 0 开始而不是直接被跳过
            this.setBox(from.x, from.y, from.w, from.h, fromRadius);
            void this.el.offsetWidth;
            this.el.classList.add('active');

            document.body.style.overflow = 'hidden';

            this.morph(from, target, fromRadius, this.radiusToken(), LIGHTBOX_OPEN_MS);
        },

        close() {
            if (!this.el.classList.contains('active')) return;
            this.cancelMorph();

            const to = this.originRectForClose();
            const from = {
                x: parseFloat(this.content.style.left) || 0,
                y: parseFloat(this.content.style.top) || 0,
                w: parseFloat(this.content.style.width) || 0,
                h: parseFloat(this.content.style.height) || 0
            };
            const fromRadius = parseFloat(this.content.style.borderRadius) || this.radiusToken();

            this.el.classList.remove('active');
            document.body.style.overflow = '';

            const finish = () => {
                this.el.style.display = 'none';
                this.el.setAttribute('aria-hidden', 'true');
            };

            if (!to) {
                // 找不到缩略图（例如窗口尺寸变化后已滚走）时退化为淡出
                setTimeout(finish, LIGHTBOX_CLOSE_MS);
                return;
            }

            this.morph(from, to.rect, fromRadius, to.radius, LIGHTBOX_CLOSE_MS, finish);
        },

        originRectForClose() {
            const item = this.items[this.currentIndex];
            const thumb = this.findThumb(item);
            const el = thumb || this.originEl;
            if (!el || !el.isConnected) return null;
            const rect = this.rectOf(el);
            if (!rect.w || !rect.h) return null;
            return { rect: rect, radius: this.radiusOf(el) };
        },

        // ---------- 图片内容 ----------

        show(initial) {
            const item = this.items[this.currentIndex];
            if (!item) return;

            this.img.src = item.src;
            this.img.alt = item.title || '';
            this.caption.textContent = item.title || '';
            this.caption.textContent += ` (${this.currentIndex + 1}/${this.items.length})`;

            // 左右切换只换图与盒子尺寸，不重播整套放大动画
            // 左右切换只换图与盒子尺寸，不重播整套放大动画
            if (!initial) {
                this.cancelMorph();
                const t = this.targetRect();
                this.setBox(t.x, t.y, t.w, t.h, this.radiusToken());
                this.placeCaption(t);
            }
        },

        next() {
            this.currentIndex = (this.currentIndex + 1) % this.items.length;
            this.show();
        },

        prev() {
            this.currentIndex = (this.currentIndex - 1 + this.items.length) % this.items.length;
            this.show();
        }
    };

    // Initialize lightbox
    lightbox.init();

    const galleryLazyRegistry = window.__galleryLazyRegistry || { elements: [], galleryLoadingStarted: false };

    // Initialize galleries for Railway, Plants, and Sciviz
    const initGallery = (galleryId, jsonFile, options = {}) => {
        const galleryEl = document.getElementById(galleryId);
        if (!galleryEl) {
            console.log(`Gallery element not found: ${galleryId}`);
            return;
        }

        const isPlants = galleryId === 'plants-gallery';
        const isSciviz = galleryId === 'sciviz-gallery';
        const imgWidth = isPlants ? '180px' : 'auto';
        const imgHeight = isPlants ? '180px' : 'auto';
        const useLazy = options.lazy !== false && !galleryLazyRegistry.galleryLoadingStarted;

        fetch(jsonFile)
            .then(r => r.json())
            .then(items => {
                let sortedItems = [...items];
                let firstItem = null;
                
                // For sciviz: sciviz-01.jpg and sciviz-02.jpg always first, others random
                if (isSciviz) {
                    const firstItem = items.find(item => item.src && item.src.includes('sciviz-01.jpg'));
                    const secondItem = items.find(item => item.src && item.src.includes('sciviz-02.jpg'));
                    const otherItems = items.filter(item => !(item.src && (item.src.includes('sciviz-01.jpg') || item.src.includes('sciviz-02.jpg'))));
                    // Shuffle other items randomly
                    for (let i = otherItems.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [otherItems[i], otherItems[j]] = [otherItems[j], otherItems[i]];
                    }
                    // Create sorted array with first and second items at the beginning
                    sortedItems = [];
                    if (firstItem) sortedItems.push(firstItem);
                    if (secondItem) sortedItems.push(secondItem);
                    sortedItems = [...sortedItems, ...otherItems];
                    
                    // Create first image container separately (outside masonry)
                    if (firstItem) {
                        const firstContainer = document.getElementById('sciviz-first-image');
                        if (firstContainer) {
                            const a = document.createElement('a');
                            a.className = 'pswp-image sciviz-first-item gallery-entrance-anim';
                            a.style.display = 'block';
                            a.style.width = '100%';
                            a.style.borderRadius = 'var(--radius, 24px)';
                            a.style.overflow = 'hidden';
                            a.style.cursor = 'pointer';
                            a.style.marginBottom = '20px';
                            
                            const img = document.createElement('img');
                            if (useLazy) {
                                img.setAttribute('data-src', firstItem.src);
                                galleryLazyRegistry.elements.push(img);
                            } else {
                                img.src = firstItem.src;
                            }
                            img.alt = firstItem.title || '';
                            img.style.width = '100%';
                            img.style.height = 'auto';
                            img.style.display = 'block';
                            
                            a.appendChild(img);
                            
                            if (firstItem.title) {
                                const caption = document.createElement('div');
                                caption.className = 'gallery-caption';
                                caption.textContent = firstItem.title;
                                a.appendChild(caption);
                            }
                            
                            a.addEventListener('click', (e) => {
                                e.preventDefault();
                                lightbox.open(sortedItems, 0, a);
                            });
                            
                            firstContainer.appendChild(a);
                            galleryLazyRegistry.elements.push(a);
                        }
                    }
                    
                    // Create second image container separately (outside masonry)
                    if (secondItem) {
                        const secondContainer = document.getElementById('sciviz-second-image');
                        if (secondContainer) {
                            const a = document.createElement('a');
                            a.className = 'pswp-image sciviz-first-item gallery-entrance-anim';
                            a.style.display = 'block';
                            a.style.width = '100%';
                            a.style.borderRadius = 'var(--radius, 24px)';
                            a.style.overflow = 'hidden';
                            a.style.cursor = 'pointer';
                            a.style.marginBottom = '20px';
                            
                            const img = document.createElement('img');
                            if (useLazy) {
                                img.setAttribute('data-src', secondItem.src);
                                galleryLazyRegistry.elements.push(img);
                            } else {
                                img.src = secondItem.src;
                            }
                            img.alt = secondItem.title || '';
                            img.style.width = '100%';
                            img.style.height = 'auto';
                            img.style.display = 'block';
                            
                            a.appendChild(img);
                            
                            if (secondItem.title) {
                                const caption = document.createElement('div');
                                caption.className = 'gallery-caption';
                                caption.textContent = secondItem.title;
                                a.appendChild(caption);
                            }
                            
                            a.addEventListener('click', (e) => {
                                e.preventDefault();
                                lightbox.open(sortedItems, 1, a);
                            });
                            
                            secondContainer.appendChild(a);
                            galleryLazyRegistry.elements.push(a);
                        }
                    }
                }

                sortedItems.forEach((item, idx) => {
                    // Skip first two items for sciviz (already rendered above)
                    if (isSciviz && (idx === 0 || idx === 1)) return;
                    
                    const a = document.createElement('a');
                    a.className = 'pswp-image gallery-entrance-anim';
                    
                    // Add featured class if item has featured flag
                    if (item.featured) {
                        a.classList.add('featured');
                    }
                    
                    a.style.display = 'inline-block';
                    a.style.overflow = 'hidden';
                    a.style.borderRadius = 'var(--radius, 24px)';
                    a.style.cursor = 'pointer';
                    
                    // Only set explicit dimensions for Plants gallery
                    if (isPlants) {
                        a.style.width = imgWidth;
                        a.style.height = imgHeight;
                    }
                    
                    const img = document.createElement('img');
                    if (useLazy) {
                        img.setAttribute('data-src', item.src);
                        galleryLazyRegistry.elements.push(img);
                    } else {
                        img.src = item.src;
                    }
                    img.alt = item.title || '';
                    img.style.objectFit = isSciviz ? 'contain' : 'cover';
                    img.style.width = '100%';
                    img.style.height = isSciviz ? 'auto' : '100%';
                    
                    a.appendChild(img);
                    
                    // Create caption element for hover effect
                    if (item.title) {
                        const caption = document.createElement('div');
                        caption.className = 'gallery-caption';
                        caption.textContent = item.title;
                        a.appendChild(caption);
                    }
                    
                    // Click handler - adjust index for sciviz
                    a.addEventListener('click', (e) => {
                        e.preventDefault();
                        lightbox.open(sortedItems, idx, a);
                    });
                    
                    galleryEl.appendChild(a);
                    galleryLazyRegistry.elements.push(a);
                });
                console.log(`Loaded ${sortedItems.length} images for ${galleryId}`);
            })
            .catch(err => console.error(`Error loading gallery ${galleryId}:`, err));
    };

    // Load galleries with lazy loading enabled
    initGallery('sciviz-gallery', 'static/assets/gallery/sciviz/list.json', { lazy: true });
    initGallery('railway-gallery', 'static/assets/gallery/railway/list.json', { lazy: true });
    initGallery('plants-gallery', 'static/assets/gallery/plants/list.json', { lazy: true });

    // Fade-in effect on scroll for gallery sections
    const fadeOnScrollElements = document.querySelectorAll('.fade-on-scroll');
    const earlyTriggerElements = document.querySelectorAll('.early-trigger');
    
    // Standard observer options
    const standardObserverOptions = {
        threshold: 0.0, // Trigger as soon as any part of the element is visible
        rootMargin: '200px 0px -100px 0px' // Trigger much earlier: 200px before element enters viewport
    };
    
    // Early trigger observer options (trigger even earlier)
    const earlyObserverOptions = {
        threshold: 0.0, // Trigger as soon as any part of the element is visible
        rootMargin: '300px 0px -100px 0px' // Trigger even earlier: 300px before element enters viewport
    };
    
    const standardObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            } else {
                entry.target.classList.remove('visible');
            }
        });
    }, standardObserverOptions);
    
    const earlyObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            } else {
                entry.target.classList.remove('visible');
            }
        });
    }, earlyObserverOptions);
    
    fadeOnScrollElements.forEach(element => {
        if (!element.classList.contains('early-trigger')) {
            standardObserver.observe(element);
        }
    });
    
    earlyTriggerElements.forEach(element => {
        earlyObserver.observe(element);
    });

    // Top section mouse follow blur effect
    const topSection = document.querySelector('.top-section');
    const videoMask = document.querySelector('.video-mask');

    if (topSection && videoMask) {
        // 初始设置videoMask为可见
        videoMask.style.opacity = '1';
        
        // 鼠标移动事件，更新模糊区域位置
        document.addEventListener('mousemove', (e) => {
            const x = e.clientX;
            const y = e.clientY;
            
            videoMask.style.setProperty('--x', `${x}px`);
            videoMask.style.setProperty('--y', `${y}px`);
        });
    }

    // Scroll effects for video background and sections
    // Use existing heroName variable declared earlier
    const homeSection = document.querySelector('.home-section-with-video-bg');
    const videoBackground = document.querySelector('.top-section-video');
    const videoBackgroundContainer = document.querySelector('.video-background-container');
    const publicationsSection = document.getElementById('publications');

    function handleScroll() {
        if (prefersReducedMotion) {
            if (videoBackground) videoBackground.style.opacity = '1';
            return;
        }
        if (!homeSection || !videoBackground || !publicationsSection) return;
        
        const scrollY = window.scrollY;
        const windowHeight = window.innerHeight;
        
        // Calculate positions
        const homeSectionTop = homeSection.offsetTop;
        const homeSectionHeight = homeSection.offsetHeight;
        const publicationsTop = publicationsSection.offsetTop;
        
        // Calculate when home section is fully visible
        const homeSectionVisible = scrollY >= homeSectionTop - windowHeight;
        const homeSectionFullyVisible = scrollY >= homeSectionTop;
        const nearPublications = scrollY >= publicationsTop - windowHeight * 1.5;
        
        // When near publications, start fading out video background
        if (nearPublications) {
            const fadeOutPercentage = (scrollY - (publicationsTop - windowHeight * 1.5)) / (windowHeight * 0.5);
            const videoOpacity = Math.max(0.7, 1 - fadeOutPercentage); // 最小透明度为0.5，而不是0
            videoBackground.style.opacity = videoOpacity;
            if (videoMask) {
                videoMask.style.opacity = videoOpacity;
            }
        } else {
            videoBackground.style.opacity = '1';
            if (videoMask) {
                videoMask.style.opacity = '1';
            }
        }
    }

    // Add scroll event listener
    window.addEventListener('scroll', handleScroll);
    
    // Call once after DOM is fully loaded to set initial state
    handleScroll();

    // Initialize railway mileage charts
    (function initCharts() {
        if (typeof Chart === 'undefined') {
            console.error('Chart.js is not loaded');
            return;
        }

        var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        var textColor = isDark ? '#e0e0e0' : '#333';
        var subColor = isDark ? '#ffffffff' : '#666';
        var lineLen = 26;
        var animSpeed =0.32;

        var labelPlugin = {
            id: 'doughnutLabels',
            beforeDraw: function(chart) {
                var ctx = chart.ctx;
                var area = chart.chartArea;
                var cx = (area.left + area.right) / 2;
                var cy = (area.top + area.bottom) / 2;
                var title = chart.options._centerTitle;
                if (!title) return;

                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                ctx.font = 'bold 28px sans-serif';
                ctx.fillStyle = textColor;
                ctx.fillText(title.big, cx, cy - 6);

                ctx.font = '13px sans-serif';
                ctx.fillStyle = subColor;
                ctx.fillText(title.small, cx, cy + 18);
            },
            afterDraw: function(chart) {
                var ctx = chart.ctx;
                var meta = chart.getDatasetMeta(0);
                var dataset = chart.data.datasets[0];
                var total = dataset.data.reduce(function(a, b) { return a + b; }, 0);
                var anims = chart._hoverAnims;
                var positions = [];

                function lerp(a, b, t) { return a + (b - a) * t; }

                meta.data.forEach(function(arc, i) {
                    var value = dataset.data[i];
                    if (value === 0) return;

                    var t = anims ? (anims[i] || 0) : 0;
                    var angle = (arc.startAngle + arc.endAngle) / 2;
                    var outerR = arc.outerRadius;

                    var sx = arc.x + Math.cos(angle) * outerR;
                    var sy = arc.y + Math.sin(angle) * outerR;
                    var ex = arc.x + Math.cos(angle) * (outerR + lineLen);
                    var ey = arc.y + Math.sin(angle) * (outerR + lineLen);

                    ctx.beginPath();
                    ctx.moveTo(sx, sy);
                    ctx.lineTo(ex, ey);
                    ctx.strokeStyle = dataset.backgroundColor[i];
                    ctx.lineWidth = lerp(1.5, 3, t);
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.arc(sx, sy, lerp(3, 6, t), 0, Math.PI * 2);
                    ctx.fillStyle = dataset.backgroundColor[i];
                    ctx.fill();

                    var pct = ((value / total) * 100).toFixed(1);
                    var label = chart.data.labels[i];
                    var tx = arc.x + Math.cos(angle) * (outerR + lineLen + lerp(10, 18, t));
                    var ty = arc.y + Math.sin(angle) * (outerR + lineLen);

                    positions.push({ x: tx, y: ty });

                    var isRight = Math.cos(angle) >= 0;
                    ctx.textAlign = isRight ? 'left' : 'right';
                    ctx.textBaseline = 'middle';

                    var labelSize = Math.round(lerp(13,14, t));
                    var valSize = Math.round(lerp(12, 18, t));
                    var rowH = Math.round(lerp(14, 20, t));

                    ctx.font = labelSize + 'px sans-serif';
                    ctx.fillStyle = textColor;
                    ctx.fillText(label, tx, ty - rowH);

                    ctx.font = valSize + 'px sans-serif';
                    ctx.fillStyle = subColor;
                    ctx.fillText(value + ' km', tx, ty);

                    ctx.font = valSize + 'px sans-serif';
                    ctx.fillStyle = subColor;
                    ctx.fillText(pct + '%', tx, ty + rowH);
                });

                chart._labelPositions = positions;
            }
        };

        var tooltipCb = function(ctx) {
            var v = ctx.parsed;
            var total = ctx.dataset.data.reduce(function(a, b) { return a + b; }, 0);
            var pct = ((v / total) * 100).toFixed(1);
            return ctx.label + ': ' + v + ' km (' + pct + '%)';
        };

        var basePadding = { top: 50, bottom: 50, left: 60, right: 60 };

        function bindHover(chartInstance, canvas) {
            var count = chartInstance.data.datasets[0].data.length;
            var targets = new Array(count).fill(0);
            var anims = new Array(count).fill(0);
            chartInstance._hoverAnims = anims;
            var running = false;

            function tick() {
                var changed = false;
                for (var i = 0; i < count; i++) {
                    var diff = targets[i] - anims[i];
                    if (Math.abs(diff) < 0.005) {
                        anims[i] = targets[i];
                    } else {
                        anims[i] += diff * animSpeed;
                        changed = true;
                    }
                }
                if (changed) {
                    chartInstance.draw();
                    requestAnimationFrame(tick);
                } else {
                    running = false;
                }
            }

            function startAnim() {
                if (!running) {
                    running = true;
                    requestAnimationFrame(tick);
                }
            }

            function getHoverIndex(e) {
                var pts = chartInstance.getElementsAtEventForMode(e, 'nearest', { intersect: true }, false);
                if (pts.length) return pts[0].index;

                var labelPositions = chartInstance._labelPositions;
                if (!labelPositions) return -1;

                var rect = canvas.getBoundingClientRect();
                var mx = e.clientX - rect.left;
                var my = e.clientY - rect.top;
                var threshold = 40;

                for (var i = 0; i < labelPositions.length; i++) {
                    var dx = mx - labelPositions[i].x;
                    var dy = my - labelPositions[i].y;
                    if (dx * dx + dy * dy < threshold * threshold) {
                        return i;
                    }
                }
                return -1;
            }

            canvas.addEventListener('mousemove', function(e) {
                var hoverIdx = getHoverIndex(e);
                for (var i = 0; i < count; i++) {
                    targets[i] = (i === hoverIdx) ? 1 : 0;
                }
                startAnim();
            });
            canvas.addEventListener('mouseleave', function() {
                targets.fill(0);
                startAnim();
            });
        }

        var mileageCtx = document.getElementById('mileageChart');
        if (mileageCtx) {
            try {
                var chart1 = new Chart(mileageCtx, {
                    type: 'doughnut',
                    plugins: [labelPlugin],
                    data: {
                        labels: ['高速铁路', '普速铁路'],
                        datasets: [{
                            data: [6758, 3617],
                            backgroundColor: ['#af4949ff', '#4b8f5aff'],
                            borderColor: ['#b03434ff', '#176929ff'],
                            borderWidth: 1,
                            hoverOffset: 12,
                            radius: '73%'
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: '72%',
                        layout: { padding: basePadding },
                        _centerTitle: { big: '10375 km', small: '总运转里程' },
                        plugins: {
                            legend: { display: false },
                            tooltip: { callbacks: { label: tooltipCb } }
                        }
                    }
                });
                bindHover(chart1, mileageCtx);
            } catch (e) {
                console.error('Error creating mileageChart:', e);
            }
        }

        var highSpeedCtx = document.getElementById('highSpeedChart');
        if (highSpeedCtx) {
            try {
                var chart2 = new Chart(highSpeedCtx, {
                    type: 'doughnut',
                    plugins: [labelPlugin],
                    data: {
                        labels: ['已运转高铁', '未运转高铁'],
                        datasets: [{
                            data: [6758, 50400 - 6758],
                            backgroundColor: ['#527fe8ff', '#7e7e7eff'],
                            borderColor: ['#2a36b1', '#484848ff'],
                            borderWidth: 1,
                            hoverOffset: 12,
                            radius: '73%'
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: '72%',
                        layout: { padding: basePadding },
                        _centerTitle: { big: '50400 km', small: '全国高铁总里程' },
                        plugins: {
                            legend: { display: false },
                            tooltip: { callbacks: { label: tooltipCb } }
                        }
                    }
                });
                bindHover(chart2, highSpeedCtx);
            } catch (e) {
                console.error('Error creating highSpeedChart:', e);
            }
        }
    })();

    // Advanced scroll-reveal text animation with GSAP + ScrollTrigger
    function setupScrollAnimation() {
        console.log('setupScrollAnimation called');
        if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
            console.error('GSAP or ScrollTrigger not defined');
            return;
        }

        gsap.registerPlugin(ScrollTrigger);

        if (prefersReducedMotion) {
            console.log('setupScrollAnimation: reduced motion, skipping GSAP animations');
            return;
        }

        const sections = [
            { selector: '#publications', containerId: 'publications-md' }
        ];

        sections.forEach(section => {
            const sectionEl = document.querySelector(section.selector);
            const container = section.containerId ? document.getElementById(section.containerId) : null;

            if (!sectionEl) {
                console.log(`Section ${section.selector} not found`);
                return;
            }

            const targetElements = container ?
                container.querySelectorAll('p, li, span') :
                sectionEl.querySelectorAll('p, li, span');

            console.log(`Section ${section.selector}: found ${targetElements.length} elements`);

            if (targetElements.length === 0) return;

            targetElements.forEach((element, index) => {
                if (!element.textContent.trim()) return;

                element.classList.add('scroll-reveal-init');

                gsap.fromTo(element,
                    { opacity: 0.25 },
                    {
                        opacity: 1,
                        duration: 1,
                        ease: 'none',
                        scrollTrigger: {
                            trigger: element,
                            start: 'top 90%',
                            end: 'top 60%',
                            scrub: true
                        }
                    }
                );
            });
        });
    }

    function setupPubCardReveal() {
        if (prefersReducedMotion) return;
        if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;

        const pubCards = document.querySelectorAll('.pub-card');
        if (pubCards.length === 0) return;

        pubCards.forEach((card, i) => {
            gsap.fromTo(card,
                { opacity: 0, y: 32 },
                {
                    opacity: 1,
                    y: 0,
                    duration: 0.7,
                    delay: i * 0.08,
                    ease: 'power2.out',
                    scrollTrigger: {
                        trigger: card,
                        start: 'top 92%',
                        toggleActions: 'play none none none'
                    }
                }
            );
        });
    }

    setupPubCardReveal();

    // Home subtitle letter hover effect
    function setupHomeSubtitleEffect() {
        const letters = document.querySelectorAll('#home-subtitle .letter');
        letters.forEach(letter => {
            letter.addEventListener('mouseenter', function() {
                this.style.fontVariationSettings = '"wdth" 125, "wght" 700';
                this.style.transform = 'scale(1.1)';
            });
            letter.addEventListener('mouseleave', function() {
                this.style.fontVariationSettings = '"wdth" 100, "wght" 400';
                this.style.transform = 'scale(1)';
            });
        });
    }

    // High-performance Magnetic Hero Letter Effect
    function setupHeroNameEffect() {
        console.log('setupHeroNameEffect called');
        const heroName = document.querySelector('.top-section .hero-name');
        
        if (!heroName) {
            console.log('Hero name not found');
            return;
        }
        
        console.log('Setting up magnetic hero letter effect');
        console.log('Hero name element:', heroName);
        
        // Fix visibility and pointer events
        heroName.style.opacity = '1';
        heroName.style.pointerEvents = 'auto';
        console.log('Fixed hero name visibility and pointer events');
        
        // Force split text into individual letters regardless of existing elements
        console.log('Forcing split of text into letters');
        const text = heroName.textContent;
        console.log('Hero name text:', text);
        heroName.innerHTML = '';
        
        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const span = document.createElement('span');
            span.className = 'hero-letter';
            span.textContent = char;
            span.tabIndex = 0;
            heroName.appendChild(span);
            console.log('Created letter span:', char);
        }
        
        let letters = document.querySelectorAll('.top-section .hero-letter');
        console.log('Letters after splitting:', letters.length);
        
        // Convert NodeList to array
        letters = Array.from(letters);
        console.log('Letters after conversion to array:', letters.length);
        
        console.log('Found letters:', letters.length);
        letters.forEach((letter, index) => {
            console.log('Letter', index, ':', letter.textContent, letter);
        });
        
        // Configuration
        const config = {
            defaultWeight: 100, // 起始字重取最细（变量字轴 wght 下限 300，100 即最细渲染）
            defaultWidth: 100,
            maxWeight: 900,
            maxWidth: 150,
            maxDistance: 200,
            lerpFactor: 0.15
        };
        
        // Initialize letter state
        const letterStates = letters.map(() => ({
            targetWeight: config.defaultWeight,
            targetWidth: config.defaultWidth,
            currentWeight: config.defaultWeight,
            currentWidth: config.defaultWidth
        }));
        
        // Animation loop
        let animationId = null;
        
        function animate() {
            let hasChanges = false;
            
            letters.forEach((letter, index) => {
                const state = letterStates[index];
                
                // Lerp to target values
                const newWeight = state.currentWeight + (state.targetWeight - state.currentWeight) * config.lerpFactor;
                const newWidth = state.currentWidth + (state.targetWidth - state.currentWidth) * config.lerpFactor;
                
                // Check if values have changed significantly
                if (Math.abs(newWeight - state.currentWeight) > 0.1 || Math.abs(newWidth - state.currentWidth) > 0.1) {
                    state.currentWeight = newWeight;
                    state.currentWidth = newWidth;
                    hasChanges = true;
                    
                    // Apply styles using font-variation-settings
                    letter.style.fontVariationSettings = `"wght" ${Math.round(newWeight)}, "wdth" ${Math.round(newWidth)}`;
                    console.log('Applied styles to:', letter.textContent, 'fontVariationSettings:', letter.style.fontVariationSettings);
                }
            });
            
            if (hasChanges) {
                animationId = requestAnimationFrame(animate);
            }
        }
        
        // Mouse move handler
        function handleMouseMove(e) {
            console.log('Mouse move event triggered at:', e.clientX, e.clientY);
            const mouseX = e.clientX;
            const mouseY = e.clientY;
            
            letters.forEach((letter, index) => {
                const rect = letter.getBoundingClientRect();
                console.log('Letter', letter.textContent, 'rect:', rect);
                const letterX = rect.left + rect.width / 2;
                const letterY = rect.top + rect.height / 2;
                
                const dx = mouseX - letterX;
                const dy = mouseY - letterY;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                console.log('Letter', letter.textContent, 'distance:', distance);
                
                if (distance < config.maxDistance) {
                    const intensity = 1 - Math.min(distance / config.maxDistance, 1);
                    const weight = config.defaultWeight + (config.maxWeight - config.defaultWeight) * intensity;
                    const width = config.defaultWidth + (config.maxWidth - config.defaultWidth) * intensity;
                    
                    console.log('Setting target style for:', letter.textContent, 'Distance:', distance, 'Intensity:', intensity, 'Weight:', weight, 'Width:', width);
                    
                    // Update target values
                    letterStates[index].targetWeight = weight;
                    letterStates[index].targetWidth = width;
                } else {
                    // Reset to default
                    console.log('Resetting target style for:', letter.textContent);
                    letterStates[index].targetWeight = config.defaultWeight;
                    letterStates[index].targetWidth = config.defaultWidth;
                }
            });
            
            // Start animation if not already running
            if (!animationId) {
                animationId = requestAnimationFrame(animate);
            }
        }
        
        // Mouse leave handler
        function handleMouseLeave() {
            console.log('Mouse leave event triggered');
            letters.forEach((letter, index) => {
                // Reset to default
                console.log('Resetting target style for:', letter.textContent);
                letterStates[index].targetWeight = config.defaultWeight;
                letterStates[index].targetWidth = config.defaultWidth;
            });
            
            // Start animation if not already running
            if (!animationId) {
                animationId = requestAnimationFrame(animate);
            }
        }
        
        // Add event listeners
        console.log('Adding event listeners to heroName element');
        heroName.addEventListener('mousemove', handleMouseMove);
        heroName.addEventListener('mouseleave', handleMouseLeave);
        
        // Add mouseenter event listener for debugging
        heroName.addEventListener('mouseenter', function(e) {
            console.log('Mouse entered heroName element at:', e.clientX, e.clientY);
        });
        
        console.log('Magnetic hero letter effect initialized');
        console.log('Event listeners added successfully');
        
        // Test the event listeners by triggering a mouseenter event
        console.log('Testing event listeners...');
        const testEvent = new MouseEvent('mouseenter', {
            clientX: 100,
            clientY: 100,
            bubbles: true,
            cancelable: true
        });
        heroName.dispatchEvent(testEvent);
    }

    // Setup test hero name effect (now used for the main hero name)
    function setupTestHeroNameEffect() {
        console.log('setupTestHeroNameEffect called');
        const heroName = document.querySelector('.top-section .test-hero-name');
        
        if (!heroName) {
            console.log('Test hero name not found');
            return;
        }
        
        console.log('Setting up test magnetic hero letter effect');
        console.log('Test hero name element:', heroName);
        
        // Fix visibility and pointer events
        heroName.style.opacity = '1';
        heroName.style.pointerEvents = 'auto';
        console.log('Fixed test hero name visibility and pointer events');
        
        // Force split text into individual letters
        console.log('Forcing split of test text into letters');
        const text = heroName.textContent;
        console.log('Test hero name text:', text);
        heroName.innerHTML = '';
        
        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const span = document.createElement('span');
            span.className = 'test-hero-letter';
            span.textContent = char;
            span.tabIndex = 0;
            heroName.appendChild(span);
            console.log('Created test letter span:', char);
        }
        
        let letters = document.querySelectorAll('.top-section .test-hero-letter');
        console.log('Test letters after splitting:', letters.length);
        
        // Convert NodeList to array
        letters = Array.from(letters);
        console.log('Test letters after conversion to array:', letters.length);
        
        // Log each letter
        letters.forEach((letter, index) => {
            console.log('Test letter', index, ':', letter.textContent, letter);
        });
        
        // Configuration
        const config = {
            defaultWeight: 300,
            defaultWidth: 100,
            maxWeight: 800,
            maxWidth: 130,
            maxDistance: 200,
            lerpFactor: 0.15,
            falloffPower: 2
        };
        
        // Initialize letter state
        const letterStates = letters.map(() => ({
            targetWeight: config.defaultWeight,
            targetWidth: config.defaultWidth,
            currentWeight: config.defaultWeight,
            currentWidth: config.defaultWidth
        }));
        
        // Animation loop
        let animationId = null;
        
        function animate() {
            let hasChanges = false;
            
            letters.forEach((letter, index) => {
                const state = letterStates[index];
                
                // Lerp to target values
                const newWeight = state.currentWeight + (state.targetWeight - state.currentWeight) * config.lerpFactor;
                const newWidth = state.currentWidth + (state.targetWidth - state.currentWidth) * config.lerpFactor;
                
                // Check if values have changed significantly
                if (Math.abs(newWeight - state.currentWeight) > 0.1 || Math.abs(newWidth - state.currentWidth) > 0.1) {
                    state.currentWeight = newWeight;
                    state.currentWidth = newWidth;
                    hasChanges = true;
                    
                    // Apply styles using font-variation-settings
                    letter.style.fontVariationSettings = `"wght" ${Math.round(newWeight)}, "wdth" ${Math.round(newWidth)}`;
                    console.log('Applied test styles to:', letter.textContent, 'fontVariationSettings:', letter.style.fontVariationSettings);
                }
            });
            
            if (hasChanges) {
                animationId = requestAnimationFrame(animate);
            }
        }
        
        // Mouse move handler
        function handleMouseMove(e) {
            console.log('Test mouse move event triggered at:', e.clientX, e.clientY);
            const mouseX = e.clientX;
            const mouseY = e.clientY;
            
            letters.forEach((letter, index) => {
                const rect = letter.getBoundingClientRect();
                console.log('Test letter', letter.textContent, 'rect:', rect);
                const letterX = rect.left + rect.width / 2;
                const letterY = rect.top + rect.height / 2;
                
                const dx = mouseX - letterX;
                const dy = mouseY - letterY;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                console.log('Test letter', letter.textContent, 'distance:', distance);
                
                if (distance < config.maxDistance) {
                    const intensity = 1 - Math.min(distance / config.maxDistance, 1);
                    const weight = config.defaultWeight + (config.maxWeight - config.defaultWeight) * intensity;
                    const width = config.defaultWidth + (config.maxWidth - config.defaultWidth) * intensity;
                    
                    console.log('Setting target test style for:', letter.textContent, 'Distance:', distance, 'Intensity:', intensity, 'Weight:', weight, 'Width:', width);
                    
                    // Update target values
                    letterStates[index].targetWeight = weight;
                    letterStates[index].targetWidth = width;
                } else {
                    // Reset to default
                    console.log('Resetting target test style for:', letter.textContent);
                    letterStates[index].targetWeight = config.defaultWeight;
                    letterStates[index].targetWidth = config.defaultWidth;
                }
            });
            
            // Start animation if not already running
            if (!animationId) {
                animationId = requestAnimationFrame(animate);
            }
        }
        
        // Mouse leave handler
        function handleMouseLeave() {
            console.log('Test mouse leave event triggered');
            letters.forEach((letter, index) => {
                // Reset to default
                console.log('Resetting target test style for:', letter.textContent);
                letterStates[index].targetWeight = config.defaultWeight;
                letterStates[index].targetWidth = config.defaultWidth;
            });
            
            // Start animation if not already running
            if (!animationId) {
                animationId = requestAnimationFrame(animate);
            }
        }
        
        // Add event listeners
        console.log('Adding event listeners to test heroName element');
        heroName.addEventListener('mousemove', handleMouseMove);
        heroName.addEventListener('mouseleave', handleMouseLeave);
        
        // Add mouseenter event listener for debugging
        heroName.addEventListener('mouseenter', function(e) {
            console.log('Test mouse entered heroName element at:', e.clientX, e.clientY);
        });
        
        console.log('Test magnetic hero letter effect initialized');
        console.log('Test event listeners added successfully');
        
        // Test the event listeners by triggering a mouseenter event
        console.log('Testing test event listeners...');
        const testEvent = new MouseEvent('mouseenter', {
            clientX: 100,
            clientY: 100,
            bubbles: true,
            cancelable: true
        });
        heroName.dispatchEvent(testEvent);
    }

    // Setup new hero name effect
    function setupNewHeroNameEffect() {
        console.log('setupNewHeroNameEffect called');
        
        // Get the parent section instead of the text container
        const heroSection = document.querySelector('.new-hero-section');
        const heroName = document.querySelector('.new-hero-letter');
        
        if (!heroName || !heroSection) {
            console.log('New hero name or section not found');
            return;
        }

        if (prefersReducedMotion) {
            console.log('Magnetic hero effect: reduced motion, skipping');
            heroName.style.opacity = '1';
            return;
        }
        
        console.log('Setting up new magnetic hero letter effect');
        console.log('New hero name element:', heroName);
        console.log('New hero section element:', heroSection);

        if (!window.heroAnimationReady) {
            heroName.style.opacity = '0';
            console.log('Hero animation not ready, keeping opacity 0');
        } else {
            heroName.style.opacity = '1';
            console.log('Hero animation ready, setting opacity 1');
        }
        heroName.style.pointerEvents = 'auto';
        console.log('Fixed new hero name visibility and pointer events');
        
        // Force split text into individual letters
        console.log('Forcing split of new text into letters');
        // innerText 会保留标记里的 <br> 换行（textContent 会丢掉），
        // 因此「LUO」与「RUIHAO」能各自成行，同时仍是逐字母 span
        const text = heroName.innerText || heroName.textContent;
        console.log('New hero name text:', text);
        heroName.innerHTML = '';

        // 按词分行：第一行只放第一个词，其余词另起一行（词间用 <br> 断行，
        // 仍然是逐个字母的 span，class / tabIndex / 事件绑定完全不变）
        const words = text.trim().split(/\s+/).filter(Boolean);

        words.forEach((word, wordIndex) => {
            if (wordIndex > 0) {
                heroName.appendChild(document.createElement('br'));
            }
            for (let i = 0; i < word.length; i++) {
                const char = word[i];
                const span = document.createElement('span');
                span.className = 'new-hero-letter-span';
                span.textContent = char;
                span.tabIndex = 0;
                heroName.appendChild(span);
                console.log('Created new letter span:', char);
            }
        });
        
        let letters = document.querySelectorAll('.new-hero-letter-span');
        console.log('New letters after splitting:', letters.length);
        
        // Convert NodeList to array
        letters = Array.from(letters);
        console.log('New letters after conversion to array:', letters.length);
        
        // Log each letter
        letters.forEach((letter, index) => {
            console.log('New letter', index, ':', letter.textContent, letter);
        });
        
        // Configuration
        const config = {
            defaultWeight: 100, // 起始字重取最细（变量字轴 wght 下限 300，100 即最细渲染）
            defaultWidth: 87.5,
            maxWeight: 800,
            maxWidth: 150,
            maxDistance: 300,
            lerpFactor: 0.55,
            defaultFontSize: 100, // 100% (默认字体大小)
            maxFontSize: 135,     // 120% (最大字体大小)
            defaultSkew: -10,     // 默认倾斜角度 (-10deg)
            maxSkew: 0            // 最大倾斜角度 (0deg)
        };
        
        // Initialize letter state
        const letterStates = letters.map(() => ({
            targetWeight: config.defaultWeight,
            targetWidth: config.defaultWidth,
            currentWeight: config.defaultWeight,
            currentWidth: config.defaultWidth,
            targetFontSize: config.defaultFontSize,
            currentFontSize: config.defaultFontSize,
            targetSkew: config.defaultSkew,
            currentSkew: config.defaultSkew
        }));
        
        // Animation state
        let animationId = null;
        let isMouseInSection = false;
        let heroAnimationCompleted = false;
        
        // Check if hero entrance animation has completed
        function checkHeroAnimationReady() {
            if (window.heroAnimationReady) {
                setTimeout(function() {
                    heroAnimationCompleted = true;
                }, 1500); // Wait 1.5s for entrance animation to complete
            } else {
                setTimeout(checkHeroAnimationReady, 100);
            }
        }
        checkHeroAnimationReady();
        
        // Always keep animation running, but change target values based on mouse position
        function animate() {
            let hasChanges = false;
            
            letters.forEach((letter, index) => {
                const state = letterStates[index];
                
                // Lerp to target values
                const newWeight = state.currentWeight + (state.targetWeight - state.currentWeight) * config.lerpFactor;
                const newWidth = state.currentWidth + (state.targetWidth - state.currentWidth) * config.lerpFactor;
                const newFontSize = state.currentFontSize + (state.targetFontSize - state.currentFontSize) * config.lerpFactor;
                const newSkew = state.currentSkew + (state.targetSkew - state.currentSkew) * config.lerpFactor;
                
                // Check if values have changed significantly
                if (Math.abs(newWeight - state.currentWeight) > 0.1 || Math.abs(newWidth - state.currentWidth) > 0.1 || Math.abs(newFontSize - state.currentFontSize) > 0.1 || Math.abs(newSkew - state.currentSkew) > 0.1) {
                    state.currentWeight = newWeight;
                    state.currentWidth = newWidth;
                    state.currentFontSize = newFontSize;
                    state.currentSkew = newSkew;
                    hasChanges = true;
                    
                    // Apply styles using font-variation-settings
                    letter.style.fontVariationSettings = `"wght" ${Math.round(newWeight)}, "wdth" ${Math.round(newWidth)}`;
                    // Apply font size
                    letter.style.fontSize = `${Math.round(newFontSize)}%`;
                    // Apply skew only if hero animation has completed
                    if (heroAnimationCompleted) {
                        letter.style.transform = `skew(${Math.round(newSkew)}deg)`;
                    }
                }
            });
            
            if (hasChanges) {
                animationId = requestAnimationFrame(animate);
            } else {
                animationId = null;
            }
        }
        
        // Mouse move handler - attached to the section
        function handleMouseMove(e) {
            const mouseX = e.clientX;
            const mouseY = e.clientY;
            
            letters.forEach((letter, index) => {
                const rect = letter.getBoundingClientRect();
                const letterX = rect.left + rect.width / 2;
                const letterY = rect.top + rect.height / 2;
                
                const dx = mouseX - letterX;
                const dy = mouseY - letterY;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < config.maxDistance) {
                    const intensity = 1 - Math.min(distance / config.maxDistance, 1);
                    const weight = config.defaultWeight + (config.maxWeight - config.defaultWeight) * intensity;
                    const width = config.defaultWidth + (config.maxWidth - config.defaultWidth) * intensity;
                    const fontSize = config.defaultFontSize + (config.maxFontSize - config.defaultFontSize) * intensity;
                    const skew = config.defaultSkew + (config.maxSkew - config.defaultSkew) * intensity;
                    
                    // Update target values
                    letterStates[index].targetWeight = weight;
                    letterStates[index].targetWidth = width;
                    letterStates[index].targetFontSize = fontSize;
                    letterStates[index].targetSkew = skew;
                } else {
                    // Reset to default
                    letterStates[index].targetWeight = config.defaultWeight;
                    letterStates[index].targetWidth = config.defaultWidth;
                    letterStates[index].targetFontSize = config.defaultFontSize;
                    letterStates[index].targetSkew = config.defaultSkew;
                }
            });
            
            // Start animation if not already running
            if (!animationId) {
                animationId = requestAnimationFrame(animate);
            }
        }
        
        // Mouse enter handler - attached to the section
        function handleMouseEnter(e) {
            // Only activate if entering from outside the section
            if (!isMouseInSection) {
                console.log('Mouse entered section');
                isMouseInSection = true;
            }
        }
        
        // Mouse leave handler - attached to the section
        function handleMouseLeave(e) {
            // Only deactivate if actually leaving the section
            if (e.relatedTarget && !heroSection.contains(e.relatedTarget)) {
                console.log('Mouse left section');
                isMouseInSection = false;
                
                // Reset all letters to default
                letters.forEach((letter, index) => {
                    letterStates[index].targetWeight = config.defaultWeight;
                    letterStates[index].targetWidth = config.defaultWidth;
                    letterStates[index].targetFontSize = config.defaultFontSize;
                    letterStates[index].targetSkew = config.defaultSkew;
                });
                
                // Start animation to reset styles
                if (!animationId) {
                    animationId = requestAnimationFrame(animate);
                }
            }
        }
        
        // Scroll handler to check if element is in viewport
        function handleScroll() {
            const rect = heroSection.getBoundingClientRect();
            const isInViewport = (
                rect.top < window.innerHeight &&
                rect.bottom > 0
            );
            
            if (!isInViewport && isMouseInSection) {
                console.log('Section out of viewport, deactivating');
                isMouseInSection = false;
                
                // Reset all letters to default
                letters.forEach((letter, index) => {
                    letterStates[index].targetWeight = config.defaultWeight;
                    letterStates[index].targetWidth = config.defaultWidth;
                    letterStates[index].targetFontSize = config.defaultFontSize;
                    letterStates[index].targetSkew = config.defaultSkew;
                });
                
                // Start animation to reset styles
                if (!animationId) {
                    animationId = requestAnimationFrame(animate);
                }
            }
        }
        
        // Add event listeners to the section instead of the text container
        console.log('Adding event listeners to heroSection element');
        heroSection.addEventListener('mousemove', handleMouseMove);
        heroSection.addEventListener('mouseenter', handleMouseEnter);
        heroSection.addEventListener('mouseleave', handleMouseLeave);
        window.addEventListener('scroll', handleScroll);
        
        console.log('New magnetic hero letter effect initialized');
        console.log('Event listeners added to section element');
    }

    // Hero name scroll dissolve — as the name exits the top of the page on scroll
    // it fades, blurs and stretches horizontally, dissolving naturally like the
    // home-section text. The spread uses transform: scaleX so the name never wraps.
    function setupHeroScrollFade() {
        const heroName = document.querySelector('.new-hero-letter');
        if (!heroName || prefersReducedMotion) return;

        const MAX_BLUR = 12;        // px
        const MAX_SCALE = 0.4;      // horizontal stretch at full fade

        let nameTopDoc = 0;
        let nameHeight = 1;
        let ticking = false;

        function measure() {
            const rect = heroName.getBoundingClientRect();
            nameTopDoc = rect.top + (window.scrollY || window.pageYOffset || 0);
            nameHeight = rect.height || 1;
        }

        function update() {
            ticking = false;
            const scrollY = window.scrollY || window.pageYOffset || 0;
            const vh = window.innerHeight;
            // Current viewport top of the name.
            const rectTop = nameTopDoc - scrollY;
            // Only start dissolving once the name is near the top of the viewport.
            const startY = vh * 0.15;
            const endY = -nameHeight;
            const span = startY - endY;
            let p = span > 0 ? (startY - rectTop) / span : 1;
            p = Math.max(0, Math.min(1, p));
            // Ease-in: stays crisp until it is close to the top, then dissolves.
            const progress = p * p;

            heroName.style.transition = 'none';
            heroName.style.opacity = String(1 - progress);
            heroName.style.filter = progress > 0.001
                ? 'blur(' + (progress * MAX_BLUR).toFixed(2) + 'px)'
                : '';
            // Horizontal spread via transform — no layout change, so the name can
            // never wrap onto a second line. Stretches leftward from its right edge.
            heroName.style.transformOrigin = 'right center';
            heroName.style.transform = progress > 0.001
                ? 'scaleX(' + (1 + progress * MAX_SCALE).toFixed(3) + ')'
                : '';
        }

        function onScroll() {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(update);
        }

        window.addEventListener('resize', function () { measure(); onScroll(); }, { passive: true });
        window.addEventListener('scroll', onScroll, { passive: true });

        measure();
        update();
    }

    // Home section text scroll dissolve — per block, so the topmost line leaves
    // (fades + blurs + stretches horizontally + dissolves its frosted band) first,
    // then the following blocks in order. The spread uses transform: scaleX, so it
    // never reflows the text on any screen width.
    function setupHomeSectionFade() {
        const section = document.querySelector('.home-section-with-video-bg');
        if (!section || prefersReducedMotion) return;
        if (section.dataset.homeFadeBound === '1') return;
        section.dataset.homeFadeBound = '1';

        const MAX_BLUR = 10;        // px
        const MAX_SCALE = 0.45;     // horizontal stretch (scaleX) at full fade

        const items = [];
        let ticking = false;

        function measure() {
            const scrollY = window.scrollY || window.pageYOffset || 0;
            items.forEach(function (item) {
                const r = item.el.getBoundingClientRect();
                item.absTop = r.top + scrollY;
                item.last = '';   // force a style refresh after re-measuring
            });
        }

        function collect() {
            items.length = 0;
            const header = section.querySelector('header');
            if (header) {
                header.querySelectorAll('.home-video-note, #home-subtitle').forEach(function (el) {
                    items.push({ el: el, entry: false, last: '' });
                });
            }
            section.querySelectorAll('#home-md > p, #home-md > h4').forEach(function (el) {
                items.push({ el: el, entry: true, last: '' });
            });
            measure();
        }

        function update() {
            ticking = false;
            const scrollY = window.scrollY || window.pageYOffset || 0;
            const vh = window.innerHeight;

            items.forEach(function (item) {
                const el = item.el;
                const rectTop = item.absTop - scrollY;

                // Exit: only dissolve once the block is near the top of the viewport.
                let exitP = (vh * 0.15 - rectTop) / (vh * 0.30);
                exitP = exitP < 0 ? 0 : exitP > 1 ? 1 : exitP;

                // Entry (body blocks only): gentle reveal from the bottom.
                let entryOpacity = 1;
                if (item.entry) {
                    let entryP = (vh * 0.9 - rectTop) / (vh * 0.3);
                    entryP = entryP < 0 ? 0 : entryP > 1 ? 1 : entryP;
                    entryOpacity = 0.25 + 0.75 * entryP;
                }

                const key = Math.round(entryOpacity * 100) + '|' + Math.round(exitP * 100);
                if (key === item.last) return;   // skip unchanged frames
                item.last = key;

                el.style.opacity = String(Math.min(entryOpacity, 1 - exitP));
                el.style.filter = exitP > 0.02
                    ? 'blur(' + (exitP * MAX_BLUR).toFixed(2) + 'px)'
                    : '';
                // Horizontal spread via transform — never affects layout, so the
                // text can never reflow. The block's box stays put; the rendered
                // text stretches outward from the left edge and may overflow the
                // screen edge, which is clipped.
                el.style.transformOrigin = 'left center';
                el.style.transform = exitP > 0.001
                    ? 'scaleX(' + (1 + exitP * MAX_SCALE).toFixed(3) + ')'
                    : '';
                // Frosted band clears a little ahead of the text.
                el.style.setProperty('--band-fade', Math.max(0, 1 - exitP * 1.15).toFixed(3));
            });
        }

        function onScroll() {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(update);
        }

        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', function () { measure(); onScroll(); }, { passive: true });

        collect();
        update();
    }

    // ------------------------------------------------------------------
    // 首页时间线 CATL 链接：终端式逐字打字 hover 动效
    //   · 占位块 .catl-typer 的宽度 W（单位：字符格，1 格 = 字宽 + 字距）由
    //     rAF 逐帧连续改写，所以后面的 ", Ningde" 被平滑推动；已显示字符数
    //     恒为 clamp(floor(W) - 1, 0, 45)：W 每越过一个整数格才多露出一个字，
    //     反向收回时同样按格递减，因此永远不会出现文字重叠或残影。
    //   · 光标是绝对定位的白色方块，落在第 count 格（不参与布局）。
    //   · 正向：光标格 0→1ch（160ms）→ 闪一次（灭 130ms、亮 140ms）→
    //     逐字打出 45 个字符（760ms，约 17ms/字），总时长约 1.19s < 2s。
    //   · 反向（mouseleave）：光标立即隐藏，W 在 330ms 内线性收回（更快），
    //     途中重新移入会从当前 W 接着正向走；重复进入不会重复建节点或累加偏移。
    //   · 窄屏（<992px，与导航折叠同一断点）与不支持 hover 的触屏设备不绑定。
    // ------------------------------------------------------------------
    function setupCatlTerminalTyping() {
        const link = document.getElementById('home-catl-link');
        if (!link || link.dataset.catlTerminal === '1') return;
        const typer = link.querySelector('.catl-typer');
        const typed = link.querySelector('.catl-typed');
        const caret = link.querySelector('.catl-caret');
        if (!typer || !typed || !caret) return;

        const TEXT = ", the World's Largest EV Battery Manufacturer";
        const N = TEXT.length;              // 45
        if (!N) return;
        link.dataset.catlTerminal = '1';

        // 窄屏（<992px）与触屏/无 hover 设备不启用
        const mq = window.matchMedia('(min-width: 992px) and (hover: hover) and (pointer: fine)');

        const GROW_MS = 160;        // 光标格 0 → 1ch（把后文平滑推开一格）
        const BLINK_OFF_MS = 130;   // 闪烁一次：亮 → 灭
        const BLINK_ON_MS = 140;    //          灭 → 亮（亮起后立即开始打字）
        const TYPE_MS = 760;        // 45 字逐字打完 ≈ 17ms/字
        const RETRACT_MS = 330;     // 移开后整段收回（比正向更快）

        let cellPx = 0;             // 一个字符格（字宽 + 字距）的像素宽度
        let W = 0;                  // 占位宽度，单位：字符格
        let phase = 'idle';         // idle | grow | blink-off | blink-on | typing | done | out
        let phaseStart = 0;
        let Wstart = 0;
        let typingMs = 0;
        let outMs = 0;
        let rafId = 0;

        function measureCell() {
            // 用与正文同样的字体/字距量出「一个字符格」：10 个 0 的宽度 / 10
            const probe = document.createElement('span');
            probe.textContent = '0000000000';
            probe.setAttribute('aria-hidden', 'true');
            probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;pointer-events:none;';
            typer.appendChild(probe);
            const w = probe.getBoundingClientRect().width;
            probe.remove();
            cellPx = w ? w / 10 : 0;
            if (!cellPx) {
                const cs = window.getComputedStyle(typed);
                cellPx = (parseFloat(cs.fontSize) || 16) * 0.6 + (parseFloat(cs.letterSpacing) || 0);
            }
        }

        function visibleCount() {
            const c = Math.floor(W + 1e-6) - 1;
            return c < 0 ? 0 : (c > N ? N : c);
        }

        function render() {
            const c = visibleCount();
            const s = TEXT.slice(0, c);
            if (typed.textContent !== s) typed.textContent = s;
            typer.style.width = (W * cellPx).toFixed(2) + 'px';
            link.style.setProperty('--catl-cell', (c * cellPx).toFixed(2) + 'px');
            const showCaret = phase === 'grow' || phase === 'blink-on' || phase === 'typing' || phase === 'done';
            caret.style.opacity = showCaret ? '1' : '0';
        }

        function reset() {
            if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
            W = 0;
            phase = 'idle';
            typed.textContent = '';
            typer.style.width = '';
            link.style.removeProperty('--catl-cell');
            caret.style.opacity = '';
            link.classList.remove('is-active');
        }

        function tick(now) {
            rafId = 0;
            if (!mq.matches) { reset(); return; }
            const t = now - phaseStart;

            if (phase === 'grow') {
                // 光标出现：占位 0 → 1ch，ease-out，把 ", Ningde" 平滑推开一格
                const p = Math.min(1, t / GROW_MS);
                const e = 1 - Math.pow(1 - p, 3);
                W = Wstart + (1 - Wstart) * e;
                if (p >= 1) { W = 1; phase = 'blink-off'; phaseStart = now; }
            } else if (phase === 'blink-off') {
                // 闪烁一次：灭
                if (t >= BLINK_OFF_MS) { phase = 'blink-on'; phaseStart = now; }
            } else if (phase === 'blink-on') {
                // 闪烁一次：亮 → 亮起后立即开始打字
                if (t >= BLINK_ON_MS) {
                    phase = 'typing';
                    phaseStart = now;
                    Wstart = W;
                    typingMs = Math.max(120, TYPE_MS * (N + 1 - Wstart) / N);
                }
            } else if (phase === 'typing') {
                // 逐字打字：占位从 1ch 线性长到 (N+1)ch（末尾留一格给光标）
                const p = Math.min(1, t / typingMs);
                W = Wstart + (N + 1 - Wstart) * p;
                if (p >= 1) { W = N + 1; phase = 'done'; }
            } else if (phase === 'out') {
                // 反向收回：占位线性回落到 0，字符按格逐个消失
                const p = Math.min(1, t / outMs);
                W = Wstart * (1 - p);
                if (p >= 1) {
                    W = 0;
                    render();
                    reset();
                    return;
                }
            } else {
                return;
            }

            render();
            if (phase !== 'done') rafId = requestAnimationFrame(tick);
        }

        function onEnter() {
            if (!mq.matches) return;
            const now = performance.now();
            link.classList.add('is-active');
            measureCell();
            if (W >= N + 1) {
                // 已经完整打出（或收回途中还来不及变化）：只把光标亮回来
                phase = 'done';
                render();
                return;
            }
            if (phase === 'grow' || phase === 'blink-off' || phase === 'blink-on' || phase === 'typing') return;
            // idle 或收回途中（out）：从当前 W 继续正向
            if (W < 1) {
                phase = 'grow';
                Wstart = W;
            } else {
                phase = 'blink-off';
            }
            phaseStart = now;
            render();
            if (!rafId) rafId = requestAnimationFrame(tick);
        }

        function onLeave() {
            if (phase === 'idle' || phase === 'out') return;
            const now = performance.now();
            Wstart = W;
            phase = 'out';
            phaseStart = now;
            outMs = Math.max(120, RETRACT_MS * (W / (N + 1)));
            caret.style.opacity = '0';
            if (!rafId) rafId = requestAnimationFrame(tick);
        }

        link.addEventListener('mouseenter', onEnter);
        link.addEventListener('mouseleave', onLeave);

        const onMqChange = function () { if (!mq.matches) reset(); };
        if (mq.addEventListener) mq.addEventListener('change', onMqChange);
        else if (mq.addListener) mq.addListener(onMqChange);

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function () {
                if (phase !== 'idle') { measureCell(); render(); }
            });
        }
    }

    // Collapsible railway news — show the first 4 items with a gradient fade,
    // expand on click (or via the toggle button).
    function setupRailwayTimelineCollapse() {
        const collapse = document.getElementById('railwayTimelineCollapse');
        const toggle = document.getElementById('railwayTimelineToggle');
        if (!collapse || !toggle) return;
        const list = collapse.querySelector('.railway-timeline');
        if (!list) return;
        const items = list.querySelectorAll('.timeline-item');
        const SHOW = 4;
        const PEEK = 44;   // px of the next item showing through the fade
        const toggleText = toggle.querySelector('.timeline-toggle-text') || toggle;

        if (items.length <= SHOW) {
            toggle.style.display = 'none';
            collapse.classList.remove('is-collapsed');
            collapse.style.maxHeight = 'none';
            return;
        }

        let collapsedH = 0;
        let expanded = false;

        function fullHeight() {
            return list.scrollHeight;
        }

        function measure() {
            const fourth = items[SHOW - 1];
            collapsedH = fourth.offsetTop + fourth.offsetHeight + PEEK;
            collapse.style.setProperty('--timeline-collapsed-h', collapsedH + 'px');
            collapse.style.maxHeight = (expanded ? fullHeight() : collapsedH) + 'px';
        }

        function setExpanded(next) {
            expanded = next;
            if (expanded) {
                collapse.classList.remove('is-collapsed');
                collapse.style.maxHeight = fullHeight() + 'px';
                toggle.setAttribute('aria-expanded', 'true');
                if (toggleText) toggleText.textContent = '收起';
            } else {
                collapse.classList.add('is-collapsed');
                collapse.style.maxHeight = collapsedH + 'px';
                toggle.setAttribute('aria-expanded', 'false');
                if (toggleText) toggleText.textContent = '展开全部';
            }
        }

        // Snap to the measured collapsed height on load (no animation flash).
        collapse.style.transition = 'none';
        collapse.classList.add('is-collapsed');
        measure();
        void collapse.offsetHeight;
        collapse.style.transition = '';

        collapse.addEventListener('click', function () {
            if (!expanded) setExpanded(true);
        });
        toggle.addEventListener('click', function (e) {
            e.preventDefault();
            setExpanded(!expanded);
        });
        window.addEventListener('resize', measure, { passive: true });
        window.addEventListener('load', measure, { passive: true });
    }

    // Initialize all effects
    setupScrollAnimation();
    // setupHomeSubtitleEffect(); // Disabled to test CSS hover
    setupHeroNameEffect();
    setupTestHeroNameEffect();
    setupNewHeroNameEffect();
    setupHeroScrollFade();
    setupRailwayTimelineCollapse();

});
