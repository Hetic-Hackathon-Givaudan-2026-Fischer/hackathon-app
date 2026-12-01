# Ollama avec le modèle dans l'image : Cloud Run n'a pas de volume, sinon ~1 Go
# retéléchargé à chaque démarrage à froid (ADR 0021). Même version que compose.yml.
FROM ollama/ollama:0.5.7

# Utilisateur sans droits root (même uid que l'image Data/IA) ; modèle rangé dans son HOME
RUN useradd --create-home --uid 10001 ollama
USER ollama
ENV HOME=/home/ollama

ARG MODEL=qwen2.5:1.5b
RUN ollama serve & pid=$! \
 && until ollama list >/dev/null 2>&1; do sleep 1; done \
 && ollama pull "$MODEL" \
 && kill "$pid"
