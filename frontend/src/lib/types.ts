export type Lang = "uz" | "ru" | "en";

export type UserRole = "SUPERADMIN" | "SELLER" | "CUSTOMER";

export type OrderStatus =
  | "NEW"
  | "CONFIRMED"
  | "DELIVERING"
  | "DELIVERED"
  | "CANCELLED";

export interface LocalizedText {
  uz: string;
  ru: string;
  en: string;
}

export interface User {
  id: number;
  phone: string;
  full_name: string;
  role: UserRole;
  shop_name?: string | null;
  shop_description?: LocalizedText | null;
  is_active: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface CategoryTree {
  id: number;
  parent_id: number | null;
  name: LocalizedText;
  slug: string;
  icon?: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  children: CategoryTree[];
}

export interface SellerBrief {
  id: number;
  full_name: string;
  shop_name?: string | null;
}

export interface Product {
  id: number;
  seller_id: number;
  category_id: number;
  title: LocalizedText;
  description: LocalizedText;
  price: string;
  old_price?: string | null;
  stock: number;
  images: string[];
  attributes: Record<string, string | number | boolean>;
  rating_avg: number;
  reviews_count: number;
  in_carts_count: number;
  sold_count: number;
  is_active: boolean;
  seller?: SellerBrief | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface CartItem {
  id: number;
  product_id: number;
  quantity: number;
  subtotal: string;
  product: Product;
  created_at: string;
  updated_at: string;
}

export interface CartResponse {
  items: CartItem[];
  total_items: number;
  total_amount: string;
}

export interface WishlistItem {
  id: number;
  product_id: number;
  product: Product;
  created_at: string;
}

export interface WishlistResponse {
  items: WishlistItem[];
  total: number;
}

export interface OrderItem {
  id: number;
  product_id: number;
  quantity: number;
  unit_price: string;
  total_price: string;
  product_title_snapshot: LocalizedText;
}

export interface OrderParticipant {
  id: number;
  full_name: string;
  phone: string;
  shop_name?: string | null;
}

export interface Order {
  id: number;
  customer_id: number;
  seller_id: number;
  status: OrderStatus;
  city: string;
  district: string;
  phone: string;
  comment?: string | null;
  total_amount: string;
  delivered_at?: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  customer?: OrderParticipant | null;
  seller?: OrderParticipant | null;
}

export interface ReviewAuthor {
  id: number;
  full_name: string;
}

export interface Review {
  id: number;
  user_id: number;
  product_id: number;
  order_id: number;
  rating: number;
  comment?: string | null;
  user?: ReviewAuthor | null;
  created_at: string;
  updated_at: string;
}

export interface ReviewEligibility {
  product_id: number;
  can_review: boolean;
  has_reviewed: boolean;
  eligible_order_id?: number | null;
  reason?: string | null;
}

export interface AppNotification {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

export interface ChatParticipant {
  id: number;
  full_name: string;
  shop_name?: string | null;
  phone?: string | null;
  city?: string | null;
  district?: string | null;
}

export interface ChatRoom {
  id: number;
  customer_id: number;
  seller_id: number;
  product_id?: number | null;
  product_title?: LocalizedText | null;
  customer?: ChatParticipant | null;
  seller?: ChatParticipant | null;
  last_message?: string | null;
  last_message_at?: string | null;
  unread_count: number;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number;
  room_id: number;
  sender_id: number;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface SiteSettings {
  id: number;
  telegram_url?: string | null;
  instagram_url?: string | null;
  youtube_url?: string | null;
  facebook_url?: string | null;
  support_phone?: string | null;
  extra_links: Record<string, string>;
  updated_at: string;
}

export interface PlatformAnalytics {
  total_orders: number;
  delivered_orders: number;
  new_orders: number;
  total_revenue: string;
  delivered_revenue: string;
  active_users: number;
  active_sellers: number;
  active_customers: number;
  total_products: number;
  total_categories: number;
}
