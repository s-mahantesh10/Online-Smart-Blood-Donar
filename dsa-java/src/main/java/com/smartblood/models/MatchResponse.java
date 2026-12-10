package com.smartblood.models;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Full DSA matching response with ranked candidates, complexity metrics, and disclaimer.
 */
public class MatchResponse {
    private int requestId;
    private String requiredBloodGroup;
    private String urgencyLevel;
    private int totalCandidatesEvaluated;
    private int eligibleUniqueCandidates;
    private int excludedDuplicateCount;
    private Double searchRadiusKm;
    private long queueSequenceNumber;
    private List<String> compatibleDonorGroups = new ArrayList<>();
    private List<RankedDonorResult> rankedDonors = new ArrayList<>();
    private Map<String, String> algorithmComplexity = new LinkedHashMap<>();
    private String clinicalDisclaimer;

    public int getRequestId() { return requestId; }
    public void setRequestId(int requestId) { this.requestId = requestId; }

    public String getRequiredBloodGroup() { return requiredBloodGroup; }
    public void setRequiredBloodGroup(String requiredBloodGroup) { this.requiredBloodGroup = requiredBloodGroup; }

    public String getUrgencyLevel() { return urgencyLevel; }
    public void setUrgencyLevel(String urgencyLevel) { this.urgencyLevel = urgencyLevel; }

    public int getTotalCandidatesEvaluated() { return totalCandidatesEvaluated; }
    public void setTotalCandidatesEvaluated(int totalCandidatesEvaluated) { this.totalCandidatesEvaluated = totalCandidatesEvaluated; }

    public int getEligibleUniqueCandidates() { return eligibleUniqueCandidates; }
    public void setEligibleUniqueCandidates(int eligibleUniqueCandidates) { this.eligibleUniqueCandidates = eligibleUniqueCandidates; }

    public int getExcludedDuplicateCount() { return excludedDuplicateCount; }
    public void setExcludedDuplicateCount(int excludedDuplicateCount) { this.excludedDuplicateCount = excludedDuplicateCount; }

    public Double getSearchRadiusKm() { return searchRadiusKm; }
    public void setSearchRadiusKm(Double searchRadiusKm) { this.searchRadiusKm = searchRadiusKm; }

    public long getQueueSequenceNumber() { return queueSequenceNumber; }
    public void setQueueSequenceNumber(long queueSequenceNumber) { this.queueSequenceNumber = queueSequenceNumber; }

    public List<String> getCompatibleDonorGroups() { return compatibleDonorGroups; }
    public void setCompatibleDonorGroups(List<String> compatibleDonorGroups) { this.compatibleDonorGroups = compatibleDonorGroups; }

    public List<RankedDonorResult> getRankedDonors() { return rankedDonors; }
    public void setRankedDonors(List<RankedDonorResult> rankedDonors) { this.rankedDonors = rankedDonors; }

    public Map<String, String> getAlgorithmComplexity() { return algorithmComplexity; }
    public void setAlgorithmComplexity(Map<String, String> algorithmComplexity) { this.algorithmComplexity = algorithmComplexity; }

    public String getClinicalDisclaimer() { return clinicalDisclaimer; }
    public void setClinicalDisclaimer(String clinicalDisclaimer) { this.clinicalDisclaimer = clinicalDisclaimer; }
}
