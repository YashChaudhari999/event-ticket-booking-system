import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiClient } from '../src/api/client';

describe('API Client Production Safety (RED -> GREEN)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('throws a clear ApiError when an ok API endpoint unexpectedly returns HTML (e.g. missing VITE_API_BASE_URL rewrite)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      })
    );

    await expect(apiClient.listEvents()).rejects.toThrow(ApiError);
    await expect(apiClient.listEvents()).rejects.toThrow(/VITE_API_BASE_URL/i);
  });

  it('handles 204 No Content responses cleanly without throwing on missing JSON body', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, {
        status: 204,
      })
    );

    await expect(apiClient.deleteEvent('evt-1')).resolves.toBeUndefined();
  });
});
