// Load the planner alongside the readable HTML. Keep that HTML intact on any
// fetch/import failure. A failed synchronous render also restores the reader.
async function start() {
  const dataUrl = document.querySelector('link[as="fetch"]').href;
  const [data, { mount }] = await Promise.all([
    fetch(dataUrl).then((response) => {
      if (!response.ok) throw new Error('Guide data unavailable (' + response.status + ')');
      return response.json();
    }),
    import(document.querySelector('link[rel="modulepreload"]').href),
  ]);
  if (!data.characters?.length || !data.featCatalog) throw new Error('Incomplete guide data');
  const reader = document.getElementById('reader');
  const shell = document.getElementById('app-shell').content.cloneNode(true);
  const title = document.title;
  const original = [...document.body.childNodes];
  // Keep a reader who has already started using the static guide in place.
  if (reader.querySelector('details[open]') || reader.contains(document.activeElement)) return;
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
start().catch((error) =>
  console.warn('The interactive tools could not start. The reading guide is available.', error),
);
