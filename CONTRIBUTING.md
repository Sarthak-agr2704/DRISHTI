# Contributing to DRISHTI

Thank you for contributing to DRISHTI (*Seeing Beyond Blind Spots*) by Team Nirvana.

## Guidelines
- Keep the classic [index.html](index.html) Audit tool working directly from disk with zero external runtime dependencies.
- Keep **synthetic** and **field** data strictly separated throughout calculations, UI labels, and exports.
- Never claim real-world safety certification, crash probability, or injury reduction from simulations alone.
- Maintain CommonJS compatibility in `model.js` and dual browser/Node compatibility in `src/` modules.

## Running Tests Locally

```powershell
node test.cjs
node smoke.cjs
node tests/drishti3.test.cjs
```

All three suites must pass before opening a pull request.
