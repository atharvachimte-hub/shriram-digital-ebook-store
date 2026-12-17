export interface CategoryDTO {
  id: number;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  is_active: number;
  book_count?: number;
}

export interface LanguageDTO {
  id: number;
  code: string;
  name: string;
  native_name: string;
  sort_order: number;
  is_active: number;
  book_count?: number;
}

export interface EbookDTO {
  id: number;
  book_code: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  author: string;
  category_id: number | null;
  category_name: string;
  category_slug: string;
  language_id: number | null;
  language_code: string;
  language_name: string;
  language_native_name: string;
  pricing_type: "free" | "paid";
  price_inr: number;
  features: string[];
  preview_video_url: string;
  cover_image_path: string;
  poster_en_path: string;
  poster_hi_path: string;
  poster_mr_path: string;
  has_pdf: boolean;
  pdf_original_name?: string;
  pdf_size_bytes?: number;
  qr_image_path: string;
  effective_qr_image_path: string;
  is_featured: boolean;
  is_published: boolean;
  pages_count: number | null;
  reading_time: string;
  view_count: number;
  created_at: string;
  updated_at: string;
}

export interface StoreSettings {
  brand_name: string;
  tagline: string;
  contact_whatsapp: string;
  whatsapp_url: string;
  contact_email: string;
  business_location: string;
  whatsapp_community_url: string;
  default_qr_image_path: string;
  payment_instructions: string;
  download_token_ttl_hours: string;
  download_max_uses: string;
}

export interface OrderDTO {
  id: number;
  order_code: string;
  ebook_id: number;
  book_code_snapshot: string;
  book_title_snapshot: string;
  amount_inr: number;
  customer_name: string;
  customer_whatsapp: string;
  customer_email: string;
  consent_accepted: boolean;
  consent_at: string;
  payment_method: string;
  payment_reference: string;
  status: "Pending" | "Payment Verified" | "Delivered" | "Cancelled";
  admin_notes: string;
  verified_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
  active_tokens?: number;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}
