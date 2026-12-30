import { Request, Response } from "express";
import HospitalModel from "../models/HospitalModel";
import NotificationModel from "../models/NotificationModel";
import AuditLogModel from "../models/AuditLogModel";
import BloodStockModel from "../models/BloodStockModel";
import BloodTransferRequestModel from "../models/BloodTransferRequestModel";
import AppointmentModel from "../models/AppointmentModel";
import BloodCampModel from "../models/BloodCampModel";
import { createAuditLog } from "../services/auditAndNotify.service";

export async function getHospitalNotifications(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const notifications = await NotificationModel.find({ hospitalId: hospital._id })
            .sort({ createdAt: -1 })
            .limit(50);

        return res.status(200).json({
            success: true,
            message: "Notifications fetched successfully.",
            data: notifications,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to fetch notifications." });
    }
}

export async function markNotificationRead(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { id } = req.params;
        const updated = await NotificationModel.findOneAndUpdate(
            { _id: id, hospitalId: hospital._id },
            { $set: { isRead: true } },
            { new: true }
        );

        if (!updated) {
            return res.status(404).json({ success: false, message: "Notification not found." });
        }

        return res.status(200).json({ success: true, message: "Marked as read.", data: updated });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to update notification." });
    }
}

export async function markAllNotificationsRead(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        await NotificationModel.updateMany({ hospitalId: hospital._id, isRead: false }, { $set: { isRead: true } });

        return res.status(200).json({ success: true, message: "All notifications marked as read." });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to mark notifications as read." });
    }
}

export async function getHospitalAuditLogs(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const logs = await AuditLogModel.find({ hospitalId: hospital._id })
            .sort({ createdAt: -1 })
            .limit(40);

        return res.status(200).json({
            success: true,
            message: "Audit logs fetched successfully.",
            data: logs,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to fetch audit logs." });
    }
}

export async function getHospitalSettings(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        return res.status(200).json({
            success: true,
            message: "Hospital settings fetched successfully.",
            data: {
                hospital,
                settings: hospital.settings || {
                    lowStockThreshold: 5,
                    expiryAlertDays: 7,
                    emailNotifications: true,
                    transferAlerts: true,
                    appointmentReminders: true,
                },
            },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to fetch settings." });
    }
}

export async function updateHospitalSettings(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const {
            hospitalName,
            address,
            city,
            state,
            pincode,
            emergencyContact,
            openingTime,
            closingTime,
            settings,
        } = req.body;

        if (hospitalName) hospital.hospitalName = hospitalName;
        if (address) hospital.address = address;
        if (city) hospital.city = city;
        if (state) hospital.state = state;
        if (pincode) hospital.pincode = pincode;
        if (emergencyContact) hospital.emergencyContact = emergencyContact;
        if (openingTime) hospital.openingTime = openingTime;
        if (closingTime) hospital.closingTime = closingTime;
        if (settings) {
            hospital.settings = {
                lowStockThreshold: Number(settings.lowStockThreshold ?? 5),
                expiryAlertDays: Number(settings.expiryAlertDays ?? 7),
                emailNotifications: Boolean(settings.emailNotifications ?? true),
                transferAlerts: Boolean(settings.transferAlerts ?? true),
                appointmentReminders: Boolean(settings.appointmentReminders ?? true),
            };
        }

        await hospital.save();

        await createAuditLog({
            hospitalId: hospital._id,
            actorUserId: userId,
            action: "UPDATE_SETTINGS",
            entityType: "settings",
            entityId: hospital._id.toString(),
            details: "Updated hospital profile & alert settings.",
        });

        return res.status(200).json({
            success: true,
            message: "Hospital settings updated successfully.",
            data: hospital,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to update settings." });
    }
}

export async function getHospitalReportsSummary(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { from, to } = req.query;
        const dateFilter: Record<string, any> = {};
        if (from || to) {
            dateFilter.createdAt = {};
            if (from) dateFilter.createdAt.$gte = new Date(String(from));
            if (to) dateFilter.createdAt.$lte = new Date(String(to));
        }

        const [stocks, transfers, appointments, camps] = await Promise.all([
            BloodStockModel.find({ hospitalId: hospital._id }),
            BloodTransferRequestModel.find({
                $or: [
                    { requestingHospitalId: hospital._id },
                    { "offers.offeringHospitalId": hospital._id },
                ],
                ...dateFilter,
            }),
            AppointmentModel.find({ hospitalId: hospital._id, ...dateFilter }),
            BloodCampModel.find({ hospitalId: hospital._id, ...dateFilter }),
        ]);

        return res.status(200).json({
            success: true,
            message: "Reports summary fetched successfully.",
            data: {
                stocks,
                transfersCount: transfers.length,
                fulfilledTransfers: transfers.filter((t) => t.status === "fulfilled").length,
                appointmentsCount: appointments.length,
                completedDonations: appointments.filter((a) => a.status === "completed").length,
                campsCount: camps.length,
                campDonorsTotal: camps.reduce((acc, c) => acc + c.registrations.length, 0),
                transfers,
                appointments,
                camps,
            },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to generate reports summary." });
    }
}
