const docs = 'https://github.com/samran2/Prompt-as-Detection-Library/tree/main/apps/developer-api';
const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};

function escape(value) {
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

function form(action, label) {
  return `<form method="post" action="/developers/${action}"><button>${label}</button></form>`;
}

export function portal({account, origin, issuedKey}) {
  const help = '<p>Use a free API key to read the published ATT&amp;CK and ATLAS catalog from your own tools.</p>';
  const signIn = `${help}${form('login', 'Continue with GitHub')}`;
  const key = issuedKey ? `<section><h2>Save your new key</h2>
<p>Copy it now. For your security, the portal only displays the full key here.</p>
<label for="issued-key">API key</label>
<input id="issued-key" type="text" value="${escape(issuedKey)}" size="56" readonly autocomplete="off" spellcheck="false">
<p><a href="/developers">Return to key management</a></p></section>` : '';
  const management = account ? `${key}<section><h2>API access</h2>
<p>${account.keyLastFour ? `Active key ending in <code>${escape(account.keyLastFour)}</code>.` : 'Create a key to get started.'}</p>
<p>Requests today: ${escape(account.used)} of ${escape(account.dailyLimit)}. Quota resets at <time datetime="${escape(account.resetAt)}">midnight UTC</time>.</p>
${issuedKey ? '' : form('key', account.keyLastFour ? 'Rotate key' : 'Create free API key')}
${!issuedKey && account.keyLastFour ? '<p>Rotation or revocation immediately disables the previous key.</p>' + form('revoke', 'Revoke key') : ''}
<h2>Make your first request</h2>
<p>Load <code>PAD_API_KEY</code> from your secret store and run this example in your shell.</p>
<label for="sample">Example request</label>
<textarea id="sample" rows="5" cols="56" readonly spellcheck="false">printf 'Authorization: Bearer %s\\n' "$PAD_API_KEY" | curl --fail --header @- '${escape(origin)}/v1/techniques/T1068'</textarea></section>
${form('logout', 'Sign out')}` : signIn;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Developers · Prompt-as-Detection</title>
<link rel="stylesheet" href="/developers/style.css"></head>
<body><main><header><p>Prompt-as-Detection Library</p><h1>Developer access</h1></header>
${management}<p><a href="${docs}">API documentation</a></p></main></body></html>`;
}

export const portalStyle = `
:root { color-scheme: light dark; font-family: system-ui, sans-serif; background: Canvas; color: CanvasText; }
* { box-sizing: border-box; }
body { margin: 0; }
main { max-width: 44rem; margin-inline: auto; padding: clamp(1rem, 5vw, 3rem); }
header p { margin-block: 0 .4rem; }
h1 { font-size: clamp(1.75rem, 4vw, 2.5rem); margin-block: 0 1.5rem; letter-spacing: -.035em; }
h2 { font-size: 1.2rem; margin-block: 1.5rem .5rem; }
p { line-height: 1.55; }
section { border-top: 1px solid GrayText; margin-block: 1.5rem; }
form { margin-block: .75rem; }
button, input, textarea { min-height: 44px; padding: .65rem; font: inherit; }
button { cursor: pointer; }
input, textarea { display: block; width: 100%; margin-block: .4rem 1rem; font-family: ui-monospace, monospace; }
a { color: LinkText; text-underline-offset: .2em; }
:focus-visible { outline: 3px solid LinkText; outline-offset: 3px; }
`;
