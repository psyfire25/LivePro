import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { StorageService } from './storage.service';

/** Drives the real Blob SDK against a local stand-in for Vercel's API. */
describe('StorageService', () => {
  let server: Server;
  const calls: { method?: string; url?: string; body: any }[] = [];
  const env = { ...process.env };
  const storage = new StorageService();
  const delegation = `${Buffer.from(
    JSON.stringify({
      storeId: 'store_abc',
      validUntil: Date.now() + 600_000,
      operations: ['get', 'put'],
      pathname: 'c/a.pdf',
    }),
  ).toString('base64url')}.sig`;

  beforeAll(async () => {
    server = createServer((req, res) => {
      let raw = '';
      req.on('data', (d) => (raw += d));
      req.on('end', () => {
        calls.push({
          method: req.method,
          url: req.url,
          body: raw ? JSON.parse(raw) : undefined,
        });
        res.setHeader('content-type', 'application/json');
        if (req.url?.includes('signed-token')) {
          const { validUntil } = JSON.parse(raw);
          res.end(
            JSON.stringify({
              delegationToken: delegation,
              clientSigningToken: 'key',
              validUntil,
            }),
          );
        } else if (req.url?.includes('missing')) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: { code: 'not_found' } }));
        } else {
          res.end(JSON.stringify({ size: 42, uploadedAt: new Date() }));
        }
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address() as AddressInfo;
    process.env.VERCEL_BLOB_API_URL = `http://127.0.0.1:${port}`;
    process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_abc_secret';
  });
  afterAll(async () => {
    process.env = env;
    await new Promise((r) => server.close(r));
  });
  beforeEach(() => (calls.length = 0));

  it('makes a limited, private upload link', async () => {
    const up = await storage.uploadUrl('c/a.pdf', 'application/pdf', 99);
    expect(calls[0].body).toMatchObject({
      pathname: 'c/a.pdf',
      operations: ['put'],
      allowedContentTypes: ['application/pdf'],
      maximumSizeInBytes: 99,
    });
    const url = new URL(up.url);
    expect(url.searchParams.get('pathname')).toBe('c/a.pdf');
    expect(url.searchParams.get('vercel-blob-signature')).toBeTruthy();
    expect(up.url).not.toContain('secret');
    expect(up.headers['x-vercel-blob-access']).toBe('private');
  });

  it('makes a private download link', async () => {
    const url = new URL(await storage.downloadUrl('c/a.pdf'));
    expect(url.host).toBe('abc.private.blob.vercel-storage.com');
    expect(url.pathname).toBe('/c/a.pdf');
    expect(url.searchParams.get('vercel-blob-signature')).toBeTruthy();
  });

  it('knows whether a file arrived', async () => {
    expect(await storage.size('c/a.pdf')).toBe(42);
    expect(await storage.size('c/missing.pdf')).toBeNull();
  });

  it('says so when storage is not set up', async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    delete process.env.BLOB_STORE_ID;
    await expect(storage.downloadUrl('c/a.pdf')).rejects.toThrow(
      "File storage isn't set up yet",
    );
  });
});
