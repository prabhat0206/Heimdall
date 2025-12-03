import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { PRData } from "../../github/types.js";
import { CodeAnalysis } from "../types.js";
import { logger } from "../../utils/logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const ANALYZE_PROMPT = readFileSync(
  join(__dirname, "../../../prompts/analyze.md"),
  "utf-8"
);

export async function analyzeCode(
  llm: BaseChatModel,
  prData: PRData
): Promise<CodeAnalysis> {
  try {
    logger.info("Analyzing code...", {
      pr: `${prData.owner}/${prData.repo}#${prData.number}`,
    });

    const prompt = ANALYZE_PROMPT.replace("{title}", prData.title)
      .replace("{description}", prData.description || "No description provided")
      .replace("{author}", prData.author)
      .replace("{filesChanged}", prData.changedFiles.toString())
      .replace("{additions}", prData.additions.toString())
      .replace("{deletions}", prData.deletions.toString())
      .replace(
        "{repositoryContext}",
        formatRepoContext(prData.repositoryContext)
      )
      .replace("{diff}", truncateDiff(prData.diff, 6000)); // Limit diff size

    const response = await llm.invoke([
      new SystemMessage(
        "You are a senior software engineer performing code analysis. Always respond with valid JSON."
      ),
      new HumanMessage(prompt),
    ]);

    const content =
      typeof response.content === "string"
        ? response.content
        : JSON.stringify(response.content);
    const analysis = parseAnalysisResponse(content);

    logger.info("Code analysis complete", {
      security: analysis.securityIssues.length,
      performance: analysis.performanceIssues.length,
      style: analysis.styleIssues.length,
      logic: analysis.logicIssues.length,
    });

    return analysis;
  } catch (error) {
    logger.error("Failed to analyze code", error);
    throw error;
  }
}

function parseAnalysisResponse(content: string): CodeAnalysis {
  try {
    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch =
      content.match(/```json\s*([\s\S]*?)\s*```/) ||
      content.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? jsonMatch[1] || jsonMatch[0] : content;

    const parsed = JSON.parse(jsonStr);

    return {
      securityIssues: parsed.securityIssues || [],
      performanceIssues: parsed.performanceIssues || [],
      styleIssues: parsed.styleIssues || [],
      logicIssues: parsed.logicIssues || [],
      architectureIssues: parsed.architectureIssues || [],
      testingIssues: parsed.testingIssues || [],
      errorHandlingIssues: parsed.errorHandlingIssues || [],
      complexity: parsed.complexity || "medium",
      overallScore: parsed.overallScore || 70,
    };
  } catch (error) {
    logger.warn("Failed to parse analysis response, using fallback", error);
    // Return a fallback analysis
    return {
      securityIssues: [],
      performanceIssues: [],
      styleIssues: [],
      logicIssues: [],
      architectureIssues: [],
      testingIssues: [],
      errorHandlingIssues: [],
      complexity: "medium",
      overallScore: 70,
    };
  }
}

function truncateDiff(diff: string, maxLength: number): string {
  if (diff.length <= maxLength) {
    return diff;
  }

  const truncated = diff.slice(0, maxLength);
  return truncated + "\n\n... (diff truncated for brevity) ...";
}

function formatRepoContext(context?: {
  structure: string;
  files: { name: string; content: string }[];
}): string {
  if (!context) return "No repository context available.";

  let output = "### File Structure\n\n" + context.structure + "\n\n";

  if (context.files.length > 0) {
    output += "### Key Configuration Files\n\n";
    for (const file of context.files) {
      output += `#### ${file.name}\n\`\`\`\n${file.content}\n\`\`\`\n\n`;
    }
  }

  return output;
}
