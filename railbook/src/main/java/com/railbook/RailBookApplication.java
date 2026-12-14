package com.railbook;

import com.railbook.integration.railkit.RailKitProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

/**
 * Spring Boot application entry point for the RailBook backend.
 */
@SpringBootApplication
@EnableConfigurationProperties(RailKitProperties.class)
public class RailBookApplication {

    public static void main(String[] args) {
        SpringApplication.run(RailBookApplication.class, args);
    }
}
