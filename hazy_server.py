#!/usr/bin/env python3
"""Hazy Daisy combined server — static site + browser walkie-talkie.

ONE Python process (stdlib only — works under externally-managed / PEP-668
Python) running THREE things concurrently on threads:

  (a) Static file server   (HTTP, port 8000) — serves the Hazy Daisy web app
      with the same no-cache headers as serve.py.
  (b) TCP walkie listener  (port 8002) — speaks the EXISTING "WLKT" protocol
      to Hazel's M5Stack Cardputer (see apps/walkie.py). This is byte-for-byte
      the same protocol as walkie_server.py, so the flashed device app keeps
      working unchanged. When Hazel talks ('U' upstream WAV) it is pushed to
      all connected browsers. The device polls ('P') for talk-back, which the
      browser produced.
  (c) WebSocket server     (port 8001) — hand-rolled stdlib WebSocket (RFC
      6455 handshake + frame decode/encode). The browser uses it to:
        - RECEIVE Hazel's voice: server sends the incoming WAV as a binary
          frame to every connected browser, which auto-plays it.
        - SEND talk-back: browser captures the Mac mic via getUserMedia,
          encodes a 16 kHz mono 16-bit PCM WAV, and sends it as a binary
          frame. The server drops it into the Outbox for the next device poll.

The parent's talk-back mic now comes FROM THE BROWSER, so this server needs no
ffmpeg/sox/afplay for the core flow. afplay is kept as an OPTIONAL local echo
of Hazel's clips (off by default; enable with --afplay).

--------------------------------------------------------------------------
WLKT TCP PROTOCOL (unchanged — do NOT modify; the device depends on it)
--------------------------------------------------------------------------
    4 bytes   magic    b"WLKT"
    1 byte    type     'U' = upstream (device -> server, Hazel talking)
                       'P' = poll     (device asks: any talk-back for me?)
    4 bytes   length   big-endian uint32, payload byte count
    N bytes   payload

  'U' upstream: payload is a complete 16 kHz mono 16-bit LE PCM WAV. Server
                replies 1 byte b"\\x01" (ack), then fans the WAV out to browsers.
  'P' poll:     empty payload. Server replies length(4, BE) + WAV bytes, or
                length 0 if the Outbox is empty. Exactly-once delivery.

--------------------------------------------------------------------------
HOW TO RUN
--------------------------------------------------------------------------
    python3 hazy_server.py

Then open  http://<lan-ip>:8000  in a browser and use the 📻 Walkie screen.

Flags:
    --http-port 8000   static site port
    --tcp-port  8002   WLKT device port (must match the device app)
    --ws-port   8001   browser WebSocket port
    --rate      16000  sample rate (must match the device app)
    --afplay           also play Hazel's clips out loud on the Mac via afplay
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import http.server
import io
import os
import shutil
import socket
import socketserver
import struct
import subprocess
import sys
import tempfile
import threading
import time
import wave

# --------------------------------------------------------------------------
# WLKT protocol constants (must match the device app — do not change)
# --------------------------------------------------------------------------
MAGIC = b"WLKT"
TYPE_UPSTREAM = ord("U")   # legacy: one fixed-length WAV message
TYPE_STREAM = ord("S")     # streaming: 5-byte header, then length(4)+pcm chunks,
                           #            terminated by a length-0 chunk
TYPE_POLL = ord("P")
TYPE_JOKE = ord("J")       # device asks the Mac to SPEAK a joke (macOS `say`)
                           # and stream the spoken PCM back. Header: 5 bytes +
                           # 4-byte joke index. Reply: same chunked PCM stream
                           # as a poll talk-back (0x01, len+pcm chunks, len 0).

# Kid jokes the Mac speaks aloud and streams to the Cardputer. Index sent by
# the device picks one; we wrap so any index is valid.
JOKES = [
    ("Why did the teddy bear say no to dessert? Because she was stuffed!"),
    ("What do you call a sleeping dinosaur? A dino-snore!"),
    ("Why did the cookie go to the doctor? Because it was feeling crummy!"),
    ("What do you call a bear with no teeth? A gummy bear!"),
    ("What is brown and sticky? A stick!"),
    ("Why did the banana go to the party? Because it was so a-peel-ing!"),
    ("Why did the cow cross the road? To get to the moo-vies!"),
    ("What do you call a pig that does karate? A pork chop!"),
    ("What did the ocean say to the beach? Nothing, it just waved!"),
    ("What do you call a dog magician? A labra-cadabra-dor!"),
    ("How do you make a tissue dance? You put a little boogie in it!"),
    ("What is a snowman's favorite breakfast? Frosted Flakes!"),
]

DEFAULT_HTTP_PORT = 8000
DEFAULT_TCP_PORT = 8002
DEFAULT_WS_PORT = 8001
DEFAULT_RATE = 16000
SAMPLE_WIDTH = 2  # 16-bit
CHANNELS = 1

# Never accept an upstream/browser payload bigger than this (~60 s @ 16 kHz
# mono 16-bit), so a bad peer can't make us allocate unbounded memory.
MAX_PAYLOAD = 2 * 1024 * 1024

# RFC 6455 magic GUID for the Sec-WebSocket-Accept hash.
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"


# --------------------------------------------------------------------------
# LAN IP discovery (kept from walkie_server)
# --------------------------------------------------------------------------
def get_lan_ip() -> str:
    """Best-effort LAN IP via a UDP socket to a public address (no packets are
    actually sent) to learn which local interface would route out."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"
    finally:
        s.close()


# --------------------------------------------------------------------------
# Outbox: holds at most one pending talk-back clip for the device to poll.
# --------------------------------------------------------------------------
class Outbox:
    """FIFO queue of talk-back clips waiting for the device to poll. A queue
    (not a single slot) so two quick replies from the parent aren't dropped —
    the device drains them one per poll. Capped so a device that never polls
    can't grow it without bound."""
    MAX_QUEUED = 8

    def __init__(self):
        self._lock = threading.Lock()
        self._q = []  # list of bytes, oldest first

    def put(self, wav: bytes) -> None:
        with self._lock:
            self._q.append(wav)
            if len(self._q) > self.MAX_QUEUED:
                self._q.pop(0)  # drop the oldest

    def take(self):
        with self._lock:
            if self._q:
                return self._q.pop(0)
            return None

    def pending(self) -> bool:
        with self._lock:
            return bool(self._q)


# --------------------------------------------------------------------------
# Browser hub: tracks connected WebSocket clients and fans WAVs out to them.
# --------------------------------------------------------------------------
class BrowserHub:
    def __init__(self):
        self._lock = threading.Lock()
        self._clients = set()  # set of WSConnection

    def add(self, conn) -> None:
        with self._lock:
            self._clients.add(conn)

    def remove(self, conn) -> None:
        with self._lock:
            self._clients.discard(conn)

    def count(self) -> int:
        with self._lock:
            return len(self._clients)

    def broadcast_binary(self, data: bytes) -> None:
        """Send `data` as a binary frame to every connected browser. A dead
        client is dropped, never crashes the others."""
        with self._lock:
            clients = list(self._clients)
        for c in clients:
            try:
                c.send_binary(data)
            except Exception:
                self.remove(c)
                try:
                    c.close()
                except Exception:
                    pass


# --------------------------------------------------------------------------
# Optional local playback (Hazel -> Mac speakers), off unless --afplay
# --------------------------------------------------------------------------
def play_wav_bytes(wav_bytes: bytes) -> None:
    tmp = tempfile.NamedTemporaryFile(prefix="hazel_", suffix=".wav", delete=False)
    try:
        tmp.write(wav_bytes)
        tmp.flush()
        tmp.close()
        afplay = shutil.which("afplay") or "/usr/bin/afplay"
        subprocess.run([afplay, tmp.name], check=False)
    except Exception as e:
        print("  ! local playback failed:", e, flush=True)
    finally:
        try:
            os.unlink(tmp.name)
        except OSError:
            pass


def _wav_duration_seconds(wav_bytes: bytes) -> float:
    try:
        with wave.open(io.BytesIO(wav_bytes), "rb") as w:
            return w.getnframes() / float(w.getframerate() or DEFAULT_RATE)
    except Exception:
        return 0.0


def _normalize_wav(data: bytes, rate: int) -> bytes:
    """Ensure the WAV the browser sent is mono / 16-bit / our rate. The browser
    already encodes that, but if a client sends a different layout we re-wrap
    the PCM (no resample) so the device always sees a clean header. On any parse
    failure, return the bytes unchanged (best effort)."""
    try:
        with wave.open(io.BytesIO(data), "rb") as w:
            if (w.getnchannels() == CHANNELS and w.getsampwidth() == SAMPLE_WIDTH
                    and w.getframerate() == rate):
                return data
            frames = w.readframes(w.getnframes())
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
# (b) TCP walkie listener — the WLKT protocol the device speaks
# --------------------------------------------------------------------------
def _recv_exactly(conn: socket.socket, n: int) -> bytes:
    buf = bytearray()
    while len(buf) < n:
        chunk = conn.recv(n - len(buf))
        if not chunk:
            raise ConnectionError("peer closed mid-message")
        buf += chunk
    return bytes(buf)


def _read_message(conn: socket.socket):
    header = _recv_exactly(conn, 9)  # 4 magic + 1 type + 4 length
    if header[:4] != MAGIC:
        raise ValueError("bad magic: %r" % header[:4])
    msg_type = header[4]
    (length,) = struct.unpack(">I", header[5:9])
    if length > MAX_PAYLOAD:
        raise ValueError("payload too large: %d" % length)
    payload = _recv_exactly(conn, length) if length else b""
    return msg_type, payload


def _pcm_to_wav(pcm: bytes, rate: int = DEFAULT_RATE) -> bytes:
    """Wrap raw 16-bit mono PCM in a 44-byte WAV header."""
    byte_rate = rate * 1 * 2
    return (
        b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVE"
        + b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, byte_rate, 2, 16)
        + b"data" + struct.pack("<I", len(pcm)) + pcm
    )


def _speak_to_pcm(text):
    """Use macOS `say` to speak `text`, convert to 16 kHz mono 16-bit PCM, and
    return the raw PCM bytes (no WAV header). Returns b'' on failure."""
    say = shutil.which("say")
    afconvert = shutil.which("afconvert")
    if not say:
        print("  (no `say` on this host — can't speak jokes)", flush=True)
        return b""
    aiff = tempfile.NamedTemporaryFile(suffix=".aiff", delete=False)
    wavf = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    aiff.close()
    wavf.close()
    try:
        subprocess.run([say, "-o", aiff.name, text], check=False, timeout=20)
        if afconvert:
            subprocess.run([afconvert, "-f", "WAVE", "-d", "LEI16@16000",
                            "-c", "1", aiff.name, wavf.name],
                           check=False, timeout=20)
        else:
            # ffmpeg fallback
            ff = shutil.which("ffmpeg")
            if not ff:
                return b""
            subprocess.run([ff, "-y", "-i", aiff.name, "-ar", "16000",
                            "-ac", "1", "-f", "wav", wavf.name],
                           check=False, timeout=20)
        with wave.open(wavf.name, "rb") as w:
            pcm = w.readframes(w.getnframes())
        return pcm
    except Exception as e:
        print("  (joke TTS failed: %s)" % e, flush=True)
        return b""
    finally:
        for p in (aiff.name, wavf.name):
            try:
                os.unlink(p)
            except OSError:
                pass


def _stream_pcm_reply(conn, pcm):
    """Send PCM to the device as the chunked talk-back reply format:
    0x01, then (len(4)+chunk) repeated, then len 0. Mirrors the poll reply so
    the device's existing chunked player handles it unchanged."""
    conn.sendall(b"\x01")
    CHUNK = 2048
    for off in range(0, len(pcm), CHUNK):
        part = pcm[off:off + CHUNK]
        conn.sendall(struct.pack(">I", len(part)) + part)
    conn.sendall(struct.pack(">I", 0))


def handle_tcp_connection(conn, addr, outbox, hub, do_afplay):
    conn.settimeout(30.0)
    try:
        # Peek the 5-byte prefix (magic + type). Streaming ('S') has no fixed
        # length field, so we can't use _read_message for it.
        prefix = _recv_exactly(conn, 5)
        if prefix[:4] != MAGIC:
            raise ValueError("bad magic: %r" % prefix[:4])
        msg_type = prefix[4]

        if msg_type == TYPE_JOKE:
            # Device wants a joke spoken. Read the 4-byte joke index, speak it
            # via macOS `say`, and stream the PCM back (chunked, same format as
            # a talk-back reply so the device plays it with existing code).
            idx_bytes = _recv_exactly(conn, 4)
            (idx,) = struct.unpack(">I", idx_bytes)
            text = JOKES[idx % len(JOKES)] if JOKES else ""
            print("  -> speaking joke #%d to Hazel: %s" % (idx % len(JOKES),
                  text[:40]), flush=True)
            pcm = _speak_to_pcm(text)
            if pcm:
                print("  -> streaming joke audio (%d PCM bytes)" % len(pcm),
                      flush=True)
                _stream_pcm_reply(conn, pcm)
            else:
                conn.sendall(b"\x00")  # couldn't speak it
            return

        if msg_type == TYPE_STREAM:
            # Read length(4)+pcm chunks until a length-0 terminator, assemble.
            chunks = []
            total = 0
            while True:
                lb = _recv_exactly(conn, 4)
                (clen,) = struct.unpack(">I", lb)
                if clen == 0:
                    break
                if clen > MAX_PAYLOAD or total + clen > MAX_PAYLOAD:
                    raise ValueError("stream too large")
                chunks.append(_recv_exactly(conn, clen))
                total += clen
            try:
                conn.sendall(b"\x01")
            except OSError:
                pass
            pcm = b"".join(chunks)
            wav = _pcm_to_wav(pcm)
            dur = _wav_duration_seconds(wav)
            n = hub.count()
            print("  <- Hazel STREAM (%.1fs, %d bytes) -> %d browser(s)"
                  % (dur, len(wav), n), flush=True)
            hub.broadcast_binary(wav)
            if do_afplay:
                play_wav_bytes(wav)
            return

        # Non-stream types still carry a 4-byte length next.
        lb = _recv_exactly(conn, 4)
        (length,) = struct.unpack(">I", lb)
        if length > MAX_PAYLOAD:
            raise ValueError("payload too large: %d" % length)
        payload = _recv_exactly(conn, length) if length else b""

        if msg_type == TYPE_UPSTREAM:
            # Hazel said something. ACK immediately so the device moves on.
            try:
                conn.sendall(b"\x01")
            except OSError:
                pass
            dur = _wav_duration_seconds(payload)
            n = hub.count()
            print("  <- Hazel (%.1fs, %d bytes) -> %d browser(s)"
                  % (dur, len(payload), n), flush=True)
            hub.broadcast_binary(payload)
            if do_afplay:
                play_wav_bytes(payload)
        elif msg_type == TYPE_POLL:
            wav = outbox.take()
            if wav:
                # Stream the talk-back as raw 16-bit PCM CHUNKS so the device
                # never has to hold the whole clip in its tiny ~45 KB heap (a
                # multi-second WAV is 100+ KB and MemoryError'd the old path).
                # Wire format of a non-empty poll reply:
                #     1 byte  0x01            "streamed PCM follows"
                #     repeat: 4-byte len + len bytes of PCM   (chunk)
                #     4-byte 0                                 (end marker)
                pcm = wav[44:] if len(wav) > 44 else wav  # strip WAV header
                print("  -> streaming talk-back to Hazel (%d PCM bytes)"
                      % len(pcm), flush=True)
                conn.sendall(b"\x01")
                CHUNK = 2048  # bytes (1024 int16 samples) — matches device
                for off in range(0, len(pcm), CHUNK):
                    part = pcm[off:off + CHUNK]
                    conn.sendall(struct.pack(">I", len(part)) + part)
                conn.sendall(struct.pack(">I", 0))  # end of stream
            else:
                conn.sendall(b"\x00")  # nothing queued
        else:
            print("  ? unknown WLKT type from %s: %r" % (addr, msg_type),
                  flush=True)
    except (ConnectionError, ValueError, OSError, socket.timeout) as e:
        print("  (device conn from %s ended: %s)" % (addr[0], e), flush=True)
    finally:
        try:
            conn.close()
        except OSError:
            pass


def serve_tcp(port, outbox, hub, do_afplay):
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("", port))
    srv.listen(8)
    while True:
        try:
            conn, addr = srv.accept()
        except OSError as e:
            print("tcp accept error:", e, flush=True)
            continue
        threading.Thread(target=handle_tcp_connection,
                         args=(conn, addr, outbox, hub, do_afplay),
                         daemon=True).start()


# --------------------------------------------------------------------------
# (c) WebSocket server — hand-rolled RFC 6455 (handshake + framing)
# --------------------------------------------------------------------------
OP_CONT = 0x0
OP_TEXT = 0x1
OP_BINARY = 0x2
OP_CLOSE = 0x8
OP_PING = 0x9
OP_PONG = 0xA


def _ws_accept_key(client_key: str) -> str:
    digest = hashlib.sha1((client_key + WS_GUID).encode("ascii")).digest()
    return base64.b64encode(digest).decode("ascii")


def _read_http_headers(conn: socket.socket) -> dict:
    """Read until CRLFCRLF; parse the request line + headers (case-insensitive)."""
    data = bytearray()
    while b"\r\n\r\n" not in data:
        chunk = conn.recv(1024)
        if not chunk:
            raise ConnectionError("peer closed during handshake")
        data += chunk
        if len(data) > 64 * 1024:
            raise ValueError("handshake too large")
    head = bytes(data).split(b"\r\n\r\n", 1)[0].decode("latin-1")
    lines = head.split("\r\n")
    headers = {"_request_line": lines[0]}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            headers[k.strip().lower()] = v.strip()
    return headers


class WSConnection:
    """One browser WebSocket connection. Send is serialized with a lock so
    concurrent broadcasts from different threads don't interleave frames."""

    def __init__(self, conn: socket.socket, addr):
        self.conn = conn
        self.addr = addr
        self._send_lock = threading.Lock()
        self._closed = False

    def handshake(self) -> bool:
        headers = _read_http_headers(self.conn)
        key = headers.get("sec-websocket-key")
        upgrade = headers.get("upgrade", "").lower()
        if not key or "websocket" not in upgrade:
            # Not a WebSocket request — politely refuse.
            self.conn.sendall(
                b"HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n"
                b"Expected a WebSocket upgrade.\n")
            return False
        accept = _ws_accept_key(key)
        resp = (
            "HTTP/1.1 101 Switching Protocols\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            "Sec-WebSocket-Accept: " + accept + "\r\n\r\n"
        )
        self.conn.sendall(resp.encode("ascii"))
        return True

    # ---- frame encoding (server -> client: no mask) ----
    def _send_frame(self, opcode: int, payload: bytes) -> None:
        header = bytearray()
        header.append(0x80 | opcode)  # FIN + opcode
        n = len(payload)
        if n < 126:
            header.append(n)
        elif n < 65536:
            header.append(126)
            header += struct.pack(">H", n)
        else:
            header.append(127)
            header += struct.pack(">Q", n)
        with self._send_lock:
            if self._closed:
                return
            self.conn.sendall(bytes(header) + payload)

    def send_binary(self, data: bytes) -> None:
        self._send_frame(OP_BINARY, data)

    def send_text(self, text: str) -> None:
        self._send_frame(OP_TEXT, text.encode("utf-8"))

    def _send_pong(self, data: bytes) -> None:
        self._send_frame(OP_PONG, data)

    def send_close(self) -> None:
        try:
            self._send_frame(OP_CLOSE, b"")
        except Exception:
            pass

    def close(self) -> None:
        with self._send_lock:
            self._closed = True
        try:
            self.conn.close()
        except OSError:
            pass

    # ---- frame decoding (client -> server: MUST be masked) ----
    def _recv_exact(self, n: int) -> bytes:
        return _recv_exactly(self.conn, n)

    def read_message(self):
        """Read one (possibly fragmented) data message. Returns (opcode, bytes)
        where opcode is OP_TEXT or OP_BINARY, or None on close. Control frames
        (ping/close) are handled inline."""
        frags = bytearray()
        msg_opcode = None
        while True:
            b0, b1 = self._recv_exact(2)
            fin = b0 & 0x80
            opcode = b0 & 0x0F
            masked = b1 & 0x80
            length = b1 & 0x7F
            if length == 126:
                (length,) = struct.unpack(">H", self._recv_exact(2))
            elif length == 127:
                (length,) = struct.unpack(">Q", self._recv_exact(8))
            if length > MAX_PAYLOAD:
                raise ValueError("ws frame too large: %d" % length)
            mask = self._recv_exact(4) if masked else b"\x00\x00\x00\x00"
            data = bytearray(self._recv_exact(length)) if length else bytearray()
            if masked:
                for i in range(len(data)):
                    data[i] ^= mask[i & 3]

            if opcode == OP_CLOSE:
                self.send_close()
                return None
            if opcode == OP_PING:
                self._send_pong(bytes(data))
                continue
            if opcode == OP_PONG:
                continue
            if opcode == OP_CONT:
                frags += data
            else:
                msg_opcode = opcode
                frags += data
            if fin:
                return (msg_opcode if msg_opcode is not None else opcode,
                        bytes(frags))


def handle_ws_connection(sock, addr, outbox, hub, rate):
    sock.settimeout(None)
    ws = WSConnection(sock, addr)
    try:
        if not ws.handshake():
            ws.close()
            return
    except (ConnectionError, ValueError, OSError) as e:
        print("  (ws handshake from %s failed: %s)" % (addr[0], e), flush=True)
        ws.close()
        return

    hub.add(ws)
    print("  + browser connected (%s); %d total" % (addr[0], hub.count()),
          flush=True)
    try:
        ws.send_text("hello")  # tiny ready signal the page can log
        while True:
            msg = ws.read_message()
            if msg is None:
                break
            opcode, data = msg
            if opcode == OP_BINARY:
                # Talk-back WAV from the browser -> normalize -> outbox.
                wav = _normalize_wav(data, rate)
                outbox.put(wav)
                dur = _wav_duration_seconds(wav)
                print("  <- browser talk-back (%.1fs, %d bytes) queued for Hazel"
                      % (dur, len(wav)), flush=True)
            # text frames are ignored for now (could be future control msgs)
    except (ConnectionError, ValueError, OSError, struct.error) as e:
        print("  (browser %s ended: %s)" % (addr[0], e), flush=True)
    finally:
        hub.remove(ws)
        ws.close()
        print("  - browser disconnected (%s); %d total" % (addr[0], hub.count()),
              flush=True)


def serve_ws(port, outbox, hub, rate):
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("", port))
    srv.listen(8)
    while True:
        try:
            conn, addr = srv.accept()
        except OSError as e:
            print("ws accept error:", e, flush=True)
            continue
        threading.Thread(target=handle_ws_connection,
                         args=(conn, addr, outbox, hub, rate),
                         daemon=True).start()


# --------------------------------------------------------------------------
# (a) Static file server — same no-cache behavior as serve.py
# --------------------------------------------------------------------------
class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control",
                         "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        # Quieter than the default per-request logging.
        pass


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def serve_http(port, directory):
    handler = lambda *a, **kw: NoCacheHandler(*a, directory=directory, **kw)
    httpd = ThreadingHTTPServer(("", port), handler)
    httpd.serve_forever()


# --------------------------------------------------------------------------
# main
# --------------------------------------------------------------------------
def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Hazy Daisy combined server")
    ap.add_argument("--http-port", type=int, default=DEFAULT_HTTP_PORT)
    ap.add_argument("--tcp-port", type=int, default=DEFAULT_TCP_PORT,
                    help="WLKT device port; must match the device app")
    ap.add_argument("--ws-port", type=int, default=DEFAULT_WS_PORT)
    ap.add_argument("--rate", type=int, default=DEFAULT_RATE,
                    help="sample rate; must match the device app")
    ap.add_argument("--afplay", action="store_true",
                    help="also play Hazel's clips out loud on the Mac")
    args = ap.parse_args(argv)

    site_dir = os.path.dirname(os.path.abspath(__file__))

    outbox = Outbox()
    hub = BrowserHub()

    threads = [
        threading.Thread(target=serve_http, args=(args.http_port, site_dir),
                         daemon=True),
        threading.Thread(target=serve_tcp,
                         args=(args.tcp_port, outbox, hub, args.afplay),
                         daemon=True),
        threading.Thread(target=serve_ws,
                         args=(args.ws_port, outbox, hub, args.rate),
                         daemon=True),
    ]
    for t in threads:
        t.start()

    time.sleep(0.2)  # let listeners bind before printing the banner
    ip = get_lan_ip()
    print("=" * 60)
    print(" Hazy Daisy combined server is up")
    print("-" * 60)
    print("  Static site (open this) :  http://%s:%d" % (ip, args.http_port))
    print("                              http://localhost:%d" % args.http_port)
    print("  Browser WebSocket       :  ws://%s:%d" % (ip, args.ws_port))
    print("  Device WLKT (Cardputer) :  %s:%d" % (ip, args.tcp_port))
    print("                              -> set SERVER_HOST=\"%s\" in walkie.py"
          % ip)
    print("-" * 60)
    print("  Open  http://%s:%d  in your browser and tap 📻 Walkie."
          % (ip, args.http_port))
    if args.afplay:
        print("  (afplay echo ON — Hazel's clips also play on this Mac)")
    print("=" * 60, flush=True)

    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        print("\nshutting down. bye!", flush=True)
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
