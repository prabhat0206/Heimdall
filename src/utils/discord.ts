export function splitMessage(content: string, limit: number = 2000): string[] {
  if (content.length <= limit) return [content];

  const chunks: string[] = [];
  let currentChunk = '';

  const lines = content.split('\n');
  for (const line of lines) {
    if ((currentChunk + line + '\n').length > limit) {
      if (currentChunk) {
        chunks.push(currentChunk);
        currentChunk = '';
      }
      // If a single line is too long, force split it
      if (line.length > limit) {
        const parts = line.match(new RegExp(`[\\s\\S]{1,${limit}}`, 'g')) || [];
        chunks.push(...parts);
      } else {
        currentChunk += line + '\n';
      }
    } else {
      currentChunk += line + '\n';
    }
  }
  if (currentChunk) chunks.push(currentChunk);

  return chunks;
}
