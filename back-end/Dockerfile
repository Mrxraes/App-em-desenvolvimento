FROM eclipse-temurin:21-jdk AS build

WORKDIR /app

COPY . .

RUN chmod +x mvnw

RUN ./mvnw clean package -DskipTests

FROM eclipse-temurin:21-jre

WORKDIR /app

# O health check do docker-compose usa o curl, que já vem nesta imagem base.
# Esta linha só garante isso: se uma versão futura da imagem tirar o curl, o build falha
# aqui (em vez de os containers ficarem "unhealthy" sem motivo aparente).
RUN curl --version > /dev/null

COPY --from=build /app/target/*.jar app.jar

# 8080 = API (acessada pelo Nginx) · 9090 = Actuator (só health checks, uso interno)
EXPOSE 8080 9090

ENTRYPOINT ["java", "-jar", "app.jar"]
