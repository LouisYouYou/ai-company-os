import matter from "gray-matter";
import fs from "fs";
import { guardPath } from "@/lib/security/pathGuard";

export interface ParsedMarkdown<T = Record<string, unknown>> {
  data: T;
  content: string;
  excerpt?: string;
}

export function parseMarkdownFile<T = Record<string, unknown>>(
  filePath: string
): ParsedMarkdown<T> {
  const safePath = guardPath(filePath);
  const raw = fs.readFileSync(safePath, "utf-8");
  return parseMarkdownString<T>(raw);
}

export function parseMarkdownString<T = Record<string, unknown>>(
  raw: string
): ParsedMarkdown<T> {
  const { data, content, excerpt } = matter(raw, {
    excerpt: true,
    excerpt_separator: "---",
  });
  return { data: data as T, content, excerpt };
}

export function readFileContent(filePath: string): string {
  const safePath = guardPath(filePath);
  return fs.readFileSync(safePath, "utf-8");
}

export function fileExists(filePath: string): boolean {
  try {
    const safePath = guardPath(filePath);
    return fs.existsSync(safePath);
  } catch {
    return false;
  }
}

export function listDirectory(dirPath: string): string[] {
  try {
    const safePath = guardPath(dirPath + "/placeholder");
    const dir = safePath.replace(/\/placeholder$/, "");
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
}
