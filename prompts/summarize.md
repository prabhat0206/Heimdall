# Summary Task

Create a concise summary of the code review for Discord.

## Review Results

{review}

## Your Task

Create a 2-3 sentence summary that:
1. States the overall recommendation (approve/changes requested)
2. Highlights the most critical findings (if any)
3. Mentions key positive aspects (if applicable)

Keep it concise and actionable. This will be displayed in a Discord message.

## Response Format

Return ONLY the summary text (no JSON, no markdown formatting, just plain text):

Example outputs:
- "✅ This PR looks good and is approved for merging. The code follows best practices with proper error handling and type safety. Only minor style suggestions were noted."
- "⚠️ Changes requested. A critical SQL injection vulnerability was found that must be fixed before merging. Once addressed, the rest of the implementation looks solid."
- "⚠️ Several important issues need attention including performance concerns and missing error handling. The overall structure is good but these issues should be resolved before merging."
