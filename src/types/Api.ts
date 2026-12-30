import { z } from "zod";
import { AVAILABLE_LOCALES } from "~/i18n/routing";
import { getAllProductsSlugs } from "~/lib/products";

export const checkoutSessionIdSchema = z
  .string()
  .regex(/^cs_(?:test|live)_[A-Za-z0-9]{1,128}$/);

export const createCheckoutSessionRequestSchema = z.object({
  items: z
    .array(
      z.object({
        price: z.string().regex(/^price_[A-Za-z0-9]{1,128}$/),
        quantity: z.number().int().min(1).max(999),
      }),
    )
    .min(1)
    .max(getAllProductsSlugs().length)
    .refine(
      (items) => new Set(items.map(({ price }) => price)).size === items.length,
    ),
  locale: z.enum(AVAILABLE_LOCALES),
  shippingLocation: z.string().min(1).max(100),
});
