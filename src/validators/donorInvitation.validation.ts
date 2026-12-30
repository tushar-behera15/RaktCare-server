import z from "zod";

export const sendDonorInvitationSchema = z.object({
    donorId: z.string().min(1, "Donor ID is required"),
    message: z.string().min(5, "Invitation message must be at least 5 characters"),
    preferredDate: z
        .string()
        .refine((val) => !val || !isNaN(Date.parse(val)), {
            message: "Invalid preferred date",
        })
        .optional(),
});

export const respondInvitationSchema = z.object({
    action: z.enum(["accept", "decline"]),
    appointmentDate: z
        .string()
        .refine((val) => !val || !isNaN(Date.parse(val)), {
            message: "Invalid appointment date",
        })
        .optional(),
});
