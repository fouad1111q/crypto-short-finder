# crypto-short-finder

A self-hosted web app that scans a basket of liquid crypto markets and ranks short ideas by confidence.

## What it does

- scores each market by trend weakness, RSI posture, volume pressure, and recent breakdown behavior
- shows ranked short candidates with entry, stop, target, and reward-to-risk ideas
- keeps working without third-party dependencies by using a built-in simulated market feed in restricted environments

## Run locally

```bash
npm start
```

Then open `http://localhost:3000`.

## Notes

- This environment blocks external market APIs, so the default feed is an internal simulated dataset.
- The code is organized so a real market-data provider can be added later by swapping the snapshot generator in `lib/marketData.js`.
