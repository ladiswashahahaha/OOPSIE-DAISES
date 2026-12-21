// Browsers may show a saved copy of the page for a while after an update.
// Ask the site which version is newest and move to it if this one is older.
const mine = document.querySelector('meta[name="version"]').content;

export async function checkForUpdate() {
  if (!location.protocol.startsWith('http')) return; // the downloaded single-file copy
  try {
    const reply = await fetch('version.txt', { cache: 'no-store' });
    const newest = (await reply.text()).trim();
    if (!reply.ok || !/^[0-9a-f]{8}$/.test(newest) || newest === mine) return;
    const url = new URL(location.href);
    if (url.searchParams.get('v') === newest) return; // already tried, so don't go in circles
    url.searchParams.set('v', newest);
    location.replace(url);
  } catch { /* offline: play the copy we have */ }
}
