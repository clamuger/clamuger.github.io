// Retry only transient GET failures, never validation or downstream side effects.
export async function request(url, label, timeout, format, options = {}) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
      if (res.ok) return await res[format]();
      throw Error("HTTP " + res.status);
    } catch (error) {
      const transient = res && !res.ok
        ? [408, 429, 500, 502, 503, 504].includes(res.status)
        : error instanceof TypeError;
      if (!transient || attempt >= 3)
        throw Error(`${label}：${error.message}`, { cause: error });
      const delay = 1000 * 2 ** attempt;
      console.warn(`${label} ${error.message}，${delay / 1000} 秒後重試`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}
