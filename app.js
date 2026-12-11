// Mobile menu: the three bars twist into a double helix as the menu opens
{
    const menu = document.querySelector('#mobile-menu');
    const menuLinks = document.querySelector('.navbar__menu');
    const svg = menu.querySelector('.helix-icon');
    const strandA = svg.querySelector('.helix-icon__a');
    const strandB = svg.querySelector('.helix-icon__b');
    const mid = svg.querySelector('.helix-icon__mid');
    const rungs = svg.querySelector('.helix-icon__rungs');
    const NS = 'http://www.w3.org/2000/svg';
    const X0 = 3, X1 = 25, MID = 14, AMP = 7;
    const RUNG_X = [5.5, 9.5, 18.5, 22.5];
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const rungEls = RUNG_X.map(function() {
        const l = document.createElementNS(NS, 'line');
        rungs.appendChild(l);
        return l;
    });

    // t = 0 is the three-bar icon, t = 1 is the helix
    function draw(t) {
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const twist = -Math.PI * (1 - e);
        function wave(x) { return Math.sin(2 * Math.PI * (x - X0) / (X1 - X0) + twist); }
        function ya(x) { return (MID - AMP) * (1 - e) + (MID - AMP * wave(x)) * e; }
        function yb(x) { return (MID + AMP) * (1 - e) + (MID + AMP * wave(x)) * e; }
        let a = '', b = '';
        for (let i = 0; i <= 24; i++) {
            const x = X0 + (X1 - X0) * i / 24;
            a += (i ? ' L' : 'M') + x.toFixed(2) + ' ' + ya(x).toFixed(2);
            b += (i ? ' L' : 'M') + x.toFixed(2) + ' ' + yb(x).toFixed(2);
        }
        strandA.setAttribute('d', a);
        strandB.setAttribute('d', b);
        mid.style.opacity = Math.max(0, 1 - e * 2);
        rungEls.forEach(function(l, i) {
            const x = RUNG_X[i];
            l.setAttribute('x1', x); l.setAttribute('x2', x);
            l.setAttribute('y1', ya(x).toFixed(2)); l.setAttribute('y2', yb(x).toFixed(2));
            l.style.opacity = Math.max(0, e * 2 - 1);
        });
    }

    let t = 0, target = 0, frame = null, last = 0;
    const DURATION = 650;
    function step(now) {
        const dt = last ? now - last : 16;
        last = now;
        t = target > t ? Math.min(target, t + dt / DURATION) : Math.max(target, t - dt / DURATION);
        draw(t);
        frame = t === target ? null : requestAnimationFrame(step);
        if (!frame) last = 0;
    }

    function toggle() {
        const open = !menu.classList.contains('is-active');
        menu.classList.toggle('is-active', open);
        menuLinks.classList.toggle('active', open);
        menu.setAttribute('aria-expanded', open);
        menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        target = open ? 1 : 0;
        if (reduce) { t = target; draw(t); return; }
        if (!frame) frame = requestAnimationFrame(step);
    }

    menu.addEventListener('click', toggle);
    menu.addEventListener('keydown', function(ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); }
    });
    draw(0);
}

// News page: filter posts by category
{
    const filters = document.querySelectorAll('.news__filter');
    const posts = document.querySelectorAll('.post');
    const empty = document.querySelector('.news__empty');

    filters.forEach(function(btn) {
        btn.addEventListener('click', function() {
            const cat = btn.dataset.cat;
            filters.forEach(function(b) {
                b.classList.toggle('is-active', b === btn);
                b.setAttribute('aria-pressed', b === btn);
            });
            let shown = 0;
            posts.forEach(function(p) {
                const match = cat === 'all' || p.dataset.cat === cat;
                p.hidden = !match;
                if (match) shown++;
            });
            if (empty) empty.hidden = shown > 0;
        });
    });
}


// Home page: X-inactivation, played on a loop.
// The second X starts active; the RNA spreads out from near the centromere and coats it,
// proteins are recruited along the RNA, then the chromosome shrinks and turns grey.
{
    const scope = document.querySelector('.scope');
    const xa = document.querySelector('.xi-active');
    const xb = document.querySelector('.xi-barr');
    const coils = document.querySelectorAll('.coil');
    const back = document.querySelector('.xist--back');
    const glow = document.querySelector('.xist--glow');
    const front = document.querySelector('.xist--front');
    const beads = document.querySelector('.xist__beads');
    const layer = document.querySelector('.proteins');
    if (scope && xa && xb && back && glow && front && beads && layer) {
        const NS = 'http://www.w3.org/2000/svg';
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const stop1 = document.querySelector('.xi-stop1');
        const stop2 = document.querySelector('.xi-stop2');
        const glows = xa.querySelectorAll('.xi-glow');
        const shines = xa.querySelectorAll('.xi-shine');
        xb.style.display = 'none';
        const rgb = function(str) {
            const m = str.match(/\d+(\.\d+)?/g) || [37, 99, 235];
            return [+m[0], +m[1], +m[2]];
        };
        const c1 = rgb(getComputedStyle(stop1).stopColor);
        const c2 = rgb(getComputedStyle(stop2).stopColor);
        const GREY = [125, 142, 163];
        const mix = function(a, b, t) {
            return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
        };

        // timeline, in ms
        const T = { idle: 900, spread: 1900, recruit: 3500, condense: 1400, hold: 2000, reset: 900 };
        const S_SPREAD = T.idle;
        const S_RECRUIT = S_SPREAD + T.spread;
        const S_CONDENSE = S_RECRUIT + T.recruit;
        const S_HOLD = S_CONDENSE + T.condense;
        const S_RESET = S_HOLD + T.hold;
        const CYCLE = S_RESET + T.reset;

        const clamp = function(x) { return Math.max(0, Math.min(1, x)); };
        const smooth = function(x) { x = clamp(x); return x * x * (3 - 2 * x); };
        const easeOut = function(x) { return 1 - Math.pow(1 - clamp(x), 3); };

        // the coil, in Barr-body coordinates
        const N = 220, TURNS = 3.3, ORIGIN = 0.42;
        const pts = [];
        for (let k = 0; k <= N; k++) {
            const t = k / N;
            const ph = t * 2 * Math.PI * TURNS + 0.4;
            pts.push({
                x: (36 + 3 * Math.sin(t * 2 * Math.PI * 9)) * Math.cos(ph),
                y: -54 + t * 110 + 5 * Math.sin(ph),
                front: Math.sin(ph) > 0.25,
                t: t, k: k
            });
        }

        let lastReach = -1;
        const drawCoil = function(reach) {
            // reach: how far the RNA has spread from its origin, 0 to 1
            if (Math.abs(reach - lastReach) < 0.004) return;
            lastReach = reach;
            const on = function(p) { return Math.abs(p.t - ORIGIN) <= reach * 0.6; };
            const runs = function(isFront) {
                let out = '', cur = '', n = 0;
                pts.forEach(function(p) {
                    if (p.front === isFront && on(p)) {
                        cur += (n ? ' L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); n++;
                    } else {
                        if (n > 1) out += '<path d="' + cur + '"></path>';
                        cur = ''; n = 0;
                    }
                });
                if (n > 1) out += '<path d="' + cur + '"></path>';
                return out;
            };
            const f = runs(true);
            back.innerHTML = runs(false);
            glow.innerHTML = f;
            front.innerHTML = f;
            let b = '';
            pts.forEach(function(p) {
                if (p.front && on(p) && p.k % 8 === 0) b += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="1.6"></circle>';
            });
            beads.innerHTML = b;
        };

        // proteins and their binding sites on the front of the strand
        const frontPts = pts.filter(function(p) { return p.front; });
        const SITES = 9, GAP = 270, TRAVEL = 1100;
        const kinds = ['a', 'b', 'c'];
        const shapes = [
            [[0, 0, 4.2], [4.5, -1.5, 3], [1.5, 4, 2.6]],
            [[0, 0, 3.6], [-3.8, 1.5, 3.2], [3, 3, 2.8], [0.5, -4, 2.4]],
            [[0, 0, 4.8], [4.8, 2, 2.4]]
        ];
        const proteins = [];
        for (let i = 0; i < SITES; i++) {
            const p = frontPts[Math.floor((i + 0.5) * frontPts.length / SITES)];
            const g = document.createElementNS(NS, 'g');
            g.setAttribute('class', 'protein protein--' + kinds[i % 3]);
            const flash = document.createElementNS(NS, 'circle');
            flash.setAttribute('class', 'protein__flash');
            g.appendChild(flash);
            shapes[i % 3].forEach(function(c) {
                const el = document.createElementNS(NS, 'circle');
                el.setAttribute('cx', c[0]); el.setAttribute('cy', c[1]); el.setAttribute('r', c[2]);
                g.appendChild(el);
            });
            layer.appendChild(g);
            const ang = (i / SITES) * Math.PI * 2 + 0.6;
            const dist = 95 + (i % 3) * 14;
            proteins.push({ g: g, flash: flash, site: [p.x, p.y], from: [Math.cos(ang) * dist, Math.sin(ang) * dist], delay: i * GAP, spin: (i % 2 ? 1 : -1) * 140 });
        }

        const placeProteins = function(t, fade) {
            proteins.forEach(function(p) {
                const local = t - S_RECRUIT - p.delay;
                let x = p.from[0], y = p.from[1], rot = 0, op = 0, flashR = 0, flashOp = 0;
                if (local >= 0 && local < TRAVEL) {
                    const e = easeOut(local / TRAVEL);
                    const wob = Math.sin(local * 0.012) * 6 * (1 - e);
                    x = p.from[0] + (p.site[0] - p.from[0]) * e + wob;
                    y = p.from[1] + (p.site[1] - p.from[1]) * e - wob * 0.6;
                    rot = p.spin * (1 - e);
                    op = clamp(local / 300);
                } else if (local >= TRAVEL) {
                    x = p.site[0]; y = p.site[1]; op = 1;
                    const since = local - TRAVEL;
                    if (since < 500) { flashR = 6 + since / 500 * 12; flashOp = 1 - since / 500; }
                }
                op *= fade;
                p.g.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + rot.toFixed(0) + ')');
                p.g.style.opacity = op.toFixed(2);
                p.flash.setAttribute('r', flashR.toFixed(1));
                p.flash.style.opacity = flashOp.toFixed(2);
            });
        };

        const frame = function(t) {
            // how condensed the chromosome is: 0 active, 1 Barr body
            let c = smooth((t - S_CONDENSE) / T.condense);
            if (t >= S_RESET) c = 1 - smooth((t - S_RESET) / T.reset);

            // RNA spreading, then fading during the reset
            const reach = t < S_SPREAD ? 0 : easeOut((t - S_SPREAD) / T.spread);
            const fade = t >= S_RESET ? 1 - smooth((t - S_RESET) / (T.reset * 0.6)) : 1;

            // the coated X shrinks and turns grey as it is silenced
            const sc = 0.3 * (1 - 0.33 * c);
            xa.setAttribute('transform', 'scale(' + sc.toFixed(4) + ') translate(-200 -225)');
            stop1.style.stopColor = mix(c1, GREY, c);
            stop2.style.stopColor = mix(c2, GREY, c);
            glows.forEach(function(g) { g.style.opacity = (0.75 * (1 - 0.8 * c)).toFixed(3); });
            shines.forEach(function(g) { g.style.opacity = (0.3 * (1 - c)).toFixed(3); });

            // the coil shrinks with it
            const k = sc / 0.3;
            const ky = 1.32 * k, kx = 1.08 * k;
            coils.forEach(function(g) {
                g.setAttribute('transform', 'scale(' + kx.toFixed(3) + ' ' + ky.toFixed(3) + ')');
                g.style.opacity = fade.toFixed(3);
            });

            drawCoil(reach);
            placeProteins(t, 1);
        };

        if (reduce) {
            frame(S_RESET - 1);
        } else {
            let visible = true, start = null;
            const xiObserver = new IntersectionObserver(function(entries) {
                visible = entries[0].isIntersecting;
            });
            xiObserver.observe(scope);
            const tick = function(now) {
                if (start === null) start = now;
                if (visible) frame((now - start) % CYCLE);
                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        }
    }
}



// Home page: a single-stranded RNA helix from the top-right of the cards section, behind the cards, to the bottom-left
{
    const svg = document.querySelector('.rna-trail');
    const sec = document.querySelector('.services');
    if (svg && sec) {
        const SEQ = 'GCUAGGAUCCGAUUACGGCUAGCAUGCCAUAGGCUUACGAUGGCUACGUAGCCUAG';
        const drawTrail = function() {
            const W = sec.clientWidth, H = sec.clientHeight;
            if (!W || !H) return;
            const narrow = W < 769;

            // the helix axis: enters at the top right, sweeps across, exits bottom left
            const P = [[W, 6], [W * 0.55, H * 0.05], [W * 0.45, H * 0.95], [0, H - 6]];
            const bez = function(t) {
                const u = 1 - t;
                return [
                    u*u*u*P[0][0] + 3*u*u*t*P[1][0] + 3*u*t*t*P[2][0] + t*t*t*P[3][0],
                    u*u*u*P[0][1] + 3*u*u*t*P[1][1] + 3*u*t*t*P[2][1] + t*t*t*P[3][1]
                ];
            };
            const raw = [];
            let len = 0, prev = null;
            for (let i = 0; i <= 600; i++) {
                const p = bez(i / 600);
                if (prev) len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
                raw.push([p[0], p[1], len]);
                prev = p;
            }
            const at = function(sLen) {
                let lo = 0, hi = raw.length - 1;
                while (hi - lo > 1) { const m = (lo + hi) >> 1; if (raw[m][2] < sLen) lo = m; else hi = m; }
                const a = raw[lo], b = raw[hi];
                const f = (sLen - a[2]) / ((b[2] - a[2]) || 1);
                const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
                return { x: a[0] + tx * f, y: a[1] + ty * f, nx: -ty / tl, ny: tx / tl };
            };

            // gentle meander of the axis, then the helix around it
            const meander = narrow ? 8 : 14, mWave = narrow ? 300 : 520;
            const R = narrow ? 15 : 22, PITCH = narrow ? 84 : 118, BASE_STEP = PITCH / 11;
            const axis = function(sLen) {
                const q = at(sLen);
                const m = meander * Math.sin(2 * Math.PI * sLen / mWave);
                return { x: q.x + q.nx * m, y: q.y + q.ny * m, nx: q.nx, ny: q.ny };
            };
            const helix = function(sLen) {
                const q = axis(sLen);
                const ph = 2 * Math.PI * sLen / PITCH;
                const w = R * Math.sin(ph);
                return { x: q.x + q.nx * w, y: q.y + q.ny * w, front: Math.cos(ph) >= 0, ax: q.x, ay: q.y };
            };

            // backbone, split into the half-turns in front of and behind the axis
            const runs = { front: '', back: '' };
            let cur = '', curFront = null, n = 0;
            const flush = function() { if (n > 1) runs[curFront ? 'front' : 'back'] += '<path d="' + cur + '"></path>'; };
            for (let sLen = 0; sLen <= len; sLen += 3) {
                const h = helix(sLen);
                if (h.front !== curFront) {
                    flush();
                    const keep = n ? cur.slice(cur.lastIndexOf('L') + 1) || cur.slice(1) : '';
                    cur = keep ? 'M' + keep.trim() : ''; n = keep ? 1 : 0; curFront = h.front;
                }
                cur += (n ? ' L' : 'M') + h.x.toFixed(1) + ' ' + h.y.toFixed(1); n++;
            }
            flush();

            // bases all point inward, toward the helix axis
            const bases = { front: '', back: '' };
            let i = 0;
            for (let sLen = BASE_STEP / 2; sLen < len; sLen += BASE_STEP, i++) {
                const h = helix(sLen);
                const dx = h.ax - h.x, dy = h.ay - h.y;
                const dl = Math.hypot(dx, dy);
                if (dl < R * 0.25) continue;            // edge-on bases are hidden by the backbone
                const k = 0.78;
                const x2 = h.x + dx * k, y2 = h.y + dy * k;
                const b = SEQ[i % SEQ.length];
                bases[h.front ? 'front' : 'back'] +=
                    '<line class="stem" x1="' + h.x.toFixed(1) + '" y1="' + h.y.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"></line>' +
                    '<circle class="base-' + b + '" cx="' + x2.toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="' + (narrow ? 2.6 : 3.2) + '"></circle>';
            }

            svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
            svg.innerHTML =
                '<g class="helix-back">' + runs.back.replace(/<path /g, '<path class="backbone" ') + bases.back + '</g>' +
                '<g class="helix-front">' + bases.front + runs.front.replace(/<path /g, '<path class="backbone" ') + '</g>';
        };
        const trailObserver = new ResizeObserver(drawTrail);
        trailObserver.observe(sec);
    }
}
