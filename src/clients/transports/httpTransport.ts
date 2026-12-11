export type HttpTransportName = 'fetch' | 'playwright';

export interface ApiCallResult<T = unknown> {
  readonly method: 'GET';
  readonly url: string;
  readonly transport: HttpTransportName;
  readonly reachable: boolean;
  readonly timedOut: boolean;
  readonly status: number | null;
  readonly headers: Record<string, string>;
  readonly rawBody: string;
  readonly jsonBody: T | null;
  readonly durationMs: number;
  readonly transportError?: string;
}

export interface HttpTransport {
  readonly name: HttpTransportName;
  readonly displayName: string;
  get(requestUrl: string, timeoutMs: number): Promise<ApiCallResult>;
  dispose(): Promise<void>;
}
