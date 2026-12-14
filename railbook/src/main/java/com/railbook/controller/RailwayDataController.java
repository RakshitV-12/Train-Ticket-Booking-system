package com.railbook.controller;

import com.railbook.integration.railkit.dto.AvailabilityResponse;
import com.railbook.integration.railkit.dto.LiveStatusResponse;
import com.railbook.integration.railkit.dto.PnrStatusResponse;
import com.railbook.integration.railkit.dto.StationResponse;
import com.railbook.integration.railkit.dto.TrainDetailsResponse;
import com.railbook.integration.railkit.dto.TrainSearchResponse;
import com.railbook.service.RailwayDataService;
import jakarta.validation.constraints.NotBlank;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints exposing external Indian Railways information via the RailKit bridge.
 */
@RestController
@RequestMapping("/api/railway")
@Validated
public class RailwayDataController {

    private final RailwayDataService railwayDataService;

    public RailwayDataController(RailwayDataService railwayDataService) {
        this.railwayDataService = railwayDataService;
    }

    @GetMapping("/stations")
    public StationResponse searchStations(
            @RequestParam @NotBlank(message = "Station query is required") String query) {
        return railwayDataService.searchStations(query);
    }

    @GetMapping("/trains/between")
    public TrainSearchResponse searchTrainsBetween(
            @RequestParam @NotBlank(message = "Source station code is required") String from,
            @RequestParam @NotBlank(message = "Destination station code is required") String to,
            @RequestParam(required = false) String date) {
        return railwayDataService.searchTrainsBetween(from, to, date);
    }

    @GetMapping("/trains/{number}")
    public TrainDetailsResponse getTrainDetails(
            @PathVariable @NotBlank(message = "Train number is required") String number) {
        return railwayDataService.getTrainDetails(number);
    }

    @GetMapping("/trains/{number}/live")
    public LiveStatusResponse getLiveStatus(
            @PathVariable @NotBlank(message = "Train number is required") String number,
            @RequestParam(required = false) String date) {
        return railwayDataService.getLiveStatus(number, date);
    }

    @GetMapping("/availability")
    public AvailabilityResponse getAvailability(
            @RequestParam @NotBlank(message = "Train number is required") String trainNumber,
            @RequestParam @NotBlank(message = "Source station code is required") String from,
            @RequestParam @NotBlank(message = "Destination station code is required") String to,
            @RequestParam @NotBlank(message = "Journey date is required") String date,
            @RequestParam(name = "class", defaultValue = "3A") String travelClass,
            @RequestParam(defaultValue = "GN") String quota) {
        return railwayDataService.getAvailability(trainNumber, from, to, date, travelClass, quota);
    }

    @GetMapping("/pnr/{pnr}")
    public PnrStatusResponse getPnrStatus(
            @PathVariable @NotBlank(message = "PNR number is required") String pnr) {
        return railwayDataService.getPnrStatus(pnr);
    }
}
