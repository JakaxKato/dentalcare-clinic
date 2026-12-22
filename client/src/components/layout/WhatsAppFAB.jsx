import { MessageCircle } from 'lucide-react';
import { CLINIC } from '../../config/clinic';
import { useClinic } from '../../context/ClinicContext';

const WhatsAppFAB = ({ inline = false }) => {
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
      className={`flex items-center justify-center rounded-full bg-stone-950 text-brand-200 transition duration-300 hover:bg-stone-800 dark:ring-1 dark:ring-white/20 ${inline
        ? 'mx-auto mb-8 gap-2 px-5 py-3'
        : 'fixed bottom-4 right-4 z-30 h-12 w-12 shadow-lg shadow-brand-900/20 motion-safe:hover:scale-105 sm:bottom-6 sm:right-6 sm:h-14 sm:w-14'
      }`}
    >
      <MessageCircle aria-hidden="true" size={inline ? 19 : 24} />
      {inline && "Chat WhatsApp"}
    </a>
  );
};

export default WhatsAppFAB;
