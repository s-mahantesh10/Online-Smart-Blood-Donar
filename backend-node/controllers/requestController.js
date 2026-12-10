const bloodRequestModel = require('../models/bloodRequestModel');
const hospitalModel = require('../models/hospitalModel');
const notificationModel = require('../models/notificationModel');
const roadNetworkModel = require('../models/roadNetworkModel');
const trackingModel = require('../models/trackingModel');
const { calculateRouteWithDsa } = require('../services/dsaClientService');
const escalationService = require('../services/escalationService');
const { isValidBloodGroup, isValidCoordinates, URGENCY_LEVELS } = require('../middleware/validators');

function formatLocalMysqlDatetime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

async function createBloodRequest(req, res, next) {
  try {
    const {
      hospitalId,
      customHospitalName,
      customHospitalAddress,
      customLatitude,
      customLongitude,
      requiredBloodGroup,
      unitsRequired = 1,
      urgencyLevel = 'MEDIUM',
      requiredBy = null,
      autoEscalate = true,
      waitSecondsPerStage
    } = req.body;

    if (!isValidBloodGroup(requiredBloodGroup)) {
      return res.status(400).json({ error: 'Valid requiredBloodGroup is required' });
    }
    const units = Number(unitsRequired);
    if (!Number.isInteger(units) || units < 1 || units > 20) {
      return res.status(400).json({ error: 'unitsRequired must be an integer between 1 and 20' });
    }
    const normalizedUrgency = String(urgencyLevel).trim().toUpperCase();
    if (!URGENCY_LEVELS.includes(normalizedUrgency)) {
      return res.status(400).json({ error: 'urgencyLevel must be LOW, MEDIUM, HIGH, or CRITICAL' });
    }

    let resolvedHospitalId = null;
    let customName = null;
    let customAddr = null;
    let customLat = null;
    let customLng = null;

    if (hospitalId && Number.isInteger(Number(hospitalId))) {
      const hospital = await hospitalModel.findById(Number(hospitalId));
      if (!hospital) {
        return res.status(404).json({ error: 'Selected hospital not found' });
      }
      resolvedHospitalId = hospital.hospital_id;
    } else if (customHospitalName && isValidCoordinates(customLatitude, customLongitude)) {
      customName = String(customHospitalName).trim();
      customAddr = customHospitalAddress ? String(customHospitalAddress).trim() : 'Custom Hospital Location';
      customLat = Number(customLatitude);
      customLng = Number(customLongitude);
    } else {
      return res.status(400).json({
        error: 'Select a registered hospital or provide customHospitalName, customLatitude, and customLongitude'
      });
    }

    let formattedRequiredBy = null;
    if (requiredBy) {
      const parsed = new Date(requiredBy);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ error: 'Invalid requiredBy date/time' });
      }
      if (parsed.getTime() <= Date.now()) {
        return res.status(400).json({ error: 'Required date/time must be in the future' });
      }
      formattedRequiredBy = formatLocalMysqlDatetime(parsed);
    }

    const radii = escalationService.getConfiguredRadii();
    const waitSec =
      Number.isInteger(Number(waitSecondsPerStage)) && Number(waitSecondsPerStage) >= 5
        ? Number(waitSecondsPerStage)
        : escalationService.getDefaultWaitSeconds();

    const createdRequest = await bloodRequestModel.createBloodRequest({
      patientId: req.user.userId,
      hospitalId: resolvedHospitalId,
      customHospitalName: customName,
      customHospitalAddress: customAddr,
      customLatitude: customLat,
      customLongitude: customLng,
      requiredBloodGroup: requiredBloodGroup.trim().toUpperCase(),
      unitsRequired: units,
      urgencyLevel: normalizedUrgency,
      requiredBy: formattedRequiredBy,
      autoEscalate: Boolean(autoEscalate),
      initialRadiusKm: radii[0],
      waitSecondsPerStage: waitSec
    });

    const { dsaResult, notified, events } = await escalationService.triggerInitialMatchAndSchedule(createdRequest);

    return res.status(201).json({
      message: 'Emergency blood request submitted and Stage 1 (5 km) matching initiated',
      request: createdRequest,
      matching: dsaResult,
      notifiedCount: notified.length,
      trackingEvents: events
    });
  } catch (err) {
    return next(err);
  }
}

async function getRequests(req, res, next) {
  try {
    const filters = {};
    if (req.user.role === 'PATIENT') {
      filters.patientId = req.user.userId;
    } else if (req.user.role === 'HOSPITAL') {
      const hospital = await hospitalModel.findByUserId(req.user.userId);
      if (hospital) {
        filters.hospitalId = hospital.hospital_id;
      }
    }
    const requests = await bloodRequestModel.listRequests(filters);
    return res.status(200).json({ requests });
  } catch (err) {
    return next(err);
  }
}

async function getRequestById(req, res, next) {
  try {
    const requestId = Number(req.params.id);
    const bloodRequest = await bloodRequestModel.findById(requestId);
    if (!bloodRequest) {
      return res.status(404).json({ error: 'Blood request not found' });
    }
    if (req.user.role === 'PATIENT' && bloodRequest.patient_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied for this request' });
    }

    const [notifications, trackingEvents] = await Promise.all([
      notificationModel.listByRequestId(requestId),
      trackingModel.listByRequestId(requestId)
    ]);
    return res.status(200).json({ request: bloodRequest, notifications, trackingEvents });
  } catch (err) {
    return next(err);
  }
}

async function getRequestMatches(req, res, next) {
  try {
    const requestId = Number(req.params.id);
    const bloodRequest = await bloodRequestModel.findById(requestId);
    if (!bloodRequest) {
      return res.status(404).json({ error: 'Blood request not found' });
    }
    if (req.user.role === 'PATIENT' && bloodRequest.patient_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied for this request' });
    }

    const maxResults = Number(req.query.limit || 15);
    const radiusOverride = req.query.radiusKm ? Number(req.query.radiusKm) : null;
    const radiusToUse = radiusOverride || (bloodRequest.escalation_stage >= 4 ? null : bloodRequest.current_radius_km);

    const [{ dsaResult }, notifications, trackingEvents] = await Promise.all([
      escalationService.runDsaForRadius(bloodRequest, radiusToUse, [], maxResults),
      notificationModel.listByRequestId(requestId),
      trackingModel.listByRequestId(requestId)
    ]);

    return res.status(200).json({
      request: bloodRequest,
      matching: dsaResult,
      notifications,
      trackingEvents
    });
  } catch (err) {
    return next(err);
  }
}

async function getRequestTracking(req, res, next) {
  try {
    const requestId = Number(req.params.id);
    const bloodRequest = await bloodRequestModel.findById(requestId);
    if (!bloodRequest) {
      return res.status(404).json({ error: 'Blood request not found' });
    }
    if (req.user.role === 'PATIENT' && bloodRequest.patient_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied for this request' });
    }
    const [trackingEvents, notifications] = await Promise.all([
      trackingModel.listByRequestId(requestId),
      notificationModel.listByRequestId(requestId)
    ]);
    return res.status(200).json({
      request: bloodRequest,
      trackingEvents,
      notifications
    });
  } catch (err) {
    return next(err);
  }
}

async function escalateRequestNow(req, res, next) {
  try {
    const requestId = Number(req.params.id);
    const bloodRequest = await bloodRequestModel.findById(requestId);
    if (!bloodRequest) {
      return res.status(404).json({ error: 'Blood request not found' });
    }
    if (req.user.role === 'PATIENT' && bloodRequest.patient_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied for this request' });
    }
    if (['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(bloodRequest.request_status)) {
      return res.status(400).json({ error: `Cannot escalate a ${bloodRequest.request_status} request` });
    }

    const result = await escalationService.advanceEscalationForRequest(bloodRequest);
    return res.status(200).json({
      message: result.skippedReason || `Request escalated to stage ${result.request.escalation_stage} (${result.request.escalation_status})`,
      ...result
    });
  } catch (err) {
    return next(err);
  }
}

async function notifyMatchedDonors(req, res, next) {
  try {
    const requestId = Number(req.params.id);
    const bloodRequest = await bloodRequestModel.findById(requestId);
    if (!bloodRequest) {
      return res.status(404).json({ error: 'Blood request not found' });
    }
    if (req.user.role === 'PATIENT' && bloodRequest.patient_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied for this request' });
    }

    const { donorIds } = req.body;
    const alreadyNotified = await notificationModel.getNotifiedDonorIdsForRequest(requestId);
    const { dsaResult, candidateRows } = await escalationService.runDsaForRadius(
      bloodRequest,
      null,
      alreadyNotified,
      20
    );

    const selectedSet = Array.isArray(donorIds) && donorIds.length > 0 ? new Set(donorIds.map(Number)) : null;
    const targetDonors = selectedSet
      ? dsaResult.rankedDonors.filter((d) => selectedSet.has(d.donorId))
      : dsaResult.rankedDonors.slice(0, 5);

    if (targetDonors.length === 0) {
      return res.status(400).json({ error: 'All selected eligible donors have already been notified or none are available' });
    }

    const notified = await escalationService.notifyDonorsForRequest(
      bloodRequest,
      targetDonors,
      candidateRows,
      bloodRequest.current_radius_km || 5,
      bloodRequest.escalation_stage || 1
    );

    await trackingModel.addEvent({
      requestId,
      stage: bloodRequest.escalation_stage || 1,
      radiusKm: bloodRequest.current_radius_km || 5,
      eventType: 'DONORS_NOTIFIED',
      message: `Manually notified ${notified.length} additional matched donor(s).`
    });

    return res.status(200).json({
      message: `Notified ${notified.length} new matched donor(s)`,
      notified
    });
  } catch (err) {
    return next(err);
  }
}

async function updateRequestStatus(req, res, next) {
  try {
    const requestId = Number(req.params.id);
    const status = String(req.body.requestStatus || '').trim().toUpperCase();
    const allowed = ['PENDING', 'MATCHING', 'IN_PROGRESS', 'FULFILLED', 'CANCELLED', 'EXPIRED'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid requestStatus' });
    }

    const existing = await bloodRequestModel.findById(requestId);
    if (!existing) {
      return res.status(404).json({ error: 'Blood request not found' });
    }

    if (req.user.role === 'PATIENT') {
      if (existing.patient_id !== req.user.userId || status !== 'CANCELLED') {
        return res.status(403).json({ error: 'Patients may only cancel their own requests' });
      }
    }

    const updated = await bloodRequestModel.updateStatus(requestId, status);
    await escalationService.notifyRequestLifecycleChange(updated, status);

    return res.status(200).json({ message: 'Request status updated', request: updated });
  } catch (err) {
    return next(err);
  }
}

async function updateRequest(req, res, next) {
  try {
    const requestId = Number(req.params.id);
    const existing = await bloodRequestModel.findById(requestId);
    if (!existing) {
      return res.status(404).json({ error: 'Blood request not found' });
    }
    if (req.user.role === 'PATIENT' && existing.patient_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied for this request' });
    }

    const units = req.body.unitsRequired !== undefined ? Number(req.body.unitsRequired) : existing.units_required;
    if (!Number.isInteger(units) || units < 1 || units > 20) {
      return res.status(400).json({ error: 'unitsRequired must be an integer between 1 and 20' });
    }

    const urgency = req.body.urgencyLevel !== undefined
      ? String(req.body.urgencyLevel).trim().toUpperCase()
      : existing.urgency_level;
    if (!URGENCY_LEVELS.includes(urgency)) {
      return res.status(400).json({ error: 'urgencyLevel must be LOW, MEDIUM, HIGH, or CRITICAL' });
    }

    let formattedRequiredBy = existing.required_by
      ? formatLocalMysqlDatetime(new Date(existing.required_by))
      : null;

    if (req.body.requiredBy !== undefined) {
      if (!req.body.requiredBy) {
        formattedRequiredBy = null;
      } else {
        const parsed = new Date(req.body.requiredBy);
        if (Number.isNaN(parsed.getTime())) {
          return res.status(400).json({ error: 'Invalid requiredBy date/time' });
        }
        if (parsed.getTime() <= Date.now()) {
          return res.status(400).json({ error: 'Required date/time must be in the future' });
        }
        formattedRequiredBy = formatLocalMysqlDatetime(parsed);
      }
    }

    const reopen = Boolean(req.body.reopen) || ['EXPIRED', 'CANCELLED'].includes(existing.request_status);
    const radii = escalationService.getConfiguredRadii();

    const updated = await bloodRequestModel.updateRequestDetails(requestId, {
      unitsRequired: units,
      urgencyLevel: urgency,
      requiredBy: formattedRequiredBy,
      reopen,
      waitSecondsPerStage: existing.wait_seconds_per_stage || escalationService.getDefaultWaitSeconds(),
      initialRadiusKm: radii[0]
    });

    await trackingModel.addEvent({
      requestId,
      stage: updated.escalation_stage || 1,
      radiusKm: updated.current_radius_km || 5,
      eventType: reopen ? 'REQUEST_REOPENED' : 'REQUEST_UPDATED',
      message: reopen
        ? `Request #${requestId} updated and reopened (${units} unit/s, ${urgency}).`
        : `Request #${requestId} updated (${units} unit/s, ${urgency}).`
    });

    if (reopen) {
      await escalationService.triggerInitialMatchAndSchedule(updated);
    }

    return res.status(200).json({
      message: reopen ? 'Blood request updated and reopened for matching' : 'Blood request updated',
      request: updated
    });
  } catch (err) {
    return next(err);
  }
}

async function computeRoute(req, res, next) {
  try {
    const { sourceLatitude, sourceLongitude, targetLatitude, targetLongitude, sourceNodeId, targetNodeId } = req.body;
    const { nodes, edges } = await roadNetworkModel.getRoadNetwork();
    const route = await calculateRouteWithDsa({
      sourceLatitude: Number(sourceLatitude),
      sourceLongitude: Number(sourceLongitude),
      targetLatitude: Number(targetLatitude),
      targetLongitude: Number(targetLongitude),
      sourceNodeId: sourceNodeId || null,
      targetNodeId: targetNodeId || null,
      roadNodes: nodes,
      roadEdges: edges
    });
    return res.status(200).json({ route });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createBloodRequest,
  getRequests,
  getRequestById,
  getRequestMatches,
  getRequestTracking,
  escalateRequestNow,
  notifyMatchedDonors,
  updateRequestStatus,
  updateRequest,
  computeRoute
};
