import { z } from "zod"

export const feedbackSchema = z.object({
  category: z.enum(["bug", "feature", "improvement", "ui-ux", "performance", "other"], {
    required_error: "Please select a feedback category",
  }),
  message: z
    .string()
    .min(1, "Feedback message is required")
    .min(10, "Message must be at least 10 characters")
    .max(2000, "Message must be less than 2000 characters"),
  userEmail: z.string().email("Please enter a valid email address").optional(),
  userName: z.string().optional(),
  imageUrls: z.array(z.string().min(1)).optional(),
})

export type FeedbackFormData = z.infer<typeof feedbackSchema>
