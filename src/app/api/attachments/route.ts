import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";

const ATT_DIR = path.join(process.cwd(), ".ai-company", "attachments");
const MAX_FILES = 20;

// Image extensions treated as binary (base64-injected for vision models)
const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".tiff", ".tif"]);

function attId(): string {
  const ts = Date.now().toString(36);
  const rnd = Math.random().toString(36).slice(2, 6);
  return `att-${ts}-${rnd}`;
}

function getExt(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

function getMimeType(name: string): string {
  const ext = getExt(name);
  const map: Record<string, string> = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
    ".gif": "image/gif", ".webp": "image/webp", ".bmp": "image/bmp",
    ".tiff": "image/tiff", ".tif": "image/tiff",
    ".pdf": "application/pdf",
  };
  return map[ext] ?? "text/plain";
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

    const saved: { id: string; name: string; size: number; mimeType: string }[] = [];

    for (const file of files) {
      const name = file.name;
      const ext = getExt(name);
      const isImage = IMAGE_EXTS.has(ext);
      const mimeType = getMimeType(name);
      const buf = Buffer.from(await file.arrayBuffer());

      // For non-image files: reject binary content (null bytes) to avoid garbled text in prompts
      if (!isImage && buf.includes(0)) {
        return NextResponse.json(
          { error: `${name} 包含二進位內容，非圖片的附件請使用純文字檔案` },
          { status: 400 }
        );
      }

      const id = attId();
      fs.writeFileSync(path.join(ATT_DIR, `${id}.content`), buf);
      fs.writeFileSync(
        path.join(ATT_DIR, `${id}.meta.json`),
        JSON.stringify({ id, name, size: buf.byteLength, mimeType, isImage, uploadedAt: new Date().toISOString() })
      );

      saved.push({ id, name, size: buf.byteLength, mimeType });
    }

    return NextResponse.json({ attachments: saved }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "上傳失敗" }, { status: 500 });
  }
}
