# DRISHTI 3.0
*Seeing Beyond Blind Spots*

**Team Nirvana** — Sarthak Agrawal, Vinayak Tripathi and Krishan Yadav (individual contributions unassigned).  
Offline bus stop visibility audit & synchronised 3D screening studio | **Simulation and site screening only. Qualified engineering review required.**

## Quick Start (Windows, Offline)

- **One-click Studio launch:** Double-click [start-windows.cmd](start-windows.cmd) (runs `python -m http.server 8000 --bind 127.0.0.1` and opens <http://127.0.0.1:8000/studio.html>).
- **PowerShell:**
  ```powershell
  python -m http.server 8000 --bind 127.0.0.1
  ```
  - Studio 3.0 (Studio, Compare, Sites): <http://127.0.0.1:8000/studio.html>
  - Classic Audit (also opens directly from disk): <http://127.0.0.1:8000/index.html>
  - Guided replay: <http://127.0.0.1:8000/replay.html>

## Tests

```powershell
node test.cjs
node smoke.cjs
node tests/drishti3.test.cjs
```

- See [docs/FEATURE_STATUS.md](docs/FEATURE_STATUS.md) for the honest F01–F21 status table and known blockers.
- See [docs/METHODS_AND_SOURCES.md](docs/METHODS_AND_SOURCES.md) for equations, coordinate frames, assumptions, and attribution.

---

# DRISHTI
*Seeing Beyond Blind Spots*

**Team Nirvana**  
Offline bus stop visibility audit | Working software proof of concept

## 1. Theme and problem

**Protecting Two-Wheeler Riders and Pedestrians.** A bus stopped just before a crossing can block an approaching driver's view of someone waiting to cross. The distance left when the pedestrian first becomes visible may be shorter than the distance the driver needs to stop. The proposed setting is a straight village road with a bus bay near a school in Odisha.

India recorded 36,526 pedestrian road deaths in 2024 (20.6% of road deaths). The national tally includes all locations. FHWA's transit guide describes the specific obstruction. Neither source supplies local field observations for this prototype.

## 2. Solution overview

A district road engineer or transit planner can check three scenarios using the same set of speeds. The first keeps the current bus position, the second changes only the gap and the third also assumes all vehicles respect a speed cap. The tool reports the number of stopping shortfalls and estimates the gap that would match the stopping distance at the 85th percentile speed. It flags cases where the assumed visibility ceiling rules out a solution through bus placement alone.

The result is a question for a site inspection. Never use this prototype to decide when to cross, set a speed limit or approve road works.

## 3. How it works

- `model.js` contains the example speeds, scenario assumptions, input validation and calculation functions. `app.js` connects them to the controls in `index.html`, draws comparisons and exports CSV. `style.css` and the bundled Inter files provide the interface.
- `road.js` draws a top view with the road width exaggerated. The car marker represents the driver's eye. Replay slows the final approach and stops at the first modeled view of the waiting person. It does not simulate impact.
- `replay.html` and `replay.js` run the captioned example using the same model and drawing code. The timeline changes only scenario inputs, selection and replay timing. The captions describe the bundled defaults.
- No API keys, accounts, servers, external runtime libraries, trained models or personal data are required. The application keeps inputs in the active page. Downloaded CSV files contain the entered speeds.

### Geometry and stopping distance

Measure the gap **g** along the road from the front of the bus to the crossing. A stationary waiting point is **b** metres back from the lane edge. Assume that the side of the bus lies on this edge and that the driver follows a line 1.75 m inside the lane. Similar triangles give the longitudinal distance at which the sight line just clears the front corner of the bus.

```text
geometry (m)  = g × (1.75 + b) / b
view (m)      = min(geometry, assumed visibility limit)
v (m/s)       = speed (km/h) / 3.6
stop (m)      = v × reaction time + v² / (2 × deceleration)
margin (m)    = view − stop
shortfall     = margin below zero, allowing a 1e-9 m floating-point tolerance
```

The displayed 85th percentile uses the observation at rank ceil(0.85 × sample size) after sorting modeled speeds. The gap estimate is stop × b / (1.75 + b), rounded up to 0.1 m. If stop exceeds the visibility limit, no finite gap resolves that scenario. Each speed above the trial cap is reduced to the cap for scenario three only. Full compliance is an assumption. Calculations use unrounded numbers.

## 4. Setup and run

1. On Windows, right-click the ZIP and select **Extract All**. Keep the folder together.
2. Open **index.html** in a recent desktop version of Chrome or Edge. No installation is needed. Select **Demo** for the guided replay or open **replay.html** directly.
3. Select **Replay approach**. Switch between the comparison rows, then choose **Rain** and **Night**. Under Night, increase the trial gap to 30 m and inspect the visibility warning.
4. Select **Synthetic speeds** to paste a list of 1 to 5,000 anonymous speeds from 5 to 120 km/h, separated by spaces, commas or line breaks. Omit any header. **Export audit** creates one row per speed per layout. **Reset** restores the defaults.

If local file policies prevent loading, run `python -m http.server 8000 --bind 127.0.0.1` inside the extracted project and open <http://127.0.0.1:8000/>. Stop the server with Ctrl+C.

### Optional tests and demo rebuild

Run these from the DRISHTI folder using Node.js 22 or later. Neither test requires npm packages.

```sh
node test.cjs
node smoke.cjs
```

For an optional MP4 rebuild, install FFmpeg with libx264 on PATH and run the following. The exporter writes a new MP4 in the project root and refuses to overwrite a previous export. The included original is in media. The app and HTML replay work without the build tools.

```sh
npm install --no-save @napi-rs/canvas@0.1.100
node record.cjs
```

## 5. Data, assumptions and credits

The sample is a manually constructed demonstration set in km/h, with no claim of representing a particular location.

```text
28,30,32,33,34,35,36,38,39,40,40,41,42,43,44,45,46,48,50,55
```

| Preset | Visibility limit | Deceleration |
|---|---:|---:|
| Day | 150 m | 3.4 m/s² |
| Rain | 60 m | 2.5 m/s² |
| Night | 25 m | 3.4 m/s² |

The reference reaction time of 2.5 s and deceleration of 3.4 m/s² come from FHWA stopping distance examples. All visibility limits and the lower rain deceleration are illustrative stress inputs. They are neither calibrated weather measurements nor Indian road design requirements. The driver offset, 1 m default setback, 8 m and 18 m gaps and 30 km/h cap are scenario assumptions.

- [MoRTH, Road Accidents in India 2024, section 4.20](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf#page=99) provides national context.
- [FHWA, Pedestrian Safety Guide for Transit Agencies, pp. 28 and 38](https://highways.fhwa.dot.gov/sites/fhwa.dot.gov/files/2022-06/transit_guide.pdf#page=44) describes bus stop visibility.
- [FHWA, Enhanced Night Visibility, Volume V, discussion](https://www.fhwa.dot.gov/publications/research/safety/humanfac/04136/discussion.cfm) describes the stopping distance calculation.
- [Inter](https://github.com/rsms/inter) by the Inter Project Authors, SIL Open Font License 1.1, included in [fonts/OFL.txt](fonts/OFL.txt).
- The demo uses [Node.js](https://nodejs.org/), [@napi-rs/canvas](https://github.com/Brooooooklyn/canvas) and [FFmpeg](https://ffmpeg.org/) with libx264. The PDFs use [ReportLab](https://www.reportlab.com/). OpenAI generated the cover illustration, which depicts a hypothetical site.

## 6. Results, limitations and pilot

Each number below counts simulated approaches with insufficient stopping distance out of the same 20 inputs.

| Scenario | Day | Rain | Night |
|---|---:|---:|---:|
| Current, 8 m | 20 | 20 | 20 |
| Trial, 18 m | 7 | 12 | 20 |
| Trial, 18 m and assumed 30 km/h cap | 0 | 0 | 20 |

The sample's 85th percentile speed is 46 km/h. In daylight, the default 8 m gap gives 22 m of view against about 56 m needed. At 18 m, the view increases to 49.5 m. The modeled threshold at 46 km/h is 20.4 m. At night the 25 m ceiling is below even the 31.05 m required at 30 km/h.

**Verification.** The model passed 141 numerical, input and monotonicity checks. The handler test uses a mock DOM to exercise scenario selection, input errors, replays and generated CSV data. These checks do not validate browser layout or native download prompts. The video captures the running guided canvas replay, without narration. Field accuracy and injury reduction are unknown. Zero shortfalls cannot establish that a crossing is safe.

**Failure modes.** The model treats visibility as immediate recognition. It ignores partial occlusion, vehicle front overhang, hills, curves, pedestrians in motion, other traffic, overtaking, variable braking, glare and the opposite approach. It assumes a straight, level road with one fixed bus fully in its bay. Rural sites with poor markings, unpaved edges or irregular bus positions may violate these assumptions. Separate rain and night presets cannot represent combined conditions.

**Proposed pilot.** Request authority approval for three sites. Use a controlled survey with a stationary target outside live lanes, with no staged pedestrian conflicts. Compare observed and predicted distances, report mean absolute error and flag every overestimate. Review both directions with a qualified engineer. Check local standards, access and where passengers actually cross before contemplating a change.

If the authority approves a trial, retain one comparison site. Predefine a braking-event rule with the engineer and use matched time windows for two weeks before and two weeks after. Count abrupt braking events per 100 pedestrian crossings. Report exposure, raw counts and changes at both trial and comparison sites. A 20% relative reduction is a proposed target. A zero baseline precludes a relative comparison. Check displacement and track injury records over a longer period.

Initial assessment estimate for three sites is ₹15,000, assuming a borrowed speed meter and laptop. Allow six observer-days at ₹1,000, three travel allowances at ₹1,500, ₹3,000 for engineering review and ₹1,500 for materials. This planning assumption excludes civil works, equipment purchase and ongoing monitoring. District engineers would repeat checks after changes to stopping positions or lighting.

## 7. Demo and pitch links

These relative links work from the extracted project. Open the media folder directly if your Markdown reader blocks local links.

- [Guided replay in the browser](replay.html)
- [Captioned demo, 84 seconds](media/DRISHTI_Demo.mp4)
- [Eight-slide pitch](media/DRISHTI_Pitch.pdf)
- [Idea submission](media/DRISHTI_Idea.pdf)

## 8. Team

**Nirvana**  
Sarthak Agrawal, Vinayak Tripathi and Krishan Yadav.

Individual contributions have not yet been assigned. OpenAI ChatGPT and Codex assisted with the concept, prototype code, tests, demonstration and documents. No individual member claims a specific implementation contribution in this version.
