import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  BlobNotFoundError,
  del,
  head,
  issueSignedToken,
  parseStoreIdFromDelegationToken,
  presignUrl,
} from '@vercel/blob';

const UPLOAD_MS = 10 * 60_000;
const DOWNLOAD_MS = 5 * 60_000;
/** The SDK retries with long backoff; don't hold a request that long. */
const signal = () => AbortSignal.timeout(8_000);

/**
 * Private file storage on Vercel Blob. Browsers send and fetch files directly,
 * using short-lived links this makes, so files never pass through the API.
 * Credentials come from the environment (see .env.example).
 */
@Injectable()
export class StorageService {
  get configured() {
    return !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
  }

  private assertConfigured() {
    if (!this.configured) {
      throw new ServiceUnavailableException(
        "File storage isn't set up yet, so contracts can't be uploaded or opened.",
      );
    }
  }

  /** A link that accepts one PUT of this type, up to `maxBytes`. */
  async uploadUrl(pathname: string, contentType: string, maxBytes: number) {
    this.assertConfigured();
    const limits = {
      pathname,
      allowedContentTypes: [contentType],
      maximumSizeInBytes: maxBytes,
      validUntil: Date.now() + UPLOAD_MS,
    };
    const token = await issueSignedToken({
      ...limits,
      operations: ['put'],
      abortSignal: signal(),
    });
    const { presignedUrl } = await presignUrl(token, {
      ...limits,
      operation: 'put',
      access: 'private',
      allowOverwrite: false,
      addRandomSuffix: false,
    });
    return {
      url: presignedUrl,
      // What the SDK's own browser upload sends.
      headers: {
        'x-api-version': '13',
        'x-content-type': contentType,
        'x-vercel-blob-access': 'private',
        'x-vercel-blob-store-id': parseStoreIdFromDelegationToken(
          token.delegationToken,
        ),
      },
    };
  }

  /** The stored file's size, or null if it isn't there. */
  async size(pathname: string): Promise<number | null> {
    this.assertConfigured();
    try {
      return (await head(pathname, { abortSignal: signal() })).size;
    } catch (e) {
      if (e instanceof BlobNotFoundError) return null;
      throw e;
    }
  }

  async downloadUrl(pathname: string): Promise<string> {
    this.assertConfigured();
    const validUntil = Date.now() + DOWNLOAD_MS;
    const token = await issueSignedToken({
      pathname,
      operations: ['get'],
      validUntil,
      abortSignal: signal(),
    });
    const { presignedUrl } = await presignUrl(token, {
      operation: 'get',
      access: 'private',
      pathname,
      validUntil,
    });
    return presignedUrl;
  }

  /** Deletes files; ones already gone are fine. */
  async remove(pathnames: string[]) {
    this.assertConfigured();
    await del(pathnames, { abortSignal: signal() });
  }
}
