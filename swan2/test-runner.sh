#!/usr/bin/env bash
# Run core unit tests on any Unix box with JDK 17+ and kotlinc.
# No Gradle, no Android SDK needed — pure JVM.
#
# Usage: cd swan2/core && ../test-runner.sh
set -euo pipefail

KOTLIN_HOME="${KOTLIN_HOME:-$HOME/.sdkman/candidates/kotlin/current}"
JUNIT_JAR="/tmp/junit-platform-console-standalone.jar"

# Download JUnit platform if missing
if [ ! -f "$JUNIT_JAR" ]; then
  echo "Downloading JUnit Platform Console..."
  curl -sL -o "$JUNIT_JAR" \
    "https://repo1.maven.org/maven2/org/junit/platform/junit-platform-console-standalone/1.11.4/junit-platform-console-standalone-1.11.4.jar"
fi

KOTLIN_TEST="$KOTLIN_HOME/lib/kotlin-test.jar"
KOTLIN_TEST_JUNIT5="$KOTLIN_HOME/lib/kotlin-test-junit5.jar"
KOTLIN_STDLIB="$KOTLIN_HOME/lib/kotlin-stdlib.jar"
JUPITER_API="/tmp/junit-jupiter-api.jar"
PLATFORM_COMMONS="/tmp/junit-platform-commons.jar"
OPENTEST4J="/tmp/opentest4j.jar"

# Download JUnit 5 API jars if missing
for url_dest in \
  "https://repo1.maven.org/maven2/org/junit/jupiter/junit-jupiter-api/5.11.4/junit-jupiter-api-5.11.4.jar:$JUPITER_API" \
  "https://repo1.maven.org/maven2/org/junit/platform/junit-platform-commons/1.11.4/junit-platform-commons-1.11.4.jar:$PLATFORM_COMMONS" \
  "https://repo1.maven.org/maven2/org/opentest4j/opentest4j/1.3.0/opentest4j-1.3.0.jar:$OPENTEST4J"; do
  url="${url_dest%%:*}"
  dest="${url_dest##*:}"
  if [ ! -f "$dest" ]; then
    curl -sL -o "$dest" "$url"
  fi
done

cd "$(dirname "$0")/core"

echo "Compiling core..."
kotlinc src/main/kotlin -d core.jar

echo "Compiling tests..."
CP="core.jar:$KOTLIN_TEST:$KOTLIN_TEST_JUNIT5:$JUPITER_API:$PLATFORM_COMMONS:$OPENTEST4J"
kotlinc src/test/kotlin -cp "$CP" -d tests.jar

echo "Running tests..."
RUNCP="core.jar:tests.jar:$KOTLIN_TEST:$KOTLIN_TEST_JUNIT5:$JUPITER_API:$PLATFORM_COMMONS:$OPENTEST4J:$JUNIT_JAR:$KOTLIN_STDLIB"
java -jar "$JUNIT_JAR" --class-path "$RUNCP" --scan-class-path tests.jar

# Cleanup
rm -f core.jar tests.jar
