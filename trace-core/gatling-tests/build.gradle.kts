plugins {
    kotlin("jvm") version "2.3.0"
    id("io.gatling.gradle") version "3.16.1"
}

group = "org.example.trace"
version = "1.0-SNAPSHOT"

repositories {
    mavenCentral()
}

dependencies {
    gatlingImplementation("io.github.cdimascio:dotenv-kotlin:6.5.1")
}

kotlin {
    jvmToolchain(21)
}

gatling {
    gatlingVersion = "3.16.1"
}
