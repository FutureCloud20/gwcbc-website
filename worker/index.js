// Minimal GitHub OAuth provider for the Decap CMS admin at /admin.
// Everything else falls through to the static site in ./public (via env.ASSETS).

const GITHUB_AUTH_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';

function randomState() {
  return crypto.randomUUID();
}

async function handleAuth(request, env) {
  const state = randomState();
  const url = new URL(GITHUB_AUTH_URL);
  url.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  url.searchParams.set('redirect_uri', new URL('/api/callback', request.url).toString());
  url.searchParams.set('scope', 'repo,user');
  url.searchParams.set('state', state);

  const response = Response.redirect(url.toString(), 302);
  const headers = new Headers(response.headers);
  headers.append('Set-Cookie', `oauth_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  return new Response(null, { status: 302, headers });
}

function getCookie(request, name) {
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

function popupHtml(success, payload) {
  const message = success
    ? `authorization:github:success:${JSON.stringify(payload)}`
    : `authorization:github:error:${JSON.stringify(payload)}`;

  return `<!doctype html>
<html><body>
<script>
(function () {
  function receiveMessage(e) {
    window.opener.postMessage(
      ${JSON.stringify(message)},
      e.origin
    );
    window.removeEventListener("message", receiveMessage, false);
  }
  window.addEventListener("message", receiveMessage, false);
  window.opener.postMessage("authorizing:github", "*");
})();
</script>
</body></html>`;
}

async function handleCallback(request, env) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expectedState = getCookie(request, 'oauth_state');

  if (!code || !state || !expectedState || state !== expectedState) {
    return new Response(popupHtml(false, { message: 'Invalid OAuth state' }), {
      status: 400,
      headers: { 'Content-Type': 'text/html' },
    });
  }

  const tokenResponse = await fetch(GITHUB_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: new URL('/api/callback', request.url).toString(),
    }),
  });

  const tokenData = await tokenResponse.json();

  if (!tokenData.access_token) {
    return new Response(popupHtml(false, { message: tokenData.error_description || 'Failed to get access token' }), {
      status: 400,
      headers: { 'Content-Type': 'text/html' },
    });
  }

  return new Response(popupHtml(true, { token: tokenData.access_token, provider: 'github' }), {
    status: 200,
    headers: { 'Content-Type': 'text/html' },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/auth') {
      return handleAuth(request, env);
    }
    if (url.pathname === '/api/callback') {
      return handleCallback(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
