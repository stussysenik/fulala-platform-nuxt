// Pure Kotlin — ESC/POS ticket rendering. No Android dependencies.
// Runs and tests on any JVM (Linux, macOS, CI). This is the entire
// "brain" of the printer; the Android module just shits its bytes over USB.
plugins {
    kotlin("jvm")
}

group = "cz.fulala"
version = "1.0.0"

repositories {
    mavenCentral()
}

dependencies {
    testImplementation(kotlin("test"))
}

tasks.test {
    useJUnitPlatform()
}

kotlin {
    jvmToolchain(17)
}
