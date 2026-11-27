import cron from 'node-cron';
import { sendEventReminderNotification, sendBirthdayPush, sendLevelUpPush } from './services/push.service';
import { sendBirthdayEmail } from './services/email.service';
import { prisma } from './utils/prisma';
import { calculateMembershipLevel, LEVEL_ORDER, normalizeLevel } from './services/user.service';
import { getArgentinaDateParts, getArgentinaYearBounds } from './utils/date';

export const initCronJobs = () => {
  // Se ejecuta cada hora ('0 * * * *') para revisar eventos que ocurran en las próximas 24 horas.
  cron.schedule('0 * * * *', async () => {
    console.log('[CRON] Revisando recordatorios de eventos...');
    
    try {
      const now = new Date();
      const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      
      const upcomingEvents = await prisma.event.findMany({
        where: {
          isActive: true,
          // type: 'EVENT', // OPCIONAL: Filtrar solo eventos o dejar los banners también si aplica
          reminderSent: false,
          eventDate: {
            gt: now,
            lte: in24Hours
          }
        }
      });

      for (const event of upcomingEvents) {
        await sendEventReminderNotification(event.id, event.title);
        
        // Marcar como enviado para no enviarlo doble la próxima hora
        await prisma.event.update({
          where: { id: event.id },
          data: { reminderSent: true }
        });
      }
    } catch (err) {
      console.error('[CRON Error]', err);
    }
  });

  // Cron de cumpleaños: se ejecuta todos los días a las 10:00 AM (hora Argentina, UTC-3 = 13:00 UTC)
  cron.schedule('0 13 * * *', async () => {
    console.log('[CRON] Revisando cumpleaños del día...');
    try {
      const settings = await prisma.clubSettings.findUnique({ where: { id: 'singleton' } });
      const birthdayPoints = settings?.birthdayPoints ?? 500;

      const { month: todayMonth, day: todayDay } = getArgentinaDateParts();
      const { start: yearStart, end: yearEnd } = getArgentinaYearBounds();

      const usersWithBirthday = await prisma.user.findMany({
        where: {
          birthDate: { not: null },
          isEmailVerified: true,
          isBlocked: false,
        },
        select: { id: true, firstName: true, email: true, birthDate: true, expoPushToken: true, membershipLevel: true }
      });

      const birthdayUsers = usersWithBirthday.filter(u => {
        if (!u.birthDate) return false;
        const bd = new Date(u.birthDate);
        return bd.getUTCMonth() + 1 === todayMonth && bd.getUTCDate() === todayDay;
      });

      console.log(`[CRON Birthday] ${birthdayUsers.length} cumpleaños hoy.`);

      for (const user of birthdayUsers) {
        const result = await prisma.$transaction(async (tx) => {
          // Idempotency: ensure birthday bonus is granted at most once per calendar year
          const alreadyGranted = await tx.pointHistory.findFirst({
            where: {
              userId: user.id,
              source: 'BIRTHDAY',
              createdAt: { gte: yearStart, lt: yearEnd }
            }
          });
          if (alreadyGranted) return { granted: false, leveledUp: false, newLevel: user.membershipLevel };

          const updatedUser = await tx.user.update({
            where: { id: user.id },
            data: { points: { increment: birthdayPoints } }
          });
          await tx.pointHistory.create({
            data: {
              userId: user.id,
              pointsGained: birthdayPoints,
              source: 'BIRTHDAY',
              description: `🎂 Regalo de cumpleaños — +${birthdayPoints} puntos`
            }
          });
          let leveledUp = false;
          let newLevel = normalizeLevel(updatedUser.membershipLevel);
          if (settings) {
            const oldLevel = normalizeLevel(user.membershipLevel);
            newLevel = calculateMembershipLevel(updatedUser.points, settings);
            if (updatedUser.membershipLevel !== newLevel) {
              leveledUp = LEVEL_ORDER.indexOf(newLevel) > LEVEL_ORDER.indexOf(oldLevel);
              await tx.user.update({ where: { id: user.id }, data: { membershipLevel: newLevel } });
            }
          }
          return { granted: true, leveledUp, newLevel };
        });

        if (!result.granted) continue;

        if (result.leveledUp && user.expoPushToken) {
          sendLevelUpPush(user.expoPushToken, user.firstName, result.newLevel).catch(console.error);
        }
        await sendBirthdayEmail(user.email, user.firstName, birthdayPoints);
        if (user.expoPushToken) {
          await sendBirthdayPush(user.expoPushToken, user.firstName, birthdayPoints);
        }

        console.log(`[CRON Birthday] Procesado: ${user.firstName} (${user.email})`);
      }
    } catch (err) {
      console.error('[CRON Birthday Error]', err);
    }
  });

  console.log('[CRON] Tareas programadas iniciadas.');
};
