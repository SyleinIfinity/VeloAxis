ARG OLLAMA_IMAGE
FROM ${OLLAMA_IMAGE}
ENV OLLAMA_HOST=0.0.0.0:8080
COPY Modelfile /opt/veloaxis/Modelfile
ARG MODEL_NAME=qwen3:4b-instruct-2507-q4_K_M
RUN ollama serve >/tmp/ollama-build.log 2>&1 & pid=$!; \
    trap 'kill "$pid"' EXIT; \
    for attempt in $(seq 1 60); do ollama list >/dev/null 2>&1 && break; sleep 1; done; \
    ollama pull "$MODEL_NAME" && ollama create veloaxis-ai -f /opt/veloaxis/Modelfile
EXPOSE 8080
