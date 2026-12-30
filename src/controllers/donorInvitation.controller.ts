import { Request, Response } from "express";
import DonorModel from "../models/DonorModel";
import HospitalModel from "../models/HospitalModel";
import DonorInvitationModel from "../models/DonorInvitationModel";
import AppointmentModel from "../models/AppointmentModel";

function maskName(fullName?: string): string {
    if (!fullName) return "Verified Donor";
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) {
        return `${parts[0].charAt(0).toUpperCase()}***`;
    }
    return `${parts[0]} ${parts[1].charAt(0).toUpperCase()}.`;
}

export async function findEligibleDonors(req: Request, res: Response) {
    try {
        const { bloodGroup, location, availableOnly, eligibleOnly } = req.query;

        const donors = await DonorModel.find({
            consentToInvitations: { $ne: false },
            ...(availableOnly === "true" ? { isAvailableForDonation: true } : {}),
        }).populate({
            path: "userId",
            select: "fullName bloodGroup city state",
        });

        const now = new Date();
        const locationTerm = typeof location === "string" ? location.trim().toLowerCase() : "";

        const results = donors
            .map((donor) => {
                const user = donor.userId as any;
                if (!user) return null;

                if (bloodGroup && bloodGroup !== "ALL" && user.bloodGroup !== bloodGroup) {
                    return null;
                }

                if (locationTerm) {
                    const matchesLoc =
                        user.city?.toLowerCase().includes(locationTerm) ||
                        user.state?.toLowerCase().includes(locationTerm);
                    if (!matchesLoc) return null;
                }

                let cooldownCleared = true;
                if (donor.lastDonationDate) {
                    const nextEligible = new Date(donor.lastDonationDate);
                    nextEligible.setDate(nextEligible.getDate() + 90);
                    if (now < nextEligible) cooldownCleared = false;
                }

                const preliminaryEligible =
                    cooldownCleared &&
                    (donor.weight ?? 0) >= 45 &&
                    (donor.hemoglobin ?? 0) >= 10 &&
                    (donor.diseases?.length ?? 0) === 0;

                if (eligibleOnly === "true" && !preliminaryEligible) {
                    return null;
                }

                return {
                    _id: donor._id,
                    displayName: maskName(user.fullName),
                    bloodGroup: user.bloodGroup || "Unknown",
                    city: user.city || "Not specified",
                    state: user.state || "",
                    isAvailableForDonation: donor.isAvailableForDonation,
                    preliminaryEligible,
                    medicalScreeningStatus: donor.medicalScreeningStatus || "pending",
                    donationCount: donor.donationCount ?? 0,
                    lastDonationDate: donor.lastDonationDate || null,
                };
            })
            .filter(Boolean);

        return res.status(200).json({
            success: true,
            message: "Consented donors fetched successfully.",
            count: results.length,
            data: results,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch eligible donors.",
        });
    }
}

export async function sendDonorInvitation(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { donorId, message, preferredDate } = req.body;

        const donor = await DonorModel.findById(donorId).populate("userId", "bloodGroup");
        if (!donor || donor.consentToInvitations === false) {
            return res.status(404).json({
                success: false,
                message: "Donor not found or has not consented to receive invitations.",
            });
        }

        const existing = await DonorInvitationModel.findOne({
            hospitalId: hospital._id,
            donorId: donor._id,
            status: "pending",
        });
        if (existing) {
            return res.status(409).json({
                success: false,
                message: "A pending invitation has already been sent to this donor.",
            });
        }

        const donorUser = donor.userId as any;
        const invitation = await DonorInvitationModel.create({
            hospitalId: hospital._id,
            donorId: donor._id,
            bloodGroup: donorUser?.bloodGroup || "Unknown",
            message,
            ...(preferredDate ? { preferredDate: new Date(preferredDate) } : {}),
        });

        return res.status(201).json({
            success: true,
            message: "Donation invitation sent securely without exposing donor contact info.",
            data: invitation,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to send donor invitation.",
        });
    }
}

export async function getHospitalInvitations(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const hospital = await HospitalModel.findOne({ userId });
        if (!hospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const invitations = await DonorInvitationModel.find({ hospitalId: hospital._id })
            .populate({
                path: "donorId",
                select: "bloodGroup donationCount medicalScreeningStatus",
                populate: { path: "userId", select: "fullName bloodGroup city" },
            })
            .sort({ createdAt: -1 });

        const sanitized = invitations.map((inv) => {
            const d = inv.donorId as any;
            return {
                _id: inv._id,
                bloodGroup: inv.bloodGroup,
                message: inv.message,
                preferredDate: inv.preferredDate,
                status: inv.status,
                createdAt: (inv as any).createdAt,
                donorDisplayName: maskName(d?.userId?.fullName),
                donorCity: d?.userId?.city || "",
            };
        });

        return res.status(200).json({
            success: true,
            message: "Sent invitations fetched successfully.",
            data: sanitized,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch sent invitations.",
        });
    }
}

export async function getMyInvitations(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const donor = await DonorModel.findOne({ userId });
        if (!donor) {
            return res.status(404).json({ success: false, message: "Donor profile not found." });
        }

        const invitations = await DonorInvitationModel.find({ donorId: donor._id })
            .populate("hospitalId", "hospitalName address city state emergencyContact isVerified")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            message: "Donor invitations fetched successfully.",
            data: invitations,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch invitations.",
        });
    }
}

export async function respondToInvitation(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const donor = await DonorModel.findOne({ userId });
        if (!donor) {
            return res.status(404).json({ success: false, message: "Donor profile not found." });
        }

        const { id } = req.params;
        const { action, appointmentDate } = req.body;

        const invitation = await DonorInvitationModel.findOne({ _id: id, donorId: donor._id });
        if (!invitation) {
            return res.status(404).json({ success: false, message: "Invitation not found." });
        }

        if (invitation.status !== "pending") {
            return res.status(400).json({
                success: false,
                message: `Invitation has already been ${invitation.status}.`,
            });
        }

        if (action === "decline") {
            invitation.status = "declined";
            await invitation.save();
            return res.status(200).json({
                success: true,
                message: "Invitation declined.",
                data: invitation,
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

        const pendingAppointment = await AppointmentModel.findOne({
            donorId: donor._id,
            status: "pending",
        });
        if (pendingAppointment) {
            return res.status(409).json({
                success: false,
                message: "You already have a pending donation appointment.",
            });
        }

        const targetDate = appointmentDate
            ? new Date(appointmentDate)
            : invitation.preferredDate && new Date(invitation.preferredDate) > new Date()
            ? new Date(invitation.preferredDate)
            : new Date(Date.now() + 24 * 60 * 60 * 1000);

        if (targetDate <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Appointment date must be in the future.",
            });
        }

        const appointment = await AppointmentModel.create({
            donorId: donor._id,
            hospitalId: invitation.hospitalId,
            appointmentDate: targetDate,
            remarks: "Accepted hospital donation invitation (medical screening required on arrival)",
            status: "pending",
        });

        invitation.status = "accepted";
        invitation.appointmentId = appointment._id as any;
        await invitation.save();

        return res.status(200).json({
            success: true,
            message: "Invitation accepted and donation appointment booked.",
            data: { invitation, appointment },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to respond to invitation.",
        });
    }
}
