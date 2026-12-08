# Fake Job & Recruitment Scam Detection Portal (Java Spring Boot + MySQL)

## Overview
A full-stack Java Spring Boot cybersecurity application that evaluates suspicious job postings, recruitment messages, and employer contacts using a configurable 12-rule weighted scoring engine. Results provide transparent risk assessments (`0–100`) and safety guidance rather than definitive legal verification.

## Technology Stack
- **Backend**: Java 17, Spring Boot 3.3.5, Spring Security (BCrypt + JWT), Spring Data JPA
- **Database**: MySQL 8.0 (`schema.sql` + `data.sql`)
- **PDF Engine**: OpenPDF (`com.github.librepdf:openpdf`)
- **Frontend**: HTML5, CSS3, JavaScript, Bootstrap 5
- **Build Tool**: Apache Maven

## Local Setup Instructions
1. Install **Java 17+**, **Maven 3.9+**, and **MySQL 8.0+**.
2. Set environment variables (or edit `src/main/resources/application.properties`):
   ```bash
   export DB_USERNAME=root
   export DB_PASSWORD=your_mysql_password
   export JWT_SECRET=your-256-bit-secret-key-minimum-32-chars
   ```
3. Run the application with Maven:
   ```bash
   mvn clean spring-boot:run
   ```
4. Open `http://localhost:8080/index.html`.
5. Run unit tests:
   ```bash
   mvn test
   ```
