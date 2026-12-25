"""Prints the built /rulebook page to public/rulebook.pdf. Needs: pip install playwright && playwright install chromium.
Run from the project root after `npm run build`."""
import functools, http.server, threading
from playwright.sync_api import sync_playwright
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory='dist'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(reduced_motion='reduce')
    page.goto(f'http://127.0.0.1:{srv.server_port}/rulebook/', wait_until='networkidle')
    page.evaluate('document.fonts.ready')
    over = page.emulate_media(media='print') or page.eval_on_selector_all('.page', 'e => e.map(x => x.scrollHeight - x.clientHeight)')
    print('overflow per page (px):', over)
    page.pdf(path='public/rulebook.pdf', prefer_css_page_size=True, print_background=True)
    browser.close()