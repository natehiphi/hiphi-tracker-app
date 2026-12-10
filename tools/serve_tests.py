# A static server for the staff8 browser tests (R-432): a 256-connection backlog, since python -m http.server (backlog 5) resets connections
# when staff8 loads its many modules at once, and no caching, so each test reads this commit.
# usage: python3 tools/serve_tests.py <folder> <port>
import sys, os, http.server, socketserver, functools
root, port = sys.argv[1], int(sys.argv[2])
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    request_queue_size = 256
S(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
