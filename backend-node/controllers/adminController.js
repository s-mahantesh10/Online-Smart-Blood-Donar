const db = require('../config/db');
const userModel = require('../models/userModel');
const donorModel = require('../models/donorModel');
const donationModel = require('../models/donationModel');
const { emitToUser } = require('../config/socket');

async function getStats(req, res, next) {
  try {
    const [userCounts, donorCounts, requestCounts, donationCounts] = await Promise.all([
      db.query('SELECT role, COUNT(*) AS count FROM users GROUP BY role'),
      db.query('SELECT verification_status, COUNT(*) AS count FROM donors GROUP BY verification_status'),
      db.query('SELECT request_status, COUNT(*) AS count FROM blood_requests GROUP BY request_status'),
      db.query('SELECT donation_status, COUNT(*) AS count FROM donations GROUP BY donation_status')
    ]);

    return res.status(200).json({
      stats: {
        usersByRole: userCounts,
        donorsByVerification: donorCounts,
        requestsByStatus: requestCounts,
        donationsByStatus: donationCounts
      }
    });
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const users = await userModel.listAllUsers();
    return res.status(200).json({ users });
  } catch (err) {
    return next(err);
  }
}

async function listDonors(req, res, next) {
  try {
    const donors = await donorModel.listAllDonors();
    return res.status(200).json({ donors });
  } catch (err) {
    return next(err);
  }
}

async function verifyDonor(req, res, next) {
  try {
    const donorId = Number(req.params.donorId);
    const verificationStatus = String(req.body.verificationStatus || '').trim().toUpperCase();
    if (!['PENDING', 'VERIFIED', 'REJECTED'].includes(verificationStatus)) {
      return res.status(400).json({ error: 'verificationStatus must be PENDING, VERIFIED, or REJECTED' });
    }
    const donor = await donorModel.updateVerificationStatus(donorId, verificationStatus);
    if (!donor) {
      return res.status(404).json({ error: 'Donor not found' });
    }
    emitToUser(donor.user_id, 'donor:verification_updated', {
      donorId: donor.donor_id,
      verificationStatus: donor.verification_status,
      message: `Your donor verification status is now ${donor.verification_status}.`
    });
    return res.status(200).json({ message: 'Donor verification updated', donor });
  } catch (err) {
    return next(err);
  }
}

async function listDonations(req, res, next) {
  try {
    const donations = await donationModel.listAllDonations();
    return res.status(200).json({ donations });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getStats,
  listUsers,
  listDonors,
  verifyDonor,
  listDonations
};
