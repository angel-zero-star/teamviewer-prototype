# TeamViewer prototype

A clickable prototype of a simple remote support flow. One user shares a session code, the other connects and takes control of their desktop. Vanilla HTML/CSS/JS, no build step.

## Run locally

```sh
python3 -m http.server 5193
```

Then open http://localhost:5193.

## Structure

- `index.html`: app shell
- `css/app.css`: tokens and styles
- `js/app.js`: screens and flow
- `assets/`: images and icons
