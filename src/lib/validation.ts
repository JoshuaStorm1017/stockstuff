import { z } from "zod";

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const setupSchema = z.object({
  orgName: z.string().trim().min(2, "Organization name is required"),
  currencySymbol: z.string().trim().min(1).max(4).default("$"),
  name: z.string().trim().min(1, "Your name is required"),
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const productSchema = z.object({
  sku: z.string().trim().min(1, "SKU is required").max(64),
  name: z.string().trim().min(1, "Name is required").max(200),
  description: optionalString,
  categoryId: optionalString,
  unit: z.string().trim().min(1, "Unit is required").max(32).default("each"),
  cost: z.string().trim().default("0"),
  price: z.string().trim().default("0"),
  barcode: optionalString,
  reorderPoint: z.coerce.number().int().min(0).default(0),
  reorderQty: z.coerce.number().int().min(0).default(0),
  preferredSupplierId: optionalString,
  status: z.enum(["active", "archived"]).default("active"),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: optionalString,
});

export const locationSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  address: optionalString,
  active: z.coerce.boolean().default(true),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  contactName: optionalString,
  contactEmail: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Enter a valid email",
    ),
  contactPhone: optionalString,
  terms: optionalString,
  active: z.coerce.boolean().default(true),
});

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export const createUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["admin", "staff"]).default("staff"),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  role: z.enum(["admin", "staff"]),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters"),
});

// ---------------------------------------------------------------------------
// Stock operations
// ---------------------------------------------------------------------------

export const receiveSchema = z.object({
  productId: z.string().trim().min(1, "Product is required"),
  locationId: z.string().trim().min(1, "Location is required"),
  qty: z.coerce.number().int().positive("Quantity must be a positive integer"),
  unitCost: z.string().trim().min(1, "Unit cost is required"),
  reference: optionalString,
  note: optionalString,
});

export const shipSchema = z.object({
  productId: z.string().trim().min(1, "Product is required"),
  locationId: z.string().trim().min(1, "Location is required"),
  qty: z.coerce.number().int().positive("Quantity must be a positive integer"),
  reference: optionalString,
  note: optionalString,
});

export const adjustSchema = z.object({
  productId: z.string().trim().min(1, "Product is required"),
  locationId: z.string().trim().min(1, "Location is required"),
  countedOnHand: z.coerce
    .number()
    .int("Counted quantity must be a whole number")
    .min(0, "Counted quantity cannot be negative"),
  reason: z.enum(["damage", "loss", "found", "count", "expiry", "other"]),
  note: optionalString,
});

export const transferSchema = z.object({
  productId: z.string().trim().min(1, "Product is required"),
  fromLocationId: z.string().trim().min(1, "Source location is required"),
  toLocationId: z.string().trim().min(1, "Destination location is required"),
  qty: z.coerce.number().int().positive("Quantity must be a positive integer"),
  note: optionalString,
});

// ---------------------------------------------------------------------------
// Purchase orders
// ---------------------------------------------------------------------------

export const createPoSchema = z.object({
  supplierId: z.string().trim().min(1, "Supplier is required"),
  expectedDate: optionalString,
  reference: optionalString,
  note: optionalString,
});

export const poLineSchema = z.object({
  productId: z.string().trim().min(1, "Product is required"),
  orderedQty: z.coerce.number().int().positive("Quantity must be positive"),
  unitCost: z.string().trim().min(1, "Unit cost is required"),
});

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export const settingsSchema = z.object({
  orgName: z.string().trim().min(2, "Organization name is required"),
  currencySymbol: z.string().trim().min(1).max(4),
  allowNegativeStock: z.coerce.boolean().default(false),
  defaultReceiveLocationId: optionalString,
  lowStockDigest: z.coerce.boolean().default(false),
});

export type ProductInput = z.infer<typeof productSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type LocationInput = z.infer<typeof locationSchema>;
export type SupplierInput = z.infer<typeof supplierSchema>;
