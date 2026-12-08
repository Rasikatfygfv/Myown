package com.scamportal.service;

import com.scamportal.dto.AuthDtos.*;
import com.scamportal.entity.Notification;
import com.scamportal.entity.Role;
import com.scamportal.entity.User;
import com.scamportal.repository.NotificationRepository;
import com.scamportal.repository.RoleRepository;
import com.scamportal.repository.UserRepository;
import com.scamportal.security.JwtTokenProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final NotificationRepository notificationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final String bootstrapPasscode;

    public AuthService(
        UserRepository userRepository,
        RoleRepository roleRepository,
        NotificationRepository notificationRepository,
        PasswordEncoder passwordEncoder,
        JwtTokenProvider jwtTokenProvider,
        @Value("${app.admin.bootstrap-passcode:}") String bootstrapPasscode
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.notificationRepository = notificationRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.bootstrapPasscode = bootstrapPasscode;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByEmailIgnoreCase(req.email().trim())) {
            throw new IllegalArgumentException("Email address is already registered.");
        }
        Role userRole = roleRepository.findByName("ROLE_USER")
            .orElseThrow(() -> new IllegalStateException("ROLE_USER missing"));
        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(req.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole(userRole);
        user.setPhone(req.phone());
        user.setInstitutionOrOrg(req.institutionOrOrg());
        user = userRepository.save(user);

        Notification welcome = new Notification();
        welcome.setUser(user);
        welcome.setTitle("Welcome to the Scam Detection Portal");
        welcome.setMessage("Analyze any job posting to inspect risk indicators and safety recommendations.");
        welcome.setType("INFO");
        notificationRepository.save(welcome);

        String token = jwtTokenProvider.generateToken(user.getEmail(), userRole.getName(), user.getId());
        return new AuthResponse(token, user.getId(), user.getFullName(), user.getEmail(), userRole.getName());
    }

    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmailIgnoreCase(req.email().trim())
            .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));
        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new IllegalArgumentException("Account is deactivated.");
        }
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password.");
        }
        String token = jwtTokenProvider.generateToken(user.getEmail(), user.getRole().getName(), user.getId());
        return new AuthResponse(token, user.getId(), user.getFullName(), user.getEmail(), user.getRole().getName());
    }

    @Transactional
    public AuthResponse bootstrapAdmin(AdminBootstrapRequest req) {
        if (userRepository.countByRoleName("ROLE_ADMIN") > 0) {
            throw new IllegalStateException("Administrator account is already configured.");
        }
        if (bootstrapPasscode != null && !bootstrapPasscode.isBlank() && !bootstrapPasscode.equals(req.passcode())) {
            throw new IllegalArgumentException("Invalid administrator setup passcode.");
        }
        Role adminRole = roleRepository.findByName("ROLE_ADMIN")
            .orElseThrow(() -> new IllegalStateException("ROLE_ADMIN missing"));
        User admin = new User();
        admin.setFullName(req.fullName().trim());
        admin.setEmail(req.email().trim().toLowerCase());
        admin.setPasswordHash(passwordEncoder.encode(req.password()));
        admin.setRole(adminRole);
        admin.setInstitutionOrOrg("Portal Security Administration");
        admin = userRepository.save(admin);

        String token = jwtTokenProvider.generateToken(admin.getEmail(), adminRole.getName(), admin.getId());
        return new AuthResponse(token, admin.getId(), admin.getFullName(), admin.getEmail(), adminRole.getName());
    }
}
