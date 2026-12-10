/**
 * Preliminary ABO/Rh compatible donor blood groups for a recipient group.
 * Used strictly to pre-filter MySQL candidate rows before sending to Java DSA.
 * Does not replace clinical cross-matching by blood-bank specialists.
 */
const COMPATIBLE_DONORS = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']
};

function getCompatibleDonorGroups(recipientBloodGroup) {
  const normalized = String(recipientBloodGroup || '').trim().toUpperCase();
  return COMPATIBLE_DONORS[normalized] || [];
}

module.exports = {
  getCompatibleDonorGroups
};
