import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../out/', import.meta.url));
const types = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2',
  '.html': 'text/html', '.json': 'application/json', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml' };

export async function launchBrowser() {
  return chromium.launch({
    headless: true, channel: 'chromium',
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-automation', '--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist',
      ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
  });
}

// Fulfill from the local export, including on the production hostname in cloud tests.
// A request outside the fixture can never reach the network.
export async function preview(browser, { origin = 'https://preview.invalid', options = {}, external } = {}) {
  const context = await browser.newContext({ colorScheme: 'dark', ...options, serviceWorkers: 'block' });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.href === 'https://screws.pardev.net/progress') {
      return route.fulfill({ contentType: 'text/html', body: await readFile(new URL('../legacy/progress.html', import.meta.url)) });
    }
    if (url.origin !== origin) return external ? external(route, url) : route.abort();
    const name = url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '');
    const file = resolve(root, '.' + name);
    if (!file.startsWith(resolve(root) + sep)) return route.abort();
    try {
      await route.fulfill({ body: await readFile(file), contentType: types[extname(file)] ?? 'text/plain' });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await route.fulfill({ status: 404 });
    }
  });
  const cdp = await browser.newBrowserCDPSession();
  const { arguments: flags } = await cdp.send('Browser.getBrowserCommandLine');
  await cdp.detach();
  if (!flags.includes('--mute-audio')) throw Error('Browser must be muted');
  const page = await context.newPage();
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
  });
  if (!gpu || /swiftshader|llvmpipe/i.test(gpu)) throw Error('Hardware rendering required');
  console.log('Renderer', gpu);
  page.setDefaultTimeout(10000);
  return page;
}
