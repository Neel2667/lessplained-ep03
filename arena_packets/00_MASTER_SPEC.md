# Arena AI Master Spec — `@Lessplained` Ep03 (`kurzgesagt-cosmos`)

You are writing **broadcast-grade, Kurzgesagt-caliber animated scenes** as a single deterministic ES module for `@napi-rs/canvas` (1920×1080, 30 fps).

## 1. Non-Negotiable Output Contract
Save output to `render/scenes/chXX.mjs`:
```js
export const chapter = 'ch01'; // exact chapter id

export function draw(ctx, state) {
  // state = { t, chapterT, dur, p, W, H, chapter, shots, activeShot, words, helpers, palette }
  // t          : global timeline seconds
  // chapterT   : seconds since start of THIS chapter (0 .. dur)
  // dur        : chapter duration in seconds
  // p          : normalized progress (0 .. 1)
  // W, H       : canvas size (1920 x 1080)
  // shots      : array of 12 shots inside this chapter ({ id, start, end, summary })
  // activeShot : currently active shot object
  // words      : word timing array for syncing callouts/pulses to spoken words
  // helpers    : library functions from render/engine_lib.mjs
  // palette    : color tokens object (same as helpers.COL)
}
```

## 2. Hard Determinism Rules
- **NO** `Math.random()`, `Date.now()`, `new Date()`, `performance.now()`, `fetch()`, `setTimeout`, or `setInterval`.
- Use `helpers.rng(seed)` and `helpers.hash(n)` for all particles, stars, debris, and procedural noise.
- Every visual frame MUST be a pure function of `t` / `chapterT` so any frame can be rendered independently out of order.

## 3. Kurzgesagt Visual & Motion Standard
- **5-layer depth stack in every shot:**
  1. Rich multi-stop cosmic backdrop gradient (`helpers.cosmosBg`)
  2. Distant parallax layer (twinkling starfield, faint nebulae, orbital rings)
  3. Hero subjects crafted with **2-tone Kurzgesagt shading** (`helpers.shape` — base fill + bottom-right shadow + top-left specular rim; NO thin uniform black outlines)
  4. Foreground framing / ambient particles / plasma wisps / light rays
  5. Soft radial glows + subtle vignette (`helpers.glow`, `helpers.vignette`)
- **Continuous motion:** Never freeze a shot. Use subtle camera pans, slow zooms (`helpers.applyCamera`), breathing scale pulses, rotating orbital paths, and drifting particles.
- **Micro-animations every 1.5–3 seconds:** Staggered spring entrances (`helpers.spring`), bezier plasma flows (`helpers.drawBezierFlow`), pulsing rings, sweeping gauges (`helpers.ringGauge`), crisp typography pills (`helpers.pill`).
- **Transitions:** Blend adjacent shots smoothly with `0.35–0.45s` alpha/scale cross-transitions (or motivated whip-zoom/morph transitions) rather than jarring hard cuts unless a narrative pivot explicitly asks for one.
- **Safe margins:** Keep all text and critical callouts inside `x ∈ [96, 1824]`, `y ∈ [72, 1008]`.
- **Fonts registered:** `PoppinsB` (bold display), `PoppinsM` (medium body), `PoppinsR` (regular labels).

## 4. Available Helpers (`state.helpers`)
- **Math / easing:** `TAU`, `clamp(x,a,b)`, `lerp(a,b,k)`, `frac(x)`, `sm(x)`, `easeInOut(x)`, `easeOut(x)`, `easeIn(x)`, `outBack(x,s)`, `spring(x,damp,freq)`, `env(u,a)`, `prog(t,t0,t1)`
- **Deterministic PRNG:** `hash(n)`, `rng(seed)`
- **Color / gradients:** `COL`, `mix(a,b,k)`, `rgba(hex,a)`, `lg(ctx,x0,y0,x1,y1,stops)`, `rg(ctx,x,y,r0,r1,stops)`
- **Paths & shapes:** `ell(x,y,rx,ry,rot)`, `rrect(x,y,w,h,r)`, `poly(pts)`, `shape(ctx,path,base,{sh,rim,dark,lite})` *(note: `ell`/`rrect`/`poly` return callback functions `(c) => void`, NOT `Path2D` — always call `ctx.beginPath(); p(ctx); ctx.fill()` / `ctx.stroke()` / `ctx.clip()` rather than passing `p` directly to `ctx.fill(p)`)*
- **Atmosphere & space:** `applyCamera(ctx,W,H,{x,y,zoom,rot})`, `cosmosBg(ctx,W,H,top,mid,bot)`, `starfield(ctx,W,H,t,{count,seed,driftX,driftY,a})`, `glow(ctx,x,y,r,col,a)`, `vignette(ctx,W,H,a)`
- **Science primitives:** `drawOrbit(ctx,cx,cy,rx,ry,col,a,lw,dash)`, `drawBezierFlow(ctx,x0,y0,cx1,cy1,cx2,cy2,x1,y1,t,col,count,r,speed)`, `drawSun(ctx,x,y,r,t,intensity)`, `drawEarth(ctx,x,y,r,t,{darkRatio,aurora})`, `arrow(ctx,x0,y0,x1,y1,col,w,a)`
- **UI & typography:** `text(ctx,s,x,y,{size,font,align,base,fill,stroke,sw,a})` *(note: `align` defaults to `'center'`, so always pass `align: 'left'` explicitly for left-aligned labels/lower-thirds)*, `measure(ctx,s,size,font)`, `pill(ctx,s,x,y,{size,padX,padY,bg,border,fill,a})`, `ringGauge(ctx,x,y,r,value,{max,col,bg,lw,label})`

## 5. Palette Tokens (`state.palette`)
- `bg_deep`: `#0B1020` · `slate`: `#0F172A` · `violet`: `#3D1662` · `indigo`: `#364085`
- `sky`: `#78EBF9` · `cyan`: `#38BDF8` · `water`: `#56FFE8` · `emerald`: `#10B981` · `lab`: `#153E32`
- `gold`: `#FFD349` · `amber`: `#F59E0B` · `peach`: `#FFBC84` · `coral`: `#FF5770` · `red`: `#EF4444`
- `magenta`: `#ED278F` · `lav`: `#C692C6` · `foam`: `#F2FFFA` · `light`: `#F8FAFC`
