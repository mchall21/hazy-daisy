#!/usr/bin/env python3
"""Walkie-talkie server — the parent's-computer half of Hazel's walkie-talkie.

This is the macOS side of a two-way push-to-talk walkie-talkie. The other
half is an M5Stack Cardputer-Adv running ``apps/walkie.py`` (in the buddy
device bundle). Both are on the same WiFi ("Cafedisco"). This server:

  1. Receives short audio clips that Hazel records on the Cardputer and plays
     them OUT LOUD on the parent's Mac (via ``afplay``).
  2. Lets the parent talk back: it records a short clip from the Mac mic and
     hands it to the Cardputer (which polls for it), so it plays on the
     M5.Speaker.

It is stdlib-only (no pip installs — works under an externally-managed /
PEP-668 Python). Talk-back mic capture needs ``ffmpeg`` OR ``sox``/``rec`` on
PATH; if neither is present the receive path (Hazel -> Mac) still works and
talk-back is disabled with a clear message.

--------------------------------------------------------------------------
PROTOCOL  (plain TCP, one short-lived connection per message)
--------------------------------------------------------------------------
The server listens on TCP ``PORT`` (default 8002). Every message is:

    4 bytes   magic    b"WLKT"
    1 byte    type     'U' = upstream  (device -> server, Hazel talking)
                       'P' = poll      (device asks: any talk-back for me?)
    4 bytes   length   big-endian uint32, number of payload bytes that follow
    N bytes   payload

Payload format depends on type:

  'U' upstream:  payload is a complete little-endian 16-bit mono PCM WAV file
                 (RIFF header + data). The server writes it to a temp file and
                 plays it with ``afplay``. It replies with a 1-byte status:
                     b"\x01" (got it / playing).

  'P' poll:      payload is empty. The server replies with one frame:
                     4 bytes length (big-endian uint32)
                     N bytes  WAV  (the talk-back clip), or length 0 if none.
                 After sending a clip the server clears its outbox, so each
                 talk-back clip is delivered to exactly one poll.

The Cardputer keeps it simple: it makes a fresh TCP connection for each
upstream clip and for each poll, sends the framed message, reads the reply,
closes. No long-lived socket, no keepalive — robust against the ESP32
dropping the link.

Talk-back is triggered from THIS server's console: press Enter in the
terminal where the server runs to record a clip from the Mac mic and queue
it for the next device poll. (We can't easily do a global hotkey from
stdlib, so the terminal is the push-to-talk button for the grown-up.)

--------------------------------------------------------------------------
AUDIO FORMAT
--------------------------------------------------------------------------
16 kHz, mono, signed 16-bit little-endian PCM, wrapped in a WAV container.
This matches what the Cardputer's M5.Mic produces (the UIFlow MicroPython
``Mic.record`` binding writes signed-16-bit samples) and what M5.Speaker's
``playWav`` consumes. Clips are capped to a few seconds.

--------------------------------------------------------------------------
HOW TO RUN
--------------------------------------------------------------------------
    python3 walkie_server.py

Optional flags:
    --port 8002        TCP port to listen on
    --talk-seconds 3   how long a talk-back recording lasts
    --rate 16000       sample rate (must match the device app)

It prints the LAN IP/port to put into the device app's SERVER_HOST.
Runs alongside serve.py (the static dev server); they use different ports.
"""

from __future__ import annotations

import argparse
import os
import select
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import wave

MAGIC = b"WLKT"
TYPE_UPSTREAM = ord("U")
TYPE_POLL = ord("P")

# Defaults; overridable via CLI.
DEFAULT_PORT = 8002
DEFAULT_RATE = 16000
DEFAULT_TALK_SECONDS = 3
SAMPLE_WIDTH = 2  # 16-bit
CHANNELS = 1

# Guard rail: never accept an upstream payload bigger than this. At 16 kHz
# mono 16-bit a clip is 32 KB/s, so 2 MB is ~60 s — far more than the device
# will ever send (it caps at a few seconds), but bounded so a bad/hostile
# peer can't make us allocate unbounded memory.
MAX_PAYLOAD = 2 * 1024 * 1024


# --------------------------------------------------------------------------
# LAN IP discovery
# --------------------------------------------------------------------------
def get_lan_ip() -> str:
    """Best-effort LAN IP. Uses a UDP socket to a public address (no packets
    are actually sent) to learn which local interface would route out."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"
    finally:
        s.close()


# --------------------------------------------------------------------------
# Framed-message helpers
# --------------------------------------------------------------------------
def _recv_exactly(conn: socket.socket, n: int) -> bytes:
    """Read exactly n bytes or raise ConnectionError if the peer goes away."""
    buf = bytearray()
    while len(buf) < n:
        chunk = conn.recv(n - len(buf))
        if not chunk:
            raise ConnectionError("peer closed mid-message")
        buf += chunk
    return bytes(buf)


def _read_message(conn: socket.socket):
    """Read one framed message. Returns (msg_type:int, payload:bytes)."""
    header = _recv_exactly(conn, 9)  # 4 magic + 1 type + 4 length
    if header[:4] != MAGIC:
        raise ValueError("bad magic: %r" % header[:4])
    msg_type = header[4]
    (length,) = struct.unpack(">I", header[5:9])
    if length > MAX_PAYLOAD:
        raise ValueError("payload too large: %d" % length)
    payload = _recv_exactly(conn, length) if length else b""
    return msg_type, payload


# --------------------------------------------------------------------------
# Playback (received audio -> Mac speakers)
# --------------------------------------------------------------------------
def _wav_duration_seconds(wav_bytes: bytes) -> float:
    try:
        import io

        with wave.open(io.BytesIO(wav_bytes), "rb") as w:
            frames = w.getnframes()
            rate = w.getframerate() or DEFAULT_RATE
            return frames / float(rate)
    except Exception:
        return 0.0


def play_wav_bytes(wav_bytes: bytes) -> None:
    """Write a WAV to a temp file and play it via macOS afplay.

    afplay is blocking, so we run it on the calling thread (each connection is
    already handled on its own thread). Errors are logged, never raised — a
    failed playback must not take down the server.
    """
    dur = _wav_duration_seconds(wav_bytes)
    tmp = tempfile.NamedTemporaryFile(prefix="hazel_", suffix=".wav", delete=False)
    try:
        tmp.write(wav_bytes)
        tmp.flush()
        tmp.close()
        print("  playing %.1fs clip from Hazel..." % dur, flush=True)
        afplay = shutil.which("afplay") or "/usr/bin/afplay"
        subprocess.run([afplay, tmp.name], check=False)
    except Exception as e:
        print("  ! playback failed:", e, flush=True)
    finally:
        try:
            os.unlink(tmp.name)
        except OSError:
            pass


# --------------------------------------------------------------------------
# Talk-back (Mac mic -> queued for device)
# --------------------------------------------------------------------------
class TalkBackRecorder:
    """Records a short clip from the Mac mic into a WAV (in memory).

    Prefers ffmpeg (avfoundation), falls back to sox/rec. If neither exists,
    ``available`` is False and talk-back is disabled gracefully.
    """

    def __init__(self, rate: int, seconds: int):
        self.rate = rate
        self.seconds = seconds
        self.ffmpeg = shutil.which("ffmpeg")
        self.sox = shutil.which("sox") or shutil.which("rec")
        self.available = bool(self.ffmpeg or self.sox)

    def describe_tool(self) -> str:
        if self.ffmpeg:
            return "ffmpeg (avfoundation)"
        if self.sox:
            return "sox/rec"
        return "none (install ffmpeg or sox to enable talk-back)"

    def record_wav(self) -> bytes | None:
        """Record `seconds` of mic audio; return WAV bytes (16 kHz mono 16-bit)
        or None on failure."""
        out = tempfile.NamedTemporaryFile(prefix="parent_", suffix=".wav", delete=False)
        out.close()
        try:
            if self.ffmpeg:
                # avfoundation default audio input is ":0" (no video, audio 0).
                cmd = [
                    self.ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
                    "-f", "avfoundation", "-i", ":default",
                    "-t", str(self.seconds),
                    "-ac", str(CHANNELS), "-ar", str(self.rate),
                    "-sample_fmt", "s16",
                    out.name,
                ]
            else:
                # sox/rec: record mono 16-bit at our rate for N seconds.
                cmd = [
                    self.sox, "-d", "-b", "16", "-c", str(CHANNELS),
                    "-r", str(self.rate), out.name, "trim", "0", str(self.seconds),
                ]
            print("  recording %ds from Mac mic (%s)..."
                  % (self.seconds, self.describe_tool()), flush=True)
            res = subprocess.run(cmd, capture_output=True)
            if res.returncode != 0:
                print("  ! mic capture failed:",
                      res.stderr.decode("utf-8", "replace")[:300], flush=True)
                return None
            with open(out.name, "rb") as f:
                data = f.read()
            return _normalize_wav(data, self.rate)
        except Exception as e:
            print("  ! talk-back recording error:", e, flush=True)
            return None
        finally:
            try:
                os.unlink(out.name)
            except OSError:
                pass


def _normalize_wav(data: bytes, rate: int) -> bytes:
    """Ensure the WAV is mono / 16-bit / our rate. ffmpeg/sox already produce
    that, but if a tool emitted a different layout we re-wrap the PCM so the
    device always sees a clean 16 kHz mono 16-bit WAV. On any parse failure we
    return the original bytes (best effort)."""
    import io

    try:
        with wave.open(io.BytesIO(data), "rb") as w:
            if (w.getnchannels() == CHANNELS and w.getsampwidth() == SAMPLE_WIDTH
                    and w.getframerate() == rate):
                return data
            frames = w.readframes(w.getnframes())
        # Different layout — re-wrap with our header (no resample; the tools
        # were told the right rate, so this only fixes header mismatches).
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w2:
            w2.setnchannels(CHANNELS)
            w2.setsampwidth(SAMPLE_WIDTH)
            w2.setframerate(rate)
            w2.writeframes(frames)
        return buf.getvalue()
    except Exception:
        return data


# --------------------------------------------------------------------------
# Outbox: holds at most one pending talk-back clip for the device to poll.
# --------------------------------------------------------------------------
class Outbox:
    def __init__(self):
        self._lock = threading.Lock()
        self._wav: bytes | None = None

    def put(self, wav: bytes) -> None:
        with self._lock:
            self._wav = wav

    def take(self) -> bytes | None:
        with self._lock:
            wav, self._wav = self._wav, None
            return wav

    def pending(self) -> bool:
        with self._lock:
            return self._wav is not None


# --------------------------------------------------------------------------
# Connection handling
# --------------------------------------------------------------------------
def handle_connection(conn: socket.socket, addr, outbox: Outbox) -> None:
    conn.settimeout(15.0)
    try:
        msg_type, payload = _read_message(conn)
        if msg_type == TYPE_UPSTREAM:
            # Hazel said something. ACK immediately so the device can move on,
            # then play locally.
            try:
                conn.sendall(b"\x01")
            except OSError:
                pass
            play_wav_bytes(payload)
        elif msg_type == TYPE_POLL:
            wav = outbox.take()
            if wav:
                print("  -> delivering talk-back clip to Hazel (%d bytes)"
                      % len(wav), flush=True)
                conn.sendall(struct.pack(">I", len(wav)) + wav)
            else:
                conn.sendall(struct.pack(">I", 0))
        else:
            print("  ? unknown message type from %s: %r" % (addr, msg_type),
                  flush=True)
    except (ConnectionError, ValueError, OSError, socket.timeout) as e:
        # A device dropping the link mid-message is normal; don't crash.
        print("  (connection from %s ended: %s)" % (addr[0], e), flush=True)
    finally:
        try:
            conn.close()
        except OSError:
            pass


def serve(port: int, outbox: Outbox) -> None:
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("", port))
    srv.listen(8)
    ip = get_lan_ip()
    print("=" * 58)
    print(" Hazel walkie-talkie server")
    print(" listening on %s:%d" % (ip, port))
    print(" -> set SERVER_HOST = \"%s\" in the device app (walkie.py)" % ip)
    print("=" * 58, flush=True)
    while True:
        try:
            conn, addr = srv.accept()
        except OSError as e:
            print("accept error:", e, flush=True)
            continue
        t = threading.Thread(target=handle_connection,
                             args=(conn, addr, outbox), daemon=True)
        t.start()


# --------------------------------------------------------------------------
# Console talk-back loop: Enter = record + queue a clip for the device.
# --------------------------------------------------------------------------
def console_loop(recorder: TalkBackRecorder, outbox: Outbox) -> None:
    if not recorder.available:
        print("\n[talk-back DISABLED] No ffmpeg or sox found on PATH.")
        print("Install one to talk back to Hazel:")
        print("    brew install ffmpeg     (or)    brew install sox")
        print("Receiving audio FROM Hazel still works.\n", flush=True)
        return
    print("\n[talk-back READY] Press ENTER to record %ds and send to Hazel."
          % recorder.seconds)
    print("Audio tool: %s\n" % recorder.describe_tool(), flush=True)
    while True:
        try:
            # Block on stdin. select lets us notice EOF (piped/no TTY) cleanly.
            r, _, _ = select.select([sys.stdin], [], [], None)
            if not r:
                continue
            line = sys.stdin.readline()
            if line == "":  # EOF — no interactive console available
                return
            wav = recorder.record_wav()
            if wav:
                outbox.put(wav)
                dur = _wav_duration_seconds(wav)
                print("  queued %.1fs talk-back clip; Hazel's device will pick "
                      "it up on its next poll.\n" % dur, flush=True)
        except (KeyboardInterrupt, EOFError):
            return
        except Exception as e:
            print("  ! talk-back loop error:", e, flush=True)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Hazel walkie-talkie server")
    ap.add_argument("--port", type=int, default=DEFAULT_PORT)
    ap.add_argument("--rate", type=int, default=DEFAULT_RATE,
                    help="sample rate; must match the device app")
    ap.add_argument("--talk-seconds", type=int, default=DEFAULT_TALK_SECONDS,
                    help="length of each talk-back recording")
    args = ap.parse_args(argv)

    outbox = Outbox()
    recorder = TalkBackRecorder(args.rate, args.talk_seconds)

    server_thread = threading.Thread(target=serve, args=(args.port, outbox),
                                     daemon=True)
    server_thread.start()
    time.sleep(0.2)  # let the listen banner print first

    try:
        console_loop(recorder, outbox)
        # If there's no interactive console, just keep serving forever.
        if not recorder.available:
            while True:
                time.sleep(3600)
        else:
            while True:
                time.sleep(3600)
    except KeyboardInterrupt:
        print("\nshutting down. bye!", flush=True)
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
