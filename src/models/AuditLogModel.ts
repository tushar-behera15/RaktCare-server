import mongoose, { Document, Schema } from "mongoose";

export interface IAuditLog extends Document {
    hospitalId: mongoose.Types.ObjectId;
    actorUserId: mongoose.Types.ObjectId;
    action: string;
    entityType: "blood_stock" | "transfer_request" | "donation_campaign" | "appointment" | "camp" | "settings";
    entityId?: string;
    details: string;
}

const auditLogSchema = new Schema<IAuditLog>(
    {
        hospitalId: {
            type: Schema.Types.ObjectId,
            ref: "hospitals",
            required: true,
            index: true,
        },
        actorUserId: {
            type: Schema.Types.ObjectId,
            ref: "users",
            required: true,
        },
        action: {
            type: String,
            required: true,
            trim: true,
        },
        entityType: {
            type: String,
            enum: ["blood_stock", "transfer_request", "donation_campaign", "appointment", "camp", "settings"],
            required: true,
        },
        entityId: {
            type: String,
        },
        details: {
            type: String,
            required: true,
        },
    },
    { timestamps: true }
);

const AuditLogModel = mongoose.model<IAuditLog>("auditlogs", auditLogSchema);
export default AuditLogModel;
