# Hanu Journal: immersive 3D Home spec

This is the exact logic of the immersive 3D Home ("game mode") as it ships today.
It is written so another developer or AI can rebuild or extend it **without changing
behaviour and without adding or swapping any asset**.

Source of truth (repo `priyanshu2612/gita-yatra`, branch `main`, folder `hanu-journal/`):

| File | What it holds |
|---|---|
| `hanu-journal/tree3d.js` | The whole 3D scene: build, models, Hanu, tree, notes, diyas, flowers, birds, input, camera. Exposes `window.Tree3D`. |
| `hanu-journal/index.html` | App code. 3D Home glue is `mountHome3D()`, `hanuDialog()`, `hanuTapped()`, `hanuWalked()`, `hanuStorySheet()`, `focusFlowers()`, `immWidgets()`, `immHud()`, `homeImm()` and the `HANU_*` text arrays. |
| `hanu-journal/vendor/three.min.js` | three.js **r149** (global `THREE`). Do not upgrade: the code uses r149 APIs (`outputEncoding`, `sRGBEncoding`, `ColorManagement.legacyMode`). |
| `hanu-journal/vendor/GLTFLoader.js` | r149 GLTFLoader turned into a plain script (`THREE.GLTFLoader`). Loaded lazily. |
| `hanu-journal/m3d/*` | 3D models (see asset list). |
| `hanu-journal/img/*` | 2D art (see asset list). |
| `hanu-journal/models/*.glb` | Raw GLBs of Hanu, for reference/editing only. Not loaded by the app. |

Line numbers below refer to the current `main`.

---

## 1. Asset list: use these and nothing else

Every visual in the 3D Home comes from this list or from code-built geometry described below.
Do not substitute, regenerate or add art.

### 3D models (`hanu-journal/m3d/`)

| Asset | Used for | How it loads |
|---|---|---|
| `m3d/hanu_walk.json` | **Walking 3D Hanu** (rigged, 1 skin, 1 clip `Armature\|Casual_Walk\|baselayer`, 1024px texture embedded). | JSON `{v, b64}`; `b64` is a full GLB. Decode with `atob` → `ArrayBuffer` → `new THREE.GLTFLoader().parse(buf,'',cb)`. `loadWalker()` tree3d.js:630. |
| `m3d/hanu.json` + `m3d/hanu.webp` | **Fallback still Hanu**, only if the walker fails to load. | Compact mesh format (below), `loadModel('hanu')`. |
| `m3d/diya.json` + `m3d/diya.webp` | **Streak diyas** (one model, cloned per diya). | `loadModel('diya')`. |
| `m3d/banyan.json` + `m3d/banyan.webp` | **Fallback hero tree** (crossed 3 ways by `roundTree()`), and the 11 background banyans (hidden once the kit loads). | `loadModel('banyan')`. |
| `m3d/kit.json` | **Nature kit** (Quaternius Stylized Nature MegaKit, CC0, merged into one GLB): `Pine_1/2/4/5`, `CommonTree_1/3/5`, `Bush_Common`, `Bush_Common_Flowers`, `Fern_1`, `Plant_1_Big`, `Flower_3_Group`, `Flower_4_Group`, `Grass_Wispy_Tall`, `Rock_Medium_1/2/3`, `RockPath_Round_Small_1/2/3`, `Pebble_Round_1/2`. (`Plant_7_Big` and `Clover_1` are in the file but unused.) The **hero tree is `CommonTree_*` from this kit.** | JSON `{v, b64}` GLB; `loadKit()` tree3d.js:224. Each top-level scene node name is the key. |
| `m3d/tree.json` + `m3d/tree.webp` | Deployed but **not used** by current code (old "tree_now" model). Do not reintroduce it. | — |

Compact mesh format used by `loadModel(n)` (tree3d.js:498) for `hanu`, `diya`, `banyan`:
JSON `{b64}` → bytes: `Uint32 nv, Uint32 ni`, `Float32[6]` bbox min/max at byte 8, then from byte 32:
`Uint16 positions (nv*3, quantised into bbox)`, `Uint16 uvs (nv*2, /65535)`, `Uint16 indices (ni)`, `Int8 normals (nv*3, /127)`.
Texture is the matching `.webp` with `flipY=false`, `sRGBEncoding`.
Material for these models (`modelMesh`): `MeshLambertMaterial({map:tex, emissiveMap:tex, emissive:0xffffff, emissiveIntensity:glow})` (models carry baked light).

> Hosting note: the artifact host refuses `.glb/.bin`, which is why models ship as base64 JSON. Keep that format.

### 2D images (`hanu-journal/img/`) used by the 3D Home

| Asset | Used for |
|---|---|
| `img/note_folded.webp` | **The envelopes / folded notes hanging from the hero tree** (passed as `opts.noteSrc`). Nothing else is used for notes. |
| `img/hanu_cheer.webp` | Story bottom-sheet header image; Leap to Lanka widget icon; Hanu sprite when month has ≥4 notes and the 3D walker isn't used. |
| `img/hanu_write.webp` | Hanu sprite when month has <4 notes and the 3D walker isn't used. |
| `img/hanu_o5.webp`, `img/hanu_o10.webp`, `img/hanu_o20.webp` | **Outfit Hanu.** If the user wears an unlocked outfit, the 3D walker is NOT shown; this flat sprite stands in the meadow instead. |
| `img/ic_journal`, `ic_jar`, `ic_mood`, `ic_focus`, `mood_1..5`, `st_laddoo`, `ic_flame`, `setu_stone_1..4`, `ic_calendar` (`.webp`) | HUD / carousel icons only (section 9). |

Everything else in the scene (ground, river, sky, clouds, code pines, rocks, cliffs, wildflowers, focus flowers, tap-blooms, birds, butterflies, hearts, sparks, pollen, glow sprites) is **code-built geometry or canvas textures** described below. Keep it code-built.

---

## 2. Mounting and scene inputs

`mountHome3D()` (index.html:1371) runs when Home renders with `S.immersive` on. It lazy-loads `vendor/three.min.js` then `tree3d.js` (`loadTree3D()`), then calls:

```js
Tree3D.mount(el /* #h3d */, {
  key,            // rebuild only when this changes: month, days+counts, hanu img, preview, flowers, streak
  count: c,       // number of journal ENTRIES this month (drives health)
  streak: dyN,    // streak() or the preview value FSIM
  days,           // [{k:'YYYY-MM-DD', d:dayOfMonth, n:entriesThatDay}] one per day that has entries
  flowers: fl,    // focusFlowers(): this month's finished focus sessions [{date, mins, done}]
  month: m,       // 0..11
  hanu,           // 2D image URL: outfit img, else hanu_write (<4 notes) / hanu_cheer
  game: true,
  hanu3d: !fit,   // walker only when no outfit is worn
  noteSrc: IMG('note_folded'),
  shiftY: .05,    // camera view offset so the tab bar doesn't cover Hanu
  camR: 19,       // starting camera distance
  onDay: k => openDay(k),                // tap a note (preview mode: toast instead)
  onFlower: f => toast(`${f.mins}-minute focus on D Mon. Shabash, mitra!`),
  onHanu: hanuTapped,
  onWalk: hanuWalked
})
```

First time per browser session, 3.8 s after mount, Hanu greets with `hanuDialog(hanuLines())`
(`sessionStorage 'hanuHi'`): line 1 `"Shubh prabhat / Namaste / Shubh sandhya, <name>! Jai Shri Ram!"` (before 12 / before 17 / after), line 2 `HANU_LINE[min(activitiesToday,4)]` (index.html:1246).

### Health `h`
`h = clamp(count / 25, 0, 1)` (tree3d.js:293). `sad = h < 0.2`. Everything "progress-driven" lerps on `h`.
Season from month: Mar–Apr spring, Jun–Aug monsoon, Sep–Oct autumn, else base (affects code wildflower and leaf colours only).

### Preview mode (Profile > Settings "Focus flowers preview")
`FSIM` = `sessionStorage 'hanuFSim'` (0/10/20/30, never saved). When set: `streak = FSIM`, flowers are simulated (`focusFlowers()` seeded: per day 1–3 sessions, minutes pool grows with progress), and days/notes are simulated: `round(FSIM*25/30)` days on a seeded shuffle of days 1–28 (+29–31 if needed), each with 1 note (25% chance of 2). A pill "Preview: N days of focus ✕" exits.

---

## 3. Walking 3D Hanu

**Model:** `m3d/hanu_walk.json` (fallback `m3d/hanu.json`, then the 2D sprite).

Loading (`loadWalker`, tree3d.js:630):
- Strip root motion: for every `*.position` track, set every key's x and z to key 0's x and z (he walks on the spot; the code moves him).
- Replace each mesh material with `MeshLambertMaterial({map, emissiveMap:map, emissive:0xffffff, emissiveIntensity:.38})`, `castShadow`, `frustumCulled=false`.
- Size from the **skeleton** (bone world Y min/max, since a skinned mesh's box ignores armature scale): scale so height = `1.45 / (boneSpan*1.06)`, feet at y=0.
- `AnimationMixer`, play the clip with `timeScale = 0` (idle frame).

Placement (`placeHanu`, tree3d.js:585): position **(2.1, 0, 2.5)**, blob shadow plane 1.1×0.8 at (2.7, .03, 3.1) that follows him.

Per frame (`gameStep`, tree3d.js:729):
- **Facing:** idle → turns toward the camera (yaw lerp `dt*2.2`); walking → faces the travel direction (`dt*7`).
- **Walking:** follows `H.path` waypoints at speed **1.35 units/s**, waypoint reached at < 0.08. Walk clip `timeScale` eases to **1.15** while walking, to 0 when stopped (then the clip time eases back to 0).
- **Idle breathing:** `sy = 1 + sin(t*2.2)*.018`, `sx = 1 - sin(t*2.2)*.01`. (The still-model fallback also hops 0.22 high every 5–10 s; the walker doesn't.)
- **Jump** (`H.j` timer, 1.05 s): 0–15% squash (sy −22%, sx +12%), 15–85% arc to **1.25 high** with one full spin (TAU), 85–100% landing squash (sy −18%). Shadow shrinks with height.
- **Emote moves** (`H.em`, from `Tree3D.hanuEmote(k)`, ignored while jumping or walking): `bounce` 1.2 s (3 hops of .38), `spin` 1.1 s (2 turns, lift .25), `wiggle` 1 s (z-rock ±.28, 3 cycles), `nod` 1 s (2 squashes), `grow` 1 s (scale up to 1.3, lift .15, plus 3 hearts).

### Tap-to-walk (`gameTap`, tree3d.js:790)
Tap the ground (ray to plane y=0) within **radius 9.5** of the tree, while Hanu isn't jumping:
- Target = tap point; if it's inside **R0 = 3.0** of the trunk, push it out to radius 3.0.
- If the straight line would pass through the trunk circle (closest point < R0−0.2), insert a detour waypoint at radius R0+0.3 on that side. Then walk to target.
- Calls `opts.onWalk()` → `hanuWalked()`: if no dialogue is open, **45%** chance to show a `HANU_WALK` line with emote from `['♪','🌼','😄','!']`, auto-closing after 1.5 s.
- Every ground tap (r < 9.5) also: spawns a **tap-bloom** flower there, 10 yellow sparks, and a **ripple** ring in the grass/flowers shader (`uRip`). Max 28 blooms; the oldest shrinks away.

### Tapping Hanu
Hit test = `hanuNear()` (tree3d.js:775): a generous screen box from his feet to 2.05 above, width `max(46, height*.5)` each side, extra `max(34, ht*.3)` above the head and `max(24, ht*.15)` below the feet; or a ray hit on his mesh.

Tap → `opts.onHanu()` → `hanuTapped()` (index.html:1363):
- **Double tap** = two taps within **420 ms** → `Tree3D.hanuJump()` (jump + 3 hearts) and a `HANU_JUMP` line with emote from `['♪','✨','💪','😄']`, auto-close 1.8 s, no extra emote move.
- **Single tap** (decided after a **430 ms** wait for a second tap):
  - If a story offer is open, this tap advances it (opens the story).
  - Else **22%** chance: **story offer**: line `"Psst... want to hear a tiny story? Tap me!"` with emote `📖`; when that dialogue is finished and closed, open `hanuStorySheet(randomStory)`.
  - Else: random `HANU_SAY` line (never the same index twice in a row, `pickR`) with a random `HANU_EMO` emote, auto-close **5 s**.

### Sayings, emotes, stories (all in index.html:1348–1361)
- `HANU_EMO = ['!','♥','♪','✨','?','☀','💪','🙏','😄','🌼']`
- `HANU_MOVE` (emote → body move): `! nod`, `♥ grow`, `♪ wiggle`, `✨ spin`, `? wiggle`, `☀ bounce`, `💪 grow`, `🙏 nod`, `😄 bounce`, `🌼 spin`. Unknown (e.g. `📖`) → `nod`.
- `HANU_SAY` (16 lines): "A mountain is only many small stones. Place one today." · "I once forgot my own strength. Jambavan reminded me. Let me remind you: you are stronger than you feel." · "Breathe in "Ram", breathe out worry. Again!" · "Small steps reach Lanka too, mitra." · "Even the ocean looked wide to me once. Then I jumped." · "Write one honest line today. That is enough." · "Your mind is a monkey too. Be kind to it, then guide it." · "A grateful heart is lighter than a feather. Hop hop!" · "When you feel stuck, stand up, stretch, smile. Then begin." · "Ram ji does not count mistakes. He counts tries." · "Tapasya is just showing up again tomorrow." · "I carried a whole mountain because I did not stop to doubt." · "Shh... listen. The birds are cheering for you." · "One stone today, a bridge tomorrow." · "Strength is quiet. It looks like doing the next small thing." · "Jai Shri Ram! Today is a fresh page."
- `HANU_WALK` (7): "Hop hop!" · "Lead the way, mitra!" · "Oh, a nice spot!" · "Walking with you is my favourite." · "Tum chalo, main saath hoon." · "Ooh, flowers!" · "Wheee!"
- `HANU_JUMP` (5): "Jai Bajrang!" · "Wheee!" · "Higher, higher!" · "Did you see that?" · "To Lanka and back!"
- `HANU_STORY` (6 × `[title, body, moral]`): *The leap over the sea* · *The squirrel on the bridge* · *The whole mountain* · *The sun that looked like a mango* · *The ring for Sita* · *Ram in every stone*. Copy the full text verbatim from index.html:1353–1360.

### Dialogue UI (`hanuDialog(lines, {emo, auto, move, onDone})`, index.html:1330)
1. Closes any open dialogue. Shows a round **emote bubble** `.hemo` (66px white circle, 3px `#5B3A1E` border, 36px glyph `#F08A24`, pop-in `hdEmo` .9 s) above Hanu's head and triggers `Tree3D.hanuEmote(HANU_MOVE[emo])` unless `move:false`.
2. After **700 ms** the emote is replaced by the **speech box** `.hdlg` (250px, cream `#FFF8EA`, 3px brown border, hard shadow `0 5px 0 #5B3A1E`, orange "Hanu" name tag, small emote badge `.eb`, page counter `n/N` when multi-line, tail pointing at Hanu, "▼ tap" hint once typed).
3. Text types at **26 ms per character**. Tap the box: finish typing, else next line, else close. With `auto`, it closes `auto` ms after the last line finishes typing. `onDone` fires only when closed after the last line fully shown.
4. Position follows Hanu every frame via `Tree3D.hanuScreen()` (his position + 2.05 up, projected), clamped 10px from the edges; hidden when he's off-screen. Lives in `#h3d`'s parent at z-index 6 (above the HUD).

Story sheet (`hanuStorySheet`): bottom sheet with `img/hanu_cheer.webp`, label "Hanu's story time", title, body, a moral box "✨ moral", and a "Jai Shri Ram!" close button.

**There is no sound** (no chirp/audio) anywhere in the 3D Home today.

---

## 4. Hero tree (the month's journal tree)

Order of what shows:
1. `build()` creates a code-built tree (trunk, 3 branches, sphere canopy, nest) and its `canopy` group holds the note tags. In game mode its meshes are hidden as soon as a model tree arrives.
2. `roundTree()` → `heroTree()` (tree3d.js:645, 697): **banyan model crossed 3 ways** (copies rotated 0°, 60°, 120°, z stretched 1.25) so it's round from every side. Height `lerp(4.2, 5.3, h)`, crown widened 1.2×, sunk 4.5% into the ground, tint `lerp(#D9C58E → white, (h-.05)/.4)`. Notes hang from canopy points read from the banyan texture (`canopyPts`: green, outward-facing vertices in the top 54%, 12 angular buckets). This is the **fallback**.
3. **`kitHero()`** (tree3d.js:672) replaces it once `kit.json` loads (`S.kitHero=1`, `heroTree` is then skipped). This is **the hero tree you see**:
   - Pick, among `CommonTree_1/3/5`, the one with the widest crown (avg x/z width ÷ height).
   - Height `H = lerp(6, 7.2, h) * 1.4` (8.4–10.08), crown widened **1.3×** in x/z, base sunk 0.05.
   - **Leaf count follows progress:** keep `lerp(.07, 1, smooth(0,.85,h)^.8)` of the leaf quads (seeded `rng(9)`, 6 indices at a time). So ~7% leaves at 0 notes, full at ~21+ notes.
   - **Leaf colour is always light green:** leaf material `color = emissive = (1.4, 1.75, 1.05)`, `emissiveIntensity .78`. (Do not dry-tint the hero leaves.)
4. The 11 background banyans (radius 11.5–17.5, height `lerp(2.8,3.8,h)`) are hidden once the kit is on; kit broadleaf trees replace them.

Animation: canopy sways `rot.z = sin(t*.9)*.025 + sin(t*14)*.05*shake`, `rot.x = cos(t*.7)*.02`; `shake` decays `*0.02^dt`.

Tap the tree → `shake = 1`, 12 falling leaves burst from the note anchors (`#8FD14F`, or `#C2A15A` if `h<.2`), and each sitting bird flies off with 70% chance.

## 5. Notes (envelopes) hanging in the hero tree

- **One tag per day that has entries** (`opts.days`), not per entry.
- Texture (`noteTex`, tree3d.js:59): 128×150 canvas; draws `img/note_folded.webp` up to **3 times stacked** (min(n,3), fanned ±0.28 rad, offset 12px/6px) and the **day-of-month number** in `800 40px "Plus Jakarta Sans"`, colour `#6b5420`.
- Each tag = pivot group → brown string line (`#7a5a3a`, length 0.3–0.55) → sprite (center .5/.95, scale .72×.84, renderOrder 2).
- **Placement on the kit hero:** `NA = clamp(tags+4, 16, 30)` angular slots round the crown's lower edge; alternate slots sit at 10% / 22% of the crown's height band (so 25+ notes don't touch); pick the vertex at the 15th-percentile outward distance. Tags are assigned with a stride (first of 7, 5, 11, 13 not dividing the slot count) so consecutive days spread round the tree. Extra tiers (when tags > slots) push out 0.25 and down 0.18 each. Final: `(a.x*.92 + out*tier*.25, a.y + .15 - tier*.18, a.z*.92 + ...)`.
- Swing: `rot.z = sin(t*1.6+ph)*.18`, `rot.x = cos(t*1.2+ph)*.1`.
- **Tapping a note** pops it to 1.25× for 180 ms and calls `opts.onDay(k)` → `openDay('YYYY-MM-DD')` (that day's card). Note picking runs first, before any other tap target.

## 6. Streak diyas

- `opts.streak = streak()`: consecutive days with **at least one journal entry**, counting back from today (or from yesterday if today has none yet). Preview uses `FSIM`.
- `NDY = min(60, streak)` lit diyas; model `m3d/diya.json`, height **0.55**, glow `emissiveIntensity .55`; one base mesh cloned per diya.
- **Rings around the tree:** ring `ri` has radius `R0 = 4.7 + ri*1.05` and holds up to `round(TAU*R0/1.15)` diyas (≈1.15 spacing); fill inner ring first. Angle `a = 0.3π + (i + .5*(ri%2)) / k * TAU` (odd rings offset half a step). Random Y rotation.
- Each diya has an additive orange glow sprite (`glowTex(255,190,90)`, colour `#FFC870`) at y .44, scale 1.05; per frame flicker `1.05 * (1 + sin(9t)*.06 + sin(23t)*.04 + flare*1.2)`, opacity `.75 + sin(13t)*.1`.
- **Tap a diya** → `flare = 1` (decays `*0.15^dt`) + 18 orange sparks `#FFB54A`.
- Only "lit" diyas exist in the 3D Home; there are no unlit ones here.

## 7. Flowers

Three separate flower systems. Use only these.

**a) Focus flowers** (`focusGarden`, tree3d.js:540): one per finished focus session this month (`opts.flowers`).
Code-built, tier by minutes: **<20 bud** (pink bud, 3 sepals), **20–35 daisy** (9 white petals, yellow centre), **36–50 marigold** (3 orange petal rings), **>50 lotus** (pad + 3 pink petal rings + yellow centre + additive pink glow sprite). Scales by tier `[1.15, 1.45, 1.75, 2.15]` ×(0.9–1.1).
Placement: golden-angle spiral `a = i*2.39996 + jitter`, radius `3.3 + min(5, sqrt((i+1)/max(N,24))*5) ± .4`, must be within r 8.3, off the path (>0.7), not on top of each other. They pop in one after another (ease-out with overshoot, 0.7 s), sway in the wind. Tap → little bounce + 12 pink sparks + `onFlower` toast.

**b) Wildflowers** (build, tree3d.js:370): `NF = round(320*h² + (h>.12 ? 8 : 0))` code-built heads in 4 kinds (pink spike, yellow eye, white daisy pair, small blue), in 18 seeded clumps at radius 1.4–9.2 round the tree; size `lerp(.6,1.15,h)`. Season tints (autumn: no pink, orange eyes). Wind-sway shader.

**c) Kit flower clumps** (`natureKit`): `Flower_3_Group` / `Flower_4_Group`, count `38*D*D`, radius 5–27, noise-gated patches. Plus `Bush_Common_Flowers` for 40% of bushes.

**d) Tap-bloom toy:** tapping the ground spawns one of 4 code flowers (pink spike, yellow, white, orange) on a stem; max 28.

## 8. Ground, grass, scenery, life

- **Density `D = lerp(.18, 1, smooth(0,.9,h))`** scales kit counts. Kit leaf/flower materials are tinted `lerp(#D9C27A → white, smooth(.05,.85,h))` (dry → fresh). The hero tree is exempt.
- **Terrain** (`natureTerrain`): 300×300 plane, flat inside r 8.5, hills rise beyond (noise + far mountains), dirt path along `PATH = [[.4,2],[.9,6],[.2,10],[-1.6,14],[-2.4,19],[-1.2,25],[1.5,32]]`, a stream at `x = 15 + sin(z*.12)*4`. Vertex colours: grass colour `lerp(#C2AE68 → #74B440, smooth(0,.85,h))`, dirt on the path, sand on the banks. Water: custom shader, width and level grow with `smooth(.04,.65,h)`; hidden (dry bed) near 0.
- **Grass: currently none.** Kabir asked to remove grass: the instanced code grass is not added in game mode and `Grass_Wispy_Tall` is skipped (`S.noGrass`). The meadow is bare green ground with ferns, flowers, bushes and rocks. Don't add grass back unless asked.
- **Kit placement** (all `free()` of path/river/Hanu's spot): pines `Pine_1/2/4/5` + broadleaf `CommonTree_1/3/5` `150*D` (inner 60 at r 16–32), 13*D broadleaf at r 10.5–17.5, bushes 46*D at r 8.6–20.6, ferns/`Plant_1_Big` 150*D at r 3.4–23.4, flower clumps as above, `RockPath_Round_Small_1..3` stepping stones every 1.05 along the path (not within r 4.2), `Pebble_Round_1/2` ×50 by the river, `Rock_Medium_1..3` ×26. The opening view (z>0, |x|<6–9 near the tree) is kept clear.
- **Code-built extras:** 170 instanced code pines (hidden once kit loads), 34 low-poly rocks (8 big), 8 cliff clusters far out, 9 painted cloud sprites at R 110–150 slowly orbiting, sun disc + halo, 10 mist banks, pollen motes `lerp(50,170,h)`, CSS light rays overlay `.t3fx`.
- **Sky/fog/light:** sky gradient top `lerp(#86B4DE → #6FA6E0)`, mid `#C9DCE6 → #B4D7EE`, bottom `#E2D5B4 → #D9E9EE` by `smooth(0,.9,h)`; fog colour = bottom; fog near/far follow zoom. Warm sun from (−8, 9, −5), intensity `lerp(1.2,1.6,h)`, 1024 shadow map.
- **Camera-fade:** kit, pines, rocks, cliffs dissolve when between camera and tree (`camFade` shader with `CAMU` uniform).
- **Birds on the tree:** `nBirds = max(1, round(lerp(1,6,h)))`; how many stay = 0 if `h<.2`, else up to all. They fly in on a bezier from far away, perch on the crown's top points (12 buckets), hop and look around, then either loop round the tree and come back (stayers) or fly off and return later. Tap a sitting bird → it flies off. Code-built (colours `#5FA8E8 #F3C33B #E9745A #7BCB8C #B58AE0 #F29BC0`).
- **Flock:** `round(lerp(2,6,h))` white birds circling high (y≈9.2).
- **Butterflies:** 0 if `h<.25`, else `lerp(1,7,…)`. **Falling leaves/petals:** 7 dry leaves if sad, 10 petals if `h>.55`, else 3.

## 9. Camera and input rules (keep exactly)

- Orbit camera around target (0, 2.5, 0), FOV 42, far 320. Start `r = camR = 19`, `th .35`, `ph 1.2`. First mount per app run: **2.8 s fly-in** from 2.1× distance, higher and rotated −1.6 rad.
- Drag: `th -= dx*.0085`, `ph` clamped .42–1.42, fling momentum (`vt *= .04^dt`). Pinch / wheel zoom: r 6.5–**72**. After 3.5 s idle it slowly auto-rotates (`.09 rad/s`).
- `shiftY .05` → `cam.setViewOffset(w, h, 0, -h*.05, w, h)` so the tab bar doesn't hide Hanu.
- **Tap = moved < 8 px.** Order of tap targets: notes → Hanu → diyas → birds → focus flowers → tree → ground (walk + bloom).
- **iOS rule:** notes (anything that opens a sheet) fire on the canvas **`click`** that follows the tap, never on `pointerup`, otherwise the sheet's backdrop catches that click and closes. **Exception: Hanu fires on `pointerup`** (he opens no sheet) because iOS can delay/drop the click of a quick second tap, which would break double-tap.
- Line/points raycast thresholds 0.01 so strings and pollen never catch taps.
- The canvas is hidden and the loop paused while any sheet/popup is open: selector `#layer>:not(.toast),#gold,#game,#fconf`. Also paused when the tab is hidden or the element is off-screen.
- **Never** put 3D CSS transforms (`translate3d`, `will-change`) on scene layers: iOS then routes taps meant for sheets to the canvas.
- Pixel ratio max 1.75 on phones (≤600px wide), 2 otherwise.

## 10. HUD and carousel over the scene (brief)

- `homeImm()` puts `#h3d` full-screen behind everything, with a hint "Drag to look · pinch to zoom · tap anything".
- **Top:** the Home header, then a swipeable scroll-snap **carousel** (`immWidgets()`, frosted glass cards) in this order: **Today's activities** (Journal / Gratitude / Mood / Focus counts) → **Your collection** (stickers x/21, outfits x/8) → **Leap to Lanka** (game, today's best + minutes). Dots in a frosted pill under the cards.
- **Bottom-left** (`immHud().bl`): compact card with 4 round activity buttons (✓ when done) and a line "t/4 today · Setu n/100" with a progress bar.
- **Bottom-right** (`immHud().br`): round "next blessing" ring button (days to the next outfit), or "Outfits" when all are unlocked.
- Hanu's dialogue sits above the HUD (z 6).

---

## 11. Rules for whoever extends this

1. Same assets only (section 1). No new images or models, no swapping the note, diya, flower or Hanu art.
2. Same numbers and thresholds (health = notes/25, diya rings/cap 60, 22% story, 420 ms double tap, 430 ms single-tap wait, 45% walk line, 5 s / 1.8 s / 1.5 s auto-close, 26 ms typing, etc.).
3. Keep three.js r149 and the base64-JSON model format.
4. Keep the iOS tap rules in section 9.
5. Keep `Tree3D` API: `mount(el, opts)`, `hanuEmote(k)`, `hanuJump()`, `hanuScreen()`.
