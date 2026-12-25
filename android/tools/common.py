"""Opens the web app of this repository in a browser, cut off from its database, for the scripts beside this file.
Needs Python with Playwright and its Chromium. SITE can point to another copy of the web app."""
import asyncio, functools, http.server, os, threading
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.environ.get('SITE', os.path.join(HERE, '..', '..'))
ASSETS = os.path.join(HERE, '..', 'app', 'assets')
JUDGED = os.path.join(HERE, 'judged.json')

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def run(work, width=1280, height=800, scale=1):
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=SITE))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    async def go():
        async with async_playwright() as w:
            b = await w.chromium.launch()
            c = await b.new_context(viewport={'width': width, 'height': height}, device_scale_factor=scale, locale='en-US', service_workers='block')
            await c.route('https://**', lambda r: r.abort())
            p = await c.new_page()
            p.on('pageerror', lambda e: print('page error:', e))
            await p.goto(f'http://127.0.0.1:{server.server_port}/index.html')
            await p.wait_for_timeout(600)
            await work(p)
            await b.close()
    asyncio.run(go())
