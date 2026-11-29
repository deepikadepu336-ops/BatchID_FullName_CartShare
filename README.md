# CartShare

CartShare is a responsive shared shopping cart for browser-based collaboration.

## Run locally

Open `index.html` directly, or serve the folder:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Features

- Create or join a room using a six-character code
- Add, increase, decrease, and remove cart items
- Persist room data in browser `localStorage`
- Sync open tabs with `BroadcastChannel` and storage events
- View the live activity log and free-shipping progress
- Print an audit-friendly receipt
- Responsive mobile and desktop layout

For public cross-device collaboration, deploy this frontend and connect the room operations to a real-time database or WebSocket backend. GitHub Pages and Netlify can host the static files.