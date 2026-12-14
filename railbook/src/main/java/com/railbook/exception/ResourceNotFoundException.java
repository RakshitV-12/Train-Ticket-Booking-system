package com.railbook.exception;

/**
 * Thrown when a requested entity (user, train, booking) cannot be found.
 */
public class ResourceNotFoundException extends RailBookException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
