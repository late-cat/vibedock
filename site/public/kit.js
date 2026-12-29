// VibeDock kit: tells the VibeDock page when somebody is really playing, so their pass can pay this game.
//
//   <script src="https://YOUR-VIBEDOCK-HOST/kit.js"></script>
//   <script>VibeDock.init({ owner: 'G…', isPlaying: () => game.state === 'playing' })</script>
//
// `owner` is the public address that lists the game. VibeDock pays no listing of this game made by anybody else.
// It sends that address and one yes or no a second to the page that frames the game, and nothing else: no wallet, no
// keys, no network requests. Outside VibeDock it does nothing. Without isPlaying, any visible tab with recent input counts as playing.
(() => {
  const VERSION = 2, IDLE_MS = 60_000;
  let started = false, lastInput = 0;

  function init({ owner = null, isPlaying = () => true, idleMs = IDLE_MS } = {}) {
    if (started || window.parent === window) return;
    started = true;
    lastInput = performance.now();
    const touch = () => { lastInput = performance.now(); };
    for (const type of ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'])
      addEventListener(type, touch, { capture: true, passive: true });

    const padUsed = () => [...(navigator.getGamepads?.() ?? [])].some(p =>
      p && (p.buttons.some(b => b.pressed) || p.axes.some(a => Math.abs(a) > 0.3)));

    const tick = () => {
      if (padUsed()) touch();
      let playing = false;
      try { playing = !!isPlaying(); } catch (e) { console.warn('[vibedock] isPlaying failed', e); }
      playing = playing && !document.hidden && performance.now() - lastInput < idleMs;
      // the message holds nothing private, so any framing page may read it
      window.parent.postMessage({ source: 'vibedock-kit', version: VERSION, playing, owner }, '*');
    };
    tick();
    setInterval(tick, 1000);
  }

  window.VibeDock = { init, version: VERSION };
})();
