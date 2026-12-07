import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";

const ATT_DIR = path.join(process.cwd(), ".ai-company", "attachments");
const MAX_SIZE = 100 * 1024; // 100 KB per file
const MAX_FILES = 5;

const ALLOWED_EXTS = new Set([
  ".txt", ".md", ".ts", ".tsx", ".js", ".jsx", ".py", ".go",
  ".rs", ".java", ".json", ".yaml", ".yml", ".toml", ".csv",
  ".sql", ".sh", ".bash", ".zsh", ".env.example", ".conf",
  ".xml", ".html", ".css", ".scss", ".graphql", ".proto",
]);

function attId(): string {
  const ts = Date.now().toString(36);
  const rnd = Math.random().toString(36).slice(2, 6);
  return `att-${ts}-${rnd}`;
}

function isAllowedExt(name: string): boolean {
  const dot = name.lastIndexOf(".");
  if (dot === -1) return false;
  return ALLOWED_EXTS.has(name.slice(dot).toLowerCase());
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.startsWith("multipart/form-data")) {
      return NextResponse.json({ error: "需要 multipart/form-data" }, { status: 400 });
    }

    const form = await req.formData();
    const files = form.getAll("files") as File[];

    if (files.length === 0) {
      return NextResponse.json({ error: "未提供檔案" }, { status: 400 });
    }
    if (files.length > MAX_FILES) {
      return NextResponse.json({ error: `最多 ${MAX_FILES} 個檔案` }, { status: 400 });
    }

    if (!fs.existsSync(ATT_DIR)) {
      fs.mkdirSync(ATT_DIR, { recursive: true });
    }

    const saved: { id: string; name: string; size: number }[] = [];

    for (const file of files) {
      const name = file.name;
      if (!isAllowedExt(name)) {
        return NextResponse.json(
          { error: `不支援的檔案類型：${name}（僅允許文字/程式碼檔案）` },
          { status: 400 }
        );
      }

      const buf = Buffer.from(await file.arrayBuffer());
      if (buf.byteLength > MAX_SIZE) {
        return NextResponse.json(
          { error: `檔案過大：${name}（上限 100KB）` },
          { status: 400 }
        );
      }

      // Reject binary content (null bytes = binary)
      if (buf.includes(0)) {
        return NextResponse.json(
          { error: `${name} 包含二進位內容，僅接受純文字檔案` },
          { status: 400 }
        );
      }

      const id = attId();
      fs.writeFileSync(path.join(ATT_DIR, `${id}.content`), buf);
      fs.writeFileSync(
        path.join(ATT_DIR, `${id}.meta.json`),
        JSON.stringify({ id, name, size: buf.byteLength, uploadedAt: new Date().toISOString() })
      );

      saved.push({ id, name, size: buf.byteLength });
    }

    return NextResponse.json({ attachments: saved }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "上傳失敗" }, { status: 500 });
  }
}
