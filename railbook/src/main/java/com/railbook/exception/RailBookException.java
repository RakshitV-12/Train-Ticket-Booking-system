package com.railbook.exception;

/**
 * Base runtime exception for all RailBook application errors.
 */
public class RailBookException extends RuntimeException {

    public RailBookException(String message) {
        super(message);
    }

    public RailBookException(String message, Throwable cause) {
        super(message, cause);
    }
}
