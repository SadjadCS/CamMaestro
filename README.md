# CamMaestro

Conduct an animated, 18-player orchestra with your webcam, and make up the music as you go. By default nothing is written in advance: the orchestra composes as you conduct, and your hands steer the melody, the mood, and how full it sounds. Three classic pieces are there to conduct too. Either way, the music moves only on your downstrokes: speed up and it follows, stop and it waits.

**Private app:** [Open CamMaestro](https://cammaestro-podium-n7k4.zippyscone6.chatgpt.site)

## Run locally

Requires Node.js 20 or newer. No package installation or build is needed.

```sh
npm run dev
```

Open **http://localhost:5173** in a recent desktop Chrome, Edge, or Safari browser. Click **Enable camera & conduct** and allow camera access, or choose **Or try with your mouse**. Headphones help you hear the orchestral parts clearly.

## Two ways to play

A switch above the camera button chooses the style, and the choice is remembered.

- **Easy** (the default): the orchestra keeps time by itself and always stays in key. It starts as soon as the camera is ready. Raise a hand and the tune climbs; lower it and it sinks (in *Your own music*), and each new note your hand reaches sounds at once rather than on the next beat. The more you move, the bigger and fuller it sounds; let your hands rest and it settles to a soft but clearly audible level. Nothing has to be timed. Mouse and touch work the same way.
- **Conductor:** you lead every beat yourself, with the gestures below.

## Conducting

These gestures apply in **Conductor** style.


- **Right hand:** each downstroke plays the next beat, and the orchestra lines up with it. From the second stroke on, the tempo follows your strokes (40–200 BPM). Stop beating and the orchestra plays one more beat, then holds until your next downstroke.
- **Beat size:** bigger strokes play louder and smaller strokes play softer, and a stroke bigger than the ones before it is accented. Soft passages thin out the brass and timpani; loud ones bring them forward.
- **Preparatory beat:** the lift before your very first downstroke sets the starting tempo.
- **Smooth or sharp:** move the right hand in one flowing line for joined-up notes (legato); flick each beat and stop between them for short, crisp notes (staccato).
- **Subdividing:** in slow music, a much smaller stroke between two beats broadens the coming beat instead of adding one.
- **Fermata and cutoff:** just after a beat, keep the open right hand up and still, and the orchestra sustains that note. Close the hand to cut the sound off, or give the next downstroke to move on.
- **Left hand, open:** in *Your own music*, raise it and the tune climbs; lower it and it sinks. In the classic pieces, it sets the volume instead of the beat size.
- **Left fist** (in *Your own music*): hold it for a darker, minor key, starting from the next bar.
- **Left hand, pointing:** point your index finger toward a section (left to right across the stage, higher for the back rows) to cue it. That section steps forward while the rest make room. In *Your own music*, it also takes over the tune.
- **Left hand, pinching:** bring thumb and index finger together toward a section and it plays softer, until you point at it again.
- **Closed right fist:** hold briefly to pause. Open it and give another downstroke to resume.
- **Hands out of view:** the orchestra pauses after a short grace period.
- **Mouse or touch:** move over the stage. Each downstroke plays the next beat; height changes expression and, in *Your own music*, lifts the tune. Press and hold the mouse button for a fermata; let go to cut off.
- **Play button:** without camera or mouse mode, the orchestra plays on its own at the slider tempo.
- **Sliders:** change tempo and expression directly. Click a section to mute or unmute it.
- **Tracking speed:** the label on the camera preview shows how many camera frames per second are being tracked. Below about 20, add light: a dim room makes the camera slow, and everything lags with it.
- **Hand trace:** the button at the top of the stage shows or hides the glowing path your hands (or the mouse) draw across the orchestra.
- **Keyboard:** Space plays/pauses and M mutes sound when focus is outside a control.

The camera is turned off when you hide the tab, select mouse mode, or press **Turn camera off**. No microphone permission is requested. Video frames and hand landmarks stay in your browser; the app does not record, store, or upload them.

## What is included

- A light layer that makes your conducting visible: each hand leaves a glowing ribbon on stage, every beat sends out a ring, and notes rise as sparks from the musicians who play them.
- An original SVG concert hall with independently animated violins, cellos, flutes, clarinets, brass, and timpani.
- Local, two-hand tracking using pinned MediaPipe Tasks Vision 0.10.21, with GPU inference and CPU fallback.
- Six synthesized instrument parts with stereo positioning, reverb, dynamics, a score scheduler, and individual mute controls. These are synthesized orchestral sounds, not recorded samples.
- **Your own music**, composed live: eight-bar phrases that move through chord progressions and come home at the end of each phrase. The melody is built from short motifs that repeat and develop as your hands steer them. The texture grows from a quiet string pad to full brass and timpani as you conduct louder.
- Short, looping arrangements of Beethoven's **Ode to Joy**, Pachelbel's **Canon in D**, an original **Midnight Waltz**, **Twinkle, Twinkle, Little Star**, Petzold's **Minuet in G**, Brahms's **Lullaby**, **Greensleeves**, the **Largo** from Dvořák's New World Symphony, and Offenbach's **Can-Can**. These are simplified arrangements, not full concert scores.
- Local fonts and tracking assets, permission/error messages, an introductory guide, reduced-motion support, and responsive layouts.

## Source layout

The complete deployable app is in [`web/`](web/). `web/dist/` is the directly served source—there is no generated bundle or build step. The top-level package scripts forward to its development utilities.

- `web/dist/js/app.js`: session controls and interaction wiring
- `web/dist/js/gestures.js`: beat detection (tempo, stroke size, accent, articulation, preparatory beat, subdivision), fermata, fist, pointing and pinch detection, hand-loss handling, and the Easy style's movement and height reading
- `web/dist/js/beat-clock.js`: the musical timeline that follows each conducted beat and holds when the beats stop
- `web/dist/js/tracking.js`: camera lifecycle, model loading, mirrored inference, and landmark drawing
- `web/dist/js/audio.js` and `scores.js`: synthesis, audio scheduling, and arrangements
- `web/dist/js/composer.js`: the live composer (harmony, motifs, melody steering, and orchestration)
- `web/dist/js/fx.js`: the light layer over the stage (hand ribbons, beat rings, and note sparks)
- `web/dist/js/orchestra.js`: SVG musicians, instrument controls, and mapping a pointing hand to a section
- `web/scripts/serve.mjs`: local static server

## Checks

```sh
npm test
npm run check
```

Tests cover tempo estimation at multiple speeds, tremor rejection, tracking gaps, fist holds, hand ordering, score validity, and looping. They also cover beat following: waiting for the first downbeat, locking onto the conductor, holding when the beats stop, and resuming. Stroke size and accents, pointing versus fist, and section cueing are tested too. For the live composer, the tests check that its events are valid, its phrases cadence, the melody follows the hand, and louder conducting fills out the texture. They also check that cues hand over the tune and that a minor key takes effect from the next bar. The conductor's finer gestures are tested as well: the preparatory beat, legato versus staccato, subdivision, fermata, and hushing a section. Live webcam behavior, audio quality, and device-specific performance should also be checked in a real browser.

## Hosting and assets

Serve `web/dist/` over **HTTPS**; `localhost` also supports camera access during development. Serve `.wasm` files as `application/wasm` and `.mjs` as JavaScript. Embedded hosts must grant camera permission to their iframe. The app works as a normal top-level page without an API key or backend.

Tracking assets are vendored for stable versions and same-origin requests. To re-download the exact versions, run `node web/scripts/fetch-tracking.mjs`. Fonts and their licenses can be refreshed with `node web/scripts/fetch-fonts.mjs`. See [`web/THIRD_PARTY.md`](web/THIRD_PARTY.md) for attribution.
