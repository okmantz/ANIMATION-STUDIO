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
