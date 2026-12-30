import { Router } from "express";
import { createDonorProfile, getAllDonors, getDonorById, updateDonorProfile } from "../controllers/donor.controller";
import { authorizeRoles, isAuthenticated, validate } from "../middlewares/auth.middleware";
import { donorProfileSchema } from "../validators/donor.validation";
import { appointmentSchema } from "../validators/appointment.validation";
import { createAppointment, getMyAppointments } from "../controllers/appointment.controller";
import { getMyInvitations, respondToInvitation } from "../controllers/donorInvitation.controller";
import { respondInvitationSchema } from "../validators/donorInvitation.validation";
import { registerForDonationCampaign } from "../controllers/donationCampaign.controller";
import { registerForCamp } from "../controllers/bloodCamp.controller";

const donorRouter = Router();

// Appointment, Invitation & Campaign Routes (must be before "/:id")
donorRouter.post("/appointment/create", isAuthenticated, authorizeRoles("donor"), validate(appointmentSchema), createAppointment);
donorRouter.get("/appointments", isAuthenticated, authorizeRoles("donor"), getMyAppointments);
donorRouter.get("/invitations", isAuthenticated, authorizeRoles("donor"), getMyInvitations);
donorRouter.patch("/invitations/:id/respond", isAuthenticated, authorizeRoles("donor"), validate(respondInvitationSchema), respondToInvitation);
donorRouter.post("/donation-campaigns/:id/register", isAuthenticated, authorizeRoles("donor"), registerForDonationCampaign);
donorRouter.post("/camps/:id/register", isAuthenticated, authorizeRoles("donor"), registerForCamp);

// Donor routes
donorRouter.post("/create-profile", validate(donorProfileSchema), createDonorProfile);
donorRouter.put("/update-profile", isAuthenticated, validate(donorProfileSchema), updateDonorProfile);
donorRouter.get("/", getAllDonors);
donorRouter.get("/:id", getDonorById);

export default donorRouter;
