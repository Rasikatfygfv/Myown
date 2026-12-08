package com.scamportal.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {
    public record RegisterRequest(
        @NotBlank @Size(min = 2, max = 150) String fullName,
        @NotBlank @Email String email,
        @NotBlank @Size(min = 8, max = 100) String password,
        String phone,
        String institutionOrOrg
    ) {}

    public record LoginRequest(
        @NotBlank @Email String email,
        @NotBlank String password
    ) {}

    public record AdminBootstrapRequest(
        @NotBlank @Size(min = 2, max = 150) String fullName,
        @NotBlank @Email String email,
        @NotBlank @Size(min = 8, max = 100) String password,
        String passcode
    ) {}

    public record AuthResponse(
        String token,
        Long id,
        String fullName,
        String email,
        String role
    ) {}

    public record ProfileUpdateRequest(
        @NotBlank @Size(min = 2, max = 150) String fullName,
        String phone,
        String institutionOrOrg,
        String currentPassword,
        String newPassword
    ) {}
}
