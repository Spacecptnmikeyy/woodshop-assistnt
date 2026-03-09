# 🪵 WoodShop Assistant

AI-powered woodworking design suite. Upload a photo of any furniture piece and get a complete blueprint — components, material list, optimized cut list, and step-by-step build instructions.

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Set up your API key

Copy the example env file and add your Anthropic API key:

```bash
cp .env.example .env
```

Then edit `.env` and replace `sk-ant-your-key-here` with your actual key from [console.anthropic.com](https://console.anthropic.com/).

### 3. Run in development

```bash
npm run dev
```

This starts both the backend (port 3001) and frontend (port 3000) at the same time. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Deploy to Production

### Build the frontend:

```bash
npm run build
```

### Start the production server:

```bash
npm start
```

This serves the built frontend and the API from a single Express server on port 3001 (or whatever `PORT` is set to in your `.env`).

### Deploy to a host:

**Render / Railway / Fly.io** — push to GitHub, connect the repo, set `ANTHROPIC_API_KEY` as an environment variable, set build command to `npm install && npm run build`, start command to `npm start`.

**VPS / DigitalOcean** — clone the repo, run the build + start commands above, use nginx or pm2 to keep it running.

---

## Project Structure

```
woodshop-project/
├── index.html              # Entry HTML
├── package.json            # Dependencies & scripts
├── vite.config.js          # Vite config with API proxy
├── .env.example            # Environment template
├── server/
│   └── index.js            # Express backend (API proxy + static serve)
└── src/
    ├── main.jsx            # React entry
    ├── App.jsx             # App wrapper
    └── WoodShopAssistant.jsx  # Main application
```

## Features

- **AI Photo Analysis** — Upload any furniture photo, get a full design breakdown
- **Parametric Components** — Edit dimensions and everything recalculates
- **Material List** — Auto-generated with board feet calculations
- **Cut List Optimizer** — Bin-packing algorithm minimizes waste from standard boards
- **Build Steps** — Step-by-step assembly sequence with tools needed
- **Multi-project** — Save and manage multiple designs
