const hospitalModel = require('../models/hospitalModel');
const donationModel = require('../models/donationModel');
const donorModel = require('../models/donorModel');
const bloodRequestModel = require('../models/bloodRequestModel');
const trackingModel = require('../models/trackingModel');
const roadNetworkModel = require('../models/roadNetworkModel');
const { emitToUser, emitToRequest } = require('../config/socket');
const { isValidCoordinates } = require('../middleware/validators');

async function listHospitals(req, res, next) {
  try {
    const hospitals = await hospitalModel.listHospitals();
    return res.status(200).json({ hospitals });
  } catch (err) {
    return next(err);
  }
}

async function getRoadNetwork(req, res, next) {
  try {
    const network = await roadNetworkModel.getRoadNetwork();
    return res.status(200).json(network);
  } catch (err) {
    return next(err);
  }
}

async function createHospital(req, res, next) {
  try {
    const { hospitalName, address, latitude, longitude, contactNumber } = req.body;
    if (!hospitalName || !address || !contactNumber || !isValidCoordinates(latitude, longitude)) {
      return res.status(400).json({
        error: 'hospitalName, address, contactNumber, latitude, and longitude are required'
      });
    }
    const hospital = await hospitalModel.createHospital({
      hospitalName: String(hospitalName).trim(),
      address: String(address).trim(),
      latitude: Number(latitude),
      longitude: Number(longitude),
      contactNumber: String(contactNumber).trim()
    });
    return res.status(201).json({ message: 'Hospital added', hospital });
  } catch (err) {
    return next(err);
  }
}

async function listHospitalDonations(req, res, next) {
  try {
    let hospitalId = null;
    if (req.user.role === 'HOSPITAL') {
      const hospital = await hospitalModel.findByUserId(req.user.userId);
      hospitalId = hospital ? hospital.hospital_id : null;
    }
    const donations = await donationModel.listAllDonations({ hospitalId });
    return res.status(200).json({ donations });
  } catch (err) {
    return next(err);
  }
}

async function verifyAndUpdateDonation(req, res, next) {
  try {
    const donationId = Number(req.params.donationId);
    const status = String(req.body.donationStatus || '').trim().toUpperCase();
    const allowed = ['COMPLETED', 'DEFERRED', 'CANCELLED'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'donationStatus must be COMPLETED, DEFERRED, or CANCELLED' });
    }

    const updated = await donationModel.updateDonationStatus(donationId, status);
    if (!updated) {
      return res.status(404).json({ error: 'Donation record not found' });
    }

    const [bloodRequest, donor] = await Promise.all([
      bloodRequestModel.findById(updated.request_id),
      donorModel.findByDonorId(updated.donor_id)
    ]);

    if (bloodRequest) {
      await trackingModel.addEvent({
        requestId: bloodRequest.request_id,
        stage: bloodRequest.escalation_stage || 1,
        radiusKm: bloodRequest.current_radius_km || 5,
        eventType: `DONATION_${status}`,
        message: `Donation #${updated.donation_id} for request #${bloodRequest.request_id} marked ${status} by clinical staff.`
      });
      const events = await trackingModel.listByRequestId(bloodRequest.request_id);
      emitToRequest(bloodRequest.request_id, 'request:tracking_updated', { request: bloodRequest, events });
      emitToUser(bloodRequest.patient_id, 'request:tracking_updated', { request: bloodRequest, events });
    }

    if (donor) {
      emitToUser(donor.user_id, 'donor:donation_updated', {
        donationId: updated.donation_id,
        donationStatus: updated.donation_status,
        message: `Donation #${updated.donation_id} status updated to ${updated.donation_status}.`
      });
    }

    return res.status(200).json({
      message: status === 'COMPLETED'
        ? 'Donation clinically confirmed and donor cooldown updated.'
        : `Donation marked as ${status}.`,
      donation: updated
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listHospitals,
  getRoadNetwork,
  createHospital,
  listHospitalDonations,
  verifyAndUpdateDonation
};
