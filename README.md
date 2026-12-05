# Storyframe — Story → Animation Studio

Paste a story, get an animated film. A complete 2D animation studio that runs 100% in the browser — no server, no AI, no build step.

## Deploy to GitHub Pages (repo root)

1. Upload **everything in this folder** to the root of your repo (`index.html` must sit at the top level, next to the `js/`, `css/` and `icons/` folders). Keep the `.nojekyll` file.
2. In the repo, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. After a minute your studio is live at `https://<your-username>.github.io/<repo-name>/`.

Updates: push new files and refresh. The app works offline after the first visit and can be installed to a phone's home screen (Share → Add to Home Screen).

## What's inside

- **Story → animation**: a rule-based story reader finds characters, locations, actions (40+ verbs), emotions, effects, time of day, weather and quoted dialogue, then builds scenes, camera moves, music and captions.
- **Storyboard**: scene cards with thumbnails, reorder, duplicate, add scenes by describing them, regenerate from the story.
- **Editor**: stage with drag-to-place characters and props, timeline with draggable/resizable clips (actions, dialogue, camera, effects), inspector for every item, undo/redo, keyboard shortcuts, autosave.
- **Character Studio**: species, skin, face, hair, hats, outfits, items, wings/capes/tails, photo faces, rig proportions with a joint-drag pose tester, voice pitch/speed.
- **Motion Studio**: keyframe custom movements by dragging joints.
- **Location Studio**: 26 preset sets, time of day, weather, your own background images, draggable props.
- **Export**: MP4/WebM video with music and sound effects, animated GIF, PNG frames, printable storyboard, project files.
- **Accounts**: sign up / sign in / guest mode. Accounts and projects are stored privately in this browser (IndexedDB). Use **Account → Download backup** to move your work to another device.

## Tips for stories

Name characters ("a knight named Leo"), say where things happen ("in the dark forest", "at the castle"), use action verbs, and put dialogue in quotes. Tap **Story writing tips** in the app for more.

## v2 — Pro update

- **52 redesigned characters.** They use rounded capsule limbs, smooth shading with rim light, and expressive faces. The roster includes the casual crew, family, professionals, fantasy characters (knight, samurai, viking, pirate, wizard, fairy) and heroes. Captain Volt wears an original *spark-shield* emblem.
- **30 painted landscapes** in `assets/landscapes/`, grouped by City, Fantasy, Nature and Space. Each has a matching ground texture, ambient weather and scene light that tints the characters.
- **A real look for every art style** (`js/styles.js`):
  - **Anime:** animates "on twos", with speed lines, impact frames, bloom and depth of field.
  - **Cartoon:** squash & stretch and dust puffs.
  - **Comic:** ink and halftone, POW lettering, panel slides.
  - **Storybook:** paper texture and page turns.
  - **Noir:** grain and letterbox bars.
  - **Neon:** glow, scanlines and glitches.
  - **Whiteboard:** marker lines that boil.
  - Each style also has its own speech bubbles, captions and fonts.
- **22 transitions:** cut, smash, flash, whip, zoom, glitch, panel, slide, fade, fade-to-white, crossfade, dissolve, wipe, iris, shape, clock, blinds, page turn, hand wipe, ripple, blur and spin. Each scene has a transition-length control. The outgoing scene keeps playing during the transition, so frames never freeze.
- **13 colour filters**, including cinematic, golden hour, horror and VHS.
- **Smarter story engine.** It picks each cut from the story's pacing:
  - Chapter breaks (`***`, `Chapter 2`) and time skips get page turns or long fades.
  - "Suddenly" moments get smash cuts or flashes.
  - Fights get whip pans, and quiet scenes get dissolves.
  - Flashbacks ripple in and out.
  - New places open with an establishing shot.
  - The cut adapts when you change the art style.
- **More effects** (impact, slash, beam, magic circle, vortex, fireworks, heal, teleport…) and **more props** (trees, water, structures, sky…), organised in categories.

## v3 — Cinema update

- **Story director**: detects genre (horror, thriller, drama, romance, comedy, adventure, fantasy, sci-fi, kids, action, noir), first-person narration, flashbacks/memories and inner thoughts. It picks the look, lighting, camera feel, transitions and score to match. Memory scenes play in a dark void; remembered people are not put on screen.
- **New sets**: bathroom, haunted hallway (clocks, three doors), subway platform, train car, void, alley, hospital. Story events drive them: lights flicker or blow out, clocks show the time from the text and melt, doors open, train headlights arrive.
- **Film score engine**: 25 procedural themes (dread, suspense, terror, haunted music box, noir, tragic, melancholy, romance, wonder, epic, action, synthwave…) with convolution reverb, piano, strings, bells, drones and heartbeat. Intensity layers follow the tension of each scene, and the music ducks under speech.
- **Ambience + story SFX**: 29 ambience beds (room tone, subway, rain, forest at night…), plus effects such as shatter, creak, tick, whisper, scream, snap, train horn and rush, placed on the exact line where they happen.
- **Voice-over**: the narrator reads each caption line, and every character gets their own voice (19 presets: dark narrator, eerie girl, demon shadow, elderly man…). Previewable and recastable in Settings → Sound & voice. Voices play in the preview only, because browsers can't record speech synthesis.
- **Caption styles** (14) and **speech-bubble styles** (14), including cinema subtitles, word-highlight karaoke, bold social, typewriter, horror, terminal, whisper, thought cloud, glass and named subtitles.
- **Custom art**: upload full-body PNG characters (with optional extra poses) and your own landscapes with story keywords, and the story reader uses them automatically.

## v4 — Studio update

**New standard cast and sets.** About 110 high-quality cut-out characters (Studio, Hometown and Portrait casts) and 76 painted backdrops, all sliced from the art sheets. They are now preferred automatically when a story is cast. Portrait-style art (head and shoulders only) plays as a bust that rises from the bottom of the frame. A few cells were left out on purpose: the superhero cells with a trademarked chest logo, and the ghost.

**Adding more art**
- *In the app:* go to **Import sheet** (sidebar), drop a character sheet or a landscape sheet, review the cut-outs, name them and save. They are stored on that device.
- *For everyone (baked into the repo):* run `python tools/slice_sheet.py characters sheet.png --group "My Cast" --names names.txt` or `python tools/slice_sheet.py scenes landscapes.png --rows 5 --cols 8`. It writes the images to `assets/` and adds the entries to `js/packs.js`. A new group gets its own section on the Characters page automatically. Installing `rembg` gives cleaner cut-outs on busy backgrounds. See the header of the script for the names-file format.

**Studio voices (HD).** Natural neural voices (Kokoro-82M) run fully in the browser, with a different voice for every character and the narrator, real intonation and faster pacing. The model downloads once (about 90 MB, from Hugging Face) and is then cached. Lines are rendered, the scene timing is fitted to the real line lengths, and they are **mixed into exported videos**. Turn this on under **Sound → Studio voices**. Without it, the app falls back to the system voices.

**Music.** 22 new score themes: heroic, trailer, finale, fairytale, medieval, Christmas, spooky, pirate seafaring/swashbuckle, western, Eastern/taiko, tropical, jazz, lo-fi, hype, sneaky and more. The director detects the story's *world* (pirate, Christmas, space, fairy tale…) and scores each scene to its mood. Voices duck the music automatically.

**Captions and bubbles.** 9 new caption styles (kinetic, outline, highlight, lower-third, trailer, pop, glass, VHS, manga) and 11 new bubble styles (cloud, burst, box, scroll, chat, tag, banner, sticker, pixel, manga, radio).

**Cinematography.** New shots: establishing shot, two-shot, over-the-shoulder, dolly-in, crane, dutch angle, arc and reaction cut. The engine uses rule-of-thirds look-room, camera roll and a subtle ambient camera drift, with tighter dialogue coverage and faster cutting.

**App.** Premium visual polish, mobile bottom-sheet dialogs, bigger tap targets and a smoother Characters page.

## v5 — Cinema update

- **Theatre player** — full-screen and mobile-first. A full-width scrubber with scene markers lets you tap or drag to any moment. Tap to show controls, double-tap left/right to skip 5 s. Real fullscreen with landscape lock; keyboard shortcuts (space, ←/→, F, M).
- **Studio voices by default** — Kokoro neural voices are prepared automatically (one-time download, then cached). The narrator and main roles use the highest-rated voices, each character gets a distinct voice, pitch shifts are gentler and abbreviations are read naturally.
- **Pacing engine** (`js/pacing.js`) — actions play under the narration instead of holding it up. Dead air between lines shrinks to a short breath, and scenes end right after their last line.
- **Captions & bubbles** — long lines split into synced 2–3-line pages that always fit inside their shape. New premium styles: *Premium card*, *Cinematic glass* and *Minimal* bubbles, plus *Studio subtitle* and *Floating card* captions (now the automatic default).
- **Score** — motif-based melodies that repeat, answer and resolve every phrase. Warmer piano, ensemble strings, a human feel and 14 new themes (Cinematic piano, Hope, Sunrise, Battle, Dreamy, Enchanted forest, Desert nights, Celtic, Spy, Heist, Cyberpunk, Storytime, Victory, Nocturne). The director now picks from these based on each scene's mood and the story's world.
- **Art** — 80 new cut-out characters (Adventure Cast, Toon Cast), 78 new painted backdrops and 32 props.
- **Camera** — every line gets coverage, ensembles included. Long lines get a second angle so shots never sit still.
- **UI** — no emojis in the interface. Chips wrap instead of being cut off, page headers stack on phones, and the service worker keeps downloaded voices across updates.
