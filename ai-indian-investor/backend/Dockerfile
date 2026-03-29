# Multi-stage Docker build for Spring Boot services
# Copy this Dockerfile into each backend service directory

# Stage 1: Build
FROM maven:3.9.6-eclipse-temurin-21 AS builder
WORKDIR /app

# Copy parent POM first for dependency caching
COPY pom.xml ./pom.xml
COPY common/pom.xml ./common/pom.xml

# This Dockerfile is in the specific service directory
# The build context should be the service module root
COPY src ./src

# Build (skip tests for faster Docker builds)
RUN mvn package -DskipTests -pl . -am

# Stage 2: Runtime (with FFmpeg for video-engine)
FROM eclipse-temurin:21-jre-alpine AS runtime

# Install FFmpeg (needed by video-engine; harmless for other services)
RUN apk add --no-cache ffmpeg festival espeak-ng curl

# Create non-root user
RUN addgroup -S spring && adduser -S spring -G spring
USER spring

WORKDIR /app

# Copy built JAR
COPY --from=builder /app/target/*.jar app.jar

# JVM tuning for containers (Java 21 virtual threads + G1GC)
ENV JAVA_OPTS="\
  -Xms256m \
  -Xmx512m \
  -XX:+UseG1GC \
  -XX:MaxGCPauseMillis=200 \
  -XX:+UseStringDeduplication \
  -Djava.security.egd=file:/dev/./urandom \
  -Dspring.profiles.active=docker"

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
