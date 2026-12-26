# DRISHTI 3.0 — Methods, Data Sources & Limitations

## Reference Equations (Preserved in `model.js`)
- `v (m/s) = speed (km/h) / 3.6`
- `geometric view (m) = g × (d + b) / b`
- `available view (m) = min(geometric view, visibility ceiling)`
- `stopping distance (m) = v × t + v² / (2 × a)`
- `stopping margin (m) = available view − stopping distance`
- `maxSafeSpeed (km/h) = (-a·t + sqrt((a·t)² + 2·a·sight)) × 3.6`
- Exact partial-compliance range with `N` speeding drivers, `K = round(N × compliance)` slowing, `B` initial shortfalls and `F` fixed by obeying the cap:
  - Lower bound: `B − min(K, F)`
  - Upper bound: `B − max(0, K − (N − F))`

## 3D Simulation Methods (`src/simulation/engine.js`)
- Right-handed road frame in metres: `x` along road (`x=0` crossing), `y` lateral (`y=0` kerb edge, Indian left-hand traffic), `z` height above road plane.
- Fixed timestep: `1/60 s` with deterministic seeded PRNG (`mulberry32`).
- Line-of-sight: 3D ray-AABB slab intersection across 5 sample points on each pedestrian target (head, chest, legs, left/right shoulders). Self-exclusion prevents an observer vehicle from blocking its own camera.
- Speed at crossing line: if `D ≤ v·t`, speed is `v`; otherwise `sqrt(max(0, v² − 2a(D − v·t)))` or `"Stops before crossing"` when `v² − 2a(D − v·t) ≤ 0`.
- Time-to-Collision (TTC): swept 2D footprint overlap over a 5 s horizon under constant-velocity motion assumption.
- Post-Encroachment Time (PET): interval between first actor leaving and second entering the shared crossing band (`0 s` simultaneous occupancy flagged separately).

## Sources & Attribution
- MoRTH, *Road Accidents in India 2024*, section 4.20 (national pedestrian context only).
- FHWA, *Pedestrian Safety Guide for Transit Agencies*, pp. 28 & 38 (bus stop sight-line obstruction concept).
- FHWA, *Enhanced Night Visibility, Volume V* (stopping distance calculation reference).
- Inter font (SIL Open Font License 1.1) bundled in `fonts/`.

## Safety & Evidence Disclaimer
Simulation and site screening only. Qualified engineering review required. Zero shortfalls or green heatmap cells cannot establish that a crossing is safe.
