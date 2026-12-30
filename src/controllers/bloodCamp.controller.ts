import { Request, Response } from "express";
import BloodCampModel from "../models/BloodCampModel";
import HospitalModel from "../models/HospitalModel";
import DonorModel from "../models/DonorModel";
import { createAuditLog, createNotification } from "../services/auditAndNotify.service";

export async function createBloodCamp(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { title, description, location, city, startDate, endDate, targetDonors, status } = req.body;
        if (!title || !location || !city || !startDate || !endDate || !targetDonors) {
            return res.status(400).json({ success: false, message: "Missing required camp fields." });
        }

        const camp = await BloodCampModel.create({
            hospitalId: hospital._id,
            title,
            description: description || "",
            location,
            city,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            targetDonors: Number(targetDonors),
            status: status || "published",
        });

        await createAuditLog({
            hospitalId: hospital._id,
            actorUserId: userId,
            action: "CREATE_CAMP",
            entityType: "camp",
            entityId: camp._id.toString(),
            details: `Created blood camp "${title}" in ${city}.`,
        });

        return res.status(201).json({
            success: true,
            message: "Blood camp created successfully.",
            data: camp,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to create blood camp." });
    }
}

export async function getHospitalCamps(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const camps = await BloodCampModel.find({ hospitalId: hospital._id })
            .populate({
                path: "registrations.donorId",
                select: "donationCount medicalScreeningStatus",
                populate: { path: "userId", select: "fullName bloodGroup city" },
            })
            .sort({ startDate: -1 });

        return res.status(200).json({
            success: true,
            message: "Hospital camps fetched successfully.",
            data: camps,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to fetch camps." });
    }
}

export async function getPublicCamps(req: Request, res: Response) {
    try {
        const camps = await BloodCampModel.find({ status: "published" })
            .populate("hospitalId", "hospitalName city state emergencyContact isVerified")
            .sort({ startDate: 1 });

        return res.status(200).json({
            success: true,
            message: "Published blood camps fetched successfully.",
            data: camps,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to fetch blood camps." });
    }
}

export async function updateBloodCamp(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { id } = req.params;
        const camp = await BloodCampModel.findOne({ _id: id, hospitalId: hospital._id });
        if (!camp) {
            return res.status(404).json({ success: false, message: "Blood camp not found." });
        }

        const { title, description, location, city, startDate, endDate, targetDonors, status } = req.body;
        if (title !== undefined) camp.title = title;
        if (description !== undefined) camp.description = description;
        if (location !== undefined) camp.location = location;
        if (city !== undefined) camp.city = city;
        if (startDate !== undefined) camp.startDate = new Date(startDate);
        if (endDate !== undefined) camp.endDate = new Date(endDate);
        if (targetDonors !== undefined) camp.targetDonors = Number(targetDonors);
        if (status !== undefined) camp.status = status;

        await camp.save();

        await createAuditLog({
            hospitalId: hospital._id,
            actorUserId: userId,
            action: "UPDATE_CAMP",
            entityType: "camp",
            entityId: camp._id.toString(),
            details: `Updated blood camp "${camp.title}" (status: ${camp.status}).`,
        });

        return res.status(200).json({
            success: true,
            message: "Blood camp updated successfully.",
            data: camp,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to update blood camp." });
    }
}

export async function updateCampRegistrationStatus(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { id, regId } = req.params;
        const { status, unitsCollected } = req.body;

        const camp = await BloodCampModel.findOne({ _id: id, hospitalId: hospital._id });
        if (!camp) {
            return res.status(404).json({ success: false, message: "Blood camp not found." });
        }

        const reg = camp.registrations.find((r) => r._id?.toString() === regId);
        if (!reg) {
            return res.status(404).json({ success: false, message: "Registration not found." });
        }

        reg.status = status;
        if (typeof unitsCollected === "number") {
            reg.unitsCollected = Math.max(0, unitsCollected);
        }

        await camp.save();

        return res.status(200).json({
            success: true,
            message: "Camp attendance updated.",
            data: camp,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to update camp attendance." });
    }
}

export async function registerForCamp(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const donor = await DonorModel.findOne({ userId });
        if (!donor) {
            return res.status(404).json({ success: false, message: "Donor profile not found." });
        }

        const { id } = req.params;
        const camp = await BloodCampModel.findOne({ _id: id, status: "published" });
        if (!camp) {
            return res.status(404).json({ success: false, message: "Published camp not found." });
        }

        const exists = camp.registrations.some((r) => r.donorId.toString() === donor._id.toString());
        if (exists) {
            return res.status(409).json({ success: false, message: "Already registered for this camp." });
        }

        camp.registrations.push({
            donorId: donor._id as any,
            status: "registered",
            unitsCollected: 0,
        });
        await camp.save();

        await createNotification({
            hospitalId: camp.hospitalId,
            type: "camp",
            title: "New Camp Registration",
            message: `A donor registered for "${camp.title}".`,
            link: "/hospital/dashboard/camps",
        });

        return res.status(201).json({
            success: true,
            message: "Registered for blood camp successfully.",
            data: camp,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to register for blood camp." });
    }
}
