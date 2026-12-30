import { Request, Response } from "express";
import DonationCampaignModel from "../models/DonationCampaignModel";
import DonorModel from "../models/DonorModel";
import HospitalModel from "../models/HospitalModel";
import AppointmentModel from "../models/AppointmentModel";

export async function createDonationCampaign(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { title, bloodGroup, targetDonors, urgency, location, scheduleDate, description } = req.body;

        const campaign = await DonationCampaignModel.create({
            hospitalId: hospital._id,
            title,
            bloodGroup,
            targetDonors,
            urgency,
            location,
            scheduleDate: new Date(scheduleDate),
            description: description || "",
        });

        return res.status(201).json({
            success: true,
            message: "Donation recruitment request published successfully.",
            data: campaign,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to create donation recruitment request.",
        });
    }
}

export async function getDonationCampaigns(req: Request, res: Response) {
    try {
        const { bloodGroup, status, hospitalId } = req.query;
        const filter: Record<string, any> = {};

        if (bloodGroup && bloodGroup !== "ALL") {
            filter.bloodGroup = { $in: [bloodGroup, "ALL"] };
        }
        if (status && status !== "ALL") {
            filter.status = status;
        }
        if (hospitalId) {
            filter.hospitalId = hospitalId;
        }

        const campaigns = await DonationCampaignModel.find(filter)
            .populate("hospitalId", "hospitalName city state address emergencyContact isVerified")
            .sort({ scheduleDate: 1 });

        return res.status(200).json({
            success: true,
            message: "Donation requests fetched successfully.",
            count: campaigns.length,
            data: campaigns,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch donation requests.",
        });
    }
}

export async function registerForDonationCampaign(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const donor = await DonorModel.findOne({ userId });
        if (!donor) {
            return res.status(404).json({ success: false, message: "Donor profile not found." });
        }

        const { id } = req.params;
        const campaign = await DonationCampaignModel.findById(id);
        if (!campaign || campaign.status !== "open") {
            return res.status(404).json({ success: false, message: "Open donation campaign not found." });
        }

        const alreadyRegistered = campaign.registeredDonors.some(
            (d) => d.toString() === donor._id.toString()
        );
        if (alreadyRegistered) {
            return res.status(409).json({
                success: false,
                message: "You are already registered for this donation drive.",
            });
        }

        if (donor.lastDonationDate) {
            const nextEligible = new Date(donor.lastDonationDate);
            nextEligible.setDate(nextEligible.getDate() + 90);
            if (new Date() < nextEligible) {
                return res.status(400).json({
                    success: false,
                    message: `You are eligible to donate again after ${nextEligible.toDateString()}.`,
                });
            }
        }

        const pendingApp = await AppointmentModel.findOne({
            donorId: donor._id,
            status: "pending",
        });
        if (pendingApp) {
            return res.status(409).json({
                success: false,
                message: "You already have a pending donation appointment.",
            });
        }

        const appointmentDate =
            new Date(campaign.scheduleDate) > new Date()
                ? new Date(campaign.scheduleDate)
                : new Date(Date.now() + 24 * 60 * 60 * 1000);

        const appointment = await AppointmentModel.create({
            donorId: donor._id,
            hospitalId: campaign.hospitalId,
            appointmentDate,
            remarks: `Campaign registration: ${campaign.title}`,
            status: "pending",
        });

        campaign.registeredDonors.push(donor._id as any);
        await campaign.save();

        return res.status(201).json({
            success: true,
            message: "Registered for donation drive and appointment scheduled.",
            data: { campaign, appointment },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to register for donation drive.",
        });
    }
}

export async function updateDonationCampaign(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { id } = req.params;
        const campaign = await DonationCampaignModel.findOne({ _id: id, hospitalId: hospital._id });
        if (!campaign) {
            return res.status(404).json({ success: false, message: "Donation request not found." });
        }

        const { title, bloodGroup, targetDonors, urgency, location, scheduleDate, description, status } = req.body;
        if (title !== undefined) campaign.title = title;
        if (bloodGroup !== undefined) campaign.bloodGroup = bloodGroup;
        if (targetDonors !== undefined) campaign.targetDonors = Number(targetDonors);
        if (urgency !== undefined) campaign.urgency = urgency;
        if (location !== undefined) campaign.location = location;
        if (scheduleDate !== undefined) campaign.scheduleDate = new Date(scheduleDate);
        if (description !== undefined) campaign.description = description;
        if (status !== undefined) campaign.status = status;

        await campaign.save();

        return res.status(200).json({
            success: true,
            message: "Donation request updated successfully.",
            data: campaign,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to update donation request.",
        });
    }
}
