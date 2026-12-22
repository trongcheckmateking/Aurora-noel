'use strict';

// The source checkout loads files lazily. Embed them only when saving an album.
// The standalone build already contains all assets and omits this helper.
async function inlineAssets(parts) {
  async function load(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error('Cannot load ' + path);
    return response;
  }

  async function encode(path) {
    let bytes = new Uint8Array(await (await load(path)).arrayBuffer());
    // Static hosts sometimes send the compressed model with Content-Encoding: gzip.
    if (path.endsWith('.gz') && (bytes[0] !== 31 || bytes[1] !== 139)) {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (bytes.toBase64) return bytes.toBase64();
    let result = '';
    // Keep the chunks divisible by three so only the last one has padding.
    for (let i = 0; i < bytes.length; i += 24576) {
      result += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)));
    }
    return result;
  }

  async function embed(path) {
    let source = await (await load(path)).text();
    const assets = new Set(source.match(/(?:\.\.\/)?assets\/[\w-]+\.(?:webp|woff)/g));
    await Promise.all([...assets].map(async ref => {
      const kind = ref.endsWith('.woff') ? 'font/woff' : 'image/webp';
      const data = await encode(ref.replace(/^\.\.\//, ''));
      source = source.replaceAll(ref, 'data:' + kind + ';base64,' + data);
    }));
    return source;
  }

  const [css, app, runtime, notices, wasm, model] = await Promise.all([
    embed('src/style.css'), embed('src/app.js'),
    load('vendor/runtime.js').then(r => r.text()),
    load('vendor/NOTICES.txt').then(r => r.text()),
    encode('vendor/wasm.gz'), encode('vendor/model.gz')
  ]);
  const embedded = {auroraApp: '\n' + app, handRuntime: '\n' + runtime,
    licenses: notices, 'bin-wasm': wasm, 'bin-model': model};
  parts[0] = parts[0].replace('<link rel="stylesheet" href="src/style.css">', () =>
    '<style>' + css + '</style>');
  for (const [id, content] of Object.entries(embedded)) {
    const script = document.getElementById(id);
    const position = parts.indexOf(script.outerHTML);
    if (position < 0) throw new Error('Missing script ' + id);
    const tag = script.cloneNode(false);
    tag.removeAttribute('src');
    tag.removeAttribute('data-src');
    tag.textContent = content;
    parts[position] = tag.outerHTML;
  }
}
