import { Worker, Job } from 'bullmq';
import { Expo, ExpoPushMessage } from 'expo-server-sdk';
import { createBullMqConnection } from '../utils/redis';
import { prisma } from '../utils/prisma';

const expo = new Expo();
const connection = createBullMqConnection();

export const pushWorker = new Worker(
  'push-notifications',
  async (job: Job) => {
    const { messages } = job.data as { messages: ExpoPushMessage[] };
    
    if (!messages || messages.length === 0) return;

    // Expo recomienda enviar en chunks para evitar límites
    const chunks = expo.chunkPushNotifications(messages);
    const tickets = [];
    const invalidTokens: string[] = [];

    for (const chunk of chunks) {
      try {
        const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
        tickets.push(...ticketChunk);

        ticketChunk.forEach((ticket, idx) => {
          if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
            const target = chunk[idx]?.to;
            if (typeof target === 'string') {
              invalidTokens.push(target);
            } else if (Array.isArray(target)) {
              invalidTokens.push(...target);
            }
          }
        });
      } catch (error) {
        console.error('Error enviando chunk de notificaciones en worker:', error);
        if (chunks.length === 1) throw error;
      }
    }

    if (invalidTokens.length > 0) {
      await prisma.user.updateMany({
        where: { expoPushToken: { in: invalidTokens } },
        data: { expoPushToken: null }
      }).catch((err) => console.error('[Push Worker] Error limpiando tokens inválidos:', err));
    }
    
    console.log(`[Push Worker] Job ${job.id} procesó ${messages.length} notificaciones.`);
    return tickets;
  },
  { connection }
);

pushWorker.on('completed', (job) => {
  console.log(`[Push Worker] Job ${job.id} completado con éxito.`);
});

pushWorker.on('failed', (job, err) => {
  console.error(`[Push Worker] Job ${job?.id} falló con error: ${err.message}`);
});
