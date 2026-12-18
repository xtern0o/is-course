package org.example.trace

import io.github.cdimascio.dotenv.dotenv
import io.gatling.javaapi.core.CoreDsl.atOnceUsers
import io.gatling.javaapi.core.CoreDsl.csv
import io.gatling.javaapi.core.CoreDsl.exec
import io.gatling.javaapi.core.CoreDsl.global
import io.gatling.javaapi.core.CoreDsl.holdFor
import io.gatling.javaapi.core.CoreDsl.jumpToRps
import io.gatling.javaapi.core.CoreDsl.jsonPath
import io.gatling.javaapi.core.CoreDsl.scenario
import io.gatling.javaapi.core.Simulation
import io.gatling.javaapi.http.HttpDsl.http
import io.gatling.javaapi.http.HttpDsl.status
import java.time.Duration

class LoadSimulation : Simulation() {
    private val dotenv = dotenv { ignoreIfMissing = true }
    private val baseUrl = requiredEnvironment("BASE_URL").trimEnd('/')
    private val keycloakUrl = requiredEnvironment("KEYCLOAK_URL").trimEnd('/')
    private val realm = environment("KEYCLOAK_REALM", "trace")
    private val clientId = requiredEnvironment("KEYCLOAK_CLIENT_ID")
    private val clientSecret = requiredEnvironment("KEYCLOAK_CLIENT_SECRET")
    private val users = environment("LOAD_USERS", "50").toInt()
    private val requestsPerSecond = environment("LOAD_RPS", "20").toInt()
    private val testDuration = Duration.ofSeconds(
        environment("LOAD_DURATION_SECONDS", "300").toLong(),
    )
    private val refreshTail = Duration.ofSeconds(30)
    private val mainDuration = testDuration.minus(refreshTail)

    private val httpProtocol = http
        .baseUrl(baseUrl)
        .acceptHeader("application/json")
        .userAgentHeader("trace-gatling-load-test")

    private val usersFeeder = csv("load-users.csv").queue()

    private val keyOperations = exec(
        http("Project catalog")
            .get("/api/projects")
            .queryParam("page", 0)
            .queryParam("size", 20)
            .header("Authorization", "Bearer #{accessToken}")
            .check(status().shouldBe(200)),
        http("Participating projects")
            .get("/api/projects/me/participating")
            .queryParam("page", 0)
            .queryParam("size", 20)
            .header("Authorization", "Bearer #{accessToken}")
            .check(status().shouldBe(200)),
        http("Current assignments")
            .get("/api/assignments/me")
            .queryParam("page", 0)
            .queryParam("size", 20)
            .header("Authorization", "Bearer #{accessToken}")
            .check(status().shouldBe(200)),
    )

    private val load = scenario("Trace key operations load")
        .feed(usersFeeder)
        .exec(
            http("Login")
                .post("$keycloakUrl/realms/$realm/protocol/openid-connect/token")
                .formParam("client_id", clientId)
                .formParam("client_secret", clientSecret)
                .formParam("grant_type", "password")
                .formParam("username", "#{username}")
                .formParam("password", "#{password}")
                .asFormUrlEncoded()
                .check(
                    status().shouldBe(200),
                    jsonPath("$.access_token").saveAs("accessToken"),
                    jsonPath("$.refresh_token").saveAs("refreshToken"),
                ),
        )
        .exitHereIfFailed()
        .exec(
            http("Synchronize user")
                .get("/api/users/me")
                .header("Authorization", "Bearer #{accessToken}")
                .check(status().shouldBe(200)),
        )
        .exitHereIfFailed()
        .during(mainDuration).on(keyOperations)
        .exec(
            http("Refresh access token")
                .post("$keycloakUrl/realms/$realm/protocol/openid-connect/token")
                .formParam("client_id", clientId)
                .formParam("client_secret", clientSecret)
                .formParam("grant_type", "refresh_token")
                .formParam("refresh_token", "#{refreshToken}")
                .asFormUrlEncoded()
                .check(
                    status().shouldBe(200),
                    jsonPath("$.access_token").saveAs("accessToken"),
                    jsonPath("$.refresh_token").saveAs("refreshToken"),
                ),
        )
        .exitHereIfFailed()
        .during(refreshTail).on(keyOperations)

    init {
        require(!mainDuration.isNegative && !mainDuration.isZero) {
            "LOAD_DURATION_SECONDS must be greater than ${refreshTail.seconds}"
        }

        setUp(
            load.injectOpen(atOnceUsers(users)),
        )
            .protocols(httpProtocol)
            .throttle(
                jumpToRps(requestsPerSecond),
                holdFor(testDuration.plusSeconds(30)),
            )
            .assertions(
                global().responseTime().percentile(95.0).lte(5_000),
                global().requestsPerSec().gte(requestsPerSecond.toDouble()),
                global().failedRequests().percent().lte(1.0),
            )
    }

    private fun requiredEnvironment(name: String): String =
        dotenv[name]
            ?.takeIf { it.isNotBlank() }
            ?: error("Environment variable $name is required")

    private fun environment(name: String, defaultValue: String): String =
        dotenv[name]
            ?.takeIf { it.isNotBlank() }
            ?: defaultValue
}
