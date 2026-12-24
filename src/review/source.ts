const url = new URL("./REQUIREMENTS.md", document.baseURI);
if (__REQUIREMENTS_VERSION__) url.searchParams.set("v", __REQUIREMENTS_VERSION__);

// Keep the previous document on screen until its replacement is ready.
export function watchDocument(render: (text: string) => void, reportError: (failed: boolean) => void) {
  let previous: string | undefined;
  let etag: string | null = null;
  let timer: number | undefined;
  let pending: AbortController | undefined;

  function pause() {
    clearTimeout(timer);
    pending?.abort();
    pending = undefined;
  }

  async function check() {
    if (document.hidden || pending) return;
    const controller = new AbortController();
    pending = controller;
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        cache: "no-store",
        headers: etag ? { "If-None-Match": etag } : {},
      });
      if (response.status !== 304) {
        if (!response.ok || response.headers.get("content-type")?.includes("text/html")) {
          throw new Error("Requirements unavailable");
        }
        const text = await response.text();
        if (controller.signal.aborted) return;
        if (previous !== text) render(text);
        previous = text;
        etag = response.headers.get("etag");
      }
      reportError(false);
    } catch {
      if (pending === controller) reportError(true);
    } finally {
      clearTimeout(timeout);
      if (pending === controller) {
        pending = undefined;
        if (import.meta.env.DEV) timer = window.setTimeout(check, 750);
      }
    }
  }

  function retry() {
    pause();
    void check();
  }

  const onVisibility = () => {
    if (document.hidden) {
      if (import.meta.env.DEV) pause();
    } else if (import.meta.env.DEV || previous === undefined) {
      retry();
    }
  };
  document.addEventListener("visibilitychange", onVisibility);
  void check();
  return {
    retry,
    stop() {
      pause();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
