![ClearSight AI](docs/cover.jpg)

# ClearSight AI

**Expanding access to diabetic eye screening — earlier detection, fairer access, healthier futures.**

ClearSight AI is an interactive web experience built around a HealthTech concept: using
AI-assisted analysis of retinal images to screen for **diabetic retinopathy** (a leading cause of
preventable blindness) earlier and in places where specialists are scarce. The site explains the
problem, lets you explore the human eye in 3D, shows what an AI screen looks for on a retina, and
finishes with a short knowledge quiz.

**Live:** [Landing page](https://paritosh114.github.io/clearsight-ai/) · [AR experience](https://paritosh114.github.io/clearsight-ai/ar.html)

> **Concept and education only.** The AI screen is a simulation with sample results. It is not a medical device and does not diagnose anything.

---

## Highlights

- **Scroll-driven landing page** — the problem, the approach, and the impact, with animated reveals.
- **Interactive 3D eye** — a fully procedural, anatomically-styled eyeball you can rotate; pinch or
  tap *Look inside* and it opens up to reveal the retina within.
- **View it in your space (AR)** — on a phone, place a life-size eye on the floor or a table and
  **move your device into it to see the retina**, using WebXR / iOS Quick Look / Android Scene Viewer.
- **"What the AI sees"** — pick a disease stage and run a simulated screen that highlights
  microaneurysms, haemorrhages and exudates with detection boxes and a graded result.
- **Healthy vs. diabetic retina** — a drag-to-compare slider and a vision simulation.
- **Knowledge quiz** — four questions with instant feedback and a scored result.
- **Accessible & resilient** — respects `prefers-reduced-motion`, works without AR hardware, and
  degrades gracefully if the 3D view can't load.

## Built with

- Hand-written **HTML, CSS and vanilla JavaScript** — no framework, no build step.
- **[Three.js](https://threejs.org/)** for the real-time 3D eye (procedural geometry + canvas
  textures, `OrbitControls`, physically-based materials).
- **[`<model-viewer>`](https://modelviewer.dev/)** with on-the-fly glTF/USDZ export for cross-platform AR.
- Type pairing of **Playfair Display** and **Inter**.

## Run it locally

No build tooling required — it's static files. Serve the folder with any static server, e.g.:

```bash
python3 -m http.server 8000
```

Then open:

- `http://localhost:8000/` — the landing page
- `http://localhost:8000/ar.html` — the 3D eye + AR experience

(AR placement needs a WebXR-capable Android device or an iOS device with Quick Look; the 3D eye,
quiz and simulations work in any modern browser.)

## Project structure

```
index.html            Landing page
ar.html               3D eye explorer + AR + retina AI simulation + quiz
assets/css/style.css  Landing-page styles
assets/css/ar.css     Experience styles
assets/js/main.js     Landing-page interactions
assets/js/ar.js       3D eye, AR export, retina simulation, quiz
```

## Credits

An academic HealthTech project by **Paritosh P Kanada** (University of Liverpool), designed and
built by **TapCards LLC**.

## License

Released under the [MIT License](LICENSE).
