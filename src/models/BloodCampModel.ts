import mongoose, { Document, Schema } from "mongoose";

export interface ICampRegistration {
    _id?: mongoose.Types.ObjectId;
    donorId: mongoose.Types.ObjectId;
    status: "registered" | "attended" | "donated" | "absent";
    unitsCollected: number;
    registeredAt?: Date;
}

export interface IBloodCamp extends Document {
    hospitalId: mongoose.Types.ObjectId;
    title: string;
    description: string;
    location: string;
    city: string;
    startDate: Date;
    endDate: Date;
    targetDonors: number;
    status: "draft" | "published" | "completed" | "cancelled";
    registrations: ICampRegistration[];
}

const bloodCampSchema = new Schema<IBloodCamp>(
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
        description: {
            type: String,
            trim: true,
            default: "",
        },
        location: {
            type: String,
            required: true,
            trim: true,
        },
        city: {
            type: String,
            required: true,
            trim: true,
        },
        startDate: {
            type: Date,
            required: true,
        },
        endDate: {
            type: Date,
            required: true,
        },
        targetDonors: {
            type: Number,
            required: true,
            min: 1,
        },
        status: {
            type: String,
            enum: ["draft", "published", "completed", "cancelled"],
            default: "published",
        },
        registrations: [
            {
                donorId: {
                    type: Schema.Types.ObjectId,
                    ref: "donors",
                    required: true,
                },
                status: {
                    type: String,
                    enum: ["registered", "attended", "donated", "absent"],
                    default: "registered",
                },
                unitsCollected: {
                    type: Number,
                    default: 0,
                    min: 0,
                },
                registeredAt: {
                    type: Date,
                    default: Date.now,
                },
            },
        ],
    },
    { timestamps: true }
);

const BloodCampModel = mongoose.model<IBloodCamp>("bloodcamps", bloodCampSchema);
export default BloodCampModel;
