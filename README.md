<div align="center">
  <img src="mobile/assets/images/boston-vip-crest.jpg" alt="Boston Club Crest" width="120" style="border-radius: 24px;" />
  <h1>BOSTON CLUB</h1>
  <p><strong>Ecosistema integral de fidelización VIP, membresías digitales y gamificación para entretenimiento nocturno.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Mobile-Expo%2058%20%7C%20React%20Native-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo" />
    <img src="https://img.shields.io/badge/Admin-Next.js%2015-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/Backend-Express%20%2B%20Prisma-111111?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma" />
    <img src="https://img.shields.io/badge/DB-PostgreSQL%20%2B%20Redis-336791?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
    <img src="https://img.shields.io/badge/3D%20Assets-Blender%205.2-F5792A?style=for-the-badge&logo=blender&logoColor=white" alt="Blender" />
  </p>
</div>

---

## Visión General

**Boston Club** conecta la experiencia presencial del club con una plataforma de fidelización en tiempo real compuesta por tres aplicaciones integradas:

1. **App Móvil (Socios & Staff)** — Expo / React Native + NativeWind.
2. **Panel de Administración Web** — Next.js 15 + Tailwind CSS + Framer Motion.
3. **API, Workers & Colas** — Express + TypeScript + Prisma + PostgreSQL + Redis/BullMQ.

---

## Funcionalidades Principales

### App Móvil (Socios)
- **Carnet Digital Dinámico (Anti-Fraude):** QR rotativo cada 15 segundos con validación temporal en servidor para acreditar consumos y check-ins.
- **Mapa VIP estilo GTA VI (*Vice VIP Roadmap*):** Progreso visual por niveles (`Bronce → Oro → Platino → Diamante → Súper VIP`) con desbloqueo de beneficios y puntos restantes en vivo.
- **Ruleta Boston 3D:** Ruleta modelada y renderizada en **Blender 5.2**, animada a 60 FPS en nativo (`useNativeDriver`), con sorteo ponderado en servidor y entrega automática de puntos o cupones QR canjeables en barra.
- **Sistema de Rachas & Happy Hour:** Multiplicadores automáticos (`×1.0`, `×1.5`, `×2.0`) por visitas consecutivas y ventanas de puntos dobles.
- **Catálogo de Premios, Agenda & Ranking:** Canje con QR temporal, detalle de eventos/promos con video o imagen, historial mensual y tabla de posiciones.
- **Modo Staff Integrado:** Escáner de cámara para validar ingresos, entregas de premios y acreditación de consumos en caja/POSNET.

### Panel Admin Web (`/admin`)
- **Gestión de Inicio & Contenido (`/admin/content`):** Editor modular con vista previa móvil en tiempo real, ordenamiento drag-and-drop y carga de banners/videos.
- **Ruleta Boston (`/admin/roulette`):** Control total de los 8 gajos, premios (puntos, cupones QR o sin premio), cooldown en días y pesos de probabilidad con cálculo de porcentaje en vivo.
- **Usuarios, Premios, Eventos, Regalos QR & Feature Flags:** Administración de socios, ajuste de puntos, tokens promocionales, notificaciones push y configuración VIP.

---

## Visuales & Assets 3D

| Ruleta Boston 3D (Blender 5.2) | Mapa VIP (*Vice Roadmap*) | Estética Club & Beneficios |
| :---: | :---: | :---: |
| <img src="mobile/assets/images/roulette-wheel-3d.png" width="220" alt="Ruleta Boston 3D" /> | <img src="mobile/assets/images/vip-map-gta6.jpg" width="220" alt="Mapa VIP GTA VI" /> | <img src="mobile/assets/images/hero-club-default.jpg" width="220" alt="Boston Club Hero" /> |

---

## Estructura del Repositorio

```text
BOSTON CLUB/
├── backend/                  # API Express, Prisma schema, servicios, BullMQ workers
├── frontend/                 # Panel Admin Next.js 15 + Web pública
├── mobile/                   # App Expo / React Native (Socios & Staff)
├── scripts/                  # Scripts de entorno local y utilidades
├── docker-compose.yml        # Stack de producción (+ Caddyfile)
└── docker-compose.local.yml  # Stack local (Postgres, Redis, Mailpit, Backend, Frontend)
```

---

## Arranque Rápido (Desarrollo Local)

### 1. Levantar Backend, Frontend, PostgreSQL y Redis con Docker
```bash
docker compose -f docker-compose.local.yml up -d --build
```
- **Frontend / Admin:** `http://localhost:3000`
- **Backend API:** `http://localhost:8082/api`
- **Mailpit (emails locales):** `http://localhost:8025`

### 2. Sincronizar base de datos (si hubo cambios en Prisma)
```bash
docker exec bostonclub-local-backend-1 npx prisma db push
```

### 3. Iniciar App Móvil con Expo Go
```bash
cd mobile
npm install
EXPO_PUBLIC_API_URL=http://<TU_IP_LOCAL>:8082/api npx expo start --go --clear --port 8081
```

---

<div align="center">
  <sub>Desarrollado para <strong>Boston Club</strong>.</sub>
</div>
