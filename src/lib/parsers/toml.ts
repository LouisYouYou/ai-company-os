import TOML from "@iarna/toml";
import fs from "fs";
import { guardPath } from "@/lib/security/pathGuard";

export interface ParsedToml<T = Record<string, unknown>> {
  data: T;
}

export function parseTomlFile<T = Record<string, unknown>>(
  filePath: string
): ParsedToml<T> {
  const safePath = guardPath(filePath);
  const raw = fs.readFileSync(safePath, "utf-8");
  const data = TOML.parse(raw) as T;
  return { data };
}
