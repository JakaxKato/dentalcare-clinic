const crypto = require('crypto');

const computeDp = (priceRange, percent = 30, minimum = 25000) => {
  const base = Math.max(0, Number(priceRange?.min) || 0);
  const calculated = Math.ceil((base * Number(percent || 0)) / 100);
  return Math.max(calculated, Math.max(0, Number(minimum) || 0));
};

const createMidtransSignature = ({
  orderId,
  statusCode,
  grossAmount,
  serverKey,
}) =>
  crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');

const hasValidSignature = (payload, serverKey) => {
  const supplied = payload.signature_key;
  if (!serverKey || typeof supplied !== 'string' || !/^[a-f0-9]{128}$/i.test(supplied)) return false;
  const expected = createMidtransSignature({
    orderId: payload.order_id,
    statusCode: payload.status_code,
    grossAmount: payload.gross_amount,
    serverKey,
  });
  return crypto.timingSafeEqual(Buffer.from(supplied, 'hex'), Buffer.from(expected, 'hex'));
};

const mapMidtransStatus = ({ transaction_status: status, fraud_status: fraudStatus }) => {
  if (status === 'capture' || status === 'settlement') {
    if (fraudStatus === 'challenge') return 'pending';
    return fraudStatus === 'deny' ? 'failed' : 'paid';
  }
  if (status === 'pending') return 'pending';
  if (['deny', 'cancel', 'failure'].includes(status)) return 'failed';
  if (status === 'expire') return 'expired';
  if (status === 'partial_refund') return 'partially_refunded';
  if (status === 'refund') return 'refunded';
  return null;
};

const deriveInvoicePaymentStatus = (amountPaid, total) => {
  const paid = Math.max(0, Number(amountPaid) || 0);
  const due = Math.max(0, Number(total) || 0);
  if (due > 0 && paid >= due) return 'paid';
  if (paid > 0) return 'partial';
  return 'unpaid';
};

module.exports = {
  computeDp,
  createMidtransSignature,
  hasValidSignature,
  mapMidtransStatus,
  deriveInvoicePaymentStatus,
};
