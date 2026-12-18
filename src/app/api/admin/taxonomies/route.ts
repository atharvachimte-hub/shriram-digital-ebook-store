import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  createCategory,
  createLanguage,
  deleteCategory,
  deleteLanguage,
  listCategories,
  listLanguages,
  updateCategory,
  updateLanguage,
} from "@/lib/catalog";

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

    if (body.type === "category") {
      const name = String(body.name || "").trim();
      const description = String(body.description || "").trim();
      if (name.length < 2) {
        return NextResponse.json(
          { error: "Category name must be at least 2 characters." },
          { status: 400 }
        );
      }
      await createCategory(name, description);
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
      await createLanguage(name, code, nativeName);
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
    const id = Number(body.id);

    if (body.type === "category") {
      await updateCategory({
        id,
        isActive: body.isActive,
        name: body.name,
        description: body.description,
      });
      return NextResponse.json({ categories: await listCategories(true) });
    }

    if (body.type === "language") {
      await updateLanguage({
        id,
        isActive: body.isActive,
        name: body.name,
        nativeName: body.nativeName,
      });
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
    const id = Number(body.id);
    if (body.type === "category") {
      await deleteCategory(id);
      return NextResponse.json({ categories: await listCategories(true) });
    }
    if (body.type === "language") {
      await deleteLanguage(id);
      return NextResponse.json({ languages: await listLanguages(true) });
    }
    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Delete failed." }, { status: 400 });
  }
}
