export interface PRMetadata {
  owner: string;
  repo: string;
  number: number;
  url: string;
}

export interface FileChange {
  filename: string;
  status: 'added' | 'removed' | 'modified' | 'renamed';
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
}

export interface PRData {
  owner: string;
  repo: string;
  number: number;
  url: string;
  title: string;
  description: string;
  author: string;
  branch: string;
  baseBranch: string;
  files: FileChange[];
  diff: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  repositoryContext?: RepositoryContext;
}

export interface RepositoryContext {
  structure: string; // Tree structure as string
  files: {
    name: string;
    content: string;
  }[];
}
