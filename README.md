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
