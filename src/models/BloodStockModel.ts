import mongoose, { Document } from "mongoose";

export interface IBloodBatch {
    _id?: mongoose.Types.ObjectId;
    batchNumber: string;
    units: number;
    expiryDate: Date;
    status: "available" | "reserved" | "expired" | "quarantined";
}

export interface IBloodStock extends Document {
    hospitalId: mongoose.Types.ObjectId;
    bloodGroup: "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";
    component: "Whole Blood" | "PRBC" | "FFP" | "Platelets" | "Cryoprecipitate";
    availableUnits: number;
    reservedUnits: number;
    expiredUnits: number;
    quarantinedUnits: number;
    totalUnits: number;
    lowStockThreshold: number;
    batches: IBloodBatch[];
    lastUpdated: Date;
}

const bloodStockSchema = new mongoose.Schema<IBloodStock>(
    {
        hospitalId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "hospitals",
            required: true,
        },

        bloodGroup: {
            type: String,
            required: true,
            enum: [
                "A+",
                "A-",
                "B+",
                "B-",
                "AB+",
                "AB-",
                "O+",
                "O-",
            ],
        },

        component: {
            type: String,
            enum: ["Whole Blood", "PRBC", "FFP", "Platelets", "Cryoprecipitate"],
            default: "Whole Blood",
        },

        availableUnits: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
        },

        reservedUnits: {
            type: Number,
            default: 0,
            min: 0,
        },

        totalUnits: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
        },

        expiredUnits: {
            type: Number,
            default: 0,
            min: 0,
        },

        quarantinedUnits: {
            type: Number,
            default: 0,
            min: 0,
        },

        lowStockThreshold: {
            type: Number,
            default: 5,
            min: 0,
        },

        batches: {
            type: [
                {
                    batchNumber: { type: String, required: true, trim: true },
                    units: { type: Number, required: true, min: 0 },
                    expiryDate: { type: Date, required: true },
                    status: {
                        type: String,
                        enum: ["available", "reserved", "expired", "quarantined"],
                        default: "available",
                    },
                },
            ],
            default: [],
        },

        lastUpdated: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
    }
);

bloodStockSchema.index(
    { hospitalId: 1, bloodGroup: 1, component: 1 },
    { unique: true }
);

const BloodStockModel = mongoose.model<IBloodStock>(
    "bloodstocks",
    bloodStockSchema
);

export default BloodStockModel;