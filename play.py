# Starts Rigwright on this computer and opens it in your browser. Close this window to stop it.
import functools, http.server, os, webbrowser

class Files(http.server.SimpleHTTPRequestHandler):
    # Windows sometimes has these wrong, and the game will not start without them
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.wasm': 'application/wasm',
                      '.webp': 'image/webp', '.json': 'application/json', '.glb': 'model/gltf-binary', '.css': 'text/css', '.mp3': 'audio/mpeg'}
    def log_message(self, *a): pass

here = os.path.dirname(os.path.abspath(__file__))
handler = functools.partial(Files, directory=here)
try:
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 8123), handler)      # the same address each time keeps your saves
except OSError:
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
url = f'http://localhost:{server.server_address[1]}/'
print('Rigwright is running at', url, '\nClose this window to stop.')
webbrowser.open(url)
try: server.serve_forever()
except KeyboardInterrupt: pass
