import fs from "fs";
import path from "path";
import { PATHS } from "@/lib/config";

const HOME = process.env.HOME || "/Users/louis";

const ALLOWED_ROOTS = [
  PATHS.companyDir + path.sep,
  PATHS.claudeAgentsDir + path.sep,
  PATHS.claudeSkillsDir + path.sep,
  PATHS.codexAgentsDir + path.sep,
  PATHS.claudeSettings,
];

const BLOCKED_PATTERNS = [
  /\.env(\.|$)/i,
  /secret/i,
  /password/i,
  /private[_-]?key/i,
  /id_rsa/i,
  /\.pem$/i,
  /\.key$/i,
  /credentials/i,
  /auth[_-]?token/i,
];

export class PathGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PathGuardError";
  }
}

export function guardPath(inputPath: string): string {
  // Resolve the path absolutely
  let resolved: string;
  try {
    // Replace ~ with HOME
    const expanded = inputPath.replace(/^~/, HOME);
    resolved = path.resolve(expanded);
  } catch {
    throw new PathGuardError(`Invalid path: ${inputPath}`);
  }

  // Check for blocked filename patterns
  const basename = path.basename(resolved);
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(basename)) {
      throw new PathGuardError(`Access denied: sensitive file pattern matched`);
    }
  }

  // Resolve symlinks to prevent symlink escape
  let realResolved: string;
  try {
    realResolved = fs.realpathSync(resolved);
  } catch {
    // If file doesn't exist yet, check the parent directory
    const parent = path.dirname(resolved);
    try {
      const realParent = fs.realpathSync(parent);
      realResolved = path.join(realParent, path.basename(resolved));
    } catch {
      throw new PathGuardError(`Path does not exist: ${resolved}`);
    }
  }

  // Check against allowed roots
  const isAllowed = ALLOWED_ROOTS.some((root) => {
    if (root.endsWith(path.sep)) {
      return realResolved.startsWith(root) || realResolved === root.slice(0, -1);
    }
    return realResolved === root;
  });

  if (!isAllowed) {
    throw new PathGuardError(`Access denied: path outside allowed directories`);
  }

  return realResolved;
}

export function guardDir(dirPath: string): string {
  const guarded = guardPath(dirPath + path.sep + "dummy");
  return path.dirname(guarded);
}

export function isAllowedPath(inputPath: string): boolean {
  try {
    guardPath(inputPath);
    return true;
  } catch {
    return false;
  }
}
