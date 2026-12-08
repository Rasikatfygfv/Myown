package com.scamportal.controller;

import com.scamportal.dto.AuthDtos.*;
import com.scamportal.entity.User;
import com.scamportal.exception.ResourceNotFoundException;
import com.scamportal.repository.UserRepository;
import com.scamportal.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthController(AuthService authService, UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.authService = authService;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping("/admin-status")
    public Map<String, Object> adminStatus() {
        return Map.of("hasAdminAccount", userRepository.countByRoleName("ROLE_ADMIN") > 0);
    }

    @PostMapping("/bootstrap-admin")
    public ResponseEntity<AuthResponse> bootstrapAdmin(@Valid @RequestBody AdminBootstrapRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.bootstrapAdmin(req));
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(req));
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        return authService.login(req);
    }

    @GetMapping("/me")
    public Map<String, Object> me(Authentication auth) {
        User user = userRepository.findByEmailIgnoreCase(auth.getName())
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return Map.of(
            "id", user.getId(),
            "fullName", user.getFullName(),
            "email", user.getEmail(),
            "phone", user.getPhone() == null ? "" : user.getPhone(),
            "institutionOrOrg", user.getInstitutionOrOrg() == null ? "" : user.getInstitutionOrOrg(),
            "role", user.getRole().getName()
        );
    }

    @PutMapping("/profile")
    public Map<String, String> updateProfile(Authentication auth, @Valid @RequestBody ProfileUpdateRequest req) {
        User user = userRepository.findByEmailIgnoreCase(auth.getName())
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        user.setFullName(req.fullName().trim());
        user.setPhone(req.phone());
        user.setInstitutionOrOrg(req.institutionOrOrg());
        if (req.newPassword() != null && !req.newPassword().isBlank()) {
            if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
                throw new IllegalArgumentException("Current password is incorrect.");
            }
            user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        }
        userRepository.save(user);
        return Map.of("message", "Profile updated successfully.");
    }
}
