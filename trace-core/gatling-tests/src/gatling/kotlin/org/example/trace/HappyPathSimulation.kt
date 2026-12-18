package org.example.trace

import io.github.cdimascio.dotenv.dotenv
import io.gatling.javaapi.core.CoreDsl.StringBody
import io.gatling.javaapi.core.CoreDsl.atOnceUsers
import io.gatling.javaapi.core.CoreDsl.global
import io.gatling.javaapi.core.CoreDsl.jsonPath
import io.gatling.javaapi.core.CoreDsl.scenario
import io.gatling.javaapi.core.Simulation
import io.gatling.javaapi.http.HttpDsl.RawFileBodyPart
import io.gatling.javaapi.http.HttpDsl.StringBodyPart
import io.gatling.javaapi.http.HttpDsl.http
import io.gatling.javaapi.http.HttpDsl.status

class HappyPathSimulation : Simulation() {
    private val dotenv = dotenv { ignoreIfMissing = true }
    private val baseUrl = requiredEnvironment("BASE_URL").trimEnd('/')
    private val keycloakUrl = requiredEnvironment("KEYCLOAK_URL").trimEnd('/')
    private val realm = environment("KEYCLOAK_REALM", "trace")
    private val clientId = requiredEnvironment("KEYCLOAK_CLIENT_ID")
    private val clientSecret = requiredEnvironment("KEYCLOAK_CLIENT_SECRET")
    private val managerUsername = requiredEnvironment("MANAGER_USERNAME")
    private val managerPassword = requiredEnvironment("MANAGER_PASSWORD")
    private val memberUsername = requiredEnvironment("MEMBER_USERNAME")
    private val memberPassword = requiredEnvironment("MEMBER_PASSWORD")
    private val runId = System.currentTimeMillis()

    private val httpProtocol = http
        .baseUrl(baseUrl)
        .acceptHeader("application/json")
        .userAgentHeader("trace-gatling-tests")

    private val happyPath = scenario("Trace happy path")
        .exec(
            tokenRequest(
                requestName = "Manager login",
                username = managerUsername,
                password = managerPassword,
                tokenKey = "managerToken",
            ),
        )
        .exec(
            http("Synchronize manager")
                .get("/api/users/me")
                .header("Authorization", bearer("managerToken"))
                .check(status().shouldBe(200)),
        )
        .exec(
            tokenRequest(
                requestName = "Member login",
                username = memberUsername,
                password = memberPassword,
                tokenKey = "memberToken",
            ),
        )
        .exec(
            http("Synchronize member")
                .get("/api/users/me")
                .header("Authorization", bearer("memberToken"))
                .check(status().shouldBe(200)),
        )
        .exec(
            http("Create project")
                .post("/api/projects")
                .header("Authorization", bearer("managerToken"))
                .body(
                    StringBody(
                        """
                        {
                          "name": "Gatling project $runId",
                          "description": "Project created by the happy path simulation",
                          "goal": "Complete the full assignment workflow",
                          "type": "EDUCATIONAL",
                          "milestones": [
                            {
                              "title": "Prepare",
                              "description": "Create a team and assign a task"
                            },
                            {
                              "title": "Complete",
                              "description": "Submit and review the result"
                            }
                          ]
                        }
                        """.trimIndent(),
                    ),
                )
                .asJson()
                .check(
                    status().shouldBe(201),
                    jsonPath("$.id").saveAs("projectId"),
                ),
        )
        .exec(
            http("Create team")
                .post("/api/teams/project/#{projectId}")
                .header("Authorization", bearer("managerToken"))
                .body(
                    StringBody(
                        """
                        {
                          "name": "Gatling team $runId",
                          "description": "Team created by the happy path simulation"
                        }
                        """.trimIndent(),
                    ),
                )
                .asJson()
                .check(
                    status().shouldBe(201),
                    jsonPath("$.id").saveAs("teamId"),
                ),
        )
        .exec(
            http("Open team recruitment")
                .patch("/api/teams/#{teamId}/recruitment")
                .queryParam("open", true)
                .header("Authorization", bearer("managerToken"))
                .check(status().shouldBe(200)),
        )
        .exec(
            http("Create task template")
                .post("/api/task-templates")
                .header("Authorization", bearer("managerToken"))
                .body(
                    StringBody(
                        """
                        {
                          "title": "Gatling template $runId",
                          "description": "Template created by the happy path simulation",
                          "expectedResult": "A short text result and one attachment",
                          "parameters": [
                            {
                              "name": "Repository URL",
                              "description": "Link to the result",
                              "dataType": "TEXT",
                              "required": true
                            }
                          ]
                        }
                        """.trimIndent(),
                    ),
                )
                .asJson()
                .check(
                    status().shouldBe(201),
                    jsonPath("$.id").saveAs("templateId"),
                    jsonPath("$.parameters[0].id").saveAs("parameterId"),
                ),
        )
        .exec(
            http("Create task")
                .post("/api/tasks/project/#{projectId}")
                .header("Authorization", bearer("managerToken"))
                .body(
                    StringBody(
                        """
                        {
                          "templateId": "#{templateId}",
                          "title": "Gatling task $runId",
                          "instructions": "Prepare and submit the result",
                          "executionMode": "TEAM"
                        }
                        """.trimIndent(),
                    ),
                )
                .asJson()
                .check(
                    status().shouldBe(201),
                    jsonPath("$.id").saveAs("taskId"),
                ),
        )
        .exec(
            http("Assign task to team")
                .put("/api/assignments/team/#{teamId}/task/#{taskId}")
                .header("Authorization", bearer("managerToken"))
                .body(
                    StringBody(
                        """
                        {
                          "parameterValues": [
                            {
                              "parameterId": "#{parameterId}",
                              "value": "https://example.com/gatling-result"
                            }
                          ]
                        }
                        """.trimIndent(),
                    ),
                )
                .asJson()
                .check(
                    status().shouldBe(200),
                    jsonPath("$.id").saveAs("assignmentId"),
                ),
        )
        .exec(
            http("Activate project")
                .patch("/api/projects/#{projectId}/activate")
                .header("Authorization", bearer("managerToken"))
                .check(
                    status().shouldBe(200),
                    jsonPath("$.status").shouldBe("ACTIVE"),
                ),
        )
        .exec(
            http("Apply to team")
                .post("/api/team-applications/team/#{teamId}")
                .header("Authorization", bearer("memberToken"))
                .body(
                    StringBody(
                        """
                        {
                          "message": "I want to join the Gatling test team"
                        }
                        """.trimIndent(),
                    ),
                )
                .asJson()
                .check(
                    status().shouldBe(201),
                    jsonPath("$.id").saveAs("applicationId"),
                    jsonPath("$.status").shouldBe("PENDING"),
                ),
        )
        .exec(
            http("Accept team application")
                .patch("/api/team-applications/#{applicationId}/accept")
                .header("Authorization", bearer("managerToken"))
                .check(
                    status().shouldBe(200),
                    jsonPath("$.status").shouldBe("ACCEPTED"),
                ),
        )
        .exec(
            http("Open assignment as member")
                .get("/api/assignments/#{assignmentId}")
                .header("Authorization", bearer("memberToken"))
                .check(
                    status().shouldBe(200),
                    jsonPath("$.status").shouldBe("ASSIGNED"),
                ),
        )
        .exec(
            http("Submit task result")
                .post("/api/submissions/assignment/#{assignmentId}")
                .header("Authorization", bearer("memberToken"))
                .bodyPart(
                    StringBodyPart(
                        "request",
                        """{"content":"Result submitted by Gatling"}""",
                    ).contentType("application/json"),
                )
                .bodyPart(
                    RawFileBodyPart("files", "files/result.txt")
                        .fileName("result.txt")
                        .contentType("text/plain"),
                )
                .asMultipartForm()
                .check(
                    status().shouldBe(201),
                    jsonPath("$.id").saveAs("submissionId"),
                    jsonPath("$.attemptNumber").ofInt().shouldBe(1),
                ),
        )
        .exec(
            http("Review submission")
                .post("/api/reviews/submission/#{submissionId}")
                .header("Authorization", bearer("managerToken"))
                .body(
                    StringBody(
                        """
                        {
                          "decision": "ACCEPTED",
                          "comment": "Happy path completed successfully"
                        }
                        """.trimIndent(),
                    ),
                )
                .asJson()
                .check(
                    status().shouldBe(201),
                    jsonPath("$.decision").shouldBe("ACCEPTED"),
                ),
        )
        .exec(
            http("Verify completed assignment")
                .get("/api/assignments/#{assignmentId}")
                .header("Authorization", bearer("memberToken"))
                .check(
                    status().shouldBe(200),
                    jsonPath("$.status").shouldBe("COMPLETED"),
                ),
        )
        .exec(
            http("Archive test project")
                .patch("/api/projects/#{projectId}/archive")
                .header("Authorization", bearer("managerToken"))
                .check(
                    status().shouldBe(200),
                    jsonPath("$.status").shouldBe("ARCHIVED"),
                ),
        )
        .exec(
            http("Delete test project")
                .delete("/api/projects/#{projectId}")
                .header("Authorization", bearer("managerToken"))
                .check(status().shouldBe(204)),
        )
        .exec(
            http("Delete test task template")
                .delete("/api/task-templates/#{templateId}")
                .header("Authorization", bearer("managerToken"))
                .check(status().shouldBe(204)),
        )

    init {
        setUp(
            happyPath.injectOpen(atOnceUsers(1)),
        )
            .protocols(httpProtocol)
            .assertions(
                global().failedRequests().count().shouldBe(0L),
            )
    }

    private fun tokenRequest(
        requestName: String,
        username: String,
        password: String,
        tokenKey: String,
    ) = http(requestName)
        .post("$keycloakUrl/realms/$realm/protocol/openid-connect/token")
        .formParam("client_id", clientId)
        .formParam("client_secret", clientSecret)
        .formParam("grant_type", "password")
        .formParam("username", username)
        .formParam("password", password)
        .asFormUrlEncoded()
        .check(
            status().shouldBe(200),
            jsonPath("$.access_token").saveAs(tokenKey),
        )

    private fun bearer(tokenKey: String): String =
        "Bearer #{${tokenKey}}"

    private fun requiredEnvironment(name: String): String =
        dotenv[name]
            ?.takeIf { it.isNotBlank() }
            ?: error("Environment variable $name is required")

    private fun environment(name: String, defaultValue: String): String =
        dotenv[name]
            ?.takeIf { it.isNotBlank() }
            ?: defaultValue
}
