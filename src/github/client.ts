import { Octokit } from '@octokit/rest';
import { config } from '../config.js';
import { PRData, FileChange } from './types.js';
import { logger } from '../utils/logger.js';

const octokit: Octokit = new Octokit({
  auth: config.githubToken,
});

export async function fetchPRData(owner: string, repo: string, prNumber: number): Promise<PRData> {
  try {
    logger.info(`Fetching PR data: ${owner}/${repo}#${prNumber}`);

    // Fetch PR details
    const { data: pr } = await octokit.pulls.get({
      owner,
      repo,
      pull_number: prNumber,
    });

    // Fetch PR files
    const { data: files } = await octokit.pulls.listFiles({
      owner,
      repo,
      pull_number: prNumber,
    });

    // Fetch PR diff
    const { data: diffData } = await octokit.pulls.get({
      owner,
      repo,
      pull_number: prNumber,
      mediaType: {
        format: 'diff',
      },
    });

    const fileChanges: FileChange[] = files.map((file) => ({
      filename: file.filename,
      status: file.status as FileChange['status'],
      additions: file.additions,
      deletions: file.deletions,
      changes: file.changes,
      patch: file.patch,
    }));

    const prData: PRData = {
      owner,
      repo,
      number: prNumber,
      url: pr.html_url,
      title: pr.title,
      description: pr.body || '',
      author: pr.user?.login || 'unknown',
      branch: pr.head.ref,
      baseBranch: pr.base.ref,
      files: fileChanges,
      diff: diffData as unknown as string,
      additions: pr.additions,
      deletions: pr.deletions,
      changedFiles: pr.changed_files,
    };

    // Fetch Repository Context
    try {
      logger.info('Fetching repository context...');
      const context = await fetchRepoContext(owner, repo, pr.base.ref);
      prData.repositoryContext = context;
      logger.info('Successfully fetched repository context');
    } catch (err) {
      logger.warn('Failed to fetch repository context', err);
    }

    logger.info(`Successfully fetched PR data: ${prData.changedFiles} files changed`);
    return prData;
  } catch (error) {
    logger.error(`Failed to fetch PR data: ${owner}/${repo}#${prNumber}`, error);
    throw new Error(`Failed to fetch PR data: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function fetchRepoContext(owner: string, repo: string, branch: string) {
  // 1. Fetch File Tree
  const { data: treeData } = await octokit.git.getTree({
    owner,
    repo,
    tree_sha: branch,
    recursive: 'true',
  });

  // Filter tree to get a concise structure (ignore node_modules, etc.)
  const structure = treeData.tree
    .filter((item) => {
      const path = item.path || '';
      return (
        !path.includes('node_modules') &&
        !path.includes('.git') &&
        !path.includes('dist') &&
        !path.includes('coverage') &&
        !path.endsWith('.lock') &&
        !path.endsWith('.png') &&
        !path.endsWith('.jpg')
      );
    })
    .map((item) => item.path)
    .join('\n');

  // 2. Fetch Key Config Files
  const configFiles = ['package.json', 'tsconfig.json', 'README.md', 'Dockerfile', 'go.mod', 'requirements.txt', 'pom.xml'];
  const filesContent: { name: string; content: string }[] = [];

  for (const file of configFiles) {
    try {
      const { data: contentData } = await octokit.repos.getContent({
        owner,
        repo,
        path: file,
        ref: branch,
      });

      if ('content' in contentData && !Array.isArray(contentData)) {
        filesContent.push({
          name: file,
          content: Buffer.from(contentData.content, 'base64').toString('utf-8'),
        });
      }
    } catch (e) {
      // Ignore missing files
    }
  }

  return {
    structure: structure.slice(0, 5000), // Limit structure size
    files: filesContent,
  };
}

export { octokit };
