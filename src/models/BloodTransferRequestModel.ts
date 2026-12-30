import mongoose, { Document, Schema } from "mongoose";

export interface IBloodTransferOffer {
    _id?: mongoose.Types.ObjectId;
    offeringHospitalId: mongoose.Types.ObjectId;
    unitsOffered: number;
    status: "pending" | "approved" | "completed" | "rejected";
    remarks?: string;
    createdAt?: Date;
    completedAt?: Date;
}

export interface IBloodTransferRequest extends Document {
    requestingHospitalId: mongoose.Types.ObjectId;
    targetHospitalId?: mongoose.Types.ObjectId | null;
    bloodGroup: "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";
    component: "Whole Blood" | "PRBC" | "FFP" | "Platelets" | "Cryoprecipitate";
    unitsRequired: number;
    unitsFulfilled: number;
    urgency: "low" | "medium" | "high" | "critical";
    reason: string;
    requiredDate: Date;
    status: "open" | "partially_fulfilled" | "fulfilled" | "cancelled";
    offers: IBloodTransferOffer[];
}

const bloodTransferOfferSchema = new Schema<IBloodTransferOffer>(
    {
        offeringHospitalId: {
            type: Schema.Types.ObjectId,
            ref: "hospitals",
            required: true,
        },
        unitsOffered: {
            type: Number,
            required: true,
            min: 1,
        },
        status: {
            type: String,
            enum: ["pending", "approved", "completed", "rejected"],
            default: "pending",
        },
        remarks: {
            type: String,
            trim: true,
            default: "",
        },
        completedAt: {
            type: Date,
        },
    },
    { timestamps: true }
);

const bloodTransferRequestSchema = new Schema<IBloodTransferRequest>(
    {
        requestingHospitalId: {
            type: Schema.Types.ObjectId,
            ref: "hospitals",
            required: true,
        },
        targetHospitalId: {
            type: Schema.Types.ObjectId,
            ref: "hospitals",
            default: null,
        },
        bloodGroup: {
            type: String,
            required: true,
            enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
        },
        component: {
            type: String,
            enum: ["Whole Blood", "PRBC", "FFP", "Platelets", "Cryoprecipitate"],
            default: "Whole Blood",
        },
        unitsRequired: {
            type: Number,
            required: true,
            min: 1,
        },
        unitsFulfilled: {
            type: Number,
            default: 0,
            min: 0,
        },
        urgency: {
            type: String,
            enum: ["low", "medium", "high", "critical"],
            default: "medium",
        },
        reason: {
            type: String,
            required: true,
            trim: true,
        },
        requiredDate: {
            type: Date,
            required: true,
        },
        status: {
            type: String,
            enum: ["open", "partially_fulfilled", "fulfilled", "cancelled"],
            default: "open",
        },
        offers: {
            type: [bloodTransferOfferSchema],
            default: [],
        },
    },
    { timestamps: true }
);

const BloodTransferRequestModel = mongoose.model<IBloodTransferRequest>(
    "bloodtransferrequests",
    bloodTransferRequestSchema
);

export default BloodTransferRequestModel;
