const { transporter } = require('../config/mailer');

async function sendDonorRequestAlert({
  donorEmail,
  donorName,
  hospitalName,
  hospitalAddress,
  requiredBloodGroup,
  urgencyLevel,
  unitsRequired,
  requestId,
  radiusKm = 5
}) {
  const from = process.env.SMTP_FROM || '"Smart Blood Donor Finder" <no-reply@smartblood.local>';
  const subject = `[${urgencyLevel}] Blood Request #${requestId} (${radiusKm} km): ${requiredBloodGroup} needed at ${hospitalName}`;
  const text = [
    `Hello ${donorName},`,
    '',
    `A ${urgencyLevel} priority blood request (#${requestId}) within ${radiusKm} km matches your preliminary blood group profile.`,
    `Hospital: ${hospitalName}`,
    `Address: ${hospitalAddress}`,
    `Required Blood Group: ${requiredBloodGroup}`,
    `Units Needed: ${unitsRequired}`,
    '',
    'Please log in to Smart Blood Donor Finder to review and Accept or Decline this request.',
    'Note: Final compatibility and medical eligibility will be verified by blood-bank professionals at the hospital.'
  ].join('\n');

  try {
    const info = await transporter.sendMail({
      from,
      to: donorEmail,
      subject,
      text
    });
    return { sent: true, messageId: info.messageId || 'dev-json-transport' };
  } catch (err) {
    console.warn('[EmailService] Failed to send donor alert:', err.message);
    return { sent: false, error: err.message };
  }
}

async function sendEscalationAlertToStaff({
  recipientEmails = [],
  requestId,
  hospitalName,
  requiredBloodGroup,
  unitsRequired,
  urgencyLevel
}) {
  if (!recipientEmails || recipientEmails.length === 0) {
    return { sent: false, count: 0 };
  }
  const from = process.env.SMTP_FROM || '"Smart Blood Donor Finder" <no-reply@smartblood.local>';
  const subject = `[ESCALATION ALERT] Request #${requestId}: No donor response within 20 km (${requiredBloodGroup})`;
  const text = [
    `EMERGENCY ESCALATION — Blood Request #${requestId}`,
    '',
    `Hospital: ${hospitalName}`,
    `Required Blood Group: ${requiredBloodGroup} (${unitsRequired} unit/s)`,
    `Urgency: ${urgencyLevel}`,
    '',
    'Automatic donor radius searches (5 km -> 10 km -> 20 km) yielded no confirmed donor response.',
    'Registered Blood Banks and Administrators are requested to coordinate emergency inventory or manual outreach immediately.'
  ].join('\n');

  let sentCount = 0;
  for (const email of [...new Set(recipientEmails)]) {
    try {
      await transporter.sendMail({ from, to: email, subject, text });
      sentCount++;
    } catch (err) {
      console.warn('[EmailService] Escalation email warning:', err.message);
    }
  }
  return { sent: sentCount > 0, count: sentCount };
}

module.exports = {
  sendDonorRequestAlert,
  sendEscalationAlertToStaff
};
