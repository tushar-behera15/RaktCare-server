import { Request, Response } from "express";
import BloodTransferRequestModel from "../models/BloodTransferRequestModel";
import BloodStockModel from "../models/BloodStockModel";
import HospitalModel from "../models/HospitalModel";
import { createAuditLog, createNotification } from "../services/auditAndNotify.service";

export async function createTransferRequest(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const requestingHospital = await HospitalModel.findOne({ userId });
        if (!requestingHospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { targetHospitalId, bloodGroup, component, unitsRequired, urgency, reason, requiredDate } = req.body;

        if (targetHospitalId && targetHospitalId === requestingHospital._id.toString()) {
            return res.status(400).json({
                success: false,
                message: "Cannot request a blood transfer from your own hospital.",
            });
        }

        const duplicate = await BloodTransferRequestModel.findOne({
            requestingHospitalId: requestingHospital._id,
            targetHospitalId: targetHospitalId || null,
            bloodGroup,
            component,
            status: { $in: ["open", "partially_fulfilled"] },
        });

        if (duplicate) {
            return res.status(409).json({
                success: false,
                message: `An active transfer request for ${bloodGroup} (${component}) already exists.`,
            });
        }

        const created = await BloodTransferRequestModel.create({
            requestingHospitalId: requestingHospital._id,
            targetHospitalId: targetHospitalId || null,
            bloodGroup,
            component,
            unitsRequired,
            urgency,
            reason,
            requiredDate: new Date(requiredDate),
        });

        await createAuditLog({
            hospitalId: requestingHospital._id,
            actorUserId: userId,
            action: "CREATE_TRANSFER_REQUEST",
            entityType: "transfer_request",
            entityId: created._id.toString(),
            details: `Requested ${unitsRequired} unit(s) of ${bloodGroup} (${component}).`,
        });

        if (targetHospitalId) {
            await createNotification({
                hospitalId: targetHospitalId,
                type: "transfer_request",
                title: "Incoming Blood Transfer Request",
                message: `${requestingHospital.hospitalName} requested ${unitsRequired} unit(s) of ${bloodGroup} (${component}).`,
                link: "/hospital/dashboard/blood-transfers",
            });
        }

        return res.status(201).json({
            success: true,
            message: "Hospital blood transfer request created successfully.",
            data: created,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to create blood transfer request.",
        });
    }
}

export async function getTransferRequests(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const currentHospital = await HospitalModel.findOne({ userId });
        if (!currentHospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { scope, bloodGroup, urgency, status } = req.query;
        const filter: Record<string, any> = {};

        if (scope === "mine") {
            filter.requestingHospitalId = currentHospital._id;
        } else if (scope === "incoming") {
            filter.requestingHospitalId = { $ne: currentHospital._id };
            filter.$or = [{ targetHospitalId: null }, { targetHospitalId: currentHospital._id }];
        }

        if (bloodGroup && bloodGroup !== "ALL") filter.bloodGroup = bloodGroup;
        if (urgency && urgency !== "ALL") filter.urgency = urgency;
        if (status && status !== "ALL") filter.status = status;

        const requests = await BloodTransferRequestModel.find(filter)
            .populate("requestingHospitalId", "hospitalName city state emergencyContact isVerified")
            .populate("targetHospitalId", "hospitalName city state emergencyContact isVerified")
            .populate("offers.offeringHospitalId", "hospitalName city state emergencyContact")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            message: "Blood transfer requests fetched successfully.",
            count: requests.length,
            data: requests,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch blood transfer requests.",
        });
    }
}

export async function offerBloodForTransfer(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const offeringHospital = await HospitalModel.findOne({ userId });
        if (!offeringHospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { id } = req.params;
        const { unitsOffered, remarks } = req.body;

        const transferReq = await BloodTransferRequestModel.findById(id);
        if (!transferReq) {
            return res.status(404).json({ success: false, message: "Transfer request not found." });
        }

        if (transferReq.requestingHospitalId.toString() === offeringHospital._id.toString()) {
            return res.status(400).json({
                success: false,
                message: "Cannot offer blood to your own hospital's request.",
            });
        }

        if (transferReq.status === "fulfilled" || transferReq.status === "cancelled") {
            return res.status(400).json({
                success: false,
                message: "This transfer request is no longer open.",
            });
        }

        const remainingUnits = transferReq.unitsRequired - transferReq.unitsFulfilled;
        if (unitsOffered > remainingUnits) {
            return res.status(400).json({
                success: false,
                message: `Cannot offer ${unitsOffered} units; only ${remainingUnits} units remain.`,
            });
        }

        const availableStock = await BloodStockModel.findOne({
            hospitalId: offeringHospital._id,
            bloodGroup: transferReq.bloodGroup,
            component: transferReq.component,
        });

        if (!availableStock || availableStock.availableUnits < unitsOffered) {
            return res.status(400).json({
                success: false,
                message: `Insufficient ${transferReq.bloodGroup} (${transferReq.component}) stock in your inventory.`,
            });
        }

        transferReq.offers.push({
            offeringHospitalId: offeringHospital._id as any,
            unitsOffered,
            status: "pending",
            remarks: remarks || "",
        });

        await transferReq.save();

        await createNotification({
            hospitalId: transferReq.requestingHospitalId,
            type: "transfer_update",
            title: "New Blood Offer Received",
            message: `${offeringHospital.hospitalName} offered ${unitsOffered} unit(s) of ${transferReq.bloodGroup} (${transferReq.component}).`,
            link: "/hospital/dashboard/blood-requests",
        });

        return res.status(200).json({
            success: true,
            message: "Blood transfer offer submitted successfully.",
            data: transferReq,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit blood offer.",
        });
    }
}

export async function completeTransferOffer(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const currentHospital = await HospitalModel.findOne({ userId });
        if (!currentHospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { id, offerId } = req.params;
        const transferReq = await BloodTransferRequestModel.findById(id);
        if (!transferReq) {
            return res.status(404).json({ success: false, message: "Transfer request not found." });
        }

        if (transferReq.requestingHospitalId.toString() !== currentHospital._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "Only the requesting hospital can verify and complete a transfer.",
            });
        }

        const offer = transferReq.offers.find((o) => o._id?.toString() === offerId);
        if (!offer) {
            return res.status(404).json({ success: false, message: "Offer not found." });
        }

        if (offer.status === "completed") {
            return res.status(400).json({ success: false, message: "Offer already completed." });
        }

        const remaining = transferReq.unitsRequired - transferReq.unitsFulfilled;
        if (offer.unitsOffered > remaining) {
            return res.status(400).json({
                success: false,
                message: "Completing this offer would over-allocate the request.",
            });
        }

        const senderStockQuery: Record<string, any> = {
            hospitalId: offer.offeringHospitalId,
            bloodGroup: transferReq.bloodGroup,
            component: transferReq.component,
        };
        const senderStockInc: Record<string, number> = {
            totalUnits: -offer.unitsOffered,
        };

        if (offer.status === "approved") {
            senderStockQuery.reservedUnits = { $gte: offer.unitsOffered };
            senderStockInc.reservedUnits = -offer.unitsOffered;
        } else {
            senderStockQuery.availableUnits = { $gte: offer.unitsOffered };
            senderStockInc.availableUnits = -offer.unitsOffered;
        }

        const senderStock = await BloodStockModel.findOneAndUpdate(
            senderStockQuery,
            {
                $inc: senderStockInc,
                $set: { lastUpdated: new Date() },
            },
            { new: true }
        );

        if (!senderStock) {
            return res.status(400).json({
                success: false,
                message: "Offering hospital no longer has sufficient available units.",
            });
        }

        await BloodStockModel.findOneAndUpdate(
            {
                hospitalId: transferReq.requestingHospitalId,
                bloodGroup: transferReq.bloodGroup,
                component: transferReq.component,
            },
            {
                $inc: {
                    availableUnits: offer.unitsOffered,
                    totalUnits: offer.unitsOffered,
                },
                $set: { lastUpdated: new Date() },
            },
            { new: true, upsert: true, runValidators: true }
        );

        offer.status = "completed";
        offer.completedAt = new Date();
        transferReq.unitsFulfilled += offer.unitsOffered;
        transferReq.status =
            transferReq.unitsFulfilled >= transferReq.unitsRequired ? "fulfilled" : "partially_fulfilled";

        await transferReq.save();

        await createNotification({
            hospitalId: offer.offeringHospitalId,
            type: "transfer_update",
            title: "Blood Transfer Completed",
            message: `${currentHospital.hospitalName} verified receipt of ${offer.unitsOffered} unit(s) of ${transferReq.bloodGroup} (${transferReq.component}).`,
            link: "/hospital/dashboard/blood-transfers",
        });

        await createAuditLog({
            hospitalId: currentHospital._id,
            actorUserId: userId,
            action: "COMPLETE_TRANSFER",
            entityType: "transfer_request",
            entityId: transferReq._id.toString(),
            details: `Completed transfer of ${offer.unitsOffered} unit(s) of ${transferReq.bloodGroup} (${transferReq.component}).`,
        });

        return res.status(200).json({
            success: true,
            message: "Blood transfer verified and inventory updated.",
            data: transferReq,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to complete blood transfer.",
        });
    }
}

export async function updateTransferRequest(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const currentHospital = await HospitalModel.findOne({ userId });
        if (!currentHospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { id } = req.params;
        const transferReq = await BloodTransferRequestModel.findOne({
            _id: id,
            requestingHospitalId: currentHospital._id,
        });
        if (!transferReq) {
            return res.status(404).json({ success: false, message: "Transfer request not found." });
        }

        if (transferReq.status === "fulfilled" || transferReq.status === "cancelled") {
            return res.status(400).json({
                success: false,
                message: `Cannot edit a ${transferReq.status} transfer request.`,
            });
        }

        const { unitsRequired, urgency, reason, requiredDate } = req.body;
        if (unitsRequired !== undefined) {
            if (Number(unitsRequired) < transferReq.unitsFulfilled) {
                return res.status(400).json({
                    success: false,
                    message: "Required units cannot be less than already fulfilled units.",
                });
            }
            transferReq.unitsRequired = Number(unitsRequired);
        }
        if (urgency) transferReq.urgency = urgency;
        if (reason) transferReq.reason = reason;
        if (requiredDate) transferReq.requiredDate = new Date(requiredDate);

        await transferReq.save();

        return res.status(200).json({
            success: true,
            message: "Transfer request updated.",
            data: transferReq,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to update transfer request." });
    }
}

export async function cancelTransferRequest(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const currentHospital = await HospitalModel.findOne({ userId });
        if (!currentHospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { id } = req.params;
        const transferReq = await BloodTransferRequestModel.findOne({
            _id: id,
            requestingHospitalId: currentHospital._id,
        });
        if (!transferReq) {
            return res.status(404).json({ success: false, message: "Transfer request not found." });
        }

        if (transferReq.status === "fulfilled") {
            return res.status(400).json({ success: false, message: "Cannot cancel a fulfilled request." });
        }

        // Release any reserved stock from approved offers
        for (const offer of transferReq.offers) {
            if (offer.status === "approved") {
                await BloodStockModel.findOneAndUpdate(
                    {
                        hospitalId: offer.offeringHospitalId,
                        bloodGroup: transferReq.bloodGroup,
                        component: transferReq.component,
                        reservedUnits: { $gte: offer.unitsOffered },
                    },
                    {
                        $inc: {
                            reservedUnits: -offer.unitsOffered,
                            availableUnits: offer.unitsOffered,
                        },
                        $set: { lastUpdated: new Date() },
                    }
                );
                offer.status = "rejected";
            } else if (offer.status === "pending") {
                offer.status = "rejected";
            }
        }

        transferReq.status = "cancelled";
        await transferReq.save();

        await createAuditLog({
            hospitalId: currentHospital._id,
            actorUserId: userId,
            action: "CANCEL_TRANSFER_REQUEST",
            entityType: "transfer_request",
            entityId: transferReq._id.toString(),
            details: `Cancelled transfer request for ${transferReq.bloodGroup} (${transferReq.component}) and released reserved units.`,
        });

        return res.status(200).json({
            success: true,
            message: "Transfer request cancelled and reserved stock released.",
            data: transferReq,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to cancel transfer request." });
    }
}

export async function updateOfferStatus(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;
        const currentHospital = await HospitalModel.findOne({ userId });
        if (!currentHospital) {
            return res.status(404).json({ success: false, message: "Hospital profile not found." });
        }

        const { id, offerId } = req.params;
        const { status } = req.body as { status: "approved" | "rejected" };

        const transferReq = await BloodTransferRequestModel.findById(id);
        if (!transferReq) {
            return res.status(404).json({ success: false, message: "Transfer request not found." });
        }

        const offer = transferReq.offers.find((o) => o._id?.toString() === offerId);
        if (!offer) {
            return res.status(404).json({ success: false, message: "Offer not found." });
        }

        const isRequesting = transferReq.requestingHospitalId.toString() === currentHospital._id.toString();
        const isOffering = offer.offeringHospitalId.toString() === currentHospital._id.toString();
        if (!isRequesting && !isOffering) {
            return res.status(403).json({ success: false, message: "Not authorized for this offer." });
        }

        if (status === "approved" && offer.status === "pending") {
            const reserved = await BloodStockModel.findOneAndUpdate(
                {
                    hospitalId: offer.offeringHospitalId,
                    bloodGroup: transferReq.bloodGroup,
                    component: transferReq.component,
                    availableUnits: { $gte: offer.unitsOffered },
                },
                {
                    $inc: {
                        availableUnits: -offer.unitsOffered,
                        reservedUnits: offer.unitsOffered,
                    },
                    $set: { lastUpdated: new Date() },
                },
                { new: true }
            );
            if (!reserved) {
                return res.status(400).json({
                    success: false,
                    message: "Insufficient available units to reserve for this transfer.",
                });
            }
            offer.status = "approved";
        } else if (status === "rejected") {
            if (offer.status === "approved") {
                await BloodStockModel.findOneAndUpdate(
                    {
                        hospitalId: offer.offeringHospitalId,
                        bloodGroup: transferReq.bloodGroup,
                        component: transferReq.component,
                        reservedUnits: { $gte: offer.unitsOffered },
                    },
                    {
                        $inc: {
                            reservedUnits: -offer.unitsOffered,
                            availableUnits: offer.unitsOffered,
                        },
                        $set: { lastUpdated: new Date() },
                    }
                );
            }
            offer.status = "rejected";
        }

        await transferReq.save();

        await createNotification({
            hospitalId: isRequesting ? offer.offeringHospitalId : transferReq.requestingHospitalId,
            type: "transfer_update",
            title: `Transfer Offer ${status === "approved" ? "Approved" : "Rejected"}`,
            message: `${currentHospital.hospitalName} marked offer for ${offer.unitsOffered} unit(s) of ${transferReq.bloodGroup} as ${status}.`,
            link: "/hospital/dashboard/blood-transfers",
        });

        return res.status(200).json({
            success: true,
            message: `Offer ${status} successfully.`,
            data: transferReq,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: "Failed to update offer status." });
    }
}
