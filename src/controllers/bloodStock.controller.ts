import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import BloodStockModel from "../models/BloodStockModel";
import HospitalModel from "../models/HospitalModel";

export async function addBloodStock(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;

        const hospital = await HospitalModel.findOne({ userId });

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "Hospital profile not found.",
            });
        }

        const {
            bloodGroup,
            component = "Whole Blood",
            availableUnits,
            reservedUnits,
        } = req.body;

        const existingStock = await BloodStockModel.findOne({
            hospitalId: hospital._id,
            bloodGroup,
            component,
        });

        if (existingStock) {
            return res.status(409).json({
                success: false,
                message: `${bloodGroup} (${component}) stock already exists.`,
            });
        }

        const bloodStock = await BloodStockModel.create({
            hospitalId: hospital._id,
            bloodGroup,
            component,
            availableUnits,
            reservedUnits,
            totalUnits: availableUnits + reservedUnits,
            lastUpdated: new Date(),
        });

        return res.status(201).json({
            success: true,
            message: "Blood stock added successfully.",
            data: bloodStock,
        });

    } catch (err) {
        console.error(err);

        return res.status(500).json({
            success: false,
            message: "Failed to add blood stock.",
            error: err,
        });
    }
}

export async function updateBloodStock(req: Request, res: Response) {
    try {
        const { id } = req.params;

        const {
            availableUnits,
            reservedUnits,
        } = req.body;

        const totalUnits = availableUnits + reservedUnits;

        const updatedBloodStock =
            await BloodStockModel.findByIdAndUpdate(
                id,
                {
                    availableUnits,
                    reservedUnits,
                    totalUnits,
                    lastUpdated: new Date(),
                },
                {
                    new: true,
                    runValidators: true,
                }
            );

        if (!updatedBloodStock) {
            return res.status(404).json({
                success: false,
                message: "Blood stock not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Blood stock updated successfully",
            data: updatedBloodStock,
        });

    } catch (err) {
        console.error(err);

        return res.status(500).json({
            success: false,
            message: "Failed to update blood stock",
        });
    }
}

export async function getHospitalBloodStock(req: Request, res: Response) {
    try {
        const userId = (req as any).user.userId;

        const hospital = await HospitalModel.findOne({ userId });

        if (!hospital) {
            return res.status(404).json({
                success: false,
                message: "Hospital profile not found.",
            });
        }
        const hospitalStock = await BloodStockModel.find({ hospitalId: hospital._id });
        if (!hospitalStock) {
            throw new Error("Blood stock not found");
        }
        res.status(200).json({
            success: true,
            message: "Blood stock found successfully",
            data: hospitalStock,
        });
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            success: false,
            message: "Failed to get blood stock",
            error: err,
        });
    }
}

export async function getBloodStockByGroup(req: Request, res: Response) {
    try {
        const { bloodGroup } = req.params;

        const bloodStock = await BloodStockModel.find({
            bloodGroup: bloodGroup as any,
        }).populate("hospitalId");

        if (bloodStock.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No blood stock found for this blood group.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Blood stock retrieved successfully.",
            data: bloodStock,
        });
    } catch (err) {
        console.error(err);

        return res.status(500).json({
            success: false,
            message: "Failed to get blood stock.",
        });
    }
}

export async function getNetworkBloodStock(req: Request, res: Response) {
    try {
        const { bloodGroup, component, location, minUnits, availableOnly } = req.query;

        let currentHospitalId: string | null = null;
        const token = req.cookies?.refreshToken;
        if (token && process.env.JWT_SECRET) {
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET) as { userId: string; role?: string };
                if (decoded.role === "hospital") {
                    const hosp = await HospitalModel.findOne({ userId: decoded.userId });
                    if (hosp) currentHospitalId = hosp._id.toString();
                }
            } catch {
                // Public/unauthenticated fallback
            }
        }

        const filter: Record<string, any> = {};
        if (bloodGroup && bloodGroup !== "ALL") filter.bloodGroup = bloodGroup;
        if (component && component !== "ALL") filter.component = component;
        if (availableOnly === "true") filter.availableUnits = { $gt: 0 };
        if (minUnits && !isNaN(Number(minUnits)) && Number(minUnits) > 0) {
            filter.availableUnits = { $gte: Number(minUnits) };
        }
        if (currentHospitalId) {
            filter.hospitalId = { $ne: currentHospitalId };
        }

        const stocks = await BloodStockModel.find(filter)
            .populate("hospitalId")
            .sort({ lastUpdated: -1 });

        const locationTerm = typeof location === "string" ? location.trim().toLowerCase() : "";
        const filtered = locationTerm
            ? stocks.filter((item) => {
                  const hosp = item.hospitalId as any;
                  return (
                      hosp?.city?.toLowerCase().includes(locationTerm) ||
                      hosp?.state?.toLowerCase().includes(locationTerm) ||
                      hosp?.address?.toLowerCase().includes(locationTerm) ||
                      hosp?.pincode?.toLowerCase().includes(locationTerm)
                  );
              })
            : stocks;

        return res.status(200).json({
            success: true,
            message: "Network blood stock retrieved successfully.",
            count: filtered.length,
            data: filtered,
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve network blood stock.",
        });
    }
}