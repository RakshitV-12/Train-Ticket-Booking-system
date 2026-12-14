package com.railbook.exception;

/**
 * Thrown when input validation fails.
 */
public class ValidationException extends RailBookException {

    public ValidationException(String message) {
        super(message);
    }
}
