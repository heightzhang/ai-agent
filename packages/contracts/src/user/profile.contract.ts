import { z } from 'zod'

export const UserProfileResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
})

export type UserProfileResponse = z.infer<typeof UserProfileResponseSchema>
