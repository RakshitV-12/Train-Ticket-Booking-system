package com.railbook.integration.railkit;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Configures the RestClient used to communicate with the internal railkit-bridge service.
 */
@Configuration
public class RailKitConfig {

    @Bean
    public RestClient railKitRestClient(RestClient.Builder builder, RailKitProperties properties) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.connectTimeoutMs());
        factory.setReadTimeout(properties.readTimeoutMs());
        return builder
                .baseUrl(properties.url())
                .requestFactory(factory)
                .build();
    }
}
