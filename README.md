# TeamViewer prototype

A clickable prototype of a simple remote support flow. One user shares a session code, the other connects and takes control of their desktop. Vanilla HTML/CSS/JS, no build step.

## Run locally

```sh
python3 -m http.server 5193
```

Then open http://localhost:5193.

## Demo mode

The flow plays itself on a loop: Angelo connects, Patricia accepts, Angelo takes control, Patricia stops the session. Use the control bar at the bottom, or the keyboard: Space plays or pauses, ← and → step back and forward, and R restarts. Clicking anywhere in the prototype switches to Interactive mode so you can click through it yourself.

- `?mode=interactive` starts in Interactive mode.
- `?state=open|calling|ringing|declined|connected` jumps straight to a step.

## Structure

- `index.html`: app shell
- `css/app.css`: tokens and styles
- `js/app.js`: screens and flow (state machine)
- `js/demo.js`: auto-play demo, cursors, callouts and the control bar
- `assets/`: images and icons
