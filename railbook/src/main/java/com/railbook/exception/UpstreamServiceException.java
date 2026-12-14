package com.railbook.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when an external upstream service (such as railkit-bridge) fails, times out, or rejects a request.
 */
public class UpstreamServiceException extends RailBookException {

    private final HttpStatus status;

    public UpstreamServiceException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public UpstreamServiceException(HttpStatus status, String message, Throwable cause) {
        super(message, cause);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
