// Cloudflare Pages project serving the previous hostname.
const destination = 'https://screw-sort.pardev.net';
const redirect = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/progress' && url.hostname === 'screws.pardev.net') {
      const page = await env.ASSETS.fetch(request);
      const headers = new Headers(page.headers);
      headers.set('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; frame-ancestors " + destination);
      headers.set('Cache-Control', 'no-store, no-transform');
      headers.set('X-Robots-Tag', 'noindex');
      return new Response(page.body, { status: page.status, headers });
    }
    const next = new URL(destination);
    next.pathname = url.pathname;
    next.search = url.search;
    return Response.redirect(next.href, 301);
  },
};

export default redirect;
