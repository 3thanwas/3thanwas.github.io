// Load the planner alongside the readable HTML. Keep that HTML intact on any
// fetch/import failure. A failed synchronous render also restores the reader.
async function start() {
  // Native hash jumps are automatic. Scrolling away from that anchor means
  // someone is already using the reader, even without focus or an open panel.
  const initialHash = location.hash;
  let interacted = false;
  const watch = new AbortController();
  for (const type of ['wheel', 'touchmove', 'keydown']) {
    window.addEventListener(
      type,
      () => {
        interacted = true;
      },
      { signal: watch.signal, passive: true },
    );
  }
  const dataUrl = document.querySelector('link[as="fetch"]').href;
  const [data, { mount }] = await Promise.all([
    fetch(dataUrl).then((response) => {
      if (!response.ok) throw new Error('Guide data unavailable (' + response.status + ')');
      return response.json();
    }),
    import(document.querySelector('link[rel="modulepreload"]').href),
  ]).finally(() => watch.abort());
  if (!data.characters?.length || !data.featCatalog) throw new Error('Incomplete guide data');
  const reader = document.getElementById('reader');
  const shell = document.getElementById('app-shell').content.cloneNode(true);
  const title = document.title;
  const original = [...document.body.childNodes];
  // Keep a reader who has already started using the static guide in place.
  const anchor = document.getElementById(initialHash.slice(1));
  const targetY = anchor
    ? Math.max(
        0,
        scrollY +
          anchor.getBoundingClientRect().top -
          (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) -
          (parseFloat(getComputedStyle(anchor).scrollMarginTop) || 0),
      )
    : 0;
  const maxY = document.documentElement.scrollHeight - innerHeight;
  const moved = scrollY > 0 && Math.abs(scrollY - Math.min(maxY, targetY)) > 36;
  if (
    interacted ||
    moved ||
    location.hash !== initialHash ||
    reader.querySelector('details[open]') ||
    reader.contains(document.activeElement)
  ) {
    const button = document.createElement('button');
    button.className = 'btn primary openPlanner';
    button.textContent = 'Open planner';
    button.addEventListener(
      'click',
      () => {
        button.remove();
        activate();
      },
      { once: true },
    );
    reader.append(button);
    return;
  }
  activate();
  function activate() {
    try {
      document.body.replaceChildren(shell);
      mount(data);
      window.scrollTo(0, 0);
    } catch (error) {
      document.body.replaceChildren(...original);
      document.title = title;
      throw error;
    }
  }
}
start().catch((error) =>
  console.warn('The interactive tools could not start. The reading guide is available.', error),
);
