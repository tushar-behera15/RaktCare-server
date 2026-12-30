import NotificationModel, { INotification } from "../models/NotificationModel";
import AuditLogModel, { IAuditLog } from "../models/AuditLogModel";

export async function createNotification(params: {
    hospitalId: any;
    type: INotification["type"];
    title: string;
    message: string;
    link?: string;
}) {
    try {
        await NotificationModel.create({
            hospitalId: params.hospitalId,
            type: params.type,
            title: params.title,
            message: params.message,
            link: params.link || "/hospital/dashboard",
        });
    } catch (err) {
        console.warn("Notification write skipped:", err);
    }
}

export async function createAuditLog(params: {
    hospitalId: any;
    actorUserId: any;
    action: string;
    entityType: IAuditLog["entityType"];
    entityId?: string;
    details: string;
}) {
    try {
        await AuditLogModel.create({
            hospitalId: params.hospitalId,
            actorUserId: params.actorUserId,
            action: params.action,
            entityType: params.entityType,
            entityId: params.entityId,
            details: params.details,
        });
    } catch (err) {
        console.warn("Audit log write skipped:", err);
    }
}
