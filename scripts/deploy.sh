#!/bin/bash
# =============================================================
# Boston Club — Script de Deploy en VPS
# Ejecutar: bash scripts/deploy.sh
# =============================================================
set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${GREEN}=== Boston Club VPS Deploy ===${NC}"

# ─── Verificar variables críticas ────────────────────────────
if [ ! -f ".env" ]; then
  echo -e "${RED}ERROR: No existe el archivo .env en la raíz.${NC}"
  echo "Copia .env.example a .env y completa los valores."
  exit 1
fi

source .env

if [ -z "$DB_PASSWORD" ] || [ "$DB_PASSWORD" = "CAMBIAR_ANTES_DE_DEPLOY" ]; then
  echo -e "${RED}ERROR: DB_PASSWORD no está configurado en .env${NC}"
  exit 1
fi

if [ -z "$JWT_SECRET" ] || [ "$JWT_SECRET" = "CAMBIAR_ANTES_DE_DEPLOY_openssl_rand_-base64_64" ]; then
  echo -e "${RED}ERROR: JWT_SECRET no está configurado en .env${NC}"
  echo "Generalo con: openssl rand -base64 64"
  exit 1
fi

if [ -z "$MP_WEBHOOK_SECRET" ] || [ "$MP_WEBHOOK_SECRET" = "COMPLETAR_CON_SECRETO_DE_MERCADOPAGO" ]; then
  echo -e "${YELLOW}ADVERTENCIA: MP_WEBHOOK_SECRET no está configurado. Los webhooks de MP no estarán verificados.${NC}"
fi

echo -e "${GREEN}✓ Variables de entorno verificadas${NC}"

# ─── Permisos del .env ────────────────────────────────────────
chmod 600 .env
echo -e "${GREEN}✓ Permisos del .env configurados (600)${NC}"

# ─── Construir y levantar ────────────────────────────────────
echo -e "${YELLOW}Construyendo imágenes Docker...${NC}"
docker compose build --no-cache

echo -e "${YELLOW}Levantando servicios...${NC}"
docker compose up -d

echo -e "${YELLOW}Esperando que los servicios arranquen (30s)...${NC}"
sleep 30

# ─── Verificar salud ──────────────────────────────────────────
echo -e "${YELLOW}Verificando health check...${NC}"
HEALTH=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/health || echo "000")

if [ "$HEALTH" = "200" ]; then
  echo -e "${GREEN}✓ Backend responde correctamente (HTTP 200)${NC}"
else
  echo -e "${RED}✗ Backend no responde (HTTP $HEALTH). Ver logs con: docker compose logs backend${NC}"
fi

# ─── Estado final ────────────────────────────────────────────
echo ""
echo -e "${GREEN}=== Servicios en ejecución ===${NC}"
docker compose ps

echo ""
echo -e "${GREEN}=== Boston Club lanzado ===${NC}"
echo "Verificar: https://mybostonclub.com/api/health"
echo "Ver logs:  docker compose logs -f backend"
