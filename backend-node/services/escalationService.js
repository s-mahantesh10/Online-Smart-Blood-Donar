const db = require('../config/db');
const bloodRequestModel = require('../models/bloodRequestModel');
const donorModel = require('../models/donorModel');
const notificationModel = require('../models/notificationModel');
const roadNetworkModel = require('../models/roadNetworkModel');
const trackingModel = require('../models/trackingModel');
const { getCompatibleDonorGroups } = require('./compatibilityHelper');
const { matchDonorsWithDsa } = require('./dsaClientService');
const { sendDonorRequestAlert, sendEscalationAlertToStaff } = require('./emailService');
const { emitToUser, emitToRole, emitToRequest } = require('../config/socket');

const URGENCY_PRIORITY = { CRITICAL: 1, HIGH: 2, MEDIUM: 3, LOW: 4 };

/**
 * Lightweight Min-Heap Priority Queue for scheduling urgent escalation tasks first.
 */
class EscalationPriorityQueue {
  constructor(comparator) {
    this.heap = [];
    this.compare = comparator;
  }
  insert(item) {
    this.heap.push(item);
    let idx = this.heap.length - 1;
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (this.compare(this.heap[idx], this.heap[parent]) < 0) {
        [this.heap[idx], this.heap[parent]] = [this.heap[parent], this.heap[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }
  extractMin() {
    if (this.heap.length === 0) return null;
    const min = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      let idx = 0;
      while (true) {
        const left = 2 * idx + 1;
        const right = 2 * idx + 2;
        let smallest = idx;
        if (left < this.heap.length && this.compare(this.heap[left], this.heap[smallest]) < 0) {
          smallest = left;
        }
        if (right < this.heap.length && this.compare(this.heap[right], this.heap[smallest]) < 0) {
          smallest = right;
        }
        if (smallest === idx) break;
        [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
        idx = smallest;
      }
    }
    return min;
  }
  isEmpty() {
    return this.heap.length === 0;
  }
}

function getConfiguredRadii() {
  const raw = process.env.ESCALATION_RADII_KM || '5,10,20';
  const parsed = raw
    .split(',')
    .map((n) => Number(n.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  return parsed.length >= 3 ? parsed.slice(0, 3) : [5, 10, 20];
}

function getDefaultWaitSeconds() {
  const val = Number(process.env.ESCALATION_WAIT_SECONDS || 45);
  return Number.isFinite(val) && val >= 5 ? val : 45;
}

function sanitizeMatchedDonors(rankedDonors) {
  return (rankedDonors || []).map((donor) => {
    const safeCoords =
      donor.routingMethod === 'DIJKSTRA_ROAD_NETWORK'
        ? donor.routeCoordinates
        : (donor.routeCoordinates || []).map(([lat, lng], idx) =>
            idx === 0
              ? [Math.round(lat * 100) / 100, Math.round(lng * 100) / 100]
              : [lat, lng]
          );

    return {
      ...donor,
      displayName: `Verified Donor #${donor.donorId}`,
      routeCoordinates: safeCoords
    };
  });
}

async function runDsaForRadius(bloodRequest, radiusKm = null, excludeDonorIds = [], maxResults = 15) {
  const compatibleGroups = getCompatibleDonorGroups(bloodRequest.required_blood_group);
  const candidateRows = await donorModel.findEligibleCandidatesForBloodGroups(compatibleGroups, 250);
  const { nodes, edges } = await roadNetworkModel.getRoadNetwork();

  const dsaPayload = {
    requestId: bloodRequest.request_id,
    requiredBloodGroup: bloodRequest.required_blood_group,
    unitsRequired: bloodRequest.units_required,
    urgencyLevel: bloodRequest.urgency_level,
    maxResults,
    searchRadiusKm: radiusKm,
    excludeDonorIds,
    hospital: {
      hospitalId: bloodRequest.hospital_id || 0,
      hospitalName: bloodRequest.hospital_name,
      latitude: Number(bloodRequest.hospital_latitude),
      longitude: Number(bloodRequest.hospital_longitude)
    },
    candidates: candidateRows.map((row) => ({
      donorId: row.donor_id,
      userId: row.user_id,
      displayName: `Verified Donor #${row.donor_id}`,
      bloodGroup: row.blood_group,
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      availabilityStatus: row.availability_status,
      verificationStatus: row.verification_status,
      lastDonationDate: row.last_donation_date
        ? new Date(row.last_donation_date).toISOString().slice(0, 10)
        : null,
      completedDonationsCount: Number(row.completed_donations_count || 0)
    })),
    roadNodes: nodes,
    roadEdges: edges
  };

  const dsaResult = await matchDonorsWithDsa(dsaPayload);
  return {
    dsaResult: {
      ...dsaResult,
      rankedDonors: sanitizeMatchedDonors(dsaResult.rankedDonors)
    },
    candidateRows
  };
}

async function notifyDonorsForRequest(bloodRequest, rankedDonors, candidateRows, radiusKm, stage) {
  const candidateById = new Map(candidateRows.map((c) => [c.donor_id, c]));
  const alreadyNotified = new Set(await notificationModel.getNotifiedDonorIdsForRequest(bloodRequest.request_id));
  const newlyNotified = [];

  for (const donor of rankedDonors) {
    if (alreadyNotified.has(donor.donorId)) {
      continue; // Prevent duplicate notifications to the same donor for the same request
    }
    alreadyNotified.add(donor.donorId);

    const candidate = candidateById.get(donor.donorId);
    if (!candidate) continue;

    const notification = await notificationModel.createNotification({
      donorId: donor.donorId,
      requestId: bloodRequest.request_id
    });

    await sendDonorRequestAlert({
      donorEmail: candidate.email,
      donorName: candidate.name,
      hospitalName: bloodRequest.hospital_name,
      hospitalAddress: bloodRequest.hospital_address,
      requiredBloodGroup: bloodRequest.required_blood_group,
      urgencyLevel: bloodRequest.urgency_level,
      unitsRequired: bloodRequest.units_required,
      requestId: bloodRequest.request_id,
      radiusKm
    });

    const socketPayload = {
      notificationId: notification.notification_id,
      requestId: bloodRequest.request_id,
      hospitalName: bloodRequest.hospital_name,
      requiredBloodGroup: bloodRequest.required_blood_group,
      unitsRequired: bloodRequest.units_required,
      urgencyLevel: bloodRequest.urgency_level,
      distanceKm: donor.routeDistanceKm,
      radiusKm,
      stage,
      message: `Emergency ${bloodRequest.required_blood_group} request #${bloodRequest.request_id} at ${bloodRequest.hospital_name} (${donor.routeDistanceKm} km away). Response required.`
    };

    emitToUser(candidate.user_id, 'emergency:new_match', socketPayload);
    emitToUser(candidate.user_id, 'emergency:response_required', socketPayload);

    newlyNotified.push({
      donorId: donor.donorId,
      distanceKm: donor.routeDistanceKm
    });
  }

  return newlyNotified;
}

async function triggerInitialMatchAndSchedule(bloodRequest) {
  const radii = getConfiguredRadii();
  const radiusKm = radii[0];

  await trackingModel.addEvent({
    requestId: bloodRequest.request_id,
    stage: 1,
    radiusKm,
    eventType: 'REQUEST_CREATED',
    message: `Emergency request submitted for ${bloodRequest.required_blood_group} (${bloodRequest.units_required} unit/s, ${bloodRequest.urgency_level}) at ${bloodRequest.hospital_name}. Starting Stage 1 search within ${radiusKm} km.`
  });

  let dsaResult = null;
  let notified = [];
  try {
    const match = await runDsaForRadius(bloodRequest, radiusKm, [], 15);
    dsaResult = match.dsaResult;
    notified = await notifyDonorsForRequest(
      bloodRequest,
      dsaResult.rankedDonors.slice(0, 5),
      match.candidateRows,
      radiusKm,
      1
    );

    await trackingModel.addEvent({
      requestId: bloodRequest.request_id,
      stage: 1,
      radiusKm,
      eventType: 'DONORS_NOTIFIED',
      message:
        notified.length > 0
          ? `Stage 1 (${radiusKm} km): Found ${dsaResult.rankedDonors.length} compatible donor(s) and notified ${notified.length} candidate(s).`
          : `Stage 1 (${radiusKm} km): No eligible donors found within ${radiusKm} km. Waiting for escalation timer.`
    });
  } catch (err) {
    await trackingModel.addEvent({
      requestId: bloodRequest.request_id,
      stage: 1,
      radiusKm,
      eventType: 'MATCH_WARNING',
      message: `Stage 1 matching warning: ${err.message}`
    });
  }

  const events = await trackingModel.listByRequestId(bloodRequest.request_id);
  emitToRequest(bloodRequest.request_id, 'request:tracking_updated', {
    request: bloodRequest,
    events
  });
  emitToUser(bloodRequest.patient_id, 'request:tracking_updated', {
    request: bloodRequest,
    events
  });

  return { dsaResult, notified, events };
}

async function escalateToAdminsAndBloodBanks(bloodRequest) {
  const updated = await bloodRequestModel.updateEscalationState(bloodRequest.request_id, {
    currentRadiusKm: bloodRequest.current_radius_km || 20,
    escalationStage: 4,
    escalationStatus: 'ESCALATED_ADMIN_BLOODBANK',
    nextEscalationSeconds: null
  });

  await trackingModel.addEvent({
    requestId: bloodRequest.request_id,
    stage: 4,
    radiusKm: updated.current_radius_km,
    eventType: 'ESCALATED_ADMIN_BLOODBANK',
    message: `No donor response after 20 km search. Escalated request #${bloodRequest.request_id} to all registered Blood Banks and Administrators.`
  });

  const staffRows = await db.query(
    "SELECT user_id, email, role FROM users WHERE role IN ('ADMIN', 'HOSPITAL')"
  );
  await sendEscalationAlertToStaff({
    recipientEmails: staffRows.map((s) => s.email),
    requestId: bloodRequest.request_id,
    hospitalName: bloodRequest.hospital_name,
    requiredBloodGroup: bloodRequest.required_blood_group,
    unitsRequired: bloodRequest.units_required,
    urgencyLevel: bloodRequest.urgency_level
  });

  const alertPayload = {
    requestId: bloodRequest.request_id,
    hospitalName: bloodRequest.hospital_name,
    requiredBloodGroup: bloodRequest.required_blood_group,
    unitsRequired: bloodRequest.units_required,
    urgencyLevel: bloodRequest.urgency_level,
    message: `URGENT ESCALATION: Request #${bloodRequest.request_id} (${bloodRequest.required_blood_group}) at ${bloodRequest.hospital_name} needs Blood Bank / Admin intervention.`
  };

  emitToRole('ADMIN', 'emergency:admin_bloodbank_alert', alertPayload);
  emitToRole('HOSPITAL', 'emergency:admin_bloodbank_alert', alertPayload);

  const events = await trackingModel.listByRequestId(bloodRequest.request_id);
  emitToRequest(bloodRequest.request_id, 'request:tracking_updated', { request: updated, events });
  emitToUser(bloodRequest.patient_id, 'request:tracking_updated', { request: updated, events });

  return { request: updated, events };
}

async function advanceEscalationForRequest(bloodRequest) {
  const accepted = await notificationModel.hasAcceptedDonor(bloodRequest.request_id);
  if (accepted) {
    const updated = await bloodRequestModel.updateEscalationState(bloodRequest.request_id, {
      currentRadiusKm: bloodRequest.current_radius_km,
      escalationStage: bloodRequest.escalation_stage,
      escalationStatus: 'DONOR_RESPONDED',
      nextEscalationSeconds: null
    });
    return { request: updated, skippedReason: 'Donor already accepted' };
  }

  const radii = getConfiguredRadii();
  const waitSec = bloodRequest.wait_seconds_per_stage || getDefaultWaitSeconds();
  const currentStage = Number(bloodRequest.escalation_stage || 1);

  if (currentStage >= 3) {
    return escalateToAdminsAndBloodBanks(bloodRequest);
  }

  const nextStage = currentStage + 1;
  const nextRadius = radii[nextStage - 1] || (nextStage === 2 ? 10 : 20);
  const nextStatus = nextStage === 2 ? 'EXPANDED_10KM' : 'EXPANDED_20KM';

  const updated = await bloodRequestModel.updateEscalationState(bloodRequest.request_id, {
    currentRadiusKm: nextRadius,
    escalationStage: nextStage,
    escalationStatus: nextStatus,
    nextEscalationSeconds: waitSec
  });

  const alreadyNotifiedIds = await notificationModel.getNotifiedDonorIdsForRequest(bloodRequest.request_id);
  let newlyNotified = [];
  try {
    const { dsaResult, candidateRows } = await runDsaForRadius(
      updated,
      nextRadius,
      alreadyNotifiedIds,
      15
    );
    newlyNotified = await notifyDonorsForRequest(
      updated,
      dsaResult.rankedDonors.slice(0, 5),
      candidateRows,
      nextRadius,
      nextStage
    );
  } catch (err) {
    console.warn(`[Escalation] DSA error for request #${bloodRequest.request_id}:`, err.message);
  }

  await trackingModel.addEvent({
    requestId: bloodRequest.request_id,
    stage: nextStage,
    radiusKm: nextRadius,
    eventType: `ESCALATED_${nextRadius}KM`,
    message:
      newlyNotified.length > 0
        ? `Auto-escalated to Stage ${nextStage} (${nextRadius} km): Notified ${newlyNotified.length} additional donor(s) without duplicates.`
        : `Auto-escalated to Stage ${nextStage} (${nextRadius} km): No additional unnotified donors within ${nextRadius} km.`
  });

  const events = await trackingModel.listByRequestId(bloodRequest.request_id);
  emitToRequest(bloodRequest.request_id, 'request:tracking_updated', { request: updated, events });
  emitToUser(bloodRequest.patient_id, 'request:tracking_updated', { request: updated, events });

  return { request: updated, newlyNotified, events };
}

async function notifyRequestLifecycleChange(bloodRequest, newStatus) {
  const statusUpper = String(newStatus).toUpperCase();
  const eventMap = {
    FULFILLED: { socketEvent: 'request:fulfilled', trackType: 'FULFILLED', label: 'fulfilled' },
    CANCELLED: { socketEvent: 'request:cancelled', trackType: 'CANCELLED', label: 'cancelled' },
    EXPIRED: { socketEvent: 'request:expired', trackType: 'EXPIRED', label: 'expired' }
  };
  const info = eventMap[statusUpper];
  if (!info) return;

  if (statusUpper === 'CANCELLED' || statusUpper === 'EXPIRED') {
    await notificationModel.expireOpenNotificationsForRequest(bloodRequest.request_id);
  }

  await trackingModel.addEvent({
    requestId: bloodRequest.request_id,
    stage: bloodRequest.escalation_stage || 1,
    radiusKm: bloodRequest.current_radius_km || 5,
    eventType: info.trackType,
    message: `Blood request #${bloodRequest.request_id} was marked ${info.label}.`
  });

  const notifications = await notificationModel.listByRequestId(bloodRequest.request_id);
  const events = await trackingModel.listByRequestId(bloodRequest.request_id);
  const payload = {
    requestId: bloodRequest.request_id,
    hospitalName: bloodRequest.hospital_name,
    requiredBloodGroup: bloodRequest.required_blood_group,
    status: statusUpper,
    message: `Blood request #${bloodRequest.request_id} (${bloodRequest.required_blood_group} at ${bloodRequest.hospital_name}) has been ${info.label}.`,
    events
  };

  for (const n of notifications) {
    emitToUser(n.user_id, info.socketEvent, payload);
  }
  emitToUser(bloodRequest.patient_id, 'request:tracking_updated', { request: bloodRequest, events });
  emitToRequest(bloodRequest.request_id, 'request:tracking_updated', { request: bloodRequest, events });
}

let sweepInProgress = false;
async function runEscalationSweep() {
  if (sweepInProgress) return;
  sweepInProgress = true;
  try {
    // 1. Mark any requests whose required_by deadline has passed as EXPIRED
    const expiredList = await bloodRequestModel.findExpiredActiveRequests();
    for (const reqRow of expiredList) {
      const updated = await bloodRequestModel.updateStatus(reqRow.request_id, 'EXPIRED');
      await notifyRequestLifecycleChange(updated, 'EXPIRED');
    }

    // 2. Process due escalations in priority order via Min-Heap Priority Queue
    const dueRequests = await bloodRequestModel.findRequestsDueForEscalation();
    const pq = new EscalationPriorityQueue((a, b) => {
      const pa = URGENCY_PRIORITY[a.urgency_level] || 3;
      const pb = URGENCY_PRIORITY[b.urgency_level] || 3;
      if (pa !== pb) return pa - pb;
      return new Date(a.next_escalation_at) - new Date(b.next_escalation_at);
    });
    for (const reqRow of dueRequests) {
      pq.insert(reqRow);
    }
    while (!pq.isEmpty()) {
      const nextReq = pq.extractMin();
      await advanceEscalationForRequest(nextReq);
    }
  } catch (err) {
    console.warn('[EscalationSweep] Error:', err.message);
  } finally {
    sweepInProgress = false;
  }
}

let timerHandle = null;
function startEscalationScheduler() {
  if (timerHandle) return;
  const intervalMs = Math.max(2000, Number(process.env.ESCALATION_POLL_INTERVAL_MS || 5000));
  timerHandle = setInterval(runEscalationSweep, intervalMs);
}

function stopEscalationScheduler() {
  if (timerHandle) {
    clearInterval(timerHandle);
    timerHandle = null;
  }
}

module.exports = {
  EscalationPriorityQueue,
  getConfiguredRadii,
  getDefaultWaitSeconds,
  runDsaForRadius,
  notifyDonorsForRequest,
  triggerInitialMatchAndSchedule,
  advanceEscalationForRequest,
  notifyRequestLifecycleChange,
  runEscalationSweep,
  startEscalationScheduler,
  stopEscalationScheduler
};
