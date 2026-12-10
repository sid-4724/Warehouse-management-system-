#!/bin/bash
# Finder opens .command files in Terminal. Serve the folder alongside this launcher.
cd "$(dirname "$0")" || exit 1
if ! python3 --version >/dev/null 2>&1; then
  echo "GodownMS needs Python 3 to start a local server. Install Python 3 from python.org, then open this file again."
  exit 1
fi

exec python3 -u - <<'PY'
from errno import EADDRINUSE
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
from urllib.request import urlopen

address = ("127.0.0.1", 3000)
url = "http://127.0.0.1:3000/"
index = Path("index.html")
if not index.is_file() or not Path("src/core/app.js").is_file():
    raise SystemExit("Extract the whole GodownMS ZIP, then open this launcher from the folder containing index.html.")

try:
    server = ThreadingHTTPServer(address, SimpleHTTPRequestHandler)
except OSError as error:
    if error.errno != EADDRINUSE:
        raise
    # Reopen an existing copy on the same origin so its saved records remain accessible.
    try:
        with urlopen(url + "index.html", timeout=2) as response:
            same_app = response.read(1_000_000) == index.read_bytes()
    except OSError:
        same_app = False
    if not same_app:
        raise SystemExit("Port 3000 is in use by another server. Stop that server, then reopen GodownMS.")
    subprocess.run(["open", "-a", "Safari", url], check=True)
else:
    with server:
        print("GodownMS is running at " + url)
        print("Keep this window open while you work. Press Control-C here when you finish.")
        if subprocess.run(["open", "-a", "Safari", url]).returncode:
            print("Open the address above in your browser.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
PY
