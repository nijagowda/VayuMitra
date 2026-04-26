# VayuMitra Dashboard

React + Vite + Tailwind ground-station UI for Team EEHOO's CanSAT. Polls telemetry from the onboard ESP32 over HTTP and renders live charts with Recharts.

## Develop

```bash
npm install
npm run dev          # http://localhost:3000
```

## Build

```bash
npm run build        # → dist/
npm run preview      # serve the production build
```

## Lint

```bash
npm run lint
```

## Configuring the telemetry endpoint

The dashboard fetches JSON from the ESP32's HTTP server. Update the endpoint URL in [src/App.jsx](src/App.jsx) to match the IP address printed on the ESP32's serial monitor at boot.

## Stack

- React 19
- Vite 8
- Tailwind CSS 3
- Recharts 3
