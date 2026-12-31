// Real Linux in the browser: the emulator v86 (https://github.com/copy/v86)
// and a small Alpine system from https://github.com/zimindev/blog-linux-playground
// Every run starts from a clean copy, so you can break anything
const base = 'https://zimindev.github.io/blog-linux-playground/';
const codeField = document.querySelector('#code');
const output = document.querySelector('#output');
const status = document.querySelector('#status');
let machine, limit, files, attempt = 0;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Linux did not load. Check the connection'));
    document.head.append(script);
  });
}

// the snapshot of the system is kept in the browser after the first download
async function loadSnapshot() {
  const url = base + 'state-v1.bin.zst';
  const cache = await caches.open('blog-linux').catch(() => null);
  const saved = await cache?.match(url);
  if (saved) return saved.arrayBuffer();

  const response = await fetch(url);
  if (!response.ok) throw new Error('Linux did not load: ' + response.status);
  const total = Number(response.headers.get('content-length'));
  const parts = [];
  let loaded = 0;
  for (const reader = response.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    loaded += value.length;
    status.textContent = total ? `Loading Linux… ${Math.round((loaded / total) * 100)}%` : 'Loading Linux…';
  }
  const file = new Blob(parts);
  await cache?.put(url, new Response(file)).catch(() => {});
  return file.arrayBuffer();
}

const toBase64 = (text) => {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/.{76}/g, '$&\n');
};

// remove colours and the numbers of lines in the messages of bash
const clean = (text) => text.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/^(bash: )line \d+: /gm, '$1');

function stop(message) {
  clearTimeout(limit);
  machine?.destroy();
  machine = null;
  status.textContent = message;
}

async function run() {
  const current = ++attempt;
  stop('Loading Linux…');
  output.textContent = '';
  try {
    files ??= Promise.all([loadSnapshot(), loadScript(base + 'libv86.js')]);
    const [snapshot] = await files;
    if (current !== attempt) return;

    machine = new V86({
      wasm_path: base + 'v86.wasm',
      bios: { url: base + 'seabios.bin' },
      vga_bios: { url: base + 'vgabios.bin' },
      memory_size: 320 * 1024 * 1024,
      vga_memory_size: 2 * 1024 * 1024,
      initial_state: { buffer: snapshot.slice(0) },
      autostart: true,
      disable_keyboard: true,
      disable_mouse: true,
      disable_speaker: true,
    });
  } catch (error) {
    files = null;
    if (current === attempt) stop('⛔ ' + error.message);
    return;
  }

  // the machine answers: byte 2, the text, byte 3
  const decoder = new TextDecoder();
  let bytes = [], text = '', size = 0, waiting = true, ended = false, timer;
  const show = () => {
    timer = null;
    text += decoder.decode(new Uint8Array(bytes), { stream: true });
    bytes = [];
    output.textContent = clean(text);
  };
  const finish = (message) => {
    if (current !== attempt) return;
    ended = true;
    clearTimeout(timer);
    show();
    stop(message);
  };

  machine.add_listener('emulator-started', () => {
    status.textContent = 'Running…';
    const time = Math.floor(Date.now() / 1000);
    machine.serial0_send(`${time} ${crypto.randomUUID()}\n${toBase64(codeField.value + '\n')}\n.\n`);
    limit = setTimeout(() => finish('⛔ Stopped: it took longer than 45 seconds'), 45000);
  });
  machine.add_listener('serial0-output-byte', (byte) => {
    if (current !== attempt || ended) return;
    if (waiting) waiting = byte !== 2;
    else if (byte === 3 || size === 20000) {
      ended = true;
      setTimeout(finish, 0, byte === 3 ? 'Done' : '⛔ Stopped: too much output');
    } else {
      size++;
      bytes.push(byte);
      timer ??= setTimeout(show, 100);
    }
  });
}

document.querySelector('#run').addEventListener('click', run);
codeField.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    run();
  }
});

