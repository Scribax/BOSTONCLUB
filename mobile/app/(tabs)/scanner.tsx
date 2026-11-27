import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Linking } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { useRouter, useFocusEffect } from 'expo-router';
import api from '../../lib/api';
import { useTheme } from '../../contexts/ThemeContext';
import ScannerDefault from '../../components/scanner/ScannerDefault';
import ScannerHalloween from '../../components/scanner/ScannerHalloween';
import ScannerArgentina from '../../components/scanner/ScannerArgentina';

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const { theme } = useTheme();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error" | "pos_waiting">("idle");
  const [message, setMessage] = useState("");
  const [scanned, setScanned] = useState(false);
  const [currentOrderId, setCurrentOrderId] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    let timeout: ReturnType<typeof setTimeout>;
    let consecutiveErrors = 0;
    if (status === 'pos_waiting' && currentOrderId) {
      interval = setInterval(async () => {
        try {
          const res = await api.get(`/payments/status/${currentOrderId}`);
          consecutiveErrors = 0;
          if (res.data.status === 'SUCCESS') {
            setStatus('success');
            const pts = res.data.pointsAwarded > 0 ? res.data.pointsAwarded : null;
            setMessage(`PAGO REALIZADO\n${pts ? `Se han acreditado ${pts} puntos en tu cuenta.` : 'Puntos acreditados en tu cuenta.'}`);
            clearInterval(interval);
            clearTimeout(timeout);
          }
        } catch (err) {
          consecutiveErrors++;
          if (consecutiveErrors >= 3) {
            setMessage('Sin conexión. Esperando reconexión para confirmar el pago...');
          }
        }
      }, 3000);

      timeout = setTimeout(() => {
        clearInterval(interval);
        setStatus('error');
        setMessage('No se recibió confirmación del pago. Por favor, revisá tu historial en Mercado Pago.');
      }, 5 * 60 * 1000);
    }
    return () => { clearInterval(interval); clearTimeout(timeout); };
  }, [status, currentOrderId]);

  useFocusEffect(
    useCallback(() => {
      setStatus("idle");
      setMessage("");
      setScanned(false);
      setCurrentOrderId(null);
      return () => {
        if (redirectTimerRef.current) {
          clearTimeout(redirectTimerRef.current);
          redirectTimerRef.current = null;
        }
      };
    }, [])
  );

  const handleBarcodeScanned = async ({ type, data }: { type: string; data: string }) => {
    if (scanned || status !== 'idle') return;
    setScanned(true);
    setStatus('loading');

    // Limpiar query params (?...) y hashes (#...) para evitar fallos de regex
    const cleanData = data.split('?')[0].split('#')[0];

    try {
      const mpPatterns = [
        /mercadopago\.com.*?\/([a-zA-Z0-9_-]+)$/,
        /mpago\.la\/([a-zA-Z0-9_-]+)$/,
        /qr\.mercadopago\.com\/([a-zA-Z0-9_-]+)/
      ];

      let orderId = null;
      for (const pattern of mpPatterns) {
        const match = cleanData.match(pattern);
        if (match) {
          orderId = match[1];
          break;
        }
      }

      if (!orderId && (data.includes("mercadolibre") || data.includes("mercadopago"))) {
        const uuidRegex = /[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i;
        const uuidMatch = data.match(uuidRegex);
        orderId = uuidMatch ? uuidMatch[0] : data.slice(0, 50);
      }

      if (orderId) {
        setMessage("Vinculando pago con tu cuenta...");
        await api.post('/payments/track-pos', { orderId });
        setCurrentOrderId(orderId);
        setStatus("pos_waiting");

        if (data.startsWith("http")) {
          setMessage("¡Vinculado con éxito! Abriendo Mercado Pago y esperando confirmación...");
          if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
          redirectTimerRef.current = setTimeout(() => {
            Linking.openURL(data).catch(() => {
              setStatus("error");
              setMessage("No se pudo abrir la aplicación de Mercado Pago.");
            });
          }, 1500);
        } else {
          setMessage("QR POSNET DETECTADO\nPor favor, termine el pago en su billetera virtual o en el POSNET.");
        }
        return;
      }

      const response = await api.post('/promo/claim', { token: data });
      setStatus("success");
      setMessage(response.data.message || "Puntos acreditados con éxito.");
    } catch (err: any) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Error al procesar el código. Intenta nuevamente.");
    }
  };

  const resetScanner = () => {
    setScanned(false);
    setStatus('idle');
    setMessage('');
    setCurrentOrderId(null);
  };

  if (!permission) return null;

  const props = {
    permission, requestPermission, status, message, scanned, handleBarcodeScanned, resetScanner, showTutorial, setShowTutorial, theme
  };

  if (theme.name === 'halloween') return <ScannerHalloween {...props} />;
  if (theme.name === 'argentina') return <ScannerArgentina {...props} />;

  return <ScannerDefault {...props} />;
}
