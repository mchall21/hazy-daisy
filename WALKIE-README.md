# Hazel's Walkie-Talkie

A two-way, push-to-talk walkie-talkie between Hazel's **M5Stack Cardputer-Adv**
(MicroPython) and a parent's **Mac**, over the shared WiFi network. Hazel holds
a key and talks; the clip auto-plays **in the parent's browser**. The parent
holds the on-screen **HOLD TO TALK** button and talks back; the reply plays on
the Cardputer's speaker.

The recommended way to run this is the **combined server** `hazy_server.py`,
which serves the Hazy Daisy web app AND runs the walkie-talkie in one process.
The older terminal-driven `walkie_server.py` still exists as a fallback.

| Piece | File | Runs on |
|-------|------|---------|
| Combined server (recommended) | `hazy_server.py` | Parent's Mac (`python3 hazy_server.py`) |
| Browser UI | 📻 **Walkie** screen in the web app | Any browser on the LAN |
| Device app | `apps/walkie.py` (in the `buddy` device bundle) | Cardputer |
| Old terminal server (fallback) | `walkie_server.py` | Parent's Mac |

---

## How to run it (combined server — recommended)

```bash
cd /Users/matthewhall/Dev/hazy-daisy
python3 hazy_server.py
```

Stdlib-only — no `pip install` needed (works under externally-managed /
PEP-668 Python). `hazy_server.py` runs **three** things on threads:

| Service | Port | Purpose |
|---------|------|---------|
| Static site (no-cache) | **8000** | serves the Hazy Daisy web app |
| Browser WebSocket | **8001** | pushes Hazel's voice to the browser; receives talk-back |
| Device WLKT (TCP) | **8002** | the existing protocol the Cardputer speaks |

On start it prints the LAN IP and all three ports, e.g.:

```
  Static site (open this) :  http://192.168.1.64:8000
  Browser WebSocket       :  ws://192.168.1.64:8001
  Device WLKT (Cardputer) :  192.168.1.64:8002
  -> set SERVER_HOST="192.168.1.64" in walkie.py
```

Then on the Mac (or any device on the same WiFi) **open
`http://<lan-ip>:8000`** in a browser and tap **📻 Walkie**.

Flags: `--http-port 8000`, `--ws-port 8001`, `--tcp-port 8002`, `--rate 16000`,
and `--afplay` (also echo Hazel's clips out loud on the Mac via `afplay`).

### Using the browser Walkie screen
- **Hear Hazel:** when Hazel holds her key and talks, the clip auto-plays in
  the browser with a fun "📻 Hazel is talking!" burst. No clicking needed.
- **Talk back:** press and hold the big **HOLD TO TALK** button and speak; let
  go to send. The browser captures the Mac mic (getUserMedia), encodes a
  **16 kHz mono 16-bit PCM WAV** (resampled/downmixed from the browser's native
  rate), and sends it. Hazel's Cardputer picks it up on its next poll (~1.5s).
  - The **first** talk-back triggers a browser **microphone permission** prompt
    — allow it. If denied, the screen shows a clear message and receiving from
    Hazel still works.
  - **Browser mic note:** browsers only allow `getUserMedia` on `localhost` or
    over HTTPS. On `http://<lan-ip>:8000` from *another* device, the mic
    (talk-back) may be blocked by the browser; receiving from Hazel still
    works. On the Mac itself, use `http://localhost:8000` for full talk-back.

If the printed IP differs from the one baked into `apps/walkie.py`, update
`SERVER_HOST` there (see below). The Mac's current IP is **192.168.1.64**
(`ipconfig getifaddr en0`), which is already the default in the device app.

---

## Fallback: old terminal server (`walkie_server.py`)

The original standalone server still works and is unchanged. It plays Hazel's
clips out loud via `afplay` and uses the **terminal as the push-to-talk
button** (press ENTER to record from the Mac mic via `ffmpeg`/`sox`):

```bash
cd /Users/matthewhall/Dev/hazy-daisy
python3 walkie_server.py
```

Flags: `--port 8002`, `--rate 16000`, `--talk-seconds 3`. It speaks the exact
same WLKT protocol on TCP 8002, so the device app works with either server —
just don't run both at once (they'd fight over port 8002).

---

## How to launch the app on the Cardputer

1. Push `apps/walkie.py` to the device (the main agent handles this), e.g.:
   ```bash
   cd /Users/matthewhall/Dev/build-with-claude/buddy
   python3 scripts/push.py --port /dev/cu.usbmodem101 --files apps/walkie.py
   ```
   (USB port varies — glob `/dev/cu.usbmodem*`.)
2. On reboot, `main.py`'s launcher lists `walkie`. Select it.
3. Screen shows **"Hold SPACE"**. Hazel holds **SPACE** to record, releases to
   send. **Q** or **ESC** exits back to the launcher.

The device's WiFi (`Cafedisco`) is already up at boot via `wifi_event.py`, so
the app just opens TCP connections to `SERVER_HOST:SERVER_PORT`.

`SERVER_HOST` / `SERVER_PORT` are editable constants at the top of
`apps/walkie.py` (default `192.168.1.64:8002`).

---

## Audio format & protocol

**Audio:** 16 kHz, mono, signed 16-bit little-endian PCM, wrapped in a WAV
container. This matches both ends of the M5 audio stack (see API notes below).
Recordings on the device are capped at **4 seconds** (`MAX_REC_SECONDS`) to fit
RAM (~128 KB) and transfer quickly.

**Protocol:** plain TCP, one short-lived connection per message (no long-lived
socket — robust against the ESP32 dropping the link). Server listens on TCP
**8002**. Each message:

```
4 bytes  magic    "WLKT"
1 byte   type     'U' upstream (device->server) | 'P' poll (device asks for talk-back)
4 bytes  length   big-endian uint32 (payload byte count)
N bytes  payload
```

- **'U' upstream:** payload = a complete 16 kHz mono 16-bit WAV. Server ACKs
  with `\x01` and plays it via `afplay`.
- **'P' poll:** empty payload. Server replies `length(4, BE) + WAV bytes`, or
  length `0` if nothing queued. A queued talk-back clip is delivered to exactly
  one poll, then cleared.

---

## Dependencies

- **Receiving from Hazel (Hazel -> Mac):** none beyond the Python stdlib +
  macOS `afplay` (always present). Works out of the box.
- **Talk-back (Mac -> Hazel):** needs **`ffmpeg`** *or* **`sox`/`rec`** on PATH
  for mic capture. The server auto-detects (`ffmpeg` preferred). On this Mac
  **`ffmpeg` is present** (`/opt/homebrew/bin/ffmpeg`), so talk-back works. If
  neither tool exists, talk-back is disabled with a clear message and the
  receive path still works. To install: `brew install ffmpeg` (or `sox`).
  - First talk-back use may trigger a macOS **microphone permission** prompt
    for your terminal app — allow it.

---

## ⚠️ M5 Mic / Speaker API calls assumed — VERIFY ON-DEVICE

The device app was written against the
[uiflow-micropython](https://github.com/m5stack/uiflow-micropython) C bindings
(`mpy_m5mic.cpp`, `mpy_m5spk.cpp`) and the official
[Mic](https://uiflow-micropython.readthedocs.io/en/latest/hardware/mic.html) /
[Speaker](https://uiflow-micropython.readthedocs.io/en/latest/hardware/speaker.html)
docs, but it has **not been run on this specific board**. Verify these on-device:

| Call | Assumption | Source of confidence |
|------|-----------|----------------------|
| `M5.Mic.begin()` -> bool | enables mic | docs + binding |
| `M5.Mic.end()` | disables mic, frees I2S | docs + binding |
| `M5.Mic.record(buf, rate, stereo)` | `buf` is a **bytearray of int16 samples**; binding does `array_len = len(buf)//2`, treats bytes as signed-16-bit PCM. `rate` int (default 16000), `stereo` bool | **C binding `mpy_m5mic.cpp`** casts `(int16_t*)bufinfo.buf`, `len/2` |
| `M5.Mic.isRecording()` -> int | `0` == finished | docs + binding |
| `M5.Speaker.begin()` -> bool | enables speaker | docs + binding |
| `M5.Speaker.end()` | disables speaker | docs + binding |
| `M5.Speaker.setVolume(0..255)` | volume; falls back to `setVolumePercentage(0..100)` | docs |
| `M5.Speaker.playWav(wav_bytes)` | plays a full WAV buffer (header+data) | docs + binding |
| `M5.Speaker.isPlaying()` -> bool | playback in progress | docs + binding |

**Key facts the code relies on (confirmed in the C bindings, not on hardware):**

1. **16-bit, not 8-bit.** Both `Mic.record` and `Speaker.playRaw`/`playWav`
   bindings interpret the passed buffer as **signed 16-bit LE PCM**
   (`bufinfo.len / 2` samples). The UIFlow example's `bytearray(8000*5)` is
   therefore ~2.5s at 8000 Hz, **not** 5s — the "5" was just buffer sizing.
   The WAV we build/play uses 16-bit accordingly.
2. **Mic and Speaker share the I2S bus** on the Cardputer and **cannot be
   active at once.** The app calls `Mic.end()` before `Speaker.begin()` and
   re-`begin()`s the mic after playback (mirroring the UIFlow mic example).
3. **Object access:** code uses `M5.Mic` / `M5.Speaker`, with a fallback that
   resolves bare `Mic` / `Speaker` globals (some firmwares expose them via
   `from M5 import *`). See `_resolve_audio()`.

All M5 audio calls are wrapped in `try/except` — a signature mismatch on the
real board degrades gracefully (friendly on-screen error) instead of crashing.

**Most likely things to need a tweak on-device:**
- `setVolume` vs `setVolumePercentage` naming.
- Whether `playWav` accepts an in-memory WAV buffer vs only a file path on
  this firmware (there is also `playWavFile(path)`). If `playWav(bytes)` fails,
  the fallback is to write the WAV to `/flash` and call `playWavFile`, or use
  `playRaw(pcm_bytes, 16000)` on the raw PCM (strip the 44-byte header).
- Mic gain may be low; `M5.Mic.config(magnification=...)` can boost it.

---

## What was verified without the device

### Combined server (`hazy_server.py`) — browser flow
- `python3 -m py_compile hazy_server.py` passes; `node --check` passes for
  `js/games/walkie.js` and `js/app.js`.
- **Static (a):** `curl -I http://localhost:8000/index.html` returns 200 with
  the same `Cache-Control: no-store, …` / `Pragma: no-cache` / `Expires: 0`
  headers as `serve.py`.
- **TCP WLKT (b):** a synthetic `U` message (Hazel's WAV) is ACK'd `\x01`; a
  `P` poll returns a queued talk-back byte-exact, and a second poll returns
  length 0 (exactly-once) — identical to `walkie_server.py`.
- **WebSocket (c):** hand-rolled RFC 6455 — handshake completes with a
  correct `Sec-WebSocket-Accept` (SHA1+base64 of key+GUID); a client binary
  (masked) frame is decoded into the Outbox; a server binary frame is
  delivered to the browser.
- **End-to-end fanout:** a connected browser receives Hazel's `U` WAV as a WS
  binary frame **byte-exact**; a browser talk-back WAV sent over WS is picked
  up by the next device `P` poll byte-exact.
- **Browser WAV encoder math** (ported to node): a 48 kHz tone resampled →
  16 kHz mono int16 + 44-byte header parses back as **16000 Hz / 1ch / 16-bit**,
  correct byteRate/blockAlign, with amplitude preserved.
- **Page render:** headless Chrome `--dump-dom` shows the `📻 Walkie` menu
  button, `#walkie` screen, `#walkie-talk` button, and the `walkie.js` script
  tag, with no parse errors; server log confirms the browser opened a WS,
  received Hazel's clip, and queued a talk-back.
- **Resilience:** a browser disconnect mid-message and a device drop are each
  logged and handled without crashing the other listeners.

### Needs the physical Cardputer to fully confirm
- The full **round-trip with the real device**: Hazel pressing her key →
  browser auto-play, and the browser's HOLD-TO-TALK WAV actually playing on
  the **M5.Speaker**. The protocol and WAV format are byte-identical to what
  `walkie_server.py` + `apps/walkie.py` already use, so this is expected to
  work, but it was not exercised against hardware here.
- **Browser mic permission UX** on the actual parent browser (the denied-path
  message is implemented and the happy path verified via the encoder test, but
  the live `getUserMedia` prompt depends on the browser/OS).

### Original terminal server (`walkie_server.py`) — unchanged, still valid
- `python3 -m py_compile` passes for **both** `walkie_server.py` and
  `apps/walkie.py` (the device app was compiled against stub M5 modules).
- Receive + `afplay`, talk-back delivery, device-built WAV parsing, and
  bad-magic/truncation resilience were all previously verified.
- Mac LAN IP **192.168.1.64** discovered and baked into `SERVER_HOST`.
