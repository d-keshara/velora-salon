# Velora — salon website & booking demo

A demo website for a unisex salon in Anuradhapura, with live online booking and an owner dashboard.
Built by D. Kezara (Oreveon Technologies). Velora is not a real business; names, numbers and address are samples.

## What's inside
- **Customer site** — home page, price list, "Find your look" hairstyle and colour preview, 4-step booking with real free slots, manage/cancel a booking.
- **Owner dashboard** (`/admin`) — today's schedule per stylist, week calendar, bookings, customers, messages log, colourful reports, team hours, walk-ins.
- **Live link** — a booking made on the site appears in an open dashboard instantly (same browser).

Front end only: data is kept in the visitor's browser (localStorage) and resets daily. The data layer (`src/data/store.js`) is separate so it can be swapped for a real API and database.

## Run
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output in dist/
```

## Stack
Vite · vanilla JavaScript · GSAP · Lenis · CSS

Photos: Pexels. "Find your look" models: AI-generated.
