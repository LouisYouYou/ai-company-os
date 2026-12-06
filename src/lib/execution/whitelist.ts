export type CliName = "claude" | "codex";

export interface AllowedCommand {
  cli: CliName;
  args: string[];
  prefixMatch?: boolean; // if true: args must START with these; trailing args allowed
  description: string;
  requiresApproval: boolean;
}

// Read-only sandbox permission flag for codex review
export const CODEX_READONLY_FLAG = 'sandbox_permissions=["disk-full-read-access"]';

export const ALLOWED_COMMANDS: AllowedCommand[] = [
  // Info queries — no approval needed
  { cli: "claude", args: ["--version"], description: "查詢 Claude Code 版本", requiresApproval: false },
  { cli: "claude", args: ["--help"],    description: "查詢 Claude Code 說明",  requiresApproval: false },
  { cli: "codex",  args: ["--version"], description: "查詢 Codex CLI 版本",    requiresApproval: false },
  { cli: "codex",  args: ["--help"],    description: "查詢 Codex CLI 說明",    requiresApproval: false },

  // Claude non-interactive execution — covers readonly, analysis, and modify modes
  // Usage: claude --print "<task prompt>" --output-format text
  // Note: modify mode approval is enforced at task level (approval_required flag + CEO sign-off),
  //       not here, because all three modes share the same --print CLI prefix.
  {
    cli: "claude",
    args: ["--print"],
    prefixMatch: true,
    description: "Claude 非互動式執行（readonly/analysis: 無需核准；modify: 需 CEO 任務核准）",
    requiresApproval: false,
  },

  // Codex read-only review — requires CEO approval
  // Usage: codex review -c sandbox_permissions=["disk-full-read-access"] "<optional-prompt>"
  {
    cli: "codex",
    args: ["review", "-c", CODEX_READONLY_FLAG],
    prefixMatch: true,
    description: "Codex CLI 唯讀程式碼審查（沙盒限制磁碟讀取）",
    requiresApproval: true,
  },
];

export function isAllowedCommand(cli: CliName, args: string[]): boolean {
  return ALLOWED_COMMANDS.some((cmd) => {
    if (cmd.cli !== cli) return false;
    if (cmd.prefixMatch) {
      // args must start with cmd.args prefix; trailing args are allowed
      if (args.length < cmd.args.length) return false;
      return cmd.args.every((a, i) => args[i] === a);
    }
    // exact match
    return cmd.args.length === args.length && cmd.args.every((a, i) => a === args[i]);
  });
}

export function requiresApproval(cli: CliName, args: string[]): boolean {
  const cmd = ALLOWED_COMMANDS.find((c) => {
    if (c.cli !== cli) return false;
    if (c.prefixMatch) return args.length >= c.args.length && c.args.every((a, i) => args[i] === a);
    return c.args.length === args.length && c.args.every((a, i) => a === args[i]);
  });
  return cmd?.requiresApproval ?? true;
}
