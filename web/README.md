# CamMaestro web app

This directory contains the standalone CamMaestro app. Run `npm run dev` and open http://localhost:5173. No dependencies or build step are required; `dist/` contains the served HTML, CSS, JavaScript, model, and fonts.

Click **Enable camera & conduct** to begin. In the default **Easy** style the orchestra keeps time itself: raise a hand to lift the tune and move more to make it grow. Switch to **Conductor** style to lead every beat: Each right-hand downstroke plays the next beat: the orchestra follows your tempo and holds when you stop. By default the orchestra composes the music as you conduct (*Your own music*). Bigger beats play louder, raising your left hand lifts the tune, a left fist turns it minor, and pointing hands the tune to a section. Flowing strokes play legato and flicked ones staccato; a right hand held up and still sustains the note (fermata) and closing it cuts off; a left pinch toward a section makes it play softer. A held right fist pauses. Open your hand and give a downbeat to resume. Mouse mode, touch, sliders, and keyboard controls are also available.

The orchestra has 18 animated players and six independently controlled instrument sections. Web Audio synthesizes the live composition and simplified arrangements of nine pieces: *Ode to Joy*, *Canon in D*, an original *Midnight Waltz*, *Twinkle, Twinkle, Little Star*, Petzold's *Minuet in G*, Brahms's *Lullaby*, *Greensleeves*, the Largo from Dvořák's *New World Symphony*, and Offenbach's *Can-Can*. No recorded samples are used.

Camera frames and landmarks are processed locally using MediaPipe Tasks Vision 0.10.21; they are not uploaded or stored. Camera access requires HTTPS or localhost. Switching modes, hiding the tab, or turning the camera off stops the camera stream. The microphone is never requested.

`npm test` checks gesture processing, beat following, and score integrity. `npm run check` checks JavaScript syntax and local assets. Real camera motion and audio quality still require a browser/device check.

The `.openai/hosting.json` manifest identifies this private Site. Serve `dist/` with JavaScript MIME types for `.mjs` and `application/wasm` for `.wasm`. No backend, API key, or user database is needed.

Third-party notices are in [THIRD_PARTY.md](THIRD_PARTY.md). Application code uses the Apache 2.0 license in [LICENSE](LICENSE).
