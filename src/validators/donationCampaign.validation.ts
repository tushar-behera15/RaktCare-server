import z from "zod";

export const createDonationCampaignSchema = z.object({
    title: z.string().min(3, "Title must be at least 3 characters"),
    bloodGroup: z.enum(["ALL", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]),
    targetDonors: z.number().min(1, "At least 1 donor is required"),
    urgency: z.enum(["low", "medium", "high", "critical"]).default("medium"),
    location: z.string().min(3, "Location is required"),
    scheduleDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid schedule date",
    }),
    description: z.string().optional(),
});
