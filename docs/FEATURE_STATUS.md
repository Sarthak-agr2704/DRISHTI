# DRISHTI 3.0 — Feature Status Checklist (F01–F21)

**Team Nirvana** — Sarthak Agrawal, Vinayak Tripathi and Krishan Yadav (individual roles unassigned).  
Last verified: 2026-12-26 (local Node.js `v24.16.0`, Python `3.14.5`).

| ID | Capability | Status | Implementation Paths | Verification / Notes |
|---|---|---|---|---|
| F01 | AI road scanner | Partial (Manual + Validation) | `src/vision/scanner.js`, `studio.html` | Media validation, local-only handling, and manual annotation schema implemented. **Blocker:** local ONNX Runtime Web model weights are not bundled in this offline package; honestly disclosed in UI. |
| F02 | Editable 3D road digital twin | Working (Software 3D) | `src/core/scenario.js`, `src/views/studio-view.js`, `src/vision/scanner.js`, `studio.js` | Dimensioned metre-based road, 4-point planar homography solver with collinearity rejection & residual reporting, bus gap, weather, parking, hump, undo/redo, reset. |
| F03 | Ghost pedestrian simulation | Working | `src/simulation/engine.js`, `src/views/studio-view.js` | Dashed ghost outline in overhead view when hidden; true occlusion in driver view; optional labelled `Analysis overlay (X-ray)`; `Jump to first view` button. |
| F04 | Driver and rider perspectives | Working | `src/views/studio-view.js`, `studio.js` | Attached camera for approaching car and opposite motorcycle with editable eye height/front offset/FOV and self-exclusion from occlusion rays. |
| F05 | Pedestrian perspective | Working | `src/views/studio-view.js`, `studio.js` | Pedestrian eye camera with Left / Forward / Right look toggles and seated low eye-height preset (`1.05 m`). No real-world crossing command issued. |
| F06 | Dynamic blind spots | Working | `src/simulation/engine.js` | 3D ray-AABB slab intersection across 5 target sample points per pedestrian; separates hidden-geometry, outside-fov, beyond-range, partial, visible; names nearest blocker and tracks hidden duration/distance. |
| F07 | Near-miss analysis | Working (Trajectory Engine) | `src/simulation/engine.js`, `studio.js` | Swept 2D footprint TTC, conflict-zone PET, simultaneous occupancy detection, min separation, and `Unknown`/no-overlap handling. Video track import awaits F01 detector weights. |
| F08 | AI-assisted road redesign | Working (Algorithmic Search) | `src/simulation/engine.js`, `studio.html` | Transparent enumeration over intervention bundles returning top 3 distinct feasible candidates, cost breakdown, worst-case margin, remaining failures, or `No feasible option under these constraints`. |
| F09 | Ghost Crossing event inspector | Working | `studio.js`, `src/simulation/engine.js` | Event list with first geometric visibility, assumed recognition, brake onset, click-to-seek across all cameras, speed at crossing line, stopping margin and blocker name. |
| F10 | What-if infrastructure editor | Working | `studio.js`, `src/simulation/engine.js` | Immutable baseline vs. trial branch (`+15 m bus gap`, clear parked auto, speed hump, restore baseline) with paired side-by-side comparison and delta table. |
| F11 | Spatial risk heatmap | Working | `src/simulation/engine.js`, `src/views/studio-view.js` | 2 m × 2 m road-space cell grid distinct from the 25-cell intervention grid; tracks hidden duration, blocked ratio, negative stopping margin, and conflicts. |
| F12 | Human behaviour simulator | Working | `src/core/scenario.js`, `src/simulation/engine.js` | 6 editable example profiles: walking, child running, slow walk, distracted pause, turn-back mid-crossing, seated viewpoint. |
| F13 | Conflict replay and rewind | Working | `studio.js`, `studio.html` | Play/pause, −0.2 s / +0.2 s step, scrubber, `0.25×`–`4×` speed, `Jump to first view`, `Fork here`, keyboard shortcuts (`Space`, `←/→`, `F`). |
| F14 | GIS risk map | Working (Offline Grid + GeoJSON) | `src/planning/sites.js`, `studio.js` | Offline coordinate grid with clickable pins, GeoJSON export/import, and attribution. External map tiles intentionally omitted for offline operation. |
| F15 | Infrastructure cost optimiser | Working | `src/simulation/engine.js`, `studio.html` | Editable INR budget, mutual exclusions (`bus-10` vs `bus-15`), whole-bundle evaluation, cheapest target-meeting option, and sample-estimate labelling. |
| F16 | School-zone mode | Working | `src/core/scenario.js`, `studio.js` | Ready-to-run `School Dismissal` preset with 2 buses, parked two-wheelers, and 3 pedestrian groups. |
| F17 | Night visibility analysis | Working | `src/simulation/engine.js`, `src/views/studio-view.js`, `model.js` | Preserves Day, Rain, Night, Wet night; separates headlamp rendering from numerical visibility ceiling (`25 m`). |
| F18 | Multi-vehicle simulation | Working | `src/core/scenario.js`, `src/simulation/engine.js` | Specs for car, bus, truck, motorcycle, auto-rickshaw; static & moving obstacles with distinct dimensions, eye height, and braking assumptions. |
| F19 | Bidirectional traffic | Working | `src/core/scenario.js`, `src/simulation/engine.js` | Indian left-hand traffic default with eastbound car (Lane 1) and westbound motorcycle (Lane 2) tracked independently. |
| F20 | English, Hindi and Odia | Working (Draft HI/OR) | `src/i18n/messages.js`, `studio.js` | Persistent language switcher translating primary navigation, controls, disclaimers, and labels. HI/OR are marked as draft translations needing native review. |
| F21 | Municipal dashboard | Working | `src/planning/sites.js`, `studio.html` | Searchable synthetic sites table separating `synthetic` from `field` evidence, priority rationale, cost estimates, and persistent `Needs engineering review` state. |

## Known Limitations / Unverified Checks
- Browser visual layout/rendering verification via Playwright or Chrome DevTools MCP was unavailable in this session; verified via Node.js unit, regression, and mock DOM suites.
- ONNX Runtime Web object detection weights are not bundled; F01 runs validation + manual review only.
- Devanagari and Odia font rendering depends on system fonts if additional Noto Sans font files are not bundled in `fonts/`.
