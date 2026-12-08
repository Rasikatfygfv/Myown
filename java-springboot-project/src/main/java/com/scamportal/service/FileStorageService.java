package com.scamportal.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.UUID;

@Service
public class FileStorageService {
    private static final Map<String, String> ALLOWED_MIMES = Map.of(
        "image/png", ".png",
        "image/jpeg", ".jpg",
        "image/webp", ".webp",
        "application/pdf", ".pdf"
    );

    private final Path uploadRoot;

    public FileStorageService(@Value("${app.upload.dir:./uploads}") String uploadDir) throws IOException {
        this.uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(this.uploadRoot);
    }

    public record StoredFile(String filename, String originalName, String mimeType) {}

    public StoredFile storeEvidence(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) return null;
        if (file.getSize() > 5 * 1024 * 1024) {
            throw new IllegalArgumentException("Evidence file must be 5MB or smaller.");
        }
        String mime = file.getContentType();
        if (mime == null || !ALLOWED_MIMES.containsKey(mime)) {
            throw new IllegalArgumentException("Unsupported file type. Allowed: PNG, JPG, WEBP, PDF.");
        }
        String storedName = UUID.randomUUID() + ALLOWED_MIMES.get(mime);
        Path target = uploadRoot.resolve(storedName).normalize();
        if (!target.startsWith(uploadRoot)) {
            throw new IllegalArgumentException("Invalid file path.");
        }
        Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
        return new StoredFile(storedName, file.getOriginalFilename(), mime);
    }

    public Resource loadEvidence(String filename) throws IOException {
        Path file = uploadRoot.resolve(Paths.get(filename).getFileName()).normalize();
        if (!file.startsWith(uploadRoot) || !Files.exists(file)) {
            throw new IllegalArgumentException("Evidence file not found.");
        }
        return new UrlResource(file.toUri());
    }
}
