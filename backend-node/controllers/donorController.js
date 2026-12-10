const userModel = require('../models/userModel');
const donorModel = require('../models/donorModel');
const notificationModel = require('../models/notificationModel');
const donationModel = require('../models/donationModel');
const bloodRequestModel = require('../models/bloodRequestModel');
const trackingModel = require('../models/trackingModel');
const { emitToUser, emitToRequest, emitToRole } = require('../config/socket');
const {
  AVAILABILITY_STATUSES,
  isValidBloodGroup,
  isValidCoordinates
} = require('../middleware/validators');

async function getMyProfile(req, res, next) {
  try {
    const donor = await donorModel.findByUserId(req.user.userId);
    if (!donor) {
      return res.status(404).json({ error: 'Donor profile not found. Please complete your profile.' });
    }
    return res.status(200).json({ donor });
  } catch (err) {
    return next(err);
  }
}

async function upsertProfile(req, res, next) {
  try {
    const {
      name,
      phone,
      bloodGroup,
      latitude,
      longitude,
      availabilityStatus = 'AVAILABLE',
      lastDonationDate = null
    } = req.body;
    if (!isValidBloodGroup(bloodGroup)) {
      return res.status(400).json({ error: 'Valid blood group is required' });
    }
    if (!isValidCoordinates(latitude, longitude)) {
      return res.status(400).json({ error: 'Valid latitude and longitude are required' });
    }
    const normalizedAvail = String(availabilityStatus).trim().toUpperCase();
    if (!AVAILABILITY_STATUSES.includes(normalizedAvail)) {
      return res.status(400).json({ error: 'Invalid availability status' });
    }

    let updatedUser = await userModel.findById(req.user.userId);
    if (name !== undefined || phone !== undefined) {
      const nextName = name !== undefined ? String(name).trim() : updatedUser.name;
      const nextPhone = phone !== undefined ? String(phone).trim() : updatedUser.phone;
      if (nextName.length < 2) {
        return res.status(400).json({ error: 'Name must be at least 2 characters' });
      }
      if (nextPhone.length < 7) {
        return res.status(400).json({ error: 'Valid phone number is required' });
      }
      updatedUser = await userModel.updateUserDetails(req.user.userId, {
        name: nextName,
        phone: nextPhone
      });
    }

    const donor = await donorModel.upsertDonorProfile({
      userId: req.user.userId,
      bloodGroup: bloodGroup.trim().toUpperCase(),
      latitude: Number(latitude),
      longitude: Number(longitude),
      availabilityStatus: normalizedAvail,
      lastDonationDate: lastDonationDate || null
    });
    return res.status(200).json({ message: 'Donor profile saved', donor, user: updatedUser });
  } catch (err) {
    return next(err);
  }
}

async function updateAvailability(req, res, next) {
  try {
    const normalizedAvail = String(req.body.availabilityStatus || '').trim().toUpperCase();
    if (!AVAILABILITY_STATUSES.includes(normalizedAvail)) {
      return res.status(400).json({ error: 'availabilityStatus must be AVAILABLE, UNAVAILABLE, or COOLDOWN' });
    }
    const existing = await donorModel.findByUserId(req.user.userId);
    if (!existing) {
      return res.status(404).json({ error: 'Donor profile not found' });
    }
    const donor = await donorModel.updateAvailability(req.user.userId, normalizedAvail);
    return res.status(200).json({ message: 'Availability updated', donor });
  } catch (err) {
    return next(err);
  }
}

async function getMyNotifications(req, res, next) {
  try {
    const donor = await donorModel.findByUserId(req.user.userId);
    if (!donor) {
      return res.status(200).json({ notifications: [] });
    }
    const notifications = await notificationModel.listByDonorId(donor.donor_id);
    return res.status(200).json({ notifications });
  } catch (err) {
    return next(err);
  }
}

async function respondToNotification(req, res, next) {
  try {
    const notificationId = Number(req.params.notificationId);
    const decision = String(req.body.decision || '').trim().toUpperCase();

    if (!['ACCEPTED', 'REJECTED'].includes(decision)) {
      return res.status(400).json({ error: 'decision must be ACCEPTED or REJECTED' });
    }

    const donor = await donorModel.findByUserId(req.user.userId);
    if (!donor) {
      return res.status(404).json({ error: 'Donor profile not found' });
    }

    const notification = await notificationModel.findById(notificationId);
    if (!notification || notification.donor_id !== donor.donor_id) {
      return res.status(404).json({ error: 'Notification not found for this donor' });
    }

    const updatedNotification = await notificationModel.updateStatus(notificationId, decision);

    let pendingDonation = null;
    const bloodRequest = await bloodRequestModel.findById(notification.request_id);

    if (decision === 'ACCEPTED') {
      // Do NOT mark donation COMPLETED automatically—requires clinical screening at the hospital
      pendingDonation = await donationModel.createPendingDonation({
        donorId: donor.donor_id,
        requestId: notification.request_id
      });
      await bloodRequestModel.updateStatus(notification.request_id, 'IN_PROGRESS');
      await bloodRequestModel.updateEscalationState(notification.request_id, {
        currentRadiusKm: bloodRequest?.current_radius_km || 5,
        escalationStage: bloodRequest?.escalation_stage || 1,
        escalationStatus: 'DONOR_RESPONDED',
        nextEscalationSeconds: null
      });
      await trackingModel.addEvent({
        requestId: notification.request_id,
        stage: bloodRequest?.escalation_stage || 1,
        radiusKm: bloodRequest?.current_radius_km || 5,
        eventType: 'DONOR_ACCEPTED',
        message: `Verified Donor #${donor.donor_id} (${donor.blood_group}) accepted request #${notification.request_id} for clinical coordination.`
      });
    } else {
      await trackingModel.addEvent({
        requestId: notification.request_id,
        stage: bloodRequest?.escalation_stage || 1,
        radiusKm: bloodRequest?.current_radius_km || 5,
        eventType: 'DONOR_DECLINED',
        message: `Donor #${donor.donor_id} declined request #${notification.request_id}.`
      });
    }

    if (bloodRequest) {
      const events = await trackingModel.listByRequestId(notification.request_id);
      const updatedReq = await bloodRequestModel.findById(notification.request_id);
      const responsePayload = {
        requestId: notification.request_id,
        donorId: donor.donor_id,
        decision,
        request: updatedReq,
        events,
        message:
          decision === 'ACCEPTED'
            ? `Donor #${donor.donor_id} (${donor.blood_group}) accepted blood request #${notification.request_id}!`
            : `Donor #${donor.donor_id} declined blood request #${notification.request_id}.`
      };
      emitToUser(bloodRequest.patient_id, 'request:donor_responded', responsePayload);
      emitToRequest(notification.request_id, 'request:tracking_updated', { request: updatedReq, events });
      emitToRole('HOSPITAL', 'request:donor_responded', responsePayload);
    }

    return res.status(200).json({
      message: decision === 'ACCEPTED'
        ? 'Request accepted. Please report to the hospital for clinical screening and compatibility verification.'
        : 'Request declined.',
      notification: updatedNotification,
      donation: pendingDonation
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyDonations(req, res, next) {
  try {
    const donor = await donorModel.findByUserId(req.user.userId);
    if (!donor) {
      return res.status(200).json({ donor: null, donations: [] });
    }
    const donations = await donationModel.listByDonorId(donor.donor_id);
    return res.status(200).json({ donor, donations });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getMyProfile,
  upsertProfile,
  updateAvailability,
  getMyNotifications,
  respondToNotification,
  getMyDonations
};
