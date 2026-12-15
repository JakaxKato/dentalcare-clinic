import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { appointmentService } from '../services';
import { useToast } from '../context/ToastContext';

// Dashboard links must also work when the visit is outside the current list page.
export default function useAppointmentDetail() {
  const [params, setParams] = useSearchParams();
  const id = params.get('appointmentId');
  const toast = useToast();
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!id) return;
    if (!/^[a-f\d]{24}$/i.test(id)) {
      toast.error('Tautan janji temu tidak valid.');
      return;
    }
    let active = true;
    appointmentService.get(id)
      .then((visit) => {
        if (active) setSelected(visit);
      })
      .catch(() => {
        if (active) toast.error('Detail janji temu tidak tersedia.');
      });
    return () => { active = false; };
  }, [id, toast]);

  const close = () => {
    setSelected(null);
    if (!id) return;
    const next = new URLSearchParams(params);
    next.delete('appointmentId');
    setParams(next, { replace: true });
  };

  return { selected, setSelected, close };
}
