package org.example.backendv2.exception

class RateLimitExceededException :
    RuntimeException("слишком много запросов, попробуйте позже")
