import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Receipt } from 'lucide-react';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import Input from '../../components/common/Input';
import usePagedList from '../../hooks/usePagedList';
import { invoiceService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/format';
import { extractMessage } from '../../services/api';

const formatIDR = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const paymentLabels = {
  paid: 'Lunas', unpaid: 'Belum lunas', partial: 'Sebagian', refunded: 'Dikembalikan', cancelled: 'Dibatalkan',
};

const statusStyle = {
  paid: 'bg-green-100 text-green-700',
  partial: 'bg-yellow-100 text-yellow-700',
  unpaid: 'bg-red-100 text-red-700',
  refunded: 'bg-stone-100 text-stone-700',
  cancelled: 'bg-stone-100 text-stone-500',
};

const InvoiceList = ({ isAdmin = false }) => {
  const toast = useToast();
  const [params] = useSearchParams();
  const outstanding = isAdmin && params.get('attention') === 'outstanding';
  const { data: list, loading, error, reload: load, page, totalPages, setPage } = usePagedList(
    invoiceService.listPaged, { attention: outstanding ? 'outstanding' : undefined }
  );
  const [active, setActive] = useState(null);
  const [payment, setPayment] = useState({ amountPaid: 0, paymentMethod: '' });

  const handleDownload = async (inv) => {
    try {
      await invoiceService.downloadPdf(inv._id, `${inv.invoiceNumber}.pdf`);
    } catch (err) {
      toast.error(extractMessage(err, 'Gagal download'));
    }
  };

  const openPayment = (inv) => {
    setActive(inv);
    setPayment({
      amountPaid: inv.amountPaid ?? 0,
      paymentMethod: inv.paymentMethod || 'Cash',
    });
  };

  const submitPayment = async () => {
    if (!active) return;
    const amountPaid = Number(payment.amountPaid);
    if (!Number.isFinite(amountPaid) || amountPaid < 0) {
      return toast.error('Jumlah terbayar harus angka yang valid');
    }
    try {
      await invoiceService.updatePayment(active._id, {
        ...(amountPaid !== (active.amountPaid ?? 0) && { amountPaid }),
        paymentMethod: payment.paymentMethod,
        expectedDownPaymentRevision: active.downPaymentRevision ?? null,
      });
      toast.success('Pembayaran diperbarui');
      setActive(null);
      load();
    } catch (err) {
      toast.error(extractMessage(err));
      if (err.response?.status === 409) {
        setActive(null);
        load();
      }
    }
  };

  if (loading) return <Loader />;
  if (error) return (
    <div role="alert" className="space-y-3">
      <p>{error}</p>
      <button onClick={load} className="btn-secondary">Coba lagi</button>
    </div>
  );

  return (
    <div className="space-y-4">
      <h1 className="dash-title">Tagihan <em>{outstanding ? 'belum lunas' : isAdmin ? 'klinik' : 'saya'}</em></h1>
      {outstanding && (
        <div className="clinic-tint flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 text-sm">
          <p>Belum dibayar atau baru dibayar sebagian · Semua periode</p>
          <Link className="underline underline-offset-4" to="/admin/invoices">Lihat semua tagihan</Link>
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState icon={Receipt} title={outstanding ? 'Tidak ada tagihan yang perlu ditindaklanjuti' : 'Belum ada tagihan'} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs text-stone-500 uppercase">
              <tr>
                <th className="px-4 py-3">No.</th>
                <th className="px-4 py-3">Tanggal</th>
                {isAdmin && <th className="px-4 py-3">Pasien</th>}
                <th className="px-4 py-3">Layanan</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Terbayar</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {list.map((inv) => (
                <tr key={inv._id}>
                  <td className="px-4 py-3 font-mono text-xs">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3">{formatDate(inv.createdAt)}</td>
                  {isAdmin && <td className="px-4 py-3">{inv.patientId?.name}</td>}
                  <td className="px-4 py-3 text-stone-600">{inv.appointmentId?.serviceId?.title || '-'}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatIDR(inv.total)}</td>
                  <td className="px-4 py-3 text-right">
                    <span>{formatIDR(inv.amountPaid)}</span>
                    {inv.downPaymentApplied > 0 && (
                      <span className="block text-[11px] text-emerald-600">
                        termasuk DP {formatIDR(inv.downPaymentApplied)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs ${statusStyle[inv.paymentStatus] || ''}`}>
                      {paymentLabels[inv.paymentStatus] || inv.paymentStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => handleDownload(inv)} className="text-brand-600 hover:underline text-xs">PDF</button>
                    {isAdmin && (
                      <button onClick={() => openPayment(inv)} className="ml-3 text-brand-600 hover:underline text-xs">Bayar</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} setPage={setPage} />

      <Modal open={!!active} onClose={() => setActive(null)} title={`Pembayaran ${active?.invoiceNumber}`}>
        {active && (
          <div className="space-y-3">
            <p className="text-sm">Total tagihan: <strong>{formatIDR(active.total)}</strong></p>
            {active.downPaymentApplied > 0 && (
              <p className="text-sm text-emerald-700">
                DP Midtrans sudah diterapkan: <strong>{formatIDR(active.downPaymentApplied)}</strong>
              </p>
            )}
            <Input
              label="Jumlah Dibayar (Rp)"
              type="number"
              min={active.downPaymentApplied || 0}
              value={payment.amountPaid}
              onChange={(e) => setPayment({ ...payment, amountPaid: e.target.value })}
              hint="Isi total pembayaran kumulatif, termasuk DP."
            />
            <label className="block">
              <span className="block text-sm font-medium text-stone-700 mb-1">Metode Pembayaran</span>
              <select
                className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                value={payment.paymentMethod}
                onChange={(e) => setPayment({ ...payment, paymentMethod: e.target.value })}
              >
                <option value="Cash">Cash</option>
                <option value="Transfer">Transfer Bank</option>
                <option value="QRIS">QRIS</option>
                <option value="Debit/Credit Card">Debit/Credit Card</option>
                <option value="Asuransi">Asuransi</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button className="btn-ghost" onClick={() => setActive(null)}>Batal</button>
              <button className="btn-primary" onClick={submitPayment}>Simpan</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default InvoiceList;
