import { PRMetadata } from './types.js';

/**
 * Extract GitHub PR URL from a message
 * Matches: https://github.com/owner/repo/pull/123
 */
export function extractPRUrl(text: string): string | null {
  const regex = /https?:\/\/github\.com\/[^\s/]+\/[^\s/]+\/pull\/\d+/i;
  const match = text.match(regex);
  return match ? match[0] : null;
}

/**
 * Parse GitHub PR URL into components
 */
export function parsePRUrl(url: string): PRMetadata | null {
  const regex = /https?:\/\/github\.com\/([^\s/]+)\/([^\s/]+)\/pull\/(\d+)/i;
  const match = url.match(regex);

  if (!match) {
    return null;
  }

  return {
    owner: match[1],
    repo: match[2],
    number: parseInt(match[3], 10),
    url: url,
  };
}

/**
 * Check if organization matches target (if configured)
 */
export function isTargetOrganization(owner: string, targetOrg?: string): boolean {
  if (!targetOrg) {
    return true; // No filter, allow all
  }
  return owner.toLowerCase() === targetOrg.toLowerCase();
}
