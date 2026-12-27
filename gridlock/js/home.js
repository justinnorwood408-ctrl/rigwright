// Only used when Gridlock runs inside the Rigwright computer: a way back to its desktop, and a word to it once the page works.
if (parent !== window) {
  const tell = what => parent.postMessage({ gridlock: what }, '*');
  const quit = document.createElement('button');
  quit.id = 'quit';
  quit.textContent = 'Quit to desktop';
  quit.style.cssText = 'position:fixed;right:18px;top:18px;min-height:44px;padding:0 18px;z-index:2';
  quit.addEventListener('click', () => tell('quit'));
  document.getElementById('front').append(quit);
  tell('ready');
}
