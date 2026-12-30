import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { checkoutSessionIdSchema } from "~/types/Api";

const sessionSchema = z.object({
  status: z.enum(["complete", "expired", "open"]),
  paid: z.boolean(),
  customer_email: z.email().nullable(),
});

export function useStripeSession(sessionId: string | null, locale: string) {
  return useQuery({
    enabled: checkoutSessionIdSchema.safeParse(sessionId).success,
    queryKey: ["checkout-session", locale, sessionId],
    retry: false,
    refetchInterval: ({ state }) =>
      state.data?.status === "complete" && !state.data.paid ? 5_000 : false,
    queryFn: async () => {
      const res = await fetch(
        `/${locale}/checkout/api?session_id=${encodeURIComponent(sessionId ?? "")}`,
      );
      if (!res.ok) throw new Error("Could not load checkout session");
      return sessionSchema.parse(await res.json());
    },
  });
}
