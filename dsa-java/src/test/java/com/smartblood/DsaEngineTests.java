package com.smartblood;

import com.smartblood.algorithms.BloodCompatibilityEngine;
import com.smartblood.algorithms.CustomMinPriorityQueue;
import com.smartblood.algorithms.CustomRequestQueue;
import com.smartblood.algorithms.DijkstraRouter;
import com.smartblood.algorithms.DonorSorter;
import com.smartblood.algorithms.RoadGraph;
import com.smartblood.models.BloodGroup;
import com.smartblood.models.BloodRequestPayload;
import com.smartblood.models.DonorCandidate;
import com.smartblood.models.HospitalLocation;
import com.smartblood.models.MatchResponse;
import com.smartblood.models.RoadEdgeDto;
import com.smartblood.models.RoadNodeDto;
import com.smartblood.services.DonorMatchingService;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class DsaEngineTests {

    @Test
    void customRequestQueueMaintainsFifoOrder() {
        CustomRequestQueue<String> queue = new CustomRequestQueue<>();
        queue.enqueue("REQ-1");
        queue.enqueue("REQ-2");
        queue.enqueue("REQ-3");

        assertEquals(3, queue.size());
        assertEquals("REQ-1", queue.dequeue());
        assertEquals("REQ-2", queue.dequeue());
        assertEquals("REQ-3", queue.dequeue());
        assertTrue(queue.isEmpty());
    }

    @Test
    void customMinPriorityQueueExtractsMinimumFirst() {
        CustomMinPriorityQueue<Integer> heap = new CustomMinPriorityQueue<>(Integer::compareTo);
        heap.insert(42);
        heap.insert(7);
        heap.insert(19);
        heap.insert(3);

        assertEquals(3, heap.extractMin());
        assertEquals(7, heap.extractMin());
        assertEquals(19, heap.extractMin());
        assertEquals(42, heap.extractMin());
        assertTrue(heap.isEmpty());
    }

    @Test
    void dijkstraFindsShortestWeightedRoadPath() {
        RoadGraph graph = new RoadGraph();
        graph.addVertex("A", "Start", 12.97, 77.59);
        graph.addVertex("B", "Mid1", 12.97, 77.60);
        graph.addVertex("C", "Mid2", 12.97, 77.61);
        graph.addVertex("D", "Hospital", 12.98, 77.62);

        graph.addEdge("A", "B", 2.0, "Road 1", true);
        graph.addEdge("B", "D", 6.0, "Road 2", true);
        graph.addEdge("A", "C", 1.5, "Shortcut", true);
        graph.addEdge("C", "D", 2.5, "Hospital Ave", true);

        DijkstraRouter router = new DijkstraRouter();
        DijkstraRouter.PathResult result = router.findShortestPath(graph, "A", "D");

        assertTrue(result.isFound());
        assertEquals(4.0, result.getDistanceKm(), 0.001);
        assertEquals(List.of("A", "C", "D"), result.getNodeIds());
    }

    @Test
    void mergeSortOrdersCandidatesDeterministically() {
        List<Integer> unsorted = List.of(10, 4, 8, 1, 9, 2);
        List<Integer> sorted = DonorSorter.mergeSort(unsorted, Comparator.naturalOrder());
        assertEquals(List.of(1, 2, 4, 8, 9, 10), sorted);
    }

    @Test
    void compatibilityAndEndToEndMatchingFiltersDeduplicatesAndRanks() {
        BloodCompatibilityEngine engine = new BloodCompatibilityEngine(56);
        assertEquals(List.of("O-", "O+", "A-", "A+"), engine.getCompatibleDonorGroupLabels("A+"));

        DonorCandidate exactDonor = new DonorCandidate();
        exactDonor.setDonorId(101);
        exactDonor.setUserId(10);
        exactDonor.setDisplayName("Donor 101");
        exactDonor.setBloodGroup("A+");
        exactDonor.setLatitude(12.9756);
        exactDonor.setLongitude(77.6066);
        exactDonor.setAvailabilityStatus("AVAILABLE");
        exactDonor.setVerificationStatus("VERIFIED");
        exactDonor.setLastDonationDate("2026-06-01");

        DonorCandidate duplicateExact = new DonorCandidate();
        duplicateExact.setDonorId(101);
        duplicateExact.setUserId(10);
        duplicateExact.setDisplayName("Donor 101");
        duplicateExact.setBloodGroup("A+");
        duplicateExact.setLatitude(12.9756);
        duplicateExact.setLongitude(77.6066);
        duplicateExact.setAvailabilityStatus("AVAILABLE");
        duplicateExact.setVerificationStatus("VERIFIED");

        DonorCandidate universalDonor = new DonorCandidate();
        universalDonor.setDonorId(102);
        universalDonor.setUserId(11);
        universalDonor.setDisplayName("Donor 102");
        universalDonor.setBloodGroup("O-");
        universalDonor.setLatitude(12.9352);
        universalDonor.setLongitude(77.6245);
        universalDonor.setAvailabilityStatus("AVAILABLE");
        universalDonor.setVerificationStatus("VERIFIED");

        DonorCandidate incompatibleDonor = new DonorCandidate();
        incompatibleDonor.setDonorId(103);
        incompatibleDonor.setUserId(12);
        incompatibleDonor.setDisplayName("Donor 103");
        incompatibleDonor.setBloodGroup("B+");
        incompatibleDonor.setLatitude(12.9718);
        incompatibleDonor.setLongitude(77.5950);
        incompatibleDonor.setAvailabilityStatus("AVAILABLE");
        incompatibleDonor.setVerificationStatus("VERIFIED");

        DonorCandidate cooldownDonor = new DonorCandidate();
        cooldownDonor.setDonorId(104);
        cooldownDonor.setUserId(13);
        cooldownDonor.setDisplayName("Donor 104");
        cooldownDonor.setBloodGroup("A+");
        cooldownDonor.setLatitude(12.9718);
        cooldownDonor.setLongitude(77.5950);
        cooldownDonor.setAvailabilityStatus("AVAILABLE");
        cooldownDonor.setVerificationStatus("VERIFIED");
        cooldownDonor.setLastDonationDate(LocalDate.now().minusDays(10).toString());

        Map<BloodGroup, List<DonorCandidate>> buckets = engine.bucketDonorsByBloodGroup(
                List.of(exactDonor, duplicateExact, universalDonor, incompatibleDonor, cooldownDonor)
        );
        List<DonorCandidate> filtered = engine.filterCompatibleEligibleDonors(BloodGroup.A_POS, buckets, LocalDate.now());
        assertEquals(2, filtered.size());

        HospitalLocation hospital = new HospitalLocation();
        hospital.setHospitalId(1);
        hospital.setHospitalName("City General Hospital");
        hospital.setLatitude(12.9716);
        hospital.setLongitude(77.5946);

        RoadNodeDto n1 = new RoadNodeDto();
        n1.setNodeId("HOSP_1");
        n1.setNodeName("City General Hospital");
        n1.setHospitalId(1);
        n1.setLatitude(12.9716);
        n1.setLongitude(77.5946);

        RoadNodeDto n2 = new RoadNodeDto();
        n2.setNodeId("AREA_MG");
        n2.setNodeName("MG Road");
        n2.setLatitude(12.9756);
        n2.setLongitude(77.6066);

        RoadEdgeDto e1 = new RoadEdgeDto();
        e1.setSourceNodeId("AREA_MG");
        e1.setTargetNodeId("HOSP_1");
        e1.setDistanceKm(1.45);
        e1.setRoadName("MG Road West");
        e1.setBidirectional(true);

        BloodRequestPayload payload = new BloodRequestPayload();
        payload.setRequestId(1);
        payload.setRequiredBloodGroup("A+");
        payload.setUrgencyLevel("CRITICAL");
        payload.setHospital(hospital);
        payload.setCandidates(List.of(exactDonor, duplicateExact, universalDonor, incompatibleDonor, cooldownDonor));
        payload.setRoadNodes(List.of(n1, n2));
        payload.setRoadEdges(List.of(e1));

        DonorMatchingService service = new DonorMatchingService(56, 15.0);
        MatchResponse response = service.matchDonors(payload);

        assertEquals(2, response.getEligibleUniqueCandidates());
        assertEquals(2, response.getRankedDonors().size());
        assertEquals(101, response.getRankedDonors().get(0).getDonorId());
        assertEquals("DIJKSTRA_ROAD_NETWORK", response.getRankedDonors().get(0).getRoutingMethod());
        assertNotNull(response.getClinicalDisclaimer());
    }

    @Test
    void radiusEscalationFiltersAndExcludesAlreadyNotifiedDonors() {
        HospitalLocation hospital = new HospitalLocation();
        hospital.setHospitalId(1);
        hospital.setHospitalName("City General Hospital");
        hospital.setLatitude(12.9716);
        hospital.setLongitude(77.5946);

        DonorCandidate nearDonor = new DonorCandidate();
        nearDonor.setDonorId(201);
        nearDonor.setBloodGroup("A+");
        nearDonor.setLatitude(12.9756);
        nearDonor.setLongitude(77.6066); // ~1.4 km
        nearDonor.setAvailabilityStatus("AVAILABLE");
        nearDonor.setVerificationStatus("VERIFIED");
        nearDonor.setCompletedDonationsCount(3);

        DonorCandidate midDonor = new DonorCandidate();
        midDonor.setDonorId(202);
        midDonor.setBloodGroup("A+");
        midDonor.setLatitude(12.9150);
        midDonor.setLongitude(77.6245); // ~7.1 km
        midDonor.setAvailabilityStatus("AVAILABLE");
        midDonor.setVerificationStatus("VERIFIED");

        DonorMatchingService service = new DonorMatchingService(56, 15.0);

        BloodRequestPayload stage1 = new BloodRequestPayload();
        stage1.setRequestId(10);
        stage1.setRequiredBloodGroup("A+");
        stage1.setUrgencyLevel("CRITICAL");
        stage1.setSearchRadiusKm(5.0);
        stage1.setHospital(hospital);
        stage1.setCandidates(List.of(nearDonor, midDonor));

        MatchResponse res1 = service.matchDonors(stage1);
        assertEquals(1, res1.getRankedDonors().size());
        assertEquals(201, res1.getRankedDonors().get(0).getDonorId());

        BloodRequestPayload stage2 = new BloodRequestPayload();
        stage2.setRequestId(10);
        stage2.setRequiredBloodGroup("A+");
        stage2.setUrgencyLevel("CRITICAL");
        stage2.setSearchRadiusKm(10.0);
        stage2.setExcludeDonorIds(List.of(201));
        stage2.setHospital(hospital);
        stage2.setCandidates(List.of(nearDonor, midDonor));

        MatchResponse res2 = service.matchDonors(stage2);
        assertEquals(1, res2.getRankedDonors().size());
        assertEquals(202, res2.getRankedDonors().get(0).getDonorId());
        assertEquals(1, res2.getExcludedDuplicateCount());
    }
}
