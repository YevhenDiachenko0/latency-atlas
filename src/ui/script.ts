// The addresses of files that load after the page has started, and the two large data files among them.

/** The address of a file. On the public site it has another name for every version, because browsers keep it for a year. */
export function addressOf(file: string): string {
  const name = file.replace('../', '');
  return file.replace(name, window.NAMES?.[name] ?? name);
}

/** Loads a script that sets a value on `window`, unless the value is already there, as in the offline file. */
export function loadScript(file: string, value: 'FACTS' | 'GEO'): Promise<void> {
  if (window[value]) return Promise.resolve();
  return new Promise((done, failed) => {
    const script = document.createElement('script');
    script.src = addressOf(file);
    script.onload = () => done();
    script.onerror = failed;
    document.head.append(script);
  });
}
