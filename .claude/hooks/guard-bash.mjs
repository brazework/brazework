#!/usr/bin/env node
// Claude Code PreToolUse hook for Bash (shared in .claude/settings.json, BRA-74). It stops the
// commands AGENTS.md forbids before they run, whatever the session's permission mode. Exit code 2
// blocks the command and tells Claude why. A person can still run anything in their own terminal.
//
// It is a seatbelt, not a lock: the real guards are branch protection, the Review gate check and
// the secret scan. Keep the patterns simple and add one when a rule in AGENTS.md needs it.
import { readFileSync } from "node:fs";

/** Why this command is refused, or null. Exported for the unit test (web/tests/guard-bash.test.ts). */
export function refuse(cmd) {
  const c = ` ${cmd.replace(/\s+/g, " ")} `;
  const push = /\bgit\b[^;&|]*\bpush\b([^;&|]*)/.exec(c);
  if (push) {
    const args = push[1];
    if (/\s(-f|--force|--force-with-lease|--force-if-includes)(\s|=)/.test(args) || /\s\+\S/.test(args)) return "Never force-push (AGENTS.md).";
    if (/(\s|:)(refs\/heads\/)?main(\s|$)/.test(args) || /\sHEAD:main\b/.test(args)) return "Never push to main: push your branch and open a pull request (AGENTS.md).";
    if (/\s--mirror\b|\s--all\b|\s--delete\b|\s-d\s/.test(args)) return "No mirror, all-branch or delete pushes from a session.";
  }
  if (/[\s/'"=]\.env(\.(?!example\b)[\w.-]+)?(?=[\s'";|&)]|$)/.test(c)) return "Don't read, print or copy .env files: they hold secrets, and web/.env.local is production (AGENTS.md).";
  if (/\bvercel\s+env\b/.test(c)) return "Pulling or listing Vercel environment variables is for a person, in their own terminal (docs/onboarding.md#secrets).";
  if (/\bsupabase\s+(db\s+push|link|db\s+reset\s+--linked|migration\s+repair)\b/.test(c)) return "No database commands against a hosted project: a database change is a new file in supabase/, applied after the merge (AGENTS.md).";
  if (/(supabase\.co|pooler\.supabase\.com)/.test(c) && /\b(psql|pg_dump|pg_restore|curl)\b/.test(c)) return "No SQL or API calls against a hosted Supabase project from a session. Use the local stack (web/e2e/local-supabase.sh).";
  // A command that names the label AND can change labels (any label flag, short or long, gh label, gh api).
  // Erring to block: text that only mentions it (a commit message, a body passed with --body-file) passes.
  if (/josh-yes/.test(c) && (/\s(-l|--label|--add-label|--remove-label)(\s|=)/.test(c) || /\bgh\s+(label|api)\b/.test(c))) return "Only Josh adds or removes the josh-yes label, by hand (docs/team-playbook.md).";
  if (/\bgh\s+pr\s+edit\b.*--remove-label\s+["']?agent\b/.test(c)) return "An agent's pull request keeps its agent label (docs/team-playbook.md).";
  if (/\bgh\s+pr\s+merge\b.*--admin\b/.test(c)) return "Never merge past branch protection (--admin).";
  if (/\bgh\s+pr\s+review\b.*--approve\b/.test(c)) return "A session never approves a pull request on GitHub; Temper posts its verdict as a comment review (docs/team-playbook.md).";
  if (/\bgit\s+commit\b.*--no-verify\b/.test(c) || /\bgit\s+commit\b.*\s-n(\s|$)/.test(c)) return "Don't skip the commit hooks (--no-verify).";
  if (/\bgit\s+add\b.*(supabase-config\.local\.bak|scripts\/check\.mjs)/.test(c)) return "Never commit public/js/supabase-config.local.bak or scripts/check.mjs (AGENTS.md).";
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = {};
  try { input = JSON.parse(readFileSync(0, "utf8") || "{}"); } catch { process.exit(0); }
  const cmd = input?.tool_input?.command;
  if (typeof cmd !== "string") process.exit(0);
  const why = refuse(cmd);
  if (why) {
    process.stderr.write(`Blocked by .claude/hooks/guard-bash.mjs: ${why}\n`);
    process.exit(2);
  }
}
