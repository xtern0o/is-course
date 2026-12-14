package org.example.backendv2.config

import jakarta.servlet.DispatcherType
import org.example.backendv2.service.jwt.JwtService
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity
import org.springframework.security.config.annotation.web.invoke
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.util.matcher.DispatcherTypeRequestMatcher
import org.springframework.beans.factory.annotation.Value
import org.springframework.web.cors.CorsConfiguration
import org.springframework.web.cors.CorsConfigurationSource
import org.springframework.web.cors.UrlBasedCorsConfigurationSource

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
class SecurityConfig {

    @Bean
    fun securityFilterChain(
        http: HttpSecurity,
        jwtAuthenticationConverter: JwtAuthenticationConverter,
    ): SecurityFilterChain {
        http {
            cors { }
            csrf { disable() }

            sessionManagement {
                sessionCreationPolicy = SessionCreationPolicy.STATELESS
            }

            authorizeHttpRequests {
                authorize(
                    DispatcherTypeRequestMatcher(DispatcherType.ERROR),
                    permitAll,
                )

                // swagger
                authorize("/v3/api-docs/**", permitAll)
                authorize("/swagger-ui/**", permitAll)
                authorize("/swagger-ui.html", permitAll)

                authorize("/actuator/health", permitAll)
                authorize("/actuator/health/**", permitAll)

                authorize("/api/**", authenticated)
                authorize(anyRequest, denyAll)
            }

            oauth2ResourceServer {
                jwt {
                    this.jwtAuthenticationConverter = jwtAuthenticationConverter
                }
            }
        }

        return http.build()
    }

    @Bean
    fun corsConfigurationSource(
        @Value("\${app.cors.allowed-origins}")
        allowedOrigins: List<String>,
    ): CorsConfigurationSource =
        UrlBasedCorsConfigurationSource().apply {
            registerCorsConfiguration(
                "/api/**",
                CorsConfiguration().apply {
                    this.allowedOrigins = allowedOrigins
                    allowedMethods = listOf(
                        "GET",
                        "POST",
                        "PUT",
                        "PATCH",
                        "DELETE",
                        "OPTIONS",
                    )
                    allowedHeaders = listOf(
                        "Authorization",
                        "Content-Type",
                        "Accept",
                        "Cache-Control",
                        "Last-Event-ID",
                    )
                    exposedHeaders = listOf("Content-Disposition")
                    maxAge = 3600
                },
            )
        }

    @Bean
    fun jwtAuthenticationConverter(
        jwtService: JwtService,
    ): JwtAuthenticationConverter =
        JwtAuthenticationConverter().apply {
            setJwtGrantedAuthoritiesConverter { jwt ->
                jwtService.getUserRoles(jwt)
                    .map { role ->
                        SimpleGrantedAuthority("ROLE_${role.name}")
                    }
            }
        }
}
