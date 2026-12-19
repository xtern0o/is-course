package org.example.backendv2.service.submission

import org.example.backendv2.dto.submission.request.CreateSubmissionRequest
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.storage.StorageService
import org.example.backendv2.service.user.UserService
import org.example.backendv2.support.TestData
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.Mockito.mock
import org.mockito.Mockito.verifyNoInteractions
import org.springframework.web.multipart.MultipartFile
import java.util.UUID

class SubmissionServiceTest {
    private val transactionService = mock(SubmissionTransactionService::class.java)
    private val storageService = mock(StorageService::class.java)
    private val userService = mock(UserService::class.java)
    private val jwtService = mock(JwtService::class.java)

    private val service = SubmissionService(
        transactionService = transactionService,
        storageService = storageService,
        userService = userService,
        jwtService = jwtService,
    )

    @Test
    fun `submit rejects more than ten files`() {
        val files = List(11) {
            mock(MultipartFile::class.java)
        }

        assertThrows<IllegalArgumentException> {
            service.submit(
                assignmentId = UUID.randomUUID(),
                request = CreateSubmissionRequest(),
                files = files,
                jwt = TestData.jwt("student"),
            )
        }

        // подтверждаем что отмели 11 файлов на уровне сервиса и не вызывали методы
        // других сервисов
        verifyNoInteractions(
            transactionService,
            storageService,
            userService,
            jwtService,
        )
    }
}