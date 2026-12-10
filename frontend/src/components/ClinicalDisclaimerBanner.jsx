import React from 'react';

export default function ClinicalDisclaimerBanner() {
  return (
    <div className="alert alert-warning" role="note">
      <strong>Clinical Disclaimer:</strong> Preliminary ABO/Rh red-cell compatibility and interval
      filters are advisory screening aids only. Final compatibility, donor eligibility, donation
      intervals, and transfusion decisions must always be verified by qualified blood-bank
      professionals.
    </div>
  );
}
