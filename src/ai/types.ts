import { PRData } from "../github/types.js";

export interface ReviewState {
  prUrl: string;
  prData?: PRData;
  analysis?: CodeAnalysis;
  review?: ReviewComments;
  summary?: string;
}

export interface Issue {
  severity: "critical" | "warning" | "suggestion" | "info";
  category: string;
  file?: string;
  line?: number;
  message: string;
  suggestion?: string;
  codeFix?: string;
}

export interface CodeAnalysis {
  securityIssues: Issue[];
  performanceIssues: Issue[];
  styleIssues: Issue[];
  logicIssues: Issue[];
  architectureIssues: Issue[];
  testingIssues: Issue[];
  errorHandlingIssues: Issue[];
  complexity: "low" | "medium" | "high";
  overallScore: number; // 0-100
}

export interface ReviewComments {
  verdict: "approved" | "rejected" | "changes_needed" | "concern";
  criticalIssues: Issue[];
  warnings: Issue[];
  suggestions: Issue[];
  positives: string[];
  overallFeedback: string;
}

export interface ReviewResult {
  url: string;
  title: string;
  summary: string;
  verdict: "approved" | "rejected" | "changes_needed" | "concern";
  issuesCount: number;
  filesChanged: number;
  keyFindings: Issue[];
  analysis: CodeAnalysis;
  prData: PRData;
}
