import { AccountProfileCard } from "@/components/profile/AccountProfileCard";

export default function AdminProfilePage() {
  return (
    <AccountProfileCard
      expectedRole="admin"
      heading="Admin Profile"
      description="View and update your administrator account information."
    />
  );
}
