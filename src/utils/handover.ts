export interface HandoverInfo {
  prUrl: string;
  prTitle: string;
  filesChanged: number;
  additions: number;
  deletions: number;
  issuesCount: number;
  hasNoIssues: boolean;
  teamLeadMention: string;
}

/**
 * Formats a comprehensive handover message for the team lead when a PR is approved
 */
export function formatTeamLeadHandover(info: HandoverInfo): string {
  const issuesText = info.hasNoIssues
    ? "No major issues"
    : `${info.issuesCount} issue${info.issuesCount !== 1 ? 's' : ''} found (see above)`;

  return `
---
## ✅ Ready for Final Review & Merge

${info.teamLeadMention} - This PR has been reviewed and approved by Heimdall.

**PR Details:**
• Title: ${info.prTitle}
• Link: ${info.prUrl}
• Files Changed: ${info.filesChanged}
• Lines: +${info.additions} -${info.deletions}

**Review Summary:**
• Verdict: ✅ APPROVED
• Issues Found: ${issuesText}
• Code Quality: Passed automated review

**Action Required:**
Please perform final review and merge when ready.`;
}
