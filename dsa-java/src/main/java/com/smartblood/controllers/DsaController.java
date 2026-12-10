package com.smartblood.controllers;

import com.smartblood.algorithms.BloodCompatibilityEngine;
import com.smartblood.models.BloodRequestPayload;
import com.smartblood.models.MatchResponse;
import com.smartblood.models.RouteRequest;
import com.smartblood.models.RouteResponse;
import com.smartblood.services.DonorMatchingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Spring Boot REST Controller exposing Java DSA matching, routing, and compatibility APIs.
 */
@RestController
@RequestMapping("/api/dsa")
public class DsaController {

    private final DonorMatchingService matchingService;

    public DsaController(DonorMatchingService matchingService) {
        this.matchingService = matchingService;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", "ok");
        body.put("service", "smart-blood-dsa-engine");
        body.put("queueStats", matchingService.getQueueStats());
        body.put("timestamp", Instant.now().toString());
        return ResponseEntity.ok(body);
    }

    @PostMapping("/match")
    public ResponseEntity<MatchResponse> matchDonors(@RequestBody BloodRequestPayload payload) {
        return ResponseEntity.ok(matchingService.matchDonors(payload));
    }

    @PostMapping("/route")
    public ResponseEntity<RouteResponse> calculateRoute(@RequestBody RouteRequest request) {
        return ResponseEntity.ok(matchingService.calculateRoute(request));
    }

    @GetMapping("/compatibility/{bloodGroup}")
    public ResponseEntity<Map<String, Object>> getCompatibility(@PathVariable String bloodGroup) {
        List<String> compatibleDonors = matchingService.getCompatibleGroups(bloodGroup);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("recipientBloodGroup", bloodGroup.toUpperCase());
        body.put("compatibleDonorGroups", compatibleDonors);
        body.put("clinicalDisclaimer", BloodCompatibilityEngine.CLINICAL_DISCLAIMER);
        return ResponseEntity.ok(body);
    }

    @GetMapping("/queue")
    public ResponseEntity<Map<String, Object>> getQueueTelemetry() {
        return ResponseEntity.ok(matchingService.getQueueStats());
    }
}
