package org.example.backendv2.controller.advice

import org.example.backendv2.exception.RateLimitExceededException
import org.slf4j.LoggerFactory
import org.springframework.dao.DataAccessException
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.dao.InvalidDataAccessApiUsageException
import org.springframework.dao.PessimisticLockingFailureException
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.security.access.AccessDeniedException
import org.springframework.web.bind.MissingServletRequestParameterException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException
import org.springframework.web.multipart.MaxUploadSizeExceededException
import org.springframework.web.multipart.MultipartException
import org.springframework.web.multipart.support.MissingServletRequestPartException
import software.amazon.awssdk.core.exception.SdkException
import java.sql.SQLException

@RestControllerAdvice
class GlobalExceptionHandler {

    private val logger = LoggerFactory.getLogger(GlobalExceptionHandler::class.java)

    @ExceptionHandler(InvalidDataAccessApiUsageException::class)
    fun handleInvalidDataAccess(exception: InvalidDataAccessApiUsageException): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "указано некорректное поле",
        ).apply {
            title = "Bad Request"
        }

    @ExceptionHandler(DataAccessException::class)
    fun handleDatabaseException(exception: DataAccessException): ProblemDetail {
        val sqlState = findSqlState(exception)

        val (status, detail) = when (sqlState) {
            "P1001" -> HttpStatus.NOT_FOUND to "объект не найден"
            "P1002" -> HttpStatus.FORBIDDEN to "недостаточно прав для выполнения операции"
            "P1003" -> HttpStatus.CONFLICT to "операция недоступна в текущем состоянии"
            else -> HttpStatus.INTERNAL_SERVER_ERROR to "ошибка выполнения операции с базой данных"
        }

        return ProblemDetail.forStatusAndDetail(status, detail)
    }

    @ExceptionHandler(HttpMessageNotReadableException::class)
    fun handleUnreadableMessage(): ProblemDetail {
        return ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "неверный формат данных",
        )
    }


    @ExceptionHandler(MethodArgumentTypeMismatchException::class)
    fun handleArgumentTypeMismatch(
        exception: MethodArgumentTypeMismatchException,
    ): ProblemDetail {
        logger.warn("Некорректный запрос", exception)

        return ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "параметр '${exception.name}' имеет неверный формат",
        )
    }

    @ExceptionHandler(MissingServletRequestParameterException::class)
    fun handleMissingRequestParameter(
        exception: MissingServletRequestParameterException,
    ): ProblemDetail {
        logger.warn("Некорректный запрос", exception)

        return ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "не указан обязательный параметр '${exception.parameterName}'",
        )
    }


    @ExceptionHandler(MissingServletRequestPartException::class)
    fun handleMissingRequestPart(
        exception: MissingServletRequestPartException,
    ): ProblemDetail {
        logger.warn("Некорректный запрос", exception)

        return ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "не указана обязательная часть '${exception.requestPartName}'",
        )
    }

    @ExceptionHandler(MultipartException::class)
    fun handleMultipartException(): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "неверный формат multipart-запроса",
        )

    @ExceptionHandler(MaxUploadSizeExceededException::class)
    fun handleMaxUploadSizeExceededException(): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.PAYLOAD_TOO_LARGE,
            "превышен максимально допустимый размер загружаемых файлов",
        )

    @ExceptionHandler(NoSuchElementException::class)
    fun handleNoSuchElementException(
        exception: NoSuchElementException,
    ): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.NOT_FOUND,
            exception.message ?: "объект не найден",
        )

    @ExceptionHandler(AccessDeniedException::class)
    fun handleAccessDeniedException(
        exception: AccessDeniedException,
    ): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.FORBIDDEN,
            exception.message
                ?.takeUnless { it == "Access Denied" }
                ?: "недостаточно прав для выполнения операции",
        )

    @ExceptionHandler(IllegalStateException::class)
    fun handleIllegalStateException(
        exception: IllegalStateException,
    ): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT,
            exception.message ?: "операция недоступна в текущем состоянии",
        )

    @ExceptionHandler(IllegalArgumentException::class)
    fun handleIllegalArgumentException(
        exception: IllegalArgumentException,
    ): ProblemDetail {

        logger.warn("Некорректный запрос", exception)

        return ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            exception.message ?: "неверные данные",
        )
    }

    @ExceptionHandler(RateLimitExceededException::class)
    fun handleRateLimitExceeded(
        exception: RateLimitExceededException,
    ): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.TOO_MANY_REQUESTS,
            exception.message ?: "слишком много запросов",
        )

    @ExceptionHandler(DataIntegrityViolationException::class)
    fun handleDataIntegrityViolationException(): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT,
            "операция нарушает ограничения целостности данных",
        )

    @ExceptionHandler(PessimisticLockingFailureException::class,)
    fun handleTransactionConflict(): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT,
            "операция конфликтует с параллельным запросом, повторите попытку",
        )

    @ExceptionHandler(SdkException::class)
    fun handleStorageException(): ProblemDetail =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.SERVICE_UNAVAILABLE,
            "объектное хранилище временно недоступно",
        )

    private fun findSqlState(exception: Throwable): String? =
        generateSequence(exception) { it.cause }
            .filterIsInstance<SQLException>().firstNotNullOfOrNull { it.sqlState }
}