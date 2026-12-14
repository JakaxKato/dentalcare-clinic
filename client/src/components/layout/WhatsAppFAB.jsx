import { MessageCircle } from 'lucide-react';
import { CLINIC } from '../../config/clinic';
import { useClinic } from '../../context/ClinicContext';

const WhatsAppFAB = () => {
  const { settings } = useClinic();
  const number = (settings.whatsapp || CLINIC.whatsappNumber).replace(/\D/g, '');
  const greeting = encodeURIComponent(
    `Halo ${settings.clinicName || CLINIC.name}, saya ingin konsultasi / booking appointment.`
  );
  return (
    <a
      href={`https://wa.me/${number}?text=${greeting}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat WhatsApp"
      className="fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-stone-950 text-brand-200 shadow-lg shadow-brand-900/20 transition duration-300 motion-safe:hover:scale-105 hover:bg-stone-800 sm:bottom-6 sm:right-6 sm:h-14 sm:w-14 dark:ring-1 dark:ring-white/20"
    >
      <MessageCircle className="h-6 w-6 sm:h-7 sm:w-7" />
    </a>
  );
};

export default WhatsAppFAB;
