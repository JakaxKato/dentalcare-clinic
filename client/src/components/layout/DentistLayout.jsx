import { LayoutDashboard, CalendarDays, CalendarOff, Receipt } from "lucide-react";
import DashboardLayout from "./DashboardLayout";

const navItems = [
  {
    to: "/dentist/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    end: true,
  },
  { to: "/dentist/appointments", label: "Janji Temu", icon: CalendarDays },
  { to: "/dentist/schedule", label: "Jadwal Cuti", icon: CalendarOff },
  { to: "/dentist/invoices", label: "Tagihan", icon: Receipt },
];

const DentistLayout = () => (
  <DashboardLayout navItems={navItems} title="Dokter" />
);
export default DentistLayout;
