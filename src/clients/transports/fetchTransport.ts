import { ApiCallResult, HttpTransport } from './httpTransport';

export class NativeFetchTransport implements HttpTransport {
  public readonly name = 'fetch' as const;
  public readonly displayName = 'fetch (Native Node Fetch)';

  public async get(requestUrl: string, timeoutMs: number): Promise<ApiCallResult> {
    const startedAt = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(requestUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      const durationMs = Math.round(performance.now() - startedAt);
      const rawBody = await response.text();
      const headers: Record<string, string> = {};
      response.headers.forEach((val, key) => {
        headers[key.toLowerCase()] = val;
      });

      let jsonBody: unknown = null;
      if (rawBody.trim().length > 0) {
        try {
          jsonBody = JSON.parse(rawBody);
        } catch {
          jsonBody = null;
        }
      }

      return {
        method: 'GET',
        url: requestUrl,
        transport: this.name,
        reachable: true,
        timedOut: false,
        status: response.status,
        headers,
        rawBody,
        jsonBody,
        durationMs,
      };
    } catch (err: unknown) {
      const durationMs = Math.round(performance.now() - startedAt);
      const isAbort =
        err instanceof Error &&
        (err.name === 'AbortError' || err.message.toLowerCase().includes('aborted'));
      const causeCode =
        err instanceof Error &&
        typeof (err as Error & { cause?: { code?: string } }).cause?.code === 'string'
          ? (err as Error & { cause: { code: string } }).cause.code
          : undefined;
      const message =
        err instanceof Error
          ? causeCode
            ? `${err.message} (${causeCode})`
            : err.message
          : String(err);

      return {
        method: 'GET',
        url: requestUrl,
        transport: this.name,
        reachable: false,
        timedOut: isAbort,
        status: null,
        headers: {},
        rawBody: '',
        jsonBody: null,
        durationMs,
        transportError: isAbort
          ? `Client request exceeded ${timeoutMs}ms timeout SLA`
          : message,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  public async dispose(): Promise<void> {
    // Native fetch requires no context teardown
  }
}
