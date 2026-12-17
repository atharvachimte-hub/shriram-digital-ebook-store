import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { listCategories, listLanguages, slugify } from "@/lib/catalog";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [categories, languages] = await Promise.all([
    listCategories(true),
    listLanguages(true),
  ]);
  return NextResponse.json({ categories, languages });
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
    const db = await getDb();

    if (body.type === "category") {
      const name = String(body.name || "").trim();
      const description = String(body.description || "").trim();
      if (name.length < 2) {
        return NextResponse.json(
          { error: "Category name must be at least 2 characters." },
          { status: 400 }
        );
      }
      const slug = slugify(name);
      await db.run(
        "INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, 10)",
        name,
        slug,
        description
      );
      return NextResponse.json({ categories: await listCategories(true) }, { status: 201 });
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
      await db.run(
        "INSERT INTO languages (code, name, native_name, sort_order) VALUES (?, ?, ?, 10)",
        code,
        name,
        nativeName
      );
      return NextResponse.json({ languages: await listLanguages(true) }, { status: 201 });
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
    const db = await getDb();
    const id = Number(body.id);

    if (body.type === "category") {
      if (typeof body.isActive === "boolean") {
        await db.run(
          "UPDATE categories SET is_active = ? WHERE id = ?",
          body.isActive ? 1 : 0,
          id
        );
      }
      if (typeof body.name === "string" && body.name.trim()) {
        await db.run(
          "UPDATE categories SET name = ?, description = ? WHERE id = ?",
          body.name.trim(),
          String(body.description || "").trim(),
          id
        );
      }
      return NextResponse.json({ categories: await listCategories(true) });
    }

    if (body.type === "language") {
      if (typeof body.isActive === "boolean") {
        await db.run(
          "UPDATE languages SET is_active = ? WHERE id = ?",
          body.isActive ? 1 : 0,
          id
        );
      }
      if (typeof body.name === "string" && body.name.trim()) {
        await db.run(
          "UPDATE languages SET name = ?, native_name = ? WHERE id = ?",
          body.name.trim(),
          String(body.nativeName || body.name).trim(),
          id
        );
      }
      return NextResponse.json({ languages: await listLanguages(true) });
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
    const db = await getDb();
    if (body.type === "category") {
      await db.run("DELETE FROM categories WHERE id = ?", Number(body.id));
      return NextResponse.json({ categories: await listCategories(true) });
    }
    if (body.type === "language") {
      await db.run("DELETE FROM languages WHERE id = ?", Number(body.id));
      return NextResponse.json({ languages: await listLanguages(true) });
    }
    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Delete failed." }, { status: 400 });
  }
}
