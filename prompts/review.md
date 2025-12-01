# Code Review Task

Based on the code analysis, generate a constructive code review.

## Analysis Results

{analysis}

## PR Information

**Title:** {title}
**Files Changed:** {filesChanged}
**Complexity:** {complexity}

## Your Task

Generate a comprehensive code review that includes:

1. **Approval Status**: Determine if this PR should be approved or if changes are requested
   - Approve if: no critical issues, minor warnings only
   - Request changes if: critical issues or multiple important warnings

2. **Critical Issues**: Must be fixed before merging

3. **Warnings**: Important issues that should be addressed

4. **Suggestions**: Nice-to-have improvements

5. **Positives**: Good practices observed in the code

6. **Overall Feedback**: Summary paragraph

## Response Format

Respond with a valid JSON object (no markdown, just JSON):

```json
{
  "approved": false,
  "criticalIssues": [
    {
      "severity": "critical",
      "category": "security",
      "file": "path/to/file.ts",
      "line": 42,
      "message": "SQL injection vulnerability in user query",
      "suggestion": "Use parameterized queries or an ORM"
    }
  ],
  "warnings": [],
  "suggestions": [],
  "positives": [
    "Good use of TypeScript types for type safety",
    "Comprehensive error handling in API routes"
  ],
  "overallFeedback": "This PR introduces a new feature but has a critical security vulnerability that must be addressed before merging."
}
```

Be professional, constructive, and specific. Focus on the most important issues.
