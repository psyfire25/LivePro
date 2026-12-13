import { allowedOrigins, isAuthorizedParty } from './origins';

describe('isAuthorizedParty', () => {
  const origins = ['https://app.livepro.test'];

  it('accepts browser tokens from an allowed origin', () => {
    expect(isAuthorizedParty('https://app.livepro.test', origins)).toBe(true);
  });

  it('rejects browser tokens from any other origin', () => {
    expect(isAuthorizedParty('https://evil.test', origins)).toBe(false);
    expect(isAuthorizedParty(42, origins)).toBe(false);
  });

  it('accepts native-app tokens, which carry no azp', () => {
    expect(isAuthorizedParty(undefined, origins)).toBe(true);
    expect(isAuthorizedParty('', origins)).toBe(true);
  });
});

describe('allowedOrigins', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  it('parses CORS_ORIGINS', () => {
    process.env.CORS_ORIGINS = 'https://a.test, https://b.test';
    expect(allowedOrigins()).toEqual(['https://a.test', 'https://b.test']);
  });

  it('allows nothing by default in production', () => {
    delete process.env.CORS_ORIGINS;
    process.env.NODE_ENV = 'production';
    expect(allowedOrigins()).toEqual([]);
  });
});
