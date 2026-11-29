FROM eclipse-temurin:21-jre-alpine

RUN addgroup -S spring && adduser -S spring -G spring

WORKDIR /app

COPY --chown=spring:spring build/libs/backend-v2-0.0.1.jar app.jar

USER spring

EXPOSE 8080

ENTRYPOINT [ "java", "-jar", "/app/app.jar" ]
