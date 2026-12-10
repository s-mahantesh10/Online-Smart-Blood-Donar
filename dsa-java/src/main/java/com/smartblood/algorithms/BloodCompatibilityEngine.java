package com.smartblood.algorithms;

import com.smartblood.models.BloodGroup;
import com.smartblood.models.DonorCandidate;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Configurable preliminary ABO/Rh red-cell compatibility and HashMap donor indexer.
 *
 * DISCLAIMER: This provides preliminary red-cell screening only and MUST NOT be
 * treated as final clinical approval. Final compatibility, donor eligibility,
 * donation intervals, and transfusion decisions require qualified blood-bank verification.
 *
 * Time Complexity:
 * - Compatibility lookup: O(1) via HashMap
 * - Indexing N donors by blood group: O(N)
 * - Deduplicating retrieved candidates: O(K) via HashSet
 * Space Complexity: O(N)
 */
public class BloodCompatibilityEngine {

    public static final String CLINICAL_DISCLAIMER =
            "PRELIMINARY SCREENING ONLY: ABO/Rh red-cell compatibility and interval filters are "
                    + "advisory only. Final compatibility, donor eligibility, donation intervals, and "
                    + "transfusion decisions must be verified by qualified blood-bank professionals.";

    private final Map<BloodGroup, List<BloodGroup>> compatibleDonorMap = new HashMap<>();
    private final int minimumDonationIntervalDays;

    public BloodCompatibilityEngine(int minimumDonationIntervalDays) {
        this.minimumDonationIntervalDays = Math.max(0, minimumDonationIntervalDays);
        initializeCompatibilityRules();
    }

    private void initializeCompatibilityRules() {
        compatibleDonorMap.put(BloodGroup.O_NEG, List.of(BloodGroup.O_NEG));
        compatibleDonorMap.put(BloodGroup.O_POS, List.of(BloodGroup.O_NEG, BloodGroup.O_POS));
        compatibleDonorMap.put(BloodGroup.A_NEG, List.of(BloodGroup.O_NEG, BloodGroup.A_NEG));
        compatibleDonorMap.put(BloodGroup.A_POS, List.of(BloodGroup.O_NEG, BloodGroup.O_POS, BloodGroup.A_NEG, BloodGroup.A_POS));
        compatibleDonorMap.put(BloodGroup.B_NEG, List.of(BloodGroup.O_NEG, BloodGroup.B_NEG));
        compatibleDonorMap.put(BloodGroup.B_POS, List.of(BloodGroup.O_NEG, BloodGroup.O_POS, BloodGroup.B_NEG, BloodGroup.B_POS));
        compatibleDonorMap.put(BloodGroup.AB_NEG, List.of(BloodGroup.O_NEG, BloodGroup.A_NEG, BloodGroup.B_NEG, BloodGroup.AB_NEG));
        compatibleDonorMap.put(BloodGroup.AB_POS, List.of(
                BloodGroup.O_NEG, BloodGroup.O_POS,
                BloodGroup.A_NEG, BloodGroup.A_POS,
                BloodGroup.B_NEG, BloodGroup.B_POS,
                BloodGroup.AB_NEG, BloodGroup.AB_POS
        ));
    }

    public List<BloodGroup> getCompatibleDonorGroups(BloodGroup recipientGroup) {
        return compatibleDonorMap.getOrDefault(recipientGroup, Collections.emptyList());
    }

    public List<String> getCompatibleDonorGroupLabels(String recipientLabel) {
        BloodGroup recipient = BloodGroup.fromString(recipientLabel);
        List<String> labels = new ArrayList<>();
        for (BloodGroup group : getCompatibleDonorGroups(recipient)) {
            labels.add(group.getLabel());
        }
        return labels;
    }

    /**
     * Organizes candidate donors into HashMap buckets keyed by blood group in O(N),
     * avoiding repeated scans across incompatible blood groups.
     */
    public Map<BloodGroup, List<DonorCandidate>> bucketDonorsByBloodGroup(List<DonorCandidate> candidates) {
        Map<BloodGroup, List<DonorCandidate>> buckets = new HashMap<>();
        if (candidates == null) {
            return buckets;
        }
        for (DonorCandidate candidate : candidates) {
            if (candidate == null || candidate.getBloodGroup() == null) {
                continue;
            }
            BloodGroup group = BloodGroup.fromString(candidate.getBloodGroup());
            buckets.computeIfAbsent(group, k -> new ArrayList<>()).add(candidate);
        }
        return buckets;
    }

    /**
     * Retrieves eligible, verified, available compatible donors using HashMap buckets
     * and prevents duplicate donor selection via HashSet.
     */
    public List<DonorCandidate> filterCompatibleEligibleDonors(
            BloodGroup recipientGroup,
            Map<BloodGroup, List<DonorCandidate>> donorBuckets,
            LocalDate referenceDate
    ) {
        List<DonorCandidate> eligible = new ArrayList<>();
        Set<Integer> seenDonorIds = new HashSet<>();

        for (BloodGroup compatibleGroup : getCompatibleDonorGroups(recipientGroup)) {
            List<DonorCandidate> groupCandidates = donorBuckets.getOrDefault(compatibleGroup, Collections.emptyList());
            for (DonorCandidate candidate : groupCandidates) {
                if (!seenDonorIds.add(candidate.getDonorId())) {
                    continue;
                }
                if (isPreliminaryEligible(candidate, referenceDate)) {
                    eligible.add(candidate);
                }
            }
        }
        return eligible;
    }

    public boolean isPreliminaryEligible(DonorCandidate candidate, LocalDate referenceDate) {
        if (candidate == null) {
            return false;
        }
        if (!"AVAILABLE".equalsIgnoreCase(candidate.getAvailabilityStatus())) {
            return false;
        }
        if (!"VERIFIED".equalsIgnoreCase(candidate.getVerificationStatus())) {
            return false;
        }
        String lastDateRaw = candidate.getLastDonationDate();
        if (lastDateRaw == null || lastDateRaw.isBlank()) {
            return true;
        }
        try {
            // Handle ISO date or timestamp prefix (e.g. "2026-08-01" or "2026-08-01T00:00:00Z")
            String datePart = lastDateRaw.length() >= 10 ? lastDateRaw.substring(0, 10) : lastDateRaw;
            LocalDate lastDonation = LocalDate.parse(datePart);
            long daysElapsed = ChronoUnit.DAYS.between(lastDonation, referenceDate);
            return daysElapsed >= minimumDonationIntervalDays;
        } catch (Exception ex) {
            return true;
        }
    }
}
