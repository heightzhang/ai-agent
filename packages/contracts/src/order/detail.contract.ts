import { z } from 'zod'

export const OrderDetailResponseSchema = z.object({
  id: z.string(),
  status: z.enum(['pending', 'paid', 'shipped']),
  total: z.number().nonnegative(),
  currency: z.literal('CNY'),
})

export type OrderDetailResponse = z.infer<typeof OrderDetailResponseSchema>
