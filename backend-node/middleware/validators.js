const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const ROLES = ['DONOR', 'PATIENT', 'HOSPITAL', 'ADMIN'];
const URGENCY_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const AVAILABILITY_STATUSES = ['AVAILABLE', 'UNAVAILABLE', 'COOLDOWN'];

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidCoordinates(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  return (
    Number.isFinite(numLat) &&
    Number.isFinite(numLng) &&
    numLat >= -90 &&
    numLat <= 90 &&
    numLng >= -180 &&
    numLng <= 180
  );
}

function isValidBloodGroup(group) {
  return typeof group === 'string' && BLOOD_GROUPS.includes(group.trim().toUpperCase());
}

module.exports = {
  BLOOD_GROUPS,
  ROLES,
  URGENCY_LEVELS,
  AVAILABILITY_STATUSES,
  isValidEmail,
  isValidCoordinates,
  isValidBloodGroup
};
