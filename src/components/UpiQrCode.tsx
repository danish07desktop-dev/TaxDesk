import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';

interface UpiQrCodeProps {
  upiUri: string;
  upiId: string;
  size?: number;
  compact?: boolean;
}

export function UpiQrCode({ upiUri, upiId, size = 82, compact = false }: UpiQrCodeProps) {
  const [qrState, setQrState] = useState<{ uri: string; url: string } | null>(null);

  useEffect(() => {
    let active = true;
    if (!upiUri || !upiId.trim()) return;

    QRCode.toDataURL(upiUri, {
      width: 260,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0B131E',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrState({ uri: upiUri, url });
      })
      .catch(() => {
        if (active) setQrState({ uri: upiUri, url: '' });
      });

    return () => {
      active = false;
    };
  }, [upiUri, upiId]);

  const dataUrl = qrState && qrState.uri === upiUri ? qrState.url : '';

  if (!dataUrl) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-slate-400"
        style={{ width: size, height: size }}
      >
        <QrCode className="h-5 w-5" />
        <span className="mt-1 text-[8.5px] font-medium">UPI QR</span>
      </div>
    );
  }

  return (
    <div className={`shrink-0 flex flex-col items-center rounded-md border border-slate-900/15 bg-white ${compact ? 'p-1' : 'p-1.5'}`}>
      <img
        src={dataUrl}
        alt={`UPI QR Code for ${upiId}`}
        width={size}
        height={size}
        style={{ width: size, height: size, minWidth: size, minHeight: size }}
        className="block rounded-[2px]"
      />
      {!compact && (
        <span className="mt-1 font-ledger text-[7.5px] font-semibold tracking-wider uppercase text-[#0F5132]">
          Scan to Pay UPI
        </span>
      )}
    </div>
  );
}
