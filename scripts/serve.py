"""Serves the site the way GitHub Pages does: /venues loads venues.html, unknown addresses load 404.html.

    python scripts/serve.py [port]
"""
import http.server, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def translate_path(self, path):
        full = super().translate_path(path)
        return full + '.html' if not os.path.exists(full) and os.path.isfile(full + '.html') else full

    def send_error(self, code, message=None, explain=None):
        if code != 404:
            return super().send_error(code, message, explain)
        body = open(os.path.join(ROOT, '404.html'), 'rb').read()
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
print(f'http://localhost:{port}/')
http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
