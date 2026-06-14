import { defineCollection, z } from "astro:content";

const docs = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    order: z.number().default(99),
    source: z.string().optional(), // set when pulled from the compiler repo
  }),
});

export const collections = { docs };
