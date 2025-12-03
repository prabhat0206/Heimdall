# Code Review Task

Based on the code analysis, generate a constructive code review.

## Analysis Results

{analysis}

## PR Information

**Title:** {title}
**Files Changed:** {filesChanged}
**Complexity:** {complexity}

## Your Task

Generate a concise, point-wise code review that includes:

1. **Verdict**: Choose one of the following:
   - `approved`: PR is good to go. No critical issues, minor warnings only.
   - `rejected`: PR has fundamental flaws, security risks, or major logic errors.
   - `changes_needed`: PR needs fixes for critical issues or important warnings.
   - `concern`: PR has ambiguous items requiring clarification or non-blocking concerns.

2. **Critical Issues**: Must be fixed before merging. Keep descriptions short and actionable. Include a `codeFix` if the fix is short (1-3 lines).

3. **Warnings**: Important issues that should be addressed. Keep descriptions short. Include a `codeFix` if applicable.

4. **Suggestions**: Minor issues, nitpicks, style improvements, and non-blocking suggestions. Group all minor items here.

5. **Positives**: Good practices observed in the code.

6. **Overall Feedback**: A single concise paragraph summarizing the review.

## Response Format

Respond with a valid JSON object (no markdown, just JSON):

```json
{
  "verdict": "changes_needed",
  "criticalIssues": [
    {
      "severity": "critical",
      "category": "security",
      "file": "path/to/file.ts",
      "line": 42,
      "message": "SQL injection vulnerability in user query",
      "suggestion": "Use parameterized queries or an ORM",
      "codeFix": "const user = await db.users.find({ id: userId });"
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
