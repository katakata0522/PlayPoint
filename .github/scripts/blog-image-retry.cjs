'use strict';
const LIMIT = 12;
const FAILED_PATH = /^\/(?:articles\/thumbnails|images\/game-icons)\/[a-zA-Z0-9_.-]+\.webp$/;
const FALLING_CONSOLE = 'console: Failed to load resource: net::ERR_FAILED';

function retryableBlogImages(errors, failedImageRequests, consolePaths = []) {
  if (!Array.isArray(errors) || !Array.isArray(failedImageRequests)) return [];
  if (!failedImageRequests.length || failedImageRequests.length > LIMIT) return [];
  const pending = new Map();
  const allowedConsole = new Map();
  for (const pathname of failedImageRequests) {
    if (!FAILED_PATH.test(pathname || '')) return [];
    const label = 'request: net::ERR_FAILED ' + pathname;
    pending.set(label, (pending.get(label) || 0) + 1);
    allowedConsole.set(pathname, (allowedConsole.get(pathname) || 0) + 1);
  }
  let consoleCount = 0;
  for (const message of errors) {
    if (message === FALLING_CONSOLE) consoleCount++;
    else if (pending.get(message) > 0) pending.set(message, pending.get(message) - 1);
    else return [];
  }
  if (!Array.isArray(consolePaths) || consoleCount !== consolePaths.length || [...pending.values()].some(Boolean)) return [];
  for (const pathname of consolePaths) {
    if (!(allowedConsole.get(pathname) > 0)) return [];
    allowedConsole.set(pathname, allowedConsole.get(pathname) - 1);
  }
  return [...new Set(failedImageRequests)];
}

class RetryableBlogImagesError extends Error {
  constructor(paths, original) {
    super(original, { cause: original });
    this.name = 'RetryableBlogImagesError';
    this.paths = paths;
  }
}

async function verifyBlogWithOneImageRetry(verify, onRetry) {
  try {
    return await verify([], true);
  } catch (error) {
    if (!(error instanceof RetryableBlogImagesError) || !error.paths.length) throw error;
    onRetry(error.paths, error.message);
    // A separate context re-runs the assertions and decodes every failed image.
    // A second failure is final and goes through the existing rollback flow.
    const recovered = await verify(error.paths, false);
    return { ...recovered, recoveredImages: error.paths };
  }
}
module.exports = { retryableBlogImages, RetryableBlogImagesError, verifyBlogWithOneImageRetry };
