"""Serve Warehouse MS locally with explicit static-file and header restrictions."""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, unquote
import mimetypes
import re

ROOT = Path(__file__).resolve().parents[1]
match = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', (ROOT / 'index.html').read_text())
if not match:
    raise RuntimeError('Missing application content security policy')
CSP = match.group(1) + "; frame-ancestors 'none'"

class Handler(BaseHTTPRequestHandler):
    def version_string(self):
        return 'WarehouseMS'

    def end_headers(self):
        for name, value in [('Content-Security-Policy', CSP), ('X-Content-Type-Options','nosniff'),
            ('X-Frame-Options','DENY'), ('Referrer-Policy','no-referrer'), ('Cache-Control','no-store')]:
            self.send_header(name, value)
        super().end_headers()

    def do_GET(self):
        if self.headers.get('Host') not in ('127.0.0.1:3000','localhost:3000'):
            self.send_error(403); return
        name = unquote(urlsplit(self.path).path).lstrip('/') or 'index.html'
        if not re.fullmatch(r'(index\.html|sw\.js|manifest\.webmanifest|(?:src|styles|icons)/(?:[\w-]+/)*[\w.-]+\.(?:js|mjs|css|png|svg))', name):
            self.send_error(404); return
        file = (ROOT / name).resolve()
        if not file.is_relative_to(ROOT) or not file.is_file():
            self.send_error(404); return
        data = file.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', mimetypes.guess_type(file.name)[0] or 'application/octet-stream')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass

if __name__ == '__main__':
    print('Warehouse MS available at http://127.0.0.1:3000/')
    ThreadingHTTPServer(('127.0.0.1',3000), Handler).serve_forever()
