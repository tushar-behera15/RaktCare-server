import mongoose, { Document, Schema } from "mongoose";

export interface IDonationCampaign extends Document {
    hospitalId: mongoose.Types.ObjectId;
    title: string;
    bloodGroup: "ALL" | "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";
    targetDonors: number;
    registeredDonors: mongoose.Types.ObjectId[];
    urgency: "low" | "medium" | "high" | "critical";
    location: string;
    scheduleDate: Date;
    description: string;
    status: "open" | "closed" | "completed";
}

const donationCampaignSchema = new Schema<IDonationCampaign>(
    {
        hospitalId: {
            type: Schema.Types.ObjectId,
            ref: "hospitals",
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        bloodGroup: {
            type: String,
            required: true,
            enum: ["ALL", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
        },
        targetDonors: {
            type: Number,
            required: true,
            min: 1,
        },
        registeredDonors: [
            {
                type: Schema.Types.ObjectId,
                ref: "donors",
            },
        ],
        urgency: {
            type: String,
            enum: ["low", "medium", "high", "critical"],
            default: "medium",
        },
        location: {
            type: String,
            required: true,
            trim: true,
        },
        scheduleDate: {
            type: Date,
            required: true,
        },
        description: {
            type: String,
            trim: true,
            default: "",
        },
        status: {
            type: String,
            enum: ["open", "closed", "completed"],
            default: "open",
        },
    },
    { timestamps: true }
);

const DonationCampaignModel = mongoose.model<IDonationCampaign>(
    "donationcampaigns",
    donationCampaignSchema
);

export default DonationCampaignModel;
