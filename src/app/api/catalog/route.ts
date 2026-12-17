import { NextRequest, NextResponse } from "next/server";
import { getStoreSettings, listCategories, listEbooks, listLanguages } from "@/lib/catalog";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const pricingTypeRaw = sp.get("pricingType");
  const pricingType =
    pricingTypeRaw === "free" || pricingTypeRaw === "paid" ? pricingTypeRaw : "all";
  const categorySlug = sp.get("category") || "all";
  const languageCode = sp.get("language") || "all";
  const search = sp.get("q") || "";
  const featuredOnly = sp.get("featured") === "1";
  const limit = Number(sp.get("limit") || 100);
  const offset = Number(sp.get("offset") || 0);

  const [result, categories, languages, settings] = await Promise.all([
    listEbooks({
      pricingType,
      categorySlug,
      languageCode,
      search,
      featuredOnly,
      limit: Number.isFinite(limit) ? limit : 100,
      offset: Number.isFinite(offset) ? offset : 0,
    }),
    listCategories(false),
    listLanguages(false),
    getStoreSettings(),
  ]);

  return NextResponse.json({
    items: result.items,
    total: result.total,
    categories,
    languages,
    settings: {
      brand_name: settings.brand_name,
      tagline: settings.tagline,
      contact_whatsapp: settings.contact_whatsapp,
      whatsapp_url: settings.whatsapp_url,
      whatsapp_community_url: settings.whatsapp_community_url,
      payment_instructions: settings.payment_instructions,
    },
  });
}
