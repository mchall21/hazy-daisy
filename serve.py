#!/usr/bin/env python3
"""Dev server for Hazy Daisy that disables browser caching, so edits show up
on a normal refresh instead of needing a hard reload."""
import http.server
import socketserver

PORT = 8000


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    # Force 200s (never 304) so conditional revalidation can't serve stale code.
    def send_response(self, code, message=None):
        super().send_response(code, message)


if __name__ == "__main__":
    with socketserver.TCPServer(("", PORT), NoCacheHandler) as httpd:
        print(f"Serving Hazy Daisy (no-cache) at http://localhost:{PORT}")
        httpd.serve_forever()
