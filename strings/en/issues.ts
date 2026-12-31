import type { Issue } from "../issue.ts";

// The technical messages from checkIssues and build.py are already in English.
export const issues = {
  severity: { error: "Error", warn: "Warning", info: "Info" } as Record<string, string>,
  message: (issue: Issue, _eventTypes: Record<string, string>) => issue.message,
} as const;
