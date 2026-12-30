import { Router } from "express";
import { createHospitalProfile, getAllHospitals, getHospitalById, updateHospitalProfile } from "../controllers/hospital.controller";
import { authorizeRoles, isAuthenticated, validate } from "../middlewares/auth.middleware";
import { hospitalProfileSchema } from "../validators/hospital.validation";
import { recipientSchema } from "../validators/recipient.validation";
import { confirmDonation, createRecipient, deleteRecipientById, findMatchingDonors, getAllRecipient, getRecipientById, updateRecipientById } from "../controllers/recipient.controller";
import { bloodStockSchema } from "../validators/bloodStock.validation";
import { addBloodStock, getBloodStockByGroup, getHospitalBloodStock, getNetworkBloodStock, updateBloodStock } from "../controllers/bloodStock.controller";
import { getAllAppointments, getAppointmentById, updateAppointmentStatus } from "../controllers/appointment.controller";
import { updateAppointmentStatusSchema } from "../validators/appointment.validation";
import { completeTransferOffer, createTransferRequest, getTransferRequests, offerBloodForTransfer, cancelTransferRequest, updateOfferStatus, updateTransferRequest } from "../controllers/bloodTransfer.controller";
import { createTransferRequestSchema, offerBloodSchema } from "../validators/bloodTransfer.validation";
import { createDonationCampaign, getDonationCampaigns, updateDonationCampaign } from "../controllers/donationCampaign.controller";
import { createDonationCampaignSchema } from "../validators/donationCampaign.validation";
import { findEligibleDonors, getHospitalInvitations, sendDonorInvitation } from "../controllers/donorInvitation.controller";
import { sendDonorInvitationSchema } from "../validators/donorInvitation.validation";
import { createBloodCamp, getHospitalCamps, getPublicCamps, updateBloodCamp, updateCampRegistrationStatus } from "../controllers/bloodCamp.controller";
import { getHospitalAuditLogs, getHospitalNotifications, getHospitalReportsSummary, getHospitalSettings, markAllNotificationsRead, markNotificationRead, updateHospitalSettings } from "../controllers/hospitalOps.controller";


const hospitalRouter = Router();

// Blood stock routes
hospitalRouter.post("/bloodstock/create", isAuthenticated, authorizeRoles("hospital"), validate(bloodStockSchema), addBloodStock);
hospitalRouter.put("/bloodstock/update/:id", isAuthenticated, authorizeRoles("hospital"), validate(bloodStockSchema), updateBloodStock);
hospitalRouter.get("/bloodstock/all", isAuthenticated, authorizeRoles("hospital"), getHospitalBloodStock);
hospitalRouter.get("/bloodstock/network", getNetworkBloodStock);
hospitalRouter.get("/bloodstock/group/:bloodGroup", getBloodStockByGroup);

// Hospital-to-Hospital Blood Transfer Request routes
hospitalRouter.post("/transfer-requests", isAuthenticated, authorizeRoles("hospital"), validate(createTransferRequestSchema), createTransferRequest);
hospitalRouter.get("/transfer-requests", isAuthenticated, authorizeRoles("hospital"), getTransferRequests);
hospitalRouter.patch("/transfer-requests/:id", isAuthenticated, authorizeRoles("hospital"), updateTransferRequest);
hospitalRouter.patch("/transfer-requests/:id/cancel", isAuthenticated, authorizeRoles("hospital"), cancelTransferRequest);
hospitalRouter.post("/transfer-requests/:id/offer", isAuthenticated, authorizeRoles("hospital"), validate(offerBloodSchema), offerBloodForTransfer);
hospitalRouter.patch("/transfer-requests/:id/offers/:offerId/status", isAuthenticated, authorizeRoles("hospital"), updateOfferStatus);
hospitalRouter.patch("/transfer-requests/:id/offers/:offerId/complete", isAuthenticated, authorizeRoles("hospital"), completeTransferOffer);

// Hospital Donor Recruitment / Donation Campaign routes
hospitalRouter.post("/donation-campaigns", isAuthenticated, authorizeRoles("hospital"), validate(createDonationCampaignSchema), createDonationCampaign);
hospitalRouter.get("/donation-campaigns", getDonationCampaigns);
hospitalRouter.patch("/donation-campaigns/:id", isAuthenticated, authorizeRoles("hospital"), updateDonationCampaign);

// Blood Camp Management routes
hospitalRouter.post("/camps", isAuthenticated, authorizeRoles("hospital"), createBloodCamp);
hospitalRouter.get("/camps", isAuthenticated, authorizeRoles("hospital"), getHospitalCamps);
hospitalRouter.get("/camps/public", getPublicCamps);
hospitalRouter.patch("/camps/:id", isAuthenticated, authorizeRoles("hospital"), updateBloodCamp);
hospitalRouter.patch("/camps/:id/registrations/:regId", isAuthenticated, authorizeRoles("hospital"), updateCampRegistrationStatus);

// Notifications, Audit Logs, Settings & Reports routes
hospitalRouter.get("/notifications", isAuthenticated, authorizeRoles("hospital"), getHospitalNotifications);
hospitalRouter.patch("/notifications/read-all", isAuthenticated, authorizeRoles("hospital"), markAllNotificationsRead);
hospitalRouter.patch("/notifications/:id/read", isAuthenticated, authorizeRoles("hospital"), markNotificationRead);
hospitalRouter.get("/audit-logs", isAuthenticated, authorizeRoles("hospital"), getHospitalAuditLogs);
hospitalRouter.get("/settings/me", isAuthenticated, authorizeRoles("hospital"), getHospitalSettings);
hospitalRouter.put("/settings/me", isAuthenticated, authorizeRoles("hospital"), updateHospitalSettings);
hospitalRouter.get("/reports/summary", isAuthenticated, authorizeRoles("hospital"), getHospitalReportsSummary);

// Privacy-safe Find Donors & Invitations routes (Hospital role only)
hospitalRouter.get("/donors/find", isAuthenticated, authorizeRoles("hospital"), findEligibleDonors);
hospitalRouter.post("/donors/invite", isAuthenticated, authorizeRoles("hospital"), validate(sendDonorInvitationSchema), sendDonorInvitation);
hospitalRouter.get("/donors/invitations", isAuthenticated, authorizeRoles("hospital"), getHospitalInvitations);

// Appointement routes
hospitalRouter.get("/appointments/all", isAuthenticated, getAllAppointments);
hospitalRouter.get("/appointment/:id", isAuthenticated, getAppointmentById);
hospitalRouter.patch("/appointment/status/:id", isAuthenticated, authorizeRoles("hospital"), validate(updateAppointmentStatusSchema), updateAppointmentStatus);

// Recipient routes
hospitalRouter.post("/recipient/create", validate(recipientSchema), createRecipient);
hospitalRouter.get("/recipient/all", getAllRecipient);
hospitalRouter.get("/recipient/:id", getRecipientById);
hospitalRouter.delete("/recipient/delete/:id", deleteRecipientById);
hospitalRouter.put("/recipient/update/:id", updateRecipientById);
hospitalRouter.get("/recipient/:id/find-donors", findMatchingDonors);
hospitalRouter.post("/recipient/confirm-donation", confirmDonation);

// Hospital profile routes (keep "/:id" last among GET routes)
hospitalRouter.post("/create-profile", validate(hospitalProfileSchema), createHospitalProfile);
hospitalRouter.put("/update-profile/:id", validate(hospitalProfileSchema), updateHospitalProfile);
hospitalRouter.get("/", getAllHospitals);
hospitalRouter.get("/:id", getHospitalById);

export default hospitalRouter;