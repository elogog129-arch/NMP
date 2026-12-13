# mpv-web

A minimal, mpv-inspired media player for the browser that plays **local** audio and video files — no server, no build step, no dependencies.

## Run

Open `index.html` directly in a browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Load media

- Press `O` to open local files, or
- Drop audio/video files anywhere onto the window.

Everything stays local: files are read via object URLs and never uploaded.

## Keybindings (mpv-style)

| Key | Action |
| --- | --- |
| `SPACE`, `p` | pause / resume |
| `←` / `→` | seek −5s / +5s (`Shift` = 60s) |
| `↓` / `↑` | seek −60s / +60s |
| `0` / `9`, `*` / `/` | volume ±5 |
| mouse wheel | volume ±5 |
| `m` | mute |
| `[` / `]` | slower / faster (×0.1 steps) |
| `BACKSPACE` | reset speed to 1.0 |
| `<` / `>` | previous / next in playlist |
| `l` | cycle loop: off → file → playlist |
| `s` | screenshot (video only) |
| `o` | cycle time display: total → remaining → off |
| `g` | toggle playlist |
| `O` | open local files |
| `f` | fullscreen |
| `h`, `?` | keybinding help |
| `ESC` | close overlays / leave fullscreen |

Click the video to pause, double-click for fullscreen. The on-screen controller auto-hides during playback, like mpv's OSC.

## Supported formats

Whatever the browser can decode natively: MP4/H.264, WebM, MP3, AAC, FLAC, Ogg, Opus, WAV, and similar containers/codecs. MKV and AVI support varies by browser.

## Notes

- MKV support in Chrome/Firefox is partial; H.264-in-MKV often works, others may not.
- The playlist lives only for the session (files cannot persist across reloads without a server).
