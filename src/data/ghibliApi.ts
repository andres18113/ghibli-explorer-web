interface FetchFilmsOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

const DEFAULT_BASE_URL = "https://ghibliapi.vercel.app";
const RETRY_DELAY_MS = 300;

function waitToRetry(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    }, RETRY_DELAY_MS);

    function cancel() {
      clearTimeout(timer);
      reject(signal?.reason);
    }

    signal?.addEventListener("abort", cancel, { once: true });
  });
}

export async function fetchFilms({
  signal,
  timeoutMs = 8000,
}: FetchFilmsOptions = {}): Promise<unknown> {
  const base = (import.meta.env.VITE_GHIBLI_API_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");

  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted();
    const timeout = new AbortController();
    const seconds = timeoutMs / 1000;
    const timeoutError = new Error(
      `The Studio Ghibli API did not respond within ${seconds} ${seconds === 1 ? "second" : "seconds"}.`,
    );
    const timer = setTimeout(() => timeout.abort(timeoutError), timeoutMs);
    const requestSignal = signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal;
    let failure: Error;
    let retryable: boolean;

    try {
      const response = await fetch(`${base}/films`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: requestSignal,
      });
      if (response.ok) {
        const raw: unknown = await response.json();
        requestSignal.throwIfAborted();
        return raw;
      }
      failure = new Error(`The Studio Ghibli API returned ${response.status}.`);
      retryable = response.status >= 500 && response.status < 600;
    } catch (error) {
      requestSignal.throwIfAborted();
      retryable = !(error instanceof SyntaxError);
      failure = new Error(
        retryable ? "The Studio Ghibli API could not be reached." : "The Studio Ghibli API returned invalid JSON.",
        { cause: error },
      );
    } finally {
      clearTimeout(timer);
    }

    requestSignal.throwIfAborted();
    if (attempt > 0 || !retryable) throw failure;
    await waitToRetry(signal);
  }
}
