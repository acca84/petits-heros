# Pas de BUILD_FROM : l'image de base est fixée ici, donc la construction
# ne dépend plus de config.yaml.
FROM node:20-alpine

ENV NODE_ENV=production

COPY . /app
RUN chmod a+x /app/run.sh

WORKDIR /app
CMD [ "/app/run.sh" ]
