// Runs a game that is a whole page of its own (its files sit in their own folder) full size inside the computer.
export function framed(root, { src, name, link, quit }) {
  const started = Date.now();
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const box = make('div', 'game framed');
  const page = make('iframe');
  const card = make('div', 'gcard');
  const note = make('p', '', 'Loading…');
  const out = make('button', '', 'Quit to desktop');
  page.src = src;
  page.title = name;
  page.allow = 'fullscreen; autoplay; gamepad';
  card.append(make('h2', '', name), note, out);
  box.append(page, card);
  root.append(box);

  const end = () => {
    clearTimeout(slow);
    window.removeEventListener('message', hear);
    box.remove();
  };
  const leave = () => {
    end();
    quit(Math.round((Date.now() - started) / 1000));
  };
  const hear = e => {
    if (e.source !== page.contentWindow) return;
    if (e.data?.gridlock === 'ready') {
      clearTimeout(slow);
      card.hidden = true;
      page.contentWindow.focus();
    }
    if (e.data?.gridlock === 'quit') leave();
  };
  // If the browser will not show the page in here, say so and offer the game's own page
  const slow = setTimeout(() => {
    note.textContent = `${name} isn’t starting in here. `;
    const a = make('a', 'real', `Open ${name} in its own tab`);
    a.href = link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    note.append(a);
  }, 25000);
  out.onclick = leave;
  window.addEventListener('message', hear);
  return { leave: end };
}
