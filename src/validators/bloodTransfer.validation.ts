import z from "zod";

export const createTransferRequestSchema = z.object({
    targetHospitalId: z.string().optional().nullable(),
    bloodGroup: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]),
    component: z
        .enum(["Whole Blood", "PRBC", "FFP", "Platelets", "Cryoprecipitate"])
        .default("Whole Blood"),
    unitsRequired: z.number().min(1, "At least 1 unit is required"),
    urgency: z.enum(["low", "medium", "high", "critical"]).default("medium"),
    reason: z.string().min(3, "Reason must be at least 3 characters"),
    requiredDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid date format",
    }),
});

export const offerBloodSchema = z.object({
    unitsOffered: z.number().min(1, "Must offer at least 1 unit"),
    remarks: z.string().optional(),
});
