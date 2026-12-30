import mongoose, { Document, Schema } from "mongoose";

export interface INotification extends Document {
    hospitalId: mongoose.Types.ObjectId;
    type:
        | "transfer_request"
        | "transfer_update"
        | "invitation_response"
        | "appointment"
        | "low_stock"
        | "expiry"
        | "camp";
    title: string;
    message: string;
    link?: string;
    isRead: boolean;
}

const notificationSchema = new Schema<INotification>(
    {
        hospitalId: {
            type: Schema.Types.ObjectId,
            ref: "hospitals",
            required: true,
            index: true,
        },
        type: {
            type: String,
            enum: [
                "transfer_request",
                "transfer_update",
                "invitation_response",
                "appointment",
                "low_stock",
                "expiry",
                "camp",
            ],
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        message: {
            type: String,
            required: true,
            trim: true,
        },
        link: {
            type: String,
            default: "/hospital/dashboard",
        },
        isRead: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

const NotificationModel = mongoose.model<INotification>("notifications", notificationSchema);
export default NotificationModel;
