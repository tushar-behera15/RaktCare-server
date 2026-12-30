import mongoose, { Document, Schema } from "mongoose";

export interface IDonorInvitation extends Document {
    hospitalId: mongoose.Types.ObjectId;
    donorId: mongoose.Types.ObjectId;
    bloodGroup: string;
    message: string;
    preferredDate?: Date;
    status: "pending" | "accepted" | "declined" | "completed";
    appointmentId?: mongoose.Types.ObjectId | null;
}

const donorInvitationSchema = new Schema<IDonorInvitation>(
    {
        hospitalId: {
            type: Schema.Types.ObjectId,
            ref: "hospitals",
            required: true,
        },
        donorId: {
            type: Schema.Types.ObjectId,
            ref: "donors",
            required: true,
        },
        bloodGroup: {
            type: String,
            required: true,
        },
        message: {
            type: String,
            required: true,
            trim: true,
        },
        preferredDate: {
            type: Date,
        },
        status: {
            type: String,
            enum: ["pending", "accepted", "declined", "completed"],
            default: "pending",
        },
        appointmentId: {
            type: Schema.Types.ObjectId,
            ref: "appointments",
            default: null,
        },
    },
    { timestamps: true }
);

const DonorInvitationModel = mongoose.model<IDonorInvitation>(
    "donorinvitations",
    donorInvitationSchema
);

export default DonorInvitationModel;
