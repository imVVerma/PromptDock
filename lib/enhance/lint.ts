/** Cheap heuristics. [AGENT TASK] expand rules and make them configurable. */
export function lintPrompt(text: string): string[] {
  const w: string[] = [];
  const t = text.toLowerCase();
  if (text.trim().split(/\s+/).length < 6) w.push('Very short: add what you want and why.');
  if (!/(format|bullet|table|json|markdown|steps|words|sentences|paragraph|list)/.test(t))
    w.push('No output format specified.');
  if (!/(don't|do not|avoid|only|must|should|without|limit|at most|at least)/.test(t))
    w.push('No constraints stated.');
  return w;
}
