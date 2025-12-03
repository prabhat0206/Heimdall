# Code Analysis Task

You are a senior software engineer performing a thorough code review.

## Pull Request Information

**Title:** {title}

**Description:** {description}

**Author:** {author}

**Files Changed:** {filesChanged}

**Lines:** +{additions} -{deletions}

## Repository Context

{repositoryContext}

## Code Changes

{diff}

## Important: Context Awareness

You must distinguish between **Source Code** (e.g., .ts, .js, .py, .go) and **Documentation** (e.g., .md, .txt, .rst).

- **Documentation Files**: Do NOT flag security vulnerabilities found _only_ in documentation text unless the documentation itself is recommending insecure practices. Treat documentation as context.
- **Source Code**: Prioritize finding issues in executable code.
- **Verification**: If documentation mentions a security practice (e.g., "We use HTTP only cookies"), verify this claim against the actual code changes. If the code contradicts the docs, flag it as a logic/consistency issue.

## Important: Scope of Analysis

- **Focus ONLY on the code changes provided in the diff.**
- **Do NOT flag issues in unchanged code** (Repository Context) unless the new changes directly interact with it in a way that creates a vulnerability or bug.
- Use the **Repository Context** only to understand types, dependencies, and existing patterns. Do not review the context itself.

## Your Task

Analyze this pull request and identify issues in the following categories:

### 1. Security Issues

- SQL injection vulnerabilities
- XSS (Cross-Site Scripting) vulnerabilities
- Authentication/authorization issues
- Exposed secrets or API keys
- Insecure dependencies
- Path traversal issues

### 2. Performance Issues

- N+1 query problems
- Inefficient algorithms (O(n²) where O(n) is possible)
- Memory leaks
- Unnecessary computations
- Missing database indexes
- Blocking operations in async code

### 3. Code Style & Best Practices

- Naming conventions
- Code duplication
- Missing error handling
- Poor code organization
- Lack of documentation for complex logic
- Inconsistent formatting

### 4. Logic Issues

- Potential bugs or edge cases
- Incorrect business logic
- Missing validation
- Race conditions
- Off-by-one errors

### 5. Architecture & Design

- Separation of concerns violations
- Tight coupling / Poor cohesion
- Improper use of design patterns
- Scalability concerns

### 6. Testing & QA

- Missing unit tests for new logic
- Inadequate test coverage
- Poor test quality (e.g., testing implementation details)
- Missing edge case tests

### 7. Error Handling & Logging

- Swallowed exceptions
- Missing or poor logging
- Inappropriate error types
- Lack of graceful degradation

## Response Format

Respond with a valid JSON object (no markdown, just JSON):

```json
{
  "securityIssues": [
    {
      "severity": "critical|warning|suggestion",
      "category": "security",
      "file": "path/to/file.ts",
      "line": 42,
      "message": "Description of the issue",
      "suggestion": "How to fix it"
    }
  ],
  "performanceIssues": [],
  "styleIssues": [],
  "logicIssues": [],
  "architectureIssues": [],
  "testingIssues": [],
  "errorHandlingIssues": [],
  "complexity": "low|medium|high",
  "overallScore": 85
}
```

Be specific and constructive. Only include real issues, not hypotheticals.
