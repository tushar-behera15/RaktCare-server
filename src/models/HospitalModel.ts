import mongoose, { Document, Schema } from "mongoose";

export interface IHospital extends Document {
    userId: mongoose.Types.ObjectId;
    hospitalName: string;
    registrationNumber: string;
    licenseNumber: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    emergencyContact: string;
    openingTime: string;
    closingTime: string;
    isVerified: boolean;
    settings?: {
        lowStockThreshold: number;
        expiryAlertDays: number;
        emailNotifications: boolean;
        transferAlerts: boolean;
        appointmentReminders: boolean;
    };
}

const hospitalSchema = new Schema<IHospital>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "users",
            required: true,
            unique: true,
        },

        hospitalName: {
            type: String,
            required: true,
            trim: true,
        },

        registrationNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },

        licenseNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },

        address: {
            type: String,
            required: true,
            trim: true,
        },

        city: {
            type: String,
            required: true,
            trim: true,
        },

        state: {
            type: String,
            required: true,
            trim: true,
        },

        pincode: {
            type: String,
            required: true,
        },

        emergencyContact: {
            type: String,
            required: true,
        },

        openingTime: {
            type: String,
            required: true,
        },

        closingTime: {
            type: String,
            required: true,
        },

        isVerified: {
            type: Boolean,
            default: false,
        },

        settings: {
            lowStockThreshold: { type: Number, default: 5, min: 1 },
            expiryAlertDays: { type: Number, default: 7, min: 1 },
            emailNotifications: { type: Boolean, default: true },
            transferAlerts: { type: Boolean, default: true },
            appointmentReminders: { type: Boolean, default: true },
        },
    },
    {
        timestamps: true,
    }
);

const HospitalModel = mongoose.model<IHospital>(
    "hospitals",
    hospitalSchema
);

export default HospitalModel;