// Loads the large data files, which both pages need only after they have started.

/** Loads a script that sets a value on `window`, unless the value is already there, as in the offline file. */
export function loadScript(address: string, value: 'FACTS' | 'GEO'): Promise<void> {
  if (window[value]) return Promise.resolve();
  return new Promise((done, failed) => {
    const script = document.createElement('script');
    script.src = address;
    script.onload = () => done();
    script.onerror = failed;
    document.head.append(script);
  });
}
