export interface PromptAnalysis {
  wordCount: number;
  isShort: boolean;
  isUltraShort: boolean;
  hasExplicitFormat: boolean;
  hasExplicitConstraints: boolean;
  warnings: string[];
}

const FORMAT_DIRECTIVE_RE =
  /\b(in|as|into|using|format(?:ted)?\s+as|output\s+as|return\s+a|provide\s+a)\s+(json|yaml|xml|csv|markdown|table|bullet\s*points?|bullets|numbered\s+list|list|steps|paragraph|code\s+only)\b/i;
const COUNTED_FORMAT_RE = /\b\d+\s+(bullet\s*points?|bullets|steps|words|sentences|paragraphs)\b/i;

const CONSTRAINT_DIRECTIVE_RE =
  /\b(must\s+not|do\s+not|don't|avoid\s+using|strictly|only\s+use|limit\s+to|at\s+most|at\s+least|no\s+more\s+than|without\s+using|keep\s+it\s+under)\b/i;

/** Context-aware prompt heuristics for deterministic fallback scaffolding. */
export function analyzePrompt(text: string): PromptAnalysis {
  const trimmed = text.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const isShort = wordCount > 0 && wordCount < 6;
  const isUltraShort = wordCount > 0 && wordCount <= 2;

  const hasExplicitFormat = FORMAT_DIRECTIVE_RE.test(trimmed) || COUNTED_FORMAT_RE.test(trimmed);
  const hasExplicitConstraints = CONSTRAINT_DIRECTIVE_RE.test(trimmed);

  const warnings: string[] = [];
  if (isUltraShort) {
    warnings.push('Very short (1-2 words): clarify what you need.');
  } else if (isShort) {
    warnings.push('Very short: add what you want and why.');
  }
  if (!hasExplicitFormat) warnings.push('No output format specified.');
  if (!hasExplicitConstraints) warnings.push('No constraints stated.');

  return {
    wordCount,
    isShort,
    isUltraShort,
    hasExplicitFormat,
    hasExplicitConstraints,
    warnings,
  };
}

export function lintPrompt(text: string): string[] {
  return analyzePrompt(text).warnings;
}
