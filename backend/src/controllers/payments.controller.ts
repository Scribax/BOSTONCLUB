import { Request, Response } from "express";
import crypto from "crypto";
import { MercadoPagoConfig, Payment, MerchantOrder } from "mercadopago";
import { awardPointsToUser } from "../services/user.service";
import { prisma } from "../utils/prisma";


// Mercado Pago — cliente dinámico: lee el token de DB en cada request
// Si no hay token en DB, cae al .env como fallback
async function getMpClient(): Promise<MercadoPagoConfig> {
  try {
    const settings = await prisma.clubSettings.findUnique({ where: { id: "singleton" } });
    const token = settings?.mpAccessToken || process.env.MP_ACCESS_TOKEN || "TEST-TOKEN-MISSING";
    return new MercadoPagoConfig({ accessToken: token });
  } catch {
    return new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN || "TEST-TOKEN-MISSING" });
  }
}

export const trackPosOrder = async (req: any, res: Response): Promise<void> => {
  try {
    const { orderId } = req.body;
    const userId = req.user.id;

    if (!orderId) {
      res.status(400).json({ message: "Order ID is required" });
      return;
    }

    console.log(`[POS] Vinculando Order ${orderId} al usuario ${userId}`);

    // Vinculamos al usuario con esta orden de MP
    await prisma.posTransaction.upsert({
      where: { orderId },
      update: { userId },
      create: { 
        orderId, 
        userId,
        status: "PENDING"
      }
    });

    res.json({ success: true, message: "Order tracked successfully" });
  } catch (error) {
    console.error("Error tracking POS order:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const checkPosStatus = async (req: any, res: Response): Promise<void> => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;

    const trans = await prisma.posTransaction.findUnique({
      where: { orderId }
    });

    if (!trans) {
      res.status(404).json({ message: "Transacción no encontrada" });
      return;
    }

    if (trans.userId !== userId) {
      res.status(403).json({ message: "Acceso denegado" });
      return;
    }

    let pointsAwarded = 0;
    if (trans.processed) {
      const history = await prisma.pointHistory.findFirst({
        where: { 
          userId,
          source: "COMPRA_POSNET",
          description: { contains: orderId }
        },
        orderBy: { createdAt: 'desc' }
      });
      pointsAwarded = history?.pointsGained || 0;
    }

    res.json({ 
      status: trans.status, 
      processed: trans.processed, 
      amount: trans.amount,
      pointsAwarded
    });
  } catch (error) {
    console.error("Error checking POS status:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const handleWebhook = async (req: Request, res: Response): Promise<void> => {
  try {
    // Verify MP webhook signature (x-signature header)
    const xSignature = req.headers['x-signature'] as string;
    const xRequestId = req.headers['x-request-id'] as string;
    const secret = process.env.MP_WEBHOOK_SECRET;

    if (secret && xSignature) {
      const dataId = req.query['data.id'] || req.body?.data?.id;
      const ts = xSignature.split(',').find(p => p.startsWith('ts='))?.split('=')[1];
      const v1 = xSignature.split(',').find(p => p.startsWith('v1='))?.split('=')[1];
      const signed = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
      const hmac = crypto.createHmac('sha256', secret).update(signed).digest('hex');
      if (hmac !== v1) {
        console.warn('[WEBHOOK] Firma inválida — posible intento de fraude');
        res.sendStatus(401);
        return;
      }
    }

    // Soportar tanto Webhook normal (body) como IPN (query params)
    const actionBody = req.body.action || req.body.type;
    const queryTopic = req.query.topic || req.query.type;
    const actionOrType = actionBody || queryTopic;
    
    // El ID puede venir en data.id (Webhook) o en id (IPN)
    const dataId = req.body.data?.id || req.body.id || req.query.id;

    console.log(`[WEBHOOK] ${new Date().toLocaleTimeString()} - Tipo: ${actionOrType} - ID recogido: ${dataId}`);

    if (!dataId) {
      res.sendStatus(200);
      return;
    }

    // 1. Manejo de Pagos (Payment)
    if (actionOrType === "payment.created" || actionOrType === "payment.updated" || actionOrType === "payment") {
      const paymentId = dataId.toString();
      const client = await getMpClient();
      const payment = new Payment(client);
      const paymentData = await payment.get({ id: paymentId });

      console.log(`[MP_WEBHOOK] Pago aprobado: ID=${paymentId} Monto=$${paymentData.transaction_amount}`);

      if (paymentData.status === "approved" && typeof paymentData.transaction_amount === "number") {
        const amount = paymentData.transaction_amount;
        let orderId = paymentData.order?.id?.toString();
        const externalRef = paymentData.external_reference;
        
        // Buscar en metadata (Muy común en integraciones de POS)
        const metadataId = (paymentData as any).metadata?.order_id || (paymentData as any).metadata?.id;

        console.log(`[MP_MATCH] Analizando: Order=${orderId}, ExtRef=${externalRef}, Meta=${metadataId}`);

        const poi: any = paymentData.point_of_interaction;
        const pointRefs = poi?.references || [];
        
        let found = false;
        // 1. Intentar por IDs normales
        if (orderId && await processPointsAwarding(orderId, amount, paymentId)) found = true;
        if (externalRef && !found && await processPointsAwarding(externalRef, amount, paymentId)) found = true;
        if (metadataId && !found && await processPointsAwarding(metadataId.toString(), amount, paymentId)) found = true;

        for (const ref of pointRefs) {
          if (!found && await processPointsAwarding(ref.id.toString(), amount, paymentId)) found = true;
        }

        // 2. FALLBACK: Vínculo Temporal (Si nada coincidió)
        if (!found) {
          console.log(`[FALLBACK] No hay coincidencia de ID. Buscando último escaneo temporal...`);
          const twoMinutesAgo = new Date(Date.now() - 120 * 1000);
          
          const pendingCandidates = await prisma.posTransaction.findMany({
            where: {
              status: "PENDING",
              createdAt: { gte: twoMinutesAgo }
            },
            orderBy: { createdAt: 'desc' }
          });
          
          if (pendingCandidates.length === 1) {
            const lastPending = pendingCandidates[0];
            console.log(`[FALLBACK_SUCCESS] Vinculando pago ${paymentId} al usuario ${lastPending.userId} (único candidato reciente).`);
            await processPointsAwarding(lastPending.orderId, amount, paymentId);
          } else if (pendingCandidates.length > 1) {
            console.log(`[FALLBACK_AMBIGUOUS] Hay ${pendingCandidates.length} candidatos en los últimos 2 min. Usando el más reciente (cola del POS).`);
            await processPointsAwarding(pendingCandidates[0].orderId, amount, paymentId);
          } else {
            console.log(`[FALLBACK_FAIL] No se encontró ningún escaneo reciente (2 min).`);
          }
        }
      }
    }

    // 2. Manejo de Merchant Orders (Estructura Smart POS o Simulación)
    else if (actionOrType === "merchant_order" || actionOrType === "order" || actionOrType === "merchant_order.created" || actionOrType === "merchant_order.updated") {
      const orderId = dataId.toString();
      const client = await getMpClient();
      const merchantOrder = new MerchantOrder(client);
      const orderData = await merchantOrder.get({ merchantOrderId: orderId });

      console.log(`[ORDER] Detalle: ${orderData.status} - ID: ${orderId} - Ref: ${orderData.external_reference}`);

      if (orderData.status === "closed" || (orderData.payments && orderData.payments.some(p => p.status === 'approved'))) {
        const amount = orderData.total_amount || 0;
        const externalRef = orderData.external_reference;

        await processPointsAwarding(orderId, amount, "ORDER_" + orderId);
        if (externalRef) await processPointsAwarding(externalRef, amount, "ORDER_" + orderId);
      }
    }

    res.sendStatus(200);
  } catch (error) {
    console.error("[WEBHOOK ERROR]", error);
    res.status(200).send(); 
  }
};

// Función auxiliar para acreditar puntos (Retorna true si tuvo éxito)
async function processPointsAwarding(idToSearch: string, amount: number, externalId: string): Promise<boolean> {
  try {
    const trans = await prisma.posTransaction.findUnique({
      where: { orderId: idToSearch }
    });

    if (trans && !trans.processed) {
      // Read conversion rate from settings (default 1.0 = 1 peso = 1 point)
      let rate = 1.0;
      try {
        const settings = await prisma.clubSettings.findUnique({ where: { id: "singleton" } });
        rate = settings?.pointsPerPeso ?? 1.0;
      } catch (e) {
        console.error("[CRITICAL] Could not read pointsPerPeso, using 1.0 fallback", e);
      }
      
      const pointsToAward = Math.ceil(amount * rate); // Always round UP as requested

      if (pointsToAward <= 0) return false;

      await prisma.$transaction(async (tx) => {
        // Award points with streak tracking via centralized service
        await awardPointsToUser(
          tx,
          trans.userId,
          pointsToAward,
          "COMPRA_POSNET",
          `Puntos por pago en POSNET $${amount.toLocaleString('es-AR')} × ${rate} pts/peso = ${pointsToAward} pts (${idToSearch})`
        );

        // Mark transaction as processed
        await tx.posTransaction.update({
          where: { id: trans.id },
          data: { 
            status: "SUCCESS", 
            amount, 
            processed: true,
            externalPaymentId: externalId
          }
        });
      });

      console.log(`[POINTS] ✅ $${amount} × ${rate} pts/peso = ${pointsToAward} puntos acreditados.`);
      return true;
    }
    return false;
  } catch (err) {
    console.error("[PROCESS POINTS ERROR]", err);
    return false;
  }
}
