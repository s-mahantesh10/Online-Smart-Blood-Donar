package com.smartblood.services;

import com.smartblood.algorithms.BloodCompatibilityEngine;
import com.smartblood.algorithms.CustomMinPriorityQueue;
import com.smartblood.algorithms.CustomRequestQueue;
import com.smartblood.algorithms.DijkstraRouter;
import com.smartblood.algorithms.DonorSorter;
import com.smartblood.algorithms.GeoUtils;
import com.smartblood.algorithms.RoadGraph;
import com.smartblood.models.BloodGroup;
import com.smartblood.models.BloodRequestPayload;
import com.smartblood.models.DonorCandidate;
import com.smartblood.models.HospitalLocation;
import com.smartblood.models.MatchResponse;
import com.smartblood.models.RankedDonorResult;
import com.smartblood.models.RoadNodeDto;
import com.smartblood.models.RouteRequest;
import com.smartblood.models.RouteResponse;
import com.smartblood.models.UrgencyLevel;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Orchestrates all custom Java DSA components for blood request matching and routing.
 */
@Service
public class DonorMatchingService {

    private final BloodCompatibilityEngine compatibilityEngine;
    private final CustomRequestQueue<BloodRequestPayload> requestQueue = new CustomRequestQueue<>();
    private final DijkstraRouter dijkstraRouter = new DijkstraRouter();
    private final AtomicLong totalProcessedRequests = new AtomicLong(0);
    private final double maxSnapKm;

    public DonorMatchingService(
            @Value("${blood.eligibility.min-days:56}") int minEligibilityDays,
            @Value("${blood.routing.max-snap-km:15.0}") double maxSnapKm
    ) {
        this.compatibilityEngine = new BloodCompatibilityEngine(minEligibilityDays);
        this.maxSnapKm = maxSnapKm;
    }

    public MatchResponse matchDonors(BloodRequestPayload payload) {
        if (payload == null || payload.getHospital() == null) {
            throw new IllegalArgumentException("Request payload and hospital location are required");
        }

        // 1. Enqueue incoming request in custom FIFO Queue and dispatch for processing
        requestQueue.enqueue(payload);
        BloodRequestPayload activeRequest = requestQueue.dequeue();
        long sequenceNumber = totalProcessedRequests.incrementAndGet();

        BloodGroup requiredGroup = BloodGroup.fromString(activeRequest.getRequiredBloodGroup());
        UrgencyLevel urgency = UrgencyLevel.fromString(activeRequest.getUrgencyLevel());
        HospitalLocation hospital = activeRequest.getHospital();

        // 2. Bucket candidates by blood group via HashMap (O(N))
        List<DonorCandidate> allCandidates = activeRequest.getCandidates() != null
                ? activeRequest.getCandidates()
                : List.of();
        Map<BloodGroup, List<DonorCandidate>> buckets = compatibilityEngine.bucketDonorsByBloodGroup(allCandidates);

        // 3. Preliminary ABO/Rh + availability + verification + interval filter with HashSet dedup
        List<DonorCandidate> eligibleCandidates = compatibilityEngine.filterCompatibleEligibleDonors(
                requiredGroup, buckets, LocalDate.now()
        );

        // Exclude donors already notified in earlier escalation stages via HashSet O(1) lookup
        Set<Integer> excludedSet = activeRequest.getExcludeDonorIds() != null
                ? new HashSet<>(activeRequest.getExcludeDonorIds())
                : Set.of();

        // 4. Build weighted RoadGraph if road data is supplied
        RoadGraph roadGraph = RoadGraph.fromDtos(activeRequest.getRoadNodes(), activeRequest.getRoadEdges());
        String hospitalNodeId = resolveHospitalNodeId(roadGraph, hospital, activeRequest.getRoadNodes());

        // 5. Evaluate distances (Dijkstra where road data applies, else Haversine) & insert into Min-Heap
        Comparator<RankedDonorResult> scoreComparator = Comparator
                .comparingDouble(RankedDonorResult::getMatchScore)
                .thenComparingDouble(RankedDonorResult::getRouteDistanceKm)
                .thenComparingInt(RankedDonorResult::getDonorId);

        CustomMinPriorityQueue<RankedDonorResult> minHeap = new CustomMinPriorityQueue<>(scoreComparator);
        Double radiusLimit = activeRequest.getSearchRadiusKm();
        int skippedDuplicates = 0;

        for (DonorCandidate candidate : eligibleCandidates) {
            if (excludedSet.contains(candidate.getDonorId())) {
                skippedDuplicates++;
                continue;
            }
            RankedDonorResult result = scoreCandidate(
                    candidate, requiredGroup, urgency, hospital, roadGraph, hospitalNodeId
            );
            if (radiusLimit != null && radiusLimit > 0 && result.getRouteDistanceKm() > radiusLimit) {
                continue;
            }
            minHeap.insert(result);
        }

        // 6. Extract top candidates using Min-Heap and guarantee deduplication via HashSet
        int limit = activeRequest.getMaxResults() > 0 ? activeRequest.getMaxResults() : 15;
        List<RankedDonorResult> extracted = new ArrayList<>();
        Set<Integer> selectedIds = new HashSet<>();

        while (!minHeap.isEmpty() && extracted.size() < limit) {
            RankedDonorResult next = minHeap.extractMin();
            if (selectedIds.add(next.getDonorId())) {
                extracted.add(next);
            }
        }

        // 7. Apply custom stable MergeSort for deterministic final ranking
        List<RankedDonorResult> sorted = DonorSorter.mergeSort(extracted, scoreComparator);
        for (int i = 0; i < sorted.size(); i++) {
            sorted.get(i).setRank(i + 1);
        }

        MatchResponse response = new MatchResponse();
        response.setRequestId(activeRequest.getRequestId());
        response.setRequiredBloodGroup(requiredGroup.getLabel());
        response.setUrgencyLevel(urgency.name());
        response.setTotalCandidatesEvaluated(allCandidates.size());
        response.setEligibleUniqueCandidates(eligibleCandidates.size());
        response.setExcludedDuplicateCount(skippedDuplicates);
        response.setSearchRadiusKm(radiusLimit);
        response.setQueueSequenceNumber(sequenceNumber);
        response.setCompatibleDonorGroups(compatibilityEngine.getCompatibleDonorGroupLabels(requiredGroup.getLabel()));
        response.setRankedDonors(sorted);
        response.setAlgorithmComplexity(buildComplexitySummary());
        response.setClinicalDisclaimer(BloodCompatibilityEngine.CLINICAL_DISCLAIMER);
        return response;
    }

    public RouteResponse calculateRoute(RouteRequest request) {
        double straightKm = GeoUtils.haversineKm(
                request.getSourceLatitude(), request.getSourceLongitude(),
                request.getTargetLatitude(), request.getTargetLongitude()
        );

        RoadGraph graph = RoadGraph.fromDtos(request.getRoadNodes(), request.getRoadEdges());
        RouteResponse response = new RouteResponse();
        response.setStraightLineDistanceKm(straightKm);

        if (!graph.isEmpty()) {
            String srcNode = request.getSourceNodeId();
            if (srcNode == null || graph.getVertex(srcNode) == null) {
                RoadGraph.Vertex nearest = graph.findNearestVertex(
                        request.getSourceLatitude(), request.getSourceLongitude(), maxSnapKm
                );
                srcNode = nearest != null ? nearest.getNodeId() : null;
            }

            String tgtNode = request.getTargetNodeId();
            if (tgtNode == null || graph.getVertex(tgtNode) == null) {
                RoadGraph.Vertex nearest = graph.findNearestVertex(
                        request.getTargetLatitude(), request.getTargetLongitude(), maxSnapKm
                );
                tgtNode = nearest != null ? nearest.getNodeId() : null;
            }

            if (srcNode != null && tgtNode != null) {
                DijkstraRouter.PathResult pathResult = dijkstraRouter.findShortestPath(graph, srcNode, tgtNode);
                if (pathResult.isFound()) {
                    response.setRoadPathFound(true);
                    response.setRoutingMethod("DIJKSTRA_ROAD_NETWORK");
                    response.setTotalDistanceKm(pathResult.getDistanceKm());
                    response.setPathNodeIds(pathResult.getNodeIds());
                    response.setPathNodeNames(pathResult.getNodeNames());
                    response.setPathCoordinates(pathResult.getCoordinates());
                    return response;
                }
            }
        }

        response.setRoadPathFound(false);
        response.setRoutingMethod("HAVERSINE_FALLBACK");
        response.setTotalDistanceKm(straightKm);
        response.setPathCoordinates(List.of(
                new double[]{request.getSourceLatitude(), request.getSourceLongitude()},
                new double[]{request.getTargetLatitude(), request.getTargetLongitude()}
        ));
        return response;
    }

    public List<String> getCompatibleGroups(String bloodGroup) {
        return compatibilityEngine.getCompatibleDonorGroupLabels(bloodGroup);
    }

    public Map<String, Object> getQueueStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("currentPendingInQueue", requestQueue.size());
        stats.put("totalRequestsProcessed", totalProcessedRequests.get());
        return stats;
    }

    private RankedDonorResult scoreCandidate(
            DonorCandidate candidate,
            BloodGroup requiredGroup,
            UrgencyLevel urgency,
            HospitalLocation hospital,
            RoadGraph roadGraph,
            String hospitalNodeId
    ) {
        double straightKm = GeoUtils.haversineKm(
                candidate.getLatitude(), candidate.getLongitude(),
                hospital.getLatitude(), hospital.getLongitude()
        );

        double routeKm = straightKm;
        String routingMethod = "HAVERSINE_FALLBACK";
        List<String> routePath = new ArrayList<>();
        List<double[]> routeCoordinates = List.of(
                new double[]{candidate.getLatitude(), candidate.getLongitude()},
                new double[]{hospital.getLatitude(), hospital.getLongitude()}
        );

        if (!roadGraph.isEmpty() && hospitalNodeId != null) {
            RoadGraph.Vertex donorVertex = roadGraph.findNearestVertex(
                    candidate.getLatitude(), candidate.getLongitude(), maxSnapKm
            );
            if (donorVertex != null) {
                DijkstraRouter.PathResult pathResult = dijkstraRouter.findShortestPath(
                        roadGraph, donorVertex.getNodeId(), hospitalNodeId
                );
                if (pathResult.isFound()) {
                    double donorToSnapKm = GeoUtils.haversineKm(
                            candidate.getLatitude(), candidate.getLongitude(),
                            donorVertex.getLatitude(), donorVertex.getLongitude()
                    );
                    routeKm = Math.round((pathResult.getDistanceKm() + donorToSnapKm) * 1000.0) / 1000.0;
                    routingMethod = "DIJKSTRA_ROAD_NETWORK";
                    routePath = pathResult.getNodeNames();
                    routeCoordinates = pathResult.getCoordinates();
                }
            }
        }

        BloodGroup donorGroup = BloodGroup.fromString(candidate.getBloodGroup());
        boolean exactMatch = donorGroup == requiredGroup;
        double compatibilityPenalty = exactMatch ? 0.0 : 1.25;
        int completedCount = Math.max(0, candidate.getCompletedDonationsCount());
        // Factor 4: Previous verified donation activity gives a bounded priority boost
        double experienceBonus = Math.min(1.5, completedCount * 0.25);
        double availabilityPenalty = "AVAILABLE".equalsIgnoreCase(candidate.getAvailabilityStatus()) ? 0.0 : 5.0;

        double rawScore = (routeKm * urgency.getDistanceWeightMultiplier())
                + compatibilityPenalty
                + availabilityPenalty
                - experienceBonus;
        double score = Math.round(Math.max(0.0, rawScore) * 1000.0) / 1000.0;

        RankedDonorResult res = new RankedDonorResult();
        res.setDonorId(candidate.getDonorId());
        res.setUserId(candidate.getUserId());
        res.setDisplayName(candidate.getDisplayName() != null ? candidate.getDisplayName() : "Donor #" + candidate.getDonorId());
        res.setBloodGroup(donorGroup.getLabel());
        res.setStraightLineDistanceKm(straightKm);
        res.setRouteDistanceKm(routeKm);
        res.setRoutingMethod(routingMethod);
        res.setRoutePath(routePath);
        res.setRouteCoordinates(routeCoordinates);
        res.setMatchScore(score);
        res.setExactBloodMatch(exactMatch);
        res.setAvailabilityStatus(candidate.getAvailabilityStatus());
        res.setCompletedDonationsCount(completedCount);
        res.setEligibilityConfirmed("VERIFIED".equalsIgnoreCase(candidate.getVerificationStatus()));
        res.setEligibilityNote("Verified profile & preliminary 56-day interval passed");
        res.setCompatibilityNote(exactMatch
                ? "Exact ABO/Rh group match (preliminary)"
                : "Compatible ABO/Rh red-cell donor (preliminary)");
        return res;
    }

    private String resolveHospitalNodeId(RoadGraph graph, HospitalLocation hospital, List<RoadNodeDto> nodes) {
        if (graph.isEmpty()) {
            return null;
        }
        if (hospital.getRoadNodeId() != null && graph.getVertex(hospital.getRoadNodeId()) != null) {
            return hospital.getRoadNodeId();
        }
        if (nodes != null) {
            for (RoadNodeDto node : nodes) {
                if (node.getHospitalId() != null && node.getHospitalId() == hospital.getHospitalId()) {
                    return node.getNodeId();
                }
            }
        }
        RoadGraph.Vertex nearest = graph.findNearestVertex(hospital.getLatitude(), hospital.getLongitude(), maxSnapKm);
        return nearest != null ? nearest.getNodeId() : null;
    }

    private Map<String, String> buildComplexitySummary() {
        Map<String, String> map = new LinkedHashMap<>();
        map.put("HashMapBloodGroupIndexing", "O(N) build, O(1) compatibility lookup");
        map.put("CustomRequestQueue", "O(1) enqueue / dequeue");
        map.put("HashSetDeduplication", "O(1) average per donor check");
        map.put("CustomMinPriorityQueue", "O(log K) insert & extractMin");
        map.put("DijkstraShortestPath", "O((V + E) log V) using custom min-heap");
        map.put("MergeSortRanking", "O(K log K) stable sort");
        return map;
    }
}
