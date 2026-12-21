import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchAssessment } from './assService';

const url = '/fixtures/assessment.json';

const validAssessment = {
  id: 'assessment-001',
  title: 'Sentinel sample assessment',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchAssessment', () => {
  it('returns a valid assessment', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(validAssessment), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchAssessment(url)).resolves.toEqual(validAssessment);
    expect(fetchMock).toHaveBeenCalledWith(url);
  });

  it('reports an unsuccessful HTTP response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 503 })),
    );

    await expect(fetchAssessment(url)).rejects.toThrow('HTTP 503');
  });

  it('reports malformed JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('{', { status: 200 })),
    );

    await expect(fetchAssessment(url)).rejects.toThrow('malformed JSON');
  });

  it('rejects JSON with an invalid assessment shape', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: 'assessment-001' }), { status: 200 }),
      ),
    );

    await expect(fetchAssessment(url)).rejects.toThrow('missing required fields');
  });

  it('reports a fetch/network failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Network unavailable')),
    );

    await expect(fetchAssessment(url)).rejects.toThrow('Unable to fetch');
  });
});