import type { BrandMark } from "@/components/brand-logos";
// How to connect each AI coding tool to Brazework's MCP server (Linear FIX-78). Pure, so every
// command, link and snippet is unit-tested (tests/tool-setup.test.ts). Formats checked against each
// tool's own docs in November 2026: Claude Code (code.claude.com/docs/en/mcp), Cursor
// (cursor.com/docs/context/mcp/install-links), VS Code (code.visualstudio.com/docs/copilot/reference/
// mcp-configuration), Codex (learn.chatgpt.com/docs/extend/mcp), Windsurf (docs.devin.ai/windsurf/
// plugins/cascade/mcp), Zed (zed.dev/docs/ai/mcp).

export const SERVER_NAME = "brazework";
export const TOKEN_ENV = "BRAZEWORK_TOKEN";

export type ToolId = "claude-code" | "cursor" | "vscode" | "codex" | "windsurf" | "zed" | "github-actions";
export type Step =
  | { kind: "link"; label: string; href: string; note?: string }
  | { kind: "command"; label: string; text: string; note?: string }
  | { kind: "file"; label: string; path: string; text: string; note?: string };
// logo: the tool's real mark (components/brand-logos.tsx); without one, the monogram shows.
export type ToolInfo = { id: ToolId; name: string; maker: string; blurb: string; monogram: string; tokenName: string; logo?: BrandMark };

export const TOOLS: ToolInfo[] = [
  { id: "claude-code", name: "Claude Code", maker: "Anthropic", blurb: "One command in your terminal.", monogram: "CC", tokenName: "Claude Code", logo: "claudecode" },
  { id: "cursor", name: "Cursor", maker: "Anysphere", blurb: "One tap opens Cursor and adds it.", monogram: "Cu", tokenName: "Cursor", logo: "cursor" },
  { id: "vscode", name: "VS Code", maker: "GitHub Copilot agent mode", blurb: "One tap opens VS Code and adds it.", monogram: "VS", tokenName: "VS Code", logo: "githubcopilot" },
  { id: "codex", name: "Codex", maker: "OpenAI · CLI and IDE", blurb: "Two lines in your terminal.", monogram: "Cx", tokenName: "Codex" },
  { id: "windsurf", name: "Windsurf", maker: "Cascade", blurb: "Paste into its MCP config.", monogram: "Ws", tokenName: "Windsurf", logo: "windsurf" },
  { id: "zed", name: "Zed", maker: "Agent panel", blurb: "Paste into your Zed settings.", monogram: "Ze", tokenName: "Zed", logo: "zed" },
  // An automation, not an assistant: its token can only read and leave drafts (supabase/mcp-workflows.sql).
  { id: "github-actions", name: "GitHub Actions", maker: "Automation · leaves drafts for you", blurb: "A merged pull request becomes a milestone draft.", monogram: "GA", tokenName: "GitHub Actions", logo: "githubactions" },
];
/** Tools that run unattended: they only ever leave drafts for you to approve. */
export const draftsOnly = (tool: ToolId) => tool === "github-actions";

const bearer = (token: string) => `Bearer ${token}`;
const json = (v: unknown) => JSON.stringify(v, null, 2);
// Base64 of UTF-8 text, in the browser and on the server.
const b64 = (s: string) => btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(""));

// With a token, the link carries it as a header. Without one (one-click sign-in, lib/mcp-oauth.ts), it
// carries only the address: the assistant finds the sign-in from the server and asks the member to log in.
const auth = (token?: string) => (token ? { headers: { Authorization: bearer(token) } } : {});

export function cursorLink(endpoint: string, token?: string): string {
  const config = { url: endpoint, ...auth(token) };
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=${SERVER_NAME}&config=${encodeURIComponent(b64(JSON.stringify(config)))}`;
}

export function vscodeLink(endpoint: string, token?: string): string {
  const config = { name: SERVER_NAME, type: "http", url: endpoint, ...auth(token) };
  return `vscode:mcp/install?${encodeURIComponent(JSON.stringify(config))}`;
}

/** Claude Code with one-click sign-in: add the server, then /mcp in Claude Code opens the sign-in. */
export const claudeCodeSignIn = (endpoint: string) => `claude mcp add --transport http ${SERVER_NAME} ${endpoint} --scope user`;

// A public explanation is separate from connecting a member's record. Fixed URLs only:
// never include the current URL, referral, typed build, account details or tokens here.
export const PUBLIC_EXPLAIN_PROMPT = [
  "Explain Brazework using its public pages only: https://brazework.com and https://brazework.com/pricing.",
  "Describe how someone records a result, adds evidence and asks a person who saw the work to sign it. Give examples from mechanical engineering, research and design as well as software.",
  "Explain what is free, what Plus adds and what companies and schools pay. Distinguish available features from previews and coming-soon features.",
  "Do not connect any accounts, access personal information or take actions. If you cannot read the pages, say so rather than guessing. Include links to the pages you used.",
].join("\n");

// ---------- Ask your AI to set it up ----------
// One prompt that any assistant can follow (Claude, ChatGPT, Codex…): it checks whether Brazework is
// already connected, tells the person how to add it in the app they're in (each assistant knows its
// own settings better than a page here could), then reads their record back to them and puts their
// first piece of work on it. It carries only the public address: no account, no token.
export function setupPrompt(endpoint: string): string {
  const site = endpoint.replace(/\/api\/mcp\/?$/, "");
  return [
    `Help me set up Brazework (${site}): a record of what I built, signed by people who saw it.`,
    "",
    "1. Check whether you already have Brazework tools. If you do, go to step 3.",
    `2. If not, tell me exactly how to add a custom connector (a remote MCP server) in the app I'm using right now, as numbered steps, including any setting I have to switch on first. The address is ${endpoint}. It signs me in with OAuth, so there is no key to paste. Wait until I say it's connected.`,
    "3. Read my Brazework profile and projects, and show me what is on my record so far.",
    "4. Ask me what I finished most recently, or look in my other connected tools. Draft one milestone: what was achieved, with a number if there is one, and a link that proves it. Show it to me and add it only after I say yes.",
    "5. Give me the link to it, and ask who saw the work, so they can sign it.",
  ].join("\n");
}

/**
 * Where "Ask Claude" and "Ask ChatGPT" open, with the prompt in the address. ChatGPT fills its box
 * from ?q=; Claude's ?q= isn't documented and may show the person a confirmation first, so the
 * buttons also copy the prompt (components/connect/connect-card.tsx) and say to paste it if the box
 * is empty. Codex and other assistants get the copy alone.
 */
export const ASSISTANTS = [
  { id: "claude", name: "Claude", open: (prompt: string) => `https://claude.ai/new?q=${encodeURIComponent(prompt)}` },
  { id: "chatgpt", name: "ChatGPT", open: (prompt: string) => `https://chatgpt.com/?q=${encodeURIComponent(prompt)}` },
] as const;

// The steps for one tool, with the member's new token filled in. The token appears only here, right
// after it's made; the tool then keeps it in its own config, as it would if pasted by hand.
export function setupSteps(tool: ToolId, endpoint: string, token: string, opts: { project?: string; club?: string } = {}): Step[] {
  switch (tool) {
    case "claude-code":
      return [
        { kind: "command", label: "Run this in your terminal", text: `claude mcp add --transport http ${SERVER_NAME} ${endpoint} --header "Authorization: ${bearer(token)}" --scope user`, note: "--scope user makes Brazework available in every project. Then ask Claude: “What's on in my clubs this week?”" },
      ];
    case "cursor":
      return [
        { kind: "link", label: "Add to Cursor", href: cursorLink(endpoint, token), note: "Cursor opens and asks you to confirm." },
        { kind: "file", label: "Or add it by hand", path: "~/.cursor/mcp.json", text: json({ mcpServers: { [SERVER_NAME]: { url: endpoint, headers: { Authorization: bearer(token) } } } }) },
      ];
    case "vscode":
      return [
        { kind: "link", label: "Add to VS Code", href: vscodeLink(endpoint, token), note: "VS Code opens a review screen; choose Install. Use it in Copilot's agent mode." },
        { kind: "file", label: "Or add it to a workspace", path: ".vscode/mcp.json", text: json({ servers: { [SERVER_NAME]: { type: "http", url: endpoint, headers: { Authorization: bearer(token) } } } }), note: "Don't commit this file with the token in it." },
      ];
    case "codex":
      return [
        { kind: "command", label: "Run these in your terminal", text: `export ${TOKEN_ENV}=${token}\ncodex mcp add ${SERVER_NAME} --url ${endpoint} --bearer-token-env-var ${TOKEN_ENV}`, note: `Codex reads the token from ${TOKEN_ENV}; add the export line to your shell profile so it's there next time. The IDE extension uses the same setup.` },
      ];
    case "windsurf":
      return [
        { kind: "file", label: "Add to Windsurf's MCP config", path: "~/.codeium/windsurf/mcp_config.json", text: json({ mcpServers: { [SERVER_NAME]: { serverUrl: endpoint, headers: { Authorization: bearer(token) } } } }), note: "Newer builds keep it at ~/.config/devin/mcp_config.json. Or open Cascade → MCP servers → View raw config." },
      ];
    case "zed":
      return [
        { kind: "file", label: "Add to your Zed settings", path: "settings.json → \"context_servers\"", text: json({ context_servers: { [SERVER_NAME]: { url: endpoint, headers: { Authorization: bearer(token) } } } }) },
      ];
    case "github-actions":
      return [
        { kind: "command", label: "Save the token as a secret in your repository", text: `gh secret set ${TOKEN_ENV} --body "${token}"`, note: "Run it inside your repository's folder (GitHub CLI), or add it on GitHub: Settings → Secrets and variables → Actions → New repository secret." },
        { kind: "file", label: "Add this workflow", path: ".github/workflows/brazework.yml", text: actionsWorkflow(endpoint, opts.project ?? "", opts.club ?? ""), note: "When a pull request merges, it leaves a milestone draft with the pull request as evidence. You edit and approve it in Brazework → Drafts; nothing is posted before that. Re-runs don't make duplicates." },
      ];
  }
}

// "Connected" means the tool has used this token since it was made.
export const isConnected = (t: { created_at: string; last_used_at: string | null }) => Boolean(t.last_used_at && Date.parse(t.last_used_at) >= Date.parse(t.created_at));
export const toolFor = (tokenName: string): ToolInfo | undefined => TOOLS.find((x) => tokenName === x.tokenName || tokenName.startsWith(`${x.tokenName} `));

// The GitHub Actions workflow: on a merged pull request, one draft_milestone call. The pull request's
// title and URL come in through env and jq --arg, never pasted into the script, so a title can't run
// as code. The source_key is the pull request, so a re-run gets the same draft back.
// club: one of the member's clubs to verify it once approved; empty means it waits for a vouch.
export function actionsWorkflow(endpoint: string, project: string, club = ""): string {
  const id = project.replace(/[^A-Za-z0-9_-]/g, "") || "YOUR-PROJECT-ID";
  const clubId = club.replace(/[^A-Za-z0-9_-]/g, "");
  const call = `{jsonrpc: "2.0", id: 1, method: "tools/call", params: {name: "draft_milestone", arguments: {project_id: $project, club_id: $club, title: ("Merged: " + $title)[0:120], evidence: [$url], source: $source, source_key: $key}}}`;
  return [
    "# Brazework: a merged pull request becomes a milestone draft for you to approve.",
    "name: Brazework",
    "on:",
    "  pull_request:",
    "    types: [closed]",
    "jobs:",
    "  draft:",
    "    if: github.event.pull_request.merged == true",
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - name: Leave a milestone draft in Brazework",
    "        env:",
    `          ${TOKEN_ENV}: \${{ secrets.${TOKEN_ENV} }}`,
    "          PR_TITLE: ${{ github.event.pull_request.title }}",
    "          PR_URL: ${{ github.event.pull_request.html_url }}",
    "          PR_NUMBER: ${{ github.event.pull_request.number }}",
    "          REPO: ${{ github.repository }}",
    "        run: |",
    `          jq -n --arg project "${id}" --arg club "${clubId}" --arg title "$PR_TITLE" --arg url "$PR_URL" \\`,
    `            --arg key "github:$REPO#$PR_NUMBER" --arg source "GitHub Actions · $REPO #$PR_NUMBER merged" \\`,
    `            '${call}' \\`,
    `          | curl -sSf ${endpoint} -H "Authorization: Bearer $${TOKEN_ENV}" -H "Content-Type: application/json" --data @-`,
    "",
  ].join("\n");
}
