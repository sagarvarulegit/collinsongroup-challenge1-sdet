import { APIRequestContext, request } from '@playwright/test';
import { ApiCallResult, HttpTransport } from './httpTransport';

export class PlaywrightApiTransport implements HttpTransport {
  public readonly name = 'playwright' as const;
  public readonly displayName = 'playwright (Playwright APIRequestContext)';
  private contextPromise: Promise<APIRequestContext> | null = null;

  private getOrCreateContext(): Promise<APIRequestContext> {
    if (!this.contextPromise) {
      this.contextPromise = request.newContext({
        extraHTTPHeaders: {
          Accept: 'application/json',
        },
      });
    }
    return this.contextPromise;
  }

  public async get(requestUrl: string, timeoutMs: number): Promise<ApiCallResult> {
    const startedAt = performance.now();

    try {
      const apiContext = await this.getOrCreateContext();
      const response = await apiContext.get(requestUrl, {
        failOnStatusCode: false,
        timeout: timeoutMs,
      });

      const durationMs = Math.round(performance.now() - startedAt);
      const rawBody = await response.text();
      const rawHeaders = response.headers();
      const headers: Record<string, string> = {};
      for (const [key, val] of Object.entries(rawHeaders)) {
        headers[key.toLowerCase()] = val;
      }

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
        status: response.status(),
        headers,
        rawBody,
        jsonBody,
        durationMs,
      };
    } catch (err: unknown) {
      const durationMs = Math.round(performance.now() - startedAt);
      const rawMessage = err instanceof Error ? err.message : String(err);
      const singleLineMessage = rawMessage.split('\n')[0] ?? rawMessage;
      const isTimeout = /timeout|timed out|aborted/i.test(singleLineMessage);

      return {
        method: 'GET',
        url: requestUrl,
        transport: this.name,
        reachable: false,
        timedOut: isTimeout,
        status: null,
        headers: {},
        rawBody: '',
        jsonBody: null,
        durationMs,
        transportError: isTimeout
          ? `Client request exceeded ${timeoutMs}ms timeout SLA`
          : singleLineMessage,
      };
    }
  }

  public async dispose(): Promise<void> {
    if (!this.contextPromise) return;
    const pending = this.contextPromise;
    this.contextPromise = null;
    try {
      const ctx = await pending;
      await ctx.dispose();
    } catch {
      // Ignore disposal errors if context failed to initialize
    }
  }
}
