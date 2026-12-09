# Hand-drawn scenes (`custom.js`)

For a map, a diagram, a size comparison, a timeline: anything no photograph shows honestly.
In story.json: `{ "at": "phrase", "custom": "drawTimeline", "overlays": [ … ] }` (overlays still work on top).
`"image"` is optional; if given, a dark blurred copy is the backdrop.

```js
// projects/<name>/custom.js
export function drawTimeline(ctx, t, L, k) {
  // ctx: canvas 2D context. t: video time in seconds. L: { W, H, P (portrait), s: safe area {left,right,top,bottom,w,h}, k: scale }
  // k: helpers — st, P (palette), clamp, lerp, ramp(t, start, dur), win(t, a, b), E / IO / backOut (easing),
  //    headline, chip, stamp, pulseDot, photo, shade, grid, imgs, resolve, FONT,
  //    scene, local (seconds since the scene began), progress (0..1 through the scene)
  const y = L.H * 0.5, x0 = L.s.left + 40, x1 = L.s.right - 40;
  const p = k.E(k.ramp(k.local, 0.2, 1.2));
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(k.lerp(x0, x1, p), y); ctx.stroke();
  k.st.drawText("100 BC", x0, y + 60, { size: 44, weight: 700, family: k.FONT, color: "#fff", align: "left" });
}
```

Rules
- Draw only as a function of `t` / `k.local`: no timers, no random numbers without a fixed seed, no state kept
  between frames. The renderer jumps to arbitrary times.
- Put text on screen with `k.st.drawText` (or `k.headline` / `k.chip`), never `ctx.fillText`, so the layout
  check can see it.
- Keep drawings between `L.s.top + 400·L.k` and `L.H × 0.68`: above is headline space, below are captions.
- Time things to speech with `k.resolve("a phrase", k.scene.t0, "my scene")`, which returns seconds.
- A diagram must be as accurate as a sentence: right proportions, right order, labelled if schematic.
