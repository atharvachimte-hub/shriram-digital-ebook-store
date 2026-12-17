import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { listCategories, listLanguages, slugify } from "@/lib/catalog";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    categories: listCategories(true),
    languages: listLanguages(true),
  });
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      type: "category" | "language";
      name?: string;
      description?: string;
      code?: string;
      nativeName?: string;
    };
    const db = getDb();

    if (body.type === "category") {
      const name = String(body.name || "").trim();
      const description = String(body.description || "").trim();
      if (name.length < 2) {
        return NextResponse.json({ error: "Category name must be at least 2 characters." }, { status: 400 });
      }
      const slug = slugify(name);
      db.prepare("INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, 10)").run(
        name,
        slug,
        description
      );
      return NextResponse.json({ categories: listCategories(true) }, { status: 201 });
    }

    if (body.type === "language") {
      const name = String(body.name || "").trim();
      const code = String(body.code || "").trim().toLowerCase();
      const nativeName = String(body.nativeName || name).trim();
      if (name.length < 2 || !/^[a-z]{2,10}$/.test(code)) {
        return NextResponse.json(
          { error: "Language requires a valid name and 2–10 letter lowercase code (e.g., gu, ta)." },
          { status: 400 }
        );
      }
      db.prepare(
        "INSERT INTO languages (code, name, native_name, sort_order) VALUES (?, ?, ?, 10)"
      ).run(code, name, nativeName);
      return NextResponse.json({ languages: listLanguages(true) }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid taxonomy type." }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to add item.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      type: "category" | "language";
      id: number;
      isActive?: boolean;
      name?: string;
      description?: string;
      nativeName?: string;
    };
    const db = getDb();
    const id = Number(body.id);

    if (body.type === "category") {
      if (typeof body.isActive === "boolean") {
        db.prepare("UPDATE categories SET is_active = ? WHERE id = ?").run(body.isActive ? 1 : 0, id);
      }
      if (typeof body.name === "string" && body.name.trim()) {
        db.prepare("UPDATE categories SET name = ?, description = ? WHERE id = ?").run(
          body.name.trim(),
          String(body.description || "").trim(),
          id
        );
      }
      return NextResponse.json({ categories: listCategories(true) });
    }

    if (body.type === "language") {
      if (typeof body.isActive === "boolean") {
        db.prepare("UPDATE languages SET is_active = ? WHERE id = ?").run(body.isActive ? 1 : 0, id);
      }
      if (typeof body.name === "string" && body.name.trim()) {
        db.prepare("UPDATE languages SET name = ?, native_name = ? WHERE id = ?").run(
          body.name.trim(),
          String(body.nativeName || body.name).trim(),
          id
        );
      }
      return NextResponse.json({ languages: listLanguages(true) });
    }

    return NextResponse.json({ error: "Invalid taxonomy type." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Update failed." }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { type: "category" | "language"; id: number };
    const db = getDb();
    if (body.type === "category") {
      db.prepare("DELETE FROM categories WHERE id = ?").run(Number(body.id));
      return NextResponse.json({ categories: listCategories(true) });
    }
    if (body.type === "language") {
      db.prepare("DELETE FROM languages WHERE id = ?").run(Number(body.id));
      return NextResponse.json({ languages: listLanguages(true) });
    }
    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Delete failed." }, { status: 400 });
  }
}
